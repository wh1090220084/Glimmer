const defenses={
 thesis:{name:'学位论文答辩',role:'答辩委员',levels:['学士','硕士','博士'],label:'论文题目',rubric:'问题价值、研究设计、原创贡献、证据与局限',
  rounds:[
   ['论文陈述','请概述研究问题、方法、主要结论和你的贡献。','从研究缺口出发，用一句话说明结论与意义。'],
   ['研究方法','为什么采用这一研究设计？和最接近的替代方法相比有何取舍？','明确研究对象、样本选择、控制变量和替代方法。','方法|设计|样本|模型|实验'],
   ['证据检验','哪些证据最能支撑你的核心结论？还存在什么替代解释？','区分观察与推断，说明数据来源、对照和误差。','结果|结论|数据|显著|对照'],
   ['原创贡献','与已有研究相比，哪一点是你的独立贡献？','举出可复查的差异，区分本人和合作者的贡献。','贡献|创新|提出|改进'],
   ['文献对照','哪一项已有研究与你的结论最不一致？','对照前提、方法和解释，不编造引文。','文献|相关研究'],
   ['可复现性','他人复现时最容易遗漏什么条件？','交代材料、处理步骤、参数和检验方式。','复现|参数'],
   ['有效性','如果换一个样本群体，结论还能成立吗？','说明适用范围与外推限制。','样本|群体'],
   ['局限与展望','最重要的研究局限是什么？下一步如何验证？','承认边界，提出一项可检验的后续研究。']
  ]},
 title:{name:'职称答辩',role:'职称评审专家',levels:['初级','中级','副高级','正高级'],label:'申报专业与职称',rubric:'履职能力、个人贡献、业绩证据、行业价值与传承',
  rounds:[
   ['履职陈述','请概括任现职期间的主要职责和代表性业绩。','说明任职阶段、责任范围和一项有证据的成效。'],
   ['代表成果','在代表成果中，你亲自解决了哪个关键难题？','区分主持、参与和团队成果，说明可核查的个人工作。','主持|参与|负责|成果'],
   ['专业判断','遇到专业意见分歧时，你依据什么作出决定？','说明规范、方案比较、风险和决策过程。','难题|技术|标准|方案'],
   ['业绩核验','你如何核实成果产生的实际效益？','交代统计口径、对照周期和证明材料。','效益|降低|增长|提升|节约'],
   ['推广应用','这项经验在其他单位推广时需要哪些条件？','说明已有应用和仍待验证的部分。','推广|应用'],
   ['人才培养','你怎样帮助团队成员独立处理复杂问题？','举出指导过程和可以观察的成长。','培养|指导'],
   ['职业责任','进度与质量发生冲突时如何处理？','说明底线、升级流程及事后复核。','安全|质量'],
   ['发展规划','申报这一职称后，你准备承担哪些新的专业责任？','结合现有不足，说明近期计划及衡量标准。']
  ]},
 project:{name:'项目答辩',role:'项目评审专家',levels:['立项','中期','结题验收'],label:'项目名称',rubric:'目标可行性、技术路线、投入产出、风险与验收',
  rounds:[
   ['项目陈述','请说明项目解决的问题、目标用户和交付范围。','说明需求来源及可量化目标。'],
   ['技术路线','为什么选择当前方案，备选路线有什么优劣？','给出约束、对照基准和选型依据。','技术|架构|方案|路线'],
   ['里程碑','你如何判断关键里程碑是否达成？','给出节点、责任人和可检验交付物。','节点|计划|完成|里程碑'],
   ['验收依据','验收指标如何定义？哪些数据能证明达标？','明确测量条件、阈值与验收责任。','指标|验收|测试|达标'],
   ['预算','若经费减少两成，你会怎样调整范围？','说明必要成本和优先保留的能力。','经费|预算'],
   ['风险','最大的外部依赖失效时有什么预案？','说明触发条件和替代路径。','风险|依赖'],
   ['持续运营','交付后如何保障维护和持续使用？','说明交接、监测及持续投入。','维护|运营'],
   ['总结','请总结尚未解决的风险和下一步行动。','明确剩余问题、责任人和完成期限。']
  ]}
}
let defenseType='thesis'
function practiceContext(r){
 return r.defense?{答辩类型:r.job,层级:r.level,主题:r.subject,评审重点:defenses[r.defense].rubric}:{岗位:r.job,公司:r.company}
}
const defenseDrafts=new Map()
function defenseDraft(){
 if(!defenseDrafts.has(defenseType))defenseDrafts.set(defenseType,{subject:'',level:0,mode:0,duration:1,lines:[]})
 return defenseDrafts.get(defenseType)
}
function defensePage(){
 const spec=defenses[defenseType],d=defenseDraft()
 const choices=(title,key,list)=>`<div class="field">${title}<div class="segments">${list.map((label,i)=>btn(label,`defenseDraft().${key}=${i};go(10)`,'',i===d[key]?'on':'')).join('')}</div></div>`
 return title('模拟答辩',btn('设备检测','devices()','headphones'))+
 `<div class="segments defenseTypes">${Object.entries(defenses).map(([id,s])=>btn(s.name,`defenseType='${id}';go(10)`,'',id===defenseType?'on':'')).join('')}</div>
 <div class="layout">${stage()}<section class="panel setup">
 ${choices('答辩层级或阶段','level',spec.levels)}
 <label class="field">${spec.label}<input id="subject" maxlength="120" placeholder="留空可进行通用练习" value="${escapeText(d.subject)}" oninput="defenseDraft().subject=this.value"></label>
 <div class="field">答辩材料<div class="row spread">${btn('导入材料',`$('#material').click()`,'file-up')}${d.lines.length?btn(`核对片段 · ${d.lines.filter(x=>x.use).length}`,`selectMaterial()`,'list-checks','link')+btn('清空','defenseDraft().lines=[];go(10)','trash-2','link'):''}</div>
 <input type="file" hidden id="material" multiple accept=".pdf,.docx,.txt,.md,.markdown,.csv" onchange="readMaterials(this.files)"><small id="materialState" role="status">${escapeText(d.note||'文本型 PDF、DOCX、TXT、Markdown、CSV')}</small></div>
 <small>评审重点：${spec.rubric}</small>
 ${choices('练习模式','mode',['正式模拟','导师陪练','压力答辩'])}
 ${choices('答辩时长','duration',times.map(x=>x+' 分钟'))}
 ${btn('开始模拟答辩','beginDefense()','play','primary start')}</section></div>`
}
async function readMaterials(files){
 const d=defenseDraft(),type=defenseType
 if(d.reading)return
 d.reading=true
 const problems=[]
 try{
  for(const f of [...files]){
   try{
    if(f.size>32*1024*1024)throw Error('超过 32 MB')
    const parts=await parseDocument(f,await f.arrayBuffer())
    const known=new Set(d.lines.map(x=>x.body))
    for(const [loc,body] of parts){
     if(body.length<4||known.has(body)||/@|1[3-9]\d{9}|身份证|手机号|微信号/.test(body))continue
     known.add(body)
     d.lines.push({source:`${f.name} · ${loc}`,body,use:true})
    }
   }catch(e){problems.push(`${f.name}：${e.message}`)}
  }
  d.note=`已提取 ${d.lines.length} 段。${problems.join('；')}`
 }finally{
  d.reading=false
  if(page===10&&type===defenseType)go(10)
 }
}
function selectMaterial(){
 const d=defenseDraft()
 show('选择答辩材料',`<label class="check"><input type="checkbox" ${d.lines.every(x=>x.use)?'checked':''} onchange="modal.querySelectorAll('.materialItem').forEach(x=>x.checked=this.checked)">全选</label><div class="reader">${d.lines.map(x=>`<label class="check"><input type="checkbox" class="materialItem" ${x.use?'checked':''}><span>${escapeText(x.body)}<br><small>${escapeText(x.source)}</small></span></label>`).join('')}</div>`,'应用')
 modal.querySelector('footer button:last-child').onclick=()=>{
  modal.querySelectorAll('.materialItem').forEach((el,i)=>d.lines[i].use=el.checked)
  go(10)
 }
}
function beginDefense(){
 const spec=defenses[defenseType],d=defenseDraft()
 if(d.reading||busy)return alert('请等待材料解析完成。')
 const level=spec.levels[d.level],subject=d.subject.trim()||spec.name
 const rounds=[...spec.rounds.slice(0,4+d.duration),spec.rounds.at(-1)]
 const pool=d.lines.filter(x=>x.use)
 const plan=rounds.map(([stage,q,h,pattern],i)=>{
  if(!i)return [`${level} · ${subject}。${q}`,h]
  if(!pattern)return [q,h]
  const index=pool.findIndex(x=>new RegExp(pattern).test(x.body))
  const line=pool.splice(index<0?0:index,1)[0]
  return line?[`材料中提到「${line.body.slice(0,90)}」。${q}`,h,line.source,'defense',line.body]:[q,h]
 })
 const limit=times[d.duration]*60
 const draft={defense:defenseType,subject,level,job:spec.name,company:`${level} · ${subject}`,who:cfg.who,mode:d.mode===2?'压力答辩':modes[d.mode],limit,
  qs:rounds.map(()=>0),plan,stages:rounds.map(x=>x[0]),budget:rounds.map(()=>Math.floor(limit/rounds.length)),elapsed:[],
  difficulty:rounds.map(()=>['进阶','基础','挑战'][d.mode]),answers:[],date:new Date().toLocaleDateString('zh-CN')}
 if(provider?.chat)return previewInterview(draft)
 begin(draft)
}
function repeatDefense(r,turn,spoken){
 defenseType=r.defense
 cfg.who=r.who
 if(turn===undefined){
  const d=defenseDraft()
  d.subject=r.subject
  d.level=defenses[defenseType].levels.indexOf(r.level)
  d.duration=Math.max(0,times.indexOf(r.limit/60))
  d.mode=r.mode==='压力答辩'?2:Math.max(0,modes.indexOf(r.mode))
  d.lines=[]
  for(const x of r.plan)if(x[4]&&x[3]==='defense')d.lines.push({source:x[2],body:x[4],use:true})
  d.note=`从历史记录恢复 ${d.lines.length} 个出题片段`
  return go(10)
 }
 const item=assessment(r).find(x=>x.index===turn&&x.spoken===spoken)
 if(!item?.question)return
 begin({defense:r.defense,level:r.level,subject:r.subject,job:r.job,company:r.company,who:r.who,mode:modes[1],limit:900,plan:[[item.question,item.advice]],qs:[0],stages:['答辩复练'],elapsed:[],budget:[900],answers:[],date:new Date().toLocaleDateString('zh-CN')})
}
