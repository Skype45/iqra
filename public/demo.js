const $ = s => document.querySelector(s)
const main = $('main')
const t = (en,bm) => malay ? bm : en
const button = (action,label,style='') => `<button class="${style}" data-action="${action}">${label}</button>`
let malay=false, timer, idle, mic, generation=0, previous, round, screen
const plants=new Set()
const words=document.body.dataset.ayah.split(' ')
function show(page,html) {
    generation++
    clearInterval(timer)
    mic?.abort()
    mic=null
    screen=page
    $('#status').textContent=''
    main.innerHTML=html
    main.focus()
    $('#lang').hidden=page==='quiz'
    $('#reset').textContent=t('New guest','Tetamu baharu')
    $('#lang').textContent=t('BM','EN')
    document.documentElement.lang=t('en','ms')
    touch()
}
function touch(){
    clearTimeout(idle)
    if(screen!=='live'||plants.size) idle=setTimeout(reset,120000)
}
function reset(){
    plants.clear()
    previous=round=undefined
    malay=false
    home()
}
async function api(path,body){
    const response=await fetch('/demo/'+path,body ? {
        method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json',
        'X-CSRF-TOKEN':$('meta[name=csrf-token]').content},body:JSON.stringify(body)
    } : {cache:'no-store'})
    if(!response.ok) throw Error(response.status)
    return response.json()
}
function offline(){
    $('#status').textContent=t('Could not sync. Check your connection and reload.','Gagal menyegerak. Semak sambungan dan muat semula.')
}
function home(){
    const card=(id,n,title,desc)=>button(id,`<small>${n} ↗</small>${title}<span>${desc}</span>`)
    show('home',`<section class="hero"><small>IQRA · ${t('Guest experience','Mod tetamu')}</small>
    <h1>${t('Recite. Discover.<br>Improve.','Baca. Teroka.<br>Perbaiki.')}</h1>
    <p>${t('Try the first ayah of Al-Fatihah. See which words match and practise again.','Cuba ayat pertama Al-Fatihah. Semak padanan perkataan dan cuba lagi.')}</p>
    ${button('read',t('Try recitation','Cuba bacaan')+' →')}</section>
    <div class="grid">
    ${card('quiz','01',t('60-second quiz','Kuiz 60 saat'),t('Name five surahs','Namakan lima surah'))}
    ${card('letters','02',t('Explore makhraj','Teroka makhraj'),t('Compare four letters','Bandingkan empat huruf'))}
    ${card('live','03',t('Live results','Keputusan langsung'),t('Today’s leaderboard and QR','Kedudukan hari ini dan QR'))}
    </div><article class="row">${t('My Quran garden','Taman Al-Quran saya')} · ${plants.size}/3
    ${['read','letters','quiz'].map((key,i)=>plants.has(key)?['🌱','🌷','🌳'][i]:'○').join(' ')}
    ${plants.size?button('award',t('Get certificate','Dapatkan sijil')):''}</article>
    <p>${t('Complete each activity to grow your garden. Guest progress clears after two minutes of inactivity.','Lengkapkan setiap aktiviti untuk menanam. Kemajuan dipadam selepas dua minit tanpa aktiviti.')}</p>`)
}
function read(){
    show('read',`<section><small>Al-Fatihah · 1:1</small>
    <p class="ar" lang="ar">${words.join(' ')}</p>
    <audio controls preload="none" src="https://everyayah.com/data/Husary_Muallim_128kbps/001001.mp3"></audio>
    <p>${t('Word matching only. This does not assess tajwid. Your browser may send audio to its speech provider.','Padanan perkataan sahaja. Tajwid tidak dinilai. Pelayar mungkin menghantar audio kepada penyedia pengecaman suara.')}</p>
    <div class="row">${button('speak',t('Use microphone','Guna mikrofon'),'primary')}
    <input dir="rtl" lang="ar" autocomplete="off" placeholder="${t('Or type Arabic','Atau taip Arab')}">
    ${button('match',t('Check','Semak'))}</div><div id="report" aria-live="polite"></div></section>`)
    if(!(window.SpeechRecognition||window.webkitSpeechRecognition)) $('[data-action=speak]').hidden=true
}
function speak(){
    if(mic){mic.stop();return}
    const rec=mic=new (window.SpeechRecognition||window.webkitSpeechRecognition)()
    const control=$('[data-action=speak]')
    rec.lang='ar-SA'
    rec.onresult=e=>{
        if(rec!==mic)return
        $('input').value=e.results[0][0].transcript
        match()
    }
    rec.onerror=()=>{if(rec===mic) $('#status').textContent=t('Microphone unavailable or unclear. Try typing.','Mikrofon tidak tersedia atau suara kurang jelas. Cuba taip.')}
    rec.onend=()=>{if(rec===mic){mic=null;control.textContent=t('Use microphone','Guna mikrofon')}}
    control.textContent=t('Listening… Stop','Mendengar… Henti')
    try{rec.start()}catch{rec.onerror();rec.onend()}
}
function normalize(s){
    return s.normalize('NFKD').replace(/\p{M}|ـ/gu,'').replace(/ٱ/g,'ا').replace(/[^ء-ي]/g,'')
}
function match(){
    const tokens=$('input').value.split(/\s+/).map(normalize).filter(Boolean)
    if(!tokens.length)return
    let start=0
    const hits=words.map(word=>{
        const pos=tokens.indexOf(normalize(word),start)
        if(pos<0)return false
        start=pos+1
        return true
    })
    const count=hits.filter(Boolean).length
    const missed=words.find((_,i)=>!hits[i])
    $('#report').innerHTML=`<p class="ar">${words.map((w,i)=>`<span class="${hits[i]?'good':'review'}">${w}</span>`).join(' ')}</p>
    <h2>${count}/4 ${t('words found in order','perkataan mengikut urutan')}</h2>
    ${previous===undefined?'':t('Previous','Sebelum ini')+' '+previous+'/4'}
    <p>${missed?t('Listen again and practise','Dengar semula dan latih')+' <b lang="ar">'+missed+'</b>':t('All four found!','Keempat-empatnya ditemui!')}</p>
    ${button('read',t('Try again','Cuba lagi'))} ${button('home',t('My garden','Taman saya'))}`
    previous=count
    plants.add('read')
    const current=generation
    api('check',{}).catch(()=>{if(current===generation)offline()})
}
function letters(index=0){
    const pairs=[
        ['ح','ه',t('Middle throat · airy, with gentle narrowing','Tengah tekak · aliran udara dengan sedikit penyempitan'),t('Deep throat · gentle breath','Pangkal tekak · hembusan lembut')],
        ['ع','ء',t('Middle throat · voiced','Tengah tekak · bersuara'),t('Deep throat · brief closure','Pangkal tekak · penutupan singkat')]
    ]
    const [a,b,x,y]=pairs[index]
    show('letters',`<section><small>Makhraj</small><h1>${t('Where does it begin?','Di mana bunyi bermula?')}</h1>
    <div class="grid"><article><div class="ar">${a}</div>${x}</article><article><div class="ar">${b}</div>${y}</article></div>
    <p>${t('Which letter comes from the middle of the throat?','Huruf manakah keluar dari tengah tekak?')}</p>
    ${(index?[a,b]:[b,a]).map(c=>button(c===a?'right':'wrong',c,'ar')).join(' ')}
    <p id="hint" aria-live="polite"></p></section>`)
    main.dataset.pair=index
}
function right(){
    if(main.dataset.pair==='0')return letters(1)
    plants.add('letters')
    $('#hint').innerHTML=t('Both correct! ','Kedua-duanya betul! ')+button('home',t('My garden','Taman saya'))
}
async function quiz(){
    show('quiz','<section>…</section>')
    const current=generation
    try{
        const data=await api('start',{})
        if(current!==generation)return
        round={...data,answers:[],end:Date.now()+60000}
        question()
        timer=setInterval(()=>{
            const left=Math.ceil((round.end-Date.now())/1000)
            if(left<=0)return finish()
            $('#clock').textContent=left+' s'
        },250)
    }catch{if(current===generation)offline()}
}
function question(){
    const i=round.answers.length
    const q=round.questions[i]
    main.innerHTML=`<section><small>${i+1} / 5 · <span id="clock">${Math.ceil((round.end-Date.now())/1000)} s</span></small>
    <progress value="${i}" max="5"></progress>
    <h1>${t('Which surah is number','Apakah nama surah ke-')} ${q.number}?</h1>
    <div class="grid">${q.options.map((name,j)=>button(j,name)).join('')}</div></section>`
}
async function finish(){
    show('quiz','<section>…</section>')
    const current=generation
    const {token,answers,questions}=round
    try{
        const result=await api('finish',{token,answers})
        if(current!==generation)return
        if(answers.length)plants.add('quiz')
        show('result',`<section><small>${t('Guest','Tetamu')} #${result.guest}</small><h1>${result.score} / 5</h1>
        <ul>${questions.map((q,i)=>`<li>${answers[i]===result.key[i]?'✓':'×'} ${q.number} · ${q.options[result.key[i]]}</li>`).join('')}</ul>
        ${button('live',t('Leaderboard','Kedudukan'),'primary')} ${button('quiz',t('Try again','Cuba lagi'))} ${button('home',t('My garden','Taman saya'))}</section>`)
    }catch{if(current===generation)offline()}
}
function live(){
    show('live',`<section><small>${t('Today · Malaysia','Hari ini · Malaysia')}</small>
    <h1>${t('Live results','Keputusan langsung')}</h1><div id="stats" aria-live="polite"></div>
    <div class="row"><canvas></canvas><div>${t('Scan to play','Imbas untuk bermain')}<br>${location.origin}/demo
    <br>${['localhost','127.0.0.1','[::1]'].includes(location.hostname)?t('Open on a network address for phone access.','Buka melalui alamat rangkaian untuk akses telefon.'):''}</div></div></section>`)
    const qr=new DemoQR(-1,1)
    qr.addData(location.origin+'/demo')
    qr.make()
    const canvas=$('canvas')
    canvas.width=canvas.height=(qr.moduleCount+8)*6
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='white'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.fillStyle='black'
    for(let y=0;y<qr.moduleCount;y++)for(let x=0;x<qr.moduleCount;x++)
        if(qr.isDark(y,x))ctx.fillRect((x+4)*6,(y+4)*6,6,6)
    const current=generation
    async function refresh(){
        try{
            const d=await api('live')
            if(current!==generation)return
            $('#status').textContent=''
            $('#stats').innerHTML=`<div class="grid"><article>${d.quizzes} · ${t('Quiz rounds','Pusingan kuiz')}</article>
            <article>${d.checks} · ${t('Word checks','Semakan perkataan')}</article></div>
            <h2>${t('Quiz leaderboard','Kedudukan kuiz')}</h2><ol>${d.scores.map(s=>`<li>${t('Guest','Tetamu')} #${s.guest} · <b>${s.score}/5</b> · ${s.seconds}s</li>`).join('')}</ol>`
        }catch{if(current===generation)offline()}
    }
    refresh()
    timer=setInterval(refresh,5000)
}
function award(){
    show('award',`<section id="award"><small>IQRA · ${new Date().toLocaleDateString('en-GB')}</small>
    <h1>${t('Certificate of participation','Sijil penyertaan')}</h1>
    <input maxlength="60" autocomplete="off" placeholder="${t('Your name','Nama anda')}">
    <h2></h2><p>${t('Participated in the IQRA Quran learning exhibition','Telah menyertai pameran pembelajaran Al-Quran IQRA')}</p>
    ${button('print',t('Print / Save PDF','Cetak / Simpan PDF'),'primary')}</section>`)
    $('input').oninput=e=>$('#award h2').textContent=e.target.value
}
const actions={home,read,speak,match,letters,right,quiz,live,award,print:()=>window.print(),
    wrong:()=>$('#hint').textContent=t('That one comes from deeper in the throat. Try again.','Huruf itu dari pangkal tekak. Cuba lagi.')}
main.onclick=e=>{
    const id=e.target.closest('button')?.dataset.action
    if(!id)return
    if(/^\d$/.test(id)){
        if(Date.now()>=round.end)return finish()
        round.answers.push(Number(id))
        return round.answers.length===5?finish():question()
    }
    actions[id]()
}
$('#home').onclick=home
$('#reset').onclick=reset
$('#lang').onclick=()=>{
    malay=!malay
    ;(actions[screen]||home)()
}
for(const event of ['pointerdown','keydown','input'])document.addEventListener(event,touch)
window.addEventListener('pageshow',event=>{if(event.persisted)reset()})
location.hash==='#live'?live():home()
