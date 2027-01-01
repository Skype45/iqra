let member=null, personal={}, syncTimer, syncing=false, conflict=false
const syncedKeys=['quizHistory','cardRatings','pronunciation','foundation','name','marks','days','scores','theme','reciter','translation','fullSurah','lastSurah','recent','profilePhoto','journeyV1','goal','revisionPlan','quiz','landscape','collection','lessonStars','learnSounds']
const stateKey=id=>'iqra-cache-'+id
function getData(k,d){
 try{return (member?personal[k]:JSON.parse(localStorage.getItem(k)))??d}catch{return d}
}
function saveData(k,value){
 if(!member){localStorage.setItem(k,JSON.stringify(value));return}
 if(localStorage.getItem('iqra-active')!==String(member.id)){location.reload();return}
 personal[k]=value
 cacheAccount(true)
 clearTimeout(syncTimer)
 syncTimer=setTimeout(syncNow,900)
}
function cacheAccount(dirty){
 try{
   localStorage.setItem(stateKey(member.id),JSON.stringify({id:member.id,revision:member.revision,email:member.email,personal,dirty}))
   localStorage.setItem('iqra-active',member.id)
 }catch{notify('Browser storage full. Keep this tab open until sync finishes.')}
}
function syncLabel(message){if($('syncStatus'))$('syncStatus').textContent=message}
async function api(url,data){
 const response=await fetch(url,{method:data?'POST':'GET',cache:'no-store',
 headers:{Accept:'application/json','Content-Type':'application/json','X-CSRF-TOKEN':document.querySelector('meta[name=csrf-token]').content},
 body:data?JSON.stringify(data):undefined})
 const result=await response.json()
 if(!response.ok){
   if(response.status===409)conflict=true
   if(response.status===401)location.replace('/login')
   throw Error(response.status===429?'Too many attempts. Try again in a minute.':response.status===422?result.message:response.status===409?'Sync conflict. Open Profile to resolve.':response.status===419?'Refresh your session.':'Request failed. Please try again.')
 }
 if(result.csrf)document.querySelector('meta[name=csrf-token]').content=result.csrf
 return result
}
async function syncNow(){
 if(!member || syncing || conflict)return false
 clearTimeout(syncTimer)
 const account=member
 const snapshot=JSON.stringify(personal)
 if(snapshot===account.snapshot){cacheAccount(false);return true}
 syncing=true
 syncLabel('Saving…')
 try{
   const result=await api('/sync',{snapshot,member:account.id,revision:account.revision})
   if(account!==member)return false
   account.revision=result.revision
   account.snapshot=snapshot
   const changed=snapshot!==JSON.stringify(personal)
   cacheAccount(changed)
   if(changed){clearTimeout(syncTimer);syncTimer=setTimeout(syncNow,500)}
   syncLabel('Saved to your account')
   return !changed
 }catch(e){
   syncLabel(e.message)
   if(conflict && $('resolve'))$('resolve').hidden=false
   notify(conflict?e.message:'Sync pending. Check your connection or sign in again.')
   return false
 }finally{syncing=false}
}
function useAccount(state,force=false){
 member=state.id?state:null
 conflict=false
 personal={}
 if(member){
   const cached=JSON.parse(localStorage.getItem(stateKey(member.id))||'null')
   personal=JSON.parse(member.snapshot||'{}')
   if(!force && cached?.dirty){
     personal=cached.personal
     conflict=cached.revision!==member.revision
     if(!conflict)setTimeout(syncNow,400)
   }else cacheAccount(false)
 }else localStorage.removeItem('iqra-active')
 document.body.style.setProperty('--accent',getData('theme','#176b59'))
}
window.addEventListener('storage',event=>{
 if(event.key==='iqra-active' && event.newValue!==(member?String(member.id):null)) location.reload()
})

