// End-to-end check of rate limits, password reset and change, and account deletion.
// Uses throwaway accounts. Start: php artisan serve --host=127.0.0.1 --port=8123
// Set IQRA_TEST_SMTP to a port to receive the reset email too; start the server with MAIL_MAILER=smtp and the same MAIL_PORT.
const assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{randomUUID}=require('node:crypto'),fs=require('node:fs'),net=require('node:net')
const base=process.env.IQRA_TEST_URL||'http://127.0.0.1:8123'
const artisan=(...args)=>{
 const run=spawnSync(process.env.PHP||'php',['artisan',...args],{cwd:__dirname,encoding:'utf8'})
 if(run.status!==0)throw Error('artisan '+args[0]+': '+(run.stderr||run.stdout||run.error))
 return run.stdout.trim()
}
const people=[]
class Member{
 constructor(email){this.email=email||'smoke-'+randomUUID()+'@iqra.invalid';this.password=randomUUID();this.jar={};if(!email)people.push(this)}
 async raw(path,body,accept='application/json'){
   const response=await fetch(base+path,{method:body?'POST':'GET',redirect:'manual',body:body?JSON.stringify(body):undefined,
     headers:{Accept:accept,'Content-Type':'application/json','X-CSRF-TOKEN':this.csrf||'',Cookie:Object.entries(this.jar).map(e=>e.join('=')).join('; ')}})
   for(const line of response.headers.getSetCookie()){const [k,...v]=line.split(';')[0].split('=');this.jar[k]=v.join('=')}
   return response
 }
 async status(path,body){return (await this.raw(path,body)).status}
 async ok(path,body){
   const response=await this.raw(path,body),text=await response.text()
   assert.equal(response.status,200,path+' '+text.slice(0,300))
   const result=JSON.parse(text)
   if(result.csrf)this.csrf=result.csrf
   return result
 }
 async enter(action,extra={}){
   await this.ok('/account')
   const state=await this.ok('/account/'+action,{email:this.email,password:this.password,...extra})
   this.id=state.id
   return this
 }
 async other(){const device=new Member(this.email);device.password=this.password;return device.enter('login')}
}
const recordings=()=>{try{return fs.readdirSync(__dirname+'/storage/app/class-recordings').length}catch{return 0}}
const path=link=>new URL(link).pathname
const mails=[]
const smtp=process.env.IQRA_TEST_SMTP&&net.createServer(socket=>{
 let data='',body=false
 socket.on('error',()=>{})
 socket.write('220 test\r\n')
 socket.on('data',chunk=>{
   data+=chunk
   if(body){if(!data.endsWith('\r\n.\r\n'))return;mails.push(data);body=false;data='';socket.write('250 ok\r\n');return}
   if(!data.endsWith('\r\n'))return
   const line=data;data=''
   if(/^DATA/i.test(line)){body=true;socket.write('354 go\r\n')}
   else if(/^QUIT/i.test(line))socket.end('221 bye\r\n')
   else socket.write('250 ok\r\n')
 })
}).listen(+process.env.IQRA_TEST_SMTP,'127.0.0.1')

