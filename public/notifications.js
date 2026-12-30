// The notification bell. Texts are English keys translated by language.js; names stay as typed.
;(()=>{
const box=document.querySelector('[data-bell]')
if(!box)return
const texts={
 assignment:'New assignment',material:'New learning material',updated:'Your teacher changed a task',due_soon:'Work due by tomorrow',overdue:'Work past its due date',review_correct:'Your work was reviewed: Correct',review_improve:'Your work was reviewed: Needs practice',
 comment:'New comment from your teacher',removed:'You were removed from a class',class_archived:'Class archived',class_restored:'Class restored',
 joined:'A learner joined your class',left:'A learner left your class',submitted:'New work to review',
 application:'New teacher application',approved:'Your teacher application was approved',rejected:'Your teacher application was not approved',
 role_general:'Your account is now a general account',role_learner:'Your account is now a student account',role_teacher:'Your account is now a teacher account',role_admin:'Your account is now an admin account'
}
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const bell='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4M12 3v2"/></svg>'
let items=[],unread=0,open=false,shown=''
async function request(url,body){
 const response=await fetch(url,{method:body?'POST':'GET',cache:'no-store',keepalive:!!body,
   headers:{Accept:'application/json','Content-Type':'application/json','X-CSRF-TOKEN':document.querySelector('meta[name=csrf-token]').content},body:body?JSON.stringify(body):undefined})
 if(!response.ok)throw Error()
 return response.json()
}
function draw(){
 const state=JSON.stringify([items,unread,open])
 if(state===shown)return // keep focus and scroll when nothing changed
 shown=state
 box.innerHTML=`<button type="button" class="bell" aria-expanded="${open}" aria-label="${unread?`Notifications, ${unread} unread`:'Notifications'}">${bell}${unread?`<b translate="no">${unread>99?'99+':unread}</b>`:''}</button>
 ${open?`<div class="bellPanel" role="region" aria-label="Notifications"><div class="bellHead"><strong>Notifications</strong>${unread?'<button type="button" data-all>Mark all as read</button>':''}</div>
 ${items.map(n=>`<button type="button" class="note ${n.read_at?'':'new'}" data-note="${n.id}"><span>${texts[n.kind]||'Notification'}</span>${n.subject?`<span translate="no">${safe(n.subject)}</span>`:''}<time translate="no">${safe(n.created_at.slice(0,16))}</time></button>`).join('')||'<p>No notifications yet.</p>'}</div>`:''}`
}
async function refresh(){
 // Signed out or offline: leave the bell as it is and try again later.
 try{({items,unread}=await request('/notifications'));draw()}catch{}
}
function toggle(next){
 open=next
 draw()
 box.querySelector('.bell')?.focus()
 if(open)refresh()
}
box.addEventListener('click',async event=>{
 if(event.target.closest('.bell'))return toggle(!open)
 if(event.target.closest('[data-all]')){
   try{await request('/notifications/read',{})}catch{}
   await refresh()
   return box.querySelector('.bell')?.focus()
 }
 const note=items.find(n=>n.id===+event.target.closest('[data-note]')?.dataset.note)
 if(!note)return
 try{if(!note.read_at)await request('/notifications/read',{id:note.id})}catch{}
 open=false
 const target=new URL(note.link||location.href,location.origin)
 if(target.origin!==location.origin)return
 if(target.pathname===location.pathname&&target.hash===location.hash)location.reload()
 else location.href=target.href
 refresh()
})
document.addEventListener('click',event=>{if(open&&!event.composedPath().includes(box)){open=false;draw()}})
document.addEventListener('keydown',event=>{if(open&&event.key==='Escape')toggle(false)})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
setInterval(()=>{if(!document.hidden)refresh()},60000)
refresh()
})()
