"""Local Arabic ASR and optional expert-approved sound classifiers."""
from functools import lru_cache
from pathlib import Path
from threading import Lock
import base64
import os
import numpy as np
import wave
from speech.acoustic import compare
from fastapi import FastAPI, HTTPException, UploadFile, Form
from speech.samples import samples, decode
from io import BytesIO
import re
import logging
from pydantic import BaseModel, Field

app = FastAPI()
lock = Lock()
model_id = os.getenv("IQRA_ASR", "jonatasgrosman/wav2vec2-large-xlsr-53-arabic")
models = Path(__file__).parent / "validated"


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


@lru_cache
def load():
    import torch
    from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor
    torch.set_num_threads(min(4, os.cpu_count() or 1))
    processor = Wav2Vec2Processor.from_pretrained(model_id, local_files_only=True)
    model = Wav2Vec2ForCTC.from_pretrained(model_id, local_files_only=True).eval()
    return processor, model


def infer(audio, features=False):
    import torch
    processor, model = load()
    with torch.inference_mode():
        x = processor(audio, sampling_rate=16000, return_tensors="pt").input_values
        if features:
            h = model.wav2vec2(x).last_hidden_state[0]
            return torch.cat([h.mean(0), h.std(0)]).numpy()
        return processor.batch_decode(model(x).logits.argmax(-1))[0]


def uploaded(file):
    raw = file.file.read(5_000_001)
    if len(raw)>5_000_000:
        raise HTTPException(413, "Audio too large")
    try:
        return decode(BytesIO(raw), wav_only=True)
    except (ValueError, RuntimeError, OSError):
        raise HTTPException(422, "Use a clear WAV recording of 0.1 to 30 seconds.")


@app.post("/check")
def check(audio: UploadFile, ayah: str = Form(...), reference: UploadFile | None = None,
          transcribe: bool = Form(False)):
    if not re.fullmatch(r'00100[1-7]', ayah):
        raise HTTPException(400, "Select one Al-Fatihah ayah")
    signal = uploaded(audio)
    custom = uploaded(reference) if reference else None
    with lock:
        refs = list(samples(ayah))
        if custom is not None:
            refs.append(('Practice sample', custom))
        if not refs:
            raise HTTPException(404, "Reference not found")
        report = compare(signal, refs)
        text = ''
        if transcribe:
            try:
                text = infer(signal).strip()
            except (OSError, RuntimeError, ImportError, ValueError):
                logging.warning('Transcription unavailable')
        comparisons = [dict(name=r['name'], distance=r['dtw'], user_seconds=report['seconds'],
                            reference_seconds=r['seconds']) for r in report['references']]
        return dict(ayah=ayah, text=text, acoustic=report, distance=report['distance'],
                    status=report['status'], comparisons=comparisons)


@app.post("/evaluate")
def evaluate(clip: Clip):
    if (clip.compare_only or clip.reference) and not clip.fatihah:
        raise HTTPException(422, "Select an Al-Fatihah ayah")
    audio = preprocess(clip.pcm)
    with lock:
        if clip.target is None:
            result = {}
            if not clip.compare_only:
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
            if not head["approved"].item() or head["encoder"].item()!=model_id:
                return {"assessment": "unavailable"}
            vector = infer(audio, True)
            z = float(vector @ head["weights"] + head["bias"])
            probability = 1/(1+np.exp(-np.clip(z,-40,40)))
            threshold = float(head["threshold"])
            if not .5 < threshold < 1 or max(probability,1-probability)<threshold:
                return {"assessment": "uncertain"}
            return {"assessment": "review" if probability>.5 else "match"}
