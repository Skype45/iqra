# IQRA release checklist

Run from a clean checkout of the intended release. Include the new demo routes, views, assets and their licence. Exclude .env, temporary Office files, recordings and database dumps. Check git status and the release diff before tagging.

## Host

- Point the web server document root to public/ only. Configure a trusted HTTPS certificate and HTTP redirect. Keep .env and storage private. Use APP_ENV=production, APP_DEBUG=false, APP_URL=https://your-domain and SESSION_SECURE_COOKIE=true on that host only. Preserve APP_KEY on upgrades. This project reads env at runtime so leave config uncached.
- Supply SMTP credentials and MAIL_FROM_ADDRESS via host secrets. Use IQRA_VERIFY_EMAIL=true for staging. Production requires a code for new password registrations. Existing accounts are unchanged. Verify delivery to a controlled test mailbox and test /forgot, password reset and re-login. A configuration check does not test delivery.
- Set IQRA_FEEDBACK_URL to the respondent link in Ringkasan B2. Confirm IQRA_SUS_URL against B3. Open both in a signed-out browser and verify a trial submission and SUS calculation before inviting participants.
- Run php artisan iqra:preflight and resolve CHECK lines. Run php artisan schedule:run every minute and check php artisan schedule:list. Verify reminders and cleanup logs. Test microphone permissions over HTTPS, speech service availability and fallback. Review consent, file retention and deletion with the school before using student data.

## Backup and recovery

Schedule encrypted off-host snapshots of MySQL and storage/app/class-recordings together during a write pause. Protect APP_KEY separately in a secret manager. Restrict access and agree a retention period that accounts for student deletion requests. Keep backups outside the web root. For a logical MySQL backup, use a configured login path and a unique output filename on a protected volume, for example:

    mysqldump --login-path=iqra-backup --single-transaction --no-tablespaces --result-file=/protected/private/iqra-YYYYMMDD.sql iqra_daily

Check exit status and alert on failed or missing backups. Encrypt the dump before transfer. Before launch, restore a backup into an isolated empty database with outbound mail and push disabled. Restore files and the matching APP_KEY. Verify a test account's encrypted profile, class membership, progress and attachment. Record restore time and outcome, then retire the temporary copy. Never restore over the live database for a drill.

## Acceptance

Use disposable local accounts for node portal.test.cjs and node journey.test.cjs. Use real browser sessions in staging to verify registration and recovery with SMTP, teacher printing, learner and admin access boundaries, and logout on shared devices. Confirm the server still works from a fresh release before switching traffic.