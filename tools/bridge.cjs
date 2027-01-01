const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {WebSocket,WebSocketServer}=require('ws')
const root=path.resolve(__dirname,'..')
const profiles=require(path.join(root,'voice-config.js'))
const files=new Set(['index.html','defense.js','learning.js','rig.js','tools/puppet.js','cards.js','backup.js','app.js','portrait.js','style.css','models.js','knowledge.js','voice.js','voice-config.js','qwen.js',
 'tools/pdf-reader.js','tools/node_modules/lucide/dist/umd/lucide.min.js','tools/node_modules/sql.js/dist/sql-asm.js','tools/node_modules/fflate/umd/index.js'])
function bridge(connect=(url,options)=>new WebSocket(url,options)){
 const host=()=>`127.0.0.1:${server.address().port}`
 const server=http.createServer((req,res)=>{
  const file=req.url==='/'?'index.html':req.url.slice(1)
  if(req.headers.host!==host()||req.method!=='GET'||!files.has(file))return res.writeHead(404).end()
  const mime=file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html'
  fs.readFile(path.join(root,file),(err,body)=>{
   if(err)return res.writeHead(404).end()
   res.writeHead(200,{'Content-Type':mime+'; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY'}).end(body)
  })
 })
 const sockets=new WebSocketServer({noServer:true,maxPayload:262144})
 server.on('upgrade',(req,socket,head)=>{
  if(req.headers.host!==host()||req.headers.origin!==`http://${host()}`||req.url!=='/voice')return socket.destroy()
  sockets.handleUpgrade(req,socket,head,client=>{
   let remote
   function end(){
    if(remote&&remote.readyState<2)remote.terminate()
    if(client.readyState===1)client.close()
   }
   client.on('error',end).on('close',end)
   client.once('message',raw=>{
    try{
     const {id,key}=JSON.parse(raw)
     const p=profiles.find(x=>x.id===id&&x.adapter==='qwen')
     if(!p||!['cn-beijing','ap-southeast-1'].includes(p.region)||typeof key!=='string'||!key||key.length>4096)return end()
     const url=`wss://${p.region}.maas.qianwenaiapi.com/api-ws/v1/live?model=${encodeURIComponent(p.model)}`
     remote=connect(url,{handshakeTimeout:12000,headers:{Authorization:`Bearer ${key}`,'X-Session-Id':'sess_'+require('node:crypto').randomBytes(16).toString('hex')}})
     remote.on('error',end).on('close',end)
     remote.on('open',()=>{if(client.readyState===1)client.send('{"type":"bridge.ready"}')})
     remote.on('message',data=>{if(client.readyState===1)client.send(data.toString())})
     client.on('message',data=>{if(remote.readyState===1)remote.send(data.toString())})
    }catch{end()}
   })
  })
 })
 return server
}
module.exports=bridge
if(require.main===module)bridge().listen(17648,'127.0.0.1',()=>console.log('Morning Mentor: http://127.0.0.1:17648/'))
