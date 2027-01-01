// SQLite runs locally. IndexedDB stores one atomic snapshot for file:// and WebView.
let db,store,busy=false
const templates={2:2,3:3,4:2}
function snapshot(mode,bytes){
 if(native)return persistNative(bytes?tables():{state:'',docs:[],parts:[]})
 return new Promise((resolve,reject)=>{
  const tx=store.transaction('library',mode)
  const table=tx.objectStore('library')
  const req=mode==='readonly'?table.get('sqlite'):bytes?table.put(bytes,'sqlite'):table.clear()
  tx.oncomplete=()=>resolve(req.result)
  tx.onabort=()=>reject(tx.error)
 })
}
function rows(sql,args=[]){
 const stmt=db.prepare(sql)
 try{
  stmt.bind(args)
  const list=[]
  while(stmt.step())list.push(stmt.getAsObject())
  return list
 }finally{stmt.free()}
}
async function openLibrary(){
 const SQL=await initSqlJs()
 const disk=native?await native('load_workspace'):null
 restore(disk?.state)
 if(!native)store=await new Promise((resolve,reject)=>{
  const req=indexedDB.open('morning-library',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('library')
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
 db=new SQL.Database(native?undefined:await snapshot('readonly'))
 db.run('CREATE TABLE IF NOT EXISTS embeddings(space TEXT,body TEXT,vector TEXT,PRIMARY KEY(space,body))')
 db.run(`CREATE TABLE IF NOT EXISTS docs(id INTEGER PRIMARY KEY, kind INTEGER, company TEXT,
         label TEXT, digest TEXT UNIQUE, UNIQUE(kind,label));
         CREATE TABLE IF NOT EXISTS parts(doc INTEGER, pos INTEGER, loc TEXT, body TEXT,
         PRIMARY KEY(doc,pos));`)
 if(disk){
  for(const doc of disk.docs)db.run('INSERT INTO docs VALUES(?,?,?,?,?)',doc)
  const stmt=db.prepare('INSERT INTO parts VALUES(?,?,?,?)')
  try{for(const part of disk.parts)stmt.run(part)}finally{stmt.free()}
 }
 for(const d of rows('SELECT * FROM docs ORDER BY id')){
  if(!files[d.kind].includes(d.label))files[d.kind].push(d.label)
  if(d.company&&!companies.includes(d.company))companies.push(d.company)
 }
}
function decodeText(bytes){
 try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
 catch{return new TextDecoder('gb18030',{fatal:true}).decode(bytes)}
}
async function parseDocument(file,buffer){
 const ext=file.name.split('.').pop().toLowerCase()
 const chunks=[]
 let size=0
 function add(text,loc){
  text=text.trim().replace(/\s+/g,' ')
  if(!text)return
  size+=text.length
  if(size>500000||chunks.length>5000)throw Error('正文过长，请拆分文件')
  for(let i=0;i<text.length;i+=480)chunks.push([loc,text.slice(i,i+480)])
 }
 if(ext==='pdf'){
  if(!window.readPdf)await new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   script.src='tools/pdf-reader.js'
   script.onload=resolve
   script.onerror=()=>reject(Error('PDF 组件未就绪'))
   document.head.appendChild(script)
  })
  const task=readPdf({data:new Uint8Array(buffer),isEvalSupported:false,useWorkerFetch:false})
  try{
   const pdf=await task.promise
   if(pdf.numPages>300)throw Error('请拆分为 300 页以内')
   for(let i=1;i<=pdf.numPages;i++){
    const p=await pdf.getPage(i)
    const content=await p.getTextContent()
    const text=content.items.map(x=>x.str+(x.hasEOL?'\n':'')).join('')
    text.split('\n').forEach(s=>add(s,`第 ${i} 页`))
    p.cleanup()
   }
  }finally{await task.destroy()}
 }else if(ext==='docx'){
  const path='word/document.xml'
  const xml=fflate.unzipSync(new Uint8Array(buffer),{filter:f=>f.name===path&&f.originalSize<12000000})[path]
  if(!xml)throw Error('Word 正文过大或格式无效')
  const doc=new DOMParser().parseFromString(decodeText(xml),'application/xml')
  Array.from(doc.getElementsByTagNameNS('*','p')).forEach((p,i)=>{
   add(Array.from(p.getElementsByTagNameNS('*','t'),node=>node.textContent).join(''),`第 ${i+1} 段`)
  })
 }else if(['md','txt','csv','html','json','markdown'].includes(ext)){
  let text=decodeText(buffer)
  if(ext==='html'){
   const template=document.createElement('template')
   template.innerHTML=text
   template.content.querySelectorAll('script,style').forEach(el=>el.remove())
   text=template.content.textContent
  }
  text.split(/\r?\n/).forEach((s,i)=>add(s,`第 ${i+1} 行`))
 }else throw Error('不支持该格式')
 if(!chunks.length)throw Error('未找到文字，扫描件需先 OCR')
 return chunks
}
async function ingest(batch,replace=false){
 if(busy||!db)return
 busy=true
 const n=page,company=n===4?companies[cfg.company]:'',notice=$('#notice')
 const filesBefore=new Set(files[n])
 const before=db.export(),added=[],errors=[]
 let dup=0,index=0,updated=0
 try{
  for(const f of batch){
   notice.textContent=`本地解析 ${++index}/${batch.length} · ${f.name}`
   try{
    if(f.size>32*1024*1024)throw Error('超过 32 MB')
    const buffer=await f.arrayBuffer()
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))).join('.')
    const key=JSON.stringify([n,company,hash])
    const base=(company?company+' / ':'')+(f.webkitRelativePath||f.name)
    let label=base,k=1
    const prior=replace&&n===3?documentInfo(n,base):null
    const identical=rows('SELECT id FROM docs WHERE digest=?',[key])[0]
    if(identical&&prior&&identical.id!==prior.id)throw Error('与其他文件相同，未覆盖旧内容')
    if(identical){dup++;continue}
    const parts=await parseDocument(f,buffer)
    if(!prior)while(files[n].slice(0,templates[n]).includes(label)||documentInfo(n,label))label=base+' ('+ ++k+')'
    db.run('BEGIN')
    try{
     if(prior){
      db.run('DELETE FROM parts WHERE doc=?',[prior.id])
      db.run('UPDATE docs SET digest=? WHERE id=?',[key,prior.id])
     }else db.run('INSERT INTO docs(kind,company,label,digest) VALUES (?,?,?,?)',[n,company,label,key])
     const id=prior?prior.id:rows('SELECT last_insert_rowid() id')[0].id
     const stmt=db.prepare('INSERT INTO parts VALUES (?,?,?,?)')
     try{parts.forEach(([loc,text],i)=>stmt.run([id,i,loc,text]))}finally{stmt.free()}
     db.run('COMMIT')
    }catch(e){db.run('ROLLBACK');throw e}
    if(prior)updated++
    added.push(label)
   }catch(e){errors.push(`${f.name}：${e.message}`)}
  }
  if(added.length)await snapshot('readwrite',db.export())
  for(const label of added){
   if(!files[n].includes(label))files[n].push(label)
   if(n===2)cfg.resume=files[n].indexOf(label)
   if(n===3&&(!replace||!filesBefore.has(label)))chosen.add(label)
  }
  save()
 }catch(e){
  const SQL=await initSqlJs()
  db.close()
  db=new SQL.Database(before)
  added.length=0
  errors.push(`保存失败：${e.message}`)
 }finally{busy=false}
 const result=`本次导入 ${added.length} 项，其中更新 ${added.length?updated:0} 项，内容完全重复 ${dup} 项，失败 ${errors.length} 项。`
 if(page===n){
  go(n)
  $('#notice').textContent=result+' '+errors.slice(0,5).join('；')
 }else alert(result)
}
function documentInfo(kind,label){
 if(db)return rows('SELECT * FROM docs WHERE kind=? AND label=?',[kind,label])[0]
}
function sections(id){
 return rows('SELECT loc,body FROM parts WHERE doc=? ORDER BY pos',[id])
}
function libraryRow(n,f,i){
 const d=documentInfo(n,f)
 if(n===4&&i>=templates[n]&&(d?d.company!==companies[cfg.company]:!f.startsWith(companies[cfg.company]+' / ')))return ''
 const status=d?btn('查看正文',`viewDoc(${d.id})`,'book-open','link'):`<small>${i<templates[n]?'示例':'待重新导入'}</small>`
 const use=n===4?(d?'':btn('查看考点',`companyInfo(${i})`,'chevron-right','link')):btn(n===2?(cfg.resume===i?'已选简历':'选为简历'):(chosen.has(f)?'已关联':'关联'),`useFile(${i})`,'','link')
 return `<div class="entry item" data-doc="${d?.id||0}"><div class="tile">${icon(icons[n])}</div><b>${escapeText(f)}</b>${status}${use}</div>`
}
function searchLibrary(term){
 const q=term.trim().toLowerCase()
 let count=0
 document.querySelectorAll('.item').forEach(el=>{
  const match=!q||el.querySelector('b').textContent.toLowerCase().includes(q)||
   rows('SELECT 1 FROM parts WHERE doc=? AND instr(lower(body),?)>0 LIMIT 1',[+el.dataset.doc,q]).length
  el.hidden=!match
  if(match)count++
 })
 $('#notice').textContent=`找到 ${count} 份资料`
}
function viewDoc(id){
 const d=rows('SELECT label FROM docs WHERE id=?',[id])[0]
 const q=$('#query').value.toLowerCase()
 const parts=sections(id)
 const matches=parts.filter(x=>x.body.toLowerCase().includes(q))
 show(escapeText(d.label),`<div class="reader">${(matches.length?matches:parts).map(x=>`<small>${x.loc}</small><p>${escapeText(x.body)}</p>`).join('')}</div>`,'完成')
}
// Compare character bigram term-frequency vectors, not semantic embeddings.
function vector(text){
 const s=text.normalize('NFKC').toLowerCase().replace(/[\s，。！？、,.!?]/g,'')
 const v=new Map()
 for(let i=1;i<s.length;i++){
  const key=s.slice(i-1,i+1)
  v.set(key,(v.get(key)||0)+1)
 }
 const norm=Math.sqrt([...v.values()].reduce((sum,f)=>sum+f*f,0))
 for(const [k,f] of v)v.set(k,f/norm)
 return v
}
function nearby(v,index){
 const scores=new Map()
 for(const [term,weight] of v){
  for(const [item,w] of index.get(term)||[])scores.set(item,(scores.get(item)||0)+weight*w)
 }
 let best=null,score=0
 for(const [item,w] of scores)if(w>score){best=item;score=w}
 return {best,score}
}
function remember(index,v,item){
 for(const [term,w] of v){
  if(!index.has(term))index.set(term,[])
  index.get(term).push([item,w])
 }
}
function compareParts(){
 const index=new Map(),pairs=[]
 const parts=rows(`SELECT label,loc,body FROM parts JOIN docs ON docs.id=parts.doc
  WHERE kind=3 AND length(body)>=8 ORDER BY doc,pos LIMIT 1001`)
 for(const part of parts.slice(0,1000)){
  const v=vector(part.body)
  const {best,score}=nearby(v,index)
  if(score>=.8)pairs.push({part,best,score})
  else remember(index,v,part)
 }
 const quote=p=>`<small>${escapeText(p.label)} · ${p.loc}</small><p>${escapeText(p.body)}</p>`
 show('相似段落',`<div class="reader"><p>字词相似度 ≥ 80% · 仅对照，不删除原文。${parts.length>1000?'仅检查前 1000 段。':''}</p>
 ${pairs.length?pairs.map(({part,best,score})=>`<details><summary>${Math.round(score*100)}% · ${escapeText(part.body.slice(0,28))}</summary>${quote(best)}${quote(part)}</details>`).join(''):'未找到相似段落'}</div>`,'完成')
}
const cachedVectors=new Map()
let loadedSpace=''
function indexSpace(){
 return provider?.embed?JSON.stringify([cfg.redact===false?'v1':'masked-v1',provider.embedBase||provider.base,provider.embed]):''
}
async function cacheOperation(space,updates=[],clear=false){
 if(native)return native('vector_cache',{space,updates,clear})
 if(!clear&&!updates.length)return rows('SELECT body,vector FROM embeddings WHERE space=?',[space]).map(Object.values)
 const before=db.export()
 try{
  if(clear)db.run('DELETE FROM embeddings')
  for(const [text,json] of updates)db.run('INSERT OR REPLACE INTO embeddings VALUES(?,?,?)',[space,text,json])
  await snapshot('readwrite',db.export())
 }catch(e){
  const SQL=await initSqlJs()
  db.close()
  db=new SQL.Database(before)
  throw e
 }
}
async function loadIndex(){
 const space=indexSpace()
 cachedVectors.clear()
 loadedSpace=''
 if(!space)return
 const items=await cacheOperation(space)
 if(indexSpace()!==space)return
 for(const [body,json] of items)cachedVectors.set(body,native?{length:Number(json)}:JSON.parse(json))
 loadedSpace=space
}
function indexed(text){
 return loadedSpace&&loadedSpace===indexSpace()?cachedVectors.get(text):undefined
}
function knowledgeGroups(){
 const groups=new Map()
 const parts=rows(`SELECT label,loc,body FROM docs JOIN parts ON docs.id=parts.doc
  WHERE kind=3 ORDER BY doc DESC,pos`)
 for(const {label,loc,body} of parts){
  if(!chosen.has(label))continue
  if(!groups.has(body))groups.set(body,{body,sources:[]})
  groups.get(body).sources.push(`${label} · ${loc}`)
 }
 return [...groups.values()]
}
function similarity(a,b){
 if(!a||!b||a.length!==b.length)return 0
 let total=0
 for(let i=0;i<a.length;i++)total+=a[i]*b[i]
 return total
}
function rankKnowledge(term){
 const query=vector(term),embedding=indexed(term)
 const literal=term.toLowerCase()
 const matches=knowledgeGroups().map(part=>{
  const text=part.body.toLowerCase()
  const weighted=vector(text)
  let lex=0
  for(const [k,w] of query)lex+=w*(weighted.get(k)||0)
  if(literal&&text.includes(literal))lex=1
  const semantic=similarity(embedding,indexed(part.body))
  return {...part,lex,semantic,score:lex*.45+Math.max(0,semantic)*.55}
 })
 return matches.sort((a,b)=>b.score-a.score)
}
async function rankedParts(term){
 if(!native)return rankKnowledge(term)
 return native('ranked_parts',{space:indexSpace(),term,labels:[...chosen]})
}
async function embedMissing(input,compare=false){
 if(busy)throw Error('请等待当前任务结束')
 busy=true
 const owner=modal.sendOwner
 const space=indexSpace()
 try{
  if(!space)throw Error('请先配置向量模型')
  if(loadedSpace!==space)await loadIndex()
  const todo=[...new Set(input)].filter(t=>!indexed(t))
  let dim=cachedVectors.values().next().value?.length
  for(let offset=0;offset<todo.length;offset+=8){
   if(!modal.open||modal.sendOwner!==owner||space!==indexSpace())throw Error('索引已暂停')
   $('#sendState').textContent=`正在建立索引 · ${offset} / ${todo.length} 已保存`
   const batch=todo.slice(offset,offset+8)
   const vectors=await request(provider,true,batch)
   if(!modal.open||modal.sendOwner!==owner||space!==indexSpace())throw Error('索引已暂停')
   dim??=vectors[0].length
   if(dim!==vectors[0].length)throw Error('向量维度已改变，请清除旧索引再试')
   await cacheOperation(space,batch.map((text,i)=>[text,JSON.stringify(vectors[i])]))
   batch.forEach((text,i)=>cachedVectors.set(text,native?{length:dim}:vectors[i]))
  }
  if(compare)return native?await native('selected_vectors',{space,texts:input}):input.map(indexed)
 }finally{
  busy=false
  if(page===3)renderIndex()
 }
}
function renderIndex(){
 const parts=knowledgeGroups()
 const count=parts.filter(p=>indexed(p.body)).length
 const merged=parts.reduce((sum,p)=>sum+p.sources.length-1,0)
 $('#indexBar')?.remove()
 $('#notice').insertAdjacentHTML('beforebegin',`<div class="row spread" id="indexBar">
 <div class="grow"><b>已关联 ${parts.length} 个独立片段</b><br><small>合并重复出处 ${merged} 处 · ${provider?.embed?`已索引 ${count} / ${parts.length}`:'本地关键词模式'} · ${escapeText(jobs[cfg.job])}</small></div>
 ${btn('更新索引','buildIndex()','database')}${btn('检索预览','previewRanking()','search')}
 ${btn('清除索引','confirmClearIndex()','trash-2','link')}</div>`)
 refresh()
}
function buildIndex(){
 if(busy)return
 if(!provider?.embed)return needConfig()
 const parts=knowledgeGroups()
 if(!parts.length)return show('更新索引','请先导入并关联知识库文件。','知道了')
 const input=[...new Set([jobs[cfg.job],...parts.map(p=>p.body)])].filter(t=>!indexed(t))
 if(!input.length)return show('索引已是最新','当前岗位和所有关联片段已建立索引，无需调用模型。','完成')
 confirmSend('更新知识索引',`向 ${escapeText(provider.embed)} 发送以下 ${input.length} 项，分 ${Math.ceil(input.length/8)} 批。取消后保留已完成的批次。`,input,async()=>{
  await embedMissing(input)
  return ()=>{$('#notice').textContent=`已保存 ${input.length} 个新向量。`}
 })
}
function confirmClearIndex(){
 if(busy)return
 show('清除全部语义索引？','将删除所有模型的缓存向量，保留资料和面试记录。','确认清除')
 modal.querySelector('footer button:last-child').onclick=async()=>{
  if(busy)return
  busy=true
  try{
   await cacheOperation('',[],true)
   cachedVectors.clear()
   modal.close()
   renderIndex()
  }catch{alert('清除索引失败，请重试')}finally{busy=false}
 }
}
function previewRanking(){
 const term=$('#query').value.trim()||jobs[cfg.job]
 const display=async()=>{
  let result
  try{result=await rankedParts(term)}
  catch{return alert('检索失败，请检查资料库。')}
  if(page!==3||modal.open)return
  const list=result.slice(0,12).map(p=>`<details><summary>${escapeText(p.body.slice(0,46))}</summary>
   <small>字词 ${p.lex.toFixed(2)} · 语义 ${indexed(term)&&indexed(p.body)?p.semantic.toFixed(2):'未索引'}</small>
   <p>${escapeText(p.body)}</p><small>${escapeText(p.sources.join('；'))}</small></details>`).join('')
  show('检索预览',`<div class="reader"><p>${escapeText(term)} · ${indexed(term)?'混合排序':'字词排序'} · 前 12 条</p>${list||'暂无已关联资料'}</div>`,'完成')
 }
 if(!provider?.embed||indexed(term)||!knowledgeGroups().some(p=>indexed(p.body)))return display()
 confirmSend('向量检索','仅发送查询文本，使用本地已保存的资料向量排序。',[term],async()=>{
  await embedMissing([term])
  return display
 })
}
// Extract evidence locally. Absence of a keyword is not an assessment of ability.
const skillNames=['Python','C++','C#','Java','JavaScript','TypeScript','SQL','Go','Rust','React','Vue','Node.js','HTML','CSS','Linux','Git','Docker','Kubernetes','Redis','MySQL','PyTorch','TensorFlow','OpenCV','YOLO','CUDA','TensorRT','Transformer','RAG','LLM','A/B 测试','算法设计','深度学习','机器学习','计算机视觉','目标检测','图像分割','模型部署','模型量化','推理优化','大语言模型','向量检索','前端开发','性能优化','高并发','分布式','数据平台','数据分析','用户研究','需求分析','产品设计','原型设计','项目管理','跨部门协作']
const evidenceTypes=[
 ['教育背景',/大学|学院|博士|硕士|本科|学士|大专/],
 ['工作经历',/任职|就职|实习|工作经历|有限公司|工程师|产品经理/],
 ['项目职责',/项目|负责|主导|独立|开发|设计|搭建|实现|优化|交付|上线/],
 ['量化成果',/(?:提升|减少|降低|增长|缩短|提高|下降|加速|达到|节省).{0,30}\d|\d+(?:\.\d+)?\s*(?:%|％|毫秒|帧|倍|万|ms\b|fps\b|qps\b)/i]
]
function evidenceLines(doc){
 if(!doc)return []
 return sections(doc.id).filter(({body})=>!/@|1[3-9]\d{9}|电话|邮箱|住址|身份证|微信|联系方式/.test(body))
  .map(x=>({...x,source:`${doc.label} · ${x.loc}`}))
}
function skillsIn(lines){
 const found=new Map()
 for(const skill of skillNames){
  const term=skill.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(' ','\\s*')
  const re=new RegExp(`(?:^|[^a-z0-9])${term}(?![a-z0-9])`,'i')
  const match=lines.find(x=>re.test(x.body))
  if(match)found.set(skill,match)
 }
 return found
}
function profileData(){
 const resume=documentInfo(2,files[2][cfg.resume])
 const company=companies[cfg.company]
 const docs=company==='不限公司'?[]:rows('SELECT * FROM docs WHERE kind=4 AND company=? ORDER BY id DESC',[company])
 const relevant=docs.filter(d=>!cfg.roleDocs?.[d.id]||cfg.roleDocs[d.id]===jobs[cfg.job])
 const cv=evidenceLines(resume),jd=relevant.flatMap(evidenceLines)
 const skills=skillsIn(cv),requirements=skillsIn(jd)
 const matched=[...requirements.keys()].filter(k=>skills.has(k))
 const missing=[...requirements.keys()].filter(k=>!skills.has(k))
 const groups=evidenceTypes.map(([title,re])=>[title,cv.filter(x=>re.test(x.body))])
 const projects=cv.filter(x=>x.body.length>=8&&(evidenceTypes[2][1].test(x.body)||evidenceTypes[3][1].test(x.body)))
 const focus=projects.find(x=>x.source===cfg.focus?.source&&x.body===cfg.focus?.body)
 const score=x=>Number(evidenceTypes[3][1].test(x.body))*3+Number(/主导|负责|独立/.test(x.body))*2+
  matched.filter(k=>x.body.toLowerCase().includes(k.toLowerCase())).length*4
 projects.sort((a,b)=>score(b)-score(a))
 return {resume,docs,relevant,cv,jd,groups,skills,requirements,matched,missing,projects,project:focus||projects[0]}
}
function quoteEvidence(x){
 return `<blockquote>${escapeText(x.body)}<br><small>${escapeText(x.source)}</small></blockquote>`
}
function setProject(i){
 const item=profileData().projects[i]
 cfg.focus=item?{source:item.source,body:item.body}:null
 go(2)
}
function assignRole(id,value){
 cfg.roleDocs??={}
 if(value)cfg.roleDocs[id]=value
 else delete cfg.roleDocs[id]
 go(4)
}
function renderAnalysis(n){
 const p=profileData()
 const tags=(list,cls='')=>list.map(item=>`<span class="pill ${cls}">${escapeText(item)}</span>`).join(' ')
 const role=select('目标岗位','job',jobs,'briefcase')
 let body=''
 if(n===2){
  if(!p.resume)return
  const options=p.projects.map((x,i)=>`<option value="${i}" ${cfg.focus?.source===x.source&&cfg.focus?.body===x.body?'selected':''}>${escapeText(x.body.slice(0,58))}</option>`).join('')
  body=`<h2>简历画像</h2><small>${escapeText(p.resume.label)} · 本地规则提取</small>
   <div class="row spread">${tags([...p.skills.keys()])||'尚未识别到技能关键词'}</div>
   ${options?`<label class="field">重点追问的项目或成果<select onchange="setProject(+this.value)"><option value="-1">自动选择 · 优先匹配岗位与量化成果</option>${options}</select></label>
   ${quoteEvidence(p.project)}<b>预计追问</b><p>${projectProbe(p.project.body,'')[0]}</p>`:'<p>未找到项目描述，可在简历中补充个人职责和成果。</p>'}
   <div>${p.groups.map(([title,items])=>`<details><summary>${title} · ${items.length}</summary>${items.map(quoteEvidence).join('')||'<small>未识别到相关原文</small>'}</details>`).join('')}</div>`
 }else{
  if(!p.docs.length)return
  const scope=p.docs.map(d=>`<label class="row between spread"><span class="grow">${escapeText(d.label)}</span><select class="roleScope" onchange="assignRole(${d.id},this.value)"><option value="">公司通用</option>${jobs.map(j=>`<option ${cfg.roleDocs?.[d.id]===j?'selected':''}>${escapeText(j)}</option>`).join('')}</select></label>`).join('')
  body=`<h2>岗位匹配</h2>${role}
   <details><summary>资料适用岗位 · ${p.relevant.length} / ${p.docs.length}</summary><div class="stack">${scope}</div></details>
   <small>${escapeText(p.resume?.label||'未选择已解析简历')} · 按当前岗位资料中的技能关键词比对</small>`
  if(!p.requirements.size)body+='<p>没有识别到明确的岗位技能关键词，请检查岗位资料及适用范围。</p>'
  else{
   if(p.resume)body+=`<b>简历提及 ${p.matched.length} / ${p.requirements.size} 项</b>
    <div class="row spread">${tags(p.matched)}</div><b>待补充证据</b><div class="row spread">${tags(p.missing,'gapTag')||'已覆盖识别到的关键词'}</div>`
   body+=`<div>${[...p.requirements].map(([skill,line])=>`<details><summary>${escapeText(skill)} · ${p.skills.has(skill)?'已提及':'岗位要求'}</summary>
    ${quoteEvidence(line)}${p.skills.has(skill)?quoteEvidence(p.skills.get(skill)):''}<b>预测问题</b><p>${escapeText(roleQuestion(skill,p.skills.has(skill)))}</p></details>`).join('')}</div>`
  }
 }
 $('#notice').insertAdjacentHTML('afterend',`<section class="panel stack analysis">${body}</section>`)
 refresh()
}
function roleQuestion(skill,matched){
 return matched?`请结合你使用 ${skill} 的经历，说明一个技术或业务取舍。`:`如果岗位需要 ${skill}，你会如何迁移已有经验，并验证方案可行？`
}
function projectProbe(body,answer){
 if(evidenceTypes[3][1].test(body)&&!(/基线|对照|测试集|样本量|统计口径/.test(answer)))return ['这项成果的对照基线是什么？你如何保证前后测量条件一致？','交代基线、样本、测量条件和误差范围。']
 if(!/我负责|我主导|我独立|我的职责/.test(answer))return ['这部分工作中，哪项决策由你本人做出？团队其他成员负责什么？','说明职责边界，举出你实际参与的一项决策。']
 return ['当时比较过哪些替代方案？哪个约束对最终选择影响最大？','比较至少两个方案的成本、收益和风险。']
}
function practicePlan(qs,ranked){
 const plan=qs.map(id=>questions[id])
 if(!db)return plan
 const company=companies[cfg.company],profile=profileData()
 const docs=[profile.resume,...profile.relevant].filter(Boolean)
 const seen=new Map()
 for(const kind of [2,4,3]){
  if(kind===3){
   const active=cards.length?knowledgeGroups():[]
   const blocked=new Set(cards.filter(c=>c.kind==='冲突'&&isCurrent(c,active)).flatMap(c=>c.refs.map(x=>x.body)))
   const best=(ranked??rankKnowledge(jobs[cfg.job])).find(x=>!blocked.has(x.body)&&x.body.length>=8&&!/@|1[3-9]\d{9}|电话|邮箱|住址/.test(x.body)&&nearby(vector(x.body),seen).score<.8)
   if(best){
    const card=cards.find(c=>c.approved&&c.kind!=='冲突'&&!c.refs.some(x=>blocked.has(x.body))&&c.refs.some(x=>x.body===best.body)&&isCurrent(c,active))
    if(card){
     plan[2]=[card.question,card.summary,card.refs.map(x=>x.source).join('；'),null,card.refs.map(x=>x.quote).join('\n')]
     continue
    }
    const topic=best.body.slice(0,100)+(best.body.length>100?'…':'')
    plan[2]=[`请用一个具体案例解释「${topic}」，并说明它的适用边界。`,'先解释原理，再给出实践例子和一个不适用的场景。',best.sources.join('；'),null,best.body]
   }
   continue
  }
  for(const doc of docs.filter(d=>d.kind===kind)){
   const skill=profile.missing[0]||profile.matched[0]
   const requirement=profile.requirements.get(skill)
   if(kind===4&&requirement&&!requirement.source.startsWith(doc.label+' · '))continue
   const candidate=(kind===2?profile.project:requirement)||evidenceLines(doc).filter(x=>x.body.length>=8)
    .sort((a,b)=>Number(/项目|负责|优化|经验|实现|设计/.test(b.body))-Number(/项目|负责|优化|经验|实现|设计/.test(a.body)))
    .find(x=>nearby(vector(x.body),seen).score<.8)
   if(!candidate)continue
   remember(seen,vector(candidate.body),candidate)
   const topic=candidate.body.slice(0,72)+(candidate.body.length>72?'…':'')
   const [slot,prompt,hint]={
    2:[1,`简历提到「${topic}」。你个人负责了哪部分？如何验证结果？`,'区分团队目标、个人决策与可验证的结果。'],
    4:[3,`${company} 的资料提到「${topic}」。你有哪些相关经验？`,'结合岗位要求，说明实际任务、你的行动和结果。']
   }[kind]
   const specific=kind===4&&skill?`${company} · ${topic}。${roleQuestion(skill,profile.skills.has(skill))}`:prompt
   plan[slot]=[specific,hint,`${doc.label} · ${candidate.loc}`,kind===2?'project':'role',candidate.body]
   break
  }
 }
 return plan
}
