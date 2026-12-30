// Class, teacher and admin pages. Text typed by people is marked translate="no" and always escaped.
const area=document.body.dataset.area
const root=document.getElementById('portal')
const notice=document.getElementById('notice')
const catalog=JSON.parse(document.getElementById('catalog').textContent)
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const own=s=>`<span translate="no">${esc(s)}</span>`
const say=text=>{notice.textContent=text}
const ask=text=>confirm(iqraText(text))
const field=(label,input)=>`<label>${label}${input}</label>`
const button=(label,action,data={},kind='')=>`<button type="button" class="${kind}" data-do="${action}" ${Object.entries(data).map(([k,v])=>`data-${k}="${esc(v)}"`).join(' ')}>${label}</button>`
let data=null,openClass=null,openLearner=null,query='',recorder=null

async function call(url,body){
 const response=await fetch(url,{method:body?'POST':'GET',cache:'no-store',
   headers:{Accept:'application/json','Content-Type':'application/json','X-CSRF-TOKEN':document.querySelector('meta[name=csrf-token]').content},
   body:body?JSON.stringify(body):undefined})
 if(response.status===401){location.replace('/login');throw Error('Sign in again.')}
 const result=await response.json().catch(()=>({}))
 if(!response.ok)throw Error(response.status===429?'Too many attempts. Try again in a minute.':response.status===419?'Refresh your session.':
   [403,404,422].includes(response.status)&&result.message||'Something went wrong. Try again.')
 return result
}
function task(a){
 const what=a.letter_id?`<span>Letter</span> <span lang="ar">${esc(a.glyph)}</span> ${own(a.letter)}`:`${own(a.surah)} · <span>${a.ayah_no?'Ayah '+a.ayah_no:'Whole surah'}</span>`
 return `<strong>${what}</strong>`
}
const due=a=>a.due_on?`<span class="muted">Due ${esc(a.due_on)}</span>`:''
const verdict=s=>!s.reviewed_at?'<span class="tag">Waiting for teacher</span>':s.verdict==='correct'?'<span class="tag">Correct</span>':'<span class="tag improve">Needs practice</span>'
const player=s=>s.has_recording?`<div data-player>${button('Play recording','play',{id:s.id},'plain')}</div>`:'<p class="muted">No recording</p>'

