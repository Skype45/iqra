// Pronunciation check page. The text stays hidden until a result arrives; nothing is saved to progress.
;(()=>{
const words={
 back:['← Recitation check','← Semak bacaan'],
 title:['Pronunciation check','Semakan sebutan'],
 intro:['Choose an ayah, recite it from memory, then see which words to listen to again.','Pilih satu ayat, baca tanpa melihat teks, kemudian lihat kata yang perlu cuba disemak.'],
 demo:['These results are made up for testing the page. The engine is not listening to your recitation.','Keputusan ini rekaan untuk menguji halaman. Enjin tidak mendengar bacaan anda.'],
 surah:['Surah','Surah'],ayah:['Ayah','Ayat'],
 hidden:['The text is hidden until you get your result.','Teks disembunyikan sehingga keputusan diterima.'],
 scope:['The model is trained on men\'s voices; accuracy for other voices is unknown. Stop at the end of the ayah.','Model dilatih dengan suara lelaki; ketepatan untuk suara lain tidak diketahui. Berhenti di hujung ayat.'],
 record:['Start recording','Mula rakam'],stop:['Stop','Berhenti'],again:['Record again','Rakam semula'],send:['Check this recording','Semak rakaman ini'],
 aid:['Experimental learning aid. It does not assess tajwid and does not replace learning with a teacher.','Bantuan latihan dalam percubaan. Ia tidak menilai tajwid dan bukan pengganti talaqqi dengan guru.'],
 privacy:['Privacy: your recording is sent to the IQRA server for analysis and is not stored.','Privasi: rakaman dihantar ke pelayan IQRA untuk dianalisis dan tidak disimpan.'],
 credit:['Quran text:','Teks Al-Quran:'],
 offline:['The pronunciation engine is not running. Please try again later.','Enjin sebutan belum dihidupkan. Sila cuba lagi nanti.'],
 no_model:['The pronunciation model is not ready yet.','Model sebutan belum sedia.'],
 retry:['Try again','Cuba lagi'],
 starting:['Starting microphone…','Menghidupkan mikrofon…'],recording:['Recording…','Merakam…'],
 listen:['Listen to your recording, then send it.','Dengar semula rakaman anda, kemudian hantar.'],
 working:['Analysing recording…','Menganalisis rakaman…'],
 denied:['Allow microphone access in your browser, then try again.','Benarkan akses mikrofon dalam pelayar, kemudian cuba lagi.'],
 nomic:['Microphone unavailable. Check your device.','Mikrofon tidak tersedia. Semak peranti anda.'],
 insecure:['Recording needs HTTPS or localhost.','Rakaman memerlukan HTTPS atau localhost.'],
 internet:['No connection. Check your internet and try again.','Tiada sambungan. Semak internet dan cuba lagi.'],
 invalid_audio:['The recording is unclear, too quiet, too short or too long. Please record again.','Rakaman tidak jelas, terlalu perlahan, pendek atau panjang. Sila rakam semula.'],
 out_of_scope:['This ayah is not supported yet.','Ayat ini belum disokong.'],
 unavailable:['The pronunciation engine is unavailable right now.','Enjin sebutan tidak tersedia sekarang.'],
 busy:['Too many attempts. Try again in a minute.','Terlalu banyak percubaan. Cuba lagi sebentar.'],
 expired:['Your session expired. Reload the page.','Sesi tamat. Muat semula halaman.'],
 result:['Result','Keputusan'],
 mismatch:['The recitation does not seem to match this ayah. Check your choice and record again.','Bacaan tidak sepadan dengan ayat ini. Semak pilihan anda dan rakam semula.'],
 clean:['No words were flagged. This does not confirm the recitation is correct.','Tiada kata yang ditanda. Ini tidak mengesahkan bacaan itu betul.'],
 review:['Try listening again to these words. The engine can be mistaken.','Cuba semak semula kata ini. Enjin boleh tersilap.'],
 score:['Practice score','Skor latihan'],reference:['Reference recitation','Bacaan rujukan']
}
const vowels={a:['short a','fathah pendek'],i:['short i','kasrah pendek'],u:['short u','dhammah pendek'],aa:['long a','a panjang'],ii:['long i','i panjang'],uu:['long u','u panjang']}
const letters={'<':'ء',b:'ب',t:'ت','^':'ث',j:'ج',H:'ح',x:'خ',d:'د','*':'ذ',r:'ر',z:'ز',s:'س',$:'ش',S:'ص',D:'ض',T:'ط',Z:'ظ',E:'ع',g:'غ',f:'ف',q:'ق',k:'ك',l:'ل',m:'م',n:'ن',h:'ه',w:'و',y:'ي'}
const $=id=>document.getElementById(id)
let ms=false,session=null,clip=null,clipUrl=null,sending=null,service=null,stateKey='',result=null
try{ms=localStorage.getItem('iqra.language')==='ms'}catch{}
const t=key=>words[key][+ms]
const pad=n=>String(n).padStart(3,'0')
const sound=p=>vowels[p]?vowels[p][+ms]:letters[p[0]]+(p.length>1?(ms?' bersyaddah':' with shaddah'):'')

function say(key){stateKey=key;$('state').textContent=key?t(key):''}
function make(tag,text,attributes={}){
 const node=document.createElement(tag)
 node.textContent=text
 for(const [name,value] of Object.entries(attributes))node.setAttribute(name,value)
 return node
}
function buttons(){
 $('record').textContent=t(session?'stop':clip?'again':'record')
 $('record').disabled=!service?.ready||!!sending||!!session?.starting
 $('send').hidden=!clip||!!session
 $('send').disabled=!!sending||!service?.ready
 $('surah').disabled=$('ayah').disabled=!!session||!!sending
}
function show(){
 document.documentElement.lang=ms?'ms':'en'
 document.title='IQRA • '+t('title')
 document.querySelectorAll('[data-t]').forEach(node=>node.textContent=t(node.dataset.t))
 $('language').textContent=ms?'English':'Bahasa Melayu'
 $('demo').hidden=!service?.demo
 $('service').hidden=!service||service.ready
 if(service&&!service.ready){
   const retry=make('button',t('retry'),{type:'button',class:'plain'})
   retry.onclick=checkService
   $('service').replaceChildren(t(service.reason||'offline')+' ',retry)
 }
 say(stateKey)
 buttons()
 showResult()
}
async function checkService(){
 try{
   const response=await fetch('/sebutan/status',{cache:'no-store',headers:{Accept:'application/json'}})
   if(response.status===401)return location.replace('/login')
   if(!response.ok)throw 0
   service=await response.json()
 }catch{service={ready:false,demo:false,reason:navigator.onLine?'offline':'internet'}}
 show()
}
function clear(){
 clip=null
 result=null
 if(clipUrl)URL.revokeObjectURL(clipUrl)
 clipUrl=null
 $('playback').removeAttribute('src')
 $('playback').hidden=true
 say('')
}
function fillAyat(){
 const count=+$('surah').selectedOptions[0].dataset.verses
 $('ayah').replaceChildren(...Array.from({length:count},(_,i)=>new Option(i+1,i+1)))
}
async function start(){
 clear()
 if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){say('insecure');return show()}
 document.querySelectorAll('audio').forEach(audio=>audio.pause())
 const now=session={starting:true,chunks:[]}
 say('starting');show()
 try{
   now.stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false}})
 }catch(error){
   session=null
   say(['NotAllowedError','SecurityError'].includes(error.name)?'denied':'nomic')
   return show()
 }
 now.recorder=new MediaRecorder(now.stream)
 now.recorder.ondataavailable=event=>{if(event.data.size)now.chunks.push(event.data)}
 now.recorder.onstop=()=>{
   clearTimeout(now.timer)
   now.stream.getTracks().forEach(track=>track.stop())
   session=null
   clip=new Blob(now.chunks,{type:now.recorder.mimeType})
   clipUrl=URL.createObjectURL(clip)
   $('playback').src=clipUrl
   $('playback').hidden=false
   say('listen');show()
 }
 now.recorder.start()
 now.starting=false
 now.timer=setTimeout(stop,29000)
 say('recording');show()
}
function stop(){
 if(session?.recorder?.state==='recording')session.recorder.stop()
}
// Decode whatever the browser recorded and resample it to 16 kHz mono signed 16-bit PCM.
async function encode(blob){
 const context=new OfflineAudioContext(1,1,16000)
 const audio=await context.decodeAudioData(await blob.arrayBuffer())
 const samples=new Int16Array(Math.min(audio.length,480000))
 const channels=Array.from({length:audio.numberOfChannels},(_,i)=>audio.getChannelData(i))
 for(let i=0;i<samples.length;i++){
   const value=channels.reduce((sum,channel)=>sum+channel[i],0)/channels.length
   samples[i]=Math.max(-1,Math.min(1,value))*32767
 }
 const bytes=new Uint8Array(samples.buffer)
 let text=''
 for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.subarray(i,i+32768))
 return btoa(text)
}
async function send(){
 if(!clip||sending)return
 const job=sending={surah:+$('surah').value,ayah:+$('ayah').value}
 result=null
 say('working');show()
 let key=''
 try{
   let pcm
   try{pcm=await encode(clip)}catch{key='invalid_audio';throw 0}
   let response
   try{
     response=await fetch('/sebutan/nilai',{method:'POST',cache:'no-store',
       headers:{Accept:'application/json','Content-Type':'application/json','X-CSRF-TOKEN':document.querySelector('meta[name=csrf-token]').content},
       body:JSON.stringify({pcm,...job})})
   }catch{key='internet';throw 0}
   const body=await response.json().catch(()=>({}))
   if(!response.ok){
     key=response.status===429?'busy':response.status===419?'expired':['invalid_audio','out_of_scope'].includes(body.code)?body.code:response.status===422?'invalid_audio':'unavailable'
     throw 0
   }
   result={...body,...job}
 }catch{key||='unavailable'}
 sending=null
 say(key);show()
 if(result)$('result').focus()
}
function finding(item){
 const word=result.kata[item.kata]?.teks||'',row=document.createElement('li')
 row.append(make('span',word,{lang:'ar',dir:'rtl'}),': ')
 const [expected,heard]=[item.rujukan,item.didengar].map(p=>p?sound(p):'')
 row.append(item.jenis==='tinggal'?(ms?expected+' mungkin tertinggal':expected+' may be missing'):
   item.jenis==='tambah'?(ms?'mungkin ada bunyi tambahan '+heard:'possible extra sound '+heard):
   ms?expected+' kedengaran seperti '+heard:expected+' sounded like '+heard)
 return row
}
function showResult(){
 const box=$('result')
 box.hidden=!result
 if(!result)return box.replaceChildren()
 box.replaceChildren(make('h2',(result.demo?'DEMO · ':'')+t('result')))
 if(result.status!=='ok'){box.append(make('p',t('mismatch')));return}
 if(result.skor!=null)box.append(make('p',t('score')+': '+result.skor+'%'))
 box.append(make('p',t(result.kesalahan.length?'review':'clean')))
 const ayah=make('p','',{lang:'ar',dir:'rtl',class:'ayah'})
 result.kata.forEach((word,i)=>ayah.append(i?' ':'',make('span',word.teks,word.status==='semak'?{class:'check'}:{})))
 box.append(ayah)
 if(result.kesalahan.length){
   const list=make('ul','',{class:'findings'})
   list.append(...result.kesalahan.map(finding))
   box.append(list)
 }
 box.append(make('strong',t('reference')),make('audio','',{controls:'',preload:'none',
   src:'https://everyayah.com/data/Husary_Muallim_128kbps/'+pad(result.surah)+pad(result.ayah)+'.mp3'}))
}
$('record').onclick=()=>session?stop():start()
$('send').onclick=send
$('surah').onchange=()=>{fillAyat();clear();show()}
$('ayah').onchange=()=>{clear();show()}
$('language').onclick=()=>{
 ms=!ms
 try{localStorage.setItem('iqra.language',ms?'ms':'en')}catch{}
 show()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
fillAyat();show();checkService()
})()
