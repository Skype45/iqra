const cacheName='iqra-shell-v61'
const files=['/companion.css','/language.js','/study-sky.svg','/academy.js','/assessment.js','/academy.css','/recall.css','/recall.js','/words.js','/pages.js','/corner.svg','/tabler-LICENSE.txt','/app-state.js','/quran-reader.js','/page-renderer.js','/speech-practice.js','/recitation-service.js','/microphone-settings.js','/app-startup.js','/account.js','/study-goals.js','/memorization-review.js','/daily-progress.js','/guided-lessons.js','/daily-flashcards.js','/quran-quiz.js','/garden-achievements.js','/install.js','/appearance.js','/journey.js','/dashboard.js','/studio.js','/motion.js','/theme.css','/sky.svg','/arabic-pattern.jpg','/AmiriQuran.ttf','/quran-data','/manifest.webmanifest','/iqra-192.png','/iqra-512.png']
files.push('/iqra.svg','/audio-clip.js','/notifications.js','/notifications.css')
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 await cache.addAll(files.map(file=>new Request(file,{cache:'reload'})))
 // Installed from a signed-in page. Never keep the login page as the offline app.
 const page=await fetch('/',{headers:{Accept:'text/html'}})
 if(!page.ok||page.redirected)throw Error('Sign in first')
 const html=await page.text()
 await cache.put('/',new Response(html.replace(/name="csrf-token" content="[^"]*"/,'name="csrf-token" content=""'),{headers:{'Content-Type':'text/html;charset=utf-8'}}))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('iqra-shell-')&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=='GET'||url.origin!==location.origin)return
 if(url.pathname==='/'){
   event.respondWith(fetch(event.request).catch(()=>caches.match('/')))
 }else if(files.includes(url.pathname)){
   event.respondWith((async()=>{
     const cache=await caches.open(cacheName)
     try{
       const response=await fetch(event.request,{cache:'no-cache'})
       if(response.ok){await cache.put(url.pathname,response.clone());return response}
       return await cache.match(url.pathname)||response
     }catch{return cache.match(url.pathname)}
   })())
 }
})
self.addEventListener('push',event=>event.waitUntil(self.registration.showNotification('A moment with IQRA',{
 body:'Your daily reading is ready whenever you are.',icon:'/iqra-192.png',tag:'iqra-daily'
})))
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil(clients.openWindow('/'))
})
