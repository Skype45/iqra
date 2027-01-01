# IQRA app changelog

Speech-service changes are listed in [speech/CHANGELOG.md](../speech/CHANGELOG.md).

## One next step on Home (2027-01-01)

- Home starts with a single next step: a word flagged in the latest check, a letter that may have been confused, reviews due, the next letter, or the next ayah to check. People whose goal is memorising get due reviews first.
- A flagged word clears after a clean check of that ayah. After two checks in one day it waits until the next day, because the check can be wrong.
- The garden, XP, quiz and missions are now below it.

## One recitation page (2027-01-01)

- Check is the only recitation page. The experimental `/sebutan` page is hidden until its model is trained, and old links to it open Check. `IQRA_SEBUTAN=true` brings it back.

## Passwords, account deletion and fairer limits (2027-01-01)

- Limits are counted per account, not per network, so a class on one Wi-Fi no longer shares 8 sign-ins and 10 recitation checks a minute.
- Forgotten passwords: a link by email that works once, for 1 hour. Without email set up, `php artisan iqra:reset-link` makes the link.
- Profile has Change password and Delete account. A new password signs out other devices. Deleting an account erases its progress, class work and recordings.
- No database change. Everyone signs in once more after this update.

## Editing materials and tasks (2026-12-30)

- Teachers can edit a shared item: title, announcement, link, file (replace or remove), whether it is required, and the due date. Telling students about the change is optional.
- Once a student has answered, the surah, ayah or letter cannot change; everything else can. Answers already sent are kept.
- A new due date sends new reminders.

## Class materials, exercises and due reminders (2026-12-30)

- Teachers can share their own material or exercise with a class: an announcement, a Word, PDF, JPG or PNG file up to 10 MB, a tutorial link, or any mix of them. Files and links can also go with a recitation or letter task.
- Each item is either required, with an optional due date, or for reading only. The teacher sees who has not sent an answer.
- Students get a notification that opens the item. For required work they can send a file, a recording, or mark it as done. Late answers are accepted and labelled.
- Students are reminded once when required work is due by tomorrow and once when it is overdue. Reminders appear when they open IQRA.
- Files are checked by content, encrypted outside the public folder and only ever downloaded, never opened inside the site. Answers are removed after 90 days like recordings; class materials stay until the teacher deletes them.
- Existing installations: back up, then run `php database/upgrade.php`.

## General users (2026-12-30)

- New account type for people who learn on their own: every lesson, no classes, and no teacher sees their progress. It is a choice on the register form.
- General users can switch to a student account to join a class, and back once they have left their classes. Progress is kept.
- Admins can filter by and assign the role, but not while the person is in a class.
- Existing installations: back up, then run `php database/upgrade.php`. Existing accounts keep their role.

## Notifications (2026-12-30)

- A bell in the learning app and on the class, teacher and admin pages shows unread notifications. Choosing one opens the right page.
- Learners: new assignments, reviews, comments, removal from a class. Teachers: learners joining or leaving, new work, application results, classes archived by an admin. Admins: new teacher applications. Everyone: role changes.
- The bell checks for news every minute while the page is open. Nothing is sent by email or to a closed browser. Notifications are deleted after 90 days with class recordings.
- Existing installations: back up, then run `php database/upgrade.php`.

## Clearer teacher and admin pages (2026-12-30)

- Teacher: each class has four sections (To review, Learners, Assignments, Settings), a short checklist for new classes, a copy button for the class code and one-tap review results.
- Admin: four sections (Teacher applications, Accounts, Classes, Activity), a role filter and an explanation of each role.
- The browser Back button and refresh keep the open section.

## Shorter passwords (2026-12-30)

- Passwords now need at least 6 characters instead of 12, letters or numbers. Existing passwords still work.

## Student or teacher at registration (2026-12-30)

- The register form asks whether the new account is for a student or a teacher. Teachers give their name and institution, which files the application at once; an admin still approves it before the teacher page opens.
- Accounts made with Google start as students and can apply in My class.

