const people=[
 ['林知夏','技术面试官','温和耐心','项目深挖','#c0e6de','#302936','#22494b'],
 ['陈景行','架构师','严谨理性','系统设计','#cadcf1','#202733','#293e60'],
 ['苏念','人力资源经理','亲切自然','行为面试','#f2d7cb','#643833','#a35a54'],
 ['顾远','技术总监','直接犀利','压力追问','#ded8eb','#464454','#494057']
]
const office=`<svg class="office" viewBox="0 0 600 450" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs>
 <linearGradient id="day" x2="0" y2="1"><stop stop-color="#edbea5"/><stop offset=".45" stop-color="#ffe1b5"/><stop offset=".84" stop-color="#fff9dd"/></linearGradient>
 <linearGradient id="wall" x2="1" y2=".55"><stop stop-color="#ffe6c2"/><stop offset="1" stop-color="#dcc2b1"/></linearGradient>
 <linearGradient id="linen"><stop stop-color="#fff5db"/><stop offset=".46" stop-color="#f2ceaa"/><stop offset=".65" stop-color="#ffeed4"/><stop offset="1" stop-color="#fffbe9"/></linearGradient>
 <linearGradient id="ray" x2="1" y2=".5"><stop stop-color="#fffde5" stop-opacity=".75"/><stop offset="1" stop-color="#ffe5b3" stop-opacity="0"/></linearGradient>
 <radialGradient id="light"><stop stop-color="#fffde4"/><stop offset=".44" stop-color="#fff6c7" stop-opacity=".65"/><stop offset="1" stop-color="#fff6c7" stop-opacity="0"/></radialGradient>
</defs>
<rect width="600" height="450" fill="url(#wall)"/>
<rect width="354" height="300" fill="url(#day)"/>
<g fill="#fffbed" opacity=".6"><path d="M0 106Q40 81 57 100Q78 91 103 106Z"/><path d="M153 68Q172 60 184 62Q205 46 223 60L272 68Z"/></g>
<circle cx="115" cy="131" r="119" fill="url(#light)"/><circle cx="115" cy="131" r="29" fill="#fffef1"/>
<path fill="#ebc6a0" d="M0 184Q52 140 100 172T204 165T354 156V300H0Z"/>
<path fill="#cec4a4" d="M0 174Q63 176 118 207Q166 189 224 178L354 229V300H0Z"/>
<path fill="#b1b799" d="M0 242Q68 206 118 216T241 208L354 219V300H0Z"/>
<path fill="#99a889" d="M0 220Q38 204 69 238Q130 233 159 265L354 245V300H0Z"/>
<path stroke="#fffae9" stroke-width="10" d="M179 0V300M0 78H354M0 297H354"/>
<path fill="#fff0d7" d="M0 302H374L399 316H0Z"/><path fill="#d2a280" d="M0 316H399V325H0Z"/>
<path fill="url(#linen)" d="M0 0H66Q61 162 23 280L40 450H0Z M331 0H414L403 450H320Q368 157 331 0"/>
<path fill="#fff9da" opacity=".58" d="M404 37L600 123V245L404 154Z M404 172L600 263V365L404 269Z"/>
<g transform="translate(459 82)">
<rect x="4" y="6" width="107" height="136" fill="#8d6246" opacity=".18"/>
<rect width="107" height="136" fill="#fff9ee" stroke="#ae805f" stroke-width="5"/>
<rect x="14" y="14" width="79" height="108" fill="#f6e1c9"/>
<circle cx="65" cy="43" r="17" fill="#dc8b61"/>
<path fill="#bcaa85" d="M14 62Q44 59 93 102V122H14Z"/><path fill="#748977" d="M14 116Q63 76 93 78V122H14Z"/>
</g>
<path fill="#af805e" d="M403 327H600V450H403Z"/><path fill="#e3b58a" d="M389 312H600V326H389Z"/>
${['#9aab97','#f8e3c4','#bb755e'].map((c,i)=>`<rect x="${450+i*6}" y="${301-i*11}" width="${84-i*7}" height="10" rx="2" fill="${c}"/>`).join('')}
<path fill="#fcf1d8" d="M548 311Q528 301 542 269L548 259V245H570V259Q600 301 570 311Z"/>
<g transform="translate(92 347)">
${[-68,-41,-16,11,36,59].map((n,i)=>`<g transform="rotate(${n}) scale(${.55+i%3*.135})"><path stroke="#647453" stroke-width="3" d="M0 4V-140"/><path fill="${i%2?'#8d9c68':'#617e60'}" d="M0-65Q-55-126 0-226Q47-114 0-65"/><path stroke="#dce2af" opacity=".65" d="M0-65V-194"/></g>`).join('')}
<path fill="#cb815d" d="M-37-5H37L28 78H-28Z"/><rect x="-41" y="-12" width="82" height="16" rx="3" fill="#e7a47c"/></g>
<path fill="url(#ray)" d="M40 82H169L586 380H440Z M0 125L363 450H281L0 143Z"/>
</svg>`
let serial=0
function portrait(i){
 const [,,,,,hair,jacket]=people[i], man=i%2, id='skin'+serial++
 const mirror=part=>part+`<g transform="translate(300 0) scale(-1 1)">${part}</g>`
 return `<svg viewBox="0 0 300 370" xmlns="http://www.w3.org/2000/svg">
 <defs><radialGradient id="${id}"><stop stop-color="#fff0dc"/><stop offset=".8" stop-color="#ffd9bc"/><stop offset="1" stop-color="#edac91"/></radialGradient></defs>
 <path fill="#2a4145" d="M34 370V259Q34 211 77 210H223Q266 210 266 259V370"/>
 ${!man?`<path fill="${hair}" d="M62 110Q53 12 150 13Q242 16 238 110L${i?'242 210Q167 249 62 208':'248 275H43'}Z"/>`:''}
 <path fill="#f6bb9c" d="M120 172L115 226L75 249L150 317L225 249L185 226L180 172"/>
 <path fill="#ce7e6b" opacity=".55" d="M120 179L117 219Q153 241 182 195L181 179"/>
 <path fill="#fffaf4" d="M110 222L150 267L190 222L236 370H60Z"/>
 ${mirror(`<path fill="${jacket}" d="M${man?114:105} 215L150 357V370H-6L5 290Q8 257 46 248L88 234Z"/><path fill="white" opacity=".11" d="M108 213L68 253L92 260L75 273L150 358Z"/><path stroke="#fff" opacity=".17" d="M45 370L38 299"/>`)}
 ${man?mirror('<path fill="#d8e2eb" d="M115 210L150 251L124 280L108 225"/>')+'<path fill="#45626b" d="M150 251L163 266L156 278L164 308L150 350L136 308L144 278L137 266Z"/>':'<path d="M117 224Q150 280 183 224" stroke="#ddb969" fill="none"/><circle cx="150" cy="253" r="4" fill="#f6d183"/>'}
 <g class="head">
 ${mirror(`<ellipse cx="80" cy="143" rx="14" ry="22" fill="#f4ad91"/>${man?'':'<circle cx="79" cy="164" r="6" fill="#fff4da"/>'}`)}
 <path fill="url(#${id})" d="M79 105Q77 37 150 37Q223 37 221 105L215 158Q212 187 163 210Q150 216 137 210Q88 187 85 158Z"/>
 ${mirror(`<path class="brow" fill="${hair}" d="M96 114Q108 ${man?100:103} 135 112L135 ${man?119:115}Q113 109 96 114"/>`)}
 <g class="blink">${mirror(`<path fill="white" d="M98 132Q113 118 132 133Q117 146 98 132"/><ellipse cx="116" cy="133" rx="8" ry="${man?7:9}" fill="#593a35"/><circle cx="116" cy="132" r="5" fill="#211f2c"/><circle cx="113" cy="129" r="2.4" fill="white"/><path fill="#302735" d="M94 125L101 128Q115 118 133 133Q115 121 99 134Z"/>`)}</g>
 <path fill="none" stroke="#d88e75" stroke-width="2" stroke-linecap="round" d="M149 144L146 155L151 157"/>
 <ellipse class="mouth" cx="150" cy="177" rx="14" ry="7" fill="#773f41"/>
 <path fill="${man?'#ba7361':'#c75c60'}" d="M130 173Q150 180 170 173Q150 ${i===3?183:192} 130 173"/>
 <path fill="#fff" d="M135 175Q150 179 165 175Q150 182 135 175"/>
 ${i===1||i===2?`<g stroke="#3e3940" stroke-width="3" fill="none">${mirror('<path d="M80 124L92 128Q115 121 141 128Q142 153 118 153Q94 154 92 128"/>')}<path d="M141 131Q150 127 159 131"/></g>`:''}
 <path fill="${hair}" d="${man?'M79 135L62 67L79 73Q70 27 134 23L120 12Q189 8 212 42Q249 56 222 137L205 97L194 69Q151 96 100 85Z':i?'M76 157Q36 23 147 23Q245 13 222 164L205 98L188 70L187 93L103 98L100 76Z':'M78 175Q42 34 123 23Q149 8 172 24Q245 30 221 165Q218 97 167 64Q155 90 105 105Q127 93 131 83Q78 109 78 175'}"/>
 <path fill="#fff" opacity=".09" d="M82 77Q93 29 157 32Q108 42 82 77M174 34Q213 38 219 86Q207 52 174 34"/>
 </g></svg>`
}

