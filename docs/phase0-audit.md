# IQRA — Phase 0 repository audit

Date: 2026-12-25. Scope: the recitation accuracy checker described in *IQRA Master Development Prompt*, checked against the existing code. No code was changed during this audit.

## 1. Inputs found and missing

| Input | Status |
|---|---|
| Laravel app `c:\laragon\www\iqra_laravel` | Found. Laravel 12, plain JS front end in `public/`, MySQL schema in `database/iqra.sql` |
| Python speech service `speech/` | Found. FastAPI, 534 lines |
| Master development prompt | Found (PDF/DOCX, Downloads) |
| `IQRA_Dokumen_Cadangan_Projek.docx`, `IQRA_Panduan_Step_by_Step.docx` | Found and read (Downloads) |
| Flutter project | **Missing.** No `pubspec.yaml` found under www, Desktop, Documents, Downloads or OneDrive. The Flutter SDK is installed at `C:\flutter` |
| Research PDFs (Alshboul et al. 2025; Al-Omari & Alshargabi 2026) | **Missing.** Not found locally; must be read before citing |
| Licensed reference audio | **Missing.** `speech/dataset/` and `speech/references/` do not exist; the service streams from EveryAyah at request time |
| Participant recordings, consent records, teacher labels | **Missing** |
| Version control | **Missing.** The project is not a git repository, so there is no rollback point |
| Other folders | `../iqra` (older PHP app), `../iqra_pwa` (PWA prototype that includes a `coverage.json` manifest pattern) |

The spec says Laravel goes first when the repository is Laravel-only. That applies here, and this note records the decision.

## 2. What exists today

**Recitation data flow (current)**

- **Check / Hafazan with the microphone (all surahs, including Al-Fatihah):** browser Web Speech API (`public/speech-practice.js`) → transcript → word Levenshtein in the browser (`evaluateText`) → % word match.
- **Check with an uploaded file:** browser decodes to 16 kHz PCM → base64 JSON → Laravel `POST /speech` → FastAPI `/evaluate` → wav2vec2 transcript → the same browser word comparison.
- **Al-Fatihah acoustic `/check`:** the Laravel route can forward to it when given `fatihah` (`routes/speech.php`), **but no front-end code sends that field.** The README describes a microphone flow to `/check` that is not wired up.

**Speech service ([speech/service.py](../speech/service.py), [speech/acoustic.py](../speech/acoustic.py), [speech/samples.py](../speech/samples.py))**

- `POST /check`: ayah `001001`–`001007`, WAV 0.1–30 s, ≤5 MB, optional custom reference, optional transcript. Returns MFCC-DTW distance per reference, durations, pauses, plot heatmaps, `status: "uncalibrated"`.
- `POST /evaluate`: base64 PCM, wav2vec2 transcript in fixed 15 s chunks; optional letter-classifier head, enabled only if an approved `.npz` exists (none exists).
- Features: hand-written NumPy log-Mel (40 bands, 60–7600 Hz) → MFCC 13 (DC excluded), 25 ms / 10 ms, per-utterance mean and variance normalization. This matches the spec's MFCC settings; it does not use librosa.
- DTW: Euclidean, normalized by path length, anti-diagonal vectorized, **no warping band**.
- Quality gates: format, sample rate 8–96 kHz, duration, clipping (>8% of samples), silence; leading and trailing trim at −30 dB relative.
- References: local `dataset/reference/<ayah>/` (up to 5), otherwise 5 EveryAyah reciters streamed and cached in RAM.
- One global lock serializes inference.
- [speech/calibrate.py](../speech/calibrate.py): validation-set threshold picking with a speaker-leakage check and held-out test metrics. [speech/train.py](../speech/train.py): experimental letter classifier, never auto-deployed.

**App features relevant to the spec:** Home dashboard, reading, search, bookmarks, Hafazan (guided/hidden, Murajaah), Check (ayah, full surah, continue, random), streak and XP, profile, themes, guest mode plus account sync. Results tables: `recitation_results`, `recitation_errors`, `pronunciation_results`.

**Tests run during this audit**

| Command | Result |
|---|---|
| `python -m unittest speech.test_service` | 8 tests, OK (0.3 s) |
| `node journey.test.cjs` | "Journey, lessons, daily quiz, goals, review and recitation tests passed" |
| `node browser-smoke.cjs` | Not run: it needs Laravel on port 8123 and Chrome |
| PHP tests | None exist |

