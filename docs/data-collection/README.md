# IQRA pilot data collection: researcher checklist

This kit produces the data that the Phase 5 and Phase 6 gates need: consented learner recordings of Al-Fatihah, independently labelled by qualified teachers. The pilot target from the specification is 20 participants × 7 ayat × 3 takes = **420 clips**. That is a starting point, not proof that the data is sufficient.

IQRA's learners are adults who first learn to pronounce the letters, then recite. The **letter pilot** ([letter_protocol.md](letter_protocol.md)) is shorter, about 10 minutes and 87 clips per participant, and its labels are cheaper. It is the first gate for the experimental letter check in the Learn page.

| Document | For |
|---|---|
| [participant_information_and_consent.md](participant_information_and_consent.md) | Participants (English). A template: adapt it and get ethics approval first. |
| [participant_information_and_consent_ms.md](participant_information_and_consent_ms.md) | Participants (Bahasa Melayu). The same template. |
| [recording_protocol.md](recording_protocol.md) | Whoever runs the recording sessions |
| [annotation_guide.md](annotation_guide.md) | Teachers who label the recordings |
| [letter_protocol.md](letter_protocol.md) | The letter pilot: 29 letters × 3 harakat per participant, the teacher sheet for letter clips and the confusion pairs to confirm |

## Before the first session

1. **Ethics:** get approval from your institution's research ethics committee. Use their consent wording where it differs from the template. Recruit under-18s only with parental consent plus the child's own agreement.
2. **Supervisor and teachers:** agree with your supervisor who the reviewing teachers are, at least two, independent of each other.
3. **Private folder:** create a private, access-restricted folder **outside** the project for:
   - the signed consent forms;
   - the list that links participant IDs (p001, p002, …) to names and contact details.

   This list must never be stored in `speech/dataset/` or in git.
4. **Storage:** choose where the dataset lives (default `speech/dataset/`, which git ignores). Use an encrypted drive or BitLocker, and keep one backup in an equally protected place.
5. **Retention and deletion:** decide how long recordings are kept and when they are deleted, and state it in the consent form.

## For each participant

```
python -m speech.session add --consent-date 2027-01-10 --consent-version v2 [--group "beginner"]
    -> p007 -> validation      (write p007 on the signed form; never write the name in the dataset)
```

The split is fixed now, before anything is recorded or tuned. `--group` is optional: use one grouping consistently (for example experience level or age band), and the tool keeps train/validation/test at about 60/20/20 within each group.

Record the session following [recording_protocol.md](recording_protocol.md), then:

```
python -m speech.session ingest --speaker p007 --dir D:\sessions\p007
python -m speech.manifest
```

Ingest keeps the original files, derives 16 kHz WAV copies, and lists quality problems (too quiet, clipped, too short or long). It adds manifest rows with label `unknown`. Re-record clips with quality problems in the same session if you can. Delete the recordings from the recording device only after ingest has succeeded and the backup is checked.

## Labelling (blind)

```
python -m speech.annotate export --reviewer t01        # speech/dataset/annotations/t01_<date>.csv + .html
    (the teacher fills in the CSV; see annotation_guide.md)
python -m speech.annotate import speech\dataset\annotations\t01_2027-01-20.csv --reviewer t01 --dry-run
python -m speech.annotate import speech\dataset\annotations\t01_2027-01-20.csv --reviewer t01
python -m speech.annotate agreement --reviewers t01,t02
```

Rules for the sheets:
- **Blind:** sheets never show IQRA's transcript or analysis.
- **Independent second review:** a second teacher labels the same clips without seeing the first teacher's sheet.
- **Disagreements:** clips where the teachers disagree count as `unknown`, so they are excluded from evaluation until resolved. Report the agreement figures (raw agreement and Cohen's kappa) with any results.
- **Resolving:** to resolve a disagreement, the teachers discuss the clip, and one of them re-imports a corrected sheet.

## Progress and the evaluation gate

```
python -m speech.session status
python -m speech.experiment          # runs only when validation and test each have correct and incorrect clips
python -m speech.evaluate_letters    # the same rule, for letter clips
```

**Do not change thresholds, settings or code after looking at test-split results.** If something has to change, re-run on validation and record why. Report every result with its sample counts, the reviewer agreement and the limitations (see [model_card.md](../../model_card.md)).

## If a participant withdraws

```
python -m speech.session withdraw --speaker p007 --confirm
```

This deletes the participant's recordings, their manifest rows and their cached features and transcripts, and marks them withdrawn in the registry. Then delete their entry from the private name list and any backup copies, and record the date.
