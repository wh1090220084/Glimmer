const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {EventEmitter,once}=require('node:events')
const bridge=require('../dist/tools/bridge.cjs')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'}).catch(()=>chromium.launch({channel:'chrome'}))
 const p=await browser.newPage()
 p.setDefaultTimeout(10000)
 let closed=false,request,update
 const server=bridge((url,options)=>{
  request={url,options}
  const fake=new EventEmitter()
  fake.readyState=1
  fake.terminate=()=>fake.readyState=3
  fake.send=async raw=>{
   const event=JSON.parse(raw)
   if(event.type==='session.close'){
    closed=true
    fake.emit('message','{"type":"session.closed"}')
    return
   }
   update=event.session
   const answer=await p.evaluate(async sdp=>{
    const pc=window.peer=new RTCPeerConnection()
    window.incoming=new Promise(resolve=>pc.ondatachannel=e=>{
     e.channel.send(JSON.stringify({type:'session.input_transcript.delta',delta:'千问回环测试'}))
     resolve()
    })
    await pc.setRemoteDescription({type:'offer',sdp})
    await pc.setLocalDescription(await pc.createAnswer())
    if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
     pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')resolve()}
    })
    return pc.localDescription.sdp
   },update.transport.sdp)
   fake.emit('message',JSON.stringify({type:'session.updated',session:{transport:{type:'rtc',sdp:answer}}}))
  }
  setImmediate(()=>fake.emit('open'))
  return fake
 })
 try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  await p.goto(`http://127.0.0.1:${server.address().port}/`)
  await p.evaluate(()=>{
   navigator.mediaDevices.getUserMedia=async()=>new AudioContext().createMediaStreamDestination().stream
  })
  const click=t=>p.getByText(t,{exact:true}).first().click()
  await click('系统设置')
  await p.fill('#speechToken','test-only')
  await click('应用语音配置')
  assert(await p.evaluate(()=>!provider&&!JSON.stringify(localStorage).includes('test-only')))
  await p.selectOption('#speechProfile','sg')
  assert.equal(await p.inputValue('#speechToken'),'')
  assert(!await p.evaluate(()=>speechKeys.has('sg')))
  await p.selectOption('#speechProfile','cn')
  await click('模拟面试')
  await click('开始模拟面试')
  await click('实时语音')
  assert.equal(await p.inputValue('#voiceModel'),'cn')
  await p.fill('#voiceKey','mock')
  await p.selectOption('#voiceModel','sg')
  assert.equal(await p.inputValue('#voiceKey'),'')
  await p.selectOption('#voiceModel','cn')
  assert.equal(await p.inputValue('#voiceKey'),'')
  await p.fill('#normalRate','1')
  await p.fill('#idleRate','0.2')
  await p.fill('#voiceLimit','2')
  await click('同意并连接')
  await p.waitForFunction(()=>live?.ready)
  await p.waitForSelector('.voice-log:has-text("千问回环测试")')
  assert.equal(request.url,'wss://cn-beijing.maas.qianwenaiapi.com/api-ws/v1/live?model=qwen-audio-4-live')
  assert.equal(request.options.headers.Authorization,'Bearer test-only')
  assert.equal(update.voice,'zhixia')
  assert.match(update.transport.sdp,/a=candidate:/)
  assert(!update.input)
  await p.evaluate(()=>{
   const event={type:'session.usage.updated',usage:{seconds:90,active_seconds:60,paused_seconds:30}}
   recordUsage(live,event)
   recordUsage(live,event)
   recordUsage(live,{...event,usage:{seconds:5,active_seconds:5,paused_seconds:0}})
  })
  assert.equal(await p.evaluate(()=>session.voiceRuns[0].paused),30)
  assert.match(await p.innerText('#liveUsage'),/1\.10/)
  await p.evaluate(()=>live.control.onclose())
  await p.waitForFunction(()=>!live)
  await click('重新连接')
  assert.equal(await p.isChecked('#sendHistory'),false)
  await p.check('#sendHistory')
  await p.fill('#voiceKey','second-test')
  await click('同意并连接')
  await p.waitForFunction(()=>live?.ready)
  assert.equal(update.input[0].content[0].text,'千问回环测试')
  await p.evaluate(()=>recordUsage(live,{type:'session.usage.updated',usage:{seconds:60,active_seconds:60,paused_seconds:0}}))
  await p.waitForFunction(()=>!live)
  assert.match(await p.innerText('#status'),/预算/)
  await click('结束面试')
  await click('结束并复盘')
  await p.waitForSelector('#usageSummary')
  assert.match(await p.innerText('#usageSummary'),/连接 2/)
  assert(closed)
  console.log('Qwen mock bridge and WebRTC passed')
 }finally{
  await browser.close()
  server.close()
 }
})()