// ---- Learner ----
function classPage(){
 const {classes,assignments,submissions,feedback,application,role,name}=data
 return classes.map(c=>`<article><div class="head"><h3>${own(c.title)}</h3>${c.archived?'<span class="tag">Archived</span>':''}</div>
 <p class="muted"><span>Teacher</span>: ${own(c.teacher)}</p>
 <h4>Assignments</h4>${assignments.filter(a=>a.class_id===c.id).map(a=>{
   const tries=submissions.filter(s=>s.assignment_id===a.id)
   return `<div class="item"><div class="head">${task(a)}${due(a)}</div>
   ${a.instructions?`<p translate="no">${esc(a.instructions)}</p>`:''}
   ${a.text?`<div class="arabic" lang="ar" dir="rtl">${esc(a.text)}</div>`:''}
   ${c.archived?'':`<div class="acts">${button('Record for teacher','record',{id:a.id})}${button('Mark as done','done',{id:a.id},'plain')}
   ${a.surah_id?`<a href="/?surah=${a.surah_id}&ayah=${a.ayah_no||1}#recitation">Practise first</a>`:''}</div><div data-recorder="${a.id}" role="status"></div>`}
   ${tries.map(s=>`<div class="item"><div class="head"><span class="muted">${esc(s.submitted_at.slice(0,16))}</span>${verdict(s)}</div>
   ${s.comment?`<p translate="no">${esc(s.comment)}</p>`:''}${s.has_recording?player(s)+`<div class="acts">${button('Delete recording','unrecord',{id:s.id},'danger')}</div>`:''}</div>`).join('')}</div>`
 }).join('')||'<p class="muted">No assignments yet.</p>'}
 <h4>Teacher comments</h4>${feedback.filter(f=>f.class_id===c.id).map(f=>`<div class="item"><span class="muted">${esc(f.created_at.slice(0,10))}</span><p translate="no">${esc(f.body)}</p></div>`).join('')||'<p class="muted">No comments yet.</p>'}
 <div class="acts">${button('Leave class','leave',{id:c.id},'danger')}</div></article>`).join('')+`
 <article><h3>Join a class</h3><form data-send="join"><div class="pair">
 ${field('Class code','<input name="code" required maxlength="12" autocomplete="off">')}
 ${field('Your name for the teacher',`<input name="name" required maxlength="100" value="${esc(name)}">`)}</div>
 <label class="tick"><input type="checkbox" name="consent" required><span>I agree that this teacher can see my name and my learning progress in IQRA, including past results. Recordings are shared only when I send them.</span></label>
 <p class="muted">Recordings you send are kept for up to 90 days. You can delete them or leave the class at any time.</p>
 <div><button>Join class</button></div></form></article>
 ${role==='learner'&&application!=='pending'?`<article><h3>Are you a teacher?</h3>
 ${application==='rejected'?'<p>Your last application was not approved. You can apply again.</p>':'<p>Apply for a teacher account. An admin checks each application.</p>'}
 <details><summary>Apply</summary><form data-send="apply"><div class="pair">${field('Full name',`<input name="full_name" required maxlength="100" value="${esc(name)}">`)}
 ${field('School or institution','<input name="institution" required maxlength="150">')}</div>
 ${field('Note for the admin','<textarea name="note" maxlength="500"></textarea>')}<div><button>Send application</button></div></form></details></article>`:role==='learner'?'':
 `<p><a href="/${role}">${role==='admin'?'Open the admin page':'Open the teacher page'}</a></p>`}`
}
function stopRecorder(cancel){
 const r=recorder
 if(!r)return
 recorder=null
 r.cancelled=cancel
 clearTimeout(r.timer);clearInterval(r.tick)
 if(r.media.state!=='inactive')r.media.stop()
 r.stream.getTracks().forEach(t=>t.stop())
}
async function record(id){
 stopRecorder(true)
 document.querySelectorAll('[data-recorder]').forEach(box=>{box.textContent=''})
 const box=document.querySelector(`[data-recorder="${id}"]`)
 if(!window.isSecureContext||!window.MediaRecorder){box.textContent='This HTTP address blocks microphone access. Open IQRA on HTTPS or localhost.';return}
 let stream
 try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}
 catch{box.textContent='Allow microphone access in your browser and system settings, then try again.';return}
 if(recorder||!box.isConnected){stream.getTracks().forEach(t=>t.stop());return}
 const chunks=[],media=new MediaRecorder(stream),session=recorder={media,stream},start=Date.now()
 media.ondataavailable=e=>chunks.push(e.data)
 media.onstop=()=>{
   if(session.cancelled||!box.isConnected)return
   session.blob=new Blob(chunks,{type:media.mimeType})
   // Nothing leaves the device until the learner presses Send.
   box.innerHTML=`<audio controls src="${URL.createObjectURL(session.blob)}"></audio><div class="acts">${button('Send to teacher','sendRecording',{id})}${button('Record again','record',{id},'plain')}</div>`
   box.clip=session.blob
 }
 media.start()
 box.innerHTML=`<p>Recording… <span translate="no"><span data-time>0</span> s</span></p>${button('Stop','stop')}`
 session.tick=setInterval(()=>{box.querySelector('[data-time]').textContent=Math.floor((Date.now()-start)/1000)},500)
 session.timer=setTimeout(()=>stopRecorder(false),118000)
}

