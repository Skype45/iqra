"""IQRA speech service: audio checks, uncalibrated acoustic comparison, local Arabic ASR
and optional expert-approved sound classifiers. Results are descriptive learning aids."""
from contextlib import contextmanager
from pathlib import Path
from threading import Lock
from uuid import uuid4
import base64
import os
import numpy as np
import wave
from speech import acoustic, arabic, asr, coverage, letter, quran, schema
from speech import scan as scanner
from speech import tajwid
from speech.asr import load, model_id
from speech.acoustic import compare
from speech.audio import AudioError, load as load_audio
from fastapi import FastAPI, File, HTTPException, UploadFile, Form
from speech.samples import references as load_references, local_files, local_licenses, offline
from io import BytesIO
import re
import logging
from pydantic import BaseModel, Field

app = FastAPI(title="IQRA speech service", version=schema.SERVICE_VERSION,
              description="Experimental recitation evidence for learning. Not a substitute for a qualified teacher.")
lock = Lock()
models = Path(__file__).parent / "validated"
MODEL_VERSION = f"iqra-speech-{schema.SERVICE_VERSION}+{acoustic.VERSION}"
BUSY_TIMEOUT = float(os.getenv("IQRA_BUSY_TIMEOUT", "60"))
MAX_UPLOAD = 5_000_000
TEMPO_RANGE = (.5, 2.0)
ERRORS = {code: {"model": schema.ErrorResponse} for code in (400, 404, 413, 415, 422, 503)}
NOTICES = {
    "some_clipping": "Some samples are clipped; lower the input level.",
    "low_snr": "Background noise is high relative to the voice (rough estimate).",
    "very_short": "Very short recording after trimming.",
}


def fail(status, code, message, request_id, quality=None):
    detail = dict(code=code, message=message, request_id=request_id)
    if quality is not None:
        detail["audio_quality"] = {**quality, "status": "retry"}
    raise HTTPException(status, detail)


@contextmanager
def busy(request_id):
    # One analysis at a time keeps RAM bounded on CPU-only machines.
    if not lock.acquire(timeout=BUSY_TIMEOUT):
        fail(503, "busy", "The speech service is busy. Retry shortly.", request_id)
    try:
        yield
    finally:
        lock.release()


def asr_cached():
    if Path(model_id).is_dir():
        return True
    try:
        from huggingface_hub import try_to_load_from_cache
        return isinstance(try_to_load_from_cache(model_id, "config.json"), str)
    except (ImportError, ValueError, OSError):
        return False


class Clip(BaseModel):
    pcm: str = Field(max_length=5120000)
    target: int | None = Field(default=None, ge=0, le=28)
    fatihah: int | None = Field(default=None, ge=1, le=7)
    compare_only: bool = False
    reference: str | None = Field(default=None, max_length=1280000)


