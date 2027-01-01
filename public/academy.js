const alphabet='ابتثجحخدذرزسشصضطظعغفقكلمنهويء'
const letterNames='Alif Ba Ta Tha Jim Ḥa Kha Dal Dhal Ra Zay Sin Shin Sad Dad Ṭa Ẓa ʿAin Ghayn Fa Qaf Kaf Lam Mim Nun Ha Waw Ya Hamzah'.split(' ')
// Spoken names, fully vowelled for the Arabic voice.
const spokenNames='أَلِف بَاء تَاء ثَاء جِيم حَاء خَاء دَال ذَال رَاء زَاي سِين شِين صَاد ضَاد طَاء ظَاء عَيْن غَيْن فَاء قَاف كَاف لَام مِيم نُون هَاء وَاو يَاء هَمْزَة'.split(' ')
const vowels=['Fathah','Kasrah','Dammah'],marks=['َ','ِ','ُ']
const regions=[
 ['Al-Jawf','Mouth and throat cavity','اوي','Sustain the long vowel without closing the airflow.'],
 ['Al-Halq','Throat','ءهعحغخ','Hamzah and Ha begin deep in the throat. ʿAin and Ḥa use the middle, Ghayn and Kha the upper throat.'],
 ['Al-Lisan','Tongue','تثجدذرزسشصضطظقكلني','Notice which part of the tongue approaches the palate, teeth or gums.'],
 ['Ash-Shafatayn','Lips','فبمو','Bring both lips together for Ba and Mim. Touch the lower lip to the upper teeth for Fa. Round the lips for Waw.'],
 ['Al-Khayshum','Nasal passage','نم','Listen for the nasal resonance of ghunnah in a doubled Nun or Mim.']
]
// Spec pairs plus the substitutions Malay-speaking learners commonly make (teacher confirmation pending).
const contrasts=['ءع','حه','خحك','سصث','تط','دض','قك','ذزظ','غر']
const harakat=['fathah','kasrah','dammah']
const hints=[
 'Lengthen the preceding fathah. Alif carries a long ā sound.',
 'Close both lips, then release.','Touch the upper front gum line with the tongue tip.',
 'Bring the tongue tip to the edges of the upper incisors.','Raise the middle of the tongue toward the hard palate.',
 'Let air flow through the middle of the throat.','Narrow the upper throat near the mouth.',
 'Place the tongue tip at the base of the upper front teeth.','Let the tongue tip meet the upper incisor edges.',
 'Lift the tongue tip toward the upper gums without an extended roll.','Keep the tongue tip near the lower incisors and voice the sound.',
 'Direct air through a narrow gap above the tongue tip.','Raise the middle of the tongue toward the palate and release air.',
 'Keep the tip low and raise the back of the tongue for a fuller sound.','Press the side of the tongue against the upper molars.',
 'Touch the upper gum line and raise the back of the tongue.','Touch the upper incisor edges and raise the back of the tongue.',
 'Use the middle of the throat with voice. Avoid replacing it with a glottal stop.',
 'Use the upper throat with voice.','Touch the lower lip to the upper front teeth.',
 'Raise the very back of the tongue to the soft palate.','Make contact slightly farther forward than Qaf.',
 'Touch the upper gums with the front edges of the tongue.','Close both lips and allow nasal resonance.',
 'Place the tongue tip at the upper gums and allow nasal resonance.','Release air gently from deep in the throat.',
 'Round the lips without closing them.','Raise the middle of the tongue toward the hard palate.',
 'Briefly close and release the glottis deep in the throat.'
]
// ---- Home: the one thing to do next. Flagged words, confused letters, reviews due, then the letter and ayah path.
// A word flagged in the latest check of an ayah, newest first. A clean check clears it,
// and after two checks in one day it waits until tomorrow: the check itself may be wrong.
function flaggedWord(){
 const seen=new Set(),checks=get('scores',[]).filter(s=>s.mode==='Check'&&s.ayah&&practiceKey(s.surah+':'+s.ayah)).slice(-20).reverse()
 for(const s of checks){
   const key=s.surah+':'+s.ayah
   if(seen.has(key))continue
   seen.add(key)
   if(checks.filter(c=>c.surah+':'+c.ayah===key&&c.date===day()).length>1)continue
   const words=ayahWords(s.surah,s.ayah)
   for(const error of Object.values(s.errors||{})){
     const k=error?.expected?words.findIndex(w=>norm(w)===norm(error.expected)):-1
     if(k>=0&&wordLetter(words[k])>=0)return {n:s.surah,i:s.ayah,k,word:words[k]}
   }
 }
}
// Spoken words only, so positions match the word audio.
function ayahWords(n,i){return learnVerse(n,i).split(' ').filter(w=>norm(w))}
// The letter to study in a word: one that is often confused, else its first letter.
function wordLetter(word){
 return lettersToPractise([word])[0]??[...word].map(ch=>alphabet.indexOf(ch)).find(i=>i>=0)??-1
}
function confusedLetter(){
 const checks=get('letterChecks',[]),latest=new Map(checks.map(c=>[c.letter,c]))
 return [...latest.values()].reverse().find(c=>c.status==='possible_confusion'&&checks.filter(x=>x.letter===c.letter&&x.date===day()).length<3)
}
function nextLetter(){
 const {done={},index=0}=get('foundation',{})
 const studied=new Set(Object.keys(done).map(key=>+key.split('-')[1]))
 return [...alphabet].map((_,k)=>(index+k)%alphabet.length).find(k=>!studied.has(k))
}
// The first ayah without a clean check yet.
function nextAyah(){
 const clean=new Set(get('scores',[]).filter(s=>s.mode==='Check'&&s.ayah&&!Object.keys(s.errors||{}).length).map(s=>s.surah+':'+s.ayah))
 for(const {id:n} of practiceSurahs())for(let i=1;i<=Q.text[n-1].length;i++)if(!clean.has(n+':'+i))return [n,i]
}
function nextStep(){
 const due=reviewList().filter(([,r])=>r.due<=day()).length
 const review=due&&{kind:'review',title:'Review what you memorised',note:`<span>${due} ayat due today</span>`,button:'Start review',run:'nextRecall()'}
 if(review&&goal().focus===1)return review
 const flagged=flaggedWord()
 if(flagged){
   const {n,i,k,word}=flagged
   return {kind:'word',title:'Practise this word',arabic:word,note:`<span>From your last check of</span> <span translate="no">${esc(Q.chapters[n-1].tr)} ${n}:${i}</span>`,button:'Practise word',run:`practiseWord(${n},${i},${k})`}
 }
 const letterStep=(i,title,note,button,run)=>({kind:'letter',title,arabic:alphabet[i],note:`<span translate="no">${letterNames[i]}</span> · <span>${note}</span>`,button,run})
 const confused=confusedLetter()
 if(confused)return letterStep(confused.letter,'Practise this letter','It may have sounded like another letter','Practise letter',`practiseLetter(${confused.letter},${confused.vowel||0})`)
 if(review)return review
 const {done={}}=get('foundation',{}),letter=nextLetter(),ayah=nextAyah()
 const today=Object.values(done).filter(date=>date===day()).length
 const checked=get('scores',[]).some(s=>s.mode==='Check'&&s.date===day())
 // Three lessons in a day, then use them in an ayah.
 if(letter!==undefined&&!(ayah&&today>=3&&!checked))
   return letterStep(letter,Object.keys(done).length?'Continue with this letter':'Start with this letter','Listen, then say it','Open lesson',`studyLetter(${letter})`)
 if(ayah){
   const [n,i]=ayah
   return {kind:'ayah',title:'Check your recitation',note:`<span translate="no">${esc(Q.chapters[n-1].tr)} ${n}:${i}</span>`,button:'Start check',run:`checkAyahWithLetter(${n},${i})`}
 }
 return {kind:'review',title:'Keep your memorisation fresh',note:'<span>Practise the next ayah in Hafazan</span>',button:'Open Hafazan',run:'nextRecall()'}
}
function nextStepCard(){
 const step=nextStep()
 return `<section class="nextStep" data-step="${step.kind}" aria-labelledby="nextStepTitle"><div><small>Your next step</small>
 <h3 id="nextStepTitle">${step.title}</h3><p>${step.note}</p></div>
 ${step.arabic?`<b lang="ar" dir="rtl">${esc(step.arabic)}</b>`:''}
 <button onclick="${step.run}">${step.button} ${icon('Arrow')}</button></section>`
}
function studyLetter(index){
 go('Learn')
 openFoundations()
 showFoundation(0,index,0)
}
// Opens Words with the flagged word first, ready to hear, record and check again.
let pickedWord=null
function practiseWord(n,i,k){
 const word=ayahWords(n,i)[k]
 pickedWord={word,n,i,k,src:wordSource(n+':'+i,k)}
 go('Learn')
 showWords(wordLetter(word))
}
function learningHome(){
 const state=get('foundation',{}),plan=get('revisionPlan',{}),last=practiceScores().at(-1)
 const complete=practiceSurahs().filter(s=>Q.text[s.id-1].every((_,k)=>isMemorized(plan[s.id+':'+(k+1)]))).length
 const due=reviewList().filter(([,r])=>r.due<=day()).length
 return `<article class="hub learningHome"><small>Learn · Listen · Practice · Evaluate · Improve</small>
 <h3>More ways to practise</h3><div class="studyLinks">
 <button onclick="go('Learn')">${icon('Learn')}Learn <small>${Object.keys(state.done||{}).length} lessons completed</small></button>
 <button onclick="go('Hafazan')">${icon('Hafazan')}Hafazan <small>${complete} / 23 surahs memorized</small></button>
 <button onclick="go('Check')">${icon('Check')}Check <small>${last?esc(last.name)+' · '+Number(last.score)+'% word match':'Start an ayah test'}</small></button></div>
 <div class="row"><button onclick="nextRecall()">Murajaah · ${due?due+' due':'Practise next ayah'}</button><button onclick="go('Progress')">Learning progress →</button></div></article>`
}
function foundations(){
 return `<article class="academy"><div class="studyBanner"><small>Quran foundations</small><h2>Learn the sounds</h2><span id="lessonCount"></span></div>
 <div id="subjects" class="tabs"></div><div id="lessonBody"></div>
 <details><summary>About these examples</summary>Letters are spoken by your device's Arabic voice, a computer voice: use it as a guide and follow a teacher or reciter for exact makhraj. Listen for the highlighted sound in a Quranic word. Examples use Quran.com word audio. Articulation guidance is introductory and needs teacher review.
 <a href="https://madrasahonline.org/wp-content/uploads/2021/06/Tajweed-Final-Nov-2020.pdf#page=75" target="_blank" rel="noopener">Articulation reference</a></details></article>`
}
function regionMap(area){
 const [x,y]=[[84,62],[120,99],[81,74],[36,63],[72,39]][area]
 return `<svg class="mouth" viewBox="0 0 164 130" role="img" aria-label="Schematic of ${regions[area][1]}">
 <path d="M140 121V96Q172 29 119 10Q61 -7 47 26L25 48Q22 52 40 53L34 61L38 66Q30 81 48 91L87 94L89 121"/>
 <path d="M41 54Q61 55 92 44Q101 26 52 34M38 62Q102 38 114 68L116 115M42 70Q102 52 105 88L106 115"/>
 <circle cx="${x}" cy="${y}" r="11" fill="currentColor" opacity=".2"/><circle cx="${x}" cy="${y}" r="5" fill="currentColor"/></svg>`
}
window.speechSynthesis?.getVoices() // some browsers load their voices only after the first call
// Say a letter's name, or the letter with a vowel, in the device's Arabic voice.
// Devices without one play the reciter's example word instead.
function speakLetter(index,vowel=null){
 if(capture)return // never play over a recording
 const example=()=>{
   const audio=document.getElementById('sample')||document.getElementById('wordSample')
   if(audio?.getAttribute('src'))startAudio(audio)
 }
 document.querySelectorAll('audio').forEach(audio=>audio.pause())
 const synth=window.speechSynthesis
 const voices=(synth?.getVoices()||[]).filter(v=>/^ar\b/i.test(v.lang.replace('_','-')))
 const voice=voices.find(v=>v.localService&&/SA$/i.test(v.lang))||voices.find(v=>v.localService)||voices[0]
 if(!voice)return example()
 synth.cancel()
 const speech=new SpeechSynthesisUtterance(vowel===null?spokenNames[index]:drillPrompt(index,vowel))
 speech.voice=voice
 speech.lang=voice.lang
 speech.rate=.8
 speech.onerror=event=>{if(!['interrupted','canceled'].includes(event.error))example()}
 synth.speak(speech)
}
// The letter open in the lessons: its name in Hijaiyah and Makhraj, its sound in Harakat and Practice.
function speakCurrent(){
 const {section=0,index=0,vowel=0}=get('foundation',{})
 speakLetter(index,section===1||section===3?vowel:null)
}
const samples=new Map()
function exampleFor(letter,vowel){
 const key=letter+vowel
 if(samples.has(key))return samples.get(key)
 let fallback
 for(const {id:n} of practiceSurahs())for(let i=1;i<=Q.text[n-1].length;i++){
   const words=learnVerse(n,i).split(' ')
   const idx=words.findIndex(w=>letter==='ا'?w.includes('َا'):letter==='ء'?/^[أإء]/.test(w)&&(!vowel||w[1]===vowel):w.startsWith(key))
   const sample=k=>({word:words[k],ref:n+':'+i,src:wordSource(n+':'+i,k)})
   if(idx<0){
     if(!fallback&&letter!=='ا'&&letter!=='ء'){
       const inside=words.findIndex(w=>w.includes(key))
       if(inside>=0)fallback=sample(inside)
     }
     continue
   }
   const result=sample(idx)
   samples.set(key,result)
   return result
 }
 samples.set(key,fallback)
 return fallback
}
function showFoundation(section,index,vowel,area){
 stopRecording()
 letterJob=null
 $('sample')?.pause?.()
 const state=get('foundation',{})
 section??=state.section??0
 index??=state.index??0
 vowel??=state.vowel??0
 if(section===1&&index===0)index=1
 if(section===3)letterCheckAvailable()
 const letter=alphabet[index],sound=section===3?drillPrompt(index,vowel):letter+(section===1?marks[vowel]:'')
 area??=index===0?0:regions[1][2].includes(letter)?1:regions[3][2].includes(letter)?3:2
 const zone=regions[area],example=exampleFor(letter,section===1||section===3?marks[vowel]:'')
 const lessonKey=i=>[section,i,section===1?vowel:0,section===2?area:0].join('-')
 const key=lessonKey(index)
 save('foundation',{...state,section,index,vowel})
 $('lessonCount').textContent=Object.keys(state.done||{}).length+' lessons completed'
 $('subjects').innerHTML=['Hijaiyah','Harakat','Makhraj','Practice'].map((name,k)=>`<button aria-pressed="${section===k}" onclick="showFoundation(${k},${index})">${icon(['Read','Translate','Listen','Check'][k])}${name}</button>`).join('')
 const button=(l)=>`<button data-done="${!!state.done?.[lessonKey(alphabet.indexOf(l))]}" lang="ar" aria-label="${letterNames[alphabet.indexOf(l)]}" aria-pressed="${l===letter}" onclick="showFoundation(${section},${alphabet.indexOf(l)},${vowel}${section===2?','+area:''});focusSound();speakCurrent()">${l}</button>`
 $('lessonBody').innerHTML=`
 ${section===2?`<div class="regionChoice">${regions.map(([name],k)=>`<button aria-pressed="${area===k}" onclick="showFoundation(2,${alphabet.indexOf(regions[k][2][0])},0,${k})">${name}</button>`).join('')}</div>
 <div class="regionMap">${regionMap(area)}<div><strong>${zone[1]}</strong><p>${zone[3]}</p></div></div>`:''}

 ${section===1||section===3?`<div class="tabs">${vowels.map((v,k)=>`<button aria-pressed="${vowel===k}" onclick="showFoundation(${section},${index},${k})">${v}</button>`).join('')}</div>`:''}
 <section class="soundCard"><div class="glyph" lang="ar">${sound}</div><div><strong>${letterNames[index]}${section===1||section===3?' · '+vowels[vowel]+' /'+['a','i','u'][vowel]+'/':''}</strong>
 <p>${area===4||area===0&&index!==0?zone[3]:hints[index]}</p>
 <button onclick="speakCurrent()">${icon('Listen')} Hear the letter</button>
 ${example?`<button onclick="window.speechSynthesis?.cancel();startAudio($('sample'))">${icon('Listen')} <bdi lang="ar">${esc(example.word)}</bdi>${example.ref?' · '+example.ref:''}</button>
 <audio id="sample" src="${example.src}" preload="none"></audio>`:'No matching example in the practice surahs.'}</div></section>
 ${section===3?`<section class="recPanel letterPanel"><b>Letter practice</b>
 <div class="waveStage"><div class="recOrb">${icon('Check')}</div></div>
 <h2>Ready to say it?</h2><div class="letterPrompt" lang="ar">${sound}</div>
 <p>Listen first, then say this sound once.</p>
 ${window.isSecureContext===false?`<p>This HTTP address blocks microphone access. Open IQRA on HTTPS or localhost.</p>
 ${location.hostname==='iqra_laravel.test'?'<a class="authLink" href="http://127.0.0.1:8000/">Open microphone practice</a>':''}`
 :`<button id="capture" onclick="recordSound(${index},${vowel})">Start</button>`}
 <p role="status" id="soundStatus"></p>
 <audio id="playback" controls hidden></audio>
 <details><summary>Privacy</summary><p>When IQRA checks a letter, your recording is sent to the IQRA server, processed in memory and not stored. Other letter recordings stay on this device.</p></details></section>
 <div id="letterResult" aria-live="polite"></div>
 <h3 class="letterHeading">Compare similar letters</h3>
 <div class="pairs">${contrasts.map(pair=>`<div>${[...pair].map(button).join('')}</div>`).join('')}</div>`:''}
 <div class="row"><button onclick="completeFoundation('${key}',this)" ${state.done?.[key]?'disabled':''}>${state.done?.[key]?'✓ Completed':'Mark complete'}</button>
 <button onclick="showFoundation(${section},${section===2?alphabet.indexOf(zone[2][(zone[2].indexOf(letter)+1)%zone[2].length]):(index+1)%alphabet.length},${vowel},${section===2?area:'undefined'});speakCurrent()">Next letter →</button></div>
 <h3 class="letterHeading">Choose a letter</h3>
 <div class="letters" dir="rtl">${[...(section===2?zone[2]:section===1?alphabet.slice(1):alphabet)].map(button).join('')}</div>`
}
function focusSound(){
 const card=document.querySelector('.soundCard')
 if(card.getBoundingClientRect().top<0)card.scrollIntoView({block:'start'})
}
function completeFoundation(key,button){
 document.querySelector('.letters [aria-pressed=true]').dataset.done='true'
 const state=get('foundation',{})
 save('foundation',{...state,done:{...state.done,[key]:day()}})
 activity()
 $('lessonCount').textContent=Object.keys(get('foundation',{}).done).length+' lessons completed'
 button.disabled=true
 button.textContent='✓ Completed'
}
let capture=null,clip=null,captureBlob=null
function stopRecording(){
 window.speechSynthesis?.cancel()
 if(capture){
   capture.onstop=null
   capture.stream.getTracks().forEach(t=>t.stop())
   capture=null
 }
 if(clip)URL.revokeObjectURL(clip)
 clip=null
 captureBlob=null
}
// Same flow as an ayah check: Start, Stop, then the result. Letters IQRA cannot check are played back to compare.
async function recordSound(index,vowel){
 if(capture){if(capture.state==='recording')capture.stop();return}
 const btn=$('capture'),status=$('soundStatus'),playback=$('playback')
 btn.disabled=true
 stopRecording()
 $('sample')?.pause()
 playback.pause()
 playback.hidden=true
 $('letterResult').replaceChildren()
 letterJob=null
 const coverage=serviceAvailable?null:loadServiceCoverage() // the engine may have started since the page opened
 status.textContent='Starting microphone…'
 let stream
 try{
   stream=await navigator.mediaDevices.getUserMedia({audio:true})
   if(!btn.isConnected){stream.getTracks().forEach(t=>t.stop());return}
   const recorder=capture=new MediaRecorder(stream),chunks=[]
   recorder.ondataavailable=e=>chunks.push(e.data)
   recorder.onstop=async()=>{
     stream.getTracks().forEach(t=>t.stop())
     capture=null
     captureBlob=new Blob(chunks,{type:recorder.mimeType})
     clip=URL.createObjectURL(captureBlob)
     playback.src=clip
     playback.hidden=false
     btn.classList.remove('listening')
     btn.textContent='Record again'
     if(!checkedLetters.includes(alphabet[index])){status.textContent='IQRA cannot check this letter yet. Compare your recording with the example.';return}
     btn.disabled=true
     await coverage
     btn.disabled=false
     if(!btn.isConnected||capture||!captureBlob)return
     if(!letterCheckAvailable())status.textContent='The letter check is unavailable right now. Compare your recording with the example.'
     else checkLetter(btn,index,vowel)
   }
   recorder.start()
   btn.textContent='Stop'
   btn.classList.add('listening')
   status.textContent='Recording… Say the letter now, then press Stop.'
   setTimeout(()=>{if(recorder.state==='recording')recorder.stop()},6000)
 }catch{
   stream?.getTracks().forEach(t=>t.stop())
   capture=null
   btn.classList.remove('listening')
   status.textContent='Recording unavailable. Check microphone permission and use HTTPS or localhost.'
 }finally{btn.disabled=false}
}
window.addEventListener('pagehide',stopRecording)

