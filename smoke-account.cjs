// Throwaway account for the browser smoke tests. The app needs a signed-in member.
const {spawnSync}=require('node:child_process'),{randomUUID}=require('node:crypto')
const email='smoke-'+randomUUID()+'@iqra.invalid',password=randomUUID()
// Evaluate on /login or /register, where the form holds the CSRF token.
const register=`(async()=>{
 const response=await fetch('/account/register',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json',
  'X-CSRF-TOKEN':document.querySelector('[name=_token]').value},body:JSON.stringify(${JSON.stringify({email,password})})})
 if(!response.ok)throw Error('Test registration failed: '+response.status)
})()`
function remove(){
 const run=spawnSync(process.env.PHP||'php',['artisan','iqra:remove-smoke-account',email],{cwd:__dirname,encoding:'utf8'})
 console.log(run.status===0?run.stdout.trim():'Test account not removed. Set PHP to the php executable, then run: php artisan iqra:remove-smoke-account '+email)
}
module.exports={register,remove}
