// Generate all previews directly from the production lesson functions.
// No external assets, student data, or HTTP requests are needed.
import fs from 'node:fs'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {catalog,gradeOf} from '../src/library.js'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const ids=process.argv.slice(2).filter(x=>!x.startsWith('-'))
const allFrames=process.argv.includes('--all-steps')
const out=resolve('art'),docs=resolve('docs'),tmp=resolve('.cache')
for(const dir of [out,docs,tmp])fs.mkdirSync(dir,{recursive:true})
const chosen=catalog.filter(c=>!ids.length||ids.includes(c.id))
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const stageCode=(await build({
 stdin:{contents:`
 import {Stage} from './src/stage.js'
 import {models} from './src/models.js'
 import {catalog} from './src/library.js'
 const stage=new Stage(document.querySelector('#viewport'),()=>{},()=>{},models)
 stage.showLabels=false
 const flat=document.createElement('canvas');flat.width=448;flat.height=252
 const ctx=flat.getContext('2d')
 const g=ctx.createLinearGradient(0,0,flat.width,flat.height)
 g.addColorStop(0,'#f7fbff');g.addColorStop(.62,'#edf4fa');g.addColorStop(1,'#f5f8fc')
 window.art=(id,i,t)=>{
  const c=catalog.find(c=>c.id===id)
  stage.load(c,c.params.map(p=>p.value),i)
  stage.change(stage.k.pose,true)
  stage.setTime(t)
  stage.draw(performance.now())
  ctx.fillStyle=g;ctx.fillRect(0,0,flat.width,flat.height)
  ctx.drawImage(stage.canvas,0,0,flat.width,flat.height)
  return [flat.toDataURL('image/webp',.89).split(',')[1],stage.renderer.info.render.calls,stage.renderer.info.render.triangles]
 }
 `,resolveDir:process.cwd()},write:false,format:'iife',bundle:true,platform:'browser',target:'es2020'
})).outputFiles[0].text
try{
 const p=await browser.newPage({viewport:{width:896,height:504}})
 p.on('pageerror',e=>console.error('stage',e))
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,300))})
 await p.context().setOffline(true)
 await p.setContent('<html data-theme="ivory"><style>body{margin:0}.dock{height:0;bottom:0}#viewport{width:896px;height:504px}</style><div id="viewport"><div class="labels"></div></div><div class="dock"></div>')
 await p.addScriptTag({content:stageCode})
 const metrics={}
 // Cover poses emphasize the structure of a lesson without changing the selected parameters.
 const poses={watch:[0,.31],drone:[0,.35],attitude:[0,.38],salt:[3,.28],circuit:[3,.9],turbofan:[1,.51],sine:[0,.74],circle:[2,.4],cylinder:[2,.41],box:[2,.44],net:[2,.72],pythagoras:[2,.41],parabola:[2,.56],angle:[0,.9],mirror:[1,.52],cone:[2,.6],fraction:[2,.45],plant:[3,.55],animal:[2,.5],earth:[2,.45],conserve:[3,.65],projectile:[2,.48],ellipse:[1,.4],cross:[2,.82],torus:[3,.8],derivative:[2,.75],wave:[1,.44],flow:[1,.56],crystal:[3,.5],signed:[2,.85]}
 for(const c of chosen){
  const list=[poses[c.id]||[1,.58]]
  if(allFrames)for(let i=0;i<4;i++)list.push([i,.52])
  metrics[c.id]=[]
  for(const [j,[i,t]] of list.entries()){
   const [base64,calls,triangles]=await p.evaluate(args=>window.art(...args),[c.id,i,t])
   if(!base64||!calls||!triangles)throw Error(c.id+' empty frame')
   fs.writeFileSync((j?tmp:out)+'/'+c.id+(j?'-'+i:'')+'.webp',Buffer.from(base64,'base64'))
   metrics[c.id].push({step:i,calls,triangles})
  }
  if(Object.keys(metrics).length%12===0)console.log('3D render',Object.keys(metrics).length+'/'+chosen.length)
 }
 const renderSheet=async(entries,file,columns=4,width=340)=>{
  const rows=entries.map(it=>({...it,src:fs.readFileSync(it.file).toString('base64')}))
  const buffer=await p.evaluate(async({rows,columns,width})=>{
   const pad=13,h=width*9/16+51
   let sheet=document.createElement('canvas')
   sheet.width=columns*(width+pad)+pad
   sheet.height=Math.ceil(rows.length/columns)*h+pad
   let g=sheet.getContext('2d');g.fillStyle='#f6f4ef';g.fillRect(0,0,sheet.width,sheet.height)
   for(let [i,r]of rows.entries()){
    const img=new Image();img.src='data:image/webp;base64,'+r.src;await img.decode()
    const x=pad+i%columns*(width+pad),y=pad+Math.floor(i/columns)*h
    g.drawImage(img,x,y,width,width*9/16)
    g.fillStyle='#27231e';g.font='600 16px system-ui';g.fillText(r.title,x+3,y+width*9/16+26,width-8)
   }
   return sheet.toDataURL('image/jpeg',.91).split(',')[1]
  },{rows,columns,width})
  fs.writeFileSync(file,Buffer.from(buffer,'base64'))
 }
 const available=catalog.filter(c=>fs.existsSync(out+'/'+c.id+'.webp')).sort((a,b)=>b.grade-a.grade||a.subject.localeCompare(b.subject,'zh-CN'))
 for(let j=0;j<available.length;j+=20)await renderSheet(available.slice(j,j+20).map(c=>({file:out+'/'+c.id+'.webp',title:gradeOf(c.grade)+' · '+c.subject+'　'+c.title})),docs+'/模型总览-'+String(1+j/20).padStart(2,'0')+'.jpg')
 if(allFrames)for(let j=0;j<chosen.length;j+=5)await renderSheet(chosen.slice(j,j+5).flatMap(c=>[0,1,2,3].map(i=>({file:tmp+'/'+c.id+'-'+i+'.webp',title:c.id+' · '+c.build().steps[i].title}))),tmp+'/steps-'+j+'.jpg',4,294)
 fs.writeFileSync(tmp+'/drawcalls.json',JSON.stringify(metrics,null,2))
 console.log('Rendered '+chosen.length+' covers · '+(allFrames?'four frames per lesson checked':'cover inspection'))
}finally{await browser.close()}
