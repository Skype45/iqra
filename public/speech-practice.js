let recognition = null
let audioJob=null
function cancelSpeech(){
 if(typeof cancelServiceRecording==='function')cancelServiceRecording()
 if(audioJob){
   audioJob.control.disabled=false
   if(audioJob.control.type==='file')audioJob.control.value=''
   audioJob=null
   if($('mic'))$('mic').disabled=false
 }
 stopInputTest()
 if(!recognition) return
 const session = recognition
 recognition = null
 session.abort()
 $('mic').disabled = false
 $('mic').textContent = 'Start recitation'
 $('mic').classList.remove('listening')
}
function speak(browserOnly=false){
 stopInputTest()
 if(!window.isSecureContext){configureMic();return}
 // Ayat covered by the IQRA speech service are recorded and analysed there (recitation-service.js).
 if(typeof serviceRecording==='function' && serviceRecording())return finishServiceRecording()
 if(!browserOnly && typeof serviceMode==='function' && serviceMode())return recordForService()
 if(typeof scanUnavailable==='function' && scanUnavailable())return
 const button = $('mic'), status = $('micStatus')
 if(recognition){
   button.disabled = true
   status.textContent = 'Finishing…'
   recognition.stop()
   return
 }
 const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
 if(!Speech){
   status.textContent = 'Speech recognition unavailable. Upload audio or type your Arabic recitation below.'
   return
 }
 $('audio')?.pause()
 const session = recognition = new Speech()
 session.lang = 'ar-SA'
 session.continuous = page==='Check' && $('testType').value==='full'
 let transcript=''
 button.disabled = true
 status.textContent = 'Starting microphone…'
 const messages = {
   'no-speech':'No speech detected. Check your microphone input and mute switch, then press Start recitation again.',
   aborted:'Listening interrupted. Press Start recitation to try again.',
   'not-allowed':'Allow microphone access in your browser and system settings, then try again.',
   'audio-capture':'Microphone unavailable. Check the selected input device.',
   network:'Check your internet connection and try again.'
 }
 function finish(message){
   if(recognition !== session) return
   recognition = null
   button.disabled = false
   button.textContent = 'Start recitation'
   button.classList.remove('listening')
   status.textContent = message
 }
 session.onstart = () => {
   if(recognition !== session) return
   button.disabled = false
   button.textContent = 'Stop'
   button.classList.add('listening')
   status.textContent = 'Listening… Recite the ayah now.'
 }
 session.onresult = event => {
   if(recognition !== session) return
   transcript=Array.from(event.results,r=>r[0].transcript).join(' ')
   $('heard').value=transcript
   if(session.continuous){
     status.textContent='Listening... Press Stop when finished.'
     return
   }
   submitSpeech()
 }
 function submitSpeech(){
   finish('Recitation received.')
   evaluateText()
 }
 session.onerror = event => finish(messages[event.error] || 'Unable to recognise speech. Try again or type below.')
 session.onend = () => {if(recognition===session)transcript?submitSpeech():finish(messages['no-speech'])}
 try { session.start() } catch { finish('Could not start listening. Check your microphone and try again.') }
}
function nearWord(a,b){
 if(Math.min(a.length,b.length)<4 || Math.abs(a.length-b.length)>1)return false
 let k=0
 while(k<a.length && a[k]===b[k])k++
 return a.slice(k+Number(a.length>=b.length))===b.slice(k+Number(b.length>=a.length))
}
// Accept an ordinary alif only where the reference has a dagger alif.
function recitationMatcher(original){
 const plain=norm(original)
 const expanded=norm(original.replace(/\u0670/g,'ا'))
 return heard=>heard===plain||heard===expanded
}
function evaluateText(persist=true){
 const original=$('reference').textContent.split(/\s+/).filter(w=>norm(w))
 const a=original.map(norm),b=norm($('heard').value).split(' ').filter(Boolean)
 if(!b.length)return notify('Recite or type in Arabic first')
 if(b.length>500)return alert(iqraText('Recitation too long'))
 cancelSpeech()
 const matches=original.map(recitationMatcher)
 const d=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i===0?j:j===0?i:0))
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)
   d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(!matches[i-1](b[j-1])))
 let i=a.length,j=b.length
 const score=d[i][j]===0?100:Math.min(99,Math.round(100*(1-d[i][j]/Math.max(i,j)))),words=[]
 while(i||j){
   if(i&&j&&d[i][j]===d[i-1][j-1]+Number(!matches[i-1](b[j-1]))){
     const expected=a[--i],heard=b[--j]
     const kind=matches[i](heard)?0:nearWord(expected,heard)?1:2
     words.unshift({kind,text:original[i],heard:kind?heard:''})
   }else if(i&&d[i][j]===d[i-1][j]+1)words.unshift({kind:3,text:original[--i]})
   else words.unshift({kind:4,text:b[--j]})
 }
 const n=+$('surah').value
 const detail=$('testType').value==='full'?sequenceReport(n,$('heard').value):null
 recordWords(score,words,detail,persist)
}
// Shared by typed, browser-recognised and service-checked recitations.
// meta is saved with the attempt (e.g. source and model version); evidence is display-only.
function recordWords(score,words,detail,persist=true,meta={},evidence=null){
 const n=+$('surah').value,type=$('testType').value
 // Save error categories and reference words only. Never store the learner's transcript.
 const errors={}
 words.forEach((w,index)=>{
   if(w.kind)errors[index+1]={type:['','close','wrong','missed','extra'][w.kind],expected:w.kind===4?null:w.text}
 })
 if(persist)save('scores',[...get('scores',[]),{date:day(),mode:page,type,surah:n,errors,ayah:detail?0:+$('verse').value,name:Q.chapters[n-1].tr,score,sequence:detail?.sequence,...meta}])
 if(persist)activity()
 recallResult(score,words,detail,persist,evidence)
}

function restorePractice(){
 if(!practiceLink() || !$('surah'))return
 const params=new URLSearchParams(location.search)
 const n=Number(params.get('surah')),i=Number(params.get('ayah'))
 if(!isPracticeSurah(n)||!Number.isInteger(i)||!Q.text[n-1]?.[i-1])return
 $('surah').value=n
 choose()
 $('verse').value=i
 choose(false)
}
