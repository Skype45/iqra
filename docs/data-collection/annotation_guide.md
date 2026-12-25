# Annotation guide for teachers

Thank you for helping. You will listen to short recordings of learners reciting single ayat of Al-Fatihah (Hafs 'an 'Asim) and mark what you hear. Your judgements are the standard the IQRA program is measured against, so please label what you hear, as you would in class.

## What you receive

From the researcher you get two files with the same name:
- `t01_<date>.csv`: one row per recording, which you fill in using Excel or LibreOffice;
- `t01_<date>.html`: a page that plays each recording, in the same order, with the ayah and its numbered words.

Open the HTML page from inside the dataset folder so the recordings play. The page does **not** show what the IQRA program thinks, on purpose. Please do not look at IQRA's results for these recordings, and do not discuss specific recordings with the other teacher until you have both finished.

## How to fill in a row

| Column | What to write |
|---|---|
| `label` | `correct`: no mistake you would correct in class. `incorrect`: at least one mistake. `unknown`: you cannot decide, for example the recording is unclear or cut off, or it is a matter of legitimate variation you are unsure about. **Leave it empty** to skip the clip for now. |
| `error_type` | For `incorrect` only. One of the types in the table below. |
| `word_position` | For `incorrect` only, if you can: the number of the word where the mistake is, using the numbering in the `words` column (`1:بِسْمِ 2:ٱللَّهِ …`). |
| `severity` | Optional, for `incorrect` only. `jali` for a clear error (lahn jali, e.g. one that changes a letter, a vowel or the meaning) or `khafi` for a subtle error (lahn khafi, a matter of refinement). Leave it empty if unsure. |
| `start_ms`, `end_ms` | Optional. Where in the recording the mistake is, in milliseconds. Most teachers leave these empty. |
| `expected_phoneme`, `observed_phoneme` | Optional. What should have been said and what was said, e.g. `ح` and `ه`. |
| `notes` | Anything useful, e.g. "restarted", "background noise", "acceptable variant?". |

**Several mistakes in one recording:** copy the row (the whole line) once per mistake, and give the same `label` (`incorrect`) on each copy. **Do not** put two labels on one recording.

Do not change the `file`, `ayah_id`, `ayah_text` or `words` columns. Save as **CSV UTF-8** when you finish, then return the file to the researcher.

## Error types (`error-types-v1`)

| Type | Use for |
|---|---|
| `omission` | A word or letter left out |
| `addition` | An extra word, letter or repetition |
| `substitution` | One letter or word said as another (e.g. ح as ه, ق as ك, س as ص) |
| `harakah` | Wrong short vowel, sukun or shaddah |
| `mad` | Long vowel too short, or too long where not allowed |
| `ghunnah` | Missing or wrong nasalization (ghunnah) |
| `qalqalah` | Missing or wrong qalqalah |
| `tafkhim_tarqiq` | Heavy/light (tafkhim/tarqiq) error |
| `makhraj` | Articulation point clearly wrong but not heard as another letter |
| `waqaf` | Wrong stop or start |
| `other` | Anything else; please describe it in `notes` |

If a mistake fits two types, choose the one you would correct first. A mistake that changes a letter into another is `substitution`, not `makhraj`.

## Small examples

| file | label | error_type | word_position | severity | notes |
|---|---|---|---|---|---|
| participants/p004/001002_take1.wav | correct | | | | |
| participants/p011/001002_take3.wav | incorrect | substitution | 1 | jali | ح said as ه |
| participants/p011/001002_take3.wav | incorrect | mad | 4 | | |
| participants/p002/001005_take2.wav | unknown | | | | recording cut off |

## Questions

Ask the researcher about how to fill in the sheet, not about what IQRA found. If you change your mind about a recording after returning the sheet, tell the researcher; you will get a new sheet and your new answer replaces the old one.

## Letter clips

Some clips are a single letter with a harakah (the sheet shows, for example, ثَ instead of an ayah). Label them as described in [letter_protocol.md](letter_protocol.md#teacher-sheet): judge the letter, write the letter you actually heard in `observed_phoneme` when it was another letter, and leave `word_position` empty.