**Environment:** Python 3.12.0 (system install, no project venv; 3.11 not installed). numpy 2.5.5, scipy 1.18.1, soundfile 0.14.0, fastapi 0.165.2, torch 2.15.0+cpu, transformers 5.26.0. librosa, parselmouth, scikit-learn, pandas and matplotlib are **not installed**. FFmpeg is not on PATH; this is not needed currently, because libsndfile decodes WAV/MP3 and the browser decodes WebM/Opus. The Hugging Face cache holds `wav2vec2-large-xlsr-53-arabic` and `faster-whisper-small` (the latter is unused by the code).

## 3. Gap analysis against the spec

| Spec item | Status | Notes |
|---|---|---|
| `GET /health` | Missing | |
| `GET /coverage` | Missing | Coverage is hardcoded in 4 places: service regex, `routes/speech.php` (1–7), `StudyCatalog::ids()`, `assessment.js` levels |
| `POST /check` | Partial | Works for Al-Fatihah, but the response schema differs from the spec (no `request_id`, `model_version`, `audio_quality`, `word_alignment`, `findings`, `warnings`, `reference_ids`, nullable `scores`) |
| `POST /scan` (ranked candidates, ambiguity) | Missing | |
| Server-side word alignment (omission / addition / substitution / uncertain) | Client only | Lives in browser JS. Flutter would have to duplicate it, which breaks the spec's "shared semantics" requirement |
| Arabic normalization with canonical mapping | Client only | `norm()` in JS; no mapping back to canonical word positions on the server |
| ASR transcript confidence | Missing | Greedy CTC decode; per-token probabilities are discarded |
| Audio quality: noise estimate, structured retry status | Partial | Silence, clipping and duration are covered; no SNR estimate; failures come back as an HTTP 422 message only |
| DTW warping limit and cost limit | Missing | Full (n+1)×(m+1) float and int matrices: about 144 MB for 30 s vs 30 s, repeated for 5 references |
| Durations kept separately from DTW | Partial | Whole-ayah duration and ratio only; no segment durations |
| Reference metadata (riwayah, licence, waqaf/basmala context) | Missing | Reference identity comes from file stems only |
| Al-Fatihah microphone → acoustic check in the UI | Missing | See section 2 |
| Stored results include ayah ID and model version | Partial | `recitation_results` has surah/ayah but no model version, acoustic distance or reference IDs |
| Delete own recordings/history | Unclear | No audio is stored (good). No explicit "delete my history" control was found in the front end; verify in Profile |
| Dataset manifest (spec columns) | Partial | `metadata.example.csv` lacks riwayah, reciter, source, licence, `start_ms`/`end_ms`, phonemes, `reviewer_id`, `review_status` |
| Import / checksum / derived-WAV scripts | Missing | |
| `visualize.py` (labelled plots for real audio) | Missing | Heatmaps are returned only for the UI |
| Experiment CSV runner (STT-only vs DTW vs hybrid) | Missing | |
| `model_card.md`, `dataset_card.md` | Missing | |
| Pinned dependencies, venv, smoke test | Missing | `requirements.txt` uses `>=` ranges |
| Phoneme alignment, mad, ghunnah, qalqalah, tafkhim | Missing | Expected: Semester 2, conditional on labelled data |
| Reading: full Quran | Deliberately limited | The app serves 23 surahs / 164 ayat; the full Tanzil text (114 surahs) is present in `storage/app/quran/` |
| Flutter client | Missing | No project exists |

## 4. Risks and defects found

1. **No version control.** Every later phase edits working code with no rollback point. Run `git init` and make a baseline commit before Phase 1.
2. **Privacy: the microphone uses the browser's speech service.** In Chrome, Web Speech API audio is sent to Google. The spec says participant audio must not go to third parties without permission. The README mentions this, but the Check UI does not.
3. **The documentation describes an unwired flow.** The README says the Al-Fatihah microphone goes to `/check`; the code does not do this.
4. **Network inside the inference lock.** When there are no local references, EveryAyah downloads happen while the global lock is held (6 s timeout, 5 parallel requests). One slow request blocks all users. Reference licences are also unverified.
5. **DTW memory and time are unbounded within the 30 s limit.** There is no Sakoe-Chiba band.
6. **ASR model fit.** The wav2vec2 XLSR Arabic model is general Arabic, not Quran-specific, and outputs no diacritics. Review its licence before distribution. Transcript errors will show up as "possible errors" in word alignment.
7. **Edge trim at −30 dB relative** is applied to references and the learner the same way. This is reasonable, but quiet final consonants (for example qalqalah releases) may be clipped. Revisit before building duration detectors.
8. **The Laravel `/speech` route is a closure** with a hardcoded service URL (`127.0.0.1:8765`) and no `.env` key.