def preprocess(encoded, trim=False):
    try:
        audio = np.frombuffer(base64.b64decode(encoded, validate=True), dtype="<i2").astype(np.float32) / 32768
    except ValueError:
        raise HTTPException(422, "Invalid PCM")
    if not 3200 <= len(audio) <= 1920000:
        raise HTTPException(422, "Recording must be 0.2–120 seconds")
    frames = audio[:len(audio)//320*320].reshape(-1, 320)
    rms = np.sqrt((frames**2).mean(axis=1))
    active = np.flatnonzero(rms > max(.006, rms.max()*.07))
    if len(active) < 6 or np.mean(np.abs(audio)>.99)>.08:
        raise HTTPException(422, "Quiet or clipped audio. Record again.")
    if trim:
        return audio[active[0]*320:(active[-1]+1)*320]
    return audio[max(0,active[0]-5)*320:(active[-1]+6)*320]


def references(clip):
    folder = Path(__file__).parent / "references" / str(clip.fatihah)
    for path in sorted(folder.glob("*.wav"))[:3]:
        try:
            with wave.open(str(path)) as f:
                if f.getparams()[:3] == (1, 2, 16000) and f.getnframes() <= 480000:
                    yield path.stem, preprocess(base64.b64encode(f.readframes(f.getnframes())), trim=True)
        except (OSError, EOFError, wave.Error, HTTPException):
            continue
    if clip.reference:
        yield "Practice sample", preprocess(clip.reference, trim=True)


def infer(audio, features=False):
    import torch
    processor, model = load()
    with torch.inference_mode():
        x = processor(audio, sampling_rate=16000, return_tensors="pt").input_values
        if features:
            h = model.wav2vec2(x).last_hidden_state[0]
            return torch.cat([h.mean(0), h.std(0)]).numpy()
        return processor.batch_decode(model(x).logits.argmax(-1))[0]


def uploaded(file, request_id):
    raw = file.file.read(MAX_UPLOAD + 1)
    if len(raw) > MAX_UPLOAD:
        fail(413, "too_large", "Audio is larger than 5 MB.", request_id)
    if not raw:
        fail(422, "empty", "The uploaded audio is empty.", request_id)
    try:
        return load_audio(BytesIO(raw), ("WAV",))
    except AudioError as error:
        fail(error.status, error.code, error.message, request_id, error.quality)


@app.get("/health", response_model=schema.Health)
def health():
    """Service and model readiness. Never loads the ASR model."""
    local = [a for a in coverage.ayah_ids() if local_files(a)]
    cached = asr_cached()
    issues = []
    if not cached:
        issues.append("asr_model_not_cached")
    if len(local) < len(coverage.ayah_ids()):
        issues.append("no_references" if offline() else "online_references_unverified_license")
    if any(lic == "unverified" for a in local for lic in local_licenses(a)):
        issues.append("local_references_unverified_license")
    return dict(status="degraded" if "no_references" in issues else "ok", model_version=MODEL_VERSION,
                models=dict(acoustic=acoustic.VERSION, asr=model_id),
                asr=dict(engine=asr.ENGINE, model_id=model_id, cached=cached, loaded=asr.loaded()),
                references=dict(local_ayat=local, online_fallback=not offline()),
                busy=lock.locked(), issues=issues)


@app.get("/coverage", response_model=schema.Coverage)
def coverage_report():
    """Supported ayat and the validation status of each detector, from coverage.json."""
    data = coverage.manifest()
    return dict(riwayah=data["riwayah"], numbering=data["numbering"], ayah_ids=coverage.ayah_ids(),
                assessment=data["assessment"], planned=data["planned"], detectors=coverage.detectors(),
                references={a: dict(local=len(local_files(a)), online_fallback=not offline())
                            for a in coverage.ayah_ids()})


@app.post("/check", response_model=schema.CheckResponse, responses=ERRORS)
def check(audio: UploadFile = File(..., description="WAV, 0.1-30 s, up to 5 MB"),
          ayah: str = Form(..., description="Six-digit ID, e.g. 001001"),
          reference: UploadFile | None = File(None, description="Optional permitted reference WAV"),
          transcribe: bool = Form(False), mode: str = Form("check")):
    """Compare one recited ayah with reference recitations. The distance is uncalibrated."""
    request_id = uuid4().hex
    if not re.fullmatch(r"\d{6}", ayah):
        fail(400, "invalid_ayah", "Use a six-digit ayah ID such as 001001.", request_id)
    if not coverage.supported(ayah):
        fail(400, "out_of_coverage", "This ayah is not yet supported for assessment.", request_id)
    if mode not in ("check", "hafazan"):
        fail(400, "invalid_mode", "Mode must be check or hafazan.", request_id)
    signal, quality = uploaded(audio, request_id)
    custom = uploaded(reference, request_id)[0] if reference else None
    refs = load_references(ayah)  # network or disk; kept outside the analysis lock
    if custom is not None:
        refs.append(dict(id="upload/practice-sample", name="Practice sample", source="uploaded with request",
                         license="supplied by user", audio=custom))
    if not refs:
        fail(404, "reference_not_found", "No reference recitation is available for this ayah.", request_id)
    return assess(request_id, ayah, mode, signal, quality, refs, transcribe)


def run_asr(signal, quality):
    """(heard, transcript): heard is None when recognition is unavailable."""
    try:
        heard = asr.transcribe(signal, offset_ms=quality.get("leading_trim_ms", 0))
    except (OSError, RuntimeError, ImportError, ValueError):
        logging.warning("Transcription unavailable")
        return None, dict(status="unavailable", text="", model=model_id, confidence=None)
    return heard, dict(status="ok" if heard["text"] else "empty", text=heard["text"], model=heard["model"],
                       confidence=None)


def assess(request_id, ayah, mode, signal, quality, refs, transcribe, heard=None):
    """The check engine, shared by /check and /scan. heard reuses a transcript of this signal."""
    transcript = alignment = None
    with busy(request_id):
        report = compare(signal, [(r["name"], r["audio"]) for r in refs])
        if transcribe and heard is None:
            heard, transcript = run_asr(signal, quality)
    if heard is not None and transcript is None:
        transcript = dict(status="ok" if heard["text"] else "empty", text=heard["text"], model=heard["model"],
                          confidence=None)
    if heard is not None:
        expected = quran.ayah(ayah)
        alignment = arabic.align_ayah(expected["text"], arabic.heard_letters(heard["chars"]),
                                      expected["optional_basmala"])
    distances = [dict(reference_id=ref["id"], name=ref["name"], source=ref["source"], license=ref["license"],
                      distance=row["dtw"], duration_ms=round(row["seconds"]*1000),
                      duration_ratio=row["duration_ratio"])
                 for ref, row in zip(refs, report["references"])]
    warnings = [dict(code="acoustic_distance_uncalibrated",
                     message="Acoustic distance is descriptive. No threshold has been validated against teacher labels."),
                dict(code="word_alignment_unavailable",
                     message="Word-level findings need transcribe=true.") if alignment is None else
                dict(code="asr_unvalidated",
                     message="Word findings come from a general Arabic speech recogniser that also mishears "
                             "correct recitation. Treat them as prompts to listen again, not as errors.")]
    if alignment and alignment["basmala_recited"]:
        warnings.append(dict(code="basmala_recited", message="A Basmala before the ayah was recognised and skipped."))
    warnings += [dict(code=issue, message=NOTICES[issue]) for issue in quality["issues"]]
    if any(d["license"] == "unverified" for d in distances):
        warnings.append(dict(code="reference_license_unverified",
                             message="Some reference recordings have no verified licence."))
    off_tempo = [d["name"] for d in distances if not TEMPO_RANGE[0] <= d["duration_ratio"] <= TEMPO_RANGE[1]]
    if off_tempo:
        warnings.append(dict(code="tempo_mismatch",
                             message="Duration differs by more than 2x from: " + ", ".join(off_tempo)))
    if transcript and transcript["status"] == "unavailable":
        warnings.append(dict(code="transcript_unavailable", message="Speech recognition is unavailable."))
    trimmed_ms = round(report["seconds"]*1000)
    return dict(
        request_id=request_id, ayah_id=ayah, mode=mode, status="uncalibrated", model_version=MODEL_VERSION,
        models=dict(acoustic=acoustic.VERSION, asr=transcript["model"] if transcript else None),
        audio_quality=quality, transcript=transcript,
        word_alignment=alignment["rows"] if alignment else None,
        word_summary=arabic.summary(alignment["rows"]) if alignment else None,
        acoustic_distance=dict(status="uncalibrated", minimum=report["distance"], references=distances,
                               feature_config=report["feature_config"]),
        reference_ids=[d["reference_id"] for d in distances], duration_ms=trimmed_ms,
        timing=dict(recording_ms=quality.get("duration_ms"), trimmed_ms=trimmed_ms,
                    pause_count=report["pauses"], pause_ms=round(report["pause_seconds"]*1000)),
        scores=None, findings=findings(alignment["rows"]) if alignment else [], warnings=warnings,
        ayah=ayah, text=transcript["text"] if transcript else "", acoustic=report, distance=report["distance"],
        comparisons=[dict(name=d["name"], distance=d["distance"], user_seconds=report["seconds"],
                          reference_seconds=d["duration_ms"]/1000) for d in distances])


EXPLAIN = {
    "uncertain": "The transcript differs slightly from this word. It may be a recognition error or a small "
                 "pronunciation difference. Listen to the reference and compare.",
    "possible_substitution": "The transcript shows different letters for this word. Check it with the reference.",
    "possible_omission": "This word was not found in the transcript. It may have been skipped or not recognised.",
    "possible_addition": "Extra speech was recognised here that is not part of this ayah.",
}


def findings(rows):
    """One finding per word that did not match. Evidence only; no confidence is claimed."""
    return [dict(position=r["position"], word=r["expected"] or r["heard"], start_ms=r["start_ms"],
                 end_ms=r["end_ms"], type=r["status"], confidence=None, explanation=EXPLAIN[r["status"]])
            for r in rows if r["status"] != "match"]


SCAN_REASONS = {
    "repeated_text": "This text also appears in another ayah. Choose the ayah you recited.",
    "close_scores": "More than one ayah matches closely. Choose the ayah you recited.",
    "partial": "Only part of an ayah was recognised. Choose the ayah you recited.",
    "low_similarity": "No practice ayah matched the recording.",
    "no_speech": "No Arabic speech was recognised.",
}


@app.post("/scan", response_model=schema.ScanResponse, responses=ERRORS)
def scan_audio(audio: UploadFile = File(..., description="WAV, 0.1-30 s, up to 5 MB; one ayah"),
               mode: str = Form("check")):
    """Identify the recited ayah within the practice set from the transcript, with ranked candidates.

    Ambiguous results (repeated or contained texts, close scores, partial recitation) need the user's
    confirmation. A clear match on an assessable ayah also runs the check engine on the same audio."""
    request_id = uuid4().hex
    if mode not in ("check", "hafazan"):
        fail(400, "invalid_mode", "Mode must be check or hafazan.", request_id)
    signal, quality = uploaded(audio, request_id)
    with busy(request_id):
        heard, transcript = run_asr(signal, quality)
    if heard is None:
        fail(503, "asr_unavailable", "Speech recognition is unavailable.", request_id)
    status, reason, shown = scanner.decide(scanner.rank(heard["text"]))
    for candidate in shown:
        candidate["assessable"] = coverage.supported(candidate["ayah_id"])
        candidate["text"] = quran.ayah(candidate["ayah_id"])["text"]
    warnings = [dict(code="scan_text_only",
                     message="The ayah is identified from the speech-recognition transcript only.")]
    result = None
    if status == "match" and shown[0]["assessable"]:
        refs = load_references(shown[0]["ayah_id"])
        if refs:
            result = assess(request_id, shown[0]["ayah_id"], mode, signal, quality, refs, True, heard=heard)
        else:
            warnings.append(dict(code="reference_not_found",
                                 message="No reference recitation is available to check this ayah."))
    return dict(request_id=request_id, status=status, reason=reason, needs_confirmation=status == "ambiguous",
                message=SCAN_REASONS.get(reason), model_version=MODEL_VERSION,
                models=dict(acoustic=acoustic.VERSION, asr=heard["model"]), audio_quality=quality,
                transcript=transcript, candidates=shown,
                scope=dict(ayat=len(scanner.index()[0]), assessable=coverage.ayah_ids()),
                check=result, warnings=warnings)


LETTER_MESSAGES = {
    "clear": "IQRA heard this letter more strongly than the letter it is often confused with.",
    "possible_confusion": "This may have sounded closer to another letter. Listen to the example and try again.",
    "unclear": "IQRA could not tell. Record again, closer to the microphone, saying the letter once.",
    "unsupported": "IQRA cannot check this letter yet. Compare your recording with the example.",
}


@app.post("/letter", response_model=schema.LetterResponse, responses=ERRORS)
def check_letter(audio: UploadFile = File(..., description="WAV, 0.1-6 s, one letter with its harakah"),
                 letter_index: int = Form(..., ge=0, le=28, description="Index in speech.letter.ALPHABET"),
                 harakah: str = Form(..., description="fathah, kasrah or dammah")):
    """Experimental single-letter check: the expected letter against its common substitutes.
    Uncalibrated; the harakah is not assessed."""
    request_id = uuid4().hex
    if harakah not in letter.HARAKAT:
        fail(400, "invalid_harakah", "Harakah must be fathah, kasrah or dammah.", request_id)
    signal, quality = uploaded(audio, request_id)
    if quality.get("trimmed_duration_ms", 0) > 6000:
        fail(422, "too_long", "Say one letter: keep the recording under 6 seconds.", request_id)
    char = letter.ALPHABET[letter_index]
    try:
        with busy(request_id):
            result = letter.analyse(char, harakah, signal)
    except (OSError, RuntimeError, ImportError) as error:
        logging.warning("Letter model unavailable: %s", type(error).__name__)
        fail(503, "letter_model_unavailable", "The letter model is unavailable.", request_id)
    warnings = [dict(code="letter_check_uncalibrated",
                     message="Experimental: thresholds are not calibrated on teacher-labelled recordings. "
                             "A teacher decides whether a letter is correct."),
                dict(code="harakah_not_checked", message="Only the letter is compared; the vowel is not assessed.")]
    if char in tajwid.LEARNER_PAIRS and not tajwid.LEARNER_PAIRS_CONFIRMED:
        warnings.append(dict(code="pair_unconfirmed",
                             message="This letter pair is a teaching hypothesis a teacher has not yet confirmed."))
    if result["reason"] == "model_unreliable":
        warnings.append(dict(code="model_unreliable", message=letter.UNRELIABLE[char]))
    warnings += [dict(code=issue, message=NOTICES[issue]) for issue in quality["issues"]]
    return dict(request_id=request_id, status=result["status"], reason=result["reason"], calibrated=False,
                letter=char, harakah=harakah, prompt=result["prompt"], harakah_checked=False,
                competitor=result["competitor"], evidence=result["evidence"], competitors=result["competitors"],
                strongest_other=result["strongest_other"], thresholds=result["thresholds"],
                message=LETTER_MESSAGES[result["status"]], model_version=f"{MODEL_VERSION}+{letter.VERSION}",
                audio_quality=quality, warnings=warnings)


@app.post("/evaluate")
def evaluate(clip: Clip):
    if (clip.compare_only or clip.reference) and not clip.fatihah:
        raise HTTPException(422, "Select an Al-Fatihah ayah")
    audio = preprocess(clip.pcm)
    with lock:
        if clip.target is None:
            result = {}
            if not clip.compare_only:
                if asr.ENGINE == "faster-whisper":
                    text = asr.transcribe(audio)["text"]  # whisper windows long audio itself
                else:
                    text = " ".join(infer(audio[i:i+240000]) for i in range(0,len(audio),240000)
                                    if len(audio)-i>=3200)
                result["text"] = text.strip()
            if clip.fatihah and len(audio) <= 480000:
                result["acoustic"] = compare(preprocess(clip.pcm, trim=True), references(clip))
            return result
        path = models / f"{clip.target}.npz"
        if len(audio)>96000 or not path.exists():
            return {"assessment": "unavailable"}
        with np.load(path, allow_pickle=False) as head:
            if not head["approved"].item() or head["encoder"].item()!=asr.WAV2VEC2_ID:
                return {"assessment": "unavailable"}
            vector = infer(audio, True)
            z = float(vector @ head["weights"] + head["bias"])
            probability = 1/(1+np.exp(-np.clip(z,-40,40)))
            threshold = float(head["threshold"])
            if not .5 < threshold < 1 or max(probability,1-probability)<threshold:
                return {"assessment": "uncertain"}
            return {"assessment": "review" if probability>.5 else "match"}
