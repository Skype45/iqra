// Recording and server analysis for ayat covered by the IQRA speech service (see /speech/coverage).
// Other ayat keep browser speech recognition in speech-practice.js. Audio is never stored: the
// server analyses it in memory, and the learner's copy stays on this device as an object URL.
let serviceAyat=null
let serviceAyatLoading=null
let recording=null
let lastClip=null
const RECORD_LIMIT=29

function loadServiceCoverage(){
 if(typeof fetch!=='function'){serviceAyat=new Set();return}
 serviceAyatLoading??=fetch('/speech/coverage',{cache:'no-store',headers:{Accept:'application/json'}})
   .then(r=>r.ok?r.json():{ayah_ids:[]})
   .then(c=>{serviceAyat=new Set(c.ayah_ids||[])})
   .catch(()=>{serviceAyat=new Set()})
   .finally(()=>{serviceAyatLoading=null;micNotice()})
 return serviceAyatLoading
}
function currentAyahId(){
 return String(+$('surah').value).padStart(3,'0')+String(+$('verse').value).padStart(3,'0')
}
function serviceMode(){
 if(page!=='Check' || !$('testType') || $('testType').value==='full')return false
 if(!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia)return false
 return !!serviceAyat?.has(currentAyahId())
}
function serviceRecording(){
 return !!recording
}
function micNotice(){
 const note=document.getElementById('micPrivacy')
 if(!note)return
 if(serviceAyat===null && !serviceAyatLoading)loadServiceCoverage()
 note.textContent=serviceMode()?
   'Privacy: your recording is sent to the IQRA server for analysis. It is processed in memory and not stored; only the word results are saved to your progress.':
   'Privacy: this check uses your browser\'s speech recognition. In Chrome and Edge your voice is sent to the browser provider (such as Google) to be transcribed. Use the keyboard option to avoid this.'
}
function resetMicButton(){
 const button=document.getElementById('mic')
 if(!button)return
 button.disabled=false
 button.textContent='Start recitation'
 button.classList.remove('listening')
}
function stopSession(session){
 clearTimeout(session.timer)
 clearInterval(session.tick)
 session.stream.getTracks().forEach(track=>track.stop())
}
async function recordForService(){
 const button=$('mic'),status=$('micStatus')
 document.querySelectorAll('audio').forEach(audio=>audio.pause()) // never record over reference playback
 button.disabled=true
 status.textContent='Starting microphone…'
 let stream
 try{
   stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false}})
 }catch(error){
   button.disabled=false
   status.textContent=['NotAllowedError','SecurityError'].includes(error.name)?
     'Allow microphone access in your browser and system settings, then try again.':
     'Microphone unavailable. Check the selected input device.'
   return
 }
 if(!button.isConnected || recording){stream.getTracks().forEach(track=>track.stop());return}
 const recorder=new MediaRecorder(stream)
 const session=recording={recorder,stream,chunks:[],started:Date.now()}
 recorder.ondataavailable=event=>{if(event.data.size)session.chunks.push(event.data)}
 recorder.onstop=()=>{
   stopSession(session)
   if(recording===session)recording=null
   if(!session.cancelled)submitRecording(new Blob(session.chunks,{type:recorder.mimeType}),session)
 }
 stream.getAudioTracks()[0].onended=()=>{
   if(recording!==session)return
   session.interrupted=true
   if(recorder.state!=='inactive')recorder.stop()
 }
 recorder.start()
 session.timer=setTimeout(finishServiceRecording,RECORD_LIMIT*1000)
 session.tick=setInterval(()=>{
   status.textContent='Recording… '+Math.floor((Date.now()-session.started)/1000)+' s · Press Stop when finished.'
 },1000)
 button.disabled=false
 button.textContent='Stop'
 button.classList.add('listening')
 status.textContent='Recording… Recite the ayah now.'
}
function finishServiceRecording(){
 const session=recording
 if(!session || session.recorder.state==='inactive')return
 $('mic').disabled=true
 session.recorder.stop()
}
function cancelServiceRecording(message){
 const session=recording
 if(!session)return
 recording=null
 session.cancelled=true
 if(session.recorder.state!=='inactive')session.recorder.stop()
 stopSession(session)
 resetMicButton()
 if(message && document.getElementById('micStatus'))$('micStatus').textContent=message
}
document.addEventListener?.('visibilitychange',()=>{
 if(document.hidden && recording)cancelServiceRecording('Recording stopped because IQRA was hidden. Press Start recitation to try again.')
})
function keepClip(blob){
 if(lastClip)URL.revokeObjectURL(lastClip)
 lastClip=URL.createObjectURL(blob)
}
async function submitRecording(blob,session){
 resetMicButton()
 const button=document.getElementById('mic'),status=document.getElementById('micStatus')
 if(!button?.isConnected)return
 if(session.interrupted){status.textContent='Recording interrupted. Press Start recitation to try again.';return}
 const job=audioJob={control:button}
 button.disabled=true
 status.textContent='Uploading recording…'
 try{
   let pcm
   try{pcm=await encodeClip(blob,30)}
   catch(error){throw Error(error.name==='EncodingError'?'Recording could not be decoded. Please try again.':error.message)}
   if(audioJob!==job)return
   status.textContent='Analysing recording…'
   const result=await serviceCheck(pcm,currentAyahId())
   if(audioJob!==job)return
   keepClip(blob)
   status.textContent='Transcript received.'
   showServiceResult(result,true)
 }catch(error){
   if(audioJob!==job)return
   status.textContent=error.message
   if(error.code==='service_unavailable'){
     const fallback=document.createElement('button')
     fallback.className='retry'
     fallback.textContent='Use browser recognition'
     fallback.onclick=()=>speak(true)
     status.append(' ',fallback)
   }
 }finally{
   if(audioJob===job){
     audioJob=null
     button.disabled=false
   }
 }
}
async function serviceCheck(pcm,ayah){
 const response=await fetch('/speech/check',{method:'POST',cache:'no-store',
   headers:{Accept:'application/json','Content-Type':'application/json','X-CSRF-TOKEN':document.querySelector('meta[name=csrf-token]').content},
   body:JSON.stringify({pcm,ayah,mode:'check'})})
 let body={}
 try{body=await response.json()}catch{}
 if(!response.ok){
   const error=Error(response.status===429?'Too many attempts. Try again in a minute.':
     response.status===419?'Refresh your session.':
     body.message||'Unable to process audio. Try a clearer recording.')
   error.code=body.code||(response.status===503?'service_unavailable':'error')
   throw error
 }
 return body
}
// Server word statuses mapped onto the existing result kinds: 0 correct … 4 extra.
const SERVICE_KINDS={match:0,uncertain:1,possible_substitution:2,possible_omission:3,possible_addition:4}
function serviceWords(rows){
 return rows.map(row=>{
   const kind=SERVICE_KINDS[row.status]
   return {kind,text:kind===4?row.heard:row.expected,heard:kind===1||kind===2?row.heard:''}
 })
}
function showServiceResult(result,persist){
 if(!result.word_alignment || !norm(result.transcript?.text||''))
   throw Error('No Arabic speech recognized. Try again with a clearer recording.')
 const summary=result.word_summary
 const score=Math.round(100*summary.match/Math.max(1,summary.expected_words))
 $('heard').value=result.transcript.text
 recordWords(score,serviceWords(result.word_alignment),null,persist,
   {source:'service',ayah_id:result.ayah_id,model_version:result.model_version,asr_model:result.models?.asr||null},result)
}
const SERVICE_WARNINGS={
 low_snr:'Background noise is high. Try a quieter place.',
 some_clipping:'Your recording is a little distorted. Move slightly back from the microphone.',
 very_short:'The recording is very short.',
 tempo_mismatch:'Your pace differs a lot from the reference reciters, so the similarity values are less reliable.',
 basmala_recited:'A Basmala before the ayah was recognised and skipped.'
}
function seconds(ms){
 return ms==null?'':(ms/1000).toFixed(1)
}
function evidencePanel(result){
 const labels={uncertain:'Uncertain',possible_substitution:'Possible substitution',possible_omission:'Possibly missed',possible_addition:'Possible extra'}
 const notes=result.warnings.filter(w=>SERVICE_WARNINGS[w.code]).map(w=>SERVICE_WARNINGS[w.code])
 const references=result.acoustic_distance?.references||[]
 return `<details class="recBreak serviceEvidence" open><summary><strong>Recording analysis (experimental)</strong></summary>
 <p>Word results come from automatic speech recognition, which can mishear correct recitation. Treat them as prompts to listen again, not as a judgement of your tajwid.</p>
 ${lastClip?`<p><small>Your recording (kept on this device only)</small><br><audio controls src="${lastClip}"></audio></p>`:''}
 <h4>Words to review</h4>
 ${result.findings.length?`<ul class="serviceFindings">${result.findings.map(f=>`<li><span lang="ar" dir="rtl">${esc(f.word||'')}</span> · <span>${labels[f.type]||f.type}</span>${f.start_ms!=null?` · ${seconds(f.start_ms)}–${seconds(f.end_ms)} s`:''}</li>`).join('')}</ul>`:'<p>No words to review.</p>'}
 <h4>Audio quality</h4><p>${result.audio_quality.status==='ok'?'Good':'Usable with warnings'}</p>
 ${notes.map(note=>`<p>${note}</p>`).join('')}
 ${references.length?`<h4>Similarity to reference reciters</h4>
 <ul class="serviceFindings">${references.map(r=>`<li>${esc(r.name)} · ${r.distance}</li>`).join('')}</ul>
 <p><small>Lower means more similar by sound features only. Not calibrated and not a pronunciation score.</small></p>`:''}
 <p><small translate="no">${esc(result.model_version)} · ${esc(result.models?.asr||'')}</small></p></details>`
}
