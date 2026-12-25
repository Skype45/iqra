const purposes=['Read consistently','Memorise surahs','Improve recitation','Explore meanings','Complete 23 surahs']
function goal(){
 const saved=get('goal',{target:10,focus:0})
 return {...saved,target:Math.min(164,saved.target)}
}
function setupGoal(){
 const {target,focus}=goal()
 return `<article class="hub"><h3>What brings you to IQRA?</h3>
 <form onsubmit="event.preventDefault();setGoal()">
 <select id="purpose" aria-label="Purpose">${purposes.map((p,i)=>`<option value="${i}" ${focus===i?'selected':''}>${p}</option>`).join('')}</select>
 <select aria-label="Daily commitment" onchange="$('target').readOnly=!!this.value;if(this.value)$('target').value=this.value;else $('target').focus()">
 ${[[3,'Relaxed'],[10,'Consistent'],[20,'Dedicated'],['','Custom']].map(([k,t])=>`<option value="${k}" ${k===target||(!k&&![3,10,20].includes(target))?'selected':''}>${t}</option>`).join('')}</select>
 <label><input id="target" type="number" value="${+target}" required min="1" max="164" ${[3,10,20].includes(target)?'readonly':''}> ayat daily</label>
 <button>Save goal</button></form></article>`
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
