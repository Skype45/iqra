// Recording and server analysis for ayat covered by the IQRA speech service (see /speech/coverage).
// Other ayat keep browser speech recognition in speech-practice.js. Audio is never stored: the
// server analyses it in memory, and the learner's copy stays on this device as an object URL.
let serviceAyat=null
let serviceAvailable=false
let serviceDetectors=null
let lastScan=null
let serviceAyatLoading=null
let recording=null
let lastClip=null
const RECORD_LIMIT=29

function loadServiceCoverage(){
 if(typeof fetch!=='function'){serviceAyat=new Set();return}
 serviceAyatLoading??=fetch('/speech/coverage',{cache:'no-store',headers:{Accept:'application/json'}})
   .then(r=>r.ok?r.json():{ayah_ids:[]})
   .then(c=>{serviceAyat=new Set(c.ayah_ids||[]);serviceAvailable=!!c.available;serviceDetectors=c.detectors||[]})
   .catch(()=>{serviceAyat=new Set();serviceAvailable=false;serviceDetectors=[]})
   .finally(()=>{serviceAyatLoading=null;micNotice()})
 return serviceAyatLoading
}
function currentAyahId(){
 return String(+$('surah').value).padStart(3,'0')+String(+$('verse').value).padStart(3,'0')
}
function serviceMode(){
 if(page!=='Check' || !$('testType') || $('testType').value==='full')return false
 if(!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia)return false
 if($('testType').value==='scan')return serviceAvailable
 return !!serviceAyat?.has(currentAyahId())
}
function scanMode(){
 return page==='Check' && $('testType')?.value==='scan'
}
// Scan needs the server; browser recognition cannot identify ayat.
function scanUnavailable(){
 if(!scanMode() || serviceMode())return false
 $('micStatus').textContent='Scan needs the IQRA speech service, which is unavailable right now. Choose an ayah instead.'
 return true
}
function serviceRecording(){
 return !!recording
}
function micNotice(){
 const note=document.getElementById('micPrivacy')
 if(!note)return
 if(serviceAyat===null && !serviceAyatLoading)loadServiceCoverage()
 note.textContent=serviceMode()||scanMode()?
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
   keepClip(blob)
   await analysePcm(pcm,true,()=>audioJob===job,status)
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
// Check the selected ayah, or identify it first in Scan mode. current() turns false if the user moved on.
async function analysePcm(pcm,persist,current,status){
 if(!scanMode()){
   const result=await serviceCheck(pcm,currentAyahId())
   if(!current())return
   status.textContent='Recitation received.'
   return showServiceResult(result,persist)
 }
 const result=await servicePost('/speech/scan',{pcm,mode:'check'})
 if(!current())return
 lastScan={pcm,persist,result}
 if(result.status==='match')return useScanCandidate(result.candidates[0],result.check)
 status.textContent=result.message||'No practice ayah matched the recording.'
 if(result.status==='ambiguous')$('results').innerHTML=scanChoices(result)
}
function serviceCheck(pcm,ayah){
 return servicePost('/speech/check',{pcm,ayah,mode:'check'})
}
function scanChoices(result){
 return `<div class="recPanel scanChoices"><b>Which ayah did you recite?</b>
 ${result.candidates.map(c=>`<button class="retry" onclick="chooseScan('${c.ayah_id}')"><span translate="no">${esc(Q.chapters[c.surah-1].tr)} · ${c.ayah}</span><span class="arabic" lang="ar" dir="rtl">${esc(c.text)}</span></button>`).join('')}
 <small>Several ayat match this recording, so IQRA will not choose for you.</small></div>`
}
function chooseScan(ayahId){
 const candidate=lastScan?.result.candidates.find(c=>c.ayah_id===ayahId)
 if(candidate)return useScanCandidate(candidate,null)
}
// Select the identified ayah as an ordinary ayah test, then show its result with the same engine.
async function useScanCandidate(candidate,check){
 const scan=lastScan
 $('testType').value='ayah'
 $('surah').value=candidate.surah
 choose() // also cancels any pending job, so a new one starts below
 $('verse').value=candidate.ayah
 choose(false)
 const identified=()=>{
   const label=document.createElement('b'),name=document.createElement('span')
   label.textContent='Identified ayah'
   name.translate=false
   name.textContent=' '+Q.chapters[candidate.surah-1].tr+' · '+candidate.ayah
   $('micStatus').replaceChildren(label,name)
 }
 if(!candidate.assessable){
   // Outside assessment coverage: score the scan transcript with the ordinary word check.
   $('heard').value=scan.result.transcript.text
   evaluateText(scan.persist)
   return identified()
 }
 if(!check){
   const job=audioJob={control:$('mic')}
   $('mic').disabled=true
   $('micStatus').textContent='Analysing recording…'
   let failure=null
   try{check=await serviceCheck(scan.pcm,candidate.ayah_id)}catch(error){failure=error}
   if(audioJob!==job)return
   audioJob=null
   $('mic').disabled=false
   if(failure){$('micStatus').textContent=failure.message;return}
 }
 try{showServiceResult(check,scan.persist,{scan:true})}
 catch(error){$('micStatus').textContent=error.message;return}
 identified()
}
async function servicePost(url,data){
 const response=await fetch(url,{method:'POST',cache:'no-store',
   headers:{Accept:'application/json','Content-Type':'application/json','X-CSRF-TOKEN':document.querySelector('meta[name=csrf-token]').content},
   body:JSON.stringify(data)})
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
function showServiceResult(result,persist,extra={}){
 if(!result.word_alignment || !norm(result.transcript?.text||''))
   throw Error('No Arabic speech recognized. Try again with a clearer recording.')
 const summary=result.word_summary
 const additions=result.word_alignment.filter(row=>row.status==='possible_addition').length
 const total=Math.max(1,summary.expected_words+additions)
 const score=summary.match===total?100:Math.min(99,Math.round(100*summary.match/total))
 $('heard').value=result.transcript.text
 recordWords(score,serviceWords(result.word_alignment),null,persist,
   {source:'service',ayah_id:result.ayah_id,model_version:result.model_version,asr_model:result.models?.asr||null,...extra},result)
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
// Drill letters in the words to review: a prompt to practise, not a diagnosis of which letter was wrong.
function letterLinks(words){
 if(typeof lettersToPractise!=='function')return ''
 const found=lettersToPractise(words).slice(0,4)
 return found.length?`<h4>Letters to practise</h4><p>These words contain letters that learners often confuse. Practising them may help.</p>
 <div class="row">${found.map(i=>`<button onclick="practiseLetter(${i})"><b lang="ar">${alphabet[i]}</b> ${letterNames[i]}</button>`).join('')}</div>`:''
}
function evidencePanel(result){
 const labels={uncertain:'Uncertain',possible_substitution:'Possible substitution',possible_omission:'Possibly missed',possible_addition:'Possible extra'}
 const notes=result.warnings.filter(w=>SERVICE_WARNINGS[w.code]).map(w=>SERVICE_WARNINGS[w.code])
 const references=result.acoustic_distance?.references||[]
 return `<details class="recBreak serviceEvidence" open><summary><strong>Recording analysis (experimental)</strong></summary>
 <p>Word results are automatic and can mishear correct recitation. Treat them as prompts to listen again, not as a judgement of your tajwid.</p>
 ${lastClip?`<p><small>Your recording (kept on this device only)</small><br><audio controls src="${lastClip}"></audio></p>`:''}
 <h4>Words to review</h4>
 ${result.findings.length?`<ul class="serviceFindings">${result.findings.map(f=>`<li><span lang="ar" dir="rtl">${esc(f.word||'')}</span> · <span>${labels[f.type]||f.type}</span>${f.start_ms!=null?` · ${seconds(f.start_ms)}–${seconds(f.end_ms)} s`:''}</li>`).join('')}</ul>`:'<p>No words to review.</p>'}
 ${letterLinks(result.findings.filter(f=>f.type!=='possible_addition').map(f=>f.word))}
 <h4>Audio quality</h4><p>${result.audio_quality.status==='ok'?'Good':'Usable with warnings'}</p>
 ${notes.map(note=>`<p>${note}</p>`).join('')}
 ${references.length?`<h4>Similarity to reference reciters</h4>
 <ul class="serviceFindings">${references.map(r=>`<li>${esc(r.name)} · ${r.distance}</li>`).join('')}</ul>
 <p><small>Lower means more similar by sound features only. Not calibrated and not a pronunciation score.</small></p>`:''}
 <p><small translate="no">${esc(result.model_version)} · ${esc(result.models?.asr||'')}</small></p></details>`
}
