const native=window.__TAURI__?.core?.invoke
let diskQueue=Promise.resolve()
function persistNative(payload){
 const task=diskQueue.then(()=>native('save_workspace',payload))
 diskQueue=task.catch(()=>{})
 return task
}
function tables(){
 return {docs:rows('SELECT id,kind,company,label,digest FROM docs').map(Object.values),
  parts:rows('SELECT doc,pos,loc,body FROM parts').map(Object.values)}
}
function backupControls(){
 return `<h2>数据迁移 · ${native?'桌面 SQLite':'浏览器存储'}</h2><small>备份包含资料正文和已完成的个人练习，以明文保存。请妥善保管。</small>
 <div class="row spread">${btn('导出备份','exportBackup()','download')}${native?btn('导入备份',`$('#backup').click()`,'upload'):''}</div>
 <input type="file" hidden id="backup" accept=".json" onchange="previewBackup(this.files[0]);this.value=''">`
}
function exportBackup(){
 if(busy)return alert('请等待资料导入完成')
 const data={version:1,...tables(),cards,study,learning,records:records.filter(r=>!r.score)}
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
 a.download=`面试导师-${Date.now()}.json`
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function validateBackup(data){
 const check=ok=>{if(!ok)throw Error('备份格式无效')}
 const text=x=>typeof x==='string'
 const {docs,parts,records:past}=data
 check(data.version===1&&[docs,parts,past].every(Array.isArray))
 const ids=new Set()
 const names={2:[],3:[],4:[]}
 const orgs=[...companies]
 for(const row of docs){
  check(Array.isArray(row)&&row.length===5)
  const [id,kind,company,label,digest]=row
  check(Number.isSafeInteger(id)&&!ids.has(id)&&[2,3,4].includes(kind)&&[company,label,digest].every(text))
  ids.add(id)
  names[kind].push(label)
  if(company&&!orgs.includes(company))orgs.push(company)
 }
 for(const row of parts)check(Array.isArray(row)&&row.length===4&&ids.has(row[0])&&Number.isSafeInteger(row[1])&&text(row[2])&&!/[<>&]/.test(row[2])&&text(row[3]))
 const history=past.map(r=>{
  if(r.defense){
   check(Object.hasOwn(defenses,r.defense)&&r.job===defenses[r.defense].name&&defenses[r.defense].levels.includes(r.level)&&text(r.subject)&&Array.isArray(r.plan)&&[...modes,'压力答辩'].includes(r.mode))
  }else check(jobs.includes(r.job)&&modes.includes(r.mode))
  check(Number.isInteger(r.who)&&people[r.who]&&text(r.company))
  check(text(r.time)&&/^\d+:\d+$/.test(r.time)&&text(r.date)&&!/[<>&]/.test(r.date))
  check(Array.isArray(r.qs)&&r.qs.every(q=>Number.isInteger(q)&&questions[q])&&Array.isArray(r.answers)&&r.answers.every(text))
  if(r.plan)check(Array.isArray(r.plan)&&r.plan.length===r.qs.length&&r.plan.every(q=>Array.isArray(q)&&text(q[0])&&text(q[1])&&(!q[2]||text(q[2]))))
  if(r.captions)check(Array.isArray(r.captions)&&r.captions.every(c=>text(c.text)))
  for(const list of [r.feedback,r.voiceFeedback])if(list)check(Array.isArray(list)&&list.every(f=>Number.isInteger(f.index)&&validMark(f.score)&&text(f.quote)&&text(f.advice)&&(!f.marks||(Array.isArray(f.marks)&&f.marks.length===6&&f.marks.every(n=>n===null||validMark(n))))))
  if(r.stages)check(Array.isArray(r.stages)&&r.stages.every(text)&&Array.isArray(r.elapsed)&&r.elapsed.every(Number.isFinite))
  if(!r.defense&&!orgs.includes(r.company))orgs.push(r.company)
  const {job,mode,who,company,date,time,qs,answers,plan,captions,feedback}=r
  if(r.difficulty)check(Array.isArray(r.difficulty)&&r.difficulty.every(x=>levels.includes(x)))
  if(r.voiceRuns)check(Array.isArray(r.voiceRuns)&&r.voiceRuns.every(x=>text(x.id)&&[x.active,x.paused].every(n=>Number.isFinite(n)&&n>=0)&&[x.normal,x.idle].every(n=>n===null||Number.isFinite(n)&&n>=0)))
  return {job,mode,who,company,date,time,qs,answers,plan,captions,feedback,defense:r.defense,level:r.level,subject:r.subject,voiceFeedback:r.voiceFeedback,stages:r.stages,elapsed:r.elapsed,difficulty:r.difficulty,voiceRuns:r.voiceRuns,studyKey:r.studyKey?field(r.studyKey,4096):undefined,reviewed:r.reviewed===true}
 })
 const catalog={}
 for(const kind of [2,3,4])catalog[kind]=files[kind].slice(0,templates[kind]).concat(names[kind])
 const state=JSON.stringify({cfg:{...cfg,resume:0,company:0,roleDocs:{},focus:null},companies:orgs,files:catalog,records:history,chosen:[],hashes:[],cards:checkCards(data.cards??[]),study:readStudy(data.study),learning:readLearning(data.learning)})
 return {state,docs,parts}
}
async function previewBackup(file){
 if(!native||!file||busy)return
 if(file.size>64*1024*1024)return alert('备份超过 64 MB')
 try{
  const data=JSON.parse(await file.text())
  const payload=validateBackup(data)
  show('确认恢复备份',`<p>将用 ${data.docs.length} 份资料、${data.records.length} 场练习替换本机资料和记录。当前内容会被覆盖，建议先导出。恢复后请重新选择简历与关联知识库。</p>`,'确认替换')
  modal.querySelector('footer button:last-child').onclick=async e=>{
   e.target.disabled=true
   storageError=true
   try{await persistNative(payload);location.reload()}
   catch{storageError=false;modal.close();alert('恢复失败，原数据已保留。')}
  }
 }catch{alert('无法读取备份，请选择本软件导出的 JSON 文件。')}
}
