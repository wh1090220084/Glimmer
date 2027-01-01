let rig=null,enginePromise,rigGeneration=0
function loadEngine(){
 if(!enginePromise)enginePromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='tools/puppet.js'
  script.onload=()=>resolve(window.mentorEngine)
  script.onerror=()=>reject(Error('无法加载本地运行库'))
  document.head.append(script)
 }).catch(err=>{enginePromise=null;throw err})
 return enginePromise
}
function rigStorage(action,id,value){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('mentor-local-puppets',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('models')
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>{
   const db=req.result
   const tx=db.transaction('models',action==='get'?'readonly':'readwrite')
   const store=tx.objectStore('models')
   const op=action==='put'?store.put(value,id):action==='clear'?store.clear():store[action](id)
   tx.oncomplete=()=>{db.close();resolve(op.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
function disposePuppet(r){
 if(!r)return
 cancelAnimationFrame(r.frame)
 try{r.model?.free()}catch{}
 r.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
 r.canvas.remove()
}
function releaseRig(){
 rigGeneration++
 disposePuppet(rig)
 rig=null
}
const mappings=[
 ['mouth','嘴巴开合',/mouth.*open|open.*mouth|嘴.*开/i],
 ['left','左眼眨动',/left.*blink|blink.*left|左眼.*闭/i],
 ['right','右眼眨动',/right.*blink|blink.*right|右眼.*闭/i],
 ['smile','微笑',/smile|微笑/i],
 ['brow','抬眉',/brow.*up|抬眉/i],
 ['head','头部方向（二维）',/head.*yaw.*pitch|头部方向/i]
]
function rigMenu(){
 const a=actor()
 return `<div class="row spread">${btn('导入 INP 模型',`$('#inp').click()`,'file-up')}
 ${a.inp?btn('移除模型','removeRig()','trash-2','link'):''}</div>
 <input hidden type="file" id="inp" accept=".inp" onchange="mountRig(this.files[0]);this.value=''">
 <small id="rigNote" role="status">${escapeText(a.inp||'Inochi2D · INP1 实验预览 · 仅导入可信、已授权的 .inp 文件')}</small>
 <div id="rigOptions" hidden></div>`
}
async function removeRig(){
 const id=cfg.who,a=actor()
 if(!confirm('移除本机保存的此角色模型？原始文件不受影响。'))return
 releaseRig()
 try{
  await rigStorage('delete',id)
  delete a.inp
  delete a.bindings
  if(page===5&&cfg.who===id)go(5)
  else save()
 }catch{alert('移除失败，请检查本机存储权限。')}
}
function showBindings(r){
 const panel=$('#rigOptions')
 if(!panel)return
 panel.hidden=false
 panel.innerHTML=`<details><summary>模型参数 · ${r.names.length} 项</summary><div class="stack">
 ${mappings.map(([key,label])=>`<label class="field">${label}<select onchange="actor().bindings.${key}=this.value;save()"><option value="">不绑定</option>
 ${r.names.map(n=>`<option value="${escapeText(n)}" ${r.actor.bindings[key]===n?'selected':''}>${escapeText(n)}</option>`).join('')}</select></label>`).join('')}
 <label class="field">模型缩放<input type="range" min=".2" max="3" step=".05" value="${r.actor.zoom??1}" oninput="actor().zoom=+this.value;rig.model.set_camera_scale(actor().zoom);rig.model.draw()" onchange="save()"></label>
 </div></details>`
}
function animateRig(r,now){
 const {model,actor:a,scene}=r
 const t=now/1000,mode=scene.dataset.pose
 const still=a.still||matchMedia('(prefers-reduced-motion: reduce)').matches
 const blink=still?0:Math.max(0,1-Math.abs(t%4.8-4.5)*10)
 const mouth=a.still?0:live?Number(scene.style.getPropertyValue('--open')):mode==='talk'?.48+.36*Math.sin(t*23):0
 const dt=Math.min(.1,(now-r.last)/1000)
 r.last=now
 const yaw=still?0:mode==='think'?-.28:mode==='ask'?.2:.08*Math.sin(t*.8)
 const pitch=still?0:mode==='listen'?.13*Math.sin(t*2):mode==='think'?.14:.04*Math.sin(t)
 r.x+=(yaw-r.x)*Math.min(1,dt*5)
 r.y+=(pitch-r.y)*Math.min(1,dt*5)
 model.begin_frame()
 for(const [key,value] of Object.entries({mouth:Math.min(1,mouth),left:blink,right:blink,smile:mode==='idle'?.32:.08,brow:mode==='ask'?.52:.05})){
  if(a.bindings[key])model.set_parameter(a.bindings[key],value)
 }
 if(a.bindings.head)model.set_parameter_2d(a.bindings.head,r.x,r.y)
 model.end_frame(dt)
 model.draw()
}
async function mountRig(file){
 const scene=$('.scene'),a=actor(),id=cfg.who
 if(!scene||(!file&&!a.inp))return
 const generation=++rigGeneration
 const note=$('#rigNote')
 let next
 try{
  if(note)note.textContent='正在本机加载模型…'
  if(file&&(!/\.inp$/i.test(file.name)||file.size>32*1024*1024))throw Error('请选择不超过 32 MB 的 .inp 文件')
  const bytes=file?new Uint8Array(await file.arrayBuffer()):await rigStorage('get',id)
  const header=bytes&&new TextDecoder().decode(bytes.slice(0,8))
  if(header==='TRNSRTS2')throw Error('请选择 INP1 模型，当前不支持 INP2。')
  if(!bytes||bytes.length<24||header!=='TRNSRTS\u0000')throw Error('未找到有效的 INP 文件头，请检查模型')
  const end=12+new DataView(bytes.buffer,bytes.byteOffset).getUint32(8)
  if(end+12>bytes.length||new TextDecoder().decode(bytes.slice(end,end+8))!=='TEX_SECT')throw Error('未找到完整的纹理区')
  const Model=await loadEngine()
  if(generation!==rigGeneration)return
  const canvas=document.createElement('canvas')
  canvas.width=cfg.economy?480:720;canvas.height=cfg.economy?592:888
  canvas.id=`puppet-${generation}`
  canvas.style.visibility='hidden'
  scene.querySelector('.person').append(canvas)
  next={canvas,scene,x:0,y:0,last:performance.now()}
  const model=next.model=new Model(bytes,canvas.id)
  next.names=model.get_parameter_names()
  const bindings=file||!a.bindings?Object.fromEntries(mappings.map(([k,,re])=>[k,next.names.find(n=>re.test(n))||''])):a.bindings
  next.actor={...a,bindings}
  model.resize(canvas.width,canvas.height)
  model.set_camera_scale(a.zoom??1)
  animateRig(next,performance.now())
  if(file)await rigStorage('put',id,bytes)
  if(generation!==rigGeneration){disposePuppet(next);return}
  disposePuppet(rig)
  rig=next
  a.bindings=bindings
  if(file){a.inp=file.name;save()}
  next.actor=a
  canvas.style.visibility='visible'
  scene.classList.add('rigged')
  if(note)note.textContent=`${a.inp} · ${bindings.mouth?'已绑定口型':'请检查口型参数'}`
  showBindings(next)
  function loop(now){
   if(rig!==next)return
   try{
    if(!document.hidden&&now-next.last>=(cfg.economy?64:32))animateRig(next,now)
    next.frame=requestAnimationFrame(loop)
   }catch{
    scene.classList.remove('rigged')
    releaseRig()
    if(note)note.textContent='参数与模型不兼容，已切回轻量形象。'
   }
  }
  if(!a.still)next.frame=requestAnimationFrame(loop)
 }catch(e){
  disposePuppet(next)
  if(generation===rigGeneration&&note)note.textContent=e.message?.startsWith('请选择')||e.message?.startsWith('未找到')?e.message:'当前模型或 WebGL 环境不兼容，已保留原形象。'
 }
}
