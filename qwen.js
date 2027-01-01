function profilesMenu(){
 return voiceProfiles.map(p=>`<option value="${escapeText(p.id)}" ${cfg.voiceProfile===p.id?'selected':''}>${escapeText(p.label)}</option>`).join('')
}
function serviceChanged(){
 const p=voiceProfiles.find(x=>x.id===$('#voiceModel').value)
 const q=p.adapter==='qwen'
 $('#voiceKey').value=''
 $('#voiceKey').placeholder=speechKeys.has(p.id)?'已配置，留空使用当前语音密钥':'只用于本次连接'
 for(const el of modal.querySelectorAll('input[type=checkbox]'))el.checked=false
 $('#voiceName').value=q?(actor().voice||p.voice||''):''
 $('#voiceName').parentElement.style.display=q?'grid':'none'
 $('#keyLabel').textContent=q?'千问 API Key · '+p.region:'Gemini API Key'
 $('#destination').textContent=q?`${p.region}.maas.qianwenaiapi.com`:'Google Gemini'
 const unavailable=q&&!native&&location.hostname!=='127.0.0.1'
 $('#liveError').textContent=unavailable?'请用 Start.cmd 启动本机语音服务（需要 Node.js）。':''
 modal.querySelector('footer button:last-child').disabled=unavailable
 const panel=$('#qwenOptions')
 if(panel){
  panel.hidden=!q
  const saved=cfg.rates?.[p.id]
  $('#normalRate').value=saved?.normal??''
  $('#idleRate').value=saved?.idle??''
  estimateVoice()
 }
}
function recentSpeech(r){
 return (r.captions||[]).filter(x=>x.text.trim()).slice(-8).map(x=>({
  type:'message',role:x.mine?'user':'assistant',
  content:[{type:x.mine?'input_text':'output_text',text:x.text.slice(-500).trim()||x.text.trim().slice(-500)}]
 }))
}
function voiceOptions(r){
 const history=outbound(recentSpeech(r))
 return `<section id="qwenOptions" oninput="estimateVoice()">
 ${history.length?`<label class="check"><input id="sendHistory" type="checkbox">续接最近 ${history.length} 条字幕</label>
 <details><summary>查看可续接的内容</summary><div class="reader">${history.map(x=>`<p>${x.role==='user'?'我':'面试官'}：${escapeText(x.content[0].text)}</p>`).join('')}</div></details>`:''}
 <div class="pair">
 <label class="field">正常单价（元/分）<input type="number" min="0" step="any" id="normalRate" placeholder="按实际费率填写"></label>
 <label class="field">待机单价（元/分）<input type="number" min="0" step="any" id="idleRate" placeholder="默认同正常"></label>
 </div>
 <label class="field">本场千问语音预算（元）<input id="voiceLimit" type="number" min="0" step="any" placeholder="留空不限制" value="${r.voiceLimit||''}"></label>
 <small id="estimate"></small></section>`
}
function rateValues(){
 const number=id=>{
  const el=$(id)
  if(!el.validity.valid||!Number.isFinite(+el.value))throw Error('请输入有效的非负金额。')
  return el.value===''?null:+el.value
 }
 const normal=number('#normalRate'),idle=number('#idleRate')??normal,limit=number('#voiceLimit')
 if(limit===0||(limit!==null&&!(normal>0))||(idle!==null&&normal===null))throw Error('设置预算时请填写正数预算和正常单价。')
 return {normal,idle,limit}
}
function voiceCost(r){
 return (r.voiceRuns||[]).reduce((sum,x)=>sum+(x.active*x.normal+x.paused*x.idle)/60,0)
}
function estimateVoice(){
 const el=$('#estimate')
 try{
  const {normal,idle}=rateValues()
  el.textContent=normal===null?'不填费率时仅记录时长。':`剩余时间按正常单价估算 ¥${(remaining()*normal/60).toFixed(3)}，不含其他模型。预算仅为本机估算，实际以账单为准。`
 }catch(e){el.textContent=e.message}
}
function setRates(id){
 const {normal,idle,limit}=rateValues()
 if(limit&&(session.voiceRuns||[]).some(x=>x.normal===null))throw Error('本场已有未计价连接，无法准确设置累计预算。')
 if(limit&&voiceCost(session)>=limit)throw Error('本场预算已用完，请继续文字练习或调整预算。')
 cfg.rates??={}
 cfg.rates[id]={normal,idle}
 session.voiceLimit=limit
 return {normal,idle}
}
function recordUsage(s,e){
 const run=s.run,u=e.usage
 if(!run||run.final||!u)return
 const {seconds,active_seconds:active,paused_seconds:paused}=u
 if(![seconds,active,paused].every(n=>Number.isFinite(n)&&n>=0)||Math.abs(seconds-active-paused)>.1)return
 const final=e.type==='session.closed'
 if(!final&&seconds<=(s.reported??-1))return
 s.reported=seconds
 s.tick=performance.now()
 s.baseActive=active
 Object.assign(run,{active,paused,final})
 save()
 if(live===s&&!final)checkSpend(s)
 if(final&&page===9&&records[reportIndex]===s.record&&$('#usageSummary'))$('#usageSummary').innerHTML=usageDetails(s.record)
}
function checkSpend(s){
 if(!s.run||live!==s||s.run.final)return
 const run=s.run,r=s.record
 run.active=s.baseActive+Math.max(0,performance.now()-s.tick)/1000
 const spent=voiceCost(r),cap=r.voiceLimit
 const warning=cap&&spent>=cap*.8
 const el=$('#liveUsage')
 if(el)el.textContent=`本次 ${clock(Math.floor(run.active+run.paused))} · ${run.normal===null?'未计价':`本场已计价 ¥${spent.toFixed(3)}`}${cap?' / ¥'+cap:''}${warning?' · 预算即将用完':''}`
 if(cap&&spent>=cap)exitVoice('已达语音预算，已切回文字')
}
function beginUsage(s,p){
 s.record=session
 s.run={id:p.id,normal:p.normal??null,idle:p.idle??null,active:0,paused:0,final:false}
 session.voiceRuns??=[]
 session.voiceRuns.push(s.run)
 s.tick=performance.now()
 s.baseActive=0
 s.meter=setInterval(()=>checkSpend(s),500)
 checkSpend(s)
 save()
}
function usageDetails(r){
 return `<h2>千问语音用量</h2><small>本场已计价部分 ${r.voiceRuns.some(x=>x.normal!==null)?'约 ¥'+voiceCost(r).toFixed(3):'未填写费率'} · 不含其他模型调用</small>`+
 r.voiceRuns.map((x,i)=>`<p>连接 ${i+1} · ${escapeText(x.id)} · 正常 ${x.active.toFixed(1)} 秒 · 待机 ${x.paused.toFixed(1)} 秒 · ${x.final?'服务端最终时长':'时长估算'} · ${x.normal===null?'未计价':'约 ¥'+((x.active*x.normal+x.paused*x.idle)/60).toFixed(3)}</p>`).join('')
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
    beginUsage(s,p)
    if(live!==s)return
    control.send(JSON.stringify({type:'session.update',event_id:crypto.randomUUID(),session:{
     ...(p.history?.length?{input:p.history}:{}),
     model:p.frontend,voice:p.voice,modalities:['audio','text'],transport:{type:'rtc',sdp},
     delegation:{type:'none'},instructions
    }}))
   }else if(e.type==='session.updated'&&fromControl&&!answered){
    answered=true
    const transport=e.session?.transport
    if(transport?.type!=='rtc'||!transport.sdp)throw Error()
    await pc.setRemoteDescription({type:'answer',sdp:transport.sdp.trim().replace(/\r?\n/g,'\r\n')+'\r\n'})
    attach()
   }else if(e.type==='session.usage.updated')recordUsage(s,e)
   else if(e.type==='session.closed'){
    recordUsage(s,e)
    s.remoteClosed=true
    fail('千问会话已结束，可重新连接')
   }else if(e.type==='error')fail('千问会话已结束，请检查地域、密钥及音色')
   else qwenCaption(s,e)
  }catch{fail('千问语音协商失败，已切回文字')}
 }
}
function closeQwen(s){
 const socket=s.control
 if(!socket)return
 clearTimeout(s.saveTimer)
 clearInterval(s.meter)
 if(s.last||s.run)save()
 if(s.remoteClosed){socket.close();return}
 if(socket.readyState!==1){socket.close();return}
 const timer=setTimeout(()=>socket.close(),8000)
 socket.onclose=()=>clearTimeout(timer)
 socket.onmessage=({data})=>{
  try{
   const e=JSON.parse(data)
   if(e.type==='session.closed'){recordUsage(s,e);socket.close()}
  }catch{socket.close()}
 }
 socket.send(JSON.stringify({event_id:crypto.randomUUID(),type:'session.close'}))
}
