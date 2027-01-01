// End-to-end check of /sebutan in headless Chrome with a fake microphone.
// Needs Laravel (IQRA_TEST_URL) started with IQRA_SEBUTAN=true and the iqra-ai engine in demo mode (mula-demo.bat).
const {spawn}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert')
const base=process.env.IQRA_TEST_URL||'http://127.0.0.1:8123'
const smokeAccount=require('./smoke-account.cjs')
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'iqra-sebutan-'))
const chrome=spawn(process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
 ['--headless','--no-first-run','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','about:blank'],{stdio:'ignore',windowsHide:true})
const pending=new Map(),wait=ms=>new Promise(r=>setTimeout(r,ms))
let seq=0,socket,sessionId
const send=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++seq,{resolve,reject});socket.send(JSON.stringify({id:seq,method,params,sessionId}))})
async function js(expression){
 const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
 if(r.exceptionDetails)throw Error(expression+': '+r.exceptionDetails.exception?.description)
 return r.result.value
}
async function until(expression,label){
 for(let i=0;i<100;i++){if(await js(expression))return;await wait(100)}
 throw Error('Timed out: '+label+' | '+await js("document.querySelector('#state')?.textContent"))
}
async function shot(name){
 if(!process.env.IQRA_PREVIEWS)return
 const {data}=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true})
 fs.writeFileSync(path.join(process.env.IQRA_PREVIEWS,name+'.png'),Buffer.from(data,'base64'))
}
const timer=setTimeout(()=>{console.error('Timeout');chrome.kill();smokeAccount.remove();process.exit(1)},50000)
async function main(){
 const file=path.join(profile,'DevToolsActivePort')
 while(!fs.existsSync(file)&&chrome.exitCode===null)await wait(100)
 await wait(100)
 const [port,endpoint]=fs.readFileSync(file,'utf8').trim().split(/\r?\n/)
 socket=new WebSocket('ws://127.0.0.1:'+port+endpoint)
 await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject})
 socket.onmessage=({data})=>{const {id,error,result}=JSON.parse(data),p=pending.get(id);if(p){pending.delete(id);error?p.reject(Error(error.message)):p.resolve(result)}}
 const {targetId}=await send('Target.createTarget',{url:'about:blank'})
 sessionId=(await send('Target.attachToTarget',{targetId,flatten:true})).sessionId
 await send('Emulation.setDeviceMetricsOverride',{width:360,height:800,deviceScaleFactor:1,mobile:true})
 await send('Page.navigate',{url:base+'/login'})
 await until("location.pathname==='/login'&&document.readyState==='complete'&&!!document.querySelector('[name=_token]')",'login page')
 await js(smokeAccount.register)
 await send('Page.navigate',{url:base+'/sebutan'})
 await until("document.readyState==='complete'&&document.querySelector('#surah')?.options.length",'page')
 assert.equal(await js("document.querySelector('#surah').options.length"),23)
 assert.equal(await js("[...document.querySelector('#surah').options].reduce((n,o)=>n+ +o.dataset.verses,0)"),164)
 await until("!document.querySelector('#demo').hidden",'demo banner (is the engine in demo mode?)')
 assert.equal(await js("/[\\u0621-\\u064a]/.test(document.querySelector('main').innerText)"),false,'text must be hidden first')
 await js("document.querySelector('#language').click()")
 assert.equal(await js("document.querySelector('h1').textContent+document.documentElement.lang"),'Semakan sebutanms')
 await js("document.querySelector('#surah').value=112;document.querySelector('#surah').onchange();document.querySelector('#ayah').value=2")
 await js("document.querySelector('#record').click()")
 await until("document.querySelector('#record').textContent==='Berhenti'&&!document.querySelector('#record').disabled",'recording')
 await wait(2500)
 await js("document.querySelector('#record').click()")
 await until("!document.querySelector('#send').hidden",'playback')
 await js("document.querySelector('#send').click()")
 await until("!document.querySelector('#result').hidden",'result')
 const text=await js("document.querySelector('#result').innerText")
 assert.match(text,/DEMO/);assert.match(text,/kedengaran seperti/);assert.doesNotMatch(text,/%/)
 assert.ok(await js("document.querySelectorAll('.ayah .check').length")>0)
 assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'no sideways scroll')
 await shot('sebutan-360')
 await js("setAppearance('dark');document.querySelector('#language').click()")
 assert.match(await js("document.querySelector('#result').innerText"),/sounded like/)
 await send('Emulation.setDeviceMetricsOverride',{width:1200,height:900,deviceScaleFactor:1,mobile:false})
 await shot('sebutan-1200-dark')
 await js("document.querySelector('#ayah').value=1;document.querySelector('#ayah').onchange()")
 assert.ok(await js("document.querySelector('#result').hidden"),'a new ayah hides the text again')
 console.log('Sebutan smoke test passed')
}
main().then(()=>0,error=>{console.error(error);return 1}).then(code=>{clearTimeout(timer);chrome.kill();smokeAccount.remove();process.exit(code)})
