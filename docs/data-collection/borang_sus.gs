// Borang SUS dwibahasa untuk IQRA. Tampal di https://script.google.com, isi 3 baris di bawah, pilih binaBorang, tekan Run.
// Selepas ada respons: pilih kiraSUS dan tekan Run. Skor ditulis dalam helaian "Skor SUS".
const PENYELIDIK = 'ISI NAMA';
const HUBUNGI = 'ISI E-MEL ATAU TELEFON';
const INSTITUSI = 'ISI INSTITUSI';

// 10 item SUS (Brooke, 1996). Terjemahan Melayu di sini belum divalidasi.
const SUS = [
  ['Saya rasa saya mahu menggunakan sistem ini dengan kerap.', 'I think that I would like to use this system frequently.'],
  ['Saya dapati sistem ini terlalu rumit tanpa sebab yang perlu.', 'I found the system unnecessarily complex.'],
  ['Saya rasa sistem ini mudah digunakan.', 'I thought the system was easy to use.'],
  ['Saya rasa saya memerlukan bantuan orang teknikal untuk menggunakan sistem ini.', 'I think that I would need the support of a technical person to be able to use this system.'],
  ['Saya dapati pelbagai fungsi dalam sistem ini disepadukan dengan baik.', 'I found the various functions in this system were well integrated.'],
  ['Saya rasa terdapat terlalu banyak ketidakselarasan dalam sistem ini.', 'I thought there was too much inconsistency in this system.'],
  ['Saya rasa kebanyakan orang dapat belajar menggunakan sistem ini dengan cepat.', 'I would imagine that most people would learn to use this system very quickly.'],
  ['Saya dapati sistem ini sangat menyusahkan untuk digunakan.', 'I found the system very cumbersome to use.'],
  ['Saya berasa yakin semasa menggunakan sistem ini.', 'I felt very confident using the system.'],
  ['Saya perlu belajar banyak perkara sebelum dapat menggunakan sistem ini.', 'I needed to learn a lot of things before I could get going with this system.']
];
const TUGASAN = [
  'Daftar atau log masuk / Register or sign in',
  'Dengar satu huruf di halaman Belajar / Listen to a letter in Learn',
  'Rakam satu huruf dalam Latihan / Record a letter in Practice',
  'Semak satu ayat di halaman Semak / Check one ayah in Check'
];

