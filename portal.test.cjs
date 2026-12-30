// End-to-end check of the class, teacher and admin routes against a local Laravel instance.
// Uses throwaway accounts and removes them. Start: php artisan serve --host=127.0.0.1 --port=8123
const assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{randomUUID}=require('node:crypto'),fs=require('node:fs')
const base=process.env.IQRA_TEST_URL||'http://127.0.0.1:8123'
const artisan=(...args)=>{
 const run=spawnSync(process.env.PHP||'php',['artisan',...args],{cwd:__dirname,encoding:'utf8'})
 if(run.status!==0)throw Error('artisan '+args[0]+': '+(run.stderr||run.stdout||run.error))
 return run.stdout.trim()
}
class Member{
 constructor(){this.email='smoke-'+randomUUID()+'@iqra.invalid';this.password=randomUUID();this.jar={}}
 async raw(path,body,accept='application/json'){
   const response=await fetch(base+path,{method:body?'POST':'GET',redirect:'manual',body:body?JSON.stringify(body):undefined,
     headers:{Accept:accept,'Content-Type':'application/json','X-CSRF-TOKEN':this.csrf||'',Cookie:Object.entries(this.jar).map(e=>e.join('=')).join('; ')}})
   for(const line of response.headers.getSetCookie()){const [k,...v]=line.split(';')[0].split('=');this.jar[k]=v.join('=')}
   return response
 }
 async upload(path,fields,name,bytes){
   const form=new FormData()
   for(const [k,v] of Object.entries(fields))form.append(k,v)
   if(name)form.append('file',new Blob([bytes]),name)
   return fetch(base+path,{method:'POST',body:form,headers:{Accept:'application/json','X-CSRF-TOKEN':this.csrf,Cookie:Object.entries(this.jar).map(e=>e.join('=')).join('; ')}})
 }
 async status(path,body){return (await this.raw(path,body)).status}
 async ok(path,body){
   const response=await this.raw(path,body),text=await response.text()
   assert.equal(response.status,200,path+' '+text.slice(0,300))
   return JSON.parse(text)
 }
 async register(role='learner'){
   this.csrf=(await this.ok('/account')).csrf
   const state=await this.ok('/account/register',{email:this.email,password:this.password,role})
   this.csrf=state.csrf;this.id=state.id
   assert.equal(state.role,role)
   return this
 }
}
const recordings=()=>{try{return fs.readdirSync(__dirname+'/storage/app/class-recordings')}catch{return []}}
const people=[]
async function main(){
 const before=recordings().length
 const guest=new Member()
 for(const area of ['class','teacher','admin'])assert.equal(await guest.status(`/${area}/data`),401,area+' closed to guests')
 for(let i=0;i<5;i++){const person=new Member();people.push(person);await person.register(i===4?'general':'learner')}
 const [admin,teacher,other,learner,outsider]=people

 // Roles
 for(const area of ['teacher','admin'])assert.equal(await learner.status(`/${area}/data`),403)
 const bounced=await learner.raw('/admin',undefined,'text/html')
 assert.equal(bounced.status,302)
 artisan('iqra:make-admin',admin.email)
 for(const person of [teacher,other])await person.ok('/class/apply',{full_name:'Ustazah Ujian',institution:'Sekolah Ujian',note:'<b>x</b>',role:'admin',status:'approved'})
 assert.equal(await teacher.status('/teacher/data'),403,'pending application gives no access')
 assert.equal(await teacher.status('/admin/applications/'+teacher.id,{decision:'approved'}),403,'cannot approve oneself')
 assert.ok((await admin.ok('/admin/data')).applications.some(a=>a.user_id===teacher.id))
 for(const person of [teacher,other])await admin.ok('/admin/applications/'+person.id,{decision:'approved'})
 assert.equal(await admin.status('/admin/applications/'+teacher.id,{decision:'rejected'}),404,'decided once')
 const listed=(await admin.ok('/admin/data?q=smoke-&role=teacher')).users
 assert.deepEqual(listed.map(u=>u.id).sort(),[teacher.id,other.id].sort(),'search and role filter')
 assert.equal(await admin.status(`/admin/users/${admin.id}/role`,{role:'learner'}),422,'own role')
 assert.equal(await admin.status('/teacher/data'),403,'admin is not a teacher')
 assert.equal(await teacher.status('/admin/data'),403)

 // Choosing Teacher at registration files an application and nothing more
 const applicant=new Member()
 people.push(applicant)
 applicant.csrf=(await applicant.ok('/account')).csrf
 const form={email:applicant.email,password:applicant.password,role:'teacher'}
 assert.equal(await applicant.status('/account/register',{...form,role:'admin'}),422,'admin cannot be chosen')
 assert.equal(await applicant.status('/account/register',{...form,full_name:'Ustaz Baru',institution:'Sekolah Ujian',password:'12345'}),422,'five characters are too few')
 form.password=applicant.password=applicant.password.slice(0,6)
 const made=await applicant.ok('/account/register',{...form,full_name:'Ustaz Baru',institution:'Sekolah Ujian'})
 applicant.csrf=made.csrf;applicant.id=made.id
 assert.equal(made.role,'learner')
 assert.equal(await applicant.status('/teacher/data'),403)
 assert.equal((await applicant.ok('/class/data')).application,'pending')

 // Class and consent
 const {id}=await teacher.ok('/teacher/classes',{title:'Kelas Ujian',name:'Ustazah Ujian'})
 const {code}=(await teacher.ok('/teacher/data')).classes[0]
 assert.match(code,/^[A-Z2-9]{8}$/)
 assert.equal(await learner.status('/class/join',{code,name:'Aminah'}),422,'consent needed')
 assert.equal(await learner.status('/class/join',{code:'WRONGONE',name:'Aminah',consent:true}),422)
 assert.equal(await teacher.status('/class/join',{code,name:'Saya',consent:true}),422,'own class')
 await learner.ok('/class/join',{code:code.toLowerCase(),name:'Aminah',consent:true})
 assert.equal((await learner.ok('/class/data')).classes[0].teacher,'Ustazah Ujian')

 // General users stay outside classes until they switch
 assert.equal(await outsider.status('/class/join',{code,name:'Umum',consent:true}),422,'general user cannot join')
 assert.equal(await learner.status('/class/account',{role:'general'}),422,'leave classes first')
 assert.equal(await admin.status(`/admin/users/${learner.id}/role`,{role:'general'}),422,'still in a class')
 assert.equal(await outsider.status('/class/account',{role:'teacher'}),422,'no self-promotion')
 await outsider.ok('/class/account',{role:'learner'})
 assert.equal((await outsider.ok('/class/data')).role,'learner')
 await outsider.ok('/class/account',{role:'general'})
 assert.equal((await outsider.ok('/account')).role,'general')
 await admin.ok('/class/account',{role:'learner'})
 assert.equal((await admin.ok('/account')).role,'admin','staff roles are not touched')

 // Assignments
 const add=body=>teacher.status(`/teacher/classes/${id}/assignments`,body)
 assert.equal(await add({surah_id:1,ayah_no:1,instructions:'Baca perlahan',due_on:'2027-01-10'}),200)
 assert.equal(await add({letter_id:3}),200)
 assert.equal(await add({surah_id:1,ayah_no:8}),422,'ayah out of range')
 assert.equal(await add({surah_id:2}),422,'surah outside the practice set')
 assert.equal(await add({}),422)
 assert.equal(await add({surah_id:1,letter_id:1}),422)
 assert.equal(await add({title:'Lama',due_on:'2020-01-01'}),422,'due date in the past')
 assert.equal(await add({title:'Pautan',link:'javascript:alert(1)'}),422,'only web links')
 const tasks=(await learner.ok('/class/data')).assignments
 assert.equal(tasks.length,2)
 const ayah=tasks.find(t=>t.surah_id)
 assert.ok(ayah.text&&ayah.surah)

 // Recording: encrypted on disk, heard by its owner and the class teacher only
 const pcm=Buffer.from(Int16Array.from({length:16000},(_,i)=>Math.sin(i/10)*5000).buffer)
 assert.equal(await outsider.status('/class/submit',{assignment:ayah.id}),404)
 assert.equal(await learner.status('/class/submit',{assignment:ayah.id,pcm:'!!'}),422)
 await learner.ok('/class/submit',{assignment:ayah.id,pcm:pcm.toString('base64')})
 assert.equal(recordings().length,before+1)
 const name=recordings().sort((a,b)=>fs.statSync(__dirname+'/storage/app/class-recordings/'+b).mtimeMs-fs.statSync(__dirname+'/storage/app/class-recordings/'+a).mtimeMs)[0]
 assert.ok(!fs.readFileSync(__dirname+'/storage/app/class-recordings/'+name).includes('WAVE'),'encrypted')
 const detail=await teacher.ok('/teacher/classes/'+id),sent=detail.submissions[0]
 assert.ok(sent.has_recording&&!('recording' in sent))
 for(const [person,area] of [[learner,'class'],[teacher,'teacher']]){
   const heard=await person.raw(`/${area}/recordings/${sent.id}`)
   assert.equal(heard.headers.get('content-type'),'audio/wav')
   assert.ok(Buffer.from(await heard.arrayBuffer()).subarray(44).equals(pcm),area+' audio')
 }
 assert.equal(await outsider.status('/class/recordings/'+sent.id),404)
 assert.equal(await other.status('/teacher/recordings/'+sent.id),404)
 assert.equal(await admin.status('/teacher/recordings/'+sent.id),403)

 // Materials and file answers
 const pdf=Buffer.from('%PDF-1.4 ujian'),docx=Buffer.concat([Buffer.from('PK\x03\x04','latin1'),Buffer.from('....word/document.xml....')])
 const share=(fields,name,bytes,who=teacher)=>who.upload(`/teacher/classes/${id}/assignments`,fields,name,bytes)
 const day=n=>new Date(Date.now()+8*3600000+n*86400000).toISOString().slice(0,10)
 assert.equal((await share({title:'Palsu'},'virus.pdf',Buffer.from('<script>'))).status,422,'content must match')
 assert.equal((await share({title:'Palsu'},'page.html',Buffer.from('<p>'))).status,422)
 assert.equal((await share({title:'Lain'},'a.pdf',pdf,other)).status,404,'another teacher')
 assert.equal((await share({title:'Nota Makhraj',must_do:0,due_on:day(1),link:'https://example.com/tutorial'},'Nota ../Makhraj أ.pdf',pdf)).status,200)
 assert.equal((await share({title:'Latihan 1',instructions:'Jawab semua',must_do:1,due_on:day(1)},'latihan.docx',docx)).status,200)
 const given=(await learner.ok('/class/data')).assignments,note=given.find(a=>a.title==='Nota Makhraj'),work=given.find(a=>a.title==='Latihan 1')
 assert.ok(note.has_file&&!note.must_do&&!note.due_on&&!('file' in note)&&work.must_do)
 const got=await learner.raw('/class/files/task/'+note.id)
 assert.ok(Buffer.from(await got.arrayBuffer()).equals(pdf))
 assert.match(got.headers.get('content-disposition'),/^attachment/)
 assert.equal(got.headers.get('content-type'),'application/octet-stream')
 assert.equal(await teacher.status('/teacher/files/task/'+note.id),200)
 for(const [person,path] of [[outsider,'/class/files/task/'+note.id],[other,'/teacher/files/task/'+note.id],[learner,'/teacher/files/task/'+note.id]])
   assert.ok([403,404].includes(await person.status(path)),path)
 const before2=(await learner.ok('/notifications')).items
 assert.deepEqual(['material','due_soon'].map(k=>before2.filter(n=>n.kind===k).length),[1,1],'material and one reminder')
 assert.ok(before2.some(n=>n.kind==='due_soon'&&n.link==='/class#task-'+work.id&&n.subject.includes('Latihan 1')))
 assert.equal((await learner.ok('/notifications')).items.length,before2.length,'reminded once')
 assert.equal(await learner.status('/class/submit',{assignment:note.id}),422,'reading only')
 assert.equal((await learner.upload('/class/submit',{assignment:work.id},'jawapan.exe',pdf)).status,422)
 assert.equal((await learner.upload('/class/submit',{assignment:work.id},'jawapan.pdf',pdf)).status,200)
 const answer=(await teacher.ok('/teacher/classes/'+id)).submissions.find(s=>s.assignment_id===work.id)
 assert.ok(answer.has_file&&!('file' in answer)&&answer.file_name==='jawapan.pdf')
 for(const [person,path] of [[teacher,'/teacher'],[learner,'/class']])assert.equal(await person.status(path+'/files/answer/'+answer.id),200)
 assert.equal(await other.status('/teacher/files/answer/'+answer.id),404)
 assert.equal(await outsider.status('/class/files/answer/'+answer.id),404)
 assert.equal(await admin.status('/teacher/files/answer/'+answer.id),403,'admin cannot open files')
 // Editing: replaces the file, keeps answers, restarts reminders
 const change=(task,fields,name,bytes,who=teacher)=>who.upload(`/teacher/assignments/${task.id}/update`,fields,name,bytes)
 const read=async task=>(await learner.ok('/class/data')).assignments.find(a=>a.id===task.id),files=recordings().length
 assert.equal((await change(work,{title:'X'},null,null,other)).status,404,'another teacher cannot edit')
 assert.equal(await learner.status(`/teacher/assignments/${work.id}/update`,{title:'X'}),403)
 assert.equal((await change(work,{title:''})).status,422)
 assert.equal((await change(work,{surah_id:1})).status,422,'answered work keeps its target')
 assert.equal((await change(work,{title:'Latihan 1'},'salah.pdf',Buffer.from('x'))).status,422)
 assert.ok((await read(work)).has_file,'a refused file keeps the old one')
 assert.equal((await change(work,{title:'Latihan 1b',must_do:1,due_on:day(0),notify:1},'baru.pdf',pdf)).status,200)
 const edited=await read(work)
 assert.deepEqual([edited.title,edited.instructions,edited.due_on,edited.file_name],['Latihan 1b',null,day(0),'baru.pdf'])
 assert.equal(recordings().length,files,'old file removed')
 assert.ok((await learner.ok('/class/data')).submissions.some(s=>s.assignment_id===work.id),'answers kept')
 assert.equal((await learner.ok('/notifications')).items.filter(n=>n.kind==='updated').length,1)
 assert.equal((await change(note,{title:'Nota',must_do:0,remove_file:1})).status,200)
 const plain=await read(note)
 assert.deepEqual([plain.has_file,plain.file_name,plain.link],[false,null,null])
 assert.equal((await learner.ok('/notifications')).items.filter(n=>n.kind==='updated').length,1,'silent edit')
 assert.equal((await change(ayah,{surah_id:1,ayah_no:1,instructions:'Baca perlahan',due_on:'2027-01-11'})).status,200)
 assert.equal((await read(ayah)).due_on,'2027-01-11')
 for(const task of [note,work])await teacher.ok(`/teacher/assignments/${task.id}/delete`,{})
 assert.equal(recordings().length,before+1,'files deleted with their task')

 // Another teacher sees nothing of this class
 for(const path of ['',`/learners/${learner.id}`])assert.equal(await other.status(`/teacher/classes/${id}${path}`),404)
 for(const [path,body] of [[`/teacher/submissions/${sent.id}/review`,{verdict:'correct'}],[`/teacher/assignments/${ayah.id}/delete`,{}],
   [`/teacher/classes/${id}/learners/${learner.id}/feedback`,{body:'x'}],[`/teacher/classes/${id}/learners/${learner.id}/remove`,{}],[`/teacher/classes/${id}/update`,{action:'archive'}]])
   assert.equal(await other.status(path,body),404,path)
 assert.equal(await teacher.status(`/teacher/classes/${id}/learners/${outsider.id}`),404,'not in the class')

 // Progress, review and comments
 const today=new Date().toISOString().slice(0,10)
 await learner.ok('/sync',{member:learner.id,revision:0,snapshot:JSON.stringify({days:[today],revisionPlan:{'1:1':{memorized:true,step:1,due:today}},
   scores:[{date:today,mode:'Check',type:'ayah',surah:1,ayah:1,score:75,errors:{2:{type:'missed',expected:'الله'}}}],
   pronunciation:[{target:2,assessment:'review',date:today}]})})
 const progress=await teacher.ok(`/teacher/classes/${id}/learners/${learner.id}`)
 assert.deepEqual([progress.memorized,progress.recent[0].word_score,progress.words[0].word,progress.letters[0].glyph],[1,75,'الله','ت'])
 assert.ok(!JSON.stringify(progress).includes(learner.email),'no email')
 const row=(await teacher.ok('/teacher/classes/'+id)).learners[0]
 assert.deepEqual([row.name,row.days,row.memorized,row.checks],['Aminah',1,1,1])
 assert.equal(await teacher.status(`/teacher/submissions/${sent.id}/review`,{verdict:'90%'}),422)
 await teacher.ok(`/teacher/submissions/${sent.id}/review`,{verdict:'improve',comment:'Ulang ayat ini'})
 await teacher.ok(`/teacher/classes/${id}/learners/${learner.id}/feedback`,{body:'Teruskan usaha'})
 const seen=await learner.ok('/class/data')
 assert.deepEqual([seen.submissions[0].verdict,seen.submissions[0].comment,seen.feedback[0].body],['improve','Ulang ayat ini','Teruskan usaha'])
 assert.deepEqual((await outsider.ok('/class/data')).classes,[])

 // Taking a recording back, the attempt limit, archive, leaving
 assert.equal(await outsider.status(`/class/recordings/${sent.id}/delete`,{}),404)
 await learner.ok(`/class/recordings/${sent.id}/delete`,{})
 assert.equal(recordings().length,before)
 assert.equal(await teacher.status('/teacher/recordings/'+sent.id),404)
 for(let i=0;i<9;i++)await learner.ok('/class/submit',{assignment:ayah.id})
 assert.equal(await learner.status('/class/submit',{assignment:ayah.id}),422,'attempt limit')
 await admin.ok(`/admin/classes/${id}/archive`,{archived:true})
 assert.equal(await learner.status('/class/submit',{assignment:tasks.find(t=>t.letter_id).id}),404,'archived')
 assert.equal(await outsider.status('/class/join',{code,name:'X',consent:true}),422,'archived code')
 await teacher.ok(`/teacher/classes/${id}/update`,{action:'restore'})
 await learner.ok('/class/submit',{assignment:tasks.find(t=>t.letter_id).id,pcm:pcm.toString('base64')})
 await learner.ok('/class/leave',{class:id})
 assert.equal(recordings().length,before,'recordings deleted on leaving')
 assert.equal(await teacher.status(`/teacher/classes/${id}/learners/${learner.id}`),404,'access ends on leaving')
 assert.equal((await teacher.ok('/teacher/classes/'+id)).submissions.length,0)

 // Notifications: the right people, their own only, repeats collapsed
 const kinds=async person=>(await person.ok('/notifications')).items.map(n=>n.kind)
 const learnerKinds=await kinds(learner)
 for(const kind of ['assignment','review_improve','comment'])assert.equal(learnerKinds.includes(kind),true,'learner '+kind)
 const inbox=await teacher.ok('/notifications')
 for(const kind of ['approved','joined','submitted','class_archived','left'])assert.equal(inbox.items.filter(n=>n.kind===kind).length,1,'teacher '+kind)
 assert.equal(inbox.items.find(n=>n.kind==='submitted').link,`/teacher#class/${id}/review`)
 assert.ok((await admin.ok('/notifications')).items.some(n=>n.kind==='application'&&n.subject==='Ustaz Baru'))
 assert.deepEqual(await kinds(outsider),[])
 assert.equal(await guest.status('/notifications'),401)
 await outsider.ok('/notifications/read',{id:inbox.items[0].id})
 assert.equal((await teacher.ok('/notifications')).unread,inbox.unread,'only the owner marks as read')
 await teacher.ok('/notifications/read',{id:inbox.items[0].id})
 assert.equal((await teacher.ok('/notifications')).unread,inbox.unread-1)
 await teacher.ok('/notifications/read',{})
 assert.equal((await teacher.ok('/notifications')).unread,0)

 // A demoted teacher is shut out at once
 await admin.ok(`/admin/users/${teacher.id}/role`,{role:'learner'})
 assert.equal(await teacher.status('/teacher/classes/'+id),403)
 const {log}=await admin.ok('/admin/data')
 assert.ok(log.some(l=>l.target===teacher.email&&l.action==='Role changed to learner'))
 console.log('Class, teacher and admin routes passed.')
}
main().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>{
 for(const person of people)if(person.id)console.log(artisan('iqra:remove-smoke-account',person.email))
})
