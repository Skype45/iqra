# IQRA recitation checker: model card

Service version 1.3.1 (`iqra-speech-1.3.1+mfcc13-dtw-band25-v2`), 2026-12-25. Status: **experimental and uncalibrated.**

IQRA is a learning aid, not a substitute for a qualified Quran teacher.

## What it does

For one ayah (Hafs 'an 'Asim), the service returns:
- an audio-quality report;
- the speech-recognition transcript;
- a word-by-word comparison with the canonical Tanzil text;
- descriptive acoustic distances to reference recitations.

Scan identifies which of the 164 practice ayat was recited. Every output uses the states correct / possible error / uncertain / unsupported. No percentage is derived from acoustic distance.

## Components

| Component | What it is | Status (coverage.json) |
|---|---|---|
| Audio quality | Silence, clipping, duration, rough SNR estimate. Engineering thresholds. | available, not validated |
| Transcript | faster-whisper-small (Systran/faster-whisper-small, int8 CPU), unconstrained, no prompt. Alternative: jonatasgrosman/wav2vec2-large-xlsr-53-arabic. Check both models' licences before distribution. | experimental |
| Word alignment | Letter-level alignment of the transcript to canonical words (speech/arabic.py). Fixed engineering thresholds. | experimental |
| Acoustic distance | MFCC-13 (25 ms / 10 ms, per-utterance normalized) + DTW with a 25% Sakoe-Chiba band, against up to 5 reference reciters. | uncalibrated |
| Scan | Trigram shortlist + folded-letter similarity over the transcript; repeated texts are never assigned to one ayah. | experimental |
| Mad duration (research) | Mad letter duration relative to the recording's tempo, from wav2vec2 CTC forced alignment and rule-based mad types (speech/tajwid.py, speech/align.py). Offline only. | unsupported in the app |
| Letter evidence (research) | Expected vs competing letter posterior at confusable letters inside an ayah (spec pairs plus Malay-speaker pairs, tajwid-rules-v2) from the general Arabic wav2vec2 model. Offline only. | unsupported in the app |
| Letter check | One drill syllable (letter + harakah) vs its competitors: peak wav2vec2 posteriors, provisional thresholds, states clear / possible_confusion / unclear / unsupported. Harakah not checked; ض excluded. | experimental (Learn drills) |
| Qalqalah (research) | Closure, release and echo located in the energy contour around the CTC anchor at sughra/kubra positions (speech/sound_rules.py). Offline only. | unsupported in the app |
| Ghunnah (research) | Nasal murmur (low/high band ratio) near the CTC anchor at ghunnah positions. Does not separate ghunnah from plain nasals yet. Offline only. | unsupported |
| Tafkhim/tarqiq, makhraj | Not implemented (makhraj: see the letter check). | unsupported |

## Evidence so far

None of the results below come from learners or teacher labels. All come from published recordings by expert reciters, whose licences are unverified, used for internal evaluation only.

| Measurement | Data | Result | What it does **not** show |
|---|---|---|---|
| ASR accuracy | 49 Al-Fatihah ayat, 7 reciters | faster-whisper-small: folded CER 6.2%, WER 20.2%. wav2vec2: CER 17.8%, WER 61.6%. | Accuracy on learners |
| Words flagged on correct recitation | same 49 clips (203 words) | faster-whisper-small 13.8%, wav2vec2 37.9% | False-alarm rate on learners |
| Deleted-word probe (synthetic cut) | 34 clips | 33/34 flagged (whisper) | Detection of real learner mistakes |
| Scan identification | 326 single-ayah clips, 2 reciters, all 164 ayat | 297 correct, **0 wrong**, 26 ambiguous (true ayah always offered), 3 no match | Partial, noisy or incorrect recitation |
| Reference spread (MFCC+DTW) | 35 Al-Fatihah references, 5 reciters, leave-one-reciter-out | Same ayah by another reciter closer than any other ayah for 28/35. Median distance 3.31 (same ayah) vs 3.46 (nearest other ayah). | Error detection. This is ayah discrimination. |

