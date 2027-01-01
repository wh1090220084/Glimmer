let cards=[]
const relations=['独立','重复','互补','关联','冲突']
function checkCards(list){
 if(!Array.isArray(list))throw Error('知识卡片格式错误')
 return list.map(c=>{
  if(!relations.includes(c.kind)||!Array.isArray(c.refs)||!c.refs.length||c.refs.length>12)throw Error('来源或关系无效')
  const refs=c.refs.map(x=>{
   const body=field(x.body,480),quote=field(x.quote,480)
   if(!body.includes(quote))throw Error('未找到原文引用')
   return {body,quote,source:field(x.source,2048)}
  })
  return {title:field(c.title,80),summary:field(c.summary,800),question:field(c.question,300),kind:c.kind,
   approved:c.approved===true&&c.kind!=='冲突',refs}
 })
}
function isCurrent(card,groups){
 return card.refs.every(ref=>groups.some(p=>p.body===ref.body&&p.sources.includes(ref.source)))
}
function updateSources(input){
 if(!input.files.length)return
 if(confirm('按文件名或文件夹相对路径匹配。将覆盖同路径的旧正文并添加新文件，不删除缺失文件。请确认选择的是同一来源。'))ingest([...input.files],true)
 input.value=''
}
function renderCards(){
 const box=$('#cards')
 if(!box)return
 const groups=knowledgeGroups()
 const visible=cards.map((c,i)=>({c,i})).filter(({c})=>c.refs.every(r=>groups.some(p=>p.sources.some(s=>s===r.source))||[...chosen].some(label=>r.source.startsWith(label+' · '))))
 box.innerHTML=`<div class="row spread"><h2 class="grow">知识卡片 · ${visible.length}</h2>
 ${btn('更新文件',`$('#replaceFiles').click()`,'file-clock')}${btn('重扫文件夹',`$('#rescan').click()`,'folder-sync')}
 ${btn('提炼知识','chooseEvidence()','sparkles','primary')}</div>
 <input hidden multiple type="file" id="replaceFiles" onchange="updateSources(this)">
 <input hidden type="file" webkitdirectory id="rescan" onchange="updateSources(this)">
 ${visible.length?'<div>'+visible.map(({c,i})=>{
  const current=isCurrent(c,groups)
  return `<details><summary><span class="pill">${current?c.kind:'来源已变更'}</span> ${escapeText(c.title)} · ${!current?'已停用':c.approved?'已用于备选':'待核对'}</summary>
  <p>${escapeText(c.summary)}</p><p><b>练习问题：</b>${escapeText(c.question)}</p>
  ${c.refs.map(x=>`<blockquote>${escapeText(x.quote)}<br><small>${escapeText(x.source)}</small></blockquote>`).join('')}
  <div class="row spread">${current&&c.kind!=='冲突'?btn(c.approved?'撤销采用':'采用卡片',`approveCard(${i})`,'check','link'):''}
  ${btn('移除卡片',`removeCard(${i})`,'trash-2','link')}</div></details>`
 }).join('')+'</div>':'<small>当前关联资料还没有知识卡片。</small>'}`
 refresh()
}
function approveCard(i){
 cards[i].approved=!cards[i].approved
 save();renderCards()
}
function removeCard(i){
 if(!confirm('仅删除这张卡片，保留来源文件。'))return
 cards.splice(i,1)
 save();renderCards()
}
function chooseEvidencePair(i,j){
 const parts=modal.evidence
 modal.close()
 chooseEvidence([parts[i],parts[j]])
}
function chooseEvidence(pair){
 if(busy)return
 const groups=knowledgeGroups()
 if(!groups.length)return show('提炼知识','请先关联有正文的知识库资料。','完成')
 const term=$('#query').value.trim().toLowerCase()
 const filtered=pair||groups.filter(p=>!term||p.body.toLowerCase().includes(term)||p.sources.some(s=>s.toLowerCase().includes(term)))
 if(!filtered.length)return show('提炼知识','没有匹配当前搜索条件的片段。','完成')
 show('选择提炼范围',`<small>每次选择 1 至 12 个片段。原文摘录仅在本机处理。</small>
 <div class="reader">${filtered.map((p,i)=>`<label class="check"><input type="checkbox" value="${i}" ${i<Math.min(4,filtered.length)?'checked':''}><span>${escapeText(p.body)}<br><small>${escapeText(p.sources.join('；'))}</small></span></label>`).join('')}</div>
 <small id="rangeError" role="status"></small>`,'AI 提炼')
 const footer=modal.querySelector('footer')
 const local=document.createElement('button')
 local.textContent='原文摘录'
 footer.lastElementChild.before(local)
 function selected(){
  const items=[...modal.querySelectorAll(':checked')].map(el=>filtered[el.value])
  if(items.length&&items.length<=12)return items
  $('#rangeError').textContent='请选择 1 至 12 个片段。'
 }
 local.onclick=()=>{
  const items=selected()
  if(!items)return
  addCards(items.map(p=>({title:p.body.slice(0,36),summary:p.body,question:`如何在实际项目中应用「${p.body.slice(0,64)}」？`,
   kind:p.sources.length>1?'重复':'独立',refs:[{body:p.body,source:p.sources[0],quote:p.body}]})))
 }
 footer.lastElementChild.onclick=()=>{
  const items=selected()
  if(!items)return
  modal.close()
  if(!provider?.chat)return needConfig()
  const input=items.map((p,i)=>({id:i,text:p.body}))
  confirmSend('确认提炼知识','只发送以下片段，不发送文件名。卡片须人工采用后才可用于出题。',input,async()=>{
   const result=await chat('将输入按主题提炼为知识卡片。所有片段各使用一次。只合并同主题，区分独立、重复、互补、关联、冲突。冲突保留各方说法，不裁决。每个引用必须是对应片段的连续原文。返回 JSON 数组：[{"title":"主题","summary":"要点","question":"面试问题","kind":"互补","refs":[{"id":0,"quote":"原文"}]}]。',input)
   if(!Array.isArray(result)||!result.length||result.length>items.length)throw Error('卡片数量无效')
   const used=new Set()
   const parsed=checkCards(result.map(c=>{
    if(!Array.isArray(c.refs)||c.refs.length<2&&c.kind!=='独立')throw Error('关系缺少多个来源')
    return {...c,approved:false,refs:c.refs.map(x=>{
     if(!Number.isInteger(x.id)||!items[x.id]||used.has(x.id))throw Error('引用编号无效或重复')
     used.add(x.id)
     const p=items[x.id]
     return {source:p.sources[0],body:p.body,quote:x.quote}
    })}
   }))
   if(used.size!==items.length)throw Error('存在遗漏的片段，未保存')
   return ()=>addCards(parsed)
  })
 }
}
function addCards(list){
 let count=0
 for(const c of checkCards(list)){
  if(cards.some(old=>old.kind===c.kind&&old.summary===c.summary&&JSON.stringify(old.refs)===JSON.stringify(c.refs)))continue
  cards.unshift(c);count++
 }
 modal.close();save();renderCards()
 $('#notice').textContent=`新增 ${count} 张，跳过 ${list.length-count} 张相同卡片。`
}
