const fs=require('node:fs'),crypto=require('node:crypto')
const keyFile=__dirname+'/storage/app/vapid.pem'
if(process.argv[2]==='init'){
 if(!fs.existsSync(keyFile)){
   const {privateKey}=crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'})
   fs.writeFileSync(keyFile,privateKey.export({type:'pkcs8',format:'pem'}),{mode:0o600,flag:'wx'})
 }
 const {x,y}=crypto.createPublicKey(fs.readFileSync(keyFile)).export({format:'jwk'})
 fs.writeFileSync(__dirname+'/public/push-key.txt',Buffer.concat([Buffer.from([4]),Buffer.from(x,'base64url'),Buffer.from(y,'base64url')]).toString('base64url'))
}else{
 const endpoint=new URL(fs.readFileSync(0,'utf8').trim())
 if(endpoint.protocol!=='https:'||endpoint.port||!/^((fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com)|([a-z0-9-]+\.)*(push\.apple\.com|notify\.windows\.com))$/.test(endpoint.hostname))throw Error('Unsupported push provider')
 const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url')
 const data=encode({alg:'ES256',typ:'JWT'})+'.'+encode({aud:endpoint.origin,exp:Math.floor(Date.now()/1000)+300,sub:process.argv[2]})
 const signature=crypto.sign('sha256',Buffer.from(data),{key:fs.readFileSync(keyFile),dsaEncoding:'ieee-p1363'}).toString('base64url')
 const key=fs.readFileSync(__dirname+'/public/push-key.txt','utf8')
 fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),headers:{TTL:'1800',Authorization:'vapid t='+data+'.'+signature+', k='+key}})
 .then(r=>console.log(r.status)).catch(()=>process.exitCode=1)
}