## Classes, teachers and admin (2026-12-30)

- Accounts now have a role: learner, teacher or admin. Existing accounts are learners.
- **My class** (`/class`): join with a class code after agreeing to share progress, see assignments, send a recording or mark work as done, read the teacher's reviews and comments. Learners can delete a recording or leave the class at any time.
- **Teacher** (`/teacher`): classes, assignments (surah, ayah or letter), learner progress, recordings to review and comments. A teacher sees only their own classes and never sees learners' email addresses.
- **Admin** (`/admin`): approve teacher applications, change roles, archive classes and read the activity log. Admins cannot open learning records, comments or recordings.
- Class recordings are the only audio IQRA stores. They are sent only when the learner presses Send, encrypted outside the public folder, and removed after 90 days by `iqra:purge-recordings`, which needs the Laravel scheduler. Check and Learn recordings are still not stored.
- The teacher's result is "Correct" or "Needs practice". No pronunciation score is shown, and letter-check results stay labelled experimental.
- Fixed: `database/upgrade.php` and `setup.php` failed because the catalogue script still opened renamed files.

## Letter audio, Check-style letter practice and Malay text (2026-12-30)

- Fixed: after sign-in, a browser holding an old cached script could show "Connect to the internet and sign in". Every script and stylesheet address now carries a version.
- Tapping a letter in Learn says it with the device's Arabic voice (a computer voice). Devices without one play the reciter's example word.
- Letter practice follows the Check flow: Start, Stop, then the result. The recording is sent to the speech service automatically, for the 15 letters it can check. Other letters are played back to compare. The letter check stays experimental and shows no score.
- The Check page no longer describes the transcription method. The privacy notice is kept under a "Privacy" link.
- Added 70 missing Malay translations, including three makhraj guides. The tajwid wording needs a teacher's review.

## Sign-in required (2026-12-30)

IQRA now opens on the sign-in page. The app, Quran data, speech routes and `/sebutan` all need an account; guest use is gone.

- After sign-in the learner goes to the page they asked for, or Home. New accounts start on Profile, where guest progress already in the browser can be imported.
- Signing out returns to the sign-in page. Offline use works only while an account is signed in on the device.
- Tests: the browser smoke tests check the gate and use a throwaway account.

## Ghunnah and qalqalah measurements, research only (2026-12-26)

No change to the app. Ghunnah and qalqalah stay **unsupported** in the recitation check until teacher-labelled validation.

The speech service can now mark where the text expects ghunnah and qalqalah, and measure them offline on recordings.

On 200 expert reference recordings, the qalqalah measurement responds:
- qalqalah letters vs other letters with sukun: AUC 0.66–0.70;
- an unreleased-qalqalah probe: AUC 0.91.

The ghunnah measurement does not yet tell a ghunnah from an ordinary nasal (AUC 0.47). See [speech/README.md](../speech/README.md).

## Learn becomes the pronunciation path to the recitation check (2026-12-25)

Learn now serves IQRA's main purpose, checking recitation accuracy. It leads from letters to a checked ayah:

1. **Letters:** makhraj lessons and the experimental letter check (unchanged).
2. **Words:** a letter inside Quran words from the practice ayat, with the letter highlighted. The learner plays the reciter's word audio, records, and compares the two side by side. Words are not checked automatically, so no new unvalidated claim is made.
3. **Ayah:** opens Check on a practice ayah that contains the letter (assessable ayat first).

- **Letters to practise:** a panel built from the latest experimental letter checks (possible confusions) and from words flagged in the last 20 Check attempts. Each letter links to its drill, its words and an ayah to check. It is worded as a prompt, and a teacher decides.
- **Moved to Hafazan, nothing deleted:** Flashcards, Daily quiz, Path, the daily reflection and the sound toggle are now in the "Memorise and understand" section, below Murajaah. The Home "Daily quiz" mission opens Hafazan.
- Malay translations for all new strings; service worker cache `iqra-shell-v39`.

