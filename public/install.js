let installEvent,pushReady=false
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault()
 installEvent=event
 if($('installApp'))$('installApp').hidden=false
})
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})
function reminderPanel(){
 const hour=localStorage.getItem('reminderTime')||'19:30'
 return `<article class="hub"><h3>Daily reminder</h3>
 <p>Choose a time on this device. ${pushReady?'Allow notifications for background reminders.':'Reminders appear while IQRA is open. Background delivery is not configured.'}</p>
 <input id="clock" aria-label="Reminder time" type="time" value="${esc(hour)}">
 <button onclick="setReminder(true)">Enable</button><button onclick="setReminder(false)">Pause</button>
 <p id="clockState" role="status">${localStorage.getItem('reminderTime')?'Scheduled at '+esc(hour):'Off'}</p>
 <h3>Install IQRA</h3>
 <button id="installApp" ${installEvent?'':'hidden'} onclick="installEvent.prompt();this.hidden=true;installEvent=null">Install app</button>
 <p>Use your browser’s Install or Add to Home Screen menu. Open once online and let the Quran download before reading offline. Audio and account sync need internet.</p></article>`
}
async function setReminder(enable){
 const time=$('clock').value
 if(enable&&!time)return notify('Select a reminder time.')
 const status=$('clockState')
 if(enable){localStorage.setItem('reminderTime',time);localStorage.removeItem('backgroundPush')}
 else localStorage.removeItem('reminderTime')
 status.textContent=enable?'In-app reminder at '+time:'Paused'
 try{
   if(!('serviceWorker' in navigator && 'PushManager' in window))return
   if(enable && (!pushReady || await Notification.requestPermission()!=='granted'))return
   const reg=await navigator.serviceWorker.ready
   let sub=await reg.pushManager.getSubscription()
   if(!sub && enable){
     const key=await (await fetch('/push-key.txt')).text()
     sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key.trim()})
   }
   if(!sub)return
   if(!enable){
     await sub.unsubscribe()
     localStorage.removeItem('backgroundPush')
   }
   await api('/reminders',{endpoint:sub.endpoint,clock:enable?time:null,zone:Intl.DateTimeFormat().resolvedOptions().timeZone})
   if(enable){
     localStorage.setItem('backgroundPush','yes')
     status.textContent='Notifications scheduled at '+time
   }
 }catch{status.textContent=enable?'In-app reminder only. Background setup failed.':'Check notification settings to confirm background reminders are off.'}
}
function checkClock(){
 const now=new Date()
 const time=localStorage.getItem('reminderTime')
 if(!time||localStorage.getItem('backgroundPush')||now.toTimeString().slice(0,5)!==time||localStorage.getItem('lastReminder')===day())return
 localStorage.setItem('lastReminder',day())
 notify('Take a moment for your daily reading.')
}
setInterval(checkClock,15000)
window.addEventListener('online',async()=>{
 try{
   const state=await api('/account')
   if(member && state.id===member.id && JSON.parse(localStorage.getItem(stateKey(member.id))||'{}').dirty)syncNow()
 }catch{}
})