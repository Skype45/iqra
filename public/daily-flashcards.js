function dailyRefs(seed=dailyIndex()){
 const pool=practiceSurahs().flatMap(s=>Q.text[s.id-1].map((_,j)=>[s.id,j+1]))
 return shuffled(pool,seed).filter(([n,i])=>{
   const size=learnVerse(n,i).split(' ').length
   return size>=3 && size<=10
 })
}
const topics=['Identify the surah','Complete the ayah','Arrange the words','Match the meaning','Count the ayat']
function dailyBanner(title,sub){
 return `<div class="studyBanner"><small>Daily practice</small><h2>${title}</h2><span>${sub}</span></div>`
}
function quizLink(){
 const count=quizState().answers.length
 return `<button onclick="showGame()">${count===5?'Quiz results':count?'Resume quiz':'Start daily quiz'} ${icon('Arrow')}</button>`
}
let deck
function startCards(n=0,subset=null){
 if(n&&!isPracticeSurah(n))return
 const q=quizState()
 const queue=n?Q.text[n-1].map((_,j)=>j+1):subset||[0,1,2,3,4]
 const progress=!n&&!subset?q.cards||[]:[]
 deck={n,queue,date:day(),daily:!n&&!subset,refs:dailyRefs().slice(0,5),
   repeat:Array.from(queue).filter((_,j)=>progress[j]===false),seen:progress.length}
 showCard()
}
function showCard(){
 learnMode(true)
 const {queue,repeat,seen,refs}=deck
 const slot=queue[seen],done=seen>=queue.length
 const [n,i]=done?[]:deck.n?[deck.n,slot]:refs[slot]
 const selector=`<select aria-label="Flashcard deck" onchange="startCards(+this.value)">
 ${!deck.n&&!deck.daily?'<option selected disabled>Focused review</option>':''}
 <option value="0">Today’s quiz · 5 cards</option>
 <optgroup label="Extra practice">${practiceSurahs().map(s=>`<option value="${s.id}" ${deck.n===s.id?'selected':''}>${s.id} · ${esc(s.tr)}</option>`).join('')}</optgroup></select>`
 $('games').innerHTML=`<article class="dailyPanel learnCard">
 ${dailyBanner('Flashcards',deck.n?'Extra practice':deck.daily?'Today’s five quiz ayat':'Focused review')}
 <div class="dailyBody">${selector}
 ${done?`<h2>${seen-repeat.length} / ${seen} remembered</h2>
 <div class="learnActions">${repeat.length?`<button onclick="repeatCards()">Review ${repeat.length} again</button>`:''}
 <button onclick="${deck.n?'startCards('+deck.n+')':'restartDailyCards()'}">Restart ${deck.n?'surah':'daily cards'}</button></div>`:
 `<div class="dayLine"><strong>Card ${seen+1} / ${queue.length}</strong>${deck.n?'Ayah '+i:topics[slot]}</div>
 ${meter(seen,queue.length)}
 <section class="verseFace"><strong>${esc(Q.chapters[n-1].tr)} · ${n}:${i}</strong>
 <div class="arabic" lang="ar" dir="rtl">${esc(learnVerse(n,i))}</div>
 <small>Ayah ${i} of ${Q.text[n-1].length}</small></section>
 ${listenAyah(n,i)}
 <button class="revealCard" onclick="this.hidden=true;$('cardBack').hidden=false">${icon('Translate')} Show meaning</button>
 <div id="cardBack" hidden><p>${esc(learnMeaning(n,i))}</p>
 <div class="learnActions"><button onclick="rateCard(false)">Review again</button>
 <button onclick="rateCard(true)">Got it ✓</button></div></div>`}
 <div class="dailyFooter">${deck.n?'<button onclick="startCards()">Today’s cards</button>':quizLink()}</div>
 </div></article>`
}
function restartDailyCards(){
 saveQuiz({...quizState(),cards:[]})
 startCards()
}
function rateCard(known){
 if(deck.date!==day())return startCards()
 if(deck.seen>=deck.queue.length)return
 if(deck.daily){
   const q=quizState()
   q.cards??=[]
   if(q.cards.length!==deck.seen)return startCards()
   q.cards.push(known)
   saveQuiz(q)
 }else if(!deck.n){
   const q=quizState(),slot=deck.queue[deck.seen]
   if(slot<(q.cards?.length||0)){
     q.cards[slot]=known
     saveQuiz(q)
   }
 }
 if(deck.n){
   const ratings=get('cardRatings',{})
   const key=deck.n+':'+deck.queue[deck.seen]
   ratings[deck.date]={...ratings[deck.date],[key]:known}
   save('cardRatings',ratings)
 }
 if(!known)deck.repeat.push(deck.queue[deck.seen])
 deck.seen++
 activity()
 if(known)learnTone(true)
 showCard()
}
function repeatCards(){
 if(deck.date!==day())return startCards()
 deck={...deck,daily:false,queue:deck.repeat,repeat:[],seen:0}
 showCard()
}
