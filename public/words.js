function arabicWords(text,n,i){
 if(!isPracticeSurah(n))return ''
 const parts=text.split(' ')
 return parts.map((word,index)=>`<span class="qWord" role="button" tabindex="0" data-ref="${n}:${i}" data-index="${index}">${esc(word)}</span>`).join(' ')
}
function wordSource(ref,index){
 if(!practiceKey(ref))return ''
 const [n,i]=ref.split(':').map(Number)
 // The audio CDN numbers spoken words, skipping standalone pause marks.
 // API audio_url can count those marks; use the displayed word position instead.
 const key=[n,i,index+1]
 return 'https://audio.qurancdn.com/wbw/'+key.map(num=>String(num).padStart(3,'0')).join('_')+'.mp3'
}
const wordInfo=new Map()
async function lookupWord(word){
 const ref=word.dataset.ref
 if(!practiceKey(ref))return
 if(!wordInfo.has(ref)){
   const request=fetch('https://api.quran.com/api/v4/verses/by_key/'+ref+'?words=true&language=en')
     .then(response=>response.json())
     .then(data=>data.verse.words.filter(w=>w.char_type_name==='word'))
     .catch(()=>{wordInfo.delete(ref);return []})
   wordInfo.set(ref,request)
 }
 return (await wordInfo.get(ref))[+word.dataset.index]
}
let activeWord,wordPlayer,hoverTimer,hoverWord
function hideHint(){
 clearTimeout(hoverTimer)
 hoverWord=null
 $('wordHint')?.remove()
}
function hintWord(word){
 hideHint()
 hoverWord=word
 hoverTimer=setTimeout(async()=>{
   const info=await lookupWord(word)
   if(hoverWord!==word||!word.isConnected||!info?.translation?.text)return
   const hint=document.createElement('div')
   hint.id='wordHint'
   hint.textContent=info.translation.text
   document.body.append(hint)
   const rect=word.getBoundingClientRect()
   hint.style.left=Math.max(6,Math.min(innerWidth-hint.offsetWidth-8,rect.left+(rect.width-hint.offsetWidth)/2))+'px'
   const y=rect.top-hint.offsetHeight
   hint.style.top=(y<document.querySelector('.readerBar').offsetHeight?rect.bottom:y)+'px'
 },200)
}
function stopWord(){
 hideHint()
 if(wordPlayer){
   wordPlayer.pause()
   wordPlayer=null
 }
 activeWord?.classList.remove('selectedWord')
 activeWord=null
 $('wordPanel')?.remove()
}
async function pronounce(word){
 stopWord()
 const audio=$('audio')
 audio.onended=null
 audio.pause()
 audio.hidden=true
 activeWord=word
 word.classList.add('selectedWord')
 const ref=word.dataset.ref,index=+word.dataset.index
 const group=word.parentElement.querySelectorAll('.qWord')
 const panel=document.createElement('div')
 panel.id='wordPanel'
 panel.setAttribute('role','region')
 panel.setAttribute('aria-label','Word pronunciation')
 panel.innerHTML=`<button title="Previous word" aria-label="Previous word" ${index===0?'disabled':''}>←</button>
 <div class="wordDetails"><strong lang="ar" dir="rtl"></strong><div aria-live="polite">Loading meaning…</div></div>
 <button title="Replay" aria-label="Replay word">▶</button>
 <button title="Next word" aria-label="Next word" ${index===group.length-1?'disabled':''}>→</button>
 <button title="Close" aria-label="Close word details">×</button>`
 document.body.append(panel)
 panel.querySelector('strong').textContent=word.textContent
 const [prev,replay,next,close]=panel.querySelectorAll('button')
 const move=target=>{
   pronounce(target)
   target.focus({preventScroll:true})
 }
 const box=word.getBoundingClientRect()
 if(box.bottom>panel.getBoundingClientRect().top||box.top<document.querySelector('.readerBar').offsetHeight)word.scrollIntoView({block:'center'})
 prev.onclick=()=>move(group[index-1])
 next.onclick=()=>move(group[index+1])
 replay.onclick=()=>pronounce(word)
 close.onclick=()=>{stopWord();word.focus({preventScroll:true})}
 const player=wordPlayer=new Audio(wordSource(ref,index))
 player.play().catch(()=>{
   if(wordPlayer===player)notify('Word audio unavailable. Check your connection and try again.')
 })
 const info=await lookupWord(word)
 if(activeWord===word)panel.querySelector('[aria-live]').textContent=
   [info?.translation?.text,info?.transliteration?.text].filter(Boolean).join(' · ')||'Word details unavailable'
}
function enableWords(){
 const passage=$('passage')
 passage.addEventListener('pointerover',e=>{
   if(e.pointerType==='mouse' && e.target.matches('.qWord'))hintWord(e.target)
 })
 passage.addEventListener('pointerout',e=>{if(e.target===hoverWord)hideHint()})
 passage.addEventListener('click',e=>{
   if(e.target.matches('.qWord')&&!window.getSelection()?.toString())pronounce(e.target)
 })
 passage.addEventListener('keydown',e=>{
   if(e.target.matches('.qWord')&&['Enter',' '].includes(e.key)){
     e.preventDefault()
     if(!e.repeat)pronounce(e.target)
   }
 })
 $('audio').addEventListener('play',stopWord)
}
if(typeof document.addEventListener==='function'){
 document.addEventListener('keydown',e=>{if(e.key==='Escape')stopWord()})
 window.addEventListener('scroll',hideHint,{passive:true})
 window.addEventListener('pagehide',stopWord)
}