// ---- Experimental letter check (speech service /letter) and links between letters and ayat.
let letterJob=null
// Letters with a known competitor; the check reports others as unsupported.
const drillTargets='ءأإعحهخقكصسثذظضطغ'
// Checked letters: those with a competitor, without ض (the model prefers د even for experts).
const checkedLetters='اءعحهخقكصسثذظطغ'
function drillPrompt(index,vowel){
 return (index===0?(vowel===1?'إ':'أ'):alphabet[index])+marks[vowel]
}
function letterCheckAvailable(){
 if(!window.MediaRecorder||typeof serviceDetectors==='undefined')return false
 if(serviceDetectors===null&&typeof loadServiceCoverage==='function')loadServiceCoverage()
 return serviceAvailable&&!!serviceDetectors?.some(d=>d.id==='letter_check'&&d.status!=='unsupported')
}
async function checkLetter(button,index,vowel){
 if(!captureBlob)return
 const status=$('soundStatus'),panel=$('letterResult'),job={}
 letterJob=job
 button.disabled=true
 status.textContent='Checking letter…'
 panel.replaceChildren()
 try{
   const result=await servicePost('/speech/letter',{pcm:await encodeClip(captureBlob,6),letter:index,harakah:harakat[vowel]})
   if(letterJob!==job||!panel.isConnected)return
   save('letterChecks',[...get('letterChecks',[]),{date:day(),letter:index,vowel,status:result.status,competitor:result.competitor||null}].slice(-300))
   panel.innerHTML=letterResult(result,index,vowel)
   $('playback').hidden=true // the result has its own player
   panel.scrollIntoView?.({block:'nearest'})
   if($('letterFocus'))$('letterFocus').innerHTML=letterFocus()
   status.textContent='Experimental and uncalibrated. A teacher decides whether a letter is correct.'
 }catch(error){
   if(letterJob===job)status.textContent=error.message
 }finally{button.disabled=false}
}
function letterResult(result,index,vowel){
 const rival=result.competitor?alphabet.indexOf(result.competitor==='ء'?'ء':result.competitor):-1
 const heading={clear:'Clear',possible_confusion:'Possible confusion',unclear:'Unclear',unsupported:'Not checked'}[result.status]
 const text={
   clear:'IQRA heard this letter more strongly than the letter it is often confused with.',
   possible_confusion:'This may have sounded closer to another letter. Listen to the example and try again.',
   unclear:'IQRA could not tell. Record again, closer to the microphone, saying the letter once.',
   unsupported:'IQRA cannot check this letter yet. Compare your recording with the example.'
 }[result.status]
 const example=$('sample')?.getAttribute?.('src')
 const ayat=ayatWithLetter(alphabet[index])
 return `<section class="letterCheck" data-status="${result.status}"><h4>${heading}</h4><p>${text}</p>
 ${result.status==='possible_confusion'&&rival>=0?`<p><span>Possibly heard as</span> <b lang="ar">${alphabet[rival]}</b> (${letterNames[rival]})</p>
 <ul><li><b lang="ar">${alphabet[index]}</b> ${hints[index]}</li><li><b lang="ar">${alphabet[rival]}</b> ${hints[rival]}</li></ul>
 <button onclick="showFoundation(3,${rival},${vowel})">Practise the difference</button>`:''}
 ${result.status==='clear'?`<p><small>Keep practising. Clear here does not confirm correct makhraj.</small></p>`:''}
 <div class="compare">${example?`<div><small>Example</small><audio controls preload="none" src="${esc(example)}"></audio></div>`:''}
 ${clip?`<div><small>Your recording</small><audio controls src="${clip}"></audio></div>`:''}</div>
 ${ayat.length?`<h4>Practise this letter in an ayah</h4><div class="row">${ayat.map(([n,i])=>`<button onclick="checkAyahWithLetter(${n},${i})"><span translate="no">${esc(Q.chapters[n-1].tr)}</span> ${n}:${i}</button>`).join('')}</div>`:''}
 <p><small translate="no">${esc(result.model_version||'')}</small></p></section>`
}
// Practice ayat containing the letter, assessable ones first.
function ayatWithLetter(letter,limit=3){
 const forms=letter==='ا'||letter==='ء'?['ء','أ','إ','ؤ','ئ']:[letter]
 const found=[]
 for(const {id:n} of practiceSurahs())for(let i=1;i<=Q.text[n-1].length;i++){
   const verse=learnVerse(n,i)
   if(forms.some(f=>verse.includes(f)))found.push([n,i])
 }
 const assessable=([n,i])=>!!serviceAyat?.has(String(n).padStart(3,'0')+String(i).padStart(3,'0'))
 return [...found.filter(assessable),...found.filter(a=>!assessable(a))].slice(0,limit)
}
function checkAyahWithLetter(n,i){
 go('Check')
 if($('testType'))$('testType').value='ayah'
 $('surah').value=n
 choose()
 $('verse').value=i
 choose(false)
}
// Drill letters found in words flagged by an ayah check (spec pairs and learner pairs only).
function lettersToPractise(words){
 const seen=new Set()
 for(const word of words)for(const ch of word||'')if(drillTargets.includes(ch))seen.add('أإ'.includes(ch)?'ء':ch)
 return [...seen].map(ch=>alphabet.indexOf(ch)).filter(i=>i>=0)
}
function practiseLetter(index,vowel=0){
 go('Learn')
 openFoundations()
 showFoundation(3,index,vowel)
}

