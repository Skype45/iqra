const levels={
 Foundation:[1], Beginner:[108,112,113,114,103,110,111,109],
 Intermediate:[105,106,107,104,102,101,100,99], Advanced:[98,97,96,95,94,93]
}
function levelOptions(){
 return Object.entries(levels).map(([level,ids])=>`<optgroup label="${level}">${ids.map(n=>`<option value="${n}">${n}. ${esc(Q.chapters[n-1].tr)}</option>`).join('')}</optgroup>`).join('')
}
function testPicker(){
 return `<label class="recPick"><span>Assessment</span><select id="testType" onchange="changeTest()">
 <option value="ayah">Ayah test</option><option value="full">Full surah</option>
 <option value="continue">Continue the ayah</option><option value="random">Random · studied ayat</option>
 <option value="scan">Scan · identify any ayah</option>
 </select></label><div id="testCue"></div>`
}
function changeTest(){
 const mode=$('testType').value
 if(mode==='random'){
   const choices=reviewList().filter(([,r])=>isMemorized(r))
   if(!choices.length){
     notify('Mark an ayah as memorized in Hafazan first.')
     $('testType').value='ayah'
   }else{
     const [n,i]=choices[Math.floor(Math.random()*choices.length)][0].split(':')
     $('surah').value=n
     choose()
     $('verse').value=i
   }
 }
 if(mode==='full')$('verse').value=1
 choose(false)
}
function prepareTest(n,i){
 const upload=document.querySelector('.audioUpload')
 if(upload?.matches?.('details'))upload.outerHTML=audioUpload()
 const mode=$('testType').value
 $('surah').disabled=mode==='random'||mode==='scan'
 $('ayahPicker').hidden=mode==='full'||mode==='random'||mode==='scan'
 $('scope').options[0].disabled=mode==='continue'
 if(mode==='continue'&&i===1){
   $('verse').value=2
   return choose(false)
 }
 const full=mode==='full'
 $('micStatus').textContent=mode==='scan'?'IQRA identifies the ayah from your recording, then checks it.':'IQRA compares the Arabic transcript with the selected Quran text.'
 if(full)$('reference').textContent=Q.text[n-1].map((_,k)=>learnVerse(n,k+1)).join(' ')
 $('testCue').innerHTML=mode==='continue'?`<article>Continue after Ayah ${i-1}<div class="arabic" dir="rtl">${esc(learnVerse(n,i-1))}</div></article>`:
 mode==='random'?`<button onclick="changeTest()">Shuffle · Ayah ${i}</button>`:''
 $('promptText').textContent=mode==='scan'?'Recite one complete ayah from the practice surahs.':full?'Recite the entire surah in order. Press Stop when finished.':'Recite Ayah '+i+' from memory.'
 if(typeof micNotice==='function')micNotice()
}
// Use exact verse locations for order, with partial matches reported as uncertain.
function sequenceReport(n,heard){
 const tokens=norm(heard).split(' '),used=new Set(),positions=[],missing=[],uncertain=[]
 Q.text[n-1].forEach((_,k)=>{
   const line=norm(learnVerse(n,k+1)).split(' ')
   const start=tokens.findIndex((_,j)=>line.every((word,t)=>!used.has(j+t)&&tokens[j+t]===word))
   if(start<0){
     positions.push(-1)
     if(line.some(w=>tokens.includes(w)))uncertain.push(k+1)
     else missing.push(k+1)
   }else{
     positions.push(start)
     line.forEach((_,t)=>used.add(start+t))
   }
 })
 const misplaced=positions.flatMap((p,i)=>p>=0&&positions.some((q,j)=>q>=0&&(j-i)*(q-p)<0)?[i+1]:[])
 const sequence=Math.round(100*(positions.length-missing.length-uncertain.length-misplaced.length)/positions.length)
 return {sequence,missing,uncertain,misplaced}
}
function testFeedback(detail,words){
 const target=words.find(w=>w.kind===2||w.kind===3)
 const letter=target&&alphabet.indexOf(norm(target.text)[0])
 if(!detail && !(letter>=0))return ''
 return `<article class="assessmentInfo">${detail?`<strong>Ayah sequence · ${detail.sequence}%</strong>
 <p>Exact ayat in order. Partial matches need review.</p>
 ${[['Possibly skipped',detail.missing],['Incomplete or unclear',detail.uncertain],['Out of order',detail.misplaced]].map(([label,list])=>list.length?`<p>${label} · ${list.join(', ')}</p>`:'').join('')}`:''}
 ${letter>=0?`<button onclick="go('Learn');showFoundation(2,${letter})">Study the first letter of ${esc(target.text)}</button>`:''}</article>`
}
function audioUpload(){
 return `<details class="audioUpload"><summary>Upload audio &amp; options</summary>
 <p>Choose a file to send audio to IQRA for transcription. Audio is processed in memory. Maximum 2 minutes, 12 MB.</p>
 <label><input type="checkbox" class="persist"> Save word result and activity</label>

 <input type="file" accept="audio/*" aria-label="Your recitation" onchange="analyzeClip(this,this.files[0])">
 <p role="status"></p></details>`
}
async function encodeClip(file,limit){
 if(file.size>12000000)throw Error('Choose a file smaller than 12 MB.')
 const context=new OfflineAudioContext(1,1,16000)
 const buffer=await context.decodeAudioData(await file.arrayBuffer())
 if(buffer.duration>limit)throw Error('Choose a recording under '+limit+' seconds.')
 const samples=new Float32Array(buffer.length)
 for(let c=0;c<buffer.numberOfChannels;c++){
   const channel=buffer.getChannelData(c)
   for(let i=0;i<samples.length;i++)samples[i]+=channel[i]/buffer.numberOfChannels
 }
 const bytes=new Uint8Array(Int16Array.from(samples,x=>Math.round(Math.min(1,Math.max(-1,x))*32767)).buffer)
 let binary=''
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(binary)
}
async function analyzeClip(control,file,target=null){
 if(!file)return
 if(target===null)cancelSpeech()
 const main=control.id==='mic'
 const panel=target===null?document.querySelector('.audioUpload'):null
 const job={control}
 if(panel)audioJob=job
 const current=()=>control.isConnected && (!panel || (panel.isConnected && audioJob===job))
 const status=main?$('micStatus'):control.nextElementSibling
 control.disabled=true
 status.textContent='Processing audio…'
 try{
   if(panel){
     $('mic').disabled=true
     $('results').innerHTML=''
   }
   const persist=panel?.querySelector('.persist').checked
   if(target===null && serviceMode()){
     // Covered ayat and Scan use the same server analysis as the microphone.
     status.textContent='Analysing recording…'
     keepClip(file)
     return await analysePcm(await encodeClip(file,30),persist,current,status)
   }
   const payload={pcm:await encodeClip(file,120),target}
   if(!current())return
   const result=await api('/speech',payload)
   if(!current())return
   if(target!==null){
     if(['match','review','uncertain','unavailable'].includes(result.assessment)){
       save('pronunciation',[...get('pronunciation',[]),{date:day(),target,assessment:result.assessment}])
     }
     status.textContent=({review:'Possible sound mismatch. Review the articulation guide and retry.',match:'The supported sound matched the example class.',uncertain:'Low confidence. Try a clearer recording.'})[result.assessment]||'No validated assessment available for this sound.'
     return
   }
   if(!norm(result.text||''))throw Error('No Arabic speech recognized. Try again with a clearer recording.')
   $('heard').value=result.text
   status.textContent='Transcript received.'
   evaluateText(persist)
 }catch(e){
   if(current())status.textContent=e.message
 }finally{
   if(current()){
     if(panel){
       audioJob=null
       $('mic').disabled=false
     }
     control.disabled=false
     if(control.type==='file')control.value=''
   }
 }
}
