// Untuk pulihkan projek lama, tampal pautan Google Sheets (pemilik) di bawah.
const PAUTAN_SHEETS = '';
const SUS_RESPONDEN = 'https://docs.google.com/forms/d/e/1FAIpQLSeX0pPRcIL-b5MYIAspndVphf0jB_-xVi7rHPXGlfYGhyzF0Q/viewform';

function cariRingkasanIQRA_() {
  const files = DriveApp.getFilesByName('IQRA | Respons dan skor SUS');
  const found = [];
  while (files.hasNext()) {
    const file = files.next();
    if (file.isTrashed() || file.getMimeType() !== MimeType.GOOGLE_SHEETS) continue;
    const book = SpreadsheetApp.openById(file.getId());
    const tab = book.getSheetByName('Ringkasan');
    if (tab && String(tab.getRange('B3').getValue()).split('?')[0] === SUS_RESPONDEN) found.push(book.getUrl());
  }
  if (found.length !== 1) throw Error('Tiada padanan unik. Isi PAUTAN_SHEETS dengan URL Google Sheets asal.');
  return found[0];
}

function pulihkanBorangIQRA() {
  const props = PropertiesService.getUserProperties();
  const url = PAUTAN_SHEETS.trim() || props.getProperty('iqraBook') || cariRingkasanIQRA_();
  if (!url || !url.startsWith('https://docs.google.com/spreadsheets/d/')) {
    throw Error('Tampal pautan Google Sheets (pemilik) dalam PAUTAN_SHEETS.');
  }
  const book = SpreadsheetApp.openByUrl(url);
  const summary = book.getSheetByName('Ringkasan');
  if (!summary) throw Error('Tab Ringkasan tidak dijumpai. Semak pautan.');
  const links = summary.getRange('A1:C3').getValues();
  if (links[2][0] !== 'SUS' || links[1][0] !== 'Laman web') throw Error('Semak jadual pautan dalam Ringkasan.');
  const web = FormApp.openByUrl(links[1][2]);
  const sus = FormApp.openByUrl(links[2][2]);
  lengkapkanIQRA_(book,web,sus,links);
}
// Jalankan semula untuk melihat pautan. Jangan ubah susunan 10 skala SUS.
function binaBorangIQRA() {
  const props = PropertiesService.getUserProperties();
  const saved = props.getProperty('iqraLinks');
  if (saved) return console.log(saved);
  if (SUS_RESPONDEN || PAUTAN_SHEETS.trim() || props.getProperty('iqraBook')) return pulihkanBorangIQRA();

  const roles = ['Pelajar','Guru','Pentadbir','Pengguna umum','Pengunjung / tetamu','Juri','Lain-lain'];
  const privacy = 'Penyertaan adalah sukarela. Jawapan digunakan untuk menilai dan menambah baik IQRA. Borang ini tidak meminta nama atau alamat e-mel. Jangan masukkan maklumat peribadi. Hantar hanya jika anda bersetuju untuk menyertai kajian ini.';
  function form(title, intro) {
    return FormApp.create(title, true).setDescription(intro+'\n\n'+privacy)
      .setCollectEmail(false).setLimitOneResponsePerUser(false)
      .setPublishingSummary(false).setShuffleQuestions(false)
      .setShowLinkToRespondAgain(false).setConfirmationMessage('Terima kasih kerana membantu kami menambah baik IQRA.');
  }
  function choice(f,title,options) {
    f.addMultipleChoiceItem().setTitle(title).setChoiceValues(options).setRequired(true);
  }
  function scale(f,title,min,max) {
    f.addScaleItem().setTitle(title).setBounds(1,5).setLabels(min,max).setRequired(true);
  }
  const web = form('IQRA | Maklum balas laman web',
    'Selepas mencuba IQRA, ceritakan pengalaman anda menggunakan fungsi yang tersedia untuk peranan anda. Anggaran masa 3–5 minit.');
  choice(web,'Apakah peranan anda semasa mencuba IQRA?',roles);
  choice(web,'Berapa kerap anda menggunakan IQRA?',['Ini kali pertama','Pernah mencuba beberapa kali','Setiap minggu','Setiap hari']);
  choice(web,'Peranti utama yang anda gunakan?',['Telefon','Tablet','Komputer meja / komputer riba','Lain-lain']);
  web.addCheckboxItem().setTitle('Fungsi manakah yang anda cuba? Pilih semua yang berkenaan.').setChoiceValues([
    'Bacaan Al-Quran dan audio','Hafazan','Semakan bacaan','Kuiz atau kad imbas','Kemajuan pembelajaran',
    'Kelas dan penghantaran tugasan','Pengurusan kelas dan semakan guru','Pentadbiran akaun dan kelas','Mod tetamu'
  ]).showOtherOption(true).setRequired(true);
  choice(web,'Adakah anda berjaya menyelesaikan tugas utama anda?',['Ya, tanpa bantuan','Ya, dengan bantuan','Sebahagian sahaja','Tidak','Saya hanya meneroka']);
  web.addSectionHeaderItem().setTitle('Pengalaman anda');
  scale(web,'Sejauh mana mudahnya anda mencari fungsi yang diperlukan?','Sangat sukar','Sangat mudah');
  scale(web,'Sejauh mana jelasnya teks pada skrin anda?','Sangat tidak jelas','Sangat jelas');
  scale(web,'Bagaimanakah anda menilai kelajuan laman web?','Sangat perlahan','Sangat pantas');
  scale(web,'Sejauh mana IQRA membantu anda mencapai tujuan anda?','Langsung tidak membantu','Sangat membantu');
  scale(web,'Secara keseluruhan, sejauh mana anda berpuas hati dengan IQRA?','Sangat tidak berpuas hati','Sangat berpuas hati');
  ['Fungsi manakah yang paling berguna kepada anda? Mengapa?',
   'Jika anda menghadapi kesukaran, apakah yang berlaku dan pada halaman mana?',
   'Jika satu perkara boleh diubah dalam IQRA, apakah yang anda cadangkan?']
    .forEach(title=>web.addParagraphTextItem().setTitle(title));

  // Adaptasi Bahasa Melayu daripada System Usability Scale, John Brooke (1996).
  const sus = form('IQRA | System Usability Scale (SUS)',
    'Selepas menggunakan IQRA, jawab kesemua 10 pernyataan mengikut tanggapan pertama anda. Tiada jawapan betul atau salah.\n1 = Sangat tidak setuju · 2 = Tidak setuju · 3 = Neutral · 4 = Setuju · 5 = Sangat setuju\n\nAdaptasi Bahasa Melayu daripada SUS oleh John Brooke (1996). Anggaran masa 2 minit.');
  const statements = [
    'Saya ingin menggunakan IQRA dengan kerap.',
    'Saya rasa IQRA lebih rumit daripada yang diperlukan.',
    'Saya mendapati IQRA mudah digunakan.',
    'Saya rasa saya memerlukan bantuan seseorang yang mahir dalam bidang teknikal untuk menggunakan IQRA.',
    'Saya mendapati pelbagai fungsi dalam IQRA bersepadu dengan baik.',
    'Saya rasa terdapat terlalu banyak ketidakselarasan dalam IQRA.',
    'Saya rasa kebanyakan orang boleh belajar menggunakan IQRA dengan sangat cepat.',
    'Saya mendapati penggunaan IQRA sangat menyusahkan.',
    'Saya berasa sangat yakin semasa menggunakan IQRA.',
    'Saya perlu mempelajari banyak perkara sebelum dapat mula menggunakan IQRA.'
  ];
  statements.forEach((s,i)=>scale(sus,(i+1)+'. '+s,'Sangat tidak setuju','Sangat setuju'));

  const book = SpreadsheetApp.create('IQRA | Respons dan skor SUS');
  book.setSpreadsheetLocale('en_US');
  book.setSpreadsheetTimeZone('Asia/Kuala_Lumpur');
  const summary = book.getSheets()[0].setName('Ringkasan');
  const links = [['Borang','Pautan responden','Pautan penyunting'],
    ['Laman web',web.getPublishedUrl(),web.getEditUrl()],
    ['SUS',sus.getPublishedUrl(),sus.getEditUrl()]];
  summary.getRange('A1:C3').setValues(links);
  summary.setColumnWidths(1,3,260);
  summary.getRange('A1:C1').setBackground('#12574b').setFontColor('white');
  SpreadsheetApp.flush();
  lengkapkanIQRA_(book,web,sus,links);
}

