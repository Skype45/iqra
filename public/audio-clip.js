// Any recorded or chosen audio as 16 kHz mono 16-bit PCM, base64. Shared by the app and the class pages.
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
