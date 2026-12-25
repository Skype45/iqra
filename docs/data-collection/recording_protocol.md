# Recording protocol

Follow the same procedure for every participant, so differences in the data come from the recitation and not from how it was recorded.

## Equipment and room

- **Room:** a quiet room with soft furnishings, no fan or air-conditioner blowing at the microphone, door closed. Note the room in the session log.
- **Microphone:** use one microphone setup for most participants. A USB microphone or a laptop/phone microphone is fine. Note the device. If you have a second device, record a few participants on it too, and note which, so device effects can be checked later.
- **Format:** **WAV** (or FLAC), mono or stereo, 16 kHz or higher, 16-bit. Audacity works: set Project Rate to 44100 or 16000, then File → Export → WAV, signed 16-bit PCM.
  - **Phone recorders:** many save **.m4a**, which IQRA cannot read. Use a recorder app that saves WAV, or convert with Audacity (needs the FFmpeg plug-in) before ingest.
- **Level:** do a test recording first. Loud parts should peak around −6 dBFS, roughly two-thirds of the meter, and must never hit the top (clipping). The microphone should be about 20–30 cm from the mouth, slightly to the side.

## Session

1. **Consent:** check that the signed consent form is complete and register the participant (`python -m speech.session add`). Write the code (p007) on the form.
2. **Explain the session:** one ayah at a time, three takes each, stop at the end of each ayah (waqaf). Recite at your normal pace and style. Mistakes are fine, and nobody will correct you.
3. **Record one file per take.** Leave about 1 second of silence before and after the ayah. Do not read the text to the participant. They may look at a mushaf if that is how they normally recite; note it.
4. **Do not correct, prompt or give feedback** until the whole session is finished. If the participant stops and restarts in the middle of an ayah, keep going and record another take; note it.
5. **Optional scripted errors:** only with the participant's agreement on the consent form. Describe the mistake (for example "shorten the long vowel in word 4"), record it as a separate take, and ingest that folder with `--elicitation scripted`. Scripted errors are analysed separately from natural ones, because they sound different from real mistakes.
6. **Name the files** `<ayah_id>_take<n>.wav`:

   | Ayah | Files |
   |---|---|
   | 1:1 | `001001_take1.wav`, `001001_take2.wav`, `001001_take3.wav` |
   | 1:2 | `001002_take1.wav`, … |
   | … | … up to `001007_take3.wav` |

   Put a participant's files in one folder named after their code.
7. **Ingest the same day:** `python -m speech.session ingest --speaker p007 --dir <folder>`. If ingest reports `too_quiet`, `clipped`, `invalid_duration` or `low_snr`, re-record that take while the participant is still there, under the next take number.
8. **Back up and clean the device:** back up the dataset, check the backup, then delete the recordings from the recording device.

## Session log

Keep a log **without names**. For example, a spreadsheet stored next to the private name list:

| Field | Example |
|---|---|
| Participant code | p007 |
| Date, start time | 2027-01-10 14:30 |
| Device and app | Samson Q2U, Audacity 3.7 |
| Room | Library discussion room 2 |
| Mushaf used | yes / no |
| Notes | take 2 of 1:4 restarted midway; background door noise in 1:6 take 1 |

## Do not

- Do not record in public spaces, or where other people can be heard.
- Do not use cloud transcription, cloud storage without encryption, or messaging apps to move recordings.
- Do not reveal IQRA's analysis to participants or teachers before labelling is finished.
