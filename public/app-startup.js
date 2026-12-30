function loadPracticeData(data){
 // Keep the original surah numbers for audio URLs, bookmarks and saved progress.
 const indexed=data.map(source=>({meta:source.meta,text:[]}))
 indexed[0].chapters=[]
 data[0].chapters.forEach((chapter,k)=>{
   if(!isPracticeSurah(chapter.id))return
   indexed[0].chapters[chapter.id-1]=chapter
   data.forEach((source,j)=>indexed[j].text[chapter.id-1]=source.text[k])
 })
 ;[Q,M,E]=indexed
}
Promise.all([fetch('/quran-data').then(r=>r.json()),initAccount()]).then(([d,signedIn])=>{
 if(!signedIn){
   $('content').textContent=iqraText('Connect to the internet and sign in to use IQRA.')
   return
 }
 loadPracticeData(d)
 document.body.style.setProperty('--accent',get('theme','#176b59'))
 go(location.search.includes('account=1')?'Profile':practiceLink()||'Home')
 restorePractice()
 if(new URLSearchParams(location.search).has('account'))history.replaceState(null,'','/')
}).catch(()=>{$('content').textContent='Unable to load Quran data.'});



function practiceLink(){
 return location.hash==='#hafazan'?'Hafazan':location.hash==='#recitation'?'Check':null
}
window.addEventListener('hashchange',()=>{if(Q && practiceLink()){go(practiceLink());restorePractice()}})
function scheduleNewDay(){
 const next=new Date()
 next.setHours(24,0,0,0)
 setTimeout(()=>{
   if(Q && ['Home','Learn','Progress'].includes(page)) render()
   displayDates()
   scheduleNewDay()
 },Math.max(1,next.getTime()-Date.now()))
}
scheduleNewDay()


