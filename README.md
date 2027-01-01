# IQRA

IQRA runs on PHP 8.2+ with Laravel 12, MySQL 8, Node 20+ and a modern browser. PHP needs pdo_mysql, Argon2id, OpenSSL, mbstring and the usual Laravel extensions. Keep the web root set to public.

## Local setup

The current workspace is already configured. On a new installation, install the Composer dependencies and create .env from .env.example. Generate an application key once. Keep that key with your database backups because it encrypts saved profiles.

    composer install
    php artisan key:generate
    php setup.php
    php artisan serve

Use http://127.0.0.1:8000 consistently. Browser storage belongs to the exact origin. Changing localhost to 127.0.0.1 or changing the port starts with empty browser storage.

The app opens on the sign-in page. Reading, practice and the recitation check all need an account. Check is the only recitation page: the separate /sebutan pronunciation page is hidden and opens Check until its model is trained. Set IQRA_SEBUTAN=true to bring the page back; it then opens at /sebutan, without a link in the menu.

The CLI setup script expects MySQL on 127.0.0.1. With no IQRA_DB_USER configured it creates a new iqra_daily database and a dedicated local user with a randomly generated password. It writes those credentials to .env. Set IQRA_ADMIN and IQRA_ADMIN_PASSWORD in the setup process environment for a MySQL administrator other than the local development default. For an existing installation set IQRA_DB, IQRA_DB_USER and IQRA_DB_PASSWORD yourself before running setup. The schema operation requires CREATE. The runtime needs only SELECT, INSERT, UPDATE and DELETE on the IQRA database. Avoid Laravel config caching with this prototype, which reads .env at runtime.

## Viewing learning records in Laragon

Open HeidiSQL in Laragon, select the configured database (normally **iqra_daily**) and press F5. Select a table and its Data tab. Use [database/heidisql.sql](database/heidisql.sql) for read-only examples. The tree overview may show estimated counts.

The first installation uses php setup.php. For an existing installation, back up MySQL and the Laravel application key before running php database/upgrade.php from the project root. The CLI needs Node on PATH and a MySQL schema administrator through IQRA_ADMIN and IQRA_ADMIN_PASSWORD. It renames the original members table to users and creates a compatible members view. MySQL schema operations auto-commit. The installer seeds the study catalogue from the bundled files, checks the Arabic and translations and rebuilds signed-in reporting rows from existing saves. Run php database/verify.php to test sync and restore in a transaction that rolls back.

* Guest progress from before accounts were required stays in the browser. Use the same browser and origin to sign in to an empty account and select Profile → Account & backup → Import guest data. Wait for sync before refreshing HeidiSQL.
* Signed-in changes are committed with the encrypted users.snapshot and previous backup. The app still loads personal state from that encrypted copy. Individual study records and selected preferences are now readable by database users. Protect database access and backups. Manual edits to report rows do not update the browser and can be overwritten on sync.
* Quran reading loads surahs and ayahs from MySQL, with the bundled files as a fallback. The flashcards table references the 164 practice ayat. The installer creates the current daily set. Later quiz dates are materialized as users sync. Quiz results store one row per answered question. Flashcard progress stores daily ratings separately from extra surah practice.
* Recitation errors contain positions, categories and expected reference words. No recorded audio or learner transcript is retained in these tables. Pronunciation results may indicate an unavailable model. Historical results without error details cannot reconstruct them.

## Learning system

Home, Learn, Hafazan, Check, Progress and Profile form the main navigation. Reading, search, bookmarks and practice are limited to Al-Fatihah and surahs 93 through 114 (164 ayat). The app serves only these 164 ayat and their translations. Lesson audio and flashcards use this same set. The original files stay intact for archival purposes. The existing garden and theme controls are retained.

Learn is a pronunciation path that leads to the recitation check:

1. **Letters:** 28 letters plus Hamzah, short vowels, articulation regions and guided sound practice.
2. **Words:** the letter in Quran words, with reciter audio and the learner's own recording side by side.
3. **Ayah:** a Check of an ayah that contains the letter.

A "Letters to practise" panel collects letters from experimental letter checks and from words flagged in Check. When the speech service is running, Practice offers an experimental letter check against commonly confused letters (uncalibrated; see the speech README). Flagged words in a Check link back to the matching letter drills. Flashcards, the daily quiz, the lesson path and the daily reflection are on the Hafazan page. Examples are Quranic words from the existing word audio provider. These materials and illustrative diagrams need teacher review. Hafazan supports guided and hidden practice, repeated playback, manual completion and Murajaah for 23 surahs. Use Check for individual ayat, full surahs, continuation or random tests from memorized ayat. Scores represent normalized word matches. Pronunciation feedback requires independently validated sound models.

Microphone checks of single Al-Fatihah ayat are recorded in the browser and analysed by the IQRA speech service through Laravel; audio is processed in memory and not stored. Other surahs and full-surah tests use the browser's speech recognition, which in Chrome and Edge sends audio to the browser provider; the Check screen states which applies under the microphone button. See [speech setup and evaluation](speech/README.md) for the optional Python service. Run node journey.test.cjs for logic tests. With Laravel running on 127.0.0.1 port 8123, run node browser-smoke.cjs for Chrome tests. It needs MySQL, registers a throwaway account and removes it afterwards; set PHP to the php executable if it is not on PATH. Set CHROME to override the browser executable and IQRA_TEST_SPEECH to 1 to include the running speech service.

