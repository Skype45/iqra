const purposes=['Read consistently','Memorise surahs','Improve recitation','Explore meanings','Complete 23 surahs']
function goal(){
 const saved=get('goal',{target:10,focus:0})
 return {...saved,target:Math.min(164,saved.target)}
}
function setupGoal(onHome=false){
 const {target,focus}=goal()
 const title='What brings you to IQRA?'
 const form=`
 <form onsubmit="event.preventDefault();setGoal()">
 <select id="purpose" aria-label="Purpose">${purposes.map((p,i)=>`<option value="${i}" ${focus===i?'selected':''}>${p}</option>`).join('')}</select>
 <select aria-label="Daily commitment" onchange="$('target').readOnly=!!this.value;if(this.value)$('target').value=this.value;else $('target').focus()">
 ${[[3,'Relaxed'],[10,'Consistent'],[20,'Dedicated'],['','Custom']].map(([k,t])=>`<option value="${k}" ${k===target||(!k&&![3,10,20].includes(target))?'selected':''}>${t}</option>`).join('')}</select>
 <label><input id="target" type="number" value="${+target}" required min="1" max="164" ${[3,10,20].includes(target)?'readonly':''}> ayat daily</label>
 <button>Save goal</button></form>`
 if(onHome)return `<details class="goalSetup" ${globalThis.matchMedia?.('(min-width:1100px)').matches?'open':''}><summary>${title}</summary>${form}</details>`
 return `<article class="hub"><h3>${title}</h3>${form}</article>`
}
function setGoal(){
 const target=+$('target').value
 save('goal',{target,focus:+$('purpose').value})
 const j=journey(),d=j.log[day()]
 if(d && !done(d) && d.read.filter(practiceKey).length< (d.target||10)){
   d.target=target
   save('journeyV1',j)
 }
 go('Home')
 notify('Goal saved. Completed reading goals stay locked for today.')
}
