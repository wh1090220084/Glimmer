const fs = require('node:fs')
const path = require('node:path')
const {chromium} = require('playwright-core')
process.chdir(path.resolve(__dirname, '..'))
const version=require('../src-tauri/tauri.conf.json').version
const cargoVersion=fs.readFileSync('src-tauri/Cargo.toml','utf8').match(/^version\s*=\s*"([^"]+)"/m)?.[1]
if(cargoVersion!==version||!fs.readFileSync('index.html','utf8').includes(`name="app-version" content="${version}"`))throw Error('Version mismatch')
if(process.env.GITHUB_REF_TYPE==='tag'&&process.env.GITHUB_REF_NAME!==`v${version}`)throw Error('Release tag does not match application version')
const lib = 'tools/node_modules/lucide/dist/umd/lucide.min.js'
require('esbuild').buildSync({
 stdin:{resolveDir:__dirname,contents:`
  import init,{InoxModel} from './node_modules/inochi-avatar/dist/inochi_fox_demo.js'
  import bytes from 'inochi-avatar/wasm'
  window.mentorEngine=init({module_or_path:bytes}).then(()=>InoxModel)
 `},loader:{'.wasm':'binary'},bundle:true,minify:true,format:'iife',outfile:'tools/puppet.js'
})
require('esbuild').buildSync({
  stdin:{contents:`import {getDocument} from "pdfjs-dist/build/pdf.mjs";
  import {WorkerMessageHandler} from "pdfjs-dist/build/pdf.worker.mjs";
  window.pdfjsWorker={WorkerMessageHandler}; window.readPdf=getDocument;`,resolveDir:__dirname},
  bundle:true,minify:true,format:'iife',outfile:'tools/pdf-reader.js'
})
require('esbuild').buildSync({entryPoints:['tools/bridge.cjs'],bundle:true,platform:'node',outfile:'dist/tools/bridge.cjs'})
for (const file of ['index.html','defense.js','learning.js','rig.js','tools/puppet.js','cards.js','backup.js','Start.cmd','app.js','portrait.js','knowledge.js','models.js','voice.js','voice-config.js','qwen.js','style.css',lib,'tools/pdf-reader.js',
 'tools/node_modules/sql.js/dist/sql-asm.js','tools/node_modules/fflate/umd/index.js']) {
  const target = path.join('dist', file)
  fs.mkdirSync(path.dirname(target), {recursive:true})
  fs.copyFileSync(file,target)
}
async function generateIcons(){
  const browser=await chromium.launch({channel:'msedge'}).catch(()=>chromium.launch({channel:'chrome'}))
  try {
    const page=await browser.newPage({viewport:{width:256,height:256}})
    await page.setContent('<body style="margin:0"><div style="display:grid;place-items:center;width:256px;height:256px;background:#fbe6ca;border-radius:54px;color:#a14f29"><i data-lucide="sunrise" width="176" height="176"></i></div>')
    await page.addScriptTag({path:lib})
    await page.evaluate(()=>lucide.createIcons())
    fs.mkdirSync('src-tauri/icons',{recursive:true})
    const png=await page.screenshot({path:'src-tauri/icons/icon.png',omitBackground:true})
    const header=Buffer.from([0,0,1,0,1,0,0,0,0,0,1,0,32,0,0,0,0,0,22,0,0,0])
    header.writeUInt32LE(png.length,14)
    fs.writeFileSync('src-tauri/icons/icon.ico',Buffer.concat([header,png]))
  } finally {await browser.close()}
}
if(!fs.existsSync('src-tauri/icons/icon.ico')||!fs.existsSync('src-tauri/icons/icon.png'))generateIcons()
