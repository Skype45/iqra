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
let data=null,openClass=null,openLearner=null,filter={q:'',role:''},recorder=null,loads=0,editing=null

async function call(url,body){
 const response=await fetch(url,{method:body?'POST':'GET',cache:'no-store',
   headers:{Accept:'application/json',...(body instanceof FormData?{}:{'Content-Type':'application/json'}),'X-CSRF-TOKEN':document.querySelector('meta[name=csrf-token]').content},
   body:body instanceof FormData?body:body?JSON.stringify(body):undefined})
 if(response.status===401){location.replace('/login');throw Error('Sign in again.')}
 const result=await response.json().catch(()=>({}))
 if(!response.ok)throw Error(response.status===429?'Too many attempts. Try again in a minute.':response.status===419?'Refresh your session.':
   [403,404,422].includes(response.status)&&result.message||'Something went wrong. Try again.')
 return result
}
function task(a){
 const what=a.title?own(a.title):a.letter_id?`<span>Letter</span> <span lang="ar">${esc(a.glyph)}</span> ${own(a.letter)}`:`${own(a.surah)} · <span>${a.ayah_no?'Ayah '+a.ayah_no:'Whole surah'}</span>`
 return `<strong>${what}</strong>`
}
const due=a=>a.due_on?`<span class="due">Due ${esc(a.due_on)}</span>`:''
const verdict=s=>!s.reviewed_at?'<span class="tag">Waiting for teacher</span>':s.verdict==='correct'?'<span class="tag">Correct</span>':'<span class="tag improve">Needs practice</span>'
const player=s=>`${s.has_recording?`<div data-player>${button('Play recording','play',{id:s.id},'plain')}</div>`:''}${s.has_file?fileLink('answer',s):''}`
const fileLink=(kind,row)=>`<a class="go plain file" href="/${area}/files/${kind}/${row.id}" download><span>Download</span> ${own(row.file_name)}</a>`
const linkHost=url=>{try{return new URL(url).host}catch{return url}}
const FILES='.pdf,.doc,.docx,.jpg,.jpeg,.png'
// The teacher's announcement, file and tutorial link.
const material=a=>`${a.instructions?`<p translate="no" class="words">${esc(a.instructions)}</p>`:''}${a.has_file||a.link?`<div class="acts">${a.has_file?fileLink('task',a):''}
 ${a.link?`<a class="go plain file" href="${esc(a.link)}" target="_blank" rel="noopener noreferrer"><span>Open link</span> ${own(linkHost(a.link))}</a>`:''}</div>`:''}`
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kuala_Lumpur'})
const late=(a,s)=>a.due_on&&s.submitted_at.slice(0,10)>a.due_on?' <span class="tag improve">Late</span>':''

