// Answers and reference text always come from the bundled datasets.
function saveQuiz(q){
 const previous=get('quiz',{})
 if(previous.date&&previous.date!==q.date){
   save('quizHistory',{...get('quizHistory',{}),[previous.date]:previous})
 }
 save('quiz',q)
}
function quizState(){
 const q=get('quiz',{})
 return q.date===day()?q:{date:day(),answers:[]}
}
function shuffled(items,seed){
 const a=items.slice()
 for(let i=a.length-1;i>0;i--){
   seed=(1664525*seed+1013904223)>>>0
   const j=seed%(i+1)
   ;[a[i],a[j]]=[a[j],a[i]]
 }
 return a
}
let puzzle,chosen=[]
function showGame(){
 learnMode(false)
 const q=quizState(),idx=q.answers.length,k=dailyIndex()
 const panel=$('games')
 if(idx===5){
   const missed=q.answers.flatMap((correct,j)=>correct?[]:[j])
   panel.innerHTML=`<article class="dailyPanel">${dailyBanner('Quiz complete','Today’s results')}
   <div class="dailyBody"><h2>${5-missed.length} / 5 correct · ${prizes[k%prizes.length]} collected</h2>
   ${dailyRefs(k).slice(0,5).map(([n,i],j)=>`<button class="resultCard" onclick="startCards(0,[${j}])">${q.answers[j]?'✓':'↻'} ${esc(Q.chapters[n-1].tr)} · ${n}:${i} ${icon('Arrow')}</button>`).join('')}
   <div class="learnActions"><button onclick="startCards(0,[${missed.length?missed.join(','):'0,1,2,3,4'}])">${missed.length?'Review missed cards':'Review all cards'}</button>
   <button onclick="go('Home')">See your garden</button></div></div></article>`
   return
 }
 const refs=dailyRefs(k)
 const [n,i]=refs[idx],v=learnVerse(n,i),parts=v.split(' ')
 const word=(k+idx)%parts.length
 const T=get('translation','ms')==='en'?E:M
 let options,answer,prompt=v
 if(idx===0){
   answer=Q.chapters[n-1].tr
   options=[answer,...shuffled(practiceSurahs(),k).filter(s=>s.id!==n && !Q.text[s.id-1].some((_,j)=>norm(learnVerse(s.id,j+1))===norm(v))).slice(0,3).map(s=>s.tr)]
 }else if(idx===1){
   answer=parts[word]
   options=[answer,...Array.from(new Set(refs.map(([a,b])=>learnVerse(a,b).split(' ')[0]))).filter(x=>x!==answer).slice(0,3)]
   prompt=parts.map((p,j)=>j===word?'____':p).join(' ')
 }else if(idx===2){
   answer=v;options=parts;prompt=''
 }else if(idx===3){
   answer=T.text[n-1][i-1];options=[...new Set([answer,...refs.map(([a,b])=>T.text[a-1][b-1])])].slice(0,4)
 }else{
   prompt='How many ayat are in Surah '+Q.chapters[n-1].tr+'?'
   answer=String(Q.text[n-1].length)
   options=[answer,...[3,4,5,6,7,8].map(String).filter(x=>x!==answer).slice(0,3)]
 }
 chosen=[]
 puzzle={n,i,idx,answer,v,options:shuffled(options,k+idx),date:q.date}
 panel.innerHTML=`<article class="dailyPanel quiz">${dailyBanner('Daily quiz','Today’s five flashcards')}
 <div class="dailyBody"><div class="dayLine"><strong>Question ${idx+1} / 5</strong><span>${q.answers.filter(Boolean).length} correct</span></div>${meter(idx,5)}
 <h3>${['Listen and guess the surah','Complete the ayah','Arrange the words','Match the meaning','Quran knowledge'][idx]}</h3>
 ${idx===0?listenAyah(n,i)+'<details><summary>Show ayah text</summary>':''}
 <div id="prompt" class="${idx===4?'':'arabic'}" dir="${idx===4?'ltr':'rtl'}">${esc(prompt)}</div>
 ${idx===0?'</details>':''}
 <div id="options" class="${idx===3?'longAnswers':''}" ${idx===2?'dir="rtl"':''}>${puzzle.options.map((item,j)=>`<button onclick="answerGame(${j},this)">${esc(item)}</button>`).join('')}</div>
 ${idx===2?'<button onclick="showGame()">Reset words</button>':''}
 <div class="dailyFooter"><button onclick="startCards(0,[${idx}])">${icon('Hafazan')} Study flashcard ${idx+1}</button></div></div></article>`
}
function quizFeedback(correct,selected,{idx,n,i,answer,v}){
 const title=correct?'MashaAllah!':'Keep going!'
 const praise=['You recognized the surah!','You found the missing word!','You put every word in order!','You matched the meaning!','You got the ayah count right!']
 const tips=['Listen again and connect this ayah with the surah name.','Read the ayah again with the missing word.','Listen again and follow the words from right to left.','Read the meaning alongside the Arabic, then try the card again.','Look for the total ayah count on the flashcard.']
 const arabic=idx===1||idx===2
 const format=value=>arabic?`<bdi class="answerArabic" lang="ar" dir="rtl">${esc(value)}</bdi>`:esc(value)
 const confetti=correct?Array.from({length:18},(_,k)=>`<span style="--angle:${k*20}deg;--radius:${k%2?82:64}px"></span>`).join(''):''
 return `<article class="dailyPanel quizFeedback ${correct?'quizWin':'quizReview'}">
 ${dailyBanner(title,'Question '+(idx+1)+' of 5')}
 <div class="dailyBody">
 <section class="answerNotice" tabindex="-1">
 <div class="quizBadge" aria-hidden="true">${icon(correct?'Cup':'Read')}${confetti}</div>
 <h3>${correct?'Correct!':'Good effort!'}</h3>
 <p>${correct?praise[idx]:tips[idx]}</p>
 <div class="answerKey"><small>Correct answer</small><strong>${format(answer)}</strong></div>
 ${correct?'':`<div class="yourAnswer">Your answer · ${format(selected)}</div>`}
 </section>
 <div class="feedbackActions">
 <button onclick="showGame()">${idx===4?'View results':'Next question'} ${icon('Arrow')}</button>
 <button onclick="startCards(0,[${idx}])">Review card</button></div>
 <h3>${esc(Q.chapters[n-1].tr)} · ${n}:${i}</h3>
 ${idx===2?'':`<div class="arabic" lang="ar" dir="rtl">${esc(v)}</div>`}
 ${idx===3?'':`<p>${esc(learnMeaning(n,i))}</p>`}${listenAyah(n,i)}
 <button onclick="jump(${n},${i})">Read in context</button></div></article>`
}
function answerGame(j,button){
 const q=quizState(),{n,i,idx,answer,v,options}=puzzle
 if(idx!==q.answers.length || puzzle.date!==q.date)return showGame()
 let selected=options[j]
 if(idx===2){
   chosen.push(selected);button.disabled=true
   selected=chosen.join(' ')
   $('prompt').textContent=selected
   if(chosen.length<options.length)return
 }
 const correct=selected===answer
 learnTone(correct,true)
 q.answers.push(correct)
 saveQuiz(q)
 activity()
 if(q.answers.length===5){
   const items=new Set(get('collection',[]))
   items.add(dailyIndex()%prizes.length)
   save('collection',Array.from(items))
   notify('Daily quiz complete · Garden decoration unlocked')
 }
 $('games').innerHTML=quizFeedback(correct,selected,puzzle)
 $('games').scrollIntoView?.({block:'start',behavior:'instant'})
 $('games').querySelector('.answerNotice').focus?.({preventScroll:true})
}