// Resolves to whether a member is signed in, or was on this device when offline.
async function initAccount(){
 try{
   const state=await api('/account')
   pushReady=state.push
   useAccount(state)
   if(!member)location.replace('/login')
 }catch{
   const cached=JSON.parse(localStorage.getItem(stateKey(localStorage.getItem('iqra-active')))||'null')
   if(cached){member=cached;personal=cached.personal}
 }
 return !!member
}
async function signOut(){
 try{
   if(syncing||conflict||(JSON.parse(localStorage.getItem(stateKey(member.id))||'{}').dirty && !await syncNow())){
     notify('Finish syncing or resolve changes before signing out.')
     return
   }
   const state=await api('/account/logout',{})
   clearTimeout(syncTimer)
   localStorage.removeItem(stateKey(member.id))
   useAccount(state)
   location.replace('/login')
 }catch(e){notify(e.message)}
}
// Not shown offline: the cached account does not say how the member signs in.
function accountSettings(){
 return `${member.password?`<details><summary>Change password</summary>
 <form class="accountForm" onsubmit="event.preventDefault();changePassword(this)">
 <input hidden type="email" autocomplete="username" value="${esc(member.email)}">
 <label>Current password<input type="password" name="current" required maxlength="128" autocomplete="current-password"></label>
 <label>New password<input type="password" name="password" required minlength="6" maxlength="128" autocomplete="new-password"></label>
 <label>Confirm password<input type="password" name="password_confirmation" required minlength="6" maxlength="128" autocomplete="new-password"></label>
 <p>Your other devices will be signed out.</p><button>Save password</button></form></details>`:''}
 <details><summary>Delete account</summary>
 <form class="accountForm" onsubmit="event.preventDefault();deleteAccount(this)">
 <p>This permanently deletes your progress, backup, class work and recordings. Archived classes you teach are deleted with their work. It cannot be undone.</p>
 <label>${member.password?'Current password':'Type your email address to confirm'}<input type="${member.password?'password':'email'}" name="confirm" required maxlength="254" autocomplete="${member.password?'current-password':'off'}"></label>
 <button class="dangerButton">Delete my account</button></form></details>`
}
async function changePassword(form){
 const button=form.querySelector('button')
 button.disabled=true
 try{
   await api('/account/password',Object.fromEntries(new FormData(form)))
   form.reset()
   form.parentElement.open=false
   notify('Password changed.')
 }catch(e){notify(e.message)}finally{button.disabled=false}
}
async function deleteAccount(form){
 if(syncing){notify('Finish syncing or resolve changes before signing out.');return}
 if(!confirm(iqraText('Delete your account permanently?')))return
 const button=form.querySelector('button')
 button.disabled=true
 clearTimeout(syncTimer)
 try{
   const reminder=await navigator.serviceWorker?.getRegistration().then(r=>r?.pushManager?.getSubscription()).catch(()=>null)
   await api('/account/delete',{confirm:form.elements.confirm.value,endpoint:reminder?.endpoint})
   clearTimeout(syncTimer)
   localStorage.removeItem(stateKey(member.id))
   useAccount({})
   await reminder?.unsubscribe().catch(()=>{})
   location.replace('/login')
 }catch(e){
   notify(e.message)
   button.disabled=false
   syncTimer=setTimeout(syncNow,900)
 }
}
async function reconcile(action){
 if(syncing || !confirm(iqraText(action==='local'?'Replace server data with this device’s progress?':'Replace local changes with the selected server copy?')))return
 try{
   const state=await api('/account')
   if(state.id!==member.id)throw Error('Sign in again.')
   if(action==='local'){
     member.revision=state.revision
     member.snapshot=state.snapshot
     conflict=false
     if(!await syncNow())return
   }else{
     if(action==='restore')await api('/sync',{member:member.id,revision:state.revision,restore:true})
     useAccount(await api('/account'),true)
   }
   go('Profile')
 }catch(e){notify(e.message)}
}
function importGuest(){
 if(!confirm(iqraText('Copy guest progress and settings into your empty account?')))return
 for(const key of syncedKeys){
   const value=localStorage.getItem(key)
   if(value!==null)saveData(key,JSON.parse(value))
 }
 document.body.style.setProperty('--accent',getData('theme','#176b59'))
 go('Profile')
}
function accountPanel(){
 return `<article class="hub"><h3>Account &amp; backup</h3>${member?`
 <strong>${esc(member.email)}</strong><p id="syncStatus" role="status">${conflict?'This device and the server both have changes.':'Progress syncs after each change. Reload to fetch updates from other devices.'}</p>
 <div id="resolve" ${conflict?'':'hidden'}><button onclick="reconcile('local')">Keep this device</button></div>
 <button onclick="reconcile('server')">Load server copy</button>
 ${member.revision>1?'<button onclick="reconcile(\'restore\')">Restore previous save</button>':''}
 ${!Object.keys(personal).length?'<button onclick="importGuest()">Import guest data</button>':''}
 <a class="authLink" href="/class">${member.role==='general'?'Learn with a teacher':'My class'}</a>${member.role==='teacher'?' <a class="authLink" href="/teacher">Teacher</a>':member.role==='admin'?' <a class="authLink" href="/admin">Admin</a>':''}
 <button onclick="signOut()">Sign out</button>
 ${member.password===undefined?'':accountSettings()}`:`
 <p>Save your progress and photo across devices. Guest data stays on this device unless imported.</p>
 <a class="authLink" href="/login">Sign in</a> <a class="authLink" href="/register">Register</a>`}</article>`
}
function circlesPage(){
 if(!member)return '<article><h3>Private circles</h3>Sign in to join a shared challenge. <button onclick="go(\'Profile\')">Profile</button></article>'
 setTimeout(()=>circleAction('list'),0)
 return `<article class="hub"><h3>Start a private circle</h3>
 <p>Only people with your invite code can join. Members see the group total and member count. Share your contribution when you choose.</p>
 <form onsubmit="event.preventDefault();circleAction('create')">
 <input required id="circleTitle" placeholder="Group name" maxlength="70">
 <select id="kind" onchange="$('groupGoal').hidden=['khatam','30 days'].includes(this.value)">
 <option value="family">Family goal</option><option value="friends">Friends</option><option value="khatam">Group practice (164 ayat)</option><option value="30 days">30 days</option></select>
 <input type="number" aria-label="Target ayat" id="groupGoal" min="1" max="100000" value="100">
 <button>Create</button></form>
 <form onsubmit="event.preventDefault();circleAction('join',$('invite').value.trim())"><input required id="invite" placeholder="Private invite code"><button>Join</button></form></article><div id="groups"></div>`
}
async function circleAction(action,code){
 try{
   if(action==='share' && !(await syncNow()))return notify('Finish syncing in Profile before sharing.')
   const payload={action,code}
   if(action==='create')Object.assign(payload,{title:$('circleTitle').value,kind:$('kind').value,goal:+$('groupGoal').value})
   const groups=await api('/circles',payload)
   if(!$('groups'))return
   $('groups').innerHTML=groups.map(g=>`<article class="hub"><h3>${esc(g.title)}</h3>
   ${esc(g.kind)} · ${g.members} members · ${g.total}/${g.goal} ${g.kind==='30 days'?'active days':'ayat'}
   ${meter(g.total,g.goal)}
   <p>${g.total>=g.goal?'Goal reached!':Math.floor(g.total/g.goal*4)*25+'% milestone reached'} · ${g.kind==='khatam'?'Share unique practice ayat read':g.kind==='30 days'?'Active group days since joining · Ends '+new Date((g.created+2592000)*1000).toLocaleDateString():'Ayat read since joining'}</p>
   Invite <code>${esc(g.code)}</code><br>
   <button onclick="circleAction('share','${g.code}')">Share progress</button>
   <button onclick="if(confirm(iqraText('Leave this circle and remove your contribution?')))circleAction('leave','${g.code}')">Leave</button></article>`).join('')
 }catch(e){notify(e.message)}
}