async function main(){
 const before=recordings()
 // More than eight people sign in from one address; one person guessing is still stopped
 const group=[]
 for(let i=0;i<10;i++)group.push(await new Member().enter('register'))
 const [admin,teacher,learner,reader]=group
 const guesser=new Member(reader.email)
 await guesser.ok('/account')
 const tries=[]
 for(let i=0;i<10;i++)tries.push(await guesser.status('/account/login',{email:reader.email,password:'wrong-password'}))
 assert.equal(tries[0],422);assert.equal(tries.at(-1),429,'guessing is limited')

 // Checks are counted per member
 for(let i=0;i<11;i++)tries.push(await learner.status('/speech/check',{}))
 assert.equal(tries.at(-2),422);assert.equal(tries.at(-1),429,'eleventh check')
 assert.equal(await teacher.status('/speech/check',{}),422,'another member is not affected')
 assert.notEqual(await learner.status('/speech/coverage'),429,'coverage has its own limit')

 // Changing the password signs out other devices only
 const phone=await learner.other()
 const next=randomUUID(),change={password:next,password_confirmation:next}
 assert.equal(await learner.status('/account/password',{...change,current:'nope'}),422)
 assert.equal(await learner.status('/account/password',{...change,current:learner.password,password_confirmation:'x'}),422)
 await learner.ok('/account/password',{...change,current:learner.password})
 learner.password=next
 assert.equal((await learner.ok('/account')).id,learner.id,'this device stays signed in')
 assert.equal(await phone.status('/class/data'),401,'other device')
 assert.equal((await phone.ok('/account')).id,undefined)

 // Reset link: single use, cannot be altered, ends old sessions
 const link=path(artisan('iqra:reset-link',learner.email)),stranger=new Member('x')
 const page=await stranger.raw(link,undefined,'text/html'),html=await page.text()
 assert.equal(page.status,200);assert.ok(html.includes(learner.email))
 assert.equal(page.headers.get('referrer-policy'),'no-referrer')
 await stranger.ok('/account')
 assert.equal(await stranger.status(link.slice(0,-1)+(link.endsWith('0')?'1':'0')),410,'altered token')
 assert.equal(await stranger.status(link.replace(/reset\/\d+/,'reset/'+teacher.id)),410,'another account')
 assert.equal(await stranger.status(link.replace(/(reset\/\d+\/)\d+/,'$19999999999')),410,'extended expiry')
 const fresh=randomUUID()
 assert.equal(await stranger.status(link,{password:'12345',password_confirmation:'12345'}),422)
 assert.equal(await stranger.status(link,{password:fresh,password_confirmation:fresh}),302)
 assert.equal(await learner.status('/class/data'),401,'old session ended')
 await stranger.ok('/account')
 assert.equal(await stranger.status(link,{password:fresh,password_confirmation:fresh}),410,'used once')
 learner.password=fresh
 await learner.enter('login')

 // The answer never tells whether an account exists
 const answers=[]
 for(const email of [learner.email,'nobody-'+randomUUID()+'@iqra.invalid'])answers.push((await (await stranger.raw('/forgot',{email},'text/html')).text()))
 assert.equal(answers[0],answers[1])
 if(smtp){
   for(let i=0;i<50&&!mails.length;i++)await new Promise(r=>setTimeout(r,100))
   await new Promise(r=>setTimeout(r,500))
   assert.equal(mails.length,1,'only the real account gets an email')
   const text=mails[0].replace(/=\r\n/g,'').replace(/=3D/g,'=')
   assert.equal(await stranger.status(path(text.match(/https?:\/\/\S+\/reset\/\S+/)[0])),200,'emailed link works')
 }

 // Deleting accounts
 artisan('iqra:make-admin',admin.email)
 await teacher.ok('/class/apply',{full_name:'Ustaz Padam',institution:'Sekolah Ujian'})
 const notices=async()=>(await admin.ok('/notifications')).items.filter(n=>n.subject==='Ustaz Padam').length
 assert.equal(await notices(),1)
 await admin.ok('/admin/applications/'+teacher.id,{decision:'approved'})
 const {id}=await teacher.ok('/teacher/classes',{title:'Kelas Padam',name:'Ustaz Padam'})
 const {code}=(await teacher.ok('/teacher/data')).classes[0]
 await teacher.ok(`/teacher/classes/${id}/assignments`,{surah_id:1,ayah_no:1})
 const pcm=Buffer.alloc(32000,1).toString('base64')
 for(const [person,name] of [[learner,'Nama Rahsia'],[reader,'Pembaca']]){
   await person.ok('/class/join',{code,name,consent:true})
   await person.ok('/class/submit',{assignment:(await person.ok('/class/data')).assignments[0].id,pcm})
 }
 assert.equal(recordings(),before+2)
 await learner.ok('/circles',{action:'create',title:'Ujian',kind:'family',goal:5})
 assert.equal(await learner.status('/account/delete',{confirm:'wrong'}),422)
 assert.equal(await learner.status('/account/delete',{}),422)
 await learner.ok('/account/delete',{confirm:learner.password})
 assert.equal(recordings(),before+1,'only this learner’s recording is erased')
 assert.equal((await learner.ok('/account')).id,undefined)
 assert.equal(await learner.status('/account/login',{email:learner.email,password:learner.password}),422)
 assert.ok(!JSON.stringify(await teacher.ok('/notifications')).includes('Nama Rahsia'),'name removed from notices')
 const refused=await teacher.raw('/account/delete',{confirm:teacher.password})
 assert.equal(refused.status,422);assert.match((await refused.json()).message,/Archive your classes/)
 await teacher.ok(`/teacher/classes/${id}/update`,{action:'archive'})
 await teacher.ok('/account/delete',{confirm:teacher.password})
 assert.equal(recordings(),before,'class recordings erased')
 assert.deepEqual((await reader.ok('/class/data')).classes,[])
 assert.equal(await notices(),0)
 if((await admin.ok('/admin/data?role=admin')).users.length===1)assert.equal(await admin.status('/account/delete',{confirm:admin.password}),422,'last admin stays')
 console.log('Rate limits, passwords and account deletion passed.')
}
main().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>{
 if(smtp)smtp.close()
 for(const person of people)if(person.id)artisan('iqra:remove-smoke-account',person.email)
})
