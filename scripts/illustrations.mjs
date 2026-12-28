import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import fs from 'node:fs'
import {domains} from '../src/subjects.js'
import {exhibits} from '../src/showcase.js'
const out=await build({stdin:{contents:`
 import {subjectStudio} from './src/subject-art.js'
 import {Museum} from './src/museum.js'
 import {getExhibit,exhibitFor} from './src/showcase.js'
 window.paint=subjectStudio(document.createElement('canvas'))
 const canvas=document.createElement('canvas')
 const view=new Museum(canvas)
 window.engine=async id=>{
  const config=await getExhibit(exhibitFor(id))
  view.resize(1080,635,1)
  view.load(config,config.coverMode||config.alt||'cut');view.draw()
  return canvas.toDataURL('image/webp',.93).split(',')[1]
 }
`,resolveDir:process.cwd()},write:false,bundle:true,platform:'browser'})
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage()
 page.on('pageerror',e=>console.error(e))
 await page.addScriptTag({content:out.outputFiles[0].text})
 fs.mkdirSync('art',{recursive:true})
 const only=process.argv.slice(2)
 for(const d of domains){
  if(only.length&&!only.includes(d.id))continue
  for(const tag of ['','Alt']){
   const bytes=await page.evaluate(id=>window.paint(id),d.id+tag)
   fs.writeFileSync('art/subject-'+d.id+(tag?'-alt':'')+'.webp',Buffer.from(bytes,'base64'))
  }
 }
 for(const {id,load} of exhibits){
  if(!load||(only.length&&!only.includes(id)))continue
  fs.writeFileSync('art/show-'+id+'.webp',Buffer.from(await page.evaluate(id=>window.engine(id),id),'base64'))
  console.log('生成场景',id)
 }
}finally{await browser.close()}