## Letter check for adult learners (2026-12-25)

IQRA's learners are adults learning on their own: first the letters, then recitation. This release builds the letter-first path. Its accuracy is not yet validated.

- **Learn → Practice:**
  - harakat tabs, so the learner records ثَ, ثِ or ثُ;
  - for letters with a reliable competitor, "Check letter (experimental)" sends the clip to the speech service (`/speech/letter`);
  - the result is tentative: clear, possible confusion naming the other letter, unclear, or not checked;
  - it shows both letters' articulation tips, the example and the learner's recording side by side, a "Practise the difference" link, and practice ayat that contain the letter (assessable ayat first).
- The old "Send to IQRA for sound assessment" button is replaced. Its classifier was never approved, so it always answered "unavailable".
- **Check → Recording analysis:** flagged words now list "Letters to practise", linking to the drill of each confusable letter they contain. This is worded as a suggestion, not a diagnosis.
- Contrast pairs add خ/ح/ك, ث/س and غ/ر, the substitutions Malay-speaking learners commonly make. They still need teacher confirmation.
- Letter checks are saved locally (`letterChecks`: date, letter, harakah, status, competitor). No audio is stored.
- **Data kit:**
  - [letter_protocol.md](data-collection/letter_protocol.md): 29 letters × 3 harakat, about 10 minutes per participant, with the teacher sheet and the pairs to confirm;
  - consent forms v2 add letter recordings;
  - ingest refuses letter clips under consent v1.
- All new strings have Malay translations; service worker cache `iqra-shell-v38`.
- Gate status: **open.** The letter pilot (10–20 adult learners, two teachers) has to report validation and test numbers before the thresholds are replaced or the check is described as more than experimental.

Rollback: `git revert` this commit. The `item` manifest column is ignored by earlier code.

## Phase 6 (part 2) — Segment measurements, research only (2026-12-25)

- Offline measurements for two of the spec's Semester 2 items: mad duration relative to tempo, and competing-letter evidence for ḥā/hā, ʿayn/hamza, qāf/kāf and ṣād/sīn. They come from rule-based tajwid context and forced alignment with the wav2vec2 model. Not used by the app or `/check`.
- Reference sanity check and synthetic probe results are in the speech README ("Segment measurements") and the model card. The experiment runner can calibrate both measurements once teacher labels exist.
- Not done, by design:
  - 23-surah assessment, which the spec allows only after validation;
  - ghunnah, qalqalah and tafkhim/tarqiq detectors;
  - any threshold or score shown to learners.
- Gate status: **open.** It needs expert-labelled validation and test results (see docs/data-collection/).

Rollback: `git revert` this commit; nothing outside speech/ research tooling depends on it.

## Phase 6 (part 1) — Data-collection kit (2026-12-25)

Phase 6 (detectors, calibration, 23-surah assessment) needs teacher-labelled learner recordings, which do not exist yet. This part builds what is needed to collect them. Nothing in the app changes.

- [docs/data-collection/](data-collection/README.md):
  - researcher checklist;
  - participant information and consent template in English and Malay (needs ethics-committee adaptation; the Malay text needs native review);
  - recording protocol;
  - teacher annotation guide with the error taxonomy and jali/khafi severity.
- Tooling: `speech.session` (registry with splits fixed before recording, ingest, withdrawal, progress) and `speech.annotate` (blind sheets, validated import, two-reviewer agreement). Details in speech/CHANGELOG.md.
- Gate status: **still open.** The next step is outside the code: ethics approval, recruiting participants, recording sessions and teacher labelling.

Rollback: `git revert` this commit. The manifest columns added are optional, and older manifests still load.

## Phase 5 — Dataset and experiment tooling (2026-12-25)

