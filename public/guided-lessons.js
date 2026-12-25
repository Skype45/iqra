function nextRecall(){
 const due=reviewList().find(([,r])=>r.due<=day())
 if(due)reviewAyah(...due[0].split(':').map(Number))
 else{go('Hafazan');nextChallenge()}
}
function learnVerse(n,i){
 if(!isPracticeSurah(n))return ''
 const verse=Q.text[n-1][i-1]
 if(n===1 || i!==1)return verse
 const parts=verse.split(' ')
 return norm(parts.slice(0,4).join(' '))===norm(Q.text[0][0])?parts.slice(4).join(' '):verse
}
function learnMeaning(n,i){
 if(!isPracticeSurah(n))return ''
 return (get('translation','ms')==='en'?E:M).text[n-1][i-1]
}
function listenAyah(n,i){
 return `<audio id="learnAudio" controls preload="none" aria-label="Listen to the ayah" src="${esc(ayahSource(n,i))}" onerror="notify('Audio unavailable. Check your connection.')"></audio>`
}
function stopLearn(){
 $('learnAudio')?.pause?.()
}
// Learn is the pronunciation path that leads to the recitation check: letters, then the letter in
// Quran words, then a whole ayah in Check. Memorisation and meaning activities live on Hafazan.
function learnPage(){
 return `<article class="learnBar learnPath"><small>Pronunciation path</small>
 <h2>From letters to recitation</h2>
 <div class="learnActions">
 <button id="foundationTab" onclick="openFoundations()">${icon('Read')}<span><b>1 · Letters</b><small>Makhraj and sound</small></span></button>
 <button id="wordsTab" onclick="showWords()">${icon('Listen')}<span><b>2 · Words</b><small>The letter in Quran words</small></span></button>
 <button id="ayahStep" onclick="checkFocusAyah()">${icon('Check')}<span><b>3 · Ayah</b><small>Check your recitation</small></span></button></div></article>
 <div id="letterFocus">${letterFocus()}</div>
 <div id="foundationPanel">${foundations()}</div>
 <div id="games" hidden></div>`
}
// Flashcards, quiz, lesson path and the daily reflection, shown on the Hafazan page.
function memoryActivities(){
 const k=dailyIndex(),surahs=practiceSurahs()
 const n=surahs[k%surahs.length].id,i=1+Math.floor(k/surahs.length)%Q.text[n-1].length
 return `<section class="memoryActivities"><h3>Memorise and understand</h3>
 <div class="learnActions"><button id="cardsTab" onclick="startCards()">${icon('Hafazan')}Flashcards</button>
 <button id="quizTab" onclick="showGame()">${icon('Learn')}Daily quiz</button>
 <button id="trailTab" aria-label="Lesson path" onclick="showTrail()">${icon('Progress')}Path</button></div>
 <div id="games" hidden></div>
 <button id="tones" aria-pressed="${get('learnSounds',true)}" onclick="toggleTones(this)">Sounds ${get('learnSounds',true)?'on':'off'}</button>
 <article><small>Daily reflection · ${esc(Q.chapters[n-1].tr)} ${n}:${i}</small>
 <div class="arabic" lang="ar" dir="rtl">${esc(learnVerse(n,i))}</div>
 <p>${esc(learnMeaning(n,i))}</p>
 <button onclick="jump(${n},${i})">Read in context</button></article></section>`
}
function trailScores(){
 return Object.fromEntries(Object.entries(get('lessonStars',{})).filter(([id])=>isPracticeSurah(Number(id))))
}
function showTrail(unit){
 learnMode('trail')
 const all=practiceSurahs(),scores=trailScores()
 const next=all.findIndex(s=>scores[s.id]==null)
 const stars=all.reduce((sum,s)=>sum+(scores[s.id]||0),0)
 unit??=Math.max(0,Math.floor(next/5))
 const group=all.slice(unit*5,unit*5+5)
 const focus=group.find(s=>scores[s.id]==null)||group[0]
 $('games').innerHTML=`<article class="trail">
 <div class="trailHero">
 <div><small>Unit ${unit+1} of 5 · ${stars} / 69 ★</small>
 <h2>${esc(focus.tr)}</h2><p>Listen, match the meaning and complete the ayah.</p>
 <button onclick="beginLesson(${focus.id})">${scores[focus.id]!=null?'Practise again':'Start lesson'} →</button></div>
 <svg class="guide" viewBox="0 0 200 160" aria-hidden="true">
 <ellipse cx="104" cy="145" rx="65" ry="8" fill="#074b47"/>
 <path fill="#ffca55" d="M100 8 Q107 8 125 43 L167 50 Q182 53 170 68 L143 96 L149 133 Q150 148 133 141 L100 125 L66 141 Q49 147 52 130 L58 96 L28 65 Q20 52 36 50 L76 43 Q94 8 100 8"/>
 <path fill="#ffe695" d="M100 8Q107 8 125 43L167 50Q180 53 175 60L120 52L100 20L80 52L25 60Q25 52 36 50L76 43Q94 8 100 8"/>
 <g fill="#143d40"><ellipse cx="81" cy="70" rx="5" ry="8"/><ellipse cx="119" cy="70" rx="5" ry="8"/></g>
 <path d="M92 81Q100 91 108 81" stroke="#143d40" stroke-width="4" fill="none"/>
 <g fill="#fa9260"><ellipse cx="66" cy="82" rx="9" ry="5"/><ellipse cx="134" cy="82" rx="9" ry="5"/></g>
 <path fill="#fff7d9" stroke="#147669" stroke-width="5" d="M100 106Q78 92 45 97L51 133Q80 130 100 143Q120 130 149 133L155 97Q122 92 100 106V143"/>
 <path fill="#fff4bf" d="M28 10l4 11 11 4-11 4-4 11-4-11-11-4 11-4zm151 73 4 10 10 4-10 4-4 10-4-10-10-4 10-4z"/>
 </svg></div>
 <div class="trailNav"><button aria-label="Previous unit" ${unit===0?'disabled':''} onclick="showTrail(${unit-1})">←</button>
 <strong>${all.filter(s=>scores[s.id]!=null).length} of 23 lessons complete</strong>
 <button aria-label="Next unit" ${unit===4?'disabled':''} onclick="showTrail(${unit+1})">→</button></div>
 <div class="trailStops">${group.map((s,j)=>`<button class="${scores[s.id]!=null?'earned':s===focus?'current':''}" onclick="beginLesson(${s.id})">
 <span>${scores[s.id]!=null?'✓':s===focus?'▶':unit*5+j+1}</span>${esc(s.tr)}
 <b aria-label="${scores[s.id]||0} stars">${'★'.repeat(scores[s.id]||0)}${'☆'.repeat(3-(scores[s.id]||0))}</b></button>`).join('')}</div></article>`
}
let lesson
function beginLesson(n){
 if(!isPracticeSurah(n))return
 const seed=Math.floor(Math.random()*1e8)
 const refs=shuffled(Q.text[n-1].map((_,j)=>j+1),seed)
 const verses=refs.map(i=>learnVerse(n,i))
 const fill=refs.find(i=>learnVerse(n,i).split(' ').length>=3)
 const [listen,match]=refs.filter(i=>i!==fill)
 const words=learnVerse(n,fill).split(' '),gap=seed%words.length
 const make=(i,title,prompt,answer,pool)=>{
   const other=[...new Set(pool)].filter(x=>x!==answer)
   return {i,title,prompt,answer,choices:shuffled([answer,...shuffled(other,seed+i).slice(0,2)],seed+i+37)}
 }
 const tasks=[
   make(listen,'Which ayah do you hear?',null,learnVerse(n,listen),verses),
   make(match,'Choose the meaning',learnVerse(n,match),learnMeaning(n,match),refs.map(i=>learnMeaning(n,i))),
   make(fill,'Find the missing word',words.map((w,j)=>j===gap?'____':w).join(' '),words[gap],verses.flatMap(v=>v.split(' ')))
 ]
 lesson={n,tasks,index:0,missed:new Set()}
 drawLesson()
}
function drawLesson(){
 learnMode('trail')
 const {n,index,tasks}=lesson,t=tasks[index]
 lesson.checked=false
 $('games').innerHTML=`<article class="task">
 <div class="trailNav"><button onclick="showTrail()" aria-label="Leave lesson">×</button>
 <strong>${esc(Q.chapters[n-1].tr)} · ${index+1} / 3</strong><span>${3-lesson.missed.size} ★</span></div>
 ${meter(index,3)}<h2>${t.title}</h2>
 ${t.prompt?`<div class="arabic" lang="ar" dir="rtl">${esc(t.prompt)}</div>`:
 `${listenAyah(n,t.i)}<details><summary>Show text hint</summary><div class="arabic" lang="ar" dir="rtl">${esc(t.answer)}</div></details>`}
 <div class="choices" ${index===1?'':'lang="ar" dir="rtl"'}>${t.choices.map((x,j)=>`<button onclick="checkLesson(${j})">${esc(x)}</button>`).join('')}</div>
 <div id="lessonResult" role="status"></div></article>`
 $('games').scrollIntoView?.({block:'nearest'})
}
function checkLesson(j){
 if(lesson.checked)return
 lesson.checked=true
 const {n,tasks,index,missed}=lesson,t=tasks[index],correct=t.choices[j]===t.answer
 learnTone(correct)
 if(!correct)missed.add(index)
 $('games').querySelectorAll?.('.choices button').forEach((b,k)=>{
   b.disabled=true
   if(t.choices[k]===t.answer)b.classList.add('right')
   else if(k===j)b.classList.add('wrong')
 })
 $('lessonResult').innerHTML=`<strong>${correct?'Correct!': 'Let’s try that again'} · ${n}:${t.i}</strong>
 ${correct?'':`<p>${esc(t.answer)}</p>`}
 <button onclick="${correct?'advanceLesson()':'drawLesson()'}">${correct?(index===2?'Finish lesson':'Continue'):'Try again'} →</button>`
 $('lessonResult').scrollIntoView?.({block:'nearest'})
}
function advanceLesson(){
 if(++lesson.index<3)return drawLesson()
 const {n,missed}=lesson,scores=trailScores(),stars=3-missed.size
 // A completed lesson can have zero first-try answers.
 scores[n]=Math.max(scores[n]||0,stars)
 save('lessonStars',scores)
 activity()
 const all=practiceSurahs(),next=all[all.findIndex(s=>s.id===n)+1]
 $('games').innerHTML=`<article class="task finish"><div>${'★'.repeat(stars)}${'☆'.repeat(3-stars)}</div>
 <h2>${esc(Q.chapters[n-1].tr)} complete!</h2><p>${stars} of 3 correct on the first try · Best ${scores[n]} / 3</p>
 ${next?`<button onclick="beginLesson(${next.id})">Next · ${esc(next.tr)} →</button>`:''}
 <button onclick="beginLesson(${n})">Replay</button><button onclick="showTrail()">Lesson path</button></article>`
}
function toggleTones(button){
 const on=!get('learnSounds',true)
 save('learnSounds',on)
 button.setAttribute('aria-pressed',on)
 button.textContent=on?'Sounds on':'Sounds off'
 if(on)learnTone(true)
}
let learnContext
function learnTone(correct,quiz=false){
 stopLearn()
 if(!get('learnSounds',true) || !window.AudioContext)return
 try{
   const ctx=learnContext??=new window.AudioContext()
   if(ctx.state==='suspended')ctx.resume().catch(()=>{})
   const notes=quiz?(correct?[523,659,784,1047]:[440,392,494]):(correct?[523,784]:[392,330])
   const gentle=quiz&&!correct
   const length=quiz ? .42 : .22
   notes.forEach((hz,j)=>{
     const t=ctx.currentTime+j*(gentle ? .16 : .12),osc=ctx.createOscillator(),gain=ctx.createGain()
     osc.frequency.value=hz
     gain.gain.setValueAtTime(.001,t)
     gain.gain.exponentialRampToValueAtTime(gentle ? .04 : .065,t+.015)
     gain.gain.exponentialRampToValueAtTime(.001,t+length)
     osc.connect(gain).connect(ctx.destination)
     osc.start(t);osc.stop(t+length+.01)
   })
 }catch{} // Feedback remains visible when audio is disabled by the browser.
}
function openFoundations(){
 learnMode('lessons')
 showFoundation()
}
function learnMode(cards){
 stopLearn()
 stopRecording()
 $('sample')?.pause?.()
 const panel=document.getElementById('foundationPanel')
 if(panel)panel.hidden=cards!=='lessons'
 $('games').hidden=cards==='lessons'
 for(const [id,mode] of [['foundationTab','lessons'],['wordsTab','words'],['trailTab','trail'],['quizTab',false],['cardsTab',true]]){
   document.getElementById(id)?.setAttribute('aria-pressed',cards===mode)
 }
 if(page==='Learn')window.scrollTo(0,0)
 else $('games').scrollIntoView?.({block:'start'})
}
