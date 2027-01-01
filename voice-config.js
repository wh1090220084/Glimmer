const voiceProfiles=[
 {id:'cn',label:'千问 Qwen-Audio-4-Live · 北京',adapter:'qwen',region:'cn-beijing',model:'qwen-audio-4-live',voice:'zhixia',frontend:'beta'},
 {id:'sg',label:'千问 Qwen-Audio-4-Live · 新加坡',adapter:'qwen',region:'ap-southeast-1',model:'qwen-audio-4-live',voice:'zhixia',frontend:'beta'},
 {id:'duplex',label:'Google · Gemini Live Duplex 1',adapter:'gemini',model:'gemini-live-duplex-1'},
 {id:'live',label:'Google · Gemini Live 1',adapter:'gemini',model:'gemini-live-1'}
]
if(typeof module!=='undefined')module.exports=voiceProfiles
