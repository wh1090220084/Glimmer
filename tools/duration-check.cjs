const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright-core')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'}).catch(()=>chromium.launch({channel:'chrome'}))
 try{
  const p=await browser.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL('dist/index.html').href)
  await p.waitForSelector('.start')
  const result=await p.evaluate(async()=>{
   cfg.duration=3
   await start()
   const wall=session.start
   let tick=clockAnchor.at
   const now=Date.now
   const perf=performance.now.bind(performance)
   performance.now=()=>tick
   let last=3600
   for(let step=1;step<=14400;step++){
    tick+=250
    Date.now=()=>wall+step*250-(step>=7200?600000:0)
    const left=remaining()
    if(left>last||left!==3600-Math.floor(step/4))throw Error('Clock drift at '+step)
    last=left
   }
   Date.now=now
   performance.now=perf
   return last
  })
  assert.equal(result,0)
  await p.waitForSelector('h1:text("面试复盘")')
  assert.equal(await p.evaluate(()=>records[0].time),'60:00')
  await p.reload()
  await p.waitForSelector('.start')
  assert.equal(await p.evaluate(()=>records.filter(r=>!r.score).length),1)
  assert.deepEqual(errors,[])
  console.log('Simulated 60 min, 14400 ticks, 10 min clock rollback, single report passed')
 }finally{await browser.close()}
})()