function actor(){
 cfg.actors??={}
 return cfg.actors[cfg.who]??={}
}
function pose(state){
 const scene=$('.scene')
 if(!scene)return
 scene.dataset.pose=state
 scene.classList.toggle('listening',state==='listen')
 scene.classList.toggle('voicing',state==='talk'&&!live)
 if(page===5){
  document.querySelectorAll('[data-preview]').forEach(b=>b.classList.toggle('on',b.dataset.preview===state))
 }
}
function audition(state){
 window.speechSynthesis?.cancel()
 if(state==='talk')return speak()
 pose(state)
 $('#status').textContent={idle:'自然待机',listen:'正在倾听',think:'正在思考',ask:'准备追问'}[state]
}
function systemVoices(){
 return (window.speechSynthesis?.getVoices()||[]).filter(v=>/^(zh|cmn|yue)/i.test(v.lang))
}
function refreshSpeakers(){
 const el=document.getElementById('speaker')
 if(!el)return
 el.innerHTML='<option value="">系统默认中文声音</option>'+systemVoices().map(v=>`<option value="${escapeText(v.voiceURI)}" ${v.voiceURI===actor().speaker?'selected':''}>${escapeText(v.name)} · ${v.localService?'本机':'在线'}</option>`).join('')
}
window.speechSynthesis?.addEventListener('voiceschanged',refreshSpeakers)
function actorControls(){
 const a=actor()
 return `<div class="stack" id="actorPanel">
 <div><h3>动作预览</h3><div class="row spread poses">${[['idle','待机'],['listen','倾听'],['think','思考'],['ask','追问'],['talk','说话']].map(([id,label])=>`<button data-preview="${id}" onclick="audition('${id}')">${label}</button>`).join('')}</div></div>
 <label class="field">系统朗读音色<select id="speaker" onchange="actor().speaker=this.value;save()"></select></label>
 <label class="field">千问实时音色 ID<input id="actorVoice" value="${escapeText(a.voice||'')}" placeholder="沿用服务默认音色" maxlength="100" onchange="actor().voice=this.value.trim();save()"></label>
 <label class="field">口型灵敏度<input type="range" min="0.5" max="2" step="0.1" value="${a.sensitivity??1}" oninput="actor().sensitivity=+this.value;this.nextElementSibling.value=this.value+'x'"><output>${a.sensitivity??1}x</output></label>
 <label class="check"><input type="checkbox" ${a.still?'checked':''} onchange="actor().still=this.checked;save();go(5)">静态形象</label>
 <div class="row spread">${btn('导入四帧 PNG',`$('#sheet').click()`,'image-plus')}${a.sheet?btn('恢复内置形象','resetSheet()','rotate-ccw','link'):''}</div>
 <input type="file" id="sheet" accept="image/png" hidden onchange="importSheet(this.files[0]);this.value=''">
 <small id="sheetNote" role="status">单帧宽高比 30:37，横向排列：待机、闭眼、轻声、张嘴。仅使用有权使用的素材。</small>
 </div>`
}
function resetSheet(){
 delete actor().sheet
 save()
 go(5)
}
async function importSheet(file){
 if(!file)return
 const panel=$('#actorPanel'),note=$('#sheetNote')
 try{
  if(file.size>6*1024*1024)throw Error('文件不能超过 6 MB')
  const header=new DataView(await file.slice(0,24).arrayBuffer())
  if(header.byteLength!==24||header.getUint32(0)!==0x89504e47||header.getUint32(4)!==0x0d0a1a0a)throw Error('请选择 PNG 图片')
  const w=header.getUint32(16),h=header.getUint32(20)
  if(w%4||w>4800||h>1480||Math.abs(w/h-120/37)>.02)throw Error('尺寸不符合四帧比例，例如 1200 × 370 或 2400 × 740。')
  const image=await createImageBitmap(file)
  const canvas=document.createElement('canvas')
  canvas.width=1800;canvas.height=555
  canvas.getContext('2d').drawImage(image,0,0,1800,555)
  image.close()
  const url=canvas.toDataURL('image/webp',.9)
  if(url.length>650000)throw Error('图片过于复杂，请简化背景后重试。')
  if(!panel.isConnected)return
  actor().sheet=url
  save()
  go(5)
 }catch(e){note.textContent=e.message}
}
function mountActor(){
 const scene=$('.scene')
 if(!scene)return
 const a=actor()
 scene.classList.toggle('still',!!a.still)
 if(a.sheet){
  const picture=document.createElement('div')
  picture.className='sprite'
  picture.style.backgroundImage=`url("${a.sheet}")`
  scene.querySelector('.person').replaceChildren(picture)
 }
 if(page===5){
  const panel=main.querySelector('.panel .stack')
  panel.lastElementChild.insertAdjacentHTML('beforebegin',actorControls())
  $('#actorPanel').insertAdjacentHTML('beforeend',rigMenu())
  $('#actorPanel input[type=range]').onchange=save
  refreshSpeakers()
 }
 pose(page===8?'listen':'idle')
 if(a.inp)mountRig()
}
