# IQRA dataset card

Status on 2026-12-25: **reference library only. No participant recordings and no teacher labels exist yet.**
The dataset itself is not in git (`speech/dataset/` is ignored). This card describes its design and its current contents.

## Purpose

To evaluate an experimental recitation checker for one ayah at a time, Hafs 'an 'Asim, starting with Al-Fatihah. The evaluation asks:

- whether the checker flags teacher-labelled errors;
- how often it flags correct recitation;
- how often it cannot give an answer.

It is not for reciter identification or for judging the beauty of a voice.

## Layout and manifest

The layout and manifest follow the master specification, section 03:

```
speech/dataset/
  reference/<ayah_id>/<reciter>.wav    derived mono 16 kHz PCM16, resampled only, not trimmed
  reference/<ayah_id>/<reciter>.json   reciter, source, licence, checksums of original and derived file
  reference/original/<reciter>/...     original downloads or copies, byte-for-byte
  participants/<speaker>/...           consented learner recordings (none yet); originals in original/
  annotations/                         blind teacher sheets and their returned copies (none yet)
  speakers.csv                         pseudonymous registry: split, group, consent date/version, withdrawn
  cache/                               feature and transcript cache, keyed by checksum and version
  manifest.csv
```

**Columns.** The manifest has the spec's columns: `file`, `speaker_id`, `surah`, `ayah`, `riwayah`, `reciter`, `source`, `license`, `split`, `label`, `error_type`, `start_ms`, `end_ms`, `expected_phoneme`, `observed_phoneme`, `waqaf_context`, `reviewer_id` and `review_status`. Added columns: `sha256`, `consent`, `word_position` (the 1-based word a teacher's finding refers to), `severity` (jali/khafi, optional), `notes` and `item`. `item` is empty for ayah recordings. For a letter-drill clip it is `letter:<name>:<harakah>`, for example `letter:tha:fathah`: such a row has no surah or ayah, `expected_phoneme` is the letter, and `observed_phoneme` is the letter the teacher heard (see [docs/data-collection/letter_protocol.md](docs/data-collection/letter_protocol.md)). [speech/metadata.example.csv](speech/metadata.example.csv) is a sample.

**Rows and labels.**
- A recording with several errors gets one row per labelled segment.
- `label` is `correct`, `incorrect` or `unknown`. Unknown labels stay unknown: audio is never labelled incorrect just because it is not a reference.
- The error types are versioned as `error-types-v1` in [speech/manifest.py](speech/manifest.py).

**Validation.** `python -m speech.manifest` checks:
- columns and allowed values;
- that ayat exist in the Tanzil text;
- segment bounds against the actual duration;
- checksums;
- decodability (catches corrupt files);
- missing files and files that are not listed;
- duplicate audio (identical bytes);
- consent and reviewer rules;
- a speaker appearing in more than one split;
- label disagreement between reviewers.

Near-duplicate audio (the same take re-encoded) is **not** detected yet.

**Combined labels.** A recording's label combines its reviewers. A reviewer who answers `unknown` abstains. If the remaining reviewers disagree, the recording is `unknown`, so disputed clips never enter an evaluation.

## Current contents

| Part | Count | Notes |
|---|---|---|
| Reference recordings | 200 | 40 ayat × 5 reciters: Al-Fatihah 1:1–1:7, plus 97:1–5, 105:1–5, 108:1–3, 111:1–5, 112:1–4, 113:1–5, 114:1–6 (added 2026-12-26 for the ghunnah/qalqalah measurements). Reciters (Al-Hussary, Al-Minshawi, Alafasy, Al-Muaiqly, Abdul Basit), imported from EveryAyah with `python -m speech.import_references --ayat ...`. |
| Participant recordings | 0 | The spec's pilot target is 20 participants × 7 ayat × 3 repetitions = 420 clips. |
| Teacher labels | 0 | |

All 200 references are labelled `unknown` with `review_status=unreviewed`, because:
- **Licence:** recorded as `unverified`. EveryAyah's public access does not establish redistribution or training rights. The references may be used for internal research only until their licence is confirmed.
- **Ayah boundaries and waqaf:** not checked by a qualified reviewer. 1:1 is the Basmala, numbered as in Tanzil.
- **Correctness:** these are recordings by expert reciters, but correctness has not been confirmed by review.

The live service now compares against these local files instead of downloading references at request time, so the reference library is fixed. `/health` reports `local_references_unverified_license`.

## Collection rules for participant data (not started)

The kit is in [docs/data-collection/](docs/data-collection/README.md): consent template (English and Malay), recording protocol and annotation guide. The tools are `python -m speech.session` and `python -m speech.annotate`.


- Recruit with informed consent, and use pseudonymous speaker IDs. Keep consent records outside the dataset.
- Assign every speaker to train, validation or test **before** any tuning or augmentation, and never move a speaker between splits. `speech.session add` does this at registration.
- Record one ayah per clip, ending with waqaf, as WAV. Keep the original files; derived files go next to them.
- Teacher labels: correct, incorrect (with error type, word position and optional jali/khafi severity), or unknown. Keep natural variation and ambiguous cases. Reviewers label blind, without seeing IQRA output. A second independent reviewer is recommended; disagreements are reported, not overwritten.
- Scripted errors (described to the participant) are tagged `elicitation=scripted` and kept out of evaluations unless explicitly included.
- Restrict access to participant audio and encrypt it at rest. Agree retention and deletion rules with participants. Never upload participant audio to third parties without permission. That includes cloud speech recognition.
- QDRC and QRFAM are candidate external datasets. Their access, licence and label suitability are not verified.

## Known limitations

- Five professional reciters do not represent learners, children, accents, microphones or noisy rooms.
- Reference licences are unverified.
- Near-duplicate detection is not implemented.
- There is no teacher-labelled data, so no assessment accuracy can be reported. See [model_card.md](model_card.md).
