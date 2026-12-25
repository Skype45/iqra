# IQRA speech service

Run from the Laravel project root. Single Al-Fatihah ayahs use this service for microphone recording. Other microphone tests use browser speech recognition. Typed Arabic works independently. Audio files selected in Check and recordings explicitly submitted from Learn use the same-origin Laravel endpoint /speech. The endpoint forwards signed 16-bit mono audio at 16 kHz to FastAPI on loopback. Keep this service private. Use HTTPS for deployment.

Setup (Windows CMD, from the Laravel project root; Python 3.11 or 3.12):

    py -3.12 -m venv .venv
    .venv\Scripts\activate
    python -m pip install -r speech\requirements.txt
    python -m speech.smoke_test
    python -m uvicorn speech.service:app --host 127.0.0.1 --port 8765

With the service running, `python -m speech.smoke_test --url http://127.0.0.1:8765` checks the live API. FFmpeg is not needed: WAV and MP3 are decoded by libsndfile, and the browser decodes its own recordings before upload.

The current development machine has the models cached. For a fresh machine, provision the Hugging Face models Systran/faster-whisper-small (default transcription engine) and jonatasgrosman/wav2vec2-large-xlsr-53-arabic (alternative engine and sound-classifier features), or set IQRA_WHISPER and IQRA_ASR to local directories before starting the service. Model loading runs offline on first use. Review the model licence before distribution. Use one worker to limit RAM. Uploaded files are decoded on the client. The app sends up to 120 seconds of PCM and processes it in memory. Disable request-body logging and debug dumps on production servers. The browser's own speech recognizer may use its provider's cloud service.

## Al-Fatihah acoustic prototype

Open Check, select one Al-Fatihah ayah (Ayah test, Continue or Random) and press Start recitation, then Stop. The microphone requires HTTPS or localhost. Recording stops automatically after 29 seconds, and also stops if the tab is hidden or the input device disappears. Reference playback is paused before recording. The browser records with MediaRecorder, decodes the recording to mono 16 kHz PCM and posts it to Laravel `POST /speech/check`, which wraps it in a WAV and forwards it to FastAPI `/check` with `transcribe=true`. Files chosen under Upload audio & options for these ayat take the same route. Which ayat use the service comes from `GET /speech/coverage`, a proxy for the service's coverage.json. When the service is unreachable, those ayat fall back to browser recognition and the privacy line says so.

Results use the server's word alignment in the existing result screen, with tentative labels (Matched, Uncertain, Possible substitution, Possibly missed, Possible extra) and an expandable *Recording analysis (experimental)* panel: words to review with times, audio quality, uncalibrated similarity to each reference reciter, the model version, and playback of the learner's own recording from a local object URL. The saved attempt keeps the word errors as before, plus `source`, `ayah_id`, `model_version` and `asr_model`, inside the encrypted snapshot. The MySQL reporting tables do not have columns for these yet. Other surahs and full-surah tests keep browser recognition. The Check screen states under the microphone button that Chrome and Edge send that audio to the browser provider.