## 5. Proposed architecture (unchanged in principle, consolidated)

```
Browser (Laravel views, plain JS)          [Flutter later, same API]
   │  record → 16 kHz PCM → POST /speech (CSRF, throttle)
Laravel  routes/speech.php → App\Speech\Client (config: SPEECH_URL, timeout, key)
   │  multipart WAV
FastAPI  speech/service.py
   ├─ /health  /coverage  /check  /scan  (/evaluate kept for compatibility)
   ├─ audio.py      decode, quality report (silence, clipping, SNR, duration)
   ├─ acoustic.py   MFCC, banded DTW, durations
   ├─ text.py       Arabic normalization ↔ canonical word map, alignment, scan ranking
   ├─ asr.py        replaceable adapter (wav2vec2 now; Whisper/Quran ASR later)
   ├─ coverage.json single manifest (ayat + detector status)
   └─ schema.py     pydantic response models v1, model_version
Dataset tooling  speech/scripts/ (import, checksum, manifest validate, visualize, experiment)
```

Quran text, user progress (MySQL) and model artifacts (`speech/models/`, gitignored) stay separate.

## 6. Dependencies

- **Keep:** numpy, scipy, soundfile, fastapi, uvicorn, python-multipart, httpx, torch (CPU), transformers.
- **Add in Phase 1:** pytest (optional). Pin all versions to those currently installed and tested.
- **Add in Phase 5 (offline tooling only):** pandas, matplotlib, scikit-learn. Not required by the API.
- **Defer:** librosa (the current NumPy MFCC already meets the spec; librosa can serve as a cross-check in tests), praat-parselmouth (needed for the formant and duration detectors), faster-whisper (an ASR comparison candidate).
- **Python:** 3.12 (installed; the spec allows 3.11 or 3.12). Create a project `.venv`.

## 7. Assumptions

- Hafs 'an 'Asim; Al-Fatihah 001001 = Basmala, numbered as in Tanzil.
- Post-recording analysis only; one ayah per check for the MVP; waqaf at the end of the ayah.
- Existing response fields stay in place alongside the new schema until the UI has migrated, so nothing breaks.
- The DTW distance stays labelled `uncalibrated`; no percentages are derived from it.
- The word-match percentage remains a *word* metric, shown separately and never described as pronunciation accuracy.

## 8. Phased plan

| Phase | Deliverable | Gate |
|---|---|---|
| **0** | This audit; `git init` plus baseline commit | User approval |
| **1. API contract** | `/health`, `/coverage` from a manifest, v1 response schema (`request_id`, `model_version`, `audio_quality`, `warnings`, `reference_ids`, nullable `scores`), banded DTW, references fetched outside the lock, pinned requirements, venv and smoke-test commands, tests | Tests pass; old fields still returned |
| **2. Word alignment on the server** | `text.py` normalization with canonical mapping; `/check` returns `word_alignment` and `findings` (omission/addition/substitution/uncertain) | Unit tests on Arabic cases, including repeated words |
| **3. Laravel wiring** | Al-Fatihah Check microphone → PCM → `/check`; all UI states (idle → recording → uploading → processing → result/error/retry); stop reference playback before recording; service URL in `.env`; results store `model_version`, distance and reference IDs (via `database/upgrade.php`); privacy notice on browser speech | Browser smoke test with the service running |
| **4. Scan** | `/scan` ranks candidate ayat from the transcript within coverage; ambiguity flag; repeated phrases are never resolved to a single ayah without enough evidence | Tests with ambiguous inputs |
| **5. Dataset and experiments** | Reference import with checksums, manifest validator (spec columns), `visualize.py`, experiment CSV runner, `dataset_card.md`, `model_card.md` | **Demonstration on real authorized audio (blocked until references and recordings exist)** |
| **6. Semester 2 (conditional)** | Segment durations/mad, phoneme evidence, selected detectors, calibration on teacher labels, 23-surah expansion | Expert-labelled validation and test results |
| Flutter | Typed client for the same API | Starts when a Flutter project exists or is approved |

## 9. Decisions needed

1. Initialize git and commit the current state as a baseline? (Recommended before any edits.)
2. Reading scope: keep 164 ayat, or restore the full 114 surahs as the spec requires? The text is already present.
3. Microphone for non-Al-Fatihah checks: keep the browser speech service with a disclosure, or route everything through the local service?
4. Flutter: does a project exist elsewhere, or should it be created after the web MVP?
