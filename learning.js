let learning={goal:3,items:[]}
const intervals=[1,3,7,14,30]
function localDay(offset=0){
 const date=new Date()
 date.setDate(date.getDate()+offset)
 return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
}
function readLearning(data){
 if(!data)return {goal:3,items:[]}
 const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)
 if(![1,3,5,10].includes(data.goal)||!Array.isArray(data.items))throw Error('复习计划无效')
 const items=data.items.map(x=>{
  if(!jobs.includes(x.job)||typeof x.company!=='string'||!date(x.due)||!date(x.last)||
   !Number.isInteger(x.step)||!intervals[x.step]||!Number.isSafeInteger(x.count)||x.count<1)throw Error('复习记录无效')
  return {job:x.job,company:x.company,key:field(x.key,4096),last:x.last,due:x.due,step:x.step,count:x.count}
 })
 return {goal:data.goal,items}
}
function recall(key,job=jobs[cfg.job],company=companies[cfg.company]){
 return learning.items.find(x=>x.key===key&&x.job===job&&x.company===company)
}
function dueNow(x){
 const memory=recall(x.key)
 return !!memory&&memory.due<=localDay()
}
function dailyPlan(){
 const today=localDay()
 const low=new Set()
 for(const r of records.filter(r=>!r.score&&r.job===jobs[cfg.job]&&r.company===companies[cfg.company]).slice(0,10)){
  for(const a of assessment(r))if(a.score<75&&a.question)low.add(studyKey(a.question))
 }
 const available=bankEntries().filter(x=>x.origin!=='内置'||[0,1,2+cfg.job,5,6].some(i=>questions[i][0]===x.question))
 const entries=available.map(x=>{
  const m=recall(x.key)
  const priority=m&&m.due<=today?0:x.flag.wrong?1:low.has(studyKey(x.question))?2:x.flag.star?3:4
  return {x,m,priority}
 })
 const done=entries.filter(e=>e.m?.last===today).length
 const waiting=entries.filter(e=>e.m&&e.m.due>today).sort((a,b)=>a.m.due.localeCompare(b.m.due))
 const ready=entries.filter(e=>e.m?e.m.due<=today:!e.x.flag.known)
  .sort((a,b)=>a.priority-b.priority||(a.m?.due||'').localeCompare(b.m?.due||''))
 return {done,waiting,ready:ready.slice(0,Math.max(0,learning.goal-done))}
}
function dailyPanel(){
 const {done,ready,waiting}=dailyPlan()
 const reasons=['到期复习','错题巩固','历史低分','我的收藏','新题']
 return `<section class="panel stack daily"><div class="row between spread"><h2>今日训练</h2>
 <label class="row">每日目标<select aria-label="每日目标" onchange="learning.goal=+this.value;go(1)">${[1,3,5,10].map(n=>`<option value="${n}" ${learning.goal===n?'selected':''}>${n} 题</option>`).join('')}</select></label></div>
 <div class="row"><progress max="${learning.goal}" value="${done}"></progress><small>已复习 ${done} / ${learning.goal} 题</small></div>
 ${ready.map(({x,priority},i)=>`<div class="row spread"><span class="pill">${reasons[priority]}</span><b class="grow">${escapeText(x.question)}</b>${btn('练习',`practiceDaily(${i})`,'play','link')}</div>`).join('')||`<p>${done>=learning.goal?'今天的目标已完成。':'当前没有待复习的题目。'}</p>`}
 ${waiting.length?`<details><summary>后续复习 · ${waiting.length} 题</summary>${waiting.map(({x,m})=>`<p>${m.due} · 已练 ${m.count} 次 · ${escapeText(x.question)}</p>`).join('')}</details>`:''}</section>`
}
function practiceDaily(i){
 const item=dailyPlan().ready[i]
 if(item)practiceStudy(0,item.x)
 else go(1)
}
function reviewSchedule(r){
 if(!r.studyKey||!r.answers.some(Boolean))return ''
 const item=recall(r.studyKey,r.job,r.company)
 if(r.reviewed)return `<section class="panel">已记录本次复习${item?' · 下次复习 '+item.due:''}</section>`
 return `<section class="panel stack"><h3>这道题现在答起来怎么样？</h3><div class="row spread">
 ${['还需巩固','基本记住','轻松答出'].map((s,i)=>btn(s,`rateRecall(${i})`)).join('')}</div></section>`
}
function rateRecall(rating){
 const r=records[reportIndex]
 if(!r?.studyKey||r.reviewed||!r.answers.some(Boolean))return
 let item=recall(r.studyKey,r.job,r.company)
 if(!item){
  item={job:r.job,company:r.company,key:r.studyKey,step:-1,count:0}
  learning.items.push(item)
 }
 const today=localDay()
 if(rating===0)item.step=0
 else if(item.last!==today)item.step=Math.min(intervals.length-1,item.step+rating)
 if(item.last!==today)item.count++
 item.last=today
 item.due=localDay(intervals[item.step])
 r.reviewed=true
 go(9)
}
function reportOptions(){
 show('导出本场报告',`<div class="stack">
 <label class="field">文件格式<select id="reportType"><option value="html">网页报告 · HTML</option><option value="md">文本报告 · Markdown</option><option value="print">系统打印 / 另存为 PDF</option></select></label>
 <label class="check"><input type="checkbox" id="exportSpeech">附语音转写及语音点评</label>
 <label class="check"><input type="checkbox" id="exportSource">附资料出处和原文摘录</label>
 <small>报告包含题目、文字回答和已有点评，可能涉及个人经历。仅在本机生成。</small></div>`,'导出','exportReport()')
}
function reportBlocks(r,speech,source){
 const blocks=[['h1',r.defense?'答辩复盘':r.score?'面试复盘 · 示例':'面试复盘'],['p',`${r.date} · ${r.job} · ${r.company} · ${r.mode} · ${r.time}`]]
 if(r.defense)blocks.push(['p','评审重点：'+defenses[r.defense].rubric])
 const scores=verifiedReviews(r,false)
 const spoken=speech?verifiedReviews(r,true):[]
 const all=scores.concat(spoken)
 if(all.length){
  blocks.push(['h2','能力概览'])
  dimensions.forEach((d,i)=>{
   const v=mean(all.map(x=>x.marks?.[i]).filter(validMark))
   if(v!==null)blocks.push(['p',`${d}：${v} 分`])
  })
 }
 function advice(x){
  if(x)blocks.push(['p',`导师点评 · ${x.score} 分：${x.advice}`],['blockquote',`回答依据：${x.quote}`])
 }
 r.qs.forEach((_,i)=>{
  const [q,h,ref,,excerpt]=questionAt(r,i)
  blocks.push(['h2',`${i+1}. ${q}`],['p',`我的回答：${r.answers[i]===undefined?'未进行':r.answers[i]||'已跳过'}`],['p',`参考思路：${h}`])
  advice(scores.find(x=>x.index===i))
  if(source&&ref)blocks.push(['blockquote',`${ref}\n${excerpt||''}`])
 })
 if(speech&&r.captions?.length){
  blocks.push(['h2','语音转写 · 可能有误'])
  r.captions.forEach(c=>blocks.push(['p',`${c.mine?'我':people[r.who][0]}：${c.text}`]))
  spoken.forEach(x=>{blocks.push(['h3',`语音回答 ${x.index+1}`]);advice(x)})
 }
 return blocks
}
function exportReport(){
 const format=$('#reportType').value
 const blocks=reportBlocks(records[reportIndex],$('#exportSpeech').checked,$('#exportSource').checked)
 const html=blocks.map(([tag,s])=>`<${tag}>${escapeText(s)}</${tag}>`).join('\n')
 modal.close()
 if(format==='print'){
  const paper=document.createElement('article')
  paper.id='paper'
  paper.innerHTML=html
  document.body.appendChild(paper)
  try{window.print()}finally{paper.remove()}
  return
 }
 const md=format==='md'
 const text=md?blocks.map(([tag,s])=>{
  const prefix={h1:'# ',h2:'## ',h3:'### ',p:'',blockquote:'> '}[tag]
  return prefix+s.replace(/[\\`*_{}[\]()<>#+!|~>-]/g,'\\$&').replace(/\r?\n/g,'  \n')
 }).join('\n\n'):`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>面试复盘</title><style>body{max-width:780px;margin:3em auto;padding:0 5%;color:#392f30;font:16px/1.8 sans-serif;overflow-wrap:anywhere}h1,h2{color:#8b402e;break-after:avoid}p,blockquote{white-space:pre-wrap}blockquote{border-left:3px solid #c97c60;padding-left:1em;margin-left:0}</style><body>${html}</body></html>`
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff',text],{type:md?'text/markdown;charset=utf-8':'text/html;charset=utf-8'}))
 a.download=`${blocks[0][1]}-${localDay()}-${Date.now()}.${format}`
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
