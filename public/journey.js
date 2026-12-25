// Daily practice is separate from lifetime Quran coverage.
const journey = () => get('journeyV1',{xp:0,read:{},completed:[],log:{},night:false})
const daily = () => ({target:goal().target,read:[],Hafazan:[],Check:[],translation:[],xp:0})
const missions = d => [
 ['read',d.target||10,'Read '+(d.target||10)+' ayat','Search'],
 ['Hafazan',3,'Memorize or review 3 ayat','Hafazan'],
 ['Check',1,'Check a recitation','Check'],
 ['translation',1,'Read a translation','Search']
]
const done = d => missions(d).every(([k,target])=>d[k].filter(practiceKey).length>=target)
const practiceXP={Hafazan:20,Check:15}
const level = j => Math.floor(j.xp/250)+1
function notify(message){
 const toast=$('reward')
 toast.textContent=message
 toast.hidden=false
 clearTimeout(notify.timer)
 notify.timer=setTimeout(()=>toast.hidden=true,3500)
}
function earn(kind,n,from,to=from,excluded=[]){
 if(!isPracticeSurah(n))return journey().log[day()]||daily()
 const j=journey(), date=day(), d=j.log[date]??=daily()
 const before=j.xp, wasDone=done(d), previousLevel=level(j)
 let gain=0
 for(let i=from;i<=to;i++){
   const id=n+':'+i
   if(excluded.includes(i)||!Q.text[n-1]?.[i-1] || d[kind].includes(id)) continue
   d[kind].push(id)
   gain+=practiceXP[kind]||0
   if(kind==='read'){
     j.read[id]=true
     const hour=new Date().getHours()
     if(hour>=20 || hour<5) j.night=true
   }
 }
 if(kind==='read' && !j.completed.includes(n) && Q.text[n-1].every((_,i)=>j.read[n+':'+(i+1)])){
   j.completed.push(n)
 }
 const finished=!wasDone && done(d)

 j.xp+=gain
 d.xp+=gain
 save('journeyV1',j)
 activity()
 if($('streak')) $('streak').querySelector('b').textContent=streak()+' day streak'
 notify((finished?'Daily missions complete! · ':'')+(level(j)>previousLevel?'Level '+level(j)+' · ':'')+(j.xp>before?'+'+gain+' XP':kind==='read'?'Reading logged':kind==='translation'?'Translation logged':'Already counted today'))
 return d
}
function markReading(button,n,i,kind='read'){
 if(!i && !confirm(iqraText('Mark all '+Q.text[n-1].length+' ayat in this surah as read today?'))) return
 const d=earn(kind,n,i||1,i||Q.text[n-1].length)
 if(kind==='read'){
   document.querySelectorAll('.markNumber').forEach(b=>b.disabled=d.read.includes(n+':'+b.dataset.verse))
 }
 document.querySelectorAll('[data-task="'+kind+'"]').forEach(b=>{
   if(+b.dataset.ayah ? d[kind].includes(n+':'+b.dataset.ayah) : Q.text[n-1].every((_,a)=>d.read.includes(n+':'+(a+1)))){
     b.disabled=true
     b.textContent='✓ Done today'
   }
 })
}
function taskButton(n,i,d,kind='read'){
 const checked=i?d[kind].includes(n+':'+i):Q.text[n-1].every((_,a)=>d.read.includes(n+':'+(a+1)))
 const title=kind==='translation'?'Translation read':i?'Mark as read':'Mark full surah as read'
 return `<button data-task="${kind}" data-ayah="${i}" onclick="markReading(this,${n},${i},'${kind}')" ${checked?'disabled':''}>${checked?'✓ Done today':title}</button>`
}
function practiceResult(detail){
 const n=+$('surah').value
 if(detail){
   const skipped=[...detail.missing,...detail.uncertain,...detail.misplaced]
   if(skipped.length<Q.text[n-1].length)earn('Check',n,1,Q.text[n-1].length,skipped)
 }else earn('Check',n,+$('verse').value)
 updateGoal()
}
function challengeText(d){
 return 'Daily Hafazan · '+Math.min(3,d.Hafazan.filter(practiceKey).length)+'/3 · Memorize or review three different ayat.'
}
function nextChallenge(){
 if(page==='Check')$('testType').value='ayah'
 const d=journey().log[day()]||daily()
 const options=Array.from($('surah').options).map(o=>+o.value)
 const start=options.indexOf(+$('surah').value)
 for(const n of options.slice(start).concat(options.slice(0,start))){
   const index=Q.text[n-1].findIndex((_,i)=>!d[page].includes(n+':'+(i+1)))
   if(index<0) continue
   $('surah').value=n
   choose()
   $('verse').value=index+1
   choose(false)
   return
 }
 notify('All practice ayat completed today')
}
function historyDays(count){
 return Array.from({length:count},(_,i)=>{
   const d=new Date()
   d.setDate(d.getDate()+i-count+1)
   return d
 })
}
function longest(){
 const dates=new Set(get('days',[]))
 let best=0
 for(const key of dates){
   const date=new Date(key+'T12:00:00')
   date.setDate(date.getDate()-1)
   if(dates.has(date.toLocaleDateString('en-CA'))) continue
   let total=1
   date.setDate(date.getDate()+2)
   while(dates.has(date.toLocaleDateString('en-CA'))){total++;date.setDate(date.getDate()+1)}
   best=Math.max(best,total)
 }
 return best
}
function badges(j){
 const count=Object.keys(j.read).filter(practiceKey).length, best=longest()
 return [['🌱','First step','Read one ayah',count>0],['🔥','Consistent reader','7 consecutive days',best>=7],['🌙','Night reader','Read from 8 pm to 5 am',j.night],['📖','Explorer','Complete 10 surahs',j.completed.filter(isPracticeSurah).length>=10],['💎','Dedicated learner','30 consecutive days',best>=30],['🏆','Practice collection','Read all 164 practice ayat',count===164]]
}
function awards(j){
 return '<div class="badges">'+badges(j).map(([symbol,title,hint,earned])=>`<div class="${earned?'earned':'locked'}"><span>${symbol}</span><strong>${title}</strong><div class="muted">${earned?'✓ Unlocked':'Locked'} · ${hint}</div></div>`).join('')+'</div>'
}
function meter(value,max){
 return `<progress aria-label="Progress" value="${Math.min(value,max)}" max="${max}"></progress>`
}
function garden(j,n){
 const days=Object.keys(j.log).filter(k=>j.log[k].read.filter(practiceKey).length>=(j.log[k].target||10)).length
 const stage=[1,3,7,14,30].filter(t=>days>=t).length
 const rank=level(j), name=rank>=20?'Consistent Learner':rank>=10?'Dedicated Reader':rank>=5?'Explorer':'Beginner'
 const first=Q.text[n-1].findIndex((_,i)=>!j.read[n+':'+(i+1)])+1
 const flowers=Math.min(16,j.completed.filter(isPracticeSurah).length)
 return `<div class="garden scene${+get('landscape',0)} stage${stage}">
 <button class="skySwitch" aria-label="Dark mode" aria-pressed="${document.documentElement?.dataset.scheme==='dark'}" title="Switch light / dark mode" onclick="setAppearance(document.documentElement.dataset.scheme==='dark'?'white':'dark')"></button>
 <button class="gardenPin" title="Garden achievements" aria-label="Show garden achievements" onclick="gardenAchievements()">${icon('Learn')}</button>
 <svg viewBox="0 0 420 260" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
 <circle class="daylight" cx="305" cy="80" r="42" fill="#ffe3a2"/>
 ${skyWeather()}
 ${gardenLanterns()}
 <g fill="#154c49" opacity=".72" transform="translate(274 96)">
 <path d="M0 102V37h10v65h70V24h10v78zM-3 37h16l-8-19zM77 24h16L85 5z"/>
 <path d="M14 106V61H74V106ZM17 57C12 34 39 33 44 14C49 33 76 34 71 57Z"/>
 <path fill="#ffdf9f" d="M42 58V48q2-6 4 0v10zm-14 0v-8q2-6 4 0v8zm28 0v-8q2-6 4 0v8zM3 52V42h4v10zm80-13V29h4v10z"/>
 </g>
 <path fill="#659d83" d="M0 221Q129 86 218 152T420 115V260H0Z"/>
 ${stage>=2?'<path fill="#a7bfa0" d="M20 240Q160 125 240 195T420 148V260H20Z"/>':''}
 ${stage>=5?'<path fill="#fff2cb" d="M297 194v-42l32-27 32 27v42z"/><path fill="#ad6546" d="M285 156l44-40 44 40zM322 194v-26h14v26z"/>':''}
 <path fill="#326753" d="M0 260Q92 164 210 186T420 166V260Z"/>
 <g transform="translate(202 216) scale(${.25+stage*.15})"><path fill="#805339" d="M-16 0L-4-126H5L16 0Z"/>
 <g class="leaves"><ellipse fill="#b9d875" cx="-32" cy="-105" rx="44" ry="25" transform="rotate(25 -32 -105)"/><ellipse fill="#8fc965" cx="32" cy="-132" rx="44" ry="26" transform="rotate(-25 32 -132)"/>
 ${stage>=2?'<circle fill="#76b55a" cx="-35" cy="-110" r="46"/><circle fill="#96c768" cx="34" cy="-120" r="52"/><circle fill="#b7d87b" cy="-157" r="50"/>':''}
 ${stage>=4?'<path fill="#ffd2b4" d="M0-178h12v12H0zM-50-126h12v12h-12zM40-122h12v12H40z"/>':''}</g></g>
 ${Array.from({length:flowers},(_,i)=>`<text x="${64+i*21}" y="${233-(i%3)*12}" font-size="23" fill="#ffd190">✿</text>`).join('')}
 <g class="butterfly" transform="translate(270 135)" fill="#ffe3a2"><path d="M0 0Q-16-14-10 0Q-14 9 0 2Q13 9 9 0Q16-14 0 0Z"/></g>
 ${stage>=2?'<ellipse class="falling" transform="translate(136 130)" fill="#e6bd63" rx="6" ry="3"/>':''}
 <text x="125" y="249" font-size="19">${get('collection',[]).map(i=>prizes[+i]).join('')}</text>
 </svg>
 <div><small>My Quran Garden · ${streak()} day streak</small>
 <h2>Level ${rank} · ${name}</h2>
 ${meter(j.xp%250,250)}<div>${j.xp} XP · ${250-j.xp%250} XP to next level</div>
 <p>${days} reading goals reached · ${j.completed.filter(isPracticeSurah).length} flower${j.completed.filter(isPracticeSurah).length===1?'':'s'}</p>
 <button onclick="jump(${n},${first||1})">${get('lastSurah',0)?'Continue':'Start'} · ${esc(Q.chapters[n-1].tr)} ${icon('Arrow')}</button></div></div>${landscape()}`
}

