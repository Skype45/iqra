# Speech service changelog

## Ghunnah and qalqalah measurements (2026-12-26, research only, no service change)

- `tajwid-rules-v3`: ghunnah positions (mushaddad, ikhfa', iqlab, idgham, ikhfa' shafawi, with the letter that carries the sound) and qalqalah positions (sughra, kubra at the stop).
- New `speech/sound_rules.py` (`sound-rules-v2`): the nasal murmur and the qalqalah closure, release and echo are located in the signal around the CTC anchor. Version 1 measured the CTC spans, which sit at the end of each sound, and showed no separation.
- New `python -m speech.evaluate_sound_rules [--probe]`, run on 200 expert references over 40 ayat:
  - qalqalah vs other sakin letters: AUC 0.66–0.70;
  - unreleased-qalqalah probe: AUC 0.91 (120/120 edits scored higher);
  - ghunnah: no separation (AUC 0.47/0.39), shortened-ghunnah probe AUC 0.50.
- `speech.experiment` adds the methods `ghunnah` and `qalqalah`. Both detectors stay `unsupported`.
- 7 new tests.

## 1.4.0 — Letter check for adult learners (2026-12-25)

- `tajwid-rules-v2`: the confusable table adds the substitutions Malay-speaking learners are commonly reported to make (ث→س, ذ→ز, ظ→ز/ذ, ض→د, ط→ت, خ→ك/ح, غ→ر). They are kept apart from the spec pairs and flagged as unconfirmed by a teacher. On the 35 references, the expected letter wins 172/175 (v1: 139/140).
- New `speech/letter.py` (`letter-peak-v1`) and `POST /letter`: one drill syllable against its competitors. States are clear / possible_confusion / unclear / unsupported. Provisional thresholds, `calibrated: false`, harakah not checked. ض is reported unsupported because the model prefers د even for experts.
- New detector `letter_check` (experimental) in coverage.json.
- Letter clips in the data kit:
  - `letter_<name>_<harakah>_take<n>.wav` session files;
  - manifest column `item` (`letter:<name>:<harakah>`, with no surah or ayah);
  - validator rules;
  - blind sheets showing the prompt;
  - letter progress in `session status`;
  - consent v2, without which letter clips are refused.
- New `python -m speech.evaluate_letters [--probe]`. The probe on 110 expert syllables gave 73 clear, 31 unclear, 1 false alarm and 5 unsupported.
- 10 new tests (102 in total).

## Phase 6 (part 2): segment measurements (2026-12-25, no service change)

- New `speech/tajwid.py` (`tajwid-rules-v1`): expected mad letters and types (ṭabīʿī, muttaṣil, munfaṣil, lāzim, ʿāriḍ, dropped before waṣl), confusable letters, and the alignment spelling, read from the Uthmani marks.
- New `speech/align.py` (`ctc-align-v1`): CTC Viterbi forced alignment to wav2vec2 character posteriors (numpy). Derives mad duration ratios relative to tempo and competing-letter evidence, with a checksum-keyed cache, plus `mad_score` and `letter_score`.
- New `python -m speech.evaluate_segments [--probe]`. On 35 Al-Fatihah references:
  - natural mad 1.07–2.62×, mad lāzim 15.6–19.5× (longer than every natural mad 5/5);
  - expected letter wins 139/140;
  - synthetic shortened-mad probe: AUC 0.965.
- `speech.experiment` adds the methods `mad` and `letters`, thresholded on validation like the others.
- `mad_duration` and `makhraj_phoneme` stay `unsupported`; their coverage notes record these research results. 10 new tests (92 in total).

## Phase 6 (part 1): data-collection tooling (2026-12-25, no service change)

- New `speech/session.py`: pseudonymous speaker registry (speakers.csv, IDs only). Splits are assigned at registration (60/20/20, balanced within an optional group) and never move. `ingest` handles `<ayah_id>_take<n>` files, keeping originals, deriving untrimmed 16 kHz PCM16 WAV, reporting quality and adding unlabelled manifest rows. `withdraw --confirm` deletes audio, rows and cached features and transcripts. `status` reports progress toward the 420-clip pilot and experiment readiness.
- New `speech/annotate.py`: blind teacher sheets (CSV plus HTML listening page, no IQRA output, shuffled per reviewer). Import validates against `error-types-v1` and writes nothing on any error. Agreement reports raw agreement, Cohen's kappa and error-type overlap.
- Manifest: new columns `word_position`, `severity` (jali/khafi) and `notes`. A recording's label now combines reviewers: abstentions are ignored, and disagreement makes it `unknown`. Disagreement is detected per recording; one reviewer giving both labels is an error.
- `experiment.py` evaluates natural recitation only unless `--include-scripted` is given.
- 6 new tests (82 in total).

## 1.3.1 — Phase 5: dataset and experiment tooling (2026-12-25)