// ---- Learn path: letters to practise, the letter in Quran words, then a whole ayah in Check.
// Letters from experimental letter checks and from words flagged in recent ayah checks. Prompts, not a diagnosis.
function practiceLetters(){
 const found=new Map()
 const add=(i,key)=>{if(i<0)return;const row=found.get(i)||{confusions:0,competitor:null,words:0};row[key]++;found.set(i,row);return row}
 const latest=new Map()
 for(const c of get('letterChecks',[]))latest.set(c.letter,c)
 for(const c of latest.values())if(c.status==='possible_confusion')add(c.letter,'confusions').competitor=c.competitor
 for(const score of get('scores',[]).slice(-20)){
   const words=Object.values(score.errors||{}).map(e=>e?.expected).filter(Boolean)
   for(const i of lettersToPractise(words))add(i,'words')
 }
 return [...found].sort((a,b)=>b[1].confusions-a[1].confusions||b[1].words-a[1].words).slice(0,6)
}
function letterFocus(){
 const letters=practiceLetters()
 if(!letters.length)return `<article class="letterFocus"><h3>Letters to practise</h3>
 <p>Nothing yet. Start with the letter drills, or check an ayah: letters from words to review will appear here.</p></article>`
 return `<article class="letterFocus"><h3>Letters to practise</h3>
 <p>From your experimental letter checks and words to review in Check. A teacher decides what needs correcting.</p>
 <ul>${letters.map(([i,r])=>`<li><b lang="ar">${alphabet[i]}</b> <span>${letterNames[i]}</span>
 ${r.confusions?`<small>Possible confusion${r.competitor?` with <bdi lang="ar">${esc(r.competitor)}</bdi>`:''}</small>`:''}
 ${r.words?`<small>In ${r.words} words to review</small>`:''}
 <span class="row"><button onclick="openFoundations();showFoundation(3,${i},0)">Drill</button><button onclick="showWords(${i})">Words</button>
 <button onclick="checkFocusAyah(${i})">Check an ayah</button></span></li>`).join('')}</ul></article>`
}
// The letter the path is about: the top letter to practise, else the letter open in the lessons.
function focusLetter(){
 return practiceLetters()[0]?.[0]??get('foundation',{}).index??0
}
function checkFocusAyah(index=focusLetter()){
 const ayah=ayatWithLetter(alphabet[index],1)[0]
 if(ayah)checkAyahWithLetter(...ayah)
 else go('Check')
}
// Quran words from the practice ayat that contain the letter, with their word audio.
function wordsWithLetter(letter,limit=8){
 const forms=letter==='ا'||letter==='ء'?['ء','أ','إ','ؤ','ئ']:[letter]
 const seen=new Set(),found=[]
 if(pickedWord&&forms.some(f=>pickedWord.word.includes(f))){seen.add(norm(pickedWord.word));found.push(pickedWord)}
 for(const {id:n} of practiceSurahs())for(let i=1;i<=Q.text[n-1].length;i++){
   learnVerse(n,i).split(' ').forEach((word,k)=>{
     const key=norm(word)
     if(found.length>=limit||seen.has(key)||!forms.some(f=>word.includes(f)))return
     seen.add(key)
     found.push({word,n,i,k,src:wordSource(n+':'+i,k)})
   })
 }
 return found
}
function markLetter(word,letter){
 const forms=letter==='ا'||letter==='ء'?'ءأإؤئ':letter
 return [...esc(word)].map(ch=>forms.includes(ch)?`<mark>${ch}</mark>`:ch).join('')
}
function showWords(index=focusLetter(),pick=0){
 learnMode('words')
 const letter=alphabet[index],words=wordsWithLetter(letter),word=words[pick]
 $('games').innerHTML=`<article class="academy wordPractice"><div class="studyBanner"><small>Step 2 · Words</small>
 <h2><bdi lang="ar">${letter}</bdi> <span translate="no">${letterNames[index]}</span> <span>in Quran words</span></h2></div>
 <div class="wordBody">
 ${word?`<section class="wordStudio">
 <div class="wordFace">
 <strong>${esc(Q.chapters[word.n-1].tr)} ${word.n}:${word.i}</strong>
 <div class="glyph" lang="ar" dir="rtl">${markLetter(word.word,letter)}</div>
 <p>${hints[index]}</p></div>
 <div class="wordAudio">
 <p>Listen to the reciter, record yourself, then play both back and compare.</p>
 <div class="wordTrack"><small id="reciterLabel">Reciter</small><audio id="wordSample" aria-labelledby="reciterLabel" controls preload="none" src="${esc(word.src)}"></audio></div>
 <div class="wordTrack"><small id="recordingLabel">Your recording</small><audio id="wordPlayback" aria-labelledby="recordingLabel" controls hidden></audio>
 <button id="wordCapture" onclick="recordWord()">${icon('Check')} Record word</button>
 <p role="status" id="wordStatus">Recordings stay on this device. Words are not checked automatically.</p></div>
 </div></section>
 <div class="wordNext"><h3>Choose a word</h3><button onclick="checkAyahWithLetter(${word.n},${word.i})">Next: check this ayah →</button></div>
 <div class="wordChoices" dir="rtl">${words.map((w,k)=>`<button lang="ar" aria-pressed="${k===pick}" onclick="showWords(${index},${k})">${esc(w.word)}</button>`).join('')}</div>`
 :'<p>No word with this letter in the practice surahs.</p>'}
 <h3 class="letterHeading">Choose a letter</h3>
 <div class="letters" dir="rtl">${[...alphabet].map((l,k)=>`<button lang="ar" aria-label="${letterNames[k]}" aria-pressed="${k===index}" onclick="showWords(${k});speakLetter(${k})">${l}</button>`).join('')}</div></div></article>`
}
async function recordWord(){
 if(capture){if(capture.state==='recording')capture.stop();return}
 const btn=$('wordCapture'),status=$('wordStatus'),playback=$('wordPlayback')
 btn.disabled=true
 stopRecording()
 $('wordSample')?.pause?.()
 let stream
 try{
   stream=await navigator.mediaDevices.getUserMedia({audio:true})
   if(!btn.isConnected){stream.getTracks().forEach(t=>t.stop());return}
   const recorder=capture=new MediaRecorder(stream),chunks=[]
   recorder.ondataavailable=e=>chunks.push(e.data)
   recorder.onstop=()=>{
     stream.getTracks().forEach(t=>t.stop())
     capture=null
     captureBlob=new Blob(chunks,{type:recorder.mimeType})
     clip=URL.createObjectURL(captureBlob)
     playback.src=clip
     playback.hidden=false
     btn.textContent='Record again'
     status.textContent='Play both recordings and compare the highlighted letter.'
   }
   recorder.start()
   btn.textContent='Stop'
   status.textContent='Recording on this device · up to 6 seconds'
   setTimeout(()=>{if(recorder.state==='recording')recorder.stop()},6000)
 }catch{
   stream?.getTracks().forEach(t=>t.stop())
   capture=null
   status.textContent='Recording unavailable. Check microphone permission and use HTTPS or localhost.'
 }finally{btn.disabled=false}
}