function missionStart(kind){
 if(kind==='Hafazan'){go('Hafazan');nextChallenge();return}
 if(kind==='Check'){go('Check');return}
 const j=journey(), d=j.log[day()]||daily()
 let n=latestPractice()
 const missing=n=>Q.text[n-1].findIndex((_,i)=>!d[kind].includes(n+':'+(i+1)))
 if(missing(n)<0) n=practiceSurahs().find(s=>missing(s.id)>=0)?.id||1
 jump(n,Math.max(1,missing(n)+1))
 if(kind==='translation'){
   readingMode(false,true)
   $('ayah-'+(missing(n)+1))?.scrollIntoView()
 }
}
function weekly(j){
 const d=j.log[day()]||daily()
 const week=historyDays(7).map(date=>({label:date.toLocaleDateString('en',{weekday:'short'}),xp:j.log[date.toLocaleDateString('en-CA')]?.xp||0}))
 const max=Math.max(1,...week.map(a=>a.xp))
 return `<div class="week"><article><h3>Daily missions</h3>
 ${missions(d).map(([kind,target,label,route])=>{
 const count=Math.min(target,d[kind].filter(practiceKey).length)
 return `<button class="mission" onclick="missionStart('${kind}')">${icon(route)}<span>${label}${meter(count,target)}</span>${count===target?'✓':count+'/'+target}</button>`
 }).join('')}
 <b>Hafazan +${practiceXP.Hafazan} XP &middot; Recitation +${practiceXP.Check} XP per ayah daily</b></article>
 <article><h3>Last 7 days</h3>
 <strong>${week.reduce((sum,a)=>sum+a.xp,0)} XP</strong>
 <div class="bars">${week.map(a=>`<div>${a.xp}<div style="height:${3+95*a.xp/max}px"></div>${a.label}</div>`).join('')}</div>
 <div class="muted">Best streak · ${longest()} days</div></article></div>`
}
function surahMap(j){
 return practiceSurahs().map(({id:n,tr,verses})=>{
   const missing=Q.text[n-1].map((_,i)=>i+1).filter(i=>!j.read[n+':'+i])
   const count=verses-missing.length
   return `<button onclick="jump(${n},${missing[0]||1})"><b>${n}. ${esc(tr)} ${missing.length?'':'&#10003;'}</b>
    ${meter(count,verses)}${count} / ${verses}<br>Open ayah ${missing[0]||1}</button>`
 }).join('')
}
function progressView(){
 const j=journey(), dates=new Set(get('days',[]))
 return garden(j,latestPractice())+report()+weekly(j)+`
 <article><h3>Activity · Last 12 weeks</h3><div class="calendar">${historyDays(84).map(d=>{
 const key=d.toLocaleDateString('en-CA')
 return `<span title="${key} · ${j.log[key]?.xp||0} XP" class="${dates.has(key)?'activeDay':''}"></span>`
 }).join('')}</div>${dates.size} active days overall</article>
 <h3>Achievements</h3>${awards(j)}
 <h3>Practice surahs · ${Object.keys(j.read).filter(practiceKey).length} / 164 ayat</h3>
 <p>Choose a surah to open its first unread ayah. Completed surahs open at the beginning.</p>
 <div class="juzMap">${surahMap(j)}</div>
 <article><details><summary>How your garden grows</summary>
 <p>Earn 20 XP for each ayah memorized or reviewed in Hafazan and 15 XP for each checked ayah. Full-surah tests count exact ayat in order. Each ayah earns XP once per mode per day. Reading grows your garden without adding XP. Every 250 XP earns a level.</p>
 <p>Your garden grows after 1, 3, 7, 14 and 30 days of reading your daily target. Growth stays even if you miss a day. Sign in from Profile to sync across devices.</p></details></article>
 <h3>Practice history</h3>`+practiceScores().slice().reverse().map(s=>`<article>${esc(s.date)} · ${esc(s.name)} · ${s.score}% word match ${s.type?esc(s.type):''} ${s.ayah?'Ayah '+Number(s.ayah):''} ${s.sequence!=null?' / Sequence '+Number(s.sequence)+'%':''}</article>`).join('')
}