- New `speech/manifest.py`: the spec's manifest columns (plus `sha256`, `consent`), loading, atomic saving and `python -m speech.manifest` validation. It checks schema, Tanzil ayat, segment bounds, checksums, corrupt, missing, unlisted and duplicate audio, speakers in more than one split, consent, reviewers and label disagreement. Error types are versioned as `error-types-v1`. `metadata.example.csv` now uses the spec columns.
- New `speech/import_references.py`: imports references from EveryAyah or a local folder. Originals are kept unchanged; the derived mono 16 kHz PCM16 WAV is not trimmed; a sidecar records licence and checksums; manifest rows get `label=unknown`, `review_status=unreviewed`. Re-runs are idempotent.
- New `speech/features.py`: waveform, STFT, log-Mel, MFCC (identical to the service, tested), deltas, energy and an unvalidated pitch estimate, with a recorded configuration and a cache keyed by checksum and version.
- New `speech/visualize.py`: labelled PNGs for real recordings, including the DTW cost matrix and path (same cost as the service, tested).
- New `speech/experiment.py`: STT-only vs MFCC+DTW vs hybrid on held-out speakers. Thresholds come from validation only. Reports precision, recall, F1, false-positive rate, rejection rate, latency, recall per error type and ASR WER/CER, or `insufficient_labels`. Each run records the git commit, manifest checksum and configuration. `--reference-spread` measures ayah discrimination across reciters.
- `calibrate.py` reads the new manifest.
- Service: with local references imported, `/check` uses the fixed local library. `/health` adds `local_references_unverified_license` when local sidecars have no verified licence.
- Demonstration on 35 imported Al-Fatihah references (5 reciters): the same ayah by another reciter was closer than any other ayah for only 28/35 (median distance 3.31 vs 3.46). No participant recordings or teacher labels exist, so the experiment reports `insufficient_labels`.
- New `requirements-research.txt` (matplotlib, pinned). 22 new tests (76 in total).

## 1.3.0 — Phase 4: Scan (2026-12-25)

- New `POST /scan`: identifies the recited ayah among the 164 practice ayat from the ASR transcript and returns `status` (`match`, `ambiguous`, `no_match`), `reason`, `needs_confirmation`, ranked `candidates` (with `assessable` and canonical text), `scope` and a `scan_text_only` warning. A clear match on an assessable ayah embeds the ordinary check result, reusing the same transcript (one ASR pass).
- New `speech/scan.py`: trigram shortlist, folded-letter similarity and partial (infix) score; ayat whose text is identical to or contained in another are always offered together, never matched alone.
- `/check` and `/scan` share one check engine (`assess()`); response models `ScanCandidate` and `ScanResponse` in schema.py.
- New `python -m speech.evaluate_scan`: on 326 published single-ayah recitations (Al-Hussary, Al-Ghamdi), 297 correct matches, 0 wrong matches, 26 ambiguous with the true ayah always offered, 3 no match. The scan detector is `experimental` in coverage.json.
- `smoke_test.py` also checks `/scan` rejects non-audio. 11 new tests (54 in total).

## 1.2.0 — ASR engine comparison (2026-12-25)

- `speech/asr.py` now has two engines behind the same adapter: `faster-whisper` (**new default**) and `wav2vec2` (faster-whisper-small, int8 CPU, word timings), chosen with `IQRA_ASR_ENGINE`. `/health` reports the engine. The letter classifier and `/evaluate` features keep using wav2vec2 explicitly.
- `evaluate_alignment.py` takes `--engine`, records transcription time, writes per-engine files and adds a deleted-word probe (`--probe`) with cut points shared across engines.
- Measured on 49 published Al-Fatihah recitations: words flagged 37.9% (wav2vec2) vs 13.8% (faster-whisper-small); folded CER 17.8% vs 6.2%; deleted words flagged 34/34 vs 33/34; median time 1.0 s vs 2.6 s. faster-whisper-small becomes the default for `/check` and `/evaluate` transcription; set `IQRA_ASR_ENGINE=wav2vec2` to roll back.

## 1.1.0 — Phase 2: server-side word alignment (2026-12-25)

- New `speech/asr.py`: replaceable ASR adapter. Returns the verbatim transcript plus timed characters (20 ms CTC frames, offset to the uploaded recording) and an uncalibrated per-character model probability.
- New `speech/quran.py`: canonical Tanzil Uthmani text for expected words (verbatim; Basmala prefix handled for ayah 1 of surahs other than 1 and 9).
- New `speech/arabic.py`: matching-only folding with a mapping back to canonical words; letter-level alignment that tolerates ASR word splits and merges and keeps extra or skipped speech in single runs; per-word statuses `match`, `uncertain`, `possible_substitution`, `possible_omission`, `possible_addition`. `letters()` reproduces the app's `norm()`.
- `/check` with `transcribe=true` now returns `word_alignment`, `word_summary` and `findings` (confidence null), plus an `asr_unvalidated` warning. The word-alignment detector is `experimental` in coverage.json.
- New `python -m speech.evaluate_alignment`: on 49 presumed-correct published recitations, 37.9% of words were flagged, so word findings from the general ASR are review prompts, not error reports.
- 18 new tests for alignment, text handling and the /check word fields (42 in total).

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
