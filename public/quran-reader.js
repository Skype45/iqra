function ayahSource(n,i){
 if(!isPracticeSurah(n))return ''
 return 'https://everyayah.com/data/'+get('reciter','Husary_Muallim_128kbps')+'/'+String(n).padStart(3,'0')+String(i).padStart(3,'0')+'.mp3'
}
function startAudio(audio){
 audio.play().catch(error=>{
   if(error.name!=='AbortError' && audio.isConnected)notify('Audio unavailable. Please try again.')
 })
}
function play(n,i){
 if(!practiceKey(n+':'+i))return
 const audio=$('audio')
 audio.src=ayahSource(n,i)
 startAudio(audio)
}
function bookmark(n,i){if(!practiceKey(n+':'+i))return;let a=get('marks',[]),k=n+':'+i;save('marks',a.includes(k)?a.filter(x=>x!==k):[...a,k]);document.getElementById("mark-"+i)?.setAttribute("aria-pressed",!a.includes(k))}
function jump(n,i){read(n);$('ayah-'+i)?.scrollIntoView()}
