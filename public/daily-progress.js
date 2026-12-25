function report(){
 const j=journey()
 const weeks=[0,7].map(offset=>{
   const dates=historyDays(14).slice(offset,offset+7).map(d=>d.toLocaleDateString('en-CA'))
   const records=dates.map(date=>j.log[date]||daily())
   return {read:records.reduce((s,d)=>s+d.read.filter(practiceKey).length,0),days:dates.filter(k=>get('days',[]).includes(k)).length,
   hafazan:records.reduce((sum,d)=>sum+d.Hafazan.filter(practiceKey).length,0),goals:records.filter(d=>d.read.filter(practiceKey).length>=(d.target||10)).length}
 })
 const [last,w]=weeks
 const diff=w.read-last.read
 return `<article class="hub"><small>Your rolling weekly report</small><h3>${w.read} ayat · ${w.days} active days · ${w.hafazan} ayat practised in Hafazan</h3>
 ${diff>0?'+':''}${diff} ayat compared with the previous week. You met your reading goal ${w.goals} times.
 <p>Next step · ${w.goals===7?'Keep your daily rhythm':reviewList().some(([,r])=>r.due<=day())?'Review a due ayah':'Aim for '+goal().target+' ayat today'}.</p></article>`
}
function dailyIndex(){
 const d=new Date()
 return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000
}
const prizes=['🏮','🦋','🌷','🌻','🪷','🌿','🕊️','⛲','🌺','🌴','🍃','🪴']
function todayPanel(){
 const count=reviewList().filter(([,r])=>r.due<=day()).length
 const quiz=get('quiz',{})
 const focus=goal().focus
 return `<div class="dailyLinks">
 <button onclick="${['missionStart(\'read\')','nextRecall()','go(\'Check\')','missionStart(\'translation\')','go(\'Progress\')'][focus]}">${icon('Read')}${purposes[focus]}</button>
 <button onclick="go('Hafazan');showGame()">${icon('Hafazan')}Daily quiz · ${quiz.date===day()?quiz.answers.length:0}/5</button>
 <button onclick="nextRecall()">${icon('Progress')}${count?count+' due for review':'Practise Hafazan'}</button></div>`
}
