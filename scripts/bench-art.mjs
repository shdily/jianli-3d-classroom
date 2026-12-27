// Render cover images and inspect every camera directly from scene code.
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {experiments} from './workshops.mjs'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const ids=process.argv.slice(2).filter(x=>!x.startsWith('-'))
const full=process.argv.includes('--all-views')
const chosen=experiments.filter(x=>!ids.length||ids.includes(x.id))
if(!chosen.length)throw Error('没有可渲染的实验')
for(const dir of ['art','.cache/views'])fs.mkdirSync(dir,{recursive:true})
const code=await build({
 stdin:{contents:`
  import {BenchView} from './src/bench-view.js'
  import {defaults} from './src/experiment-data.js'
  import {experimentPacks} from './src/experiment-packs.js'
  const all=Promise.all(Object.values(experimentPacks).map(f=>f())).then(m=>m.flatMap(p=>p.experiments))
  const view=new BenchView(document.createElement('canvas'))
  view.resize(1152,720,1.25)
  const sheet=document.createElement('canvas')
  const ctx=sheet.getContext('2d',{willReadFrequently:true})
  sheet.width=864;sheet.height=540
  const g=ctx.createLinearGradient(80,0,500,540)
  g.addColorStop(0,'#f8fbff');g.addColorStop(.58,'#eaf2fa');g.addColorStop(1,'#dce9f8')
  window.benchArt=async(id,index)=>{
   const exp=(await all).find(x=>x.id===id)
   if(view.experiment!==exp)view.present(exp,defaults(exp))
   view.look(index,true);view.sample(1.27);view.draw()
   ctx.fillStyle=g;ctx.fillRect(0,0,sheet.width,sheet.height)
   ctx.drawImage(view.canvas,0,0,864,540)
   const d=ctx.getImageData(0,0,sheet.width,sheet.height).data
   let count=0
   for(let i=0;i<d.length;i+=24)if(d[i]<182||d[i+1]<175)count++
   return [sheet.toDataURL('image/webp',.935).split(',')[1],sheet.toDataURL('image/png').split(',')[1],view.renderer.info.render.calls,view.renderer.info.render.triangles,count]
  }
 `,resolveDir:process.cwd()},bundle:true,write:false,minify:true
})
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true})
 page.on('pageerror',e=>console.error(e))
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,300))})
 await page.addScriptTag({content:code.outputFiles[0].text})
 const results={}
 for(const x of chosen){
  for(let n=0;n<(full?x.views.length:1);n++){
   const [webp,png,calls,triangles,pixels]=await page.evaluate(([id,n])=>window.benchArt(id,n),[x.id,n])
   if(!calls||!triangles||pixels<100)throw Error('空画面 '+x.id+' '+n)
   fs.writeFileSync('.cache/views/'+x.id+'-'+n+'.png',Buffer.from(png,'base64'))
   if(!n)fs.writeFileSync('art/exp-'+x.id+'.webp',Buffer.from(webp,'base64'))
   results[x.id+'-'+n]={calls,triangles,pixels}
  }
  console.log(x.id,x.name,results[x.id+'-0'])
 }
 if(!ids.length)fs.writeFileSync('.cache/views/measures.json',JSON.stringify(results,null,2))
}finally{await browser.close()}
