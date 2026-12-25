# Speech service changelog

## 1.0.0 — Phase 1: API contract (2026-12-25)

- Added `GET /health` (readiness without loading the ASR model) and `GET /coverage`.
- Added `speech/coverage.json`, the single coverage manifest (Al-Fatihah for assessment; 23 surahs / 164 ayat planned; detector statuses). `/check` validates ayat against it instead of a hardcoded regex.
- `/check` now returns the v1 schema (`speech/schema.py`, documented in OpenAPI): `request_id`, `model_version`, `audio_quality`, `transcript`, `acoustic_distance` with reference IDs, sources and licence status, `timing`, nullable `scores`, `findings`, `warnings`. Pre-v1 fields are still returned.
- Structured error bodies with codes. Non-decodable uploads now return **415** (previously 422); 503 when the service stays busy past `IQRA_BUSY_TIMEOUT`.
- New `speech/audio.py`: shared decoding and quality report (duration, trim, clipping, peak/RMS level, rough SNR estimate with a `low_snr` warning). Rejection rules are unchanged from the previous decoder.
- DTW: slope-adjusted Sakoe-Chiba band (25%) and O(n+m) memory. With `band=None` the results are identical to the previous implementation (tested). For a 30 s vs 26 s comparison the band takes 0.74 s instead of 1.41 s on the development laptop. Distances from the previous version are not directly comparable when the best path left the band.
- Reference downloads moved outside the analysis lock. The legacy `speech/references/<n>/` layout is now read only for Al-Fatihah.
- Pinned `requirements.txt`; added `python -m speech.smoke_test`.

Rollback: `git checkout main -- speech/` restores the pre-Phase-1 service (the baseline commit is `3000a77`).
