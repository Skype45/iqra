# IQRA exhibition

Open /demo on the booth device or select Try IQRA as a guest on the English sign-in screen. Use a separate screen at /demo#live for the leaderboard. Leave this screen open to refresh every five seconds. Use a fresh browser profile on shared devices so visitors cannot access a signed-in member account.

Use a phone-accessible HTTPS deployment for the event. The QR encodes the origin shown in the browser plus /demo. Test from a visitor phone on the venue network. A loopback address points back to the phone. No QR service is contacted. The bundled QR encoder is Kazuhiko Arase's QRCode from qrcode-terminal, distributed under the MIT license in public/demo-qr-LICENSE.txt.

## Walkthrough

1. Choose EN or BM. Play the first ayah, then type Arabic or allow the microphone. Audio playback needs EveryAyah connectivity. Browser speech recognition depends on device support and may use an external provider. The demo sends only a check event to Laravel. Words found in order count even if extra words are present. Scores cover word matching only.
2. Retry to compare with the previous attempt. Use IQRA to return to the garden. Explore the two throat letter pairs and try the five-question surah quiz.
3. View live results. Each quiz submission gets a new guest number. Positive scores rank by correct answers and then server elapsed time, including network delay. The browser allows 60 seconds and the server allows three extra seconds for submission. Counts reflect activity, including retries, and cannot establish unique attendance or learning gains. Laravel cache holds the daily totals and top ten. They reset at midnight in Malaysia or if cache is cleared.
4. Return via IQRA and choose Get certificate after an activity. Enter a name and print or save as PDF. The name stays in the browser. Avoid saving personal files on a shared device.
5. Select New guest between visitors. Guest progress also resets after two idle minutes except for a live display without garden progress. Resetting a guest leaves the daily totals intact.
