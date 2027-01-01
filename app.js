const $=s=>document.querySelector(s), main=$('main'), modal=$('dialog')
const escapeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icon=i=>i?`<i data-lucide="${i}"></i>`:''
const btn=(label,action,i='',cls='')=>`<button type="button" class="${cls}" title="${label}" onclick="${action}">${icon(i)}<span>${label}</span></button>`
const refresh=()=>window.lucide?.createIcons()
const pages=['模拟面试','智能题库','我的简历','知识库','目标公司','数字人中心','面试记录','系统设置']
const icons=['audio-lines','notebook-tabs','file-user','library-big','building-2','contact','history','settings-2']
pages[10]='模拟答辩'
icons[10]='presentation'
const modes=['正式模拟','导师陪练','压力面试'],times=[15,30,45,60]
const cfg={who:0,mode:0,duration:2,job:0,company:0,resume:0,voice:false,speed:1}
const jobs=['计算机视觉算法工程师','前端开发工程师','产品经理']
const companies=['云图科技','星河智能','不限公司']
const files={2:['算法工程师简历 V3.pdf','通用简历.pdf'],3:['计算机视觉基础','项目经验与难点','模型部署与优化'],4:['视觉算法工程师 JD.pdf','产品研发团队介绍.md']}
const chosen=new Set(files[3].slice(0,2))
const questions=[
 ['请用两分钟介绍自己，重点讲一段和岗位相关的经历。','先交代专业方向，再讲清个人职责、关键决策和可验证的结果。'],
 ['在项目中，你是怎么定位最难解决的问题的？','给出具体现象、排查过程和验证结果，区分团队工作与个人贡献。'],
 ['小目标漏检增加了，你会先查什么？','按目标尺寸拆分召回率，检查标注、输入分辨率，再用对照实验验证改动。'],
 ['如何证明页面性能优化对用户有帮助？','比较真实用户的加载与交互指标，按设备和网络分层，并跟踪业务转化。'],
 ['两个重要需求同时到期时，怎么排优先级？','比较用户影响、紧迫程度和实现成本，提出最小交付范围并与相关方确认。'],
 ['如果资源减少一半，你会放弃方案中的哪些部分？','先明确不可牺牲的目标，再比较成本、风险和替代方案。'],
 ['你希望进一步了解我们团队的哪些方面？','围绕岗位成功标准、技术挑战和协作机制，提出一到两个具体问题。']
]
const records=[0,1].map((n)=>({job:jobs[n],company:companies[n],mode:modes[n],date:`12 月 ${28-3*n} 日`,time:n?'28:16':'42:35',score:n?78:86,who:n,qs:[0,1,2+n],answers:['我主要负责项目的工程落地。','我先复现线上问题，再逐一排查数据和配置。','先建立基准，再比较不同方案的指标。']}))
let page=0, session, timer, reportIndex=0
const storageKey='morning.mentor.v1'
let storageError=false
function save(){
 if(storageError)return
 try{
  const value=JSON.stringify({
   cfg,companies,files,chosen:[...chosen],hashes:[...hashes],cards,study,learning,
   records:records.filter(r=>!r.score),active:session
  })
  if(native)persistNative({state:value}).catch(()=>{
   storageError=true
   alert('数据库写入失败，请先导出备份。')
  })
  else localStorage.setItem(storageKey,value)
 }catch{
  storageError=true
  alert('无法保存到本机。请检查存储权限或可用空间，当前仅临时使用。')
 }
}
function restore(state){
 try{
  const data=JSON.parse(native?(state||'null'):localStorage.getItem(storageKey))
  if(!data)return
  Object.assign(cfg,data.cfg)
  companies.splice(0,companies.length,...data.companies)
  Object.assign(files,data.files)
  chosen.clear()
  data.chosen.forEach(f=>chosen.add(f))
  data.hashes.forEach(h=>hashes.add(h))
  records.unshift(...data.records)
  cards=checkCards(data.cards??[])
  study=readStudy(data.study)
  learning=readLearning(data.learning)
  session=data.active
 }catch{
  storageError=true
  alert('无法读取本地记录，本次仅临时使用。可在系统设置中清除异常数据。')
 }
}
async function clearLocal(){
 if(busy){alert('请等待导入完成');return}
 try{await rigStorage('clear');await snapshot('readwrite');if(!native)localStorage.removeItem(storageKey)}
 catch{alert('无法清除，请检查浏览器存储权限。');return}
 storageError=true
 location.reload()
}
function askClear(){
 show('清除本地数据？','<p>删除本地资料正文、导入清单、面试配置及个人练习记录。不会修改原始文件。系统凭据请在设置中单独删除。操作不可撤销。</p>','确认清除','clearLocal()')
}
const mentor=()=>people[cfg.who][0]
const title=(text,extra='')=>`<header><h1>${text}</h1><div class="row spread">${extra}</div></header>`
function show(heading,html,ok='确定',action='modal.close()'){
 modal.innerHTML=`<h2>${heading}</h2>${html}<footer>${btn('取消','modal.close()')}${btn(ok,action,'','primary')}</footer>`
 modal.showModal()
 refresh()
}
function go(n){
 releaseRig()
 stopLive()
 cancelRequest()
 modal.close()
 window.speechSynthesis?.cancel()
 page=n
 document.body.className=n===8?'room':''
 const nav=(ids,group='',cls='')=>`<nav class="${cls}">${group?`<small>${group}</small>`:''}${ids.map(j=>btn(pages[j],`go(${j})`,icons[j],(n===9?6:n)===j?'on':'')).join('')}</nav>`
 $('aside').innerHTML=`<div class="brand"><div class="mark">${icon('sunrise')}</div><span>面试导师</span></div>
 ${nav([0,10,1])}${nav([2,3,4],'面试准备')}${nav([5,6],'个人中心')}${nav([7],'','bottom')}
 <div class="profile"><div class="initial">林</div><div><b>林同学</b><br><small>本地演示</small></div></div>`
 main.innerHTML=[home,bank,library,library,library,personPage,historyPage,settings,room,report,defensePage][page]()
 if(n===10||n===8&&session.defense){
  const spec=defenses[n===10?defenseType:session.defense]
  $('.shade span').textContent=spec.role
  if(n===10)$('.glass').lastChild.textContent='评委预览'
  else{
   const end=main.querySelector('footer .danger')
   end.title=end.querySelector('span').textContent='结束答辩'
  }
 }
 mountActor()
 if(n===7)$('#dataSettings').insertAdjacentHTML('beforeend',backupControls()+updatePanel())
 if(n===3){renderIndex();renderCards()}
 if(n===1)main.querySelector('header').insertAdjacentHTML('afterend',dailyPanel())
 if(n===2||n===4){renderAnalysis(n);renderInsights(n)}
 refresh()
 window.scrollTo(0,0)
 save()
}
function change(key,n){
 cfg[key]=n
 if([0,2,4,5,10].includes(page))go(page)
}
function stage(live=false){
 const p=people[cfg.who]
 return `<section class="stage"><div class="scene">${office}<div class="person">${portrait(cfg.who)}</div>
 <div class="row glass"><i class="dot"></i>${live?'模拟中':'面试官预览'}</div>
 ${live?'':btn('试听','speak()','volume-2','listen')}
 <div class="shade"><h2>${p[0]}<span>${p[1]}</span></h2><small id="status">${live?'等待回答':p[2]+'　·　'+p[3]}</small></div></div>
 ${live?'':`<div class="people">${people.map((a,i)=>`<button class="${i===cfg.who?'on':''}" onclick="change('who',${i})"><span class="face" style="--bg:${a[4]}">${portrait(i)}</span>${a[0]}</button>`).join('')}</div>`}</section>`
}
function speak(text=`你好，我是${mentor()}，今天由我来担任你的面试官。`){
 if(page===10&&!arguments.length)text=`你好，我是${mentor()}，请先介绍你的答辩主题。`
 const status=$('#status'),old=status.textContent
 if(!window.speechSynthesis){status.textContent='当前设备不支持朗读';return}
 speechSynthesis.cancel()
 const u=new SpeechSynthesisUtterance(text)
 u.lang='zh-CN';u.rate=cfg.speed
 const speaker=systemVoices().find(v=>v.voiceURI===actor().speaker)
 if(speaker){u.voice=speaker;u.lang=speaker.lang}
 const scene=$('.scene')
 u.onstart=()=>{
  status.textContent='正在朗读 · 系统语音'
  if(scene?.isConnected){scene.activeSpeech=u;pose('talk')}
 }
 u.onend=()=>{
  if(scene?.isConnected&&scene.activeSpeech===u&&!live){
   scene.activeSpeech=null
   pose(page===8?'listen':'idle')
   status.textContent=page===8?'正在倾听':people[cfg.who][2]+' · '+people[cfg.who][3]
  }else if(!scene)status.textContent=old
 }
 u.onerror=e=>{u.onend();if(!['interrupted','canceled'].includes(e.error))status.textContent='朗读失败，请检查系统中文语音包'}
 speechSynthesis.speak(u)
}
function select(label,key,opts,i){
 return `<label class="field">${label}<span class="select">${icon(i)}<select onchange="change('${key}',this.selectedIndex)">${opts.map((o,j)=>`<option ${j===cfg[key]?'selected':''}>${escapeText(o)}</option>`).join('')}</select></span></label>`
}
function segments(label,key,opts,icons=[]){
 return `<div class="field">${label}<div class="segments">${opts.map((o,i)=>btn(o,`change('${key}',${i})`,icons[i],cfg[key]===i?'on':'')).join('')}</div></div>`
}
function home(){
 return title('模拟面试',btn('设备检测','devices()','headphones')+btn(provider?.chat?'AI 出题':'本地出题','go(7)','sparkles','link'))+
 `<div class="layout">${stage()}<section class="panel setup"><div class="row between"><h2>面试设置</h2>${btn('重置','resetConfig()','rotate-ccw','link')}</div>
 ${segments('面试模式','mode',modes,['briefcase-business','graduation-cap','zap'])}
 <div class="pair">${select('目标岗位','job',jobs,'briefcase')}${select('目标公司','company',companies,'building-2')}</div>
 ${select('面试简历','resume',files[2],'file-text')}
 <div class="field">关联知识库<button class="between" onclick="pick()">${icon('library')}<span class="grow" style="text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeText([...chosen].join('、')||'不关联')}</span>${icon('chevron-down')}</button></div>
 ${segments('面试时长','duration',times.map(t=>t+' 分钟'))}
 ${btn('开始模拟面试','start()','play','primary start')}</section></div>
 <footer><h2>最近面试</h2>${btn('查看全部','go(6)','chevron-right','link')}</footer>${list(2)}`
}
function resetConfig(){
 Object.assign(cfg,{who:0,job:0,company:0,resume:0,duration:2,mode:0})
 chosen.clear();files[3].slice(0,2).forEach(f=>chosen.add(f));go(0)
}
function pick(){
 show('关联知识库',files[3].map((f,i)=>`<label class="check"><input type="checkbox" value="${i}" ${chosen.has(f)?'checked':''}>${escapeText(f)}</label>`).join('')+btn('管理知识库','go(3)','library','link'),'应用','applyPick()')
}
function applyPick(){
 chosen.clear()
 modal.querySelectorAll(':checked').forEach(x=>chosen.add(files[3][x.value]))
 go(0)
}
let stream,context
function devices(){
 show('设备检测',`<div class="stack">${btn('测试扬声器','speak()','volume-2')}<small id="status">系统中文语音</small>${btn('检测麦克风','testMic()','mic')}<meter id="level" max="100" style="width:100%"></meter><small id="mic">仅在本地测量音量，不录音。</small></div>`,'完成')
}
function stopMic(){
 stream?.getTracks().forEach(t=>t.stop());stream=null
 context?.close();context=null
}
modal.addEventListener('close',()=>{stopMic();window.speechSynthesis?.cancel()})
async function testMic(){
 const label=$('#mic')
 if(stream)return
 try{
  const capture=await navigator.mediaDevices.getUserMedia({audio:true})
  if(!modal.open||!label.isConnected||stream){capture.getTracks().forEach(t=>t.stop());return}
  stream=capture
  context=new AudioContext()
  const node=context.createAnalyser(),buf=new Uint8Array(node.fftSize)
  context.createMediaStreamSource(stream).connect(node)
  label.textContent='正在检测输入音量'
  function frame(){
   if(stream!==capture||!label.isConnected)return
   node.getByteTimeDomainData(buf)
   $('#level').value=Math.max(...buf)-128
   requestAnimationFrame(frame)
  }
  frame()
 }catch{stopMic();label.textContent='无法使用麦克风，请检查设备和浏览器权限。'}
}
const hashes=new Set()
function library(){
 const n=page
 const tools=btn('导入文件',`$('#file').click()`,'file-up','primary')+(n===3?btn('导入文件夹',`$('#folder').click()`,'folder-up'):'')
 return title(pages[n],tools)+`<input hidden multiple type="file" id="file" onchange="ingest(this.files)"><input hidden type="file" webkitdirectory id="folder" onchange="ingest(this.files)">
 <div class="stack">${n===4?select('资料所属公司','company',companies,'building-2')+btn('新增公司','addCompany()','plus'):''}
 <div class="row spread"><input id="query" class="grow" placeholder="搜索文件名或正文" oninput="searchLibrary(this.value)">${n===3?btn('相似段落','compareParts()','copy-check')+btn('语义对照','semanticPreview()','layers'):''}${btn('返回面试设置','go(0)','arrow-right')}</div>
 <small>支持文本 PDF、DOCX、TXT、Markdown、CSV、HTML、JSON · 单文件 ≤ 32 MB · 解析正文以明文保存在本机</small>
 <small id="notice" role="status">${busy?'正在导入资料…':''}</small>
 ${n===3?'<section id="cards" class="panel stack"></section>':''}
 <section class="stage">${files[n].map((f,i)=>libraryRow(n,f,i)).join('')}</section></div>`
}
function companyInfo(i){
 show('预测考点 · 示例',`<div class="stack"><b>${escapeText(files[4][i])}</b><p>${questions[2+cfg.job][0]}</p><p>${questions[5][0]}</p><small>基于预设岗位展示，未分析文件正文。</small></div>`,'定向练习','go(0)')
}
function addCompany(){show('新增目标公司','<input id="company" maxlength="50" placeholder="公司名称">','添加','saveCompany()')}
function saveCompany(){
 const s=$('#company').value.trim()
 if(!s)return
 if(!companies.includes(s))companies.push(s)
 cfg.company=companies.indexOf(s);go(4)
}
function useFile(i){
 if(page===2)cfg.resume=i
 else{const f=files[3][i];chosen.has(f)?chosen.delete(f):chosen.add(f)}
 go(page)
}
function filterRows(s){
 document.querySelectorAll('.item').forEach(x=>x.style.display=x.textContent.toLowerCase().includes(s.toLowerCase())?'':'none')
}
function bank(){
 return studyBank()
}
function personPage(){
 return title(pages[5])+`<div class="layout">${stage()}<section class="panel"><div class="stack"><h2>${mentor()}</h2><p>${people[cfg.who].slice(1,4).join(' · ')}</p>${speed()}${btn('用这位面试官练习','go(0)','arrow-right','primary')}</div></section></div>`
}
function speed(){return `<label class="field">系统朗读语速<input type="range" min=".6" max="1.5" step=".1" value="${cfg.speed}" oninput="cfg.speed=+this.value;this.nextElementSibling.value=this.value+'x'"><output>${cfg.speed}x</output></label>`}
const appVersion=document.querySelector('meta[name="app-version"]').content
const releaseRepo='wh1090220084/Glimmer'
function updatePanel(){
 return `<div class="row between spread"><h2>面试导师 · v${appVersion}</h2>${btn('检查更新','checkRelease(this)','refresh-cw')}</div>
 <small id="releaseState" role="status">仅手动查询 GitHub 公开版本，不发送个人资料。</small>`
}
function newerVersion(tag){
 if(!/^v(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.test(tag))throw Error('invalid version')
 const current=appVersion.split('.').map(Number)
 const parts=tag.slice(1).split('.').map(Number)
 for(let i=0;i<3;i++)if(parts[i]!==current[i])return parts[i]>current[i]
 return false
}
async function checkRelease(button){
 const status=$('#releaseState')
 const ctrl=new AbortController()
 const timer=setTimeout(()=>ctrl.abort(),10000)
 button.disabled=true
 status.textContent='正在查询 GitHub…'
 try{
  const response=await fetch(`https://api.github.com/repos/${releaseRepo}/releases/latest`,{
   method:'GET',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:ctrl.signal
  })
  if(response.status===404){status.textContent='未找到公开正式版，仓库也可能尚未公开。';return}
  if(!response.ok)throw Error()
  const release=await response.json()
  if(release.draft||release.prerelease||typeof release.tag_name!=='string')throw Error()
  if(!newerVersion(release.tag_name)){status.textContent='未发现更高的公开正式版本。';return}
  const url=`https://github.com/${releaseRepo}/releases/tag/${release.tag_name}`
  status.textContent=`发现 ${release.tag_name}，请先备份资料，再在浏览器中打开：`
  const link=document.createElement('input')
  link.readOnly=true
  link.value=url
  link.style.width='100%'
  link.setAttribute('aria-label','发布页地址')
  link.onclick=()=>link.select()
  status.append(link)
 }catch{status.textContent=ctrl.signal.aborted?'查询超时，请稍后重试。':'无法确认新版本，请检查网络或稍后重试。'}
 finally{clearTimeout(timer);button.disabled=false}
}
function settings(){
 return title(pages[7])+`<div class="stack">
 <section id="languageSettings" class="panel stack">${modelSettings()}</section>
 <section id="speechSettings" class="panel stack">${speechSettings()}</section>
 <section class="panel stack"><h2>系统朗读与设备</h2>${speed()}<label class="check"><input type="checkbox" ${cfg.voice?'checked':''} onchange="cfg.voice=this.checked">自动朗读问题</label>${btn('设备检测','devices()','headphones')}</section>
 <section id="dataSettings" class="panel stack">${privacySettings()}<small>本机明文保存资料正文、配置、已提交的回答和点评，不保存录音或原始文件。系统朗读可能使用在线语音。</small>${btn('清除本地数据','askClear()','trash-2','danger')}</section></div>`
}
function clock(s){return [Math.floor(s/60),s%60].map(v=>String(v).padStart(2,'0')).join(':')}
async function start(){
 if(busy){alert('请等待资料导入完成');return}
 const button=$('.start')
 if(!button||button.disabled)return
 button.disabled=true
 let ranked
 try{ranked=await rankedParts(jobs[cfg.job])}
 catch{return alert('知识库检索失败，请重试。')}
 finally{button.disabled=false}
 if(!button.isConnected||modal.open)return
 const qs=[0,1,2+cfg.job,5,6]
 if(cfg.mode===2)qs.splice(1,2,5,2+cfg.job),qs[3]=1
 const draft={job:jobs[cfg.job],company:companies[cfg.company],mode:modes[cfg.mode],who:cfg.who,date:new Date().toLocaleDateString('zh-CN'),answers:[],qs,limit:times[cfg.duration]*60}
 draft.config={...cfg,chosen:[...chosen]}
 delete draft.config.actors
 draft.plan=practicePlan(qs,ranked)
 draft.stages=['开场介绍','项目深挖','专业能力','岗位场景','反问与收尾']
 draft.budget=[.10,.34,.26,.20,.10].map(x=>Math.round(draft.limit*x))
 draft.elapsed=[]
 prepareRounds(draft)
 if(provider?.chat)return previewInterview(draft)
 begin(draft)
}
function begin(draft){
 session=draft
 session.start=Date.now()
 session.turnStart=session.start
 resumeInterview()
}
let clockAnchor
function remaining(){
 const now=performance.now()
 const wall=Date.now()-session.start
 if(clockAnchor?.record!==session)clockAnchor={record:session,at:now,ms:session.elapsedMs||0}
 // Wall time covers sleep; monotonic time prevents clock corrections extending a run.
 clockAnchor.ms=Math.max(0,wall,clockAnchor.ms+Math.max(0,now-clockAnchor.at))
 clockAnchor.at=now
 session.elapsedMs=clockAnchor.ms
 return Math.max(0,Math.min(3600,session.limit)-Math.floor(clockAnchor.ms/1000))
}
function resumeInterview(){
 if(!Number.isFinite(session.limit)||!Number.isFinite(session.start))throw Error('面试时间无效')
 session.limit=Math.min(3600,Math.max(1,session.limit))
 if(!remaining()){finish();return}
 go(8)
 $('#clock').textContent=clock(remaining())
 updateChat()
 if(session.draft?.turn===session.answers.length&&cfg.drafts!==false){
  $('#answer').value=session.draft.text
  $('#draftState').textContent='已恢复本机草稿'
 }
 timer=setInterval(()=>{
  const left=remaining()
  if(!left)finish()
  else $('#clock').textContent=clock(left)
 },250)
}
function room(){
 return title(session.job,`<span class="pill">${session.ai?'AI 出题':'本地出题'} · 文字作答</span><button class="icon" title="显示或隐藏剩余时间，倒计时不会暂停" onclick="toggleClock(this)">${icon('clock')}<span id="clock">${clock(session.limit)}</span></button>`)+
 `<div class="layout">${stage(true)}<section class="panel chat"><div class="row between"><h2>面试对话</h2><small id="progress"></small></div><div class="log"></div>
 <textarea rows="3" id="answer" placeholder="输入你的回答…" oninput="editDraft(this)"></textarea>
 <small id="draftState" role="status"></small>
 <div class="row between">${btn('跳过','answer(true)','','link')}${btn('提交回答','answer(false)','send','primary')}</div></section></div>
 <footer><div class="row spread" id="controls">${btn('实时语音','previewVoice()','audio-lines','primary')}${btn('朗读问题','speak(current()[0])','volume-2')}${btn('打断','window.speechSynthesis?.cancel()','square')}${session.mode===modes[1]?btn('提示','hint()','lightbulb'):''}</div>${btn('结束面试','confirmEnd()','phone-off','danger')}</footer>`
}
function toggleClock(button){
 const label=$('#clock')
 label.hidden=!label.hidden
 button.title=label.hidden?'显示剩余时间':'隐藏剩余时间，倒计时不会暂停'
}
function confirmEnd(){
 if(live)exitVoice('语音已断开')
 show(session.defense?'结束本场答辩？':'结束本场面试？','<p>已提交的回答和已确认的语音字幕将进入复盘，未提交的草稿不会保留。</p>','结束并复盘','finish()')
}
function questionAt(r,i){return r.plan?.[i]||questions[r.qs[i]]}
function current(){return questionAt(session,session.answers.length)}
function enoughTime(r,i){
 if(remaining()<=300||followDepth(r,i)>=3)return false
 if(!r.budget)return true
 const stage=r.stages[i]
 const spent=r.elapsed.reduce((sum,t,j)=>sum+(r.stages[j]===stage?t:0),0)
 return spent+60<r.budget[i]
}
function advanceTurn(r){
 const next=r.answers.length
 if(remaining()<=300&&next<r.qs.length-1){
  const count=r.qs.length-next-1
  for(const key of ['qs','plan','stages','budget','difficulty'])r[key]?.splice(next,count)
 }
 r.turnStart=Date.now()
 save()
 updateChat()
}
function hint(){show('参考要点',`<p>${escapeText(current()[1])}</p>`)}
function updateChat(){
 const log=$('.log'),n=session.answers.length
 const depth=followDepth(session,n)
 $('#progress').textContent=`${session.stages?.[n]||''} · 第 ${n+1} / ${session.qs.length} 题${depth?' · 追问 '+depth:''}`
 log.innerHTML=session.qs.slice(0,n+1).map((q,i)=>`<small>${mentor()}</small><p>${escapeText(questionAt(session,i)[0])}</p>${i<n?`<small>我</small><p class="me">${escapeText(session.answers[i]||'已跳过')}</p>`:''}`).join('')
 log.scrollTop=log.scrollHeight
 pose(current()[3]==='follow'?'ask':'listen')
 $('#status').textContent=current()[3]==='follow'?'继续追问':'正在倾听'
 if(cfg.voice)speak(current()[0])
}
let draftTimeout
function editDraft(input){
 window.speechSynthesis?.cancel()
 if(cfg.drafts===false||!session)return
 clearTimeout(draftTimeout)
 session.draft={turn:session.answers.length,text:input.value}
 const status=$('#draftState')
 status.textContent='暂存中…'
 draftTimeout=setTimeout(async()=>{
  save()
  await diskQueue
  if(status.isConnected&&session?.draft?.text===input.value)status.textContent=storageError?'草稿未保存':input.value?'草稿已暂存到本机':''
 },450)
}
function dropDraft(){
 clearTimeout(draftTimeout)
 delete session.draft
 if($('#draftState'))$('#draftState').textContent=''
}
window.addEventListener('pagehide',()=>{if(session?.draft)save()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&session?.draft)save()})
function answer(skip){
 if(pending)return
 if(!remaining()){finish();return}
 const input=$('#answer')
 if(!skip&&!input.value.trim()){input.focus();return}
 window.speechSynthesis?.cancel()
 const i=session.answers.length
 if(session.elapsed)session.elapsed.push(Math.max(0,Math.round((Date.now()-session.turnStart)/1000)))
 dropDraft()
 session.answers.push(skip?'':input.value.trim());input.value=''
 if(session.answers.length===session.qs.length)finish()
 else {
  save()
  const prev=session.plan[i]
  if(!skip&&prev[2]!=='语音专家追问'&&enoughTime(session,i)){
   if(session.ai&&provider?.chat)return followUp(session)
   if(session.stages)localProbe(session,i)
  }
  advanceTurn(session)
 }
}
function finish(){
 if(!session)return
 dropDraft()
 stopLive()
 clearInterval(timer)
 session.time=clock(session.limit-remaining())
 clockAnchor=null
 records.unshift(session);session=null;reportIndex=0;go(9)
}
function list(n){
 return `<section class="stage">${records.slice(0,n).map((r,i)=>`<button class="entry" onclick="reportIndex=${i};go(9)"><div class="tile">${icon('messages-square')}</div><b>${r.job}</b><small>${escapeText(r.company)}　·　${r.mode}</small><time>${r.date}　 ${r.time}</time><span class="score">${r.score?r.score+' 分':'复盘'}</span>${icon('chevron-right')}</button>`).join('')}</section>`
}
let growthJob=-1
function historyPage(){
 return title('面试记录',btn('成长分析','growth()','chart-no-axes-combined','primary'))+list(records.length)
}
function growth(){
 const history=records.map((r,index)=>({r,index})).filter(({r})=>!r.score&&(growthJob===-1||r.job===jobs[growthJob]))
 const scored=history.map(x=>({...x,items:assessment(x.r)})).filter(x=>x.items.length)
 const recent=scored.slice(0,10)
 const items=recent.flatMap(x=>x.items)
 const topics=new Map()
 for(const {items:answers,r,index} of scored){
  for(const x of answers){
   if(!x.question)continue
   const topic=skillNames.find(k=>x.question.toLowerCase().includes(k.toLowerCase())&&k.length>2)||
    (x.spoken?'语音问答':r.stages?.[x.index]||'综合问答')
   const key=JSON.stringify([r.job,topic])
   if(!topics.has(key))topics.set(key,{topic,index,x,marks:[]})
   const t=topics.get(key)
   if(t.marks.length<3)t.marks.push(x.score)
  }
 }
 const weak=[...topics.values()].filter(t=>mean(t.marks)<75).sort((a,b)=>mean(a.marks)-mean(b.marks))
 const picker=`<select aria-label="按岗位筛选" onchange="growthJob=this.selectedIndex-1;growth()">${['全部岗位',...jobs].map((j,i)=>`<option ${i===growthJob+1?'selected':''}>${escapeText(j)}</option>`).join('')}</select>`
 main.innerHTML=title('成长分析',picker+btn('返回记录','go(6)','history'))+
 `<div class="stack"><section class="panel stack"><h2>${history.length} 场练习 · ${scored.length} 场已点评</h2>
 <small>最近 10 场已点评练习，按每条回答的有效维度统计。示例和未点评回答不计分。</small>
 ${items.length?abilityBars(items):'<p>暂无个人评分。完成练习后，在复盘中选择文字或语音点评。</p>'}</section>
 ${items.length?`<section class="panel stack"><h2>近期得分</h2>${recent.map(({r,index,items})=>`<button class="entry" onclick="reportIndex=${index};go(9)"><time>${escapeText(r.date)}</time><b>${escapeText(r.job)}</b><span>${items.length} 条回答</span><strong>${mean(items.map(x=>x.score))} 分</strong>${icon('chevron-right')}</button>`).join('')}</section>`:''}
 <section class="panel stack"><h2>建议复练</h2><small>按岗位和题目关键词归类，每项取最近最多 3 条回答，均分低于 75 分列入。</small>
 ${weak.map(({topic,x,index,marks})=>`<div class="practiceLine"><div class="row between spread"><b>${escapeText(records[index].job)} · ${escapeText(topic)} · ${mean(marks)} 分</b>${btn('专项复练',`drill(${index},${x.index},${x.spoken})`,'repeat-2','link')}</div><p>${escapeText(x.question)}</p><small>${escapeText(x.advice)}</small></div>`).join('')||'<p>当前没有需要复练的已评分题目。</p>'}</section></div>`
 refresh()
 window.scrollTo(0,0)
}
function drill(index,turn,spoken){
 const r=records[index]
 if(r.defense)return repeatDefense(r,turn,spoken)
 const x=assessment(r).find(a=>a.index===turn&&a.spoken===spoken)
 if(!x?.question||busy)return
 const job=jobs.indexOf(r.job),company=companies.indexOf(r.company)
 const config={...cfg,job,company,mode:1,duration:0,chosen:[...chosen]}
 delete config.actors
 Object.assign(cfg,{job,company,mode:1,duration:0})
 const plan=spoken?[x.question,x.advice,'语音复盘']:questionAt(r,turn)
 begin({job:r.job,company:r.company,who:cfg.who,mode:modes[1],config,date:new Date().toLocaleDateString('zh-CN'),
  answers:[],qs:[spoken?0:r.qs[turn]],plan:[plan],limit:900,stages:[r.stages?.[turn]&&!spoken?r.stages[turn]:'专项复练'],budget:[900],elapsed:[]})
}
function report(){
 const r=records[reportIndex]
 return title(r.defense?'答辩复盘':'面试复盘',btn('返回记录','go(6)','history')+btn('导出报告','reportOptions()','download')+btn('再练一次','retry()','rotate-cw','primary'))+
 `<div class="stack"><section class="panel stack"><h2>${r.job} · ${escapeText(r.company)}</h2><div class="row spread"><b>${people[r.who][0]}</b>${r.mode}　${r.time}　文字回答 ${r.answers.filter(Boolean).length} / ${r.qs.length} <span class="pill">${r.score?'示例评分 '+r.score:assessment(r).length?'已点评 '+assessment(r).length+' 条':'自主复盘'}</span></div></section>
 ${voiceReport(r)}
 ${r.defense?`<section class="panel"><h2>${escapeText(r.subject)}</h2><p>评审重点：${defenses[r.defense].rubric}</p></section>`:''}
 ${r.voiceRuns?.length?`<section id="usageSummary" class="panel stack">${usageDetails(r)}</section>`:''}
 ${r.studyKey?studyReview(r):''}
 ${reviewSchedule(r)}
 ${r.stages?`<section class="panel"><h2>阶段用时</h2><div class="row spread">${[...new Set(r.stages)].map(stage=>`<p>${escapeText(stage)} · ${clock(r.elapsed.reduce((s,t,i)=>s+(r.stages[i]===stage?t:0),0))}</p>`).join('')}</div><small>仅统计已提交和已跳过的文字题目。</small></section>`:''}
 ${reviewPanel(r)}
 <section class="panel"><h2>逐题复盘</h2>${r.qs.map((id,i)=>{
  const [q,h,source,,excerpt]=questionAt(r,i)
  const evidence=excerpt?`<blockquote>${escapeText(excerpt)}</blockquote>`:''
  return `<details ${i===0?'open':''}><summary>${i+1}. ${escapeText(q)}</summary>${r.difficulty?.[i]?`<small>${escapeText(r.difficulty[i])} · ${escapeText(r.stages[i])}</small>`:''}<p>${escapeText(r.answers[i]??'未进行')||'已跳过'}</p><p class="muted">参考要点：${escapeText(h)}</p>${source?`<small>来源：${escapeText(source)}</small>${evidence}`:''}</details>`
 }).join('')}</section></div>`
}
function retry(){
 const r=records[reportIndex]
 if(r.defense)return repeatDefense(r)
 if(r.config){
  const {chosen:selection,...previous}=r.config
  Object.assign(cfg,previous)
  chosen.clear()
  selection.forEach(f=>chosen.add(f))
  go(0)
  return
 }
 Object.assign(cfg,{job:jobs.indexOf(r.job),company:companies.indexOf(r.company),mode:modes.indexOf(r.mode),who:r.who});go(0)
}
document.addEventListener('change',e=>{
 if(e.target.matches('input[type=range],main input[type=checkbox]'))save()
})
main.textContent='正在打开本地资料库…'
openLibrary().then(async()=>{
 if(session)resumeInterview()
 else go(0)
 if(native&&await native('smoke_mode')){
  if(vaultAvailable){
   const check=await vault('cn','load')
   if(check&&check!=='smoke-fixture')throw Error('Unexpected test credential')
   if(check){
    await vault('cn','delete')
    if(await vault('cn','exists'))throw Error('Credential deletion failed')
   }else{
    await vault('cn','save','smoke-fixture')
    if(await vault('sg','load'))throw Error('Credential scope mismatch')
   }
  }
  const previouslyLoaded=!!documentInfo(3,'smoke.txt')
  const smokeSpace='test-vectors'
  const stored=await cacheOperation(smokeSpace)
  if(stored.length&&stored[0][1]!=='2')throw Error('vector data mismatch')
  await cacheOperation(smokeSpace,[['test','[1,0]']])
  go(3)
  await ingest([new File(['验证重开仍可查询知识库正文'],'smoke.txt')])
  const hits=await native('ranked_parts',{term:'知识库',space:smokeSpace,labels:['smoke.txt']})
  if(!hits.length||hits[0].lex!==1)throw Error('native ranking failed')
  const restored=await native('selected_vectors',{space:smokeSpace,texts:['test']})
  if(restored[0][0]!==1)throw Error('native vector read failed')
  if(sections(documentInfo(3,'smoke.txt').id)[0].body!=='验证重开仍可查询知识库正文')throw Error('storage check failed')
  go(0)
  await diskQueue
  await native('verify_disk',{reopened:previouslyLoaded&&stored.length===1})
 }
}).catch(err=>{
 console.error(err)
 main.textContent='本地资料库打开失败，请检查浏览器存储权限和运行依赖。'
})