function lengkapkanIQRA_(book,web,sus,links) {
  const props = PropertiesService.getUserProperties();
  const summary = book.getSheetByName('Ringkasan');
  props.setProperty('iqraBook',book.getUrl());
  const message = 'Google Sheets (pemilik) '+book.getUrl()+'\n'+links.map(r=>r.join('  |  ')).join('\n');
  console.log(message);
  for (const f of [sus,web]) {
    if (f.getDestinationType()) {
      if (f.getDestinationId() !== book.getId()) throw Error('Borang sudah dipautkan ke fail lain. Semak destinasi respons.');
    } else {
      f.setDestination(FormApp.DestinationType.SPREADSHEET,book.getId());
    }
  }
  let raw;
  for (let i=0;i<30;i++) {
    SpreadsheetApp.flush();
    const sheets = SpreadsheetApp.openById(book.getId()).getSheets();
    const matches = new Map();
    for (const sheet of sheets) {
      const url = sheet.getFormUrl();
      if (url) matches.set(FormApp.openByUrl(url).getId(),sheet);
    }
    if (matches.has(sus.getId()) && matches.has(web.getId())) {
      raw = matches.get(sus.getId());
      break;
    }
    Utilities.sleep(2000);
  }
  if (!raw) throw Error('Tab belum tersedia. Tunggu sebentar dan jalankan pulihkanBorangIQRA semula.');
  if (raw.getName() !== 'Respons SUS') raw.setName('Respons SUS');
  const extra = raw.getMaxRows()+1000-summary.getMaxRows();
  if (extra>0) summary.insertRowsAfter(summary.getMaxRows(),extra);
  summary.getRange('A5:B5').setValues([['Masa respons SUS','Skor SUS (0–100)']]).setFontWeight('bold');
  summary.getRange('A6').setFormula('=ARRAYFORMULA(IF(\'Respons SUS\'!A2:A="","",\'Respons SUS\'!A2:A))');
  summary.getRange('A6:A').setNumberFormat('dd/mm/yyyy hh:mm');
  const cols = 'BCDEFGHIJK'.split('').map(c=>"'Respons SUS'!"+c+"2:"+c);
  const terms = cols.map((col,i)=>i%2?'(5-'+col+')':'('+col+'-1)').join('+');
  summary.getRange('B6').setFormula('=ARRAYFORMULA(IF(\'Respons SUS\'!A2:A="","",2.5*('+terms+')))');
  summary.getRange('C5').setValue('Purata SUS (bukan peratus)');
  summary.getRange('C6').setFormula('=IFERROR(ROUND(AVERAGE(B6:B),2),"")');
  summary.getRange('C7').setFormula('="Bilangan respons SUS: "&COUNT(B6:B)');
  summary.setFrozenRows(5);
  SpreadsheetApp.flush();
  props.setProperty('iqraLinks',message);
  console.log('Selesai. Kedua-dua borang telah dipautkan dan formula SUS telah dipasang.');
}
