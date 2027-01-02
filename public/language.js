// English is the authoring language. Keep UI preferences separate from Quran translations.
;(()=>{
const messages=new Map(`
Home|Utama
Learn|Belajar
Check|Semak
Learning|Pembelajaran
Progress|Kemajuan
Profile|Profil
Learning Progress|Kemajuan Pembelajaran
Learning progress →|Kemajuan pembelajaran →
Search Quran|Cari dalam Al-Quran
Search the Quran|Cari dalam Al-Quran
Read Quran|Baca Al-Quran
Search|Cari
Search classes|Cari kelas
Quick guide|Panduan ringkas
Dismiss guide|Tutup panduan
Website feedback|Maklum balas laman web
Open Learn to choose a lesson.|Buka Belajar untuk memilih pelajaran.
Use Check to practise recitation.|Gunakan Semak untuk berlatih membaca.
Open Progress to see your learning history.|Buka Kemajuan untuk melihat sejarah pembelajaran.
Join a class using your teacher’s code.|Sertai kelas menggunakan kod guru anda.
Open To do and send your answer.|Buka Perlu dibuat dan hantar jawapan anda.
Check Sent for feedback from your teacher.|Semak Telah dihantar untuk maklum balas guru.
Create a class and share its code.|Cipta kelas dan kongsi kodnya.
Open Materials and tasks to assign work.|Buka Bahan dan tugasan untuk memberi tugasan.
Open Learners to print a progress report.|Buka Pelajar untuk mencetak laporan kemajuan.
Select a statistic to filter the list.|Pilih statistik untuk menapis senarai.
Review teacher applications before approving them.|Semak permohonan guru sebelum meluluskannya.
Open Activity to review recent changes.|Buka Aktiviti untuk menyemak perubahan terkini.
Print / Save PDF|Cetak / Simpan PDF
Class submission rate|Kadar penghantaran kelas
Learners with pending work|Pelajar dengan tugasan belum selesai
Send verification code|Hantar kod pengesahan
Verification code|Kod pengesahan
Invalid or expired code. Request a new code if needed.|Kod salah atau tamat tempoh. Minta kod baharu jika perlu.
Check your email. The code expires in 10 minutes.|Semak e-mel anda. Kod sah selama 10 minit.
Unable to send code. Please try again later.|Kod gagal dihantar. Sila cuba lagi nanti.
Too many requests. Try again later.|Terlalu banyak permintaan. Cuba lagi nanti.
No matching classes.|Tiada kelas yang sepadan.
Show all classes|Papar semua kelas
Main|Utama
Personal|Peribadi
# day streak|# hari berturut-turut
Daily activity|Aktiviti harian
What brings you to IQRA?|Apakah matlamat anda di IQRA?
Read consistently|Baca secara konsisten
Memorise surahs|Hafal surah
Improve recitation|Perbaiki bacaan
Explore meanings|Fahami makna
Complete 23 surahs|Lengkapkan 23 surah
Relaxed|Santai
Consistent|Konsisten
Dedicated|Intensif
Custom|Pilihan sendiri
ayat daily|ayat sehari
Save goal|Simpan sasaran
Daily commitment|Komitmen harian
Goal saved. Completed reading goals stay locked for today.|Sasaran disimpan. Sasaran yang dicapai hari ini dikekalkan.
My Quran Garden|Taman Al-Quran Saya
Level #|Tahap #
Beginner|Pemula
Intermediate|Pertengahan
Advanced|Lanjutan
Foundation|Asas
# XP to next level|# XP ke tahap seterusnya
# XP to level #|# XP ke tahap #
# reading goals reached|# sasaran bacaan dicapai
# flowers|# bunga
Continue|Teruskan
Garden collection|Koleksi taman
Garden achievements|Pencapaian taman
Show garden achievements|Lihat pencapaian taman
Complete the daily quiz to unlock decorations.|Lengkapkan kuiz harian untuk membuka hiasan.
Meadow|Padang rumput
Sunset|Senja
Lagoon|Lagun
# items|# item
Milestones|Pencapaian penting
Listen|Dengar
Practice|Latihan
Evaluate|Nilai
Improve|Perbaiki
More ways to practise|Cara lain untuk berlatih
Your next step|Langkah anda seterusnya
Practise this word|Latih perkataan ini
From your last check of|Daripada semakan terakhir anda bagi
Practise word|Latih perkataan
Practise this letter|Latih huruf ini
It may have sounded like another letter|Mungkin kedengaran seperti huruf lain
Practise letter|Latih huruf
Review what you memorised|Ulang kaji hafalan anda
# ayat due today|# ayat perlu diulang kaji hari ini
Start review|Mula ulang kaji
Start with this letter|Mulakan dengan huruf ini
Continue with this letter|Teruskan dengan huruf ini
Listen, then say it|Dengar, kemudian sebut
Open lesson|Buka pelajaran
Start check|Mula semak
Keep your memorisation fresh|Kekalkan hafalan anda
Practise the next ayah in Hafazan|Latih ayat seterusnya dalam Hafazan
Open Hafazan|Buka Hafazan
# lessons completed|# pelajaran selesai
# / # surahs memorized|# / # surah dihafal
Start an ayah test|Mulakan ujian ayat
Practise next ayah|Latih ayat seterusnya
# due|# perlu diulang
Daily quiz|Kuiz harian
Practise Hafazan|Latihan hafazan
Quick access|Akses pantas
Bookmarks|Penanda
Circles|Kumpulan
Quote of the Day|Petikan hari ini
Daily missions|Misi harian
Read # ayat|Baca # ayat
Memorize or review # ayat|Hafal atau ulang kaji # ayat
Check a recitation|Semak bacaan
Read a translation|Baca terjemahan
Recitation +# XP per ayah daily|Bacaan +# XP bagi setiap ayat sehari
Last 7 days|7 hari terkini
Best streak|Rekod terbaik
# days|# hari
Sat|Sab
Sun|Ahd
Mon|Isn
Tue|Sel
Wed|Rab
Thu|Kha
Fri|Jum
Achievements|Pencapaian
Journey map →|Peta pembelajaran →
First step|Langkah pertama
Locked|Terkunci
Unlocked|Dibuka
Read one ayah|Baca satu ayat
Consistent reader|Pembaca konsisten
# consecutive days|# hari berturut-turut
Night reader|Pembaca malam
Read from 8 pm to 5 am|Baca antara 8 malam hingga 5 pagi
Explorer|Peneroka
Complete # surahs|Lengkapkan # surah
Dedicated learner|Pelajar tekun
Practice collection|Koleksi latihan
Read all # practice ayat|Baca kesemua # ayat latihan
Explore surahs|Terokai surah
View all|Lihat semua
Popular|Popular
Short surahs|Surah pendek
Recently opened|Baru dibuka
The Opening|Pembukaan
The Morning Hours|Waktu Duha
The Consolation|Kelapangan
The Fig|Buah Tin
The Clot|Segumpal darah
The Power, Fate|Kemuliaan
The Evidence|Bukti nyata
The Earthquake|Gempa bumi
The Chargers|Kuda yang berlari kencang
The Calamity|Hari Kiamat
Competition|Bermegah-megah
The Declining Day, Epoch|Masa
The Traducer|Pengumpat
The Elephant|Gajah
Quraysh|Quraisy
Almsgiving|Barang keperluan
Abundance|Nikmat yang banyak
The Disbelievers|Orang kafir
Divine Support|Pertolongan
The Palm Fibre|Sabut
Sincerity|Keikhlasan
The Dawn|Waktu subuh
Mankind|Manusia
meccan|Makkiyah
medinan|Madaniyah
Lessons|Pelajaran
Flashcards|Kad imbas
Path|Laluan
Quran foundations|Asas Al-Quran
Learn the sounds|Belajar sebutan
Mark complete|Tandakan selesai
Next letter →|Huruf seterusnya →
Choose a letter|Pilih huruf
Choose a word|Pilih perkataan
About these examples|Tentang contoh ini
Letters are spoken by your device's Arabic voice, a computer voice: use it as a guide and follow a teacher or reciter for exact makhraj. Listen for the highlighted sound in a Quranic word. Examples use Quran.com word audio. Articulation guidance is introductory and needs teacher review.|Huruf disebut oleh suara bahasa Arab peranti anda, iaitu suara komputer: gunakannya sebagai panduan dan ikut guru atau qari untuk makhraj yang tepat. Dengar bunyi yang diserlahkan dalam perkataan Al-Quran. Audio contoh daripada Quran.com. Panduan asas sebutan ini perlu disemak oleh guru.
Articulation reference|Rujukan makhraj
Sounds on|Bunyi dihidupkan
Sounds off|Bunyi dimatikan
Daily reflection|Renungan harian
Read in context|Baca dalam konteks
Revision schedule|Jadual ulang kaji
Mark an ayah as memorized after each scheduled review to increase the time between reviews.|Tandakan ayat sebagai dihafal selepas setiap ulang kaji berjadual untuk memanjangkan selang ulang kaji.
Start memorising|Mula menghafal
Hafazan progress|Kemajuan hafazan
# / # ayahs|# / # ayat
Ayah to memorize|Ayat untuk dihafal
Ayah #|Ayat #
Ayah # (done)|Ayat # (selesai)
Ayah # of #|Ayat # daripada #
Repeat the ayah from memory.|Ulang ayat daripada ingatan.
Hide ayah|Sembunyikan ayat
Show ayah|Tunjukkan ayat
Meaning|Maksud
Change reciter|Tukar qari
Repeat|Ulang
Mark as memorized|Tandakan sudah hafal
← Previous|← Sebelum
Next →|Seterusnya →
Daily Hafazan|Hafazan harian
Memorize or review three different ayat.|Hafal atau ulang kaji tiga ayat berbeza.
# XP from this surah today|# XP daripada surah ini hari ini
Recitation|Bacaan
Recitation progress|Kemajuan bacaan
Assessment|Penilaian
Ayah test|Ujian ayat
Full surah|Seluruh surah
Continue the ayah|Sambung ayat
Random|Rawak
studied ayat|ayat yang dipelajari
What to recite|Ayat untuk dibaca
Recitation test|Ujian bacaan
Ready to recite?|Bersedia untuk membaca?
Recite Ayah # from memory.|Baca ayat # daripada ingatan.
Recite the entire surah in order. Press Stop when finished.|Baca seluruh surah mengikut urutan. Tekan Berhenti apabila selesai.
Quran text is hidden|Teks Al-Quran disembunyikan
Start recitation|Mula membaca
Privacy|Privasi
Upload audio & options|Muat naik audio dan pilihan
Choose a file to send to IQRA for checking. Audio is processed in memory. Maximum 2 minutes, 12 MB.|Pilih fail untuk dihantar kepada IQRA bagi semakan. Audio diproses dalam memori. Had 2 minit, 12 MB.
Save word result and activity|Simpan keputusan perkataan dan aktiviti
Test using keyboard|Uji dengan papan kekunci
Type or paste your recitation|Taip atau tampal bacaan anda
Check accuracy|Semak ketepatan
Test microphone|Uji mikrofon
Open microphone practice|Buka latihan mikrofon
Word match|Padanan perkataan
#% word match|#% padanan perkataan
Passed|Lulus
Ayah # completed.|Ayat # selesai.
Recitation breakdown|Perincian bacaan
Correct|Betul
Close|Hampir
Wrong|Salah
Missed|Tertinggal
Extra|Tambahan
Answer revealed|Jawapan
correct|betul
close|hampir
wrong|salah
missed|tertinggal
extra|tambahan
How to reach 100%|Cara mencapai 100%
Match every word in order, without skipping or adding words.|Baca setiap perkataan mengikut urutan tanpa tertinggal atau menambah perkataan.
Listen to this word, then repeat it slowly with the words around it.|Dengar bacaan perkataan ini. Kemudian ulang perlahan-lahan bersama perkataan di sekitarnya.
Check the letters in this word. Listen and repeat it before trying the whole ayah.|Semak huruf dalam perkataan ini. Dengar dan ulang sebelum membaca semula seluruh ayat.
This word was not detected. Repeat the phrase without skipping it.|Sistem tidak mengesan perkataan ini. Ulang bahagian ayat ini dan pastikan perkataan ini disebut.
An extra word was detected. Try again without repeating or adding words.|Sistem mengesan perkataan tambahan. Cuba lagi tanpa mengulang atau menambah perkataan.
Review the ayah order, then recite the surah from the beginning.|Semak urutan ayat, kemudian baca semula surah dari awal.
If the recording seems inaccurate, try a quiet place and wait until the last word ends before stopping.|Jika rakaman kurang jelas, cuba di tempat yang sunyi. Selesai sebut perkataan terakhir dahulu sebelum menekan Henti.
All words matched. Keep practising at a steady pace.|Semua perkataan sepadan. Teruskan berlatih dengan tempo yang sekata.
→ Continue to Ayah #|→ Teruskan ke ayat #
↻ Try again|↻ Cuba lagi
Completed today|Selesai hari ini
# ayat checked|# ayat disemak
Keep practising|Teruskan latihan
Review the highlighted words and try again.|Semak perkataan yang ditandakan dan cuba lagi.
Practice only|Latihan sahaja
Result not saved.|Keputusan tidak disimpan.
Stop|Berhenti
Processing audio…|Sedang memproses audio…
Recitation received.|Bacaan diterima.
Starting microphone…|Sedang menghidupkan mikrofon…
Listening… Recite the ayah now.|Sedang mendengar… Baca ayat sekarang.
Finishing…|Sedang menyiapkan…
Back to home|Kembali ke halaman utama
Back to top|Kembali ke atas
Your recitation|Bacaan anda
Surah|Surah
Continue after Ayah #|Sambung selepas ayat #
Shuffle|Rawak
Ayah sequence|Urutan ayat
Exact ayat in order. Partial matches need review.|Ayat yang tepat mengikut urutan. Padanan separa perlu disemak.
Possibly skipped|Mungkin terlangkau
Incomplete or unclear|Tidak lengkap atau kurang jelas
Out of order|Tidak mengikut urutan
Website language|Bahasa laman
Loading Quran…|Memuatkan Al-Quran…
Unable to load Quran data.|Data Al-Quran tidak dapat dimuatkan.
Quran companion|Teman Al-Quran
Quran Companion|Teman Al-Quran
IQRA • Quran companion|IQRA • Teman Al-Quran
Sign in|Log masuk
Sign out|Log keluar
Register|Daftar
Create your account|Buka akaun anda
Create account|Buka akaun
Welcome back|Selamat kembali
Keep your bookmarks and progress across devices.|Simpan penanda dan kemajuan anda pada semua peranti.
Sign in to continue your Quran journey.|Log masuk untuk meneruskan pembelajaran Al-Quran anda.
Email address|Alamat e-mel
Password|Kata laluan
Confirm password|Sahkan kata laluan
Forgot your password?|Lupa kata laluan?
Password · IQRA|Kata laluan · IQRA
Enter your email address and we will send you a link to set a new password.|Masukkan alamat e-mel anda dan kami akan menghantar pautan untuk menetapkan kata laluan baharu.
Send link|Hantar pautan
Check your email|Semak e-mel anda
If this address has an account, a link is on its way. It works once, for 1 hour.|Jika alamat ini mempunyai akaun, pautan sedang dihantar. Pautan sah selama 1 jam dan hanya boleh digunakan sekali.
This site cannot send email yet. Ask the person who runs it for a reset link.|Laman ini belum boleh menghantar e-mel. Minta pautan tetapan semula daripada pengendali laman.
This link no longer works|Pautan ini tidak lagi sah
It has expired or was already used.|Pautan telah tamat tempoh atau sudah digunakan.
Ask for a new link|Minta pautan baharu
Back to sign in|Kembali ke log masuk
Set a new password|Tetapkan kata laluan baharu
New password|Kata laluan baharu
Current password|Kata laluan semasa
Save password|Simpan kata laluan
Change password|Tukar kata laluan
Password changed.|Kata laluan telah ditukar.
Password changed. Sign in with your new password.|Kata laluan telah ditukar. Log masuk dengan kata laluan baharu anda.
Your current password is not correct.|Kata laluan semasa anda tidak betul.
Your other devices will be signed out.|Peranti anda yang lain akan dilog keluar.
Delete account|Padam akaun
Delete my account|Padam akaun saya
Delete your account permanently?|Padam akaun anda secara kekal?
This permanently deletes your progress, backup, class work and recordings. Archived classes you teach are deleted with their work. It cannot be undone.|Kemajuan, sandaran, kerja kelas dan rakaman anda akan dipadam secara kekal. Kelas arkib yang anda ajar turut dipadam bersama kerjanya. Tindakan ini tidak boleh dibatalkan.
Type your email address to confirm|Taip alamat e-mel anda untuk mengesahkan
Type your email address exactly.|Taip alamat e-mel anda dengan tepat.
Make someone else an admin first.|Lantik orang lain sebagai pentadbir dahulu.
Archive your classes first, or ask an admin to do it.|Arkibkan kelas anda dahulu, atau minta pentadbir melakukannya.
At least 6 characters|Sekurang-kurangnya 6 aksara
Show password|Tunjukkan kata laluan
Connect to the internet and sign in to use IQRA.|Sambung ke internet dan log masuk untuk menggunakan IQRA.
or|atau
Continue with Google|Teruskan dengan Google
Already have an account?|Sudah ada akaun?
New to IQRA?|Baharu di IQRA?
Account & backup|Akaun dan sandaran
Save your progress and photo across devices. Guest data stays on this device unless imported.|Simpan kemajuan dan gambar anda pada semua peranti. Data tetamu kekal pada peranti ini sehingga diimport.
This device and the server both have changes.|Terdapat perubahan pada peranti ini dan pelayan.
Progress syncs after each change. Reload to fetch updates from other devices.|Kemajuan diselaraskan selepas setiap perubahan. Muat semula untuk melihat perubahan daripada peranti lain.
Keep this device|Kekalkan data peranti ini
Load server copy|Muatkan salinan pelayan
Restore previous save|Pulihkan simpanan terdahulu
Import guest data|Import data tetamu
Quran reader|Pembaca Al-Quran
Change profile picture|Tukar gambar profil
Day streak|Hari berturut-turut
Ayat read|Ayat dibaca
Personal details|Maklumat peribadi
Upload photo|Muat naik gambar
Remove photo|Buang gambar
Up to 5 MB|Sehingga 5 MB
Cropped to centre|Dipotong di tengah
Display name|Nama paparan
Your name|Nama anda
Display mode|Mod paparan
White mode|Mod cerah
Dark mode|Mod gelap
Automatic|Automatik
Accent colour|Warna tema
Custom colour|Warna pilihan
Custom accent colour|Warna tema pilihan
Reading preferences|Tetapan bacaan
Reciter|Qari
Reading mode|Mod bacaan
Verse by Verse|Ayat demi ayat
Full Surah|Seluruh surah
Verse translation|Terjemahan ayat
Translation|Terjemahan
✓ Changes save automatically in this browser.|✓ Perubahan disimpan secara automatik dalam pelayar ini.
✓ Changes save automatically to your account.|✓ Perubahan disimpan secara automatik dalam akaun anda.
Quran sources & translation credits|Sumber Al-Quran dan penghargaan terjemahan
Daily reminder|Peringatan harian
Choose a time on this device. Reminders appear while IQRA is open. Background delivery is not configured.|Pilih masa pada peranti ini. Peringatan muncul semasa IQRA dibuka. Pemberitahuan latar belakang belum ditetapkan.
Enable|Aktifkan
Pause|Jeda
Off|Dimatikan
Install IQRA|Pasang IQRA
Install app|Pasang aplikasi
Use your browser’s Install or Add to Home Screen menu. Open once online and let the Quran download before reading offline. Audio and account sync need internet.|Gunakan menu Pasang atau Tambah ke Skrin Utama dalam pelayar. Buka sekali dengan internet dan tunggu muat turun Al-Quran selesai sebelum membaca di luar talian. Audio dan penyelarasan akaun memerlukan internet.
# surahs|# surah
Surahs|Surah
Explore the Quran|Terokai Al-Quran
Surah, keyword or verse (93:5)|Surah, kata kunci atau ayat (93:5)
Try|Cuba
Explore by topic|Terokai mengikut topik
Patience|Kesabaran
Gratitude|Kesyukuran
Prayer|Doa
Mercy|Rahmat
Practice surahs|Surah latihan
My collection|Koleksi saya
# saved ayat|# ayat disimpan
# saved ayah|# ayat disimpan
# results|# hasil
Newest first|Terbaharu dahulu
Oldest first|Terlama dahulu
Surah order|Urutan surah
Search bookmarks|Cari penanda
Search by surah, ayah or meaning|Cari surah, ayat atau maksud
Save an ayah for later|Simpan ayat untuk dibaca kemudian
Tap the bookmark icon in Verse by Verse mode to keep an ayah here.|Tekan ikon penanda dalam mod Ayat demi ayat untuk menyimpan ayat di sini.
Browse surahs|Lihat senarai surah
Private circles|Kumpulan peribadi
Sign in to join a shared challenge.|Log masuk untuk menyertai cabaran berkumpulan.
Start a private circle|Mulakan kumpulan peribadi
Only people with your invite code can join. Members see the group total and member count. Share your contribution when you choose.|Hanya mereka yang mempunyai kod jemputan boleh menyertai kumpulan. Ahli boleh melihat jumlah sumbangan dan bilangan ahli. Anda boleh memilih bila untuk berkongsi sumbangan.
Group name|Nama kumpulan
Family goal|Sasaran keluarga
Friends|Rakan
Group practice (164 ayat)|Latihan berkumpulan (164 ayat)
Target ayat|Sasaran ayat
Create|Cipta
Private invite code|Kod jemputan peribadi
Join|Sertai
Leave|Keluar
Daily practice|Latihan harian
Today’s five quiz ayat|Lima ayat kuiz hari ini
Today’s quiz|Kuiz hari ini
# cards|# kad
Card # / #|Kad # / #
Identify the surah|Kenal pasti surah
Show meaning|Paparkan maksud
Hide meaning|Sembunyikan maksud
Review again|Ulang kaji lagi
Got it ✓|Sudah faham ✓
Start daily quiz|Mulakan kuiz harian
Today’s five flashcards|Lima kad imbas hari ini
Question # / #|Soalan # / #
# correct|# betul
Listen and guess the surah|Dengar dan teka surah
Show ayah text|Paparkan teks ayat
Study flashcard #|Pelajari kad imbas #
Extra practice|Latihan tambahan
Focused review|Ulang kaji khusus
Your rolling weekly report|Laporan mingguan anda
# active days|# hari aktif
# ayat practised in Hafazan|# ayat dilatih dalam hafazan
# ayat compared with the previous week. You met your reading goal # times.|# ayat berbanding minggu lalu. Anda mencapai sasaran bacaan sebanyak # kali.
Next step|Langkah seterusnya
Keep your daily rhythm.|Teruskan rutin harian anda.
Review a due ayah.|Ulang kaji ayat mengikut jadual.
Aim for # ayat today.|Sasarkan # ayat hari ini.
Activity|Aktiviti
Last 12 weeks|12 minggu terkini
# active days overall|hari aktif keseluruhan # hari
Choose a surah to open its first unread ayah. Completed surahs open at the beginning.|Pilih surah untuk membuka ayat pertama yang belum dibaca. Surah yang sudah selesai akan dibuka dari awal.
How your garden grows|Cara taman anda berkembang
Earn 20 XP for each ayah memorized or reviewed in Hafazan and 15 XP for each checked ayah. Full-surah tests count exact ayat in order. Each ayah earns XP once per mode per day. Reading grows your garden without adding XP. Every 250 XP earns a level.|Dapatkan 20 XP bagi setiap ayat yang dihafal atau diulang kaji dalam Hafazan dan 15 XP bagi setiap ayat yang disemak. Ujian seluruh surah mengira ayat yang tepat mengikut urutan. Setiap ayat memperoleh XP sekali sehari bagi setiap mod. Bacaan membantu taman anda berkembang tanpa menambah XP. Setiap 250 XP menaikkan satu tahap.
Your garden grows after 1, 3, 7, 14 and 30 days of reading your daily target. Growth stays even if you miss a day. Sign in from Profile to sync across devices.|Taman anda berkembang apabila sasaran bacaan dicapai selama 1, 3, 7, 14 dan 30 hari. Kemajuan kekal walaupun anda terlepas sehari. Log masuk melalui Profil untuk menyelaraskan data antara peranti.
Practice history|Sejarah latihan
Go to ayah|Pergi ke ayat
Mark as read|Tandakan sudah dibaca
Mark full surah as read|Tandakan seluruh surah sudah dibaca
Translation read|Terjemahan dibaca
Page #|Halaman #
Play|Mainkan
Play ayah|Mainkan ayat
Bookmark|Penanda
Remove bookmark|Buang penanda
Back|Kembali
Next|Seterusnya
Previous|Sebelumnya
Audio unavailable. Please try again.|Audio tidak tersedia. Sila cuba lagi.
Umm al-Qura calendar · Local dates may differ|Kalendar Umm al-Qura · Tarikh tempatan mungkin berbeza
✓ Completed|✓ Selesai
Compare similar letters|Bandingkan huruf yang hampir sama
Hear the letter|Dengar huruf
Letter practice|Latihan huruf
Ready to say it?|Bersedia untuk menyebutnya?
Listen first, then say this sound once.|Dengar dahulu, kemudian sebut bunyi ini sekali.
Start|Mula
Recording… Say the letter now, then press Stop.|Merakam… Sebut huruf sekarang, kemudian tekan Berhenti.
Send to IQRA for sound assessment|Hantar kepada IQRA untuk semakan sebutan
Recordings stay on this device unless you send them. Feedback requires a validated sound model.|Rakaman kekal pada peranti ini kecuali jika anda menghantarnya. Maklum balas memerlukan model bunyi yang disahkan.
When IQRA checks a letter, your recording is sent to the IQRA server, processed in memory and not stored. Other letter recordings stay on this device.|Apabila IQRA menyemak huruf, rakaman anda dihantar ke pelayan IQRA, diproses dalam memori dan tidak disimpan. Rakaman huruf lain kekal pada peranti ini.
The letter check is unavailable right now. Compare your recording with the example.|Semakan huruf tidak tersedia sekarang. Bandingkan rakaman anda dengan contoh.
Checking letter…|Menyemak huruf…
Recording on this device|Merakam pada peranti ini
up to 6 seconds|sehingga 6 saat
Experimental and uncalibrated. A teacher decides whether a letter is correct.|Percubaan dan belum ditentukur. Guru yang menentukan sama ada sebutan huruf itu betul.
Clear|Jelas
Possible confusion|Mungkin tertukar
Unclear|Tidak pasti
Not checked|Tidak disemak
IQRA heard this letter more strongly than the letter it is often confused with.|IQRA mendengar huruf ini lebih jelas daripada huruf yang sering tertukar dengannya.
This may have sounded closer to another letter. Listen to the example and try again.|Sebutan ini mungkin lebih hampir kepada huruf lain. Dengar contoh dan cuba lagi.
IQRA could not tell. Record again, closer to the microphone, saying the letter once.|IQRA tidak dapat memastikan. Rakam semula lebih dekat dengan mikrofon dan sebut huruf itu sekali.
IQRA cannot check this letter yet. Compare your recording with the example.|IQRA belum dapat menyemak huruf ini. Bandingkan rakaman anda dengan contoh.
Possibly heard as|Mungkin kedengaran seperti
Practise the difference|Latih perbezaannya
Keep practising. Clear here does not confirm correct makhraj.|Teruskan berlatih. "Jelas" di sini tidak mengesahkan makhraj yang betul.
Example|Contoh
Your recording|Rakaman anda
Practise this letter in an ayah|Latih huruf ini dalam ayat
Letters to practise|Huruf untuk dilatih
These words contain letters that learners often confuse. Practising them may help.|Perkataan ini mengandungi huruf yang sering tertukar. Melatihnya mungkin membantu.
The letter model is unavailable.|Model huruf tidak tersedia.
Say one letter: keep the recording under 6 seconds.|Sebut satu huruf: pastikan rakaman kurang daripada 6 saat.
Fathah|Fathah
Kasrah|Kasrah
Dammah|Dammah
Pronunciation path|Laluan sebutan
From letters to recitation|Daripada huruf kepada bacaan
Letters|Huruf
Makhraj and sound|Makhraj dan bunyi
Words|Perkataan
The letter in Quran words|Huruf dalam perkataan al-Quran
Ayah|Ayat
Check your recitation|Semak bacaan anda
Memorise and understand|Hafal dan fahami
Nothing yet. Start with the letter drills, or check an ayah: letters from words to review will appear here.|Belum ada. Mulakan dengan latihan huruf, atau semak satu ayat: huruf daripada perkataan untuk disemak akan dipaparkan di sini.
From your experimental letter checks and words to review in Check. A teacher decides what needs correcting.|Daripada semakan huruf percubaan anda dan perkataan untuk disemak dalam Semak. Guru yang menentukan apa yang perlu diperbetulkan.
Possible confusion with|Mungkin tertukar dengan
In # words to review|Dalam # perkataan untuk disemak
Drill|Latih
Check an ayah|Semak satu ayat
Step #|Langkah #
in Quran words|dalam perkataan al-Quran
Listen to the reciter, record yourself, then play both back and compare.|Dengar bacaan qari, rakam suara anda, kemudian mainkan kedua-duanya dan bandingkan.
Record word|Rakam perkataan
Recordings stay on this device. Words are not checked automatically.|Rakaman kekal pada peranti ini. Perkataan tidak disemak secara automatik.
Next: check this ayah →|Seterusnya: semak ayat ini →
No word with this letter in the practice surahs.|Tiada perkataan dengan huruf ini dalam surah latihan.
Play both recordings and compare the highlighted letter.|Mainkan kedua-dua rakaman dan bandingkan huruf yang ditandakan.
Record again|Rakam semula
Recording unavailable. Check microphone permission and use HTTPS or localhost.|Rakaman tidak tersedia. Semak kebenaran mikrofon dan gunakan HTTPS atau localhost.
No matching example in the practice surahs.|Tiada contoh sepadan dalam surah latihan.
Mouth and throat cavity|Rongga mulut dan tekak
Throat|Tekak
Lips|Bibir
Tongue|Lidah
Nasal passage|Rongga hidung
Sustain the long vowel without closing the airflow.|Panjangkan bunyi vokal tanpa menyekat aliran udara.
Listen for the nasal resonance of ghunnah in a doubled Nun or Mim.|Dengar bunyi dengung pada Nun atau Mim bersabdu.
Hamzah and Ha begin deep in the throat. ʿAin and Ḥa use the middle, Ghayn and Kha the upper throat.|Hamzah dan Ha bermula di pangkal tekak. ʿAin dan Ḥa di tengah tekak, manakala Ghayn dan Kha di hujung tekak berhampiran mulut.
Notice which part of the tongue approaches the palate, teeth or gums.|Perhatikan bahagian lidah yang menghampiri lelangit, gigi atau gusi.
Bring both lips together for Ba and Mim. Touch the lower lip to the upper teeth for Fa. Round the lips for Waw.|Rapatkan kedua-dua bibir untuk Ba dan Mim. Sentuhkan bibir bawah pada gigi atas untuk Fa. Muncungkan bibir untuk Waw.
Switch light / dark mode|Tukar mod cerah / gelap
Purpose|Tujuan
Current ayah|Ayat semasa
Microphone level|Aras mikrofon
Sort bookmarks|Susun penanda
Emerald|Zamrud
Ocean|Lautan
Indigo|Nila
Rose|Merah jambu
Amber|Kuning jingga
Reminder time|Masa peringatan
No matches. Try a surah name or a reference such as 93:5.|Tiada padanan. Cuba nama surah atau rujukan seperti 93:5.
Flashcard deck|Set kad imbasan
Listen to the ayah|Dengar ayat
Your answer ·|Jawapan anda ·
Unit # of #|Unit # daripada #
# of # lessons complete|# daripada # pelajaran selesai
Browser storage full. Keep this tab open until sync finishes.|Storan pelayar penuh. Biarkan tab ini terbuka sehingga penyelarasan selesai.
Sync conflict. Open Profile to resolve.|Data bercanggah. Buka Profil untuk menyelesaikannya.
Sync pending. Check your connection or sign in again.|Penyelarasan belum selesai. Semak sambungan anda atau log masuk semula.
Finish syncing or resolve changes before signing out.|Selesaikan penyelarasan atau percanggahan data sebelum log keluar.
Sign in again.|Log masuk semula.
Finish syncing in Profile before sharing.|Selesaikan penyelarasan di Profil sebelum berkongsi.
Goal reached!|Sasaran dicapai!
#% milestone reached|#% sasaran dicapai
Share unique practice ayat read|Kongsi ayat latihan berbeza yang telah dibaca
Active group days since joining|Hari aktif kumpulan sejak menyertai
Ends #/#/#|Tamat #/#/#
Ayat read since joining|Ayat dibaca sejak menyertai
#/# active days|#/# hari aktif
# members|# ahli
Audio unavailable. Check your connection.|Audio tidak tersedia. Semak sambungan anda.
Quiz results|Keputusan kuiz
Resume quiz|Sambung kuiz
Mark your first ayah as read to unlock First step.|Tandakan ayat pertama sebagai sudah dibaca untuk membuka Langkah pertama.
Choose a time on this device. Allow notifications for background reminders.|Pilih masa pada peranti ini. Benarkan pemberitahuan untuk peringatan latar belakang.
Scheduled at #:#|Dijadualkan pada #:#
Select a reminder time.|Pilih masa peringatan.
In-app reminder at #:#|Peringatan dalam aplikasi pada #:#
Notifications scheduled at #:#|Pemberitahuan dijadualkan pada #:#
In-app reminder only. Background setup failed.|Peringatan dalam aplikasi sahaja. Persediaan latar belakang gagal.
Check notification settings to confirm background reminders are off.|Semak tetapan pemberitahuan untuk memastikan peringatan latar belakang dimatikan.
Take a moment for your daily reading.|Luangkan masa untuk bacaan harian anda.
Daily missions complete!|Misi harian selesai!
Reading logged|Bacaan direkodkan
Translation logged|Terjemahan direkodkan
Already counted today|Sudah dikira hari ini
All practice ayat completed today|Semua ayat latihan selesai hari ini
Consistent Learner|Pelajar Konsisten
Dedicated Reader|Pembaca Tekun
Word audio unavailable. Check your connection and try again.|Audio perkataan tidak tersedia. Semak sambungan anda dan cuba lagi.
Reveal ayah|Tunjukkan ayat
Change photo|Tukar gambar
Choose a JPG, PNG or WebP up to 5 MB.|Pilih JPG, PNG atau WebP sehingga 5 MB.
Profile photo saved|Gambar profil disimpan
Could not save photo. Check the file and browser storage.|Gambar tidak dapat disimpan. Semak fail dan storan pelayar.
Profile photo removed|Gambar profil dibuang
Possible sound mismatch. Review the articulation guide and retry.|Bunyi mungkin tidak sepadan. Semak panduan makhraj dan cuba lagi.
The supported sound matched the example class.|Bunyi yang disokong sepadan dengan contoh.
Low confidence. Try a clearer recording.|Tahap keyakinan rendah. Cuba rakaman yang lebih jelas.
This HTTP address blocks microphone access. Open IQRA on HTTPS or localhost.|Alamat HTTP ini menyekat akses mikrofon. Buka IQRA melalui HTTPS atau localhost.
Speak for 5 seconds. This test stays on your device.|Bercakap selama 5 saat. Ujian ini kekal pada peranti anda.
Sound detected. Press Start recitation to try Arabic recognition.|Bunyi dikesan. Tekan Mula membaca untuk mencuba semakan bacaan.
Very little sound detected. Check mute and the input selected in Windows.|Bunyi terlalu perlahan. Semak sama ada mikrofon disenyapkan dan input yang dipilih dalam Windows.
Allow microphone access for this site in Chrome and Windows.|Benarkan akses mikrofon untuk laman ini dalam Chrome dan Windows.
No microphone found. Connect an input device.|Tiada mikrofon dijumpai. Sambungkan peranti input.
Cannot open microphone. Check your input device and try again.|Mikrofon tidak dapat dibuka. Semak peranti input anda dan cuba lagi.
Lengthen the preceding fathah. Alif carries a long ā sound.|Panjangkan bunyi baris atas sebelumnya. Alif membawa bunyi ā yang panjang.
Close both lips, then release.|Rapatkan kedua-dua bibir, kemudian lepaskan.
Touch the upper front gum line with the tongue tip.|Sentuh gusi hadapan atas dengan hujung lidah.
Bring the tongue tip to the edges of the upper incisors.|Letakkan hujung lidah pada hujung gigi kacip atas.
Raise the middle of the tongue toward the hard palate.|Angkat tengah lidah ke arah lelangit keras.
Let air flow through the middle of the throat.|Alirkan udara melalui tengah tekak.
Narrow the upper throat near the mouth.|Sempitkan bahagian atas tekak berhampiran mulut.
Place the tongue tip at the base of the upper front teeth.|Letakkan hujung lidah pada pangkal gigi hadapan atas.
Let the tongue tip meet the upper incisor edges.|Sentuhkan hujung lidah pada hujung gigi kacip atas.
Lift the tongue tip toward the upper gums without an extended roll.|Angkat hujung lidah ke arah gusi atas tanpa getaran berpanjangan.
Keep the tongue tip near the lower incisors and voice the sound.|Kekalkan hujung lidah berhampiran gigi kacip bawah dan keluarkan suara.
Direct air through a narrow gap above the tongue tip.|Alirkan udara melalui ruang sempit di atas hujung lidah.
Raise the middle of the tongue toward the palate and release air.|Angkat tengah lidah ke arah lelangit dan lepaskan udara.
Keep the tip low and raise the back of the tongue for a fuller sound.|Rendahkan hujung lidah dan angkat belakang lidah untuk bunyi yang lebih tebal.
Press the side of the tongue against the upper molars.|Tekan sisi lidah pada gigi geraham atas.
Touch the upper gum line and raise the back of the tongue.|Sentuh gusi atas dan angkat belakang lidah.
Touch the upper incisor edges and raise the back of the tongue.|Sentuh hujung gigi kacip atas dan angkat belakang lidah.
Use the middle of the throat with voice. Avoid replacing it with a glottal stop.|Keluarkan suara dari tengah tekak. Elakkan menggantikannya dengan bunyi hamzah.
Use the upper throat with voice.|Keluarkan suara dari bahagian atas tekak.
Touch the lower lip to the upper front teeth.|Sentuhkan bibir bawah pada gigi hadapan atas.
Raise the very back of the tongue to the soft palate.|Angkat pangkal lidah ke lelangit lembut.
Make contact slightly farther forward than Qaf.|Sentuhkan lidah sedikit ke hadapan berbanding makhraj Qaf.
Touch the upper gums with the front edges of the tongue.|Sentuh gusi atas dengan tepi hadapan lidah.
Close both lips and allow nasal resonance.|Rapatkan bibir dan hasilkan dengung.
Place the tongue tip at the upper gums and allow nasal resonance.|Letakkan hujung lidah pada gusi atas dan hasilkan dengung.
Release air gently from deep in the throat.|Lepaskan udara perlahan-lahan dari pangkal tekak.
Round the lips without closing them.|Bulatkan bibir tanpa merapatkannya.
Briefly close and release the glottis deep in the throat.|Tutup dan buka glotis di pangkal tekak seketika.
Check one ayah today to complete this mission.|Semak satu ayat hari ini untuk menyelesaikan misi ini.
Open ayah #|Buka ayat #
JPG, PNG or WebP|JPG, PNG atau WebP
Go to verse|Pergi ke ayat
Jump to verse|Pergi ke ayat
Play ayah #|Mainkan ayat #
Bookmark ayah #|Tandakan ayat #
Mark ayah # as read|Tandakan ayat # sudah dibaca
▶ Listen|▶ Dengar
← Practice surahs|← Surah latihan
Next surah →|Surah seterusnya →
↑ Top|↑ Atas
Auto|Automatik
Follow device|Ikut peranti
Complete the ayah|Lengkapkan ayat
Arrange the words|Susun perkataan
Match the meaning|Padankan maksud
Quran knowledge|Pengetahuan Al-Quran
Correct!|Betul!
Good effort!|Usaha yang baik!
Keep going!|Teruskan usaha!
Correct answer|Jawapan betul
Your answer|Jawapan anda
Next question|Soalan seterusnya
Review card|Ulang kaji kad
View results|Lihat keputusan
Question # of #|Soalan # daripada #
You recognized the surah!|Anda berjaya mengenal pasti surah!
You found the missing word!|Anda menemui perkataan yang tertinggal!
You put every word in order!|Susunan semua perkataan tepat!
You matched the meaning!|Padanan maksud anda tepat!
You got the ayah count right!|Bilangan ayat yang anda pilih tepat!
Listen again and connect this ayah with the surah name.|Dengar semula dan kaitkan ayat ini dengan nama surah.
Read the ayah again with the missing word.|Baca semula ayat dengan perkataan yang tertinggal.
Listen again and follow the words from right to left.|Dengar semula dan ikuti perkataan dari kanan ke kiri.
Read the meaning alongside the Arabic, then try the card again.|Baca maksud bersama teks Arab, kemudian cuba kad ini lagi.
Look for the total ayah count on the flashcard.|Lihat jumlah ayat pada kad imbas.
Daily quiz complete|Kuiz harian selesai
Garden decoration unlocked|Hiasan taman dibuka
# / # correct|# / # betul
Review missed cards|Ulang kaji kad yang salah
Review all cards|Ulang kaji semua kad
See your garden|Lihat taman anda
Lesson path|Laluan pembelajaran
Listen, match the meaning and complete the ayah.|Dengar, padankan maksud dan lengkapkan ayat.
Practise again →|Berlatih lagi →
Start lesson →|Mula belajar →
Previous unit|Unit sebelumnya
Next unit|Unit seterusnya
Which ayah do you hear?|Ayat manakah yang anda dengar?
Choose the meaning|Pilih maksud
Find the missing word|Cari perkataan yang tertinggal
Leave lesson|Keluar dari pelajaran
Let’s try that again|Mari cuba lagi
Finish lesson →|Selesaikan pelajaran →
Continue →|Teruskan →
Try again →|Cuba lagi →
# stars|# bintang
✓ Completed today|✓ Selesai hari ini
Mark as reviewed|Tandakan sudah diulang kaji
Practice only - Result not saved.|Latihan sahaja. Keputusan tidak disimpan.
Full surah completed.|Seluruh surah selesai.
This ayah was already counted.|Ayat ini sudah dikira.
Replace server data with this device’s progress?|Gantikan data pelayan dengan kemajuan pada peranti ini?
Replace local changes with the selected server copy?|Gantikan perubahan tempatan dengan salinan pelayan yang dipilih?
Copy guest progress and settings into your empty account?|Salin kemajuan dan tetapan tetamu ke akaun kosong anda?
Leave this circle and remove your contribution?|Keluar daripada kumpulan dan buang sumbangan anda?
Mark all # ayat in this surah as read today?|Tandakan semua # ayat dalam surah ini sebagai sudah dibaca hari ini?
Recitation too long|Bacaan terlalu panjang
Google sign-in cancelled.|Log masuk Google dibatalkan.
Use your existing email and password to sign in.|Gunakan e-mel dan kata laluan sedia ada untuk log masuk.
Google sign-in failed. Try again.|Log masuk Google gagal. Cuba lagi.
Check your login details.|Semak maklumat log masuk anda.
Unable to register. Try signing in.|Pendaftaran gagal. Cuba log masuk.
The password field confirmation does not match.|Pengesahan kata laluan tidak sepadan.
The password field must be at least 6 characters.|Kata laluan mesti mengandungi sekurang-kurangnya 6 aksara.
The email field must be a valid email address.|Masukkan alamat e-mel yang sah.
Speech recognition unavailable. Upload audio or type your Arabic recitation below.|Pengecaman suara tidak tersedia. Muat naik audio atau taip bacaan Arab anda di bawah.
No speech detected. Check your microphone input and mute switch, then press Start recitation again.|Suara tidak dikesan. Semak mikrofon dan suis senyap, kemudian tekan Mula membaca lagi.
Listening interrupted. Press Start recitation to try again.|Rakaman terganggu. Tekan Mula membaca untuk mencuba lagi.
Allow microphone access in your browser and system settings, then try again.|Benarkan akses mikrofon dalam tetapan pelayar dan sistem, kemudian cuba lagi.
Microphone unavailable. Check the selected input device.|Mikrofon tidak tersedia. Semak peranti input yang dipilih.
Check your internet connection and try again.|Semak sambungan internet dan cuba lagi.
Listening... Press Stop when finished.|Sedang mendengar... Tekan Berhenti apabila selesai.
Unable to recognise speech. Try again or type below.|Suara tidak dapat dikenal pasti. Cuba lagi atau taip di bawah.
Could not start listening. Check your microphone and try again.|Rakaman tidak dapat dimulakan. Semak mikrofon dan cuba lagi.
Recite or type in Arabic first|Baca atau taip dalam bahasa Arab dahulu
Cancel test|Batalkan ujian
Allow microphone access to test your input.|Benarkan akses mikrofon untuk menguji suara anda.
No Arabic speech recognized.|Tiada pertuturan bahasa Arab dikenal pasti.
Choose a file smaller than 12 MB.|Pilih fail yang lebih kecil daripada 12 MB.
Choose a recording under # seconds.|Pilih rakaman kurang daripada # saat.
Mark an ayah as memorized in Hafazan first.|Tandakan satu ayat sebagai sudah dihafal dalam Hafazan dahulu.
Too many attempts. Try again in a minute.|Terlalu banyak percubaan. Cuba lagi dalam satu minit.
Refresh your session.|Muat semula sesi anda.
Request failed. Please try again.|Permintaan gagal. Sila cuba lagi.
Recording… Recite the ayah now.|Sedang merakam… Baca ayat sekarang.
Recording… # s|Sedang merakam… # s
Press Stop when finished.|Tekan Berhenti apabila selesai.
Uploading recording…|Sedang memuat naik rakaman…
Analysing recording…|Sedang menganalisis rakaman…
Recording interrupted. Press Start recitation to try again.|Rakaman terganggu. Tekan Mula membaca untuk mencuba lagi.
Recording stopped because IQRA was hidden. Press Start recitation to try again.|Rakaman dihentikan kerana IQRA disembunyikan. Tekan Mula membaca untuk mencuba lagi.
Recording could not be decoded. Please try again.|Rakaman tidak dapat dibaca. Sila cuba lagi.
Speech service unavailable. Use browser recognition or the keyboard.|Perkhidmatan suara tidak tersedia. Gunakan pengecaman pelayar atau papan kekunci.
Use browser recognition|Guna pengecaman pelayar
Unable to process audio. Try a clearer recording.|Audio tidak dapat diproses. Cuba rakaman yang lebih jelas.
No Arabic speech recognized. Try again with a clearer recording.|Tiada pertuturan bahasa Arab dikenal pasti. Cuba lagi dengan rakaman yang lebih jelas.
Record one ayah of up to 30 seconds.|Rakam satu ayat, tidak melebihi 30 saat.
No clear voice detected. Record again closer to the microphone.|Suara tidak jelas. Rakam semula lebih dekat dengan mikrofon.
Recording is too loud and distorted. Move back from the microphone.|Rakaman terlalu kuat dan herot. Jauhkan sedikit daripada mikrofon.
Recording must be 0.1 to 30 seconds.|Rakaman mestilah antara 0.1 hingga 30 saat.
The uploaded audio is empty.|Audio yang dimuat naik kosong.
No reference recitation is available for this ayah.|Tiada bacaan rujukan untuk ayat ini.
This ayah is not yet supported for assessment.|Ayat ini belum disokong untuk penilaian.
The speech service is busy. Retry shortly.|Perkhidmatan suara sedang sibuk. Cuba lagi sebentar lagi.
Privacy: your recording is sent to the IQRA server for analysis. It is processed in memory and not stored; only the word results are saved to your progress.|Privasi: rakaman anda dihantar ke pelayan IQRA untuk dianalisis. Ia diproses dalam memori dan tidak disimpan; hanya keputusan perkataan disimpan dalam kemajuan anda.
Privacy: this check uses your browser's speech recognition. In Chrome and Edge your voice is sent to the browser provider (such as Google) to be transcribed. Use the keyboard option to avoid this.|Privasi: semakan ini menggunakan pengecaman suara pelayar anda. Dalam Chrome dan Edge, suara anda dihantar kepada penyedia pelayar (seperti Google) untuk ditranskripsi. Gunakan pilihan papan kekunci untuk mengelakkannya.
Matched|Sepadan
Uncertain|Tidak pasti
Possible substitution|Mungkin tertukar
Possibly missed|Mungkin tertinggal
Possible extra|Mungkin tambahan
matched|sepadan
uncertain|tidak pasti
possible substitution|mungkin tertukar
possibly missed|mungkin tertinggal
possible extra|mungkin tambahan
Recording analysis (experimental)|Analisis rakaman (percubaan)
Word results are automatic and can mishear correct recitation. Treat them as prompts to listen again, not as a judgement of your tajwid.|Keputusan perkataan dibuat secara automatik dan boleh tersilap mendengar bacaan yang betul. Anggap ia sebagai peringatan untuk mendengar semula, bukan penilaian tajwid anda.
Your recording (kept on this device only)|Rakaman anda (disimpan pada peranti ini sahaja)
Words to review|Perkataan untuk disemak
No words to review.|Tiada perkataan untuk disemak.
Audio quality|Kualiti audio
Good|Baik
Usable with warnings|Boleh digunakan dengan amaran
Similarity to reference reciters|Persamaan dengan qari rujukan
Lower means more similar by sound features only. Not calibrated and not a pronunciation score.|Nilai lebih rendah bermaksud lebih serupa dari segi ciri bunyi sahaja. Belum dikalibrasi dan bukan skor sebutan.
Background noise is high. Try a quieter place.|Bunyi latar terlalu kuat. Cuba di tempat yang lebih senyap.
Your recording is a little distorted. Move slightly back from the microphone.|Rakaman anda sedikit herot. Jauhkan sedikit daripada mikrofon.
The recording is very short.|Rakaman terlalu pendek.
Your pace differs a lot from the reference reciters, so the similarity values are less reliable.|Kelajuan bacaan anda sangat berbeza daripada qari rujukan, jadi nilai persamaan kurang tepat.
A Basmala before the ayah was recognised and skipped.|Basmalah sebelum ayat dikesan dan diabaikan.
Scan · identify any ayah|Imbas · kenal pasti mana-mana ayat
IQRA identifies the ayah from your recording, then checks it.|IQRA mengenal pasti ayat daripada rakaman anda, kemudian menyemaknya.
Recite one complete ayah from the practice surahs.|Baca satu ayat lengkap daripada surah latihan.
Scan needs the IQRA speech service, which is unavailable right now. Choose an ayah instead.|Imbasan memerlukan perkhidmatan suara IQRA, yang tidak tersedia sekarang. Pilih ayat secara manual.
Which ayah did you recite?|Ayat manakah yang anda baca?
Several ayat match this recording, so IQRA will not choose for you.|Beberapa ayat sepadan dengan rakaman ini, jadi IQRA tidak akan memilih untuk anda.
Identified ayah|Ayat dikenal pasti
This text also appears in another ayah. Choose the ayah you recited.|Teks ini juga terdapat dalam ayat lain. Pilih ayat yang anda baca.
More than one ayah matches closely. Choose the ayah you recited.|Lebih daripada satu ayat hampir sepadan. Pilih ayat yang anda baca.
Only part of an ayah was recognised. Choose the ayah you recited.|Hanya sebahagian ayat dikenal pasti. Pilih ayat yang anda baca.
No practice ayah matched the recording.|Tiada ayat latihan yang sepadan dengan rakaman.
No Arabic speech was recognised.|Tiada pertuturan bahasa Arab dikenal pasti.
Speech recognition is unavailable.|Pengecaman suara tidak tersedia.
My class|Kelas saya
Teacher|Guru
Teachers|Guru
Admin|Pentadbir
Learner|Pelajar
Learners|Pelajar
Learning app|Aplikasi belajar
Open the learning app|Buka aplikasi belajar
Loading…|Memuatkan…
Assignments|Tugasan
Assignment|Tugasan
Letter|Huruf
Whole surah|Seluruh surah
Due #-#-#|Tarikh akhir #-#-#
Waiting for teacher|Menunggu guru
Needs practice|Perlu latihan
Play recording|Mainkan rakaman
No recording|Tiada rakaman
Archived|Diarkibkan
Record for teacher|Rakam untuk guru
Mark as done|Tandakan selesai
Practise first|Berlatih dahulu
Delete recording|Padam rakaman
No assignments yet.|Belum ada tugasan.
Teacher comments|Komen guru
No comments yet.|Belum ada komen.
Leave class|Keluar kelas
Join a class|Sertai kelas
Join class|Sertai kelas
Class code|Kod kelas
Your name for the teacher|Nama anda untuk guru
I agree that this teacher can see my name and my learning progress in IQRA, including past results. Recordings and files are shared only when I send them.|Saya bersetuju guru ini boleh melihat nama dan kemajuan pembelajaran saya dalam IQRA, termasuk keputusan lepas. Rakaman dan fail hanya dikongsi apabila saya menghantarnya.
Recordings and files you send are kept for up to 90 days. You can delete them or leave the class at any time.|Rakaman dan fail yang anda hantar disimpan sehingga 90 hari. Anda boleh memadamnya atau keluar kelas pada bila-bila masa.
Are you a teacher?|Adakah anda seorang guru?
Your teacher application is waiting for an admin.|Permohonan guru anda sedang menunggu pentadbir.
Your teacher page opens after approval. You can use IQRA as a student while you wait.|Halaman guru dibuka selepas permohonan diluluskan. Sementara menunggu, anda boleh menggunakan IQRA sebagai pelajar.
Student|Pelajar
An admin checks each teacher account. You can use IQRA as a student while you wait.|Pentadbir menyemak setiap akaun guru. Sementara menunggu, anda boleh menggunakan IQRA sebagai pelajar.
Your last application was not approved. You can apply again.|Permohonan terakhir anda tidak diluluskan. Anda boleh memohon semula.
Apply for a teacher account. An admin checks each application.|Mohon akaun guru. Pentadbir menyemak setiap permohonan.
Apply|Mohon
Full name|Nama penuh
School or institution|Sekolah atau institusi
Note for the admin|Nota untuk pentadbir
Send application|Hantar permohonan
Open the admin page|Buka halaman pentadbir
Open the teacher page|Buka halaman guru
Send to teacher|Hantar kepada guru
Recording…|Sedang merakam…
# learners|# pelajar
# to review|# untuk disemak
Open class|Buka kelas
Create a class, then give learners its code.|Cipta kelas, kemudian beri kodnya kepada pelajar.
New class|Kelas baharu
Class name|Nama kelas
Your name shown to learners|Nama anda yang dipaparkan kepada pelajar
Create class|Cipta kelas
Result|Keputusan
Comment|Komen
Choose a result|Pilih keputusan
Save review|Simpan semakan
← All classes|← Semua kelas
Learners join from My class with this code.|Pelajar menyertai melalui Kelas saya dengan kod ini.
Restore class|Pulihkan kelas
New code|Kod baharu
Archive class|Arkibkan kelas
To review|Untuk disemak
Nothing to review.|Tiada yang perlu disemak.
Reviewed|Telah disemak
Name|Nama
Last active|Aktif terakhir
Active days (#)|Hari aktif (#)
Ayat memorised|Ayat dihafal
Checks|Semakan
View|Lihat
No learners yet.|Belum ada pelajar.
Submitted by # of #|Dihantar oleh # daripada #
Delete assignment|Padam tugasan
New assignment|Tugasan baharu
Type|Jenis
Surah or ayah|Surah atau ayat
Due date|Tarikh akhir
Instructions|Arahan
Give assignment|Beri tugasan
← Back to class|← Kembali ke kelas
Lessons done|Pelajaran selesai
Reviews due|Ulang kaji perlu dibuat
Quiz answers correct|Jawapan kuiz betul
Letters to listen to|Huruf untuk didengar
None recorded.|Tiada rekod.
From the experimental letter check. It can be wrong: listen before you decide.|Daripada semakan huruf percubaan. Ia boleh tersilap: dengar dahulu sebelum membuat keputusan.
Recent checks|Semakan terkini
Date|Tarikh
Word match compares words only. It is not a tajwid or pronunciation score.|Padanan perkataan hanya membandingkan perkataan. Ia bukan markah tajwid atau sebutan.
Comments|Komen
New comment|Komen baharu
Send comment|Hantar komen
Remove from class|Keluarkan daripada kelas
Active classes|Kelas aktif
Applications|Permohonan
Teacher applications|Permohonan guru
Approve|Luluskan
Reject|Tolak
No applications waiting.|Tiada permohonan menunggu.
Accounts|Akaun
Search by email or name|Cari emel atau nama
Email|Emel
Role|Peranan
Up to 50 accounts are listed. Search to find others.|Sehingga 50 akaun disenaraikan. Gunakan carian untuk mencari yang lain.
Classes|Kelas
Class|Kelas
No classes yet.|Belum ada kelas.
Admin activity|Aktiviti pentadbir
No activity yet.|Belum ada aktiviti.
Teacher application approved|Permohonan guru diluluskan
Teacher application rejected|Permohonan guru ditolak
Role changed to learner|Peranan ditukar kepada pelajar
Role changed to teacher|Peranan ditukar kepada guru
Role changed to admin|Peranan ditukar kepada pentadbir
Class archived|Kelas diarkibkan
Class restored|Kelas dipulihkan
Sent to your teacher.|Dihantar kepada guru anda.
Marked as done.|Ditandakan selesai.
Delete this recording?|Padam rakaman ini?
Recording deleted.|Rakaman dipadam.
Leave this class? Your recordings, submissions and comments for it will be deleted.|Keluar daripada kelas ini? Rakaman, hantaran dan komen anda untuk kelas ini akan dipadam.
You left the class.|Anda telah keluar daripada kelas.
Recording no longer available.|Rakaman tidak lagi tersedia.
Archive this class? Learners can no longer send work.|Arkibkan kelas ini? Pelajar tidak lagi boleh menghantar tugasan.
Restore this class?|Pulihkan kelas ini?
Make a new code? The old code stops working.|Buat kod baharu? Kod lama tidak lagi berfungsi.
Saved.|Disimpan.
Delete this assignment and all work sent for it?|Padam tugasan ini dan semua hantaran untuknya?
Assignment deleted.|Tugasan dipadam.
Remove this learner? Their recordings, submissions and comments for this class will be deleted.|Keluarkan pelajar ini? Rakaman, hantaran dan komen mereka untuk kelas ini akan dipadam.
Learner removed.|Pelajar dikeluarkan.
Approve this teacher?|Luluskan guru ini?
Reject this application?|Tolak permohonan ini?
Open the learning app first so your progress can finish saving.|Buka aplikasi belajar dahulu supaya kemajuan anda selesai disimpan.
You joined the class.|Anda telah menyertai kelas.
Application sent.|Permohonan dihantar.
Class created.|Kelas dicipta.
Assignment given.|Tugasan diberikan.
Review saved.|Semakan disimpan.
Comment sent.|Komen dihantar.
Change this account’s role?|Tukar peranan akaun ini?
Role changed.|Peranan ditukar.
Something went wrong. Try again.|Ada masalah. Cuba lagi.
You do not have access to this page.|Anda tiada akses ke halaman ini.
Class code not found.|Kod kelas tidak dijumpai.
You teach this class.|Anda mengajar kelas ini.
Class not found.|Kelas tidak dijumpai.
Learner not found.|Pelajar tidak dijumpai.
Assignment not found.|Tugasan tidak dijumpai.
Submission not found.|Hantaran tidak dijumpai.
Application not found.|Permohonan tidak dijumpai.
Account not found.|Akaun tidak dijumpai.
You already have access.|Anda sudah mempunyai akses.
You cannot change your own role.|Anda tidak boleh menukar peranan sendiri.
You have reached 10 attempts for this assignment.|Anda telah mencapai 10 percubaan untuk tugasan ini.
You have reached 50 classes.|Anda telah mencapai 50 kelas.
This class is archived.|Kelas ini telah diarkibkan.
Record between 1 second and 2 minutes.|Rakam antara 1 saat hingga 2 minit.
Choose a surah and ayah from the list.|Pilih surah dan ayat daripada senarai.
Choose a letter from the list.|Pilih huruf daripada senarai.
My classes|Kelas saya
Review work|Semak hantaran
Archived classes|Kelas diarkibkan
Create your first class|Cipta kelas pertama anda
You will get a code to give your learners.|Anda akan mendapat kod untuk diberikan kepada pelajar.
Give learners the class code|Beri kod kelas kepada pelajar
Give the first assignment|Beri tugasan pertama
Review the work they send|Semak hantaran mereka
Copy code|Salin kod
Code copied.|Kod disalin.
Class sections|Bahagian kelas
Settings|Tetapan
Marked as done without a recording.|Ditandakan selesai tanpa rakaman.
Comment (optional)|Komen (pilihan)
Listen to the recording or open the file, then choose a result. The learner sees it with your comment.|Dengar rakaman atau buka fail, kemudian pilih keputusan. Pelajar akan melihatnya bersama komen anda.
New work from learners appears here.|Hantaran baharu daripada pelajar dipaparkan di sini.
Already reviewed (#)|Telah disemak (#)
Choose a learner to see their progress or write a comment.|Pilih pelajar untuk melihat kemajuan atau menulis komen.
Not active this week|Tidak aktif minggu ini
Give learners the class code above.|Beri kod kelas di atas kepada pelajar.
They sign in to IQRA and open My class.|Mereka log masuk ke IQRA dan membuka Kelas saya.
They enter the code and agree to share their progress.|Mereka memasukkan kod dan bersetuju untuk berkongsi kemajuan.
Due date (optional)|Tarikh akhir (pilihan)
Instructions (optional)|Arahan (pilihan)
Every learner in this class receives it.|Semua pelajar dalam kelas ini akan menerimanya.
Submitted|Dihantar
Learners can send work again.|Pelajar boleh menghantar tugasan semula.
Use this if the code reached the wrong people. The old code stops working; learners already in the class stay.|Guna jika kod sampai kepada orang yang salah. Kod lama tidak lagi berfungsi; pelajar yang sudah berada dalam kelas kekal.
Use this when the class has ended. Nothing is deleted, but learners can no longer send work. You can restore it later.|Guna apabila kelas sudah tamat. Tiada apa-apa dipadam, tetapi pelajar tidak lagi boleh menghantar tugasan. Anda boleh memulihkannya kemudian.
Write a comment|Tulis komen
Needs attention|Perlu perhatian
Students|Pelajar
Admin sections|Bahagian pentadbir
Check that each person is really a teacher. Approving opens the teacher page for them.|Pastikan setiap pemohon benar-benar seorang guru. Selepas diluluskan, halaman guru dibuka untuk mereka.
Note|Nota
New teacher applications appear here.|Permohonan guru yang baharu dipaparkan di sini.
Show|Papar
All roles|Semua peranan
What can each role do?|Apakah fungsi setiap peranan?
Learns, joins classes and sends work.|Belajar, menyertai kelas dan menghantar tugasan.
Creates classes, gives assignments and reviews work, for their own classes only.|Mencipta kelas, memberi tugasan dan menyemak hantaran, untuk kelas sendiri sahaja.
Approves teachers, changes roles and archives classes. Cannot open recordings or learning records.|Meluluskan guru, menukar peranan dan mengarkibkan kelas. Tidak boleh membuka rakaman atau rekod pembelajaran.
Account|Akaun
You|Anda
No accounts found.|Tiada akaun dijumpai.
Archiving stops new work in a class. Nothing is deleted.|Mengarkibkan kelas menghentikan hantaran baharu. Tiada apa-apa dipadam.
The last 30 changes made by admins.|30 perubahan terakhir yang dibuat oleh pentadbir.
By|Oleh
Done|Selesai
Notifications|Notifikasi
Notifications, # unread|Notifikasi, # belum dibaca
Notification|Notifikasi
Mark all as read|Tandakan semua dibaca
No notifications yet.|Belum ada notifikasi.
Your work was reviewed: Correct|Hantaran anda telah disemak: Betul
Your work was reviewed: Needs practice|Hantaran anda telah disemak: Perlu latihan
New comment from your teacher|Komen baharu daripada guru anda
You were removed from a class|Anda telah dikeluarkan daripada kelas
A learner joined your class|Seorang pelajar menyertai kelas anda
A learner left your class|Seorang pelajar keluar daripada kelas anda
New work to review|Hantaran baharu untuk disemak
New teacher application|Permohonan guru baharu
Your teacher application was approved|Permohonan guru anda diluluskan
Your teacher application was not approved|Permohonan guru anda tidak diluluskan
Your account is now a student account|Akaun anda kini akaun pelajar
Your account is now a teacher account|Akaun anda kini akaun guru
Your account is now an admin account|Akaun anda kini akaun pentadbir
How will you use IQRA?|Bagaimana anda akan menggunakan IQRA?
Learn with a teacher in a class.|Belajar bersama guru dalam kelas.
General user|Pengguna umum
General users|Pengguna umum
Learn on my own, without a teacher.|Belajar sendiri, tanpa guru.
Teach a class and review learners.|Mengajar kelas dan menyemak pelajar.
Learn with a teacher|Belajar dengan guru
You are learning on your own|Anda sedang belajar sendiri
No teacher can see your progress. All lessons, Hafazan, Check and quizzes work as usual.|Tiada guru boleh melihat kemajuan anda. Semua pelajaran, Hafazan, Semak dan kuiz berfungsi seperti biasa.
Want to learn with a teacher?|Mahu belajar dengan guru?
Switch to a student account to join a class. Your progress is kept, and nothing is shared until you join a class and agree.|Tukar kepada akaun pelajar untuk menyertai kelas. Kemajuan anda kekal, dan tiada apa-apa dikongsi sehingga anda menyertai kelas dan bersetuju.
Switch to a student account|Tukar kepada akaun pelajar
Back to learning|Kembali belajar
Prefer to learn on your own?|Lebih suka belajar sendiri?
A general account has every lesson but no classes or teacher.|Akaun umum mempunyai semua pelajaran, tetapi tiada kelas atau guru.
Switch to a general account|Tukar kepada akaun umum
Account type changed.|Jenis akaun ditukar.
Learns alone. No classes, and no teacher sees their progress.|Belajar sendiri. Tiada kelas, dan tiada guru melihat kemajuannya.
Role changed to general|Peranan ditukar kepada pengguna umum
Your account is now a general account|Akaun anda kini akaun umum
Leave your classes first.|Keluar daripada semua kelas dahulu.
Switch to a student account first.|Tukar kepada akaun pelajar dahulu.
This learner is still in a class.|Pelajar ini masih berada dalam kelas.
Download|Muat turun
Open link|Buka pautan
Late|Lewat
Overdue|Melepasi tarikh akhir
Other ways to answer|Cara lain untuk menjawab
Word, PDF or picture, up to 10 MB|Word, PDF atau gambar, sehingga 10 MB
Send file|Hantar fail
Delete file|Padam fail
To do|Perlu dibuat
Learning materials|Bahan pembelajaran
Sent|Telah dihantar
Tasks sent|Tugasan dihantar
No required tasks.|Tiada tugasan wajib.
Nothing from your teacher yet.|Belum ada apa-apa daripada guru anda.
Share material or give the first task|Kongsi bahan atau beri tugasan pertama
Materials and tasks|Bahan dan tugasan
Marked as done without a recording or file.|Ditandakan selesai tanpa rakaman atau fail.
What do you want to share?|Apakah yang ingin anda kongsi?
Own material or exercise|Bahan atau latihan sendiri
Recite a surah or ayah|Baca surah atau ayat
Pronounce a letter|Sebut huruf
Title|Tajuk
Announcement or instructions (optional)|Pengumuman atau arahan (pilihan)
File (optional): Word, PDF or picture, up to 10 MB|Fail (pilihan): Word, PDF atau gambar, sehingga 10 MB
Tutorial link (optional)|Pautan tutorial (pilihan)
Students must complete this and send an answer|Pelajar wajib membuat ini dan menghantar jawapan
Share with class|Kongsi dengan kelas
New material or task|Bahan atau tugasan baharu
Every learner in this class receives it and gets a notification.|Semua pelajar dalam kelas ini akan menerimanya bersama notifikasi.
Required|Wajib
For reading|Untuk rujukan
Not sent yet (#)|Belum menghantar (#)
Delete|Padam
Nothing shared yet.|Belum ada yang dikongsi.
Uploading…|Memuat naik…
Shared with the class.|Dikongsi dengan kelas.
Delete what you sent?|Padam apa yang anda hantar?
Deleted.|Dipadam.
Delete this and all work sent for it?|Padam ini dan semua hantaran untuknya?
Choose a file up to 10 MB.|Pilih fail sehingga 10 MB.
Use a Word, PDF, JPG or PNG file.|Guna fail Word, PDF, JPG atau PNG.
File no longer available.|Fail tidak lagi tersedia.
This material does not need an answer.|Bahan ini tidak memerlukan jawapan.
The link field must be a valid URL.|Masukkan pautan penuh yang bermula dengan https://
New learning material|Bahan pembelajaran baharu
Work due by tomorrow|Tugasan perlu dihantar selewat-lewatnya esok
Work past its due date|Tugasan telah melepasi tarikh akhir
Edit|Sunting
Cancel|Batal
Save changes|Simpan perubahan
Changes saved.|Perubahan disimpan.
Replace the file: Word, PDF or picture, up to 10 MB|Ganti fail: Word, PDF atau gambar, sehingga 10 MB
Remove the current file|Buang fail sekarang
Tell students about this change|Maklumkan perubahan ini kepada pelajar
Students have already answered. The surah, ayah or letter cannot change.|Pelajar sudah menjawab. Surah, ayat atau huruf tidak boleh ditukar.
Your teacher changed a task|Guru anda mengubah bahan atau tugasan
`.trim().split('\n').map(line=>line.split('|')))

const original=new WeakMap()
const attributes=['aria-label','placeholder','title','label']
const excluded='script,style,svg,textarea,[lang="ar"],[translate="no"],.credits p,.meaning p,#displayName[translate=no],#meaningText,#reference,[data-ui-language]'
let language='en'
try{if(localStorage.getItem('iqra.language')==='ms')language='ms'}catch{}

function phrase(value){
 if(value.startsWith('How many ayat are in Surah '))return value.replace('How many ayat are in Surah ','Berapakah bilangan ayat dalam Surah ')
 if(value.startsWith('Study the first letter of '))return value.replace('Study the first letter of ','Pelajari huruf pertama dalam ')
 if(messages.has(value))return messages.get(value)
 const numbers=value.match(/\d+/g)
 if(numbers){
   const template=messages.get(value.replace(/\d+/g,'#'))
   if(template)return template.replace(/#/g,()=>numbers.shift())
 }
 if(value.includes(' · '))return value.split(' · ').map(phrase).join(' · ')
 return value
}
function translate(value){
 if(language==='en')return value
 const key=value.trim().replace(/\s+/g,' ')
 const translated=phrase(key)
 return translated===key?value:value.replace(value.trim(),()=>translated)
}
// Remember the source only for translated nodes. Live updates replace stale source text.
function update(node){
 const text=node.nodeValue
 if(!text || !/[A-Za-z]/.test(text))return
 const saved=original.get(node)
 const source=saved?.output===text?saved.input:text
 const output=translate(source)
 if(output!==text){
   original.set(node,{input:source,output})
   node.nodeValue=output
 }
}
function visit(node){
 if(node.nodeType===3){update(node);return}
 if(node.nodeType!==1||node.matches(excluded))return
 for(const name of attributes)if(node.hasAttribute(name))update(node.getAttributeNode(name))
 for(const child of node.childNodes)visit(child)
}
function controls(){
 for(const box of document.querySelectorAll('[data-ui-language]')){
   if(!box.firstElementChild){
     box.innerHTML='<select aria-label="Website language / Bahasa laman"><option value="ms" lang="ms">Bahasa Melayu</option><option value="en" lang="en">English</option></select>'
     box.firstElementChild.onchange=e=>chooseLanguage(e.target.value)
   }
   box.firstElementChild.value=language
 }
}
function chooseLanguage(next){
 language=next
 try{localStorage.setItem('iqra.language',next)}catch{}
 document.documentElement.lang=next
 controls()
 if(typeof displayDates==='function' && document.getElementById('date'))displayDates()
 visit(document.body)
 visit(document.querySelector('title'))
}
window.iqraText=translate
chooseLanguage(language)
new MutationObserver(records=>{
 for(const record of records){
   if(record.target.nodeType===1?record.target.closest(excluded):record.target.parentElement?.closest(excluded))continue
   if(record.type==='childList'){
     for(const node of record.addedNodes){
       if(!node.isConnected)continue
       if(node.nodeType===1 && (node.matches('[data-ui-language]')||node.querySelector('[data-ui-language]')))controls()
       visit(node)
     }
   }else if(record.type==='attributes'){
     const attr=record.target.getAttributeNode(record.attributeName)
     if(attr)update(attr)
   }else update(record.target)
 }
}).observe(document.body,{subtree:true,childList:true,characterData:true,attributeFilter:attributes})
})()