// ---- Learner ----
function classPage(){
 const {classes,assignments,submissions,feedback,application,role,name}=data
 if(role==='general')return `<article><h3>You are learning on your own</h3><p>No teacher can see your progress. All lessons, Hafazan, Check and quizzes work as usual.</p>
 <h4>Want to learn with a teacher?</h4><p>Switch to a student account to join a class. Your progress is kept, and nothing is shared until you join a class and agree.</p>
 <div class="acts">${button('Switch to a student account','switchAccount',{to:'learner'})}<a href="/">Back to learning</a></div></article>`
 const tries=a=>submissions.filter(s=>s.assignment_id===a.id) // newest first
 const item=(a,c)=>{
   const sent=tries(a),overdue=a.must_do&&!sent.length&&a.due_on&&a.due_on<today()
   return `<div class="item taskCard ${a.must_do?'required':'readingOnly'}" id="task-${a.id}"><div class="head">${task(a)}<span>${overdue?'<span class="tag improve">Overdue</span> ':''}${due(a)}</span></div>
   ${material(a)}${a.text?`<div class="arabic" lang="ar" dir="rtl">${esc(a.text)}</div>`:''}
   ${c.archived||!a.must_do?'':`<div class="acts">${a.surah_id||a.letter_id?button('Record for teacher','record',{id:a.id}):''}
   ${a.surah_id?`<a href="/?surah=${a.surah_id}&ayah=${a.ayah_no||1}#recitation">Practise first</a>`:''}</div>
   <details class="answer" ${a.surah_id||a.letter_id||sent.length?'':'open'}><summary>${a.surah_id||a.letter_id?'Other ways to answer':'Your answer'}</summary>
   <form data-send="sendFile" data-id="${a.id}">${field('Word, PDF or picture, up to 10 MB',`<input type="file" name="file" required accept="${FILES}">`)}<div class="acts"><button>Send file</button>
   ${a.surah_id||a.letter_id?'':button('Record for teacher','record',{id:a.id},'plain')}${button('Mark as done','done',{id:a.id},'plain')}</div></form></details><div data-recorder="${a.id}" role="status"></div>`}
   ${sent.map(s=>`<div class="item"><div class="head"><span class="muted">${esc(s.submitted_at.slice(0,16))}</span><span>${verdict(s)}${late(a,s)}</span></div>
   ${s.comment?`<p translate="no">${esc(s.comment)}</p>`:''}${s.has_recording||s.has_file?`<div class="acts">${player(s)}${button(s.has_file?'Delete file':'Delete recording','unrecord',{id:s.id},'danger')}</div>`:''}</div>`).join('')}</div>`
 }
 const group=(title,list,c)=>list.length?`<h4 class="taskGroup"><span>${title}</span><b>${list.length}</b></h4>${list.map(a=>item(a,c)).join('')}`:''
 return classes.map(c=>{
 const mine=assignments.filter(a=>a.class_id===c.id),open=a=>a.must_do&&(!tries(a).length||tries(a)[0].verdict==='improve')
 const byDue=(x,y)=>(x.due_on||'9999').localeCompare(y.due_on||'9999')
 return `<article><div class="head"><h3>${own(c.title)}</h3>${c.archived?'<span class="tag">Archived</span>':''}</div>
 <p class="muted"><span>Teacher</span>: ${own(c.teacher)}</p>
 ${group('To do',mine.filter(open).sort(byDue),c)}${group('Learning materials',mine.filter(a=>!a.must_do),c)}${group('Sent',mine.filter(a=>a.must_do&&!open(a)),c)}
 ${mine.length?'':'<p class="muted">Nothing from your teacher yet.</p>'}
 <h4>Teacher comments</h4>${feedback.filter(f=>f.class_id===c.id).map(f=>`<div class="item"><span class="muted">${esc(f.created_at.slice(0,10))}</span><p translate="no">${esc(f.body)}</p></div>`).join('')||'<p class="muted">No comments yet.</p>'}
 <div class="acts">${button('Leave class','leave',{id:c.id},'danger')}</div></article>`}).join('')+`
 <article><h3>Join a class</h3><form data-send="join"><div class="pair">
 ${field('Class code','<input name="code" required maxlength="12" autocomplete="off">')}
 ${field('Your name for the teacher',`<input name="name" required maxlength="100" value="${esc(name)}">`)}</div>
 <label class="tick"><input type="checkbox" name="consent" required><span>I agree that this teacher can see my name and my learning progress in IQRA, including past results. Recordings and files are shared only when I send them.</span></label>
 <p class="muted">Recordings and files you send are kept for up to 90 days. You can delete them or leave the class at any time.</p>
 <div><button>Join class</button></div></form></article>
 ${role==='learner'&&!classes.length?`<article><h3>Prefer to learn on your own?</h3><p>A general account has every lesson but no classes or teacher.</p>${button('Switch to a general account','switchAccount',{to:'general'},'plain')}</article>`:''}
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

// ---- Sections: the address keeps the open section, so Back and refresh work ----
const route=()=>{const [name='',id,part='']=location.hash.slice(1).split('/');return {name,id:+id,part}}
const sections=(label,items,current)=>`<div class="sections" role="navigation" aria-label="${label}">${items.map(([href,text,count])=>
 `<a href="#${href}" ${href===current?'aria-current="page"':''}><span>${text}</span>${count?`<b translate="no">${count}</b>`:''}</a>`).join('')}</div>`
const back=(href,text)=>`<a class="backLink" href="#${href}">${text}</a>`
const empty=text=>`<p class="muted">${text}</p>`

// ---- Teacher ----
function teacherPage(){
 if(openLearner)return learnerPage()
 if(openClass)return classDetail()
 const {classes,name}=data,active=classes.filter(c=>!c.archived),archived=classes.filter(c=>c.archived)
 const card=c=>`<article><div class="head"><h3>${own(c.title)}</h3>${c.archived?'<span class="tag">Archived</span>':c.waiting?`<span class="tag improve">${c.waiting} to review</span>`:''}</div>
 <p class="muted"><span>${c.learners} learners</span>${c.archived?'':` · <span>Class code</span> <b translate="no">${esc(c.code)}</b>`}</p>
 <div class="acts">${c.waiting?`<a class="go" href="#class/${c.id}/review">Review work</a>`:''}<a class="go plain" href="#class/${c.id}">Open class</a></div></article>`
 const form=`<form data-send="newClass"><div class="pair">
 ${field('Class name','<input name="title" required maxlength="100">')}
 ${field('Your name shown to learners',`<input name="name" required maxlength="100" value="${esc(name)}">`)}</div><div><button>Create class</button></div></form>`
 return `${active.length?`<h3>My classes</h3><div class="cards">${active.map(card).join('')}</div>`:''}
 <article>${active.length?`<details><summary>New class</summary>${form}</details>`:`<h3>Create your first class</h3><p>You will get a code to give your learners.</p>${form}`}</article>
 ${archived.length?`<details><summary>Archived classes</summary><div class="cards">${archived.map(card).join('')}</div></details>`:''}`
}
function classPart(){
 const {learners,submissions}=openClass,part=route().part
 if(['review','learners','assignments','settings'].includes(part))return part
 return submissions.some(s=>!s.reviewed_at)?'review':learners.length?'assignments':'learners'
}
function classDetail(){
 const {learners,assignments,submissions}=openClass,c=openClass.class,part=classPart(),base='class/'+c.id+'/'
 const waiting=submissions.filter(s=>!s.reviewed_at),done=submissions.filter(s=>s.reviewed_at)
 const steps=[[learners.length,'Give learners the class code'],[assignments.length,'Share material or give the first task'],[done.length,'Review the work they send']]
 return `${back('','← All classes')}
 <article><div class="head"><h3>${own(c.title)}</h3>${c.archived?'<span class="tag">Archived</span>':`<div class="codeBox"><span class="muted">Class code</span> <span class="code" translate="no">${esc(c.code)}</span>${button('Copy code','copyCode',{code:c.code},'plain')}</div>`}</div>
 ${c.archived||steps.every(([ok])=>ok)?'':`<ol class="steps">${steps.map(([ok,text])=>`<li class="${ok?'done':''}"><span>${text}</span>${ok?' <span class="tag">Done</span>':''}</li>`).join('')}</ol>`}</article>
 ${sections('Class sections',[[base+'review','To review',waiting.length],[base+'learners','Learners',learners.length],[base+'assignments','Materials and tasks',assignments.length],[base+'settings','Settings']],base+part)}
 ${{review:()=>reviewPart(waiting,done),learners:learnersPart,assignments:assignmentsPart,settings:settingsPart}[part]()}`
}
function reviewPart(waiting,done){
 const {learners,assignments}=openClass
 const item=s=>{
   const a=assignments.find(x=>x.id===s.assignment_id)
   return `<article><div class="head"><h3>${own(learners.find(l=>l.id===s.user_id)?.name)}</h3><span class="muted">${esc(s.submitted_at.slice(0,16))}</span></div>
   <p>${task(a)} ${s.reviewed_at?verdict(s):''}${late(a,s)}</p>${a.text?`<div class="arabic" lang="ar" dir="rtl">${esc(a.text)}</div>`:''}
   ${s.has_recording||s.has_file?`<div class="acts">${player(s)}</div>`:empty('Marked as done without a recording or file.')}
   <form data-send="review" data-id="${s.id}">${field('Comment (optional)',`<textarea name="comment" maxlength="1000">${esc(s.comment)}</textarea>`)}
   <div class="acts"><button name="verdict" value="correct">✓ <span>Correct</span></button><button class="plain" name="verdict" value="improve">↻ <span>Needs practice</span></button></div></form></article>`
 }
 return `<p class="muted">Listen to the recording or open the file, then choose a result. The learner sees it with your comment.</p>
 ${waiting.map(item).join('')||'<article><strong>Nothing to review.</strong><p class="muted">New work from learners appears here.</p></article>'}
 ${done.length?`<details><summary>Already reviewed (${done.length})</summary>${done.map(item).join('')}</details>`:''}`
}
function learnersPart(){
 const {learners}=openClass,c=openClass.class
 return `<article>${learners.length?`<p class="muted">Choose a learner to see their progress or write a comment.</p>
 <div class="scroll"><table class="wide"><thead><tr><th>Name</th><th>Last active</th><th>Active days (7)</th><th>Ayat memorised</th><th>Checks</th></tr></thead>
 <tbody>${learners.map(l=>`<tr><td><a href="#class/${c.id}/learner-${l.id}">${own(l.name)}</a></td><td>${esc(l.last_active||'–')} ${l.days?'':'<span class="tag improve">Not active this week</span>'}</td><td>${l.days}</td><td>${l.memorized}</td><td>${l.checks}</td></tr>`).join('')}</tbody></table></div>`:
 `<strong>No learners yet.</strong><ol class="steps"><li>Give learners the class code above.</li><li>They sign in to IQRA and open My class.</li><li>They enter the code and agree to share their progress.</li></ol>`}</article>`
}
// One form for a new task and for editing. locked: somebody has answered, so the recitation stays as it is.
function taskForm(a=null,locked=false){
 const type=!a||a.title?'own':a.surah_id?'surah':'letter',pick=(now,value)=>now===value?'selected':''
 return `<form data-send="${a?'editTask':'assign'}" data-task ${a?`data-id="${a.id}" data-ayah="${a.ayah_no||''}"`:''} ${locked?'data-locked':''}>
 ${a?`<input type="hidden" name="type" value="${type}">`:field('What do you want to share?','<select name="type"><option value="own">Own material or exercise</option><option value="surah">Recite a surah or ayah</option><option value="letter">Pronounce a letter</option></select>')}
 ${field('Title',`<input name="title" maxlength="150" value="${esc(a?.title)}">`)}
 <div class="pair">${field('Surah',`<select name="surah_id">${catalog.surahs.map(s=>`<option translate="no" value="${s.id}" ${pick(a?.surah_id,s.id)}>${s.id}. ${esc(s.name)}</option>`).join('')}</select>`)}
 ${field('Ayah','<select name="ayah_no"></select>')}
 ${field('Letter',`<select name="letter_id">${catalog.letters.map(l=>`<option translate="no" value="${l.id}" ${pick(a?.letter_id,l.id)}>${esc(l.glyph)} ${esc(l.name)}</option>`).join('')}</select>`)}</div>
 ${locked&&type!=='own'?empty('Students have already answered. The surah, ayah or letter cannot change.'):''}
 ${field('Announcement or instructions (optional)',`<textarea name="instructions" maxlength="2000">${esc(a?.instructions)}</textarea>`)}
 <div class="pair">${field(a?.has_file?'Replace the file: Word, PDF or picture, up to 10 MB':'File (optional): Word, PDF or picture, up to 10 MB',`<input type="file" name="file" accept="${FILES}">`)}
 ${field('Tutorial link (optional)',`<input type="url" name="link" maxlength="500" placeholder="https://" value="${esc(a?.link)}">`)}</div>
 ${a?.has_file?`<label class="tick"><input type="checkbox" name="remove_file" value="1"><span><span>Remove the current file</span>: ${own(a.file_name)}</span></label>`:''}
 <label class="tick"><input type="checkbox" name="must_do" value="1" ${!a||a.must_do?'checked':''}><span>Students must complete this and send an answer</span></label>
 ${field('Due date (optional)',`<input type="date" name="due_on" min="${a?.due_on&&a.due_on<today()?a.due_on:today()}" value="${esc(a?.due_on)}">`)}
 ${a?`<label class="tick"><input type="checkbox" name="notify" value="1" checked><span>Tell students about this change</span></label>
 <div class="acts"><button>Save changes</button>${button('Cancel','cancelEdit',{},'plain')}</div>`:'<div><button>Share with class</button></div>'}</form>`
}
function assignmentsPart(){
 const {learners,assignments,submissions}=openClass,c=openClass.class
 return `${c.archived?'':`<article class="composer"><details ${assignments.length?'':'open'}><summary>New material or task</summary><p class="muted">Every learner in this class receives it and gets a notification.</p>${taskForm()}</details></article>`}
 ${assignments.map(a=>{
   const sent=new Set(submissions.filter(s=>s.assignment_id===a.id).map(s=>s.user_id)),missing=learners.filter(l=>!sent.has(l.id))
   if(editing===a.id&&!c.archived)return `<article class="composer" id="task-${a.id}"><h3>Edit</h3>${taskForm(a,sent.size>0)}</article>`
   return `<article class="taskCard ${a.must_do?'required':'readingOnly'}" id="task-${a.id}"><div class="head"><h3>${task(a)}</h3><span>${a.must_do?'<span class="tag">Required</span> ':'<span class="tag">For reading</span> '}${due(a)}</span></div>${material(a)}
   ${a.must_do?`<p class="muted">Submitted by ${sent.size} of ${learners.length}</p><progress aria-label="Submitted" max="${learners.length||1}" value="${sent.size}"></progress>
   ${missing.length?`<details><summary>Not sent yet (${missing.length})</summary><p>${missing.map(l=>own(l.name)).join(', ')}</p></details>`:''}`:''}
   <div class="acts">${c.archived?'':button('Edit','editTask',{id:a.id},'plain')}${button('Delete','dropAssignment',{id:a.id},'danger')}</div></article>`
 }).join('')||`<article>${empty('Nothing shared yet.')}</article>`}`
}
function settingsPart(){
 return openClass.class.archived?`<article><h3>Restore class</h3><p>Learners can send work again.</p>${button('Restore class','classAction',{act:'restore'})}</article>`:
 `<article><h3>New code</h3><p>Use this if the code reached the wrong people. The old code stops working; learners already in the class stay.</p>${button('New code','classAction',{act:'new-code'},'plain')}</article>
 <article><h3>Archive class</h3><p>Use this when the class has ended. Nothing is deleted, but learners can no longer send work. You can restore it later.</p>${button('Archive class','classAction',{act:'archive'},'danger')}</article>`
}
function assignmentFields(){
 for(const form of document.querySelectorAll('[data-task]')){
   const f=form.elements,type=f.type.value,locked='locked' in form.dataset
   for(const name of ['surah_id','ayah_no'])f[name].parentElement.hidden=type!=='surah'||locked
   f.letter_id.parentElement.hidden=type!=='letter'||locked
   f.title.parentElement.hidden=type!=='own'
   f.title.required=type==='own'
   f.due_on.parentElement.hidden=!f.must_do.checked
   if(form.dataset.surah!==f.surah_id.value){
     const first=form.dataset.surah===undefined
     form.dataset.surah=f.surah_id.value
     f.ayah_no.innerHTML='<option value="">Whole surah</option>'+Array.from({length:catalog.surahs.find(s=>s.id===+f.surah_id.value).ayah_count},(_,i)=>`<option value="${i+1}">Ayah ${i+1}</option>`).join('')
     if(first)f.ayah_no.value=form.dataset.ayah||''
   }
 }
}
function learnerPage(){
 const l=openLearner
 return `${back('class/'+openClass.class.id+'/learners','← Back to class')}
 <article><h3>${own(l.name)}</h3><div class="facts">
 ${[[l.lessons,'Lessons done'],[l.memorized,'Ayat memorised'],[l.reviews_due,'Reviews due'],[l.quiz_correct+' / '+l.quiz_total,'Quiz answers correct']].map(([n,t])=>`<div><b>${n}</b><span>${t}</span></div>`).join('')}</div></article>
 <article><h3>Write a comment</h3><form data-send="feedback">${field('New comment','<textarea name="body" required maxlength="1000"></textarea>')}<div><button>Send comment</button></div></form>
 ${l.feedback.map(f=>`<div class="item"><span class="muted">${esc(f.created_at.slice(0,10))}</span><p translate="no">${esc(f.body)}</p></div>`).join('')}</article>
 <article><h3>Needs attention</h3><h4>Words to review</h4>${l.words.length?`<p>${l.words.map(x=>`<span lang="ar">${esc(x.word)}</span> <span translate="no">(${x.n})</span>`).join(' · ')}</p>`:empty('None recorded.')}
 <h4>Letters to listen to</h4>${l.letters.length?`<p>${l.letters.map(x=>`<span lang="ar">${esc(x.glyph)}</span> ${own(x.name+' ('+x.n+')')}`).join(' · ')}</p>`:empty('None recorded.')}
 <p class="muted">From the experimental letter check. It can be wrong: listen before you decide.</p></article>
 <article><h3>Recent checks</h3>${l.recent.length?`<div class="scroll"><table><thead><tr><th>Date</th><th>Surah</th><th>Ayah</th><th>Word match</th></tr></thead><tbody>${l.recent.map(r=>`<tr><td>${esc(r.attempted_on||'–')}</td><td>${own(r.surah)}</td><td>${r.ayah_no??'–'}</td><td>${r.word_score}%</td></tr>`).join('')}</tbody></table></div><p class="muted">Word match compares words only. It is not a tajwid or pronunciation score.</p>`:empty('None recorded.')}</article>
 ${button('Remove from class','removeLearner',{},'danger')}`
}

// ---- Admin ----
const roleNames={learner:'Student',general:'General user',teacher:'Teacher',admin:'Admin'}
function adminPage(){
 const {counts,applications}=data
 const parts={applications:applicationsPart,accounts:accountsPart,classes:adminClassesPart,activity:activityPart}
 const part=parts[route().name]?route().name:applications.length?'applications':'accounts'
 return `<div class="facts">${[[counts.learners,'Students'],[counts.general,'General users'],[counts.teachers,'Teachers'],[counts.classes,'Active classes']].map(([n,t])=>`<div><b>${n}</b><span>${t}</span></div>`).join('')}</div>
 ${sections('Admin sections',[['applications','Teacher applications',applications.length],['accounts','Accounts'],['classes','Classes'],['activity','Activity']],part)}${parts[part]()}`
}
function applicationsPart(){
 return `<p class="muted">Check that each person is really a teacher. Approving opens the teacher page for them.</p>
 ${data.applications.map(a=>`<article><div class="head"><h3>${own(a.full_name)}</h3><span class="muted">${esc(a.applied_at.slice(0,10))}</span></div>
 <dl><dt>School or institution</dt><dd translate="no">${esc(a.institution)}</dd><dt>Email</dt><dd translate="no">${esc(a.email)}</dd>${a.note?`<dt>Note</dt><dd translate="no">${esc(a.note)}</dd>`:''}</dl>
 <div class="acts">${button('Approve','decide',{id:a.user_id,to:'approved'})}${button('Reject','decide',{id:a.user_id,to:'rejected'},'danger')}</div></article>`).join('')||'<article><strong>No applications waiting.</strong><p class="muted">New teacher applications appear here.</p></article>'}`
}
function accountsPart(){
 const {users,me}=data
 return `<article><form data-send="search"><div class="pair">${field('Search by email or name',`<input name="q" type="search" maxlength="100" value="${esc(filter.q)}">`)}
 ${field('Show',`<select name="role"><option value="">All roles</option>${Object.entries(roleNames).map(([k,t])=>`<option value="${k}" ${k===filter.role?'selected':''}>${t}</option>`).join('')}</select>`)}</div><div><button>Search</button></div></form>
 <details><summary>What can each role do?</summary><dl><dt>Student</dt><dd>Learns, joins classes and sends work.</dd><dt>General user</dt><dd>Learns alone. No classes, and no teacher sees their progress.</dd><dt>Teacher</dt><dd>Creates classes, gives assignments and reviews work, for their own classes only.</dd><dt>Admin</dt><dd>Approves teachers, changes roles and archives classes. Cannot open recordings or learning records.</dd></dl></details></article>
 <article>${users.length?`<div class="scroll"><table><thead><tr><th>Account</th><th>Role</th></tr></thead><tbody>${users.map(u=>`<tr><td>${u.full_name?`<strong>${own(u.full_name)}</strong><br>`:''}${own(u.email)}</td>
 <td>${u.id===me?`<span>${roleNames[u.role]}</span> <span class="tag">You</span>`:`<select aria-label="Role" data-role="${u.id}" data-now="${u.role}">${Object.entries(roleNames).map(([k,t])=>`<option value="${k}" ${k===u.role?'selected':''}>${t}</option>`).join('')}</select>`}</td></tr>`).join('')}</tbody></table></div>`:empty('No accounts found.')}
 ${users.length===50?empty('Up to 50 accounts are listed. Search to find others.'):''}</article>`
}
function adminClassesPart(){
 return `<p class="muted">Archiving stops new work in a class. Nothing is deleted.</p>
 <article>${data.classes.length?`<div class="scroll"><table><thead><tr><th>Class</th><th>Teacher</th><th>Learners</th><th></th></tr></thead><tbody>${data.classes.map(c=>`<tr><td>${own(c.title)} ${c.archived?'<span class="tag">Archived</span>':''}</td><td>${own(c.teacher||c.email)}</td><td>${c.learners}</td>
 <td>${button(c.archived?'Restore class':'Archive class','adminArchive',{id:c.id,to:c.archived?0:1},'plain')}</td></tr>`).join('')}</tbody></table></div>`:empty('No classes yet.')}</article>`
}
function activityPart(){
 return `<p class="muted">The last 30 changes made by admins.</p><article>${data.log.map(l=>`<div class="item"><strong>${esc(l.action)}</strong><p class="muted" translate="no">${esc(l.target)}</p><p class="muted"><span translate="no">${esc(l.created_at.slice(0,16))}</span> · <span>By</span> ${own(l.actor||'–')}</p></div>`).join('')||empty('No activity yet.')}</article>`
}

// ---- Loading and actions ----
function draw(){
 stopRecorder(true)
 root.innerHTML=(area==='class'?()=>(data.application==='pending'?'<article><strong>Your teacher application is waiting for an admin.</strong><p>Your teacher page opens after approval. You can use IQRA as a student while you wait.</p></article>':'')+classPage():area==='teacher'?teacherPage:adminPage)()
 assignmentFields()
}
async function load(){
 const turn=++loads,at=route(),learner=/^learner-(\d+)$/.exec(at.part)?.[1]
 const next=await call(`/${area}/data`+(area==='admin'?'?'+new URLSearchParams(filter):''))
 let group=null,person=null
 if(area==='teacher'&&at.name==='class')try{
   group=await call('/teacher/classes/'+at.id)
   if(learner)person=await call(`/teacher/classes/${at.id}/learners/${learner}`)
 }catch(error){
   if(!group)history.replaceState(null,'',location.pathname)
   say(error.message)
 }
 if(turn!==loads)return // a newer page was opened meanwhile
 data=next;openClass=group;openLearner=person
 draw()
}
window.addEventListener('hashchange',()=>run(null,async()=>{
 editing=null
 await load()
 scrollTo(0,0)
 showTask()
 root.querySelector('.sections [aria-current]')?.focus({preventScroll:true})
}))
// A notification opens its own task.
function showTask(){
 const target=/^#task-\d+$/.test(location.hash)&&document.querySelector(location.hash)
 if(target){target.scrollIntoView({block:'start'});target.classList.add('found')}
}
function withFile(values){
 const form=new FormData()
 for(const [key,value] of Object.entries(values)){
   if(value instanceof File){
     if(!value.size)continue
     if(value.size>10485760)throw Error('Choose a file up to 10 MB.')
     say('Uploading…')
   }
   if(value!==''&&value!=null)form.append(key,value)
 }
 return form
}
const taskValues=f=>withFile({...(f.type==='letter'?{letter_id:f.letter_id}:f.type==='surah'?{surah_id:f.surah_id,ayah_no:f.ayah_no}:{title:f.title.trim()}),
 instructions:f.instructions.trim(),link:f.link.trim(),file:f.file,must_do:f.must_do?1:0,due_on:f.must_do?f.due_on:''})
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
 switchAccount:d=>change('/class/account',{role:d.to},'Account type changed.'),
 done:d=>change('/class/submit',{assignment:+d.id},'Marked as done.'),
 unrecord:d=>ask('Delete what you sent?')&&change(`/class/recordings/${d.id}/delete`,{},'Deleted.'),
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
 copyCode:async d=>{await navigator.clipboard.writeText(d.code);say('Code copied.')},
 classAction:d=>(d.act==='restore'||ask(d.act==='archive'?'Archive this class? Learners can no longer send work.':'Make a new code? The old code stops working.'))&&change(classUrl()+'/update',{action:d.act},'Saved.'),
 editTask:d=>{editing=+d.id;draw();document.querySelector(`#task-${editing} [name=instructions]`).focus();document.getElementById('task-'+editing).scrollIntoView({block:'start'})},
 cancelEdit:()=>{editing=null;draw()},
 dropAssignment:d=>ask('Delete this and all work sent for it?')&&change(`/teacher/assignments/${d.id}/delete`,{},'Deleted.'),
 removeLearner:async()=>{
   if(!ask('Remove this learner? Their recordings, submissions and comments for this class will be deleted.'))return
   const url=learnerUrl()+'/remove'
   await call(url,{})
   history.replaceState(null,'','#class/'+openClass.class.id+'/learners')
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
 newClass:async f=>{
   const {id}=await call('/teacher/classes',f)
   history.pushState(null,'','#class/'+id)
   await load()
   say('Class created.')
 },
 assign:f=>change(classUrl()+'/assignments',taskValues(f),'Shared with the class.'),
 editTask:async(f,d)=>{
   const values=taskValues(f)
   if(f.remove_file)values.set('remove_file',1)
   if(f.notify)values.set('notify',1)
   await call(`/teacher/assignments/${d.id}/update`,values)
   editing=null
   await load()
   say('Changes saved.')
 },
 sendFile:(f,d)=>change('/class/submit',withFile({assignment:d.id,file:f.file}),'Sent to your teacher.'),
 review:(f,d)=>change(`/teacher/submissions/${d.id}/review`,f,'Review saved.'),
 feedback:f=>change(learnerUrl()+'/feedback',f,'Comment sent.'),
 search:f=>{filter={q:f.q.trim(),role:f.role};return load()}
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
 const values=Object.fromEntries(new FormData(form,event.submitter))
 run(event.submitter,()=>sends[form.dataset.send](values,form.dataset))
})
document.addEventListener('change',event=>{
 const select=event.target
 if(select.closest('[data-task]'))assignmentFields()
 if(select.dataset.role){
   if(ask('Change this account’s role?'))run(select,()=>change(`/admin/users/${select.dataset.role}/role`,{role:select.value},'Role changed.'))
   else select.value=select.dataset.now
 }
})
window.addEventListener('pagehide',()=>stopRecorder(true))
run(null,async()=>{await load();showTask()})
