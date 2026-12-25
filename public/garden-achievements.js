function landscape(){
 const count=get('collection',[]).length
 const items=get('collection',[]).map(i=>prizes[+i]).join(' ')
 return `<details class="decor"><summary>Garden collection · ${count}/12</summary><p>${items||'Complete the daily quiz to unlock decorations.'}</p>
 ${['Meadow','Sunset','Lagoon'].map((title,i)=>`<button ${count<i*2?'disabled':''} onclick="save('landscape',${i});go(page)">${title} ${count<i*2?'· '+2*i+' items':''}</button>`).join('')}
 <button onclick="go('Progress')">Milestones</button></details>`
}
function skyWeather(){
 const hour=new Date().getHours()
 const pattern=(dailyIndex()+Math.floor(hour/4))%3
 const tint=hour>=18||hour<7?'#e68a56':'#ffe6a6'
 return `<circle cx="305" cy="80" r="48" fill="${tint}" opacity=".28"/>
 ${pattern?'<path class="cloudDrift" fill="#fff" opacity=".42" d="M235 107a18 18 0 0 1 18-24a26 26 0 0 1 49 4a17 17 0 0 1 18 20Z"/>':''}
 ${pattern===2?'<path class="shower" stroke="#d3e6ef" stroke-width="2" d="M245 112l-4 9m20-12-4 9m16 0-4 9m19-18-4 9m20-5-4 9"/>':''}`
}
function gardenAchievements(){
 const unlocked=badges(journey()).filter(b=>b[3]).map(b=>b[1])
 notify(unlocked.length?'Unlocked · '+unlocked.join(' · '):'Mark your first ayah as read to unlock First step.')
}
