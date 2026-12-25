# Letter recording protocol and teacher sheet

The letter pilot measures whether IQRA's experimental letter check (`speech/letter.py`) agrees with a teacher. It needs **no ayah recitation**: each participant says the 29 letters with fathah, kasrah and dammah (87 short clips, about 10 minutes). Run it before, or in the same visit as, the Al-Fatihah session in [recording_protocol.md](recording_protocol.md).

Target: 10–20 adult learners for a first look, 20 for the planned pilot (`speech.session` `LETTER_PILOT`). Use the same room, microphone and level rules as the ayah protocol.

## Consent

Letter recordings need **consent form v2** (it adds the letter clips). Participants who signed v1 must sign v2 before they record letters. Register new participants with `--consent-version v2`.

## Session

1. **Explain:** "I will show you one letter with a vowel. Say it once, as you would in the Quran, then stop. Mistakes are fine; nobody will correct you."
2. **Show each prompt on a card or screen** (the table below), in the order shown. Do not say the sound for the participant, and do not show IQRA's Learn page during recording.
3. **One file per prompt**, about half a second of silence before and after, with the syllable said once. If the participant hesitates or says it twice, record another take (`take2`).
4. **Do not correct or give feedback** until the end.
5. **Name the files** `letter_<name>_<harakah>_take<n>.wav`, for example `letter_tha_fathah_take1.wav`. Put them in the participant's folder alongside any ayah files.
6. **Ingest the same day:** `python -m speech.session ingest --speaker p007 --dir <folder>`. Letter clips get the manifest item `letter:<name>:<harakah>`, with no surah or ayah. Re-record a take straight away if ingest reports a quality problem.
7. Check progress with `python -m speech.session status` (it lists letter clips separately).

| # | Letter | name | fathah | kasrah | dammah |
|---|---|---|---|---|---|
| 1 | ا (as hamzah) | alif | أَ | إِ | أُ |
| 2 | ب | ba | بَ | بِ | بُ |
| 3 | ت | ta | تَ | تِ | تُ |
| 4 | ث | tha | ثَ | ثِ | ثُ |
| 5 | ج | jim | جَ | جِ | جُ |
| 6 | ح | hha | حَ | حِ | حُ |
| 7 | خ | kha | خَ | خِ | خُ |
| 8 | د | dal | دَ | دِ | دُ |
| 9 | ذ | dhal | ذَ | ذِ | ذُ |
| 10 | ر | ra | رَ | رِ | رُ |
| 11 | ز | zay | زَ | زِ | زُ |
| 12 | س | sin | سَ | سِ | سُ |
| 13 | ش | shin | شَ | شِ | شُ |
| 14 | ص | sad | صَ | صِ | صُ |
| 15 | ض | dad | ضَ | ضِ | ضُ |
| 16 | ط | tta | طَ | طِ | طُ |
| 17 | ظ | zha | ظَ | ظِ | ظُ |
| 18 | ع | ain | عَ | عِ | عُ |
| 19 | غ | ghain | غَ | غِ | غُ |
| 20 | ف | fa | فَ | فِ | فُ |
| 21 | ق | qaf | قَ | قِ | قُ |
| 22 | ك | kaf | كَ | كِ | كُ |
| 23 | ل | lam | لَ | لِ | لُ |
| 24 | م | mim | مَ | مِ | مُ |
| 25 | ن | nun | نَ | نِ | نُ |
| 26 | ه | ha | هَ | هِ | هُ |
| 27 | و | waw | وَ | وِ | وُ |
| 28 | ي | ya | يَ | يِ | يُ |
| 29 | ء | hamza | ءَ | ءِ | ءُ |

Letters without a defined competitor (for example ب, م) are recorded too: they give the teacher's baseline and show whether new confusion pairs are needed.

## Teacher sheet

Teachers review letter clips in the same blind sheets as ayat (`python -m speech.annotate export --reviewer t01`). A letter clip shows the prompt (for example ثَ) where an ayah would be. For each clip:

| Column | What to write |
|---|---|
| `label` | `correct` if the letter (makhraj and sifat) is acceptable for recitation; `incorrect` if not; `unknown` if you cannot judge (noise, cut off, said twice) |
| `error_type` | for incorrect clips: usually `makhraj` (wrong articulation point), `tafkhim_tarqiq` (heavy/light wrong), `substitution` (clearly another letter) or `harakah` (wrong vowel) |
| `observed_phoneme` | the letter you actually heard, if it was another letter, for example `س` for ثَ said as "sa". Leave empty if it was the right letter said imperfectly |
| `severity` | optional: `jali` or `khafi` |
| `notes` | optional, short, for example "tongue tip not between the teeth" |
| `word_position` | leave empty (letter clips have no words) |

Two teachers should label every clip independently. Disagreements are kept as `unknown` until resolved, as for ayat (see [annotation_guide.md](annotation_guide.md)).

### Confusion pairs to confirm

IQRA compares each letter with letters Malay-speaking learners are commonly reported to substitute. These pairs are a hypothesis (`speech/tajwid.py`, `LEARNER_PAIRS_CONFIRMED = False`). After the pilot, the teachers should confirm, remove or add pairs from what they heard:

| Target | Compared with | Source |
|---|---|---|
| ح | ه | specification |
| ه | ح | specification |
| ع | ء | specification |
| ء / ا | ع | specification |
| ق | ك | specification |
| ك | ق | specification |
| ص | س | specification |
| س | ص | specification |
| ث | س | learner hypothesis |
| ذ | ز | learner hypothesis |
| ظ | ز, ذ | learner hypothesis |
| ض | د | learner hypothesis (not checked by the app: the model prefers د even for experts) |
| ط | ت | learner hypothesis |
| خ | ك, ح | learner hypothesis |
| غ | ر | learner hypothesis |

## After the pilot

```
python -m speech.manifest                 # validate
python -m speech.annotate agreement --reviewers t01,t02
python -m speech.evaluate_letters         # threshold chosen on validation speakers, applied to test
```

`evaluate_letters` reports nothing (`insufficient_labels`) until both the validation and the test speakers have correct and incorrect clips. Only with those numbers, and teacher sign-off on the pairs, should the app's provisional thresholds be replaced and the letter check be described as anything more than experimental.