| Mad duration ratio | same 35 references | Natural mad 1.07–2.62× median letter; mad lāzim 15.6–19.5×, longer than every natural mad 5/5 | Detection of a learner's subtly short mad |
| Shortened-mad probe (synthetic cut of half a natural mad) | 50 edits of the 35 references | All 50 measured shorter; AUC 0.965 against unedited recordings | Real learner mad errors |
| Letter evidence | confusable letters in the 35 references | v1 pairs: expected wins 139/140. v2 pairs: 172/175 (2 of 3 false alarms are ḍād → dāl) | Detection of real substitutions; none were tested |
| Qalqalah | 200 references, 40 ayat | vs other sakin letters AUC 0.66–0.70; unreleased-release probe AUC 0.91 (120/120) | Real learner qalqalah errors |
| Ghunnah | same 200 references | vs plain nasals AUC 0.47/0.39; shortened probe AUC 0.50 (no response) | (measurement not working yet) |
| Letter check probe | 110 expert syllables cut from the 35 references | 73 clear, 31 unclear, 1 false possible confusion (ghayn → rā'), 5 ḍād unsupported | Isolated learner syllables; ث خ ظ (not in Al-Fatihah); real substitutions |

The reference spread is the most important caution for the acoustic distance. Correct recitations of the **same** ayah by different expert reciters are almost as far apart as **different** ayat, so the distance mostly measures voice and style. A learner's distance must not be read as an error signal unless it has been calibrated against teacher labels.

Reproduce the last result with `python -m speech.experiment --reference-spread`.

## Planned evaluation (blocked on data)

`python -m speech.experiment` compares STT-only, MFCC+DTW, a hybrid (STT or DTW), mad duration and letter evidence on the same held-out test speakers. It reports:
- precision, recall, F1 and false-positive rate;
- the confusion counts;
- the rejection rate;
- latency;
- recall per error type;
- ASR WER/CER on clips labelled correct.

`python -m speech.evaluate_letters` does the same for the letter pilot's clips (29 letters × 3 harakat per participant).

Thresholds are chosen on the validation speakers only and applied unchanged to the test speakers. Until both splits contain teacher-labelled correct and incorrect clips, the runner reports `insufficient_labels` and produces no numbers. Reciter-identification or ayah-identification accuracy must never be quoted as assessment accuracy.

## Intended use and limits

- **Intended use:** practice feedback for learners who also study with a teacher, and research into which acoustic evidence is useful.
- **Not for:** certification, grading, ranking learners, or judging tajwid. Apart from the experimental, uncalibrated letter check in the Learn drills, the checker does not assess pronunciation of individual letters. It does not assess harakat, mad, ghunnah, qalqalah or makhraj.
- **ASR limits:** the speech recogniser is general Arabic, not Quran-specific. It can turn a mispronounced word into the correct one (missed error) or mishear a correct word (false alarm). Repetition and silence glitches occur, e.g. an extra word on trailing silence.
- **Thresholds:** all thresholds are engineering defaults and have not been calibrated against teacher labels.

## Versioning

- **Model version:** service version + acoustic version, e.g. `iqra-speech-1.4.0+mfcc13-dtw-band25-v2` (the letter check appends `+letter-peak-v1+tajwid-rules-v2`). It is saved with every service-checked attempt, together with the ASR model id.
- **Feature cache:** keyed by `features-v1+mfcc13-dtw-band25-v2` and the file's checksum.
- **Error-type taxonomy:** `error-types-v1`.
- **Segment measurements:** `ctc-align-v1+tajwid-rules-v3`; ghunnah/qalqalah `sound-rules-v2+tajwid-rules-v3`, recorded in each experiment run and in its cache.
- **Experiment runs:** each run in speech/output/experiments/ records the git commit, the manifest checksum, the feature configuration and the thresholds.