function binaBorang() {
  if ([PENYELIDIK, HUBUNGI, INSTITUSI].some(x => x.startsWith('ISI '))) throw new Error('Isi PENYELIDIK, HUBUNGI dan INSTITUSI di bahagian atas dahulu.');
  const form = FormApp.create('Penilaian Kebolehgunaan IQRA / IQRA Usability Survey');
  form.setDescription(
    'Kaji selidik ini menilai kemudahan penggunaan sistem IQRA, bukan kemampuan bacaan anda. Masa: kira-kira 5 minit. ' +
    'Penyertaan adalah sukarela dan anda boleh berhenti pada bila-bila masa sebelum menghantar. Nama dan e-mel tidak dikumpul. Jawapan digunakan untuk penyelidikan sahaja.\n\n' +
    'This survey evaluates how easy IQRA is to use, not your recitation. It takes about 5 minutes. ' +
    'Participation is voluntary and you may stop at any time before submitting. Names and emails are not collected. Answers are used for research only.\n\n' +
    'Penyelidik / Researcher: ' + PENYELIDIK + ', ' + INSTITUSI + '\nHubungi / Contact: ' + HUBUNGI);
  form.setCollectEmail(false).setProgressBar(true);
  try { form.setRequireLogin(false); } catch (e) {} // hanya wujud untuk akaun institusi

  const setuju = form.addMultipleChoiceItem().setRequired(true)
    .setTitle('Saya berumur 18 tahun ke atas, telah menggunakan IQRA dan bersetuju menyertai kaji selidik ini. / I am 18 or older, have used IQRA and agree to take part.');

  const latar = form.addPageBreakItem().setTitle('Bahagian A: Latar belakang / Background');
  setuju.setChoices([setuju.createChoice('Ya / Yes', latar), setuju.createChoice('Tidak / No', FormApp.PageNavigationType.SUBMIT)]);
  pilihan(form, 'Umur / Age', ['18–24', '25–34', '35–44', '45–54', '55+']);
  pilihan(form, 'Tahap bacaan Al-Quran anda / Your Quran reading level', ['Baru bermula / Beginner', 'Sederhana / Intermediate', 'Lancar / Fluent']);
  pilihan(form, 'Peranti yang digunakan / Device used', ['Komputer / Computer', 'Telefon / Phone', 'Tablet']);

  form.addPageBreakItem().setTitle('Bahagian B: Tugasan / Tasks');
  form.addGridItem().setRequired(true).setTitle('Adakah anda berjaya melakukan tugasan ini? / Did you complete these tasks?')
    .setRows(TUGASAN).setColumns(['Berjaya sendiri / Yes, alone', 'Berjaya dengan bantuan / Yes, with help', 'Tidak berjaya / No', 'Tidak cuba / Not tried']);

  form.addPageBreakItem().setTitle('Bahagian C: System Usability Scale (SUS)')
    .setHelpText('Pilih satu nombor bagi setiap ayat. Jawab mengikut tanggapan pertama anda. / Choose one number for each statement. Go with your first impression.');
  const ids = SUS.map(([ms, en], i) => form.addScaleItem().setRequired(true).setTitle((i + 1) + '. ' + ms + '\n' + en).setBounds(1, 5)
    .setLabels('Sangat tidak setuju / Strongly disagree', 'Sangat setuju / Strongly agree').getId());

  form.addPageBreakItem().setTitle('Bahagian D: Maklum balas / Feedback');
  form.addParagraphTextItem().setTitle('Apakah yang paling membantu anda? / What helped you most?');
  form.addParagraphTextItem().setTitle('Apakah yang perlu diperbaiki? / What should be improved?');

  const sheet = SpreadsheetApp.create('Respons SUS IQRA');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, sheet.getId());
  if (form.supportsAdvancedResponderPermissions()) form.setPublished(true);
  PropertiesService.getScriptProperties().setProperties({form: form.getId(), sheet: sheet.getId(), ids: JSON.stringify(ids)});
  Logger.log('PAUTAN UNTUK PESERTA: ' + form.getPublishedUrl());
  Logger.log('Pautan edit (jangan kongsi): ' + form.getEditUrl());
  Logger.log('Helaian respons: ' + sheet.getUrl());
}

function pilihan(form, tajuk, senarai) {
  form.addMultipleChoiceItem().setRequired(true).setTitle(tajuk).setChoiceValues(senarai);
}

// Item ganjil: jawapan - 1. Item genap: 5 - jawapan. Jumlah x 2.5 = 0 hingga 100.
function skorSUS(jawapan) {
  return jawapan.reduce((jumlah, x, i) => jumlah + (i % 2 ? 5 - x : x - 1), 0) * 2.5;
}

function kiraSUS() {
  const simpan = PropertiesService.getScriptProperties();
  const ids = JSON.parse(simpan.getProperty('ids'));
  const baris = [];
  for (const respons of FormApp.openById(simpan.getProperty('form')).getResponses()) {
    const jawapan = {};
    respons.getItemResponses().forEach(r => { jawapan[r.getItem().getId()] = Number(r.getResponse()); });
    if (ids.every(id => jawapan[id] >= 1)) baris.push([respons.getTimestamp(), skorSUS(ids.map(id => jawapan[id]))]);
  }
  if (!baris.length) return Logger.log('Belum ada respons lengkap.');
  const skor = baris.map(b => b[1]), n = skor.length, purata = skor.reduce((a, b) => a + b) / n;
  const sd = n > 1 ? Math.sqrt(skor.reduce((a, x) => a + (x - purata) ** 2, 0) / (n - 1)) : 0;
  const buku = SpreadsheetApp.openById(simpan.getProperty('sheet'));
  const helaian = buku.getSheetByName('Skor SUS') || buku.insertSheet('Skor SUS');
  helaian.clear();
  const isi = [['Bilangan peserta (n)', n], ['Purata SUS', purata], ['Sisihan piawai (SD)', n > 1 ? sd : 'perlu 2 peserta'], ['', ''], ['Masa', 'Skor SUS'], ...baris];
  helaian.getRange(1, 1, isi.length, 2).setValues(isi);
  Logger.log('n = ' + n + ', purata SUS = ' + purata.toFixed(1) + ', SD = ' + sd.toFixed(1));
}
