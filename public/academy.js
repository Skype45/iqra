const alphabet='ابتثجحخدذرزسشصضطظعغفقكلمنهويء'
const letterNames='Alif Ba Ta Tha Jim Ḥa Kha Dal Dhal Ra Zay Sin Shin Sad Dad Ṭa Ẓa ʿAin Ghayn Fa Qaf Kaf Lam Mim Nun Ha Waw Ya Hamzah'.split(' ')
const vowels=['Fathah','Kasrah','Dammah'],marks=['َ','ِ','ُ']
const regions=[
 ['Al-Jawf','Mouth and throat cavity','اوي','Sustain the long vowel without closing the airflow.'],
 ['Al-Halq','Throat','ءهعحغخ','Hamzah and Ha begin deep in the throat. ʿAin and Ḥa use the middle, Ghayn and Kha the upper throat.'],
 ['Al-Lisan','Tongue','تثجدذرزسشصضطظقكلني','Notice which part of the tongue approaches the palate, teeth or gums.'],
 ['Ash-Shafatayn','Lips','فبمو','Bring both lips together for Ba and Mim. Touch the lower lip to the upper teeth for Fa. Round the lips for Waw.'],
 ['Al-Khayshum','Nasal passage','نم','Listen for the nasal resonance of ghunnah in a doubled Nun or Mim.']
]
const contrasts=['ءع','حه','سص','تط','دض','قك','ذزظ']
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
function learningHome(){
 const state=get('foundation',{}),plan=get('revisionPlan',{}),last=practiceScores().at(-1)
 const complete=practiceSurahs().filter(s=>Q.text[s.id-1].every((_,k)=>isMemorized(plan[s.id+':'+(k+1)]))).length
 const due=reviewList().filter(([,r])=>r.due<=day()).length
 return `<article class="hub learningHome"><small>Learn · Listen · Practice · Evaluate · Improve</small>
 <h3>Continue learning</h3><div class="studyLinks">
 <button onclick="go('Learn')">${icon('Learn')}Learn <small>${Object.keys(state.done||{}).length} lessons completed</small></button>
 <button onclick="go('Hafazan')">${icon('Hafazan')}Hafazan <small>${complete} / 23 surahs memorized</small></button>
 <button onclick="go('Check')">${icon('Check')}Check <small>${last?esc(last.name)+' · '+Number(last.score)+'% word match':'Start an ayah test'}</small></button></div>
 <div class="row"><button onclick="nextRecall()">Murajaah · ${due?due+' due':'Practise next ayah'}</button><button onclick="go('Progress')">Learning progress →</button></div></article>`
}
function foundations(){
 return `<article class="academy"><div class="studyBanner"><small>Quran foundations</small><h2>Learn the sounds</h2><span id="lessonCount"></span></div>
 <div id="subjects" class="tabs"></div><div id="lessonBody"></div>
 <details><summary>About these examples</summary>Listen for the highlighted sound in a Quranic word. Examples use Quran.com word audio. Articulation guidance is introductory and needs teacher review.
 <a href="https://madrasahonline.org/wp-content/uploads/2021/06/Tajweed-Final-Nov-2020.pdf#page=75" target="_blank" rel="noopener">Articulation reference</a></details></article>`
}
function regionMap(area){
 const [x,y]=[[84,62],[120,99],[81,74],[36,63],[72,39]][area]
 return `<svg class="mouth" viewBox="0 0 164 130" role="img" aria-label="Schematic of ${regions[area][1]}">
 <path d="M140 121V96Q172 29 119 10Q61 -7 47 26L25 48Q22 52 40 53L34 61L38 66Q30 81 48 91L87 94L89 121"/>
 <path d="M41 54Q61 55 92 44Q101 26 52 34M38 62Q102 38 114 68L116 115M42 70Q102 52 105 88L106 115"/>
 <circle cx="${x}" cy="${y}" r="11" fill="currentColor" opacity=".2"/><circle cx="${x}" cy="${y}" r="5" fill="currentColor"/></svg>`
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
 $('sample')?.pause?.()
 const state=get('foundation',{})
 section??=state.section??0
 index??=state.index??0
 vowel??=state.vowel??0
 if(section===1&&index===0)index=1
 const letter=alphabet[index],sound=letter+(section===1?marks[vowel]:'')
 area??=index===0?0:regions[1][2].includes(letter)?1:regions[3][2].includes(letter)?3:2
 const zone=regions[area],example=exampleFor(letter,section===1?marks[vowel]:'')
 const lessonKey=i=>[section,i,section===1?vowel:0,section===2?area:0].join('-')
 const key=lessonKey(index)
 save('foundation',{...state,section,index,vowel})
 $('lessonCount').textContent=Object.keys(state.done||{}).length+' lessons completed'
 $('subjects').innerHTML=['Hijaiyah','Harakat','Makhraj','Practice'].map((name,k)=>`<button aria-pressed="${section===k}" onclick="showFoundation(${k},${index})">${icon(['Read','Translate','Listen','Check'][k])}${name}</button>`).join('')
 const button=(l)=>`<button data-done="${!!state.done?.[lessonKey(alphabet.indexOf(l))]}" lang="ar" aria-label="${letterNames[alphabet.indexOf(l)]}" aria-pressed="${l===letter}" onclick="showFoundation(${section},${alphabet.indexOf(l)},${vowel}${section===2?','+area:''});focusSound()">${l}</button>`
 $('lessonBody').innerHTML=`
 ${section===2?`<div class="regionChoice">${regions.map(([name],k)=>`<button aria-pressed="${area===k}" onclick="showFoundation(2,${alphabet.indexOf(regions[k][2][0])},0,${k})">${name}</button>`).join('')}</div>
 <div class="regionMap">${regionMap(area)}<div><strong>${zone[1]}</strong><p>${zone[3]}</p></div></div>`:''}

 ${section===1?`<div class="tabs">${vowels.map((v,k)=>`<button aria-pressed="${vowel===k}" onclick="showFoundation(1,${index},${k})">${v}</button>`).join('')}</div>`:''}
 <section class="soundCard"><div class="glyph" lang="ar">${sound}</div><div><strong>${letterNames[index]}${section===1?' · '+vowels[vowel]+' /'+['a','i','u'][vowel]+'/':''}</strong>
 <p>${area===4||area===0&&index!==0?zone[3]:hints[index]}</p>
 ${example?`<button onclick="startAudio($('sample'))">${icon('Listen')} <bdi lang="ar">${esc(example.word)}</bdi>${example.ref?' · '+example.ref:''}</button>
 <audio id="sample" src="${example.src}" preload="none"></audio>`:'No matching example in the practice surahs.'}</div></section>
 ${section===3?`<p>Compare similar letters. Listen, record yourself, then play both sounds back.</p>
 <div class="pairs">${contrasts.map(pair=>`<div>${[...pair].map(button).join('')}</div>`).join('')}</div>
 <button id="capture" onclick="recordSound()">${icon('Check')} Record sound</button>
 <audio id="playback" controls hidden></audio>
 <button hidden id="assessSound" onclick="analyzeClip(this,captureBlob,${index})">Send to IQRA for sound assessment</button><p role="status" id="soundStatus">Recordings stay on this device unless you send them. Feedback requires a validated sound model.</p>`:''}
 <div class="row"><button onclick="completeFoundation('${key}',this)" ${state.done?.[key]?'disabled':''}>${state.done?.[key]?'✓ Completed':'Mark complete'}</button>
 <button onclick="showFoundation(${section},${section===2?alphabet.indexOf(zone[2][(zone[2].indexOf(letter)+1)%zone[2].length]):(index+1)%alphabet.length},${vowel},${section===2?area:'undefined'})">Next letter →</button></div>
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
 if(capture){
   capture.onstop=null
   capture.stream.getTracks().forEach(t=>t.stop())
   capture=null
 }
 if(clip)URL.revokeObjectURL(clip)
 clip=null
 captureBlob=null
}
async function recordSound(){
 if(capture){if(capture.state==='recording')capture.stop();return}
 const btn=$('capture'),status=$('soundStatus')
 btn.disabled=true
 stopRecording()
 $('sample')?.pause()
 $('playback').pause()
 $('playback').hidden=true
 $('assessSound').hidden=true
 $('assessSound').disabled=false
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
     $('assessSound').hidden=false
     $('playback').src=clip
     $('playback').hidden=false
     btn.textContent='Record again'
     status.textContent='Compare your recording with the example. Pronunciation is unscored.'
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
window.addEventListener('pagehide',stopRecording)
