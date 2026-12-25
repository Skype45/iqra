function isPracticeSurah(n){
 return n===1 || (Number.isInteger(n) && n>=93 && n<=114)
}
function latestPractice(){
 const n=Number(get('lastSurah',1))
 return isPracticeSurah(n)?n:1
}
function practiceKey(key){
 const [n,i]=String(key).split(':').map(Number)
 return isPracticeSurah(n)&&!!Q.text[n-1][i-1]
}
function practiceSurahs(){
 return Q.chapters.filter(s=>isPracticeSurah(s.id))
}
function practiceScores(){
 const names=new Set(practiceSurahs().map(s=>s.tr))
 return get('scores',[]).filter(s=>s.surah==null?names.has(s.name):isPracticeSurah(s.surah))
}
function isMemorized(entry){
 return entry?.memorized || entry?.score>=80
}
function scheduleReview(score){
 const completed=score===undefined || score>=80
 const key=$('surah').value+':'+$('verse').value
 const plan=get('revisionPlan',{}),old=plan[key]
 const intervals=[1,2,3,7,16,30]
 if(completed && old?.due>day() && isMemorized(old))return
 const step=!completed?0:Math.min(5,(old?.step??-1)+1)
 const next=new Date()
 next.setDate(next.getDate()+intervals[step])
 plan[key]={step,memorized:completed,due:next.toLocaleDateString('en-CA')}
 save('revisionPlan',plan)
}
function reviewList(){
 return Object.entries(get('revisionPlan',{}))
   .filter(([key])=>practiceKey(key))
   .sort((a,b)=>a[1].due.localeCompare(b[1].due))
}
function reviewAyah(n,i){
 if(!isPracticeSurah(n) || !Q.text[n-1]?.[i-1])return
 go('Hafazan')
 $('surah').value=n
 choose()
 $('verse').value=i
 choose(false)
}
function reviewPanel(){
 const list=reviewList()
 return `<article class="hub"><h3>Murajaah &middot; Revision schedule</h3>
 <p>Mark an ayah as memorized after each scheduled review to increase the time between reviews.</p>
 ${list.map(([key,r])=>{
 const [n,i]=key.split(':').map(Number)
 return `<button onclick="reviewAyah(${n},${i})">${esc(Q.chapters[n-1].tr)} · ${i} · ${r.due<=day()?'Due':esc(r.due)}</button>`
 }).join('')||'<button onclick="go(\'Hafazan\')">Start memorising</button>'}</article>`
}
