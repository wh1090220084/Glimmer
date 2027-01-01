function profilesMenu(){
 return voiceProfiles.map(p=>`<option value="${escapeText(p.id)}" ${cfg.voiceProfile===p.id?'selected':''}>${escapeText(p.label)}</option>`).join('')
}
function serviceChanged(){
 const p=voiceProfiles.find(x=>x.id===$('#voiceModel').value)
 const q=p.adapter==='qwen'
 $('#voiceKey').value=''
 for(const el of modal.querySelectorAll('input[type=checkbox]'))el.checked=false
 $('#voiceName').value=q?(actor().voice||p.voice||''):''
 $('#voiceName').parentElement.style.display=q?'grid':'none'
 $('#keyLabel').textContent=q?'千问 API Key · '+p.region:'Gemini API Key'
 $('#destination').textContent=q?`${p.region}.maas.qianwenaiapi.com`:'Google Gemini'
 const unavailable=q&&!native&&location.hostname!=='127.0.0.1'
 $('#liveError').textContent=unavailable?'请用 Start.cmd 启动本机语音服务（需要 Node.js）。':''
 modal.querySelector('footer button:last-child').disabled=unavailable
}
function qwenCaption(s,event){
 const mine=event.type==='session.input_transcript.delta'
 if(!mine&&event.type!=='session.output_transcript.delta')return
 if(typeof event.delta!=='string'||!event.delta)return
 if(event.event_id){
  if(s.seen.has(event.event_id))return
  s.seen.add(event.event_id)
 }
 const log=$('.voice-log')
 if(!s.last||s.last.mine!==mine){
  const label=document.createElement('small')
  label.textContent=mine?'我':mentor()
  s.paragraph=document.createElement('p')
  if(mine)s.paragraph.className='me'
  log.append(label,s.paragraph)
  session.captions??=[]
  s.last={mine,text:'',order:s.order++}
  session.captions.push(s.last)
 }
 s.last.text+=event.delta
 s.paragraph.textContent=s.last.text
 log.scrollTop=log.scrollHeight
 clearTimeout(s.saveTimer)
 s.saveTimer=setTimeout(save,400)
}
function nativeSocket(p,key){
 const id=crypto.randomUUID().replaceAll('-','')
 const events=new window.__TAURI__.core.Channel()
 const socket={
  readyState:1,
  send(data){native('send_voice',{id,data}).catch(()=>socket.onerror?.())},
  close(){
   if(socket.readyState===3)return
   socket.readyState=3
   native('send_voice',{id,data:''}).catch(()=>{})
   socket.onclose?.()
  }
 }
 events.onmessage=data=>{
  if(!data)socket.close()
  else if(socket.readyState===1)socket.onmessage?.({data})
 }
 native('open_voice',{id,region:p.region,model:p.model,key,events}).catch(()=>socket.close())
 return socket
}
function connectQwen(s,p,key,instructions,track,fail){
 const pc=s.pc
 const sender=pc.addTransceiver('audio',{direction:'sendrecv'}).sender
 pc.addTransceiver('video',{direction:'recvonly'})
 const channels=[]
 s.seen=new Set()
 let attaching=false,answered=false
 async function attach(){
  if(live!==s||attaching||pc.connectionState!=='connected'||!pc.remoteDescription||!channels.some(c=>c.readyState==='open'))return
  attaching=true
  try{
   await sender.replaceTrack(track)
   if(live!==s)return
   clearTimeout(s.timeout)
   s.ready=true
   $('header .pill').textContent=p.label
   $('#status').textContent='正在倾听'
  }catch{fail('麦克风挂载失败')}
 }
 pc.addEventListener('connectionstatechange',attach)
 function bind(channel){
  channels.push(channel)
  channel.onopen=attach
  channel.onmessage=({data})=>receive(data,false)
  attach()
 }
 pc.ondatachannel=e=>bind(e.channel)
 bind(pc.createDataChannel('oai-events'))
 const control=s.control=native?nativeSocket(p,key):new WebSocket(`ws://${location.host}/voice`)
 if(native)key=''
 control.onopen=()=>{
  if(live===s)control.send(JSON.stringify({id:p.id,key}))
  key=''
 }
 control.onclose=()=>fail('千问连接断开，请检查地域、密钥及模型权限')
 control.onerror=()=>fail('本机语音服务不可用，请使用 Start.cmd 启动')
 control.onmessage=({data})=>receive(data,true)
 async function receive(data,fromControl){
  if(live!==s)return
  try{
   const e=JSON.parse(data)
   if(e.type==='bridge.ready'&&fromControl){
    await pc.setLocalDescription(await pc.createOffer())
    if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
     pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')resolve()}
     s.abort.signal.addEventListener('abort',resolve,{once:true})
    })
    if(live!==s)return
    const sdp=pc.localDescription.sdp
    if(!/^a=candidate:/m.test(sdp))return fail('未找到可用的网络候选地址')
    control.send(JSON.stringify({type:'session.update',event_id:crypto.randomUUID(),session:{
     model:p.frontend,voice:p.voice,modalities:['audio','text'],transport:{type:'rtc',sdp},
     delegation:{type:'none'},instructions
    }}))
   }else if(e.type==='session.updated'&&fromControl&&!answered){
    answered=true
    const transport=e.session?.transport
    if(transport?.type!=='rtc'||!transport.sdp)throw Error()
    await pc.setRemoteDescription({type:'answer',sdp:transport.sdp.trim().replace(/\r?\n/g,'\r\n')+'\r\n'})
    attach()
   }else if(e.type==='error'||e.type==='session.closed')fail('千问会话已结束，请检查地域、密钥及音色')
   else qwenCaption(s,e)
  }catch{fail('千问语音协商失败，已切回文字')}
 }
}
function closeQwen(s){
 const socket=s.control
 if(!socket)return
 clearTimeout(s.saveTimer)
 if(s.last)save()
 if(socket.readyState!==1){socket.close();return}
 const timer=setTimeout(()=>socket.close(),4000)
 socket.onclose=()=>clearTimeout(timer)
 socket.onmessage=({data})=>{
  try{if(JSON.parse(data).type==='session.closed')socket.close()}catch{socket.close()}
 }
 socket.send(JSON.stringify({event_id:crypto.randomUUID(),type:'session.close'}))
}