// ---- Teacher ----
function teacherPage(){
 if(openLearner)return learnerPage()
 if(openClass)return classDetail()
 return `${data.classes.map(c=>`<article><div class="head"><h3>${own(c.title)}</h3>${c.archived?'<span class="tag">Archived</span>':`<span class="code" translate="no">${esc(c.code)}</span>`}</div>
 <p class="muted"><span>${c.learners} learners</span> · <span>${c.waiting} to review</span></p>
 <div class="acts">${button('Open class','openClass',{id:c.id})}</div></article>`).join('')||'<p>Create a class, then give learners its code.</p>'}
 <article><h3>New class</h3><form data-send="newClass"><div class="pair">
 ${field('Class name','<input name="title" required maxlength="100">')}
 ${field('Your name shown to learners',`<input name="name" required maxlength="100" value="${esc(data.name)}">`)}</div><div><button>Create class</button></div></form></article>`
}
function classDetail(){
 const {learners,assignments,submissions}=openClass,c=openClass.class
 const name=id=>learners.find(l=>l.id===id)?.name
 const review=s=>{
   const a=assignments.find(x=>x.id===s.assignment_id)
   return `<div class="item"><div class="head"><strong>${own(name(s.user_id))}</strong><span class="muted">${esc(s.submitted_at.slice(0,16))}</span></div>
   <p>${task(a)}</p>${a.text?`<div class="arabic" lang="ar" dir="rtl">${esc(a.text)}</div>`:''}${player(s)}
   <form data-send="review" data-id="${s.id}">${field('Result',`<select name="verdict" required><option value="">Choose a result</option><option value="correct" ${s.verdict==='correct'?'selected':''}>Correct</option><option value="improve" ${s.verdict==='improve'?'selected':''}>Needs practice</option></select>`)}
   ${field('Comment',`<textarea name="comment" maxlength="1000">${esc(s.comment)}</textarea>`)}<div><button>Save review</button></div></form></div>`
 }
 const waiting=submissions.filter(s=>!s.reviewed_at),done=submissions.filter(s=>s.reviewed_at)
 return `${button('← All classes','back',{},'plain')}
 <article><div class="head"><h3>${own(c.title)}</h3>${c.archived?'<span class="tag">Archived</span>':`<span class="code" translate="no">${esc(c.code)}</span>`}</div>
 <p class="muted">Learners join from My class with this code.</p>
 <div class="acts">${c.archived?button('Restore class','classAction',{act:'restore'},'plain'):button('New code','classAction',{act:'new-code'},'plain')+button('Archive class','classAction',{act:'archive'},'danger')}</div></article>
 <article><h3>To review</h3>${waiting.map(review).join('')||'<p class="muted">Nothing to review.</p>'}
 ${done.length?`<details><summary>Reviewed</summary>${done.map(review).join('')}</details>`:''}</article>
 <article><h3>Learners</h3>${learners.length?`<div class="scroll"><table><thead><tr><th>Name</th><th>Last active</th><th>Active days (7)</th><th>Ayat memorised</th><th>Checks</th><th></th></tr></thead>
 <tbody>${learners.map(l=>`<tr><td>${own(l.name)}</td><td>${esc(l.last_active||'–')}</td><td>${l.days}</td><td>${l.memorized}</td><td>${l.checks}</td><td>${button('View','openLearner',{id:l.id},'plain')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">No learners yet.</p>'}</article>
 <article><h3>Assignments</h3>${assignments.map(a=>`<div class="item"><div class="head">${task(a)}${due(a)}</div>${a.instructions?`<p translate="no">${esc(a.instructions)}</p>`:''}
 <p class="muted">Submitted by ${new Set(submissions.filter(s=>s.assignment_id===a.id).map(s=>s.user_id)).size} of ${learners.length}</p>
 ${button('Delete assignment','dropAssignment',{id:a.id},'danger')}</div>`).join('')||'<p class="muted">No assignments yet.</p>'}
 ${c.archived?'':`<h4>New assignment</h4><form data-send="assign"><div class="pair">
 ${field('Type','<select name="type"><option value="surah">Surah or ayah</option><option value="letter">Letter</option></select>')}
 ${field('Surah',`<select name="surah_id">${catalog.surahs.map(s=>`<option translate="no" value="${s.id}">${s.id}. ${esc(s.name)}</option>`).join('')}</select>`)}
 ${field('Ayah','<select name="ayah_no"></select>')}
 ${field('Letter',`<select name="letter_id">${catalog.letters.map(l=>`<option translate="no" value="${l.id}">${esc(l.glyph)} ${esc(l.name)}</option>`).join('')}</select>`)}
 ${field('Due date','<input type="date" name="due_on">')}</div>
 ${field('Instructions','<textarea name="instructions" maxlength="500"></textarea>')}<div><button>Give assignment</button></div></form>`}</article>`
}
function assignmentFields(){
 const form=document.querySelector('[data-send=assign]')
 if(!form)return
 const letter=form.type.value==='letter'
 for(const name of ['surah_id','ayah_no'])form[name].parentElement.hidden=letter
 form.letter_id.parentElement.hidden=!letter
 if(form.dataset.surah!==form.surah_id.value){
   form.dataset.surah=form.surah_id.value
   form.ayah_no.innerHTML='<option value="">Whole surah</option>'+Array.from({length:catalog.surahs.find(s=>s.id===+form.surah_id.value).ayah_count},(_,i)=>`<option value="${i+1}">Ayah ${i+1}</option>`).join('')
 }
}
function learnerPage(){
 const l=openLearner
 return `${button('← Back to class','backLearner',{},'plain')}
 <article><h3>${own(l.name)}</h3><div class="facts">
 ${[[l.lessons,'Lessons done'],[l.memorized,'Ayat memorised'],[l.reviews_due,'Reviews due'],[l.quiz_correct+' / '+l.quiz_total,'Quiz answers correct']].map(([n,t])=>`<div><b>${n}</b><span>${t}</span></div>`).join('')}</div>
 <h4>Letters to listen to</h4>${l.letters.length?`<p>${l.letters.map(x=>`<span lang="ar">${esc(x.glyph)}</span> ${own(x.name+' ('+x.n+')')}`).join(' · ')}</p>`:'<p class="muted">None recorded.</p>'}
 <p class="muted">From the experimental letter check. It can be wrong: listen before you decide.</p>
 <h4>Words to review</h4>${l.words.length?`<p>${l.words.map(x=>`<span lang="ar">${esc(x.word)}</span> <span translate="no">(${x.n})</span>`).join(' · ')}</p>`:'<p class="muted">None recorded.</p>'}
 <h4>Recent checks</h4>${l.recent.length?`<div class="scroll"><table><thead><tr><th>Date</th><th>Surah</th><th>Ayah</th><th>Word match</th></tr></thead><tbody>${l.recent.map(r=>`<tr><td>${esc(r.attempted_on||'–')}</td><td>${own(r.surah)}</td><td>${r.ayah_no??'–'}</td><td>${r.word_score}%</td></tr>`).join('')}</tbody></table></div><p class="muted">Word match compares words only. It is not a tajwid or pronunciation score.</p>`:'<p class="muted">None recorded.</p>'}</article>
 <article><h3>Comments</h3><form data-send="feedback">${field('New comment','<textarea name="body" required maxlength="1000"></textarea>')}<div><button>Send comment</button></div></form>
 ${l.feedback.map(f=>`<div class="item"><span class="muted">${esc(f.created_at.slice(0,10))}</span><p translate="no">${esc(f.body)}</p></div>`).join('')}</article>
 ${button('Remove from class','removeLearner',{},'danger')}`
}

// ---- Admin ----
const roleNames={learner:'Learner',teacher:'Teacher',admin:'Admin'}
function adminPage(){
 const {counts,applications,users,classes,log,me}=data
 return `<div class="facts">${[[counts.learners,'Learners'],[counts.teachers,'Teachers'],[counts.classes,'Active classes'],[applications.length,'Applications']].map(([n,t])=>`<div><b>${n}</b><span>${t}</span></div>`).join('')}</div>
 <article><h3>Teacher applications</h3>${applications.map(a=>`<div class="item"><div class="head"><strong>${own(a.full_name)}</strong><span class="muted">${esc(a.applied_at.slice(0,10))}</span></div>
 <p translate="no">${esc(a.institution)}\n${esc(a.email)}${a.note?'\n'+esc(a.note):''}</p>
 <div class="acts">${button('Approve','decide',{id:a.user_id,to:'approved'})}${button('Reject','decide',{id:a.user_id,to:'rejected'},'danger')}</div></div>`).join('')||'<p class="muted">No applications waiting.</p>'}</article>
 <article><h3>Accounts</h3><form data-send="search">${field('Search by email or name',`<input name="q" type="search" maxlength="100" value="${esc(query)}">`)}<div><button>Search</button></div></form>
 <div class="scroll"><table><thead><tr><th>Email</th><th>Name</th><th>Role</th></tr></thead><tbody>${users.map(u=>`<tr><td>${own(u.email)}</td><td>${own(u.full_name||'–')}</td>
 <td>${u.id===me?`<span>${roleNames[u.role]}</span>`:`<select aria-label="Role" data-role="${u.id}" data-now="${u.role}">${Object.entries(roleNames).map(([k,t])=>`<option value="${k}" ${k===u.role?'selected':''}>${t}</option>`).join('')}</select>`}</td></tr>`).join('')}</tbody></table></div>
 <p class="muted">Up to 50 accounts are listed. Search to find others.</p></article>
 <article><h3>Classes</h3>${classes.length?`<div class="scroll"><table><thead><tr><th>Class</th><th>Teacher</th><th>Learners</th><th></th></tr></thead><tbody>${classes.map(c=>`<tr><td>${own(c.title)}</td><td>${own(c.teacher||c.email)}</td><td>${c.learners}</td>
 <td>${button(c.archived?'Restore class':'Archive class','adminArchive',{id:c.id,to:c.archived?0:1},'plain')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">No classes yet.</p>'}</article>
 <article><h3>Admin activity</h3>${log.map(l=>`<div class="item"><span>${esc(l.action)}</span> · ${own(l.target)}<p class="muted" translate="no">${esc(l.created_at.slice(0,16))} · ${esc(l.actor||'–')}</p></div>`).join('')||'<p class="muted">No activity yet.</p>'}</article>`
}

// ---- Loading and actions ----
function draw(){
 stopRecorder(true)
 root.innerHTML=(area==='class'?()=>(data.application==='pending'?'<article><strong>Your teacher application is waiting for an admin.</strong><p>Your teacher page opens after approval. You can use IQRA as a student while you wait.</p></article>':'')+classPage():area==='teacher'?teacherPage:adminPage)()
 assignmentFields()
}
async function load(){
 data=await call(`/${area}/data`+(query?'?q='+encodeURIComponent(query):''))
 if(openClass)openClass=await call('/teacher/classes/'+openClass.class.id)
 if(openLearner)openLearner=await call(learnerUrl())
 draw()
}
const classUrl=()=>'/teacher/classes/'+openClass.class.id
const learnerUrl=()=>classUrl()+'/learners/'+openLearner.id
async function change(url,body,message){
 await call(url,body)
 await load()
 say(message)
}
const actions={
 record:d=>record(d.id),
 stop:()=>stopRecorder(false),
 sendRecording:async d=>change('/class/submit',{assignment:+d.id,pcm:await encodeClip(document.querySelector(`[data-recorder="${d.id}"]`).clip,120)},'Sent to your teacher.'),
 done:d=>change('/class/submit',{assignment:+d.id},'Marked as done.'),
 unrecord:d=>ask('Delete this recording?')&&change(`/class/recordings/${d.id}/delete`,{},'Recording deleted.'),
 leave:d=>ask('Leave this class? Your recordings, submissions and comments for it will be deleted.')&&change('/class/leave',{class:+d.id},'You left the class.'),
 play:async(d,control)=>{
   const response=await fetch(`/${area}/recordings/${d.id}`,{cache:'no-store'})
   if(!response.ok)throw Error('Recording no longer available.')
   const audio=document.createElement('audio')
   audio.controls=true
   audio.src=URL.createObjectURL(await response.blob())
   control.replaceWith(audio)
   audio.play().catch(()=>{})
 },
 openClass:async d=>{openClass=await call('/teacher/classes/'+d.id);draw();scrollTo(0,0)},
 back:()=>{openClass=null;return load()},
 openLearner:async d=>{openLearner=await call(classUrl()+'/learners/'+d.id);draw();scrollTo(0,0)},
 backLearner:()=>{openLearner=null;return load()},
 classAction:d=>(d.act==='restore'||ask(d.act==='archive'?'Archive this class? Learners can no longer send work.':'Make a new code? The old code stops working.'))&&change(classUrl()+'/update',{action:d.act},'Saved.'),
 dropAssignment:d=>ask('Delete this assignment and all work sent for it?')&&change(`/teacher/assignments/${d.id}/delete`,{},'Assignment deleted.'),
 removeLearner:async()=>{
   if(!ask('Remove this learner? Their recordings, submissions and comments for this class will be deleted.'))return
   const url=learnerUrl()+'/remove'
   await call(url,{})
   openLearner=null
   await load()
   say('Learner removed.')
 },
 decide:d=>ask(d.to==='approved'?'Approve this teacher?':'Reject this application?')&&change('/admin/applications/'+d.id,{decision:d.to},'Saved.'),
 adminArchive:d=>ask(+d.to?'Archive this class? Learners can no longer send work.':'Restore this class?')&&change(`/admin/classes/${d.id}/archive`,{archived:!!+d.to},'Saved.'),
 signOut:async()=>{
   // Same rule as the learning app: never drop progress that has not reached the server.
   const active=localStorage.getItem('iqra-active'),key='iqra-cache-'+active
   if(JSON.parse(localStorage.getItem(key)||'{}').dirty)throw Error('Open the learning app first so your progress can finish saving.')
   await call('/account/logout',{})
   if(active)localStorage.removeItem(key)
   localStorage.removeItem('iqra-active')
   location.replace('/login')
 }
}
const sends={
 join:f=>change('/class/join',{...f,consent:true},'You joined the class.'),
 apply:f=>change('/class/apply',f,'Application sent.'),
 newClass:f=>change('/teacher/classes',f,'Class created.'),
 assign:f=>change(classUrl()+'/assignments',{...(f.type==='letter'?{letter_id:+f.letter_id}:{surah_id:+f.surah_id,ayah_no:+f.ayah_no||null}),instructions:f.instructions,due_on:f.due_on||null},'Assignment given.'),
 review:(f,d)=>change(`/teacher/submissions/${d.id}/review`,f,'Review saved.'),
 feedback:f=>change(learnerUrl()+'/feedback',f,'Comment sent.'),
 search:f=>{query=f.q.trim();return load()}
}
async function run(control,job){
 if(control)control.disabled=true
 say('')
 try{await job()}catch(error){say(error.message)}
 finally{if(control)control.disabled=false}
}
document.addEventListener('click',event=>{
 const control=event.target.closest('[data-do]')
 if(control)run(control,()=>actions[control.dataset.do](control.dataset,control))
})
document.addEventListener('submit',event=>{
 const form=event.target
 if(!form.dataset.send)return
 event.preventDefault()
 run(form.querySelector('button'),()=>sends[form.dataset.send](Object.fromEntries(new FormData(form)),form.dataset))
})
document.addEventListener('change',event=>{
 const select=event.target
 if(select.closest('[data-send=assign]'))assignmentFields()
 if(select.dataset.role){
   if(ask('Change this account’s role?'))run(select,()=>change(`/admin/users/${select.dataset.role}/role`,{role:select.value},'Role changed.'))
   else select.value=select.dataset.now
 }
})
window.addEventListener('pagehide',()=>stopRecorder(true))
run(null,load)
