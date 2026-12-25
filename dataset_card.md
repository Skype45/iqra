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
  participants/<speaker>/...           consented learner recordings (none yet)
  annotations/                         teacher annotation exports (none yet)
  cache/                               feature and transcript cache, keyed by checksum and version
  manifest.csv
```

**Columns.** The manifest has the spec's columns: `file`, `speaker_id`, `surah`, `ayah`, `riwayah`, `reciter`, `source`, `license`, `split`, `label`, `error_type`, `start_ms`, `end_ms`, `expected_phoneme`, `observed_phoneme`, `waqaf_context`, `reviewer_id` and `review_status`. Two columns are added: `sha256` and `consent`. [speech/metadata.example.csv](speech/metadata.example.csv) is a sample.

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

## Current contents

| Part | Count | Notes |
|---|---|---|
| Reference recordings | 35 | Al-Fatihah 1:1–1:7 × 5 reciters (Al-Hussary, Al-Minshawi, Alafasy, Al-Muaiqly, Abdul Basit), imported from EveryAyah with `python -m speech.import_references --ayat 001001-001007`. |
| Participant recordings | 0 | The spec's pilot target is 20 participants × 7 ayat × 3 repetitions = 420 clips. |
| Teacher labels | 0 | |

All 35 references are labelled `unknown` with `review_status=unreviewed`, because:
- **Licence:** recorded as `unverified`. EveryAyah's public access does not establish redistribution or training rights. The references may be used for internal research only until their licence is confirmed.
- **Ayah boundaries and waqaf:** not checked by a qualified reviewer. 1:1 is the Basmala, numbered as in Tanzil.
- **Correctness:** these are recordings by expert reciters, but correctness has not been confirmed by review.

The live service now compares against these local files instead of downloading references at request time, so the reference library is fixed. `/health` reports `local_references_unverified_license`.

## Collection rules for participant data (not started)

- Recruit with informed consent, and use pseudonymous speaker IDs. Keep consent records outside the dataset.
- Assign every speaker to train, validation or test **before** any tuning or augmentation, and never move a speaker between splits.
- Record one ayah per clip, ending with waqaf, as WAV. Keep the original files; derived files go next to them.
- Teacher labels: correct, incorrect with an error type and segment, or unknown. Keep natural variation and ambiguous cases. A second reviewer is recommended; disagreements are reported, not overwritten.
- Restrict access to participant audio and encrypt it at rest. Agree retention and deletion rules with participants. Never upload participant audio to third parties without permission. That includes cloud speech recognition.
- QDRC and QRFAM are candidate external datasets. Their access, licence and label suitability are not verified.

## Known limitations

- Five professional reciters do not represent learners, children, accents, microphones or noisy rooms.
- Reference licences are unverified.
- Near-duplicate detection is not implemented.
- There is no teacher-labelled data, so no assessment accuracy can be reported. See [model_card.md](model_card.md).