New XP comes from Hafazan (20 XP) and Check (15 XP) once per ayah per mode each day. A full-surah test credits exact ayat in order. Reading and translation can complete missions without awarding XP. Earlier balances are retained.

## Using IQRA

* Choose a goal on Home. Changes affect unfinished goals. Completed goals remain credited. The decorative weather cycles locally and does not require location access.
* Learn offers a daily five-question quiz, a vocabulary card, a reflection prompt, a dua and review dates. Completing the quiz unlocks a garden item. Review intervals after scheduled completion are 1, 2, 3, 7, 16 and 30 days.
* Progress compares the latest seven local dates with the previous seven. Hafazan counts distinct ayat logged each day.
* Register from the sign-in page with an email and a password of at least 6 characters. Registration does not verify email ownership. Import guest data only into an empty account. Guest data remains separate. Sign out on shared devices to remove the active account cache. Signed-in profiles are cached locally for offline use.
* Online changes sync after a short delay. Reload on other devices to retrieve changes. Profile can load the server copy, resolve conflicting revisions or restore the previous server save. This is a single rollback slot, not an archival backup. The sync endpoint accepts up to 1.5 million characters per snapshot. Keep PHP request size limits above the encoded request size.
* Circles are private by invite code. Treat the code as confidential. Family and friends count ayat logged after joining. Group practice counts unique ayat from the 23 practice surahs. The 30-day challenge counts dates on which at least one member read since joining. Members manually share updates. The server stores contributed references or dates and shows only group totals and participant counts. Leaving removes your contribution.
* The Profile reminder is device-specific. Without a background worker, the page must be open during the chosen minute. Online recitation needs audio hosting. Browser speech recognition may transmit audio to the browser provider. Typed Arabic is available. Scores reflect word matching only.
* Use the browser install menu or Add to Home Screen after the first online load. Offline reading includes both translations and works while an account is signed in on the device. Account and circle requests bypass the offline cache.

## Classes, teachers and admin

Existing installations: back up the database, then run `php database/upgrade.php`. New installations get the tables from `setup.php`.

1. Register an account in the app, then make it the first admin: `php artisan iqra:make-admin you@example.com`. Sign in again to open `/admin`.
2. Teachers choose **Teacher** when they register, or apply later in **My class**. An admin approves them in `/admin`.
3. The teacher creates a class in `/teacher`, gives learners its code, and shares materials, exercises and recitation tasks with due dates. Learners join in **My class** and agree to share their progress.

Class recordings and files are encrypted in `storage/app/class-recordings` with `APP_KEY`; changing the key makes them unreadable. `php artisan iqra:purge-recordings` deletes recordings and answers older than 90 days. It runs daily only where the Laravel scheduler runs.

Test with a local server on port 8123: `node portal.test.cjs` (set `PHP` if php is not on PATH).

## Passwords and deleting an account

* **Forgot your password?** on the sign-in page emails a link that works once, for 1 hour. Set the MAIL_ values in .env (see .env.example) and set APP_URL to the public address, because the link uses it.
* Without email, run `php artisan iqra:reset-link person@example.com` and give the link to that person. Check who is asking first: the link opens their account.
* Members change their password in Profile. Changing or resetting it signs out their other devices.
* Members delete their own account in Profile. This removes their progress, backup, circle contributions, class work and recordings from the live database and storage. Existing database backups are not changed. Teachers archive their classes first; archived classes are deleted with the account. The last admin cannot be deleted.

Signed-in requests are limited per account. Sign-in is limited to 8 attempts a minute per email at one address and 60 a minute per address. Behind a reverse proxy, configure Laravel's trusted proxies, or every visitor appears to share one address.

Test with a local server on port 8123: `node account.test.cjs`.

## Google sign-in

Create a web application OAuth client and register the exact callback on the deployment origin, for example http://localhost:8000/google/callback for local testing. Download the web client JSON to storage/app/google-client.json outside the public directory, or set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI in .env and restart PHP. The login screen enables Google only when the current origin matches the callback. Keep credentials private. Use the matching hostname for the initial login. Password and Google accounts with matching addresses are not automatically linked. See [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect).

## Background reminders

Run node push.cjs init once per deployment (also run by setup.php). Preserve storage/app/vapid.pem privately and deploy the corresponding public/push-key.txt. Configure PUSH_CONTACT with a real monitored mailto address or HTTPS contact URL. Run the Laravel scheduler continuously with Node on its PATH.

    php artisan schedule:work

For a production deployment run php artisan schedule:run every minute through your process manager instead. Use HTTPS with a valid certificate and allow outbound connections to supported push providers. Users opt in under Profile. The worker signs empty Web Push requests using [RFC 8292](https://www.rfc-editor.org/rfc/rfc8292), and the service worker supplies the generic notification text. Run php artisan iqra:reminders --dry-run to check due subscriptions without sending notifications. Changing device time zones requires saving the reminder again.

## Verification and deployment limits

See [production checklist](docs/production.md). Run `php artisan iqra:preflight` on the release host.

    node journey.test.cjs
    php artisan route:list --except-vendor
    php artisan schedule:list

Before public deployment configure HTTPS, disable debug output, require secure session cookies, protect .env and storage, and arrange database backups. Production requires email verification for new password registrations. No live Google or push delivery credentials are included. Quran text and translations remain unchanged. See ATTRIBUTION_AND_LICENCES.md.
