function configureMic(){
 const local=$('localPractice')
 const blocked=!window.isSecureContext
 $('mic').parentElement.hidden=blocked
 $('testMic').hidden=blocked||!navigator.mediaDevices?.getUserMedia
 if(!blocked)return
 $('micStatus').textContent='This HTTP address blocks microphone access. Open IQRA on HTTPS or localhost.'
 if(location.hostname==='iqra_laravel.test'){
   const target=new URL('http://127.0.0.1:8000/')
   target.searchParams.set('surah',$('surah').value)
   target.searchParams.set('ayah',$('verse').value)
   target.hash=page==='Hafazan'?'hafazan':'recitation'
   local.href=target.href
   local.hidden=false
 }
}
let inputTest=null
function stopInputTest(){
 const test=inputTest
 if(!test)return
 inputTest=null
 cancelAnimationFrame(test.frame)
 clearTimeout(test.timeout)
 test.stream?.getTracks().forEach(track=>track.stop())
 test.context?.close()
 $('micVolume').hidden=true
 $('testMic').textContent='Test microphone'
 $('mic').disabled=false
 $('micStatus').textContent=''
}
async function testInput(){
 if(inputTest){stopInputTest();return}
 cancelSpeech()
 $('audio')?.pause()
 const test=inputTest={}
 const status=$('micStatus')
 $('mic').disabled=true
 $('testMic').textContent='Cancel test'
 status.textContent='Allow microphone access to test your input.'
 try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:true})
   if(inputTest!==test){stream.getTracks().forEach(t=>t.stop());return}
   test.stream=stream
   const context=test.context=new AudioContext()
   await context.resume()
   if(inputTest!==test)return
   const analyser=context.createAnalyser()
   context.createMediaStreamSource(stream).connect(analyser)
   const samples=new Float32Array(analyser.fftSize)
   const volume=$('micVolume')
   volume.hidden=false
   status.textContent='Speak for 5 seconds. This test stays on your device.'
   let peak=0
   function measure(){
     analyser.getFloatTimeDomainData(samples)
     const rms=Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length)
     peak=Math.max(peak,rms)
     volume.value=Math.min(1,rms*10)
     test.frame=requestAnimationFrame(measure)
   }
   measure()
   test.timeout=setTimeout(()=>{
     stopInputTest()
     status.textContent=peak>.005?'Sound detected. Press Start recitation to try Arabic recognition.':'Very little sound detected. Check mute and the input selected in Windows.'
   },5000)
 }catch(e){
   if(inputTest!==test)return
   stopInputTest()
   status.textContent=e.name==='NotAllowedError'?'Allow microphone access for this site in Chrome and Windows.':e.name==='NotFoundError'?'No microphone found. Connect an input device.':'Cannot open microphone. Check your input device and try again.'
 }
}
window.addEventListener('pagehide',cancelSpeech)

