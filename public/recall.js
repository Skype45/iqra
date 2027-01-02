Object.assign(paths,{
 Translate:'M2 5h12M8 2v3m3 0Q10 12 3 16m2-8 6 6m1 7 5-13 5 13m-8-5h6',
 Listen:'M3 17v-5a9 9 0 0 1 18 0v5M3 13h4v7H3zm14 0h4v7h-4z',
 Hidden:'M3 3l18 18M8 6Q16 3 22 12l-3 4M5 8l-3 4q6 9 15 6M9 9a4 4 0 0 0 6 6',
 Cup:'M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-5 0h10',
 Keys:'M2 5h20v14H2zM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 16h8'
})
function openRecall(){
 const memorizing=page==='Hafazan'
 $('content').innerHTML=`<div class="recall ${page==='Check'?'recitation':'hafazan'}">
 <div class="recHead studyBanner">
 <div class="recTitle"><button aria-label="Back to home" onclick="go('Home')">←</button>
 <div><small>${memorizing?'Hafazan':'Recitation'}</small><select id="surah" aria-label="Surah" onchange="choose()">${levelOptions()}</select><div id="arTitle" lang="ar"></div></div></div>
 </div>
 <div class="recBody">
 <div class="recLine"><b>${page==='Check'?'Recitation':'Hafazan'} progress</b><span id="recCount"></span></div><div id="recBar"></div>
 <div class="pickRow">${memorizing?'':testPicker()}
 <label class="recPick" id="ayahPicker"><span>${memorizing?'Ayah to memorize':'What to recite'}</span><select id="scope" onchange="$('verse').value=this.value||1;choose(false)"></select></label></div>
 <select id="verse" hidden aria-label="Current ayah"></select>
 ${memorizing?memoryCard()+ '<div id="murajaah">'+reviewPanel()+'</div>':recitationCard()}<div id="challenge"></div><div id="goalMeter"></div>${memorizing?memoryActivities():''}</div></div>`
 choose()
}
function memoryCard(){
 return `<section class="recPanel">
 <b id="memoryTitle"></b>
 <div id="reference" class="arabic" lang="ar" dir="rtl"></div>
 <div id="covered" hidden>Repeat the ayah from memory.</div>
 <button class="retry" id="reveal" onclick="revealAyah($('reference').hidden)"></button>
 <details><summary>Meaning</summary><p id="meaningText"></p></details>
 </section>
 <div class="memoryPlayer">
 ${reciterPicker('practiceReciter')}
 <label>Repeat<select id="repeats" onchange="resetRepeats()">
 ${[1,3,5,10].map(n=>`<option value="${n}" ${n===3?'selected':''}>${n}×</option>`).join('')}
 </select></label>
 <button onclick="playMemory()">${icon('Listen')} Listen <span id="round"></span></button>
 <audio controls hidden id="audio"></audio></div>
 <button id="memorized" onclick="markMemorized()"></button>
 <div class="stepper"><button class="retry" id="prev" onclick="moveAyah(-1)">← Previous</button>
 <button class="retry" id="next" onclick="moveAyah(1)">Next →</button></div>`
}
function prepareMemory(n,i){
 $('memoryTitle').textContent='Ayah '+i+' of '+Q.text[n-1].length
 $('round').textContent=''
 revealAyah(true)
 const done=journey().log[day()]?.Hafazan.includes(n+':'+i)
 $('memorized').disabled=!!done
 $('memorized').textContent=done?'✓ Completed today':
   isMemorized(get('revisionPlan',{})[n+':'+i])?'Mark as reviewed':'Mark as memorized'
 updateGoal()
 window.scrollTo(0,0)
}
function markMemorized(){
 const n=+$('surah').value,i=+$('verse').value
 scheduleReview()
 earn('Hafazan',n,i)
 $('murajaah').innerHTML=reviewPanel()
 recallProgress(n,i)
 prepareMemory(n,i)
}
function resetRepeats(){
 const audio=$('audio')
 const total=+$('repeats').value
 let round=1
 $('round').textContent=audio.hidden?'':round+' / '+total
 audio.onended=()=>{
   if(round===total){
     $('round').textContent='✓'
     return
   }
   $('round').textContent=++round+' / '+total
   audio.currentTime=0
   startAudio(audio)
 }
}
function playMemory(){
 playReference()
 resetRepeats()
}
function recitationCard(){
 return `<div id="recTest">
 <div id="reference" hidden></div>
 <div id="ready"><div class="recPanel">
 <b>Recitation test</b><div class="waveStage"><div class="recOrb">${icon('Check')}</div></div>
 <h2>Ready to recite?</h2><div id="promptText"></div>
 <div class="recHint">${icon('Hidden')} Quran text is hidden</div>
 <div><button id="mic" onclick="speak()">Start recitation</button></div></div>
 <div id="micStatus" role="status"></div>${audioUpload()}</div>
 <div id="results" aria-live="polite"></div>
 <details id="keyboard"><summary>${icon('Keys')}<span>Test using keyboard<br><small>Type or paste your recitation</small></span></summary>
 <textarea id="heard" dir="rtl" lang="ar" aria-label="Your recitation" placeholder="اكتب الآية هنا"></textarea>
 <button onclick="evaluateText()">Check accuracy ${icon('Arrow')}</button></details>
 <div class="micTools"><a id="localPractice" class="authLink" hidden>Open microphone practice</a>
 <button id="testMic" onclick="testInput()" hidden>Test microphone</button>
 <meter id="micVolume" min="0" max="1" value="0" aria-label="Microphone level" hidden></meter></div>
 <details class="micPrivacy"><summary>Privacy</summary><p id="micPrivacy"></p></details>
 </div>`
}
function recallProgress(n,i){
 $('recBar').style.gap=Q.text[n-1].length>45?'0':'4px'
 const verses=Q.text[n-1],plan=get('revisionPlan',{})
 const completed=new Set()
 if(page==='Check'){
   for(const entry of practiceScores()){
     if(entry.mode!=='Check'||entry.name!==Q.chapters[n-1].tr||entry.score<80)continue
     if(entry.type==='full' && entry.sequence===100)verses.forEach((_,k)=>completed.add(k+1))
     else if(entry.ayah)completed.add(entry.ayah)
   }
 }
 const passed=verses.map((_,k)=>page==='Check'?completed.has(k+1):isMemorized(plan[n+':'+(k+1)]))
 const count=passed.filter(Boolean).length
 $('recCount').textContent=count+' / '+verses.length+' ayahs · '+Math.round(count*100/verses.length)+'%'
 $('recBar').innerHTML=passed.map(ok=>`<i class="${ok?'passed':''}"></i>`).join('')
 $('scope').innerHTML=passed.map((ok,k)=>`<option value="${k+1}">Ayah ${k+1}${ok?' (done)':''}</option>`).join('')
 $('scope').value=i
}
function prepareRecall(n,i){
 $('arTitle').textContent=Q.chapters[n-1].ar
 if(page==='Hafazan')$('meaningText').textContent=(get('translation','ms')==='en'?E:M).text[n-1][i-1]
 recallProgress(n,i)
 if(page==='Hafazan')return prepareMemory(n,i)
 prepareTest(n,i)
 $('heard').value=''
 $('results').innerHTML=''
 $('keyboard').open=false
 $('ready').hidden=false
 $('mic').textContent='Start recitation'
 updateGoal()
 configureMic()
 window.scrollTo(0,0)
}
function recitationTips(words,detail){
 const tips=['',
   'Listen to this word, then repeat it slowly with the words around it.',
   'Check the letters in this word. Listen and repeat it before trying the whole ayah.',
   'This word was not detected. Repeat the phrase without skipping it.',
   'An extra word was detected. Try again without repeating or adding words.']
 const items=[]
 for(let kind=1;kind<=4;kind++){
   const target=words.find(w=>w.kind===kind)
   if(target)items.push(`<li><bdi lang="ar" dir="rtl">${esc(target.text)}</bdi><span>${tips[kind]}</span></li>`)
 }
 if(detail&&detail.sequence!==100)items.push('<li>Review the ayah order, then recite the surah from the beginning.</li>')
 if(!items.length)return '<p>All words matched. Keep practising at a steady pace.</p>'
 return `<section class="recTips"><strong>How to reach 100%</strong>
 <p>Match every word in order, without skipping or adding words.</p><ul>${items.join('')}</ul>
 <p>If the recording seems inaccurate, try a quiet place and wait until the last word ends before stopping.</p></section>`
}
function recallResult(score,words,detail,persist=true,evidence=null){
 const n=+$('surah').value,i=+$('verse').value
 const passed=score>=80 && (!detail || detail.sequence===100),already=!detail && $('recBar').children[i-1].classList.contains('passed')
 if(persist)practiceResult(detail)
 recallProgress(n,i)
 $('ready').hidden=true
 $('keyboard').open=false
 // Service results come from automatic recognition, so their labels stay tentative.
 const labels=evidence?['Matched','Uncertain','Possible substitution','Possibly missed','Possible extra']:['Correct','Close','Wrong','Missed','Extra']
 $('results').innerHTML=`<div class="recPanel scorePanel">
 <div class="recRing" style="--score:${score}%"><div>${icon(passed?'Cup':'Check')}<strong>${score}%</strong>Word match</div></div>
 <h2>${passed?'MashaAllah!':'Keep practising'}</h2>
 ${!persist?'Practice only - Result not saved.':passed?(detail?'Passed · Full surah completed.':already?'Passed · This ayah was already counted.':'Passed · Ayah '+i+' completed.'):'Review the highlighted words and try again.'}</div>
 ${recitationTips(words,detail)}
 ${testFeedback(detail,words)}
 <div class="recBreak"><strong>Recitation breakdown</strong><div class="recStats">
 ${labels.map((label,k)=>`<div class="r${k}"><b>${['✓','•','×','−','+'][k]}</b><span>${words.filter(w=>w.kind===k).length}</span>${label}</div>`).join('')}</div>
 <h4>Answer revealed</h4><div class="recWords" dir="rtl">${words.map(w=>`<div class="r${w.kind}"><span lang="ar">${esc(w.text)}</span>${w.heard?`<br>← ${esc(w.heard)}`:''}<br>${labels[w.kind].toLowerCase()}</div>`).join('')}</div>
 </div>
 ${evidence?evidencePanel(evidence):''}
 ${passed && !detail?($('testType').value==='random'?'<button onclick="changeTest()">Shuffle again</button>':i<Q.text[n-1].length?`<button onclick="moveAyah(1)">→ Continue to Ayah ${i+1}</button>`:'<button onclick="nextChallenge()">Next challenge →</button>'):''}
 <button class="retry" onclick="choose(false)">↻ &nbsp; Try again</button>`
 window.scrollTo(0,0)
}
