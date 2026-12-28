// Render a short transparent animation from each live assembly. No recording of
// a screen or network access. Run separately from the ordinary offline build.
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {spawnSync} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {exhibits} from '../src/showcase.js'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const ffmpeg=process.env.FFMPEG||'ffmpeg'
const out=await build({stdin:{contents:`
 import {Museum} from './src/museum.js'
 import {getExhibit,exhibitFor} from './src/showcase.js'
 const canvas=document.createElement('canvas'),view=new Museum(canvas)
 window.frame=async (id,t,w,h)=>{
  if(!t){
   const config=await getExhibit(exhibitFor(id))
   view.resize(w,h)
   view.load(config,config.coverMode||config.alt||'cut')
  }else view.update(view.config.start+t,0)
  return canvas.toDataURL('image/png').split(',')[1]
 }
`,resolveDir:process.cwd()},write:false,bundle:true,platform:'browser'})
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true})
 await page.addScriptTag({content:out.outputFiles[0].text})
 mkdirSync('art',{recursive:true})
 const only=process.argv.slice(2)
 const fps=12,frameCount=6
 for(const {id} of exhibits){
  if(only.length&&!only.includes(id))continue
  const frames=[]
  const width=id==='watch'?684:512
  for(let i=0;i<frameCount;i++){
   const data=await page.evaluate(args=>window.frame(...args),[id,i/fps,width,Math.round(width/1.7/2)*2])
   frames.push(Buffer.from(data,'base64'))
  }
  const file='art/motion-'+id+'.webp'
  const r=spawnSync(ffmpeg,['-v','error','-f','image2pipe','-framerate',String(fps),'-c:v','png','-i','pipe:0',
   '-an','-c:v','libwebp_anim','-pix_fmt','bgra','-q:v',id==='watch'?'78':'69','-compression_level','5','-loop','0','-f','webp','pipe:1'],
   {input:Buffer.concat(frames),maxBuffer:4*1024*1024,windowsHide:true})
  if(r.status!==0)throw r.error||Error(r.stderr.toString())
  if(!r.stdout.includes('ANMF'))throw Error(id+' 未生成动画帧')
  writeFileSync(file,r.stdout)
  console.log(id,Math.round(r.stdout.length/1024)+' KiB')
 }
}finally{await browser.close()}