Laravel reads `IQRA_SPEECH_URL` (default http://127.0.0.1:8765) and `IQRA_SPEECH_TIMEOUT` (default 90 seconds) from .env. `/speech/check` validates the PCM, enforces CSRF and the shared 10-per-minute speech throttle, and returns service errors as 422 with the service's `code` and message, or 503 when the service is unavailable or busy.

API v1 (inspect http://127.0.0.1:8765/docs locally):

* `GET /health` reports readiness without loading the ASR model: model version, whether the ASR model is cached, which ayat have local references, and whether the service is busy.
* `GET /coverage` lists supported ayat and each detector's status from [coverage.json](coverage.json), the single coverage manifest. Edit coverage there.
* `POST /check` (multipart): `ayah` (six-digit ID within coverage), `audio` (WAV, 0.1 to 30 seconds, up to 5 MB), optional `reference` WAV, optional `transcribe=true`, optional `mode` (`check` or `hafazan`). The response has `request_id`, `model_version`, `audio_quality`, `transcript`, `acoustic_distance` (one entry per reference, with its ID, source and licence status), `reference_ids`, `duration_ms`, `timing`, `findings` and `warnings`. `status` stays `uncalibrated` and `scores` stays null until a detector is validated against teacher labels. With `transcribe=true`, `word_alignment` lists every canonical word with `match`, `uncertain`, `possible_substitution` or `possible_omission` (plus `possible_addition` rows for extra speech), the aligned transcript letters, timings and an uncalibrated ASR probability; `word_summary` gives counts and `findings` has one entry per non-matching word. Without it, both are null/empty. The pre-v1 fields (`ayah`, `text`, `acoustic`, `distance`, `comparisons`) are still returned for existing callers.
* Errors return `{"detail": {"code", "message", "request_id", "audio_quality"?}}`: 400 invalid ayah, mode or out-of-coverage ayah; 404 no reference; 413 over 5 MB; 415 not a decodable WAV; 422 unusable audio (empty, silent, clipped, wrong duration), with `audio_quality.status = "retry"`; 503 busy (one analysis runs at a time; requests wait up to `IQRA_BUSY_TIMEOUT` seconds, default 60). The app has a 30-second limit for these checks. The Laravel client uses 16-bit mono 16 kHz. The API also handles stereo and sample rates from 8 to 96 kHz.

Put up to five reviewed WAV or MP3 tracks per ayah in speech/dataset/reference/001001/ through 001007/. An optional sidecar `<reciter>.json` with `reciter`, `source` and `license` is reported in each result; without it the licence shows as `unverified`. The older speech/references/1/ through 7/ WAV layout also works. Use one file per reciter. File stems are displayed. Verify the verse, Hafs reading, permission and teacher review before research or distribution. When no files exist, the service streams up to five practice tracks from https://everyayah.com/data/ and caches them in memory. Set IQRA_OFFLINE=1 before launch to disable online comparison tracks. Playback in the browser still uses the selected online reciter. No learner audio goes to EveryAyah. No recordings are bundled.

After trimming edge silence, the engine uses 25 ms windows at 10 ms intervals, 40 Mel bands and 13 standardized cepstral coefficients. Display plots summarize time bins. DTW uses the full feature sequence with Euclidean distance divided by path length, inside a slope-adjusted Sakoe-Chiba band of 25% of the normalized time axis. The band allows overall tempo differences but limits local warping, and memory grows linearly with length. References are loaded before the analysis lock, so a slow download does not block other requests. Minimum distance is descriptive and uncalibrated. Duration covers the entire trimmed ayah. Low energy gaps of at least 300 ms are counted as potential pauses. Noise, tempo and speaker differences influence these measures.

## Dataset and experiments

Research tooling needs `python -m pip install -r speech\requirements-research.txt` (adds matplotlib; the API does not need it). The dataset lives in speech/dataset/ (gitignored); see [dataset_card.md](../dataset_card.md) and [model_card.md](../model_card.md).

1. **References.** `python -m speech.import_references --ayat 001001-001007` imports EveryAyah tracks of the five service reciters. Use `--from-dir DIR --reciter NAME --source TEXT --license TEXT` for licensed local files named `<ayah_id>.wav|mp3`. Originals are kept byte-for-byte under reference/original/. The derived reference/<ayah>/<reciter>.wav is mono 16 kHz PCM16, resampled but not trimmed, with a JSON sidecar holding the licence and checksums. Each import adds a manifest row with `label=unknown` and `review_status=unreviewed`. Licences default to `unverified`. Once local references exist, the service uses them instead of downloading, and `/health` reports `local_references_unverified_license` until the sidecars name a licence.
2. **Participants.** Follow the kit in [docs/data-collection/](../docs/data-collection/README.md):
   - consent template (English/Malay) and recording protocol;
   - `python -m speech.session add` registers a pseudonymous speaker and fixes their split before recording (about 60/20/20, balanced within an optional group);
   - `python -m speech.session ingest` imports `<ayah_id>_take<n>.wav` files with checksums and a quality report;
   - `python -m speech.session withdraw --confirm` deletes a speaker's audio, rows and cache;
   - `python -m speech.session status` shows progress toward the 420-clip pilot and whether the experiment can report numbers.
3. **Teacher labels.** `python -m speech.annotate export/import/agreement`:
   - Blind sheets (CSV plus a listening page) show no IQRA output, and the clip order is shuffled per reviewer.
   - Teachers mark errors by word position, with an optional `severity` (jali/khafi).
   - Rows are validated against the error taxonomy before anything is written.
   - Two-reviewer agreement is reported as raw agreement, Cohen's kappa and error-type overlap. Clips where reviewers disagree count as `unknown`.

   The manifest columns are in [metadata.example.csv](metadata.example.csv).
4. **Validate.** `python -m speech.manifest [--write-checksums]` reports schema errors, missing, corrupt and duplicate files, checksum changes, speakers that appear in more than one split, consent and reviewer gaps, and label disagreements. It exits with status 1 on errors.
5. **Plot.** `python -m speech.visualize FILE --ayah 001002 [--reference REF]` or `--manifest-ayah 001002` writes labelled PNGs to speech/output/plots/. Each figure shows the waveform, log-Mel spectrogram, MFCC, energy and pitch, plus the DTW cost and path when a reference is given. The title holds the file checksum and feature version. [features.py](features.py) reproduces the service's MFCCs exactly (tested); pitch is an unvalidated autocorrelation estimate.
6. **Experiments.** `python -m speech.experiment` compares STT-only, MFCC+DTW and hybrid on held-out test speakers. Thresholds come from the validation split only. It reports precision, recall, F1, false-positive rate, confusion counts, rejection rate, latency and recall per error type, plus ASR WER/CER on correct clips. It prints `insufficient_labels` until both splits have teacher-labelled correct and incorrect clips. `--reference-spread` compares the references across reciters instead; that measures ayah discrimination, not error detection. Each run writes config.json (git commit, manifest checksum, feature configuration, thresholds), clips.csv, summary.csv/json and plots to speech/output/experiments/<run>/. Transcripts and features are cached by checksum and version, so reruns are identical. Clips recorded with scripted (described) errors are left out unless `--include-scripted` is given.

`python -m speech.calibrate` keeps the earlier per-ayah DTW threshold view for labelled Al-Fatihah clips, using the same manifest. Its thresholds are exploratory and never applied in the app.

Result on 2026-12-25 (35 Al-Fatihah references, 5 reciters, leave-one-reciter-out):
- For 28 of 35 references, another reciter's recording of the same ayah was closer than any other ayah.
- Median distances were 3.31 (same ayah) and 3.46 (nearest other ayah).

The distance mostly reflects voice and style, so it stays uncalibrated and descriptive. No participant recordings or teacher labels exist yet, so the Phase 5 gate (a demonstration on real authorized learner audio) is still open.

Run `python -m unittest speech.test_segments speech.test_collection speech.test_dataset speech.test_scan speech.test_arabic speech.test_service` and `node journey.test.cjs` from the project root. With Laravel on port 8123 and FastAPI on 8765, set `IQRA_TEST_SPEECH=1` for `node browser-smoke.cjs`. IQRA_TEST_MIC=1 adds a simulated browser-recognition check on Al-Ikhlas. Set `IQRA_TEST_MIC_FILE` to a 16-bit PCM WAV of one Al-Fatihah ayah (and optionally `IQRA_TEST_MIC_AYAH`, `IQRA_TEST_MIC_SECONDS`) to record it through Chrome's fake microphone and the full Laravel → FastAPI path; with `IQRA_PREVIEWS=1` the result screen is saved as iqra-Check-service-result.png in the temp folder. With `IQRA_TEST_MIC_SCAN=1` the file may be any practice ayah and is recorded in Scan mode instead. Requests share the 10-per-minute throttle, so wait a minute between runs. These probes check integration only. Validate speech with independent speakers and teacher labels before using thresholds.

## Research workflow

The baseline transcribes Arabic and compares words. It uses short fixed segments for long clips, which can split words. Exact normalized verse matches in order determine the sequence percentage. Partial recognition can lower that percentage. Neither ASR nor the word score can establish correct pronunciation.

The optional classifier uses pooled Wav2Vec2 features and a separate binary head for each supported isolated sound. Prepare consented, teacher-labelled, mono 16-bit PCM WAV files at 16 kHz with varied speakers. Keep all recordings outside the public directory. CSV fields are file, speaker, target, label, split. Paths are relative to the CSV. Targets use zero-based positions in the alphabet in public/academy.js, for example 17 for Ain. Labels are correct or error. Use train and test with disjoint speakers and files, multiple speakers and both labels per split.

    python -m speech.train path/to/manifest.csv 17 --threshold 0.90
    python -m unittest speech.test_service

The threshold shown is illustrative. Choose thresholds on a separate development set before running the held-out test. The script reports coverage and metrics on non-abstained examples. Agreement is raw agreement with the provided labels. Candidate files are unapproved by default. Keep them outside speech/validated until expert review of the target, recording protocol, error classes, false positives, calibration, out-of-domain inputs and performance on independent speakers. Deployment expects speech/validated/<target>.npz with the candidate fields and approved set to true after review. No approved model is included. Unavailable and uncertain cases must remain unscored. The classifier cannot assess verse phonemes, Tajweed or Tarannum.

Evaluate ASR separately against human transcripts using word edit distance divided by total reference words. Track response times, device/browser compatibility, learner task completion and pre/post results independently. No measured accuracy or expert endorsement is claimed.


## Word alignment (experimental)

[arabic.py](arabic.py) aligns the unconstrained transcript to the canonical Tanzil words letter by letter, so ASR word splits and merges are not counted as errors. Matching uses a loose folding: diacritics, Quranic marks and every alef form are removed, and hamza, ya and ta marbuta spellings are unified. Long vowels (mad) and hamza on alef are therefore invisible to it. Among minimum-edit alignments, the one with the fewest separate insertion or deletion runs is chosen, so a skipped or extra word stays together. A Basmala recited before ayah 1 of other surahs is accepted and reported. The per-word thresholds (`UNCERTAIN_MAX_CER`, `OMISSION_MIN_DELETED`, `ADDITION_MIN_LETTERS`) are engineering defaults, not calibrated.

Choose the engine with `IQRA_ASR_ENGINE`: `faster-whisper` (default since 1.2.0; Systran/faster-whisper-small, int8 on CPU; override the model with `IQRA_WHISPER`) or `wav2vec2`. Both load offline from the Hugging Face cache, so provision the model files on a new machine before starting the service. `/check` and `/evaluate` transcription use the selected engine. Whisper is run unconstrained, with no prompt, no carried context and deterministic decoding.

Compare engines with `python -m speech.evaluate_alignment --engine <engine> [--probe] [--cached]`. It transcribes the published Al-Fatihah tracks of 7 reciters (49 clips, 203 words) and writes CSV files to speech/output/. `--probe` cuts one interior word out of each clip (cut points from the wav2vec2 alignment, identical for every engine) and checks whether that word is flagged. Results on 2026-12-25, development laptop, CPU:

| | wav2vec2-large-xlsr-53-arabic | faster-whisper-small |
|---|---|---|
| Words flagged on presumed-correct recitations | 77 / 203 (37.9%) | 28 / 203 (13.8%) |
| Range per reciter | 21–72% | 0–31% |
| Clips with every word matched | 11 / 49 | 32 / 49 |
| Folded letter error rate (CER) | 17.8% | 6.2% |
| Folded word error rate (WER) | 61.6% | 20.2% |
| Deleted-word probe: target flagged | 34 / 34 | 33 / 34 * |
| Deleted-word probe: reported as possible_omission | 26 | 30 |
| Neighbouring words also flagged in the probe | 21 | 12 |
| Median transcription time per ayah | 1.0 s | 2.6 s |

\* The one miss (As-Sudais 1:7) had cut points taken from a garbled wav2vec2 transcript, so the cut probably removed part of the next word, which whisper did flag. Whisper also produced one repetition glitch (Al-Muaiqly 1:3, a run of repeated letters).

Limits: the recitations are published murattal tracks of expert reciters and are presumed correct; their licences are unverified. The probe is a synthetic edit. Neither measures how well real learner mistakes (substituted letters, wrong vowels, skipped words in natural speech) are caught. A model with a strong language prior may still turn a mispronounced word into the correct one. That needs teacher-labelled learner recordings to test. Word findings remain experimental with either engine.

## Scan (experimental)

`POST /scan` (Laravel: `POST /speech/scan`) identifies which of the 164 practice ayat was recited, without the learner choosing one first. [scan.py](scan.py) works on the ASR transcript only: a letter-trigram shortlist, then folded-letter similarity against each ayah, plus a partial score for a transcript that covers only part of an ayah. The result is one of:

- `match`: one ayah is clearly best. If it is in assessment coverage (Al-Fatihah), the same audio and transcript also go through the ordinary check and the result is embedded, so the learner sees one result. Other ayat are scored in the app with the ordinary word check.
- `ambiguous`: the learner must choose, with reason `repeated_text` (identical text, or text contained in another ayah, e.g. Al-Kafirun 109:3/109:5, Al-Qariah 101:1–3), `close_scores` (runner-up within 0.15, e.g. Ash-Sharh 94:5/94:6, Az-Zalzalah 99:7/99:8) or `partial`. IQRA never picks a repeated text for the learner.
- `no_match`: nothing reaches the similarity floor, or no speech was recognised.

The thresholds (`MATCH_MIN` 0.6, `MARGIN` 0.15, `PARTIAL_MIN` 0.85, `PARTIAL_COVERAGE` 0.6) are engineering defaults, not calibrated.

`python -m speech.evaluate_scan [--cached]` transcribes the EveryAyah tracks of Al-Hussary and Al-Ghamdi for all 164 ayat and writes CSV and transcript files to speech/output/. Results on 2026-12-25 with faster-whisper-small (about 25 minutes on the development laptop, CPU):

| | Clips |
|---|---|
| Scored (Al-Hussary 98:5 and 98:8 failed to decode) | 326 |
| Match, correct ayah | 297 (91.1%) |
| Match, **wrong** ayah | 0 |
| Ambiguous, true ayah offered | 26 / 26 (14 repeated text, 6 close scores, 6 partial) |
| No match | 3 (two misheard transcripts, one whisper hallucination of counting digits) |
| Repeated-text ayat matched to a single ayah | 0 / 14 |

Limits: these are correct, complete, studio-quality recitations by expert reciters with unverified licences, so they show the method works under easy conditions only. Learners' recitation, mistakes, partial ayat, background noise and other microphones are not covered, and a confident wrong match is still possible there. Identification is from text only; it says nothing about pronunciation.

## Segment measurements (research only)

[tajwid.py](tajwid.py) reads the expected context from the Uthmani marks:
- **Mad letters and their type:** ṭabīʿī, muttaṣil, munfaṣil, lāzim, ʿāriḍ before the stop, and mads dropped before hamzat al-waṣl.
- **Confusable letters:** the spec's pairs ḥā/hā, ʿayn/hamza, qāf/kāf and ṣād/sīn, plus (from `tajwid-rules-v2`) the substitutions Malay-speaking learners are commonly reported to make: ث→س, ذ→ز, ظ→ز/ذ, ض→د, ط→ت, خ→ك/ح, غ→ر. The learner pairs are a hypothesis until teachers confirm them (`LEARNER_PAIRS_CONFIRMED = False`).
- **Alignment spelling:** alef wasla and the dagger alef are spelled as alef; a final dotless yā' after kasra is spelled as yā'.

Silah after hā' al-kināyah is only flagged, and other riwayat are ignored. A teacher should check the rules before they are used beyond Al-Fatihah.

[align.py](align.py) force-aligns those letters to the character posteriors of the wav2vec2 Arabic CTC model (20 ms frames, Viterbi in numpy) and derives two measurements:
- **Mad duration ratio:** mad frames divided by the recording's median letter frames, so it is relative to the reciter's own tempo.
- **Letter evidence:** the peak log-posterior of the expected letter minus that of its competitor inside the letter's segment.

Forced alignment places every expected letter somewhere, even one that was not said. These are measurements, not detectors. They are not used by `/check` or the app, and `mad_duration` and `makhraj_phoneme` stay `unsupported` in coverage.json.

`python -m speech.evaluate_segments [--probe]` runs them on the reference library. Results on 2026-12-25 (35 Al-Fatihah references, 5 reciters):

| | Result |
|---|---|
| Natural mad (ṭabīʿī), ratio | median 1.56, range 1.07–2.62 (n=50) |
| Mad lāzim (ٱلضَّآلِّينَ), ratio | 15.6–19.5 (n=5); longer than every natural mad in its recording 5/5 |
| Mad ʿāriḍ, ratio | 1.2–22 (n=35): the reciter's choice of 2, 4 or 6 counts |
| Letter evidence, expected letter wins | v1 pairs: 139/140; the one false alarm is Al-Minshawi, ʿayn in عَلَيْهِمْ. v2 pairs: 172/175; the other two false alarms are ḍād heard as dāl (ٱلْمَغْضُوبِ) |
| Shortened-mad probe (middle half of one natural mad cut out, scored against the other reciters) | 50/50 edited mads measured shorter; AUC 0.965 against unedited recordings |

**Limits:**
- These are correct expert recitations, and the probe is a synthetic edit.
- Natural mads already vary from 1.07 to 2.62 among experts, so a learner's short mad may fall inside normal variation.
- The letter evidence comes from a general Arabic model, not a Quran phoneme model, and has not seen a single real substitution.

`python -m speech.experiment` includes both measurements as the methods `mad` and `letters`, so they are calibrated on validation and tested on held-out speakers once teacher labels exist.

## Letter check (experimental, Learn drills)

`POST /letter` (Laravel: `POST /speech/letter`) checks **one letter with one harakah**, as recorded in the Learn page's Practice tab. The form fields are `audio` (WAV, up to 6 s), `letter_index` (0–28, in the order of `speech.letter.ALPHABET`) and `harakah` (fathah, kasrah or dammah). [letter.py](letter.py) runs the clip through the wav2vec2 Arabic CTC model and compares the peak log-posterior of the expected letter with each competitor from `tajwid.CONFUSABLE`:

| Status | Meaning (provisional thresholds: margin 2.0, floor −2.5 nats) |
|---|---|
| `clear` | The expected letter is clearly stronger than every competitor. |
| `possible_confusion` | A competitor is clearly stronger. The response names it. |
| `unclear` | Too close to call (`too_close`), or neither letter was heard strongly (`letter_not_heard`). |
| `unsupported` | No competitor is defined (`no_competitor`), or the model is known to fail on the letter (`model_unreliable`: ض, where the model prefers د even for experts). |

- The response always has `calibrated: false` and `harakah_checked: false`, plus warnings: uncalibrated, harakah not checked, and `pair_unconfirmed` for learner-hypothesis pairs.
- The app shows the check only when coverage lists `letter_check` as experimental and the letter has a reliable pair.
- The wording is tentative ("may have sounded closer to…"). Results show both letters' articulation tips, the example and the learner's recording side by side, and practice ayat that contain the letter.
- Words flagged by an ayah check link back to the drills for the confusable letters they contain.

`python -m speech.evaluate_letters --probe` cuts every drillable letter that has a short vowel out of the reference recitations (with one letter of context each side, from the forced alignment) and checks it. On 2026-12-25, with 110 correct expert syllables from the 35 Al-Fatihah references:

| Status | Count |
|---|---|
| clear | 73 |
| unclear | 31 (most often ʿayn, hā' and dhāl) |
| possible_confusion (false alarm) | 1 (ghayn heard as rā') |
| unsupported (ḍād) | 5 |

**Limits:**
- These are expert syllables cut from continuous recitation, not isolated learner syllables.
- Al-Fatihah has no ث, خ or ظ, so the probe does not cover them.
- No real substitution has been tested.

`python -m speech.evaluate_letters` evaluates teacher-labelled letter clips from the letter pilot ([docs/data-collection/letter_protocol.md](../docs/data-collection/letter_protocol.md)). It chooses a threshold on the validation speakers, applies it to the test speakers, and reports the provisional states against the teacher's label. Until both splits have correct and incorrect clips, it reports `insufficient_labels`.

## Ghunnah and qalqalah measurements (research only)

[tajwid.py](tajwid.py) (`tajwid-rules-v3`) marks where the written text expects:
- **Ghunnah:** نّ/مّ (mushaddad), ikhfa', iqlab, idgham with ghunnah (the sound is carried by the next word's letter), and ikhfa' shafawi. Izhar, idgham without ghunnah (ل ر) and a nun at the stop are excluded.
- **Qalqalah:** ق ط ب ج د with a written sukun (sughra), and on the last letter at the stop (kubra).

[sound_rules.py](sound_rules.py) (`sound-rules-v2`) measures those positions in the signal.

CTC alignment marks a letter where it is *emitted*, usually at the end of its sound. For example, the nasal murmur of ٱلنَّاسِ lies in the span labelled ل. Version 1 measured the aligned spans directly and could not separate rule positions from controls. Version 2 uses the alignment only as an anchor and finds the sound itself:
- **Ghunnah:** the nasal murmur is the run of voiced frames whose low (80–400 Hz) to high (1–4 kHz) band ratio is at least 10 dB above the recording's voiced median, ending near the anchor. It yields murmur length, ratio to tempo, and nasality.
- **Qalqalah:** the measurements are closure depth, release rise, release level relative to the recording, and echo length, searched from the previous letter's anchor.

`python -m speech.evaluate_sound_rules [--probe]` gives these results on 2026-12-26. The data was 200 expert references: 40 ayat (Al-Fatihah plus surahs 97, 105, 108, 111–114) by 5 reciters, imported from EveryAyah. Licences are unverified, so this is internal use only.

| | Result |
|---|---|
| Qalqalah letters vs other letters with sukun, same recordings | AUC 0.66 (release level), 0.70 (release rise), 0.70 (echo) |
| Unreleased-qalqalah probe (release replaced by the recording's background noise) | AUC 0.91 against unedited (sughra 0.99, kubra 0.83); every edit scored above its original, 120/120 |
| Ghunnah positions vs plain نَ/مَ | AUC 0.47 (murmur length), 0.39 (nasality): **no separation** |
| Murmur found | 32/65 mushaddad, 18/40 ikhfa', 10/30 idgham, but also 114/230 plain nasals |
| Shortened-ghunnah probe | AUC 0.50: **does not respond** |

**Reading:** qalqalah has a measurable acoustic signature in expert recitation, and the probe responds. The probe edit is synthetic, though, and the natural contrast is modest. The ghunnah measurement does not work: a simple band ratio cannot tell a held ghunnah from an ordinary nasal, probably because a ghunnah is often a nasalised vowel-like sound rather than a closed-mouth murmur. It needs a learned nasal model, for example a classifier on wav2vec2 frame features trained on teacher-marked examples.

Neither is used by `/check` or the app. Both stay `unsupported` in coverage.json. `python -m speech.experiment` includes them as the methods `ghunnah` (duration deviation from the references) and `qalqalah` (release deficit), so they can be calibrated on held-out speakers once teacher labels exist.

