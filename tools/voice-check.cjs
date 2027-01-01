const assert=require('node:assert/strict')
module.exports=async(p,click)=>{
 await p.evaluate(()=>{
  const ctx=new AudioContext()
  const peer=new RTCPeerConnection()
  function tone(){
   const oscillator=ctx.createOscillator()
   const destination=ctx.createMediaStreamDestination()
   oscillator.connect(destination)
   oscillator.start()
   return destination.stream
  }
  const input=tone(),output=tone()
  window.fixture={peer,input,ctx}
  navigator.mediaDevices.getUserMedia=async()=>input
  peer.ontrack=e=>{fixture.received=e.track}
  peer.addTrack(output.getAudioTracks()[0],output)
  peer.ondatachannel=e=>{
   const send=()=>['start','delta','stop'].forEach(type=>e.channel.send(JSON.stringify({
    transcript_id:'sample',source:'user',text:'这是语音回答',event_type:`output.transcript.${type}`
   })))
   if(e.channel.readyState==='open')send()
   else e.channel.onopen=send
  }
  window.originalFetch=window.fetch
  window.fetch=async(url,options)=>{
   if(!url.startsWith(liveRoot))return originalFetch(url,options)
   const body=JSON.parse(options.body)
   if(url===liveRoot){
    fixture.config=body
    return Response.json({id:'loopback'})
   }
   await peer.setRemoteDescription({type:'offer',sdp:body.offer_sdp})
   await peer.setLocalDescription(await peer.createAnswer())
   if(peer.iceGatheringState!=='complete')await new Promise(resolve=>{
    peer.onicegatheringstatechange=()=>{if(peer.iceGatheringState==='complete')resolve()}
   })
   return Response.json({answer_sdp:peer.localDescription.sdp})
  }
 })
 await click('实时语音')
 await click('取消')
 assert.equal(await p.evaluate(()=>!!fixture.config),false)
 await click('实时语音')
 await p.selectOption('#voiceModel','duplex')
 await p.fill('#voiceKey','test-only-key')
 await click('同意并连接')
 await p.waitForSelector('.voice-log:has-text("这是语音回答")',{timeout:12000})
 await p.waitForFunction(()=>Number(document.querySelector('.scene').style.getPropertyValue('--open'))>.1)
 assert(await p.evaluate(()=>fixture.received.readyState==='live'&&fixture.config.store===false))
 await click('关闭麦克风')
 assert.equal(await p.evaluate(()=>fixture.input.getAudioTracks()[0].enabled),false)
 await click('开启麦克风')
 await click('切回文字')
 assert(await p.evaluate(()=>!live&&fixture.input.getAudioTracks()[0].readyState==='ended'&&!JSON.stringify(localStorage).includes('test-only-key')))
 await p.evaluate(()=>{
  fixture.peer.close()
  fixture.ctx.close()
  window.fetch=originalFetch
 })
 console.log('WebRTC loopback passed')
}