- Offline research tooling in speech/ (no app or UI changes): manifest validator with the spec columns, reference import with checksums, feature extraction, labelled plots and an experiment runner. Details in [speech/CHANGELOG.md](../speech/CHANGELOG.md) 1.3.1 and the speech README section "Dataset and experiments".
- New [dataset_card.md](../dataset_card.md) and [model_card.md](../model_card.md) at the project root.
- The speech service now compares against 35 locally imported Al-Fatihah references (licence unverified) instead of downloading them at request time.
- Gate status: **open.** The spec requires a demonstration on real, authorized learner audio. No consented participant recordings or teacher labels exist yet, so the STT / DTW / hybrid comparison reports `insufficient_labels`. The reference-only demonstration shows the acoustic distance barely separates ayat across reciters (28/35), which supports keeping it uncalibrated.

Rollback: `git revert` the Phase 5 commit and delete speech/dataset/ (gitignored) to return to downloaded references.

## Phase 4 — Scan: identify any practice ayah (2026-12-25)

- Check page: new test type "Scan · identify any ayah". The learner recites without choosing an ayah; `POST /speech/scan` (routes/speech.php, same validation, error mapping and 10-per-minute throttle as `/speech/check`) returns the identified ayah or a choice list.
- A clear match switches to an ordinary ayah test for that ayah and shows "Identified ayah". Al-Fatihah gets the server word check from the same recording; other ayat are scored from the scan transcript with the existing word check. Ambiguous results (repeated or contained texts, close scores, partial recitation) show every candidate, and IQRA does not choose for the learner. Server-checked attempts from Scan are saved with `scan: true`.
- Scan needs the speech service; without it the page says so instead of falling back to browser recognition. The privacy line covers Scan. New strings have Malay translations.
- Service worker cache bumped to v37.
- Tests: Scan unavailable/available, the choice list and choosing a candidate in journey.test.cjs; `IQRA_TEST_MIC_SCAN=1` in browser-smoke.cjs records a WAV in Scan mode through Chrome's fake microphone.
- Measured accuracy and limits: see speech/README.md ("Scan").

Rollback: `git revert` the Phase 4 commit. Choosing an ayah keeps working without Scan.

## Phase 3 — Laravel recitation check wired to the speech service (2026-12-25)

- `GET /speech/coverage` and `POST /speech/check` in routes/speech.php. The service URL and timeout come from `IQRA_SPEECH_URL` and `IQRA_SPEECH_TIMEOUT` (added to .env.example). Service error codes and messages pass through: 422 for unusable audio, 503 when unavailable or busy. The existing `/speech` route is unchanged apart from the configurable URL.
- New public/recitation-service.js: MediaRecorder capture for ayat in the service's coverage (Al-Fatihah), with idle, recording, uploading, analysing, result and error/retry states. Reference audio is paused before recording. Microphone denial, device loss, a hidden tab and navigation away are handled, and the stream is always released. A 29-second cap applies. Uploaded files for covered ayat use the same route.
- Server word alignment feeds the existing result screen through a shared `recordWords()` (speech-practice.js), with tentative labels and an expandable "Recording analysis (experimental)" panel. Saved attempts add `source`, `ayah_id`, `model_version` and `asr_model`.
- Privacy line under the microphone button: IQRA-server wording for covered ayat, browser-provider wording (Chrome/Edge send audio to e.g. Google) elsewhere. All new strings have Malay translations in public/language.js.
- Kept: 164-ayah scope, browser recognition for other surahs, typed checks, XP and progress rules.
- Tests: service-result logic in journey.test.cjs. browser-smoke.cjs now records a real Al-Fatihah WAV through Chrome's fake microphone (`IQRA_TEST_MIC_FILE`), and the browser-recognition mock moved to Al-Ikhlas.
- Not yet: MySQL reporting columns for model version and source (the data is in the encrypted snapshot), and the Scan mode (Phase 4).

Rollback: `git revert` the Phase 3 commit, or set `IQRA_SPEECH_URL` to an unreachable address. Covered ayat then fall back to browser recognition.
