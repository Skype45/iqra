// Run against a local Laravel instance, using a disposable Chrome profile.
const {spawn}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const smokeAccount=require('./smoke-account.cjs')
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'iqra-smoke-'))
// IQRA_TEST_MIC_FILE: a 16-bit PCM WAV of one Al-Fatihah ayah, fed to Chrome as the microphone.
// With IQRA_TEST_MIC_SCAN=1 the file may be any practice ayah and is recorded in Scan mode instead.
const micFile=process.env.IQRA_TEST_MIC_FILE
const micFlags=micFile?['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+micFile+'%noloop']:[]
const chrome=spawn(process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
 ['--headless','--no-first-run','--autoplay-policy=no-user-gesture-required','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,...micFlags,'about:blank'],
 {stdio:['ignore','ignore','ignore'],windowsHide:true})
let pending=new Map(),seq=0,socket,sessionId
function send(method,params={}){
 return new Promise((resolve,reject)=>{
   const id=++seq
   pending.set(id,{resolve,reject})
   socket.send(JSON.stringify({id,method,params,sessionId}))
 })
}
const timer=setTimeout(()=>{console.error('Timeout',seq);chrome.kill();smokeAccount.remove();process.exit(1)},process.env.IQRA_TEST_SPEECH?150000:45000)
// Malay must survive navigation on each page.
async function checkLanguage(pages){
 await send('Runtime.evaluate',{expression:"localStorage.setItem('iqra.language','ms')"})
 for(const [path,expected] of pages){
   await send('Page.navigate',{url:'http://127.0.0.1:8123/'+path})
   let ready=false
   for(let i=0;i<50&&!ready;i++){
     await new Promise(r=>setTimeout(r,100))
     const state=await send('Runtime.evaluate',{expression:`location.pathname==='/${path}' && document.documentElement.lang==='ms' &&
       document.querySelector('[data-ui-language] select')?.value==='ms' &&
       document.querySelector('#authSubmit,nav button')?.textContent.trim()==='${expected}'`})
     ready=state.result?.value
   }
   if(!ready){
     const seen=await send('Runtime.evaluate',{returnByValue:true,expression:`JSON.stringify([location.pathname,document.documentElement.lang,
       document.querySelector('[data-ui-language] select')?.value,document.querySelector('#authSubmit,nav button')?.textContent.trim()])`})
     throw Error('Language persistence '+path+' '+seen.result?.value)
   }
 }
}
async function main(){
 const file=path.join(profile,'DevToolsActivePort')
 while(!fs.existsSync(file)&&chrome.exitCode===null)await new Promise(r=>setTimeout(r,100))
 const [port,endpoint]=fs.readFileSync(file,'utf8').trim().split(/\r?\n/)
 socket=new WebSocket('ws://127.0.0.1:'+port+endpoint)
 await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject})
 socket.onmessage=({data})=>{
   const {id,error,result}=JSON.parse(data),p=pending.get(id)
   if(!p)return
   pending.delete(id)
   if(error)p.reject(error)
   else p.resolve(result)
 }
 console.log('Chrome connected');const {targetId}=await send('Target.createTarget',{url:'about:blank'})
 sessionId=(await send('Target.attachToTarget',{targetId,flatten:true})).sessionId
 await send('Emulation.setDeviceMetricsOverride',{width:360,height:800,deviceScaleFactor:1,mobile:true})
 // The app needs an account: check the gate, then register a throwaway one.
 await send('Page.navigate',{url:'http://127.0.0.1:8123/'})
 let gated=false
 for(let i=0;i<50&&!gated;i++){
   await new Promise(r=>setTimeout(r,100))
   gated=(await send('Runtime.evaluate',{expression:"location.pathname==='/login'&&document.readyState==='complete'&&!!document.querySelector('#authSubmit')"})).result.value
 }
 if(!gated)throw Error('Guests must land on the login page')
 await checkLanguage([['login','Log masuk'],['register','Buka akaun']])
 const account=await send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
   for(const url of ['/quran-data','/speech/coverage','/sebutan/status']){
     const status=(await fetch(url)).status
     if(status!==401)throw Error(url+' open to guests: '+status)
   }
   await ${smokeAccount.register}
   localStorage.setItem('iqra.language','en')
 })()`})
 if(account.exceptionDetails)throw Error(account.exceptionDetails.exception.description)
 await send('Page.navigate',{url:'http://127.0.0.1:8123/'})
 console.log('Opened app');for(let i=0;i<50;i++){
   await new Promise(r=>setTimeout(r,200))
   if((await send('Runtime.evaluate',{expression:"!!document.querySelector('.learningHome')"})).result.value)break
 }
 if(process.env.IQRA_PREVIEWS){
   for(const width of [1280,360]){
     await send('Runtime.evaluate',{expression:process.env.IQRA_DARK?"setAppearance('dark')":"setAppearance('white')"})
     await send('Emulation.setDeviceMetricsOverride',{width,height:800,deviceScaleFactor:1,mobile:width===360})
     for(const screen of ['Learn','Hafazan','Check','Cards','Quiz']){
       const open=screen==='Cards'?"go('Hafazan');startCards()":screen==='Quiz'?"go('Hafazan');showGame()":`go('${screen}')`
       await send('Runtime.evaluate',{expression:open+';document.fonts.ready',awaitPromise:true})
       await new Promise(r=>setTimeout(r,600))
       const {data}=await send('Page.captureScreenshot',{format:'png'})
       fs.writeFileSync(path.join(os.tmpdir(),`iqra-${screen}-${width}.png`),Buffer.from(data,'base64'))
     }
   }
 }
 await checkLanguage([['','Utama']])
 const bilingual=await send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
   const assert=(value,message)=>{if(!value)throw Error(message)}
   const tick=()=>new Promise(resolve=>setTimeout(resolve,20))
   const select=document.querySelector('[data-ui-language] select')
   select.value='ms'
   select.dispatchEvent(new Event('change'))
   assert(document.documentElement.lang==='ms' && localStorage.getItem('iqra.language')==='ms','Language preference')
   assert($('nav').innerText.toLowerCase().includes('utama'),'Malay menu')
   for(const p of ['Home','Learn','Hafazan','Check','Search','Bookmarks','Progress','Profile']){
     go(p)
     await tick()
     assert(document.documentElement.scrollWidth<=360,'Malay width '+p)
     if(p==='Check')assert($('mic').textContent==='Mula membaca','Recitation language')
   }
   const pref=get('translation','ms')
   read(1)
   await tick()
   assert($('translation').value===pref && $('passage').querySelector('[lang=en]').textContent===E.text[0][0],'Verse preserved')
   go('Profile')
   await tick()
   const profile=document.querySelector('.settings [data-ui-language] select')
   assert(profile.value==='ms','Profile selector')
   profile.value='en'
   profile.dispatchEvent(new Event('change'))
   assert(select.value==='en' && $('title').textContent==='Profile' && get('translation','ms')===pref,'English restored')
   go('Home')
 })()`})
 if(bilingual.exceptionDetails)throw Error(bilingual.exceptionDetails.exception.description)
 // One unversioned file can stay stale in the browser cache and break the newer ones.
 const stale=await send('Runtime.evaluate',{returnByValue:true,expression:"[...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(e=>e.src||e.href).filter(u=>!/[?]v=[0-9]+$/.test(u)).join(' ')"})
 if(stale.result.value!=='')throw Error('Unversioned files: '+stale.result.value)
 console.log('Checking screens');const result=await send('Runtime.evaluate',{returnByValue:true,expression:`(()=>{
 const check=(ok,m)=>{if(!ok)throw Error(m)}
 check(document.querySelectorAll('nav button').length===6,'nav '+document.body.innerText.slice(0,150))
 check(Q.chapters.filter(Boolean).length===23 && Q.text.flat().length===164,'practice feed')
 check(!Q.text[1] && !Q.text[91] && Q.text[92].length===11,'surah numbers')
 save('marks',['2:255','93:1'])
 go('Bookmarks')
 check($('savedCount').textContent==='1 saved ayah','old bookmarks')
 go('Search')
 check(document.querySelectorAll('#surahs .surah').length===23,'search catalogue')
 read(98)
 check(document.querySelectorAll('.folio').length===2,'practice pages')
 document.querySelector('nav .progressPrefix').closest('button').click()
 check(page==='Progress'&&$('title').textContent==='Learning Progress','progress navigation')
 check($('nav').scrollWidth<=$('nav').clientWidth,'mobile menu width')
 const widths={}
 for(const p of ['Home','Learn','Hafazan','Check','Search','Bookmarks','Progress','Profile']){
   go(p)
   widths[p]=document.documentElement.scrollWidth
 }
 go('Learn');showFoundation(1,17,2);showFoundation(2,17);showFoundation(3,17)
 // A letter tap speaks: the name in Hijaiyah, the letter with its vowel in Practice.
 const spoken=[],voices=[{lang:'en-US',localService:true},{lang:'ar-SA',localService:true}]
 Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>voices,cancel(){},speak:u=>spoken.push(u.text)}})
 const Utterance=window.SpeechSynthesisUtterance
 window.SpeechSynthesisUtterance=function(text){this.text=text}
 const tap=()=>document.querySelector('.letters [aria-label=Ba]').click()
 showFoundation(0,0);tap()
 showFoundation(3,2,1);tap()
 check(spoken.join()==='بَاء,بِ','Letter audio '+spoken)
 check($('capture')&&document.querySelector('.letterPanel .recOrb'),'Letter practice panel')
 widths.Letter=document.documentElement.scrollWidth
 voices.length=1 // no Arabic voice: the reciter's word plays instead
 const play=HTMLMediaElement.prototype.play
 let played=''
 HTMLMediaElement.prototype.play=function(){played=this.id;return Promise.resolve()}
 tap()
 HTMLMediaElement.prototype.play=play
 window.SpeechSynthesisUtterance=Utterance
 delete window.speechSynthesis
 check(played==='sample'&&spoken.length===2,'Reciter fallback '+played)
 showWords(3)
 widths.Words=document.documentElement.scrollWidth
 check(document.querySelector('.wordPractice mark'),'word practice highlights the letter')
 go('Hafazan')
 $('cardsTab').click()
 widths.Cards=document.documentElement.scrollWidth
 const first=document.querySelector('.verseFace .arabic').textContent
 document.querySelector('.revealCard').click()
 document.querySelector('#cardBack button').click()
 $('quizTab').click()
 widths.Quiz=document.documentElement.scrollWidth
 check(first===puzzle.v,'quiz/flashcard mismatch')
 document.querySelector('.dailyFooter button').click()
 check(document.querySelector('.verseFace .arabic').textContent===first,'study card')
 document.querySelector('.dailyFooter button').click()
 check(puzzle.idx===0,'study changed quiz')
 $('cardsTab').click()
 check(deck.seen===1,'card resume')
 const tones=[]
 const original=AudioContext.prototype.createOscillator
 AudioContext.prototype.createOscillator=function(){
   const tone=original.call(this)
   tones.push(tone)
   return tone
 }
 showGame()
 answerGame(puzzle.options.indexOf(puzzle.answer))
 check(document.querySelector('.quizWin')&&tones.length===4,'success feedback')
 check(document.querySelector('.quizBadge').getAnimations().length===Number(!matchMedia('(prefers-reduced-motion: reduce)').matches),'animation preference')
 showGame()
 answerGame(puzzle.options.findIndex(w=>w!==puzzle.answer))
 check(document.querySelector('.quizReview .answerKey strong').textContent===puzzle.answer&&tones.length===7,'review feedback')
 toggleTones($('tones'))
 learnTone(true,true)
 check(tones.length===7,'mute')
 AudioContext.prototype.createOscillator=original
 go('Hafazan');markMemorized();moveAyah(1)
 check(!$('mic'),'Hafazan mic')
 go('Check')
 $('surah').value=1
 choose()
 document.querySelector('.audioUpload').open=true
 check(!document.querySelector('.audioUpload .scan'),'Manual ayah selection')
 check(!document.querySelector('.audioUpload .sample') && !document.querySelector('.persist').checked,'Audio consent')
 const count=get('scores',[]).length
 $('heard').value=$('reference').textContent
 evaluateText(false)
 const feedback=$('results').innerText.toLowerCase()
 check(!feedback.includes('not assessed') && feedback.includes('word match compares'),'Word score explanation '+feedback)
 check(!document.querySelector('.soundReport')&&count===get('scores',[]).length,'Private result')
 $('results').querySelector('.retry').click()
 for(const type of ['full','continue','random','ayah']){
   $('testType').value=type;changeTest()
   $('heard').value=$('reference').textContent;evaluateText()
   check($('results').innerText.includes('100%'),type)
   $('results').querySelector('.retry').click()
 }
 go('Search');search('112:1')
 check($('results').innerText.includes('112:1'),'Search')
 return widths
 })()`})
 if(result.exceptionDetails)throw Error(result.exceptionDetails.exception.description)
 console.log(result.result.value)
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
 const reduced=await send('Runtime.evaluate',{expression:`(()=>{
   go('Hafazan')
   $('games').hidden=false
   $('games').innerHTML=quizFeedback(true,puzzle.answer,puzzle)
   return document.querySelector('.quizBadge').getAnimations({subtree:true}).length===0
 })()`})
 if(!reduced.result.value)throw Error('Reduced motion')
 if(process.env.IQRA_TEST_SPEECH){
   if(process.env.IQRA_TEST_MIC){
     const mic=await send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
       go('Check')
       $('testType').value='ayah'
       $('surah').value=112
       choose()
       // Al-Fatihah goes to the speech service; other surahs keep browser recognition.
       if(!$('micPrivacy').textContent.includes('browser'))throw Error('Missing browser privacy notice')
       const original=window.SpeechRecognition
       try{
         window.SpeechRecognition=class {
           start(){
             if(this.lang!=='ar-SA')throw Error('Expected Arabic recognition')
             this.onstart()
             this.onresult({results:[[{transcript:$('reference').textContent}]]})
             this.onend()
           }
         }
         speak()
         if(!$('results').innerText.includes('100%'))throw Error($('micStatus').textContent)
         return 'Al-Ikhlas browser transcript matched'
       }finally{window.SpeechRecognition=original}
     })()`})
     if(mic.exceptionDetails)throw Error(mic.exceptionDetails.exception.description)
     console.log(mic.result.value)
   }
   if(micFile&&process.env.IQRA_TEST_MIC_SCAN){
     // Scan mode: the same recording, identified from all 164 practice ayat without choosing one first.
     const seconds=+(process.env.IQRA_TEST_MIC_SECONDS||8)
     const scan=await send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
       const wait=ms=>new Promise(r=>setTimeout(r,ms))
       go('Check')
       $('testType').value='scan'
       changeTest()
       await loadServiceCoverage()
       if(!serviceMode())throw Error('Scan needs the speech service: '+$('micStatus').textContent)
       speak()
       for(let i=0;i<50&&!serviceRecording();i++)await wait(100)
       if(!serviceRecording())throw Error('Recording did not start: '+$('micStatus').textContent)
       await wait(${seconds}*1000)
       speak()
       const done=()=>$('micStatus').textContent.includes('Identified ayah')||$('results').querySelector('.scanChoices')
       for(let i=0;i<900&&!done();i++)await wait(100)
       if($('results').querySelector('.scanChoices'))
         return 'Scan ambiguous ('+lastScan.result.reason+'): '+lastScan.result.candidates.map(c=>c.ayah_id).join(', ')
       if(!done())throw Error('No scan result: '+$('micStatus').textContent)
       return 'Scan identified '+$('surah').value+':'+$('verse').value+' · '+lastScan.result.status+' · '+lastScan.result.model_version
     })()`})
     if(scan.exceptionDetails)throw Error(scan.exceptionDetails.exception.description)
     console.log(scan.result.value)
   }else if(micFile){
     const ayah=+(process.env.IQRA_TEST_MIC_AYAH||1),seconds=+(process.env.IQRA_TEST_MIC_SECONDS||8)
     const live=await send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
       const wait=ms=>new Promise(r=>setTimeout(r,ms))
       go('Check')
       $('testType').value='ayah'
       $('surah').value=1
       choose()
       $('verse').value=${ayah}
       choose(false)
       await loadServiceCoverage()
       if(!serviceMode())throw Error('Speech service coverage not loaded')
       if(!$('micPrivacy').textContent.includes('IQRA server'))throw Error('Missing service privacy notice')
       speak()
       for(let i=0;i<50&&!serviceRecording();i++)await wait(100)
       if(!serviceRecording())throw Error('Recording did not start: '+$('micStatus').textContent)
       await wait(${seconds}*1000)
       speak()
       for(let i=0;i<900&&!$('results').innerHTML;i++)await wait(100)
       if(!$('results').innerHTML.includes('Recording analysis'))throw Error('No result: '+$('micStatus').textContent)
       const saved=get('scores',[]).at(-1)
       if(saved.source!=='service'||!saved.model_version)throw Error('Attempt saved without model version')
       return 'Recorded ayah '+${ayah}+': '+$('results').querySelector('.recRing strong').textContent+' word match · '+saved.model_version
     })()`})
     if(live.exceptionDetails)throw Error(live.exceptionDetails.exception.description)
     console.log(live.result.value)
     if(process.env.IQRA_PREVIEWS){
       const {data}=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,
         clip:{x:0,y:0,width:360,height:(await send('Runtime.evaluate',{expression:'document.documentElement.scrollHeight'})).result.value,scale:1}})
       fs.writeFileSync(path.join(os.tmpdir(),'iqra-Check-service-result.png'),Buffer.from(data,'base64'))
     }
   }
   const probe=await send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
     const samples=Int16Array.from({length:16000},(_,i)=>Math.sin(i/10)*5000)
     const pcm=btoa(String.fromCharCode(...new Uint8Array(samples.buffer)))
     const answer=await api('/speech',{pcm,target:17})
     const transcript=await api('/speech',{pcm,target:null})
     const comparison=await api('/speech',{pcm,fatihah:1,reference:pcm,compare_only:true})
     if(comparison.acoustic.references.at(-1).dtw!==0)throw Error('Acoustic comparison failed')
     if(typeof transcript.text!=='string'||!answer.assessment)throw Error('Invalid speech response')
     return answer.assessment
   })()`})
   if(probe.exceptionDetails)throw Error(probe.exceptionDetails.exception.description)
   console.log('Speech API connected. Synthetic probe result',probe.result.value)
 }
}
// Sign out from the app and confirm it is closed again.
async function checkSignOut(){
 // /quran-data is no use here: the service worker answers it from its cache.
 await send('Runtime.evaluate',{awaitPromise:true,expression:"(async()=>{for(let i=0;i<50&&syncing;i++)await new Promise(r=>setTimeout(r,100));await syncNow();await signOut()})()"}).catch(()=>{})
 for(let i=0;i<50;i++){
   await new Promise(r=>setTimeout(r,100))
   const seen=await send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:"location.pathname==='/login'&&fetch('/sebutan/status').then(r=>r.status)"}).catch(()=>null)
   if(seen?.result?.value===401)return console.log('Signed out to the login page')
 }
 throw Error('Sign out did not return to the login page')
}
main().then(checkSignOut).catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{clearTimeout(timer);chrome.kill();smokeAccount.remove()})
