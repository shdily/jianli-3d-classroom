// node scripts/measure-home.mjs [.cache/landing-legacy] [dist] [--rounds=5]
// Compare the same gallery entry with a clean storage and cache context.
import {chromium} from 'playwright-core'
import {parseArgs} from 'node:util'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {exhibits} from '../src/showcase.js'
import assert from 'node:assert/strict'
const {positionals,values}=parseArgs({allowPositionals:true,options:{rounds:{type:'string',default:'5'},id:{type:'string',default:'watch'}}})
const dirs=positionals.length?positionals:['dist'],rounds=Number(values.rounds)
assert(Number.isInteger(rounds)&&rounds>0&&rounds<=20)
const ids=exhibits.map(x=>x.id),id=values.id
assert(ids.includes(id))
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const records=dirs.map(()=>[])
async function sample(dir){
 const context=await browser.newContext({offline:true,viewport:{width:1360,height:824},reducedMotion:'no-preference'})
 try{
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url()))
  await page.addInitScript(({key,id})=>{
   localStorage.setItem('jl3.coverRoll',JSON.stringify({key,remaining:[id]}))
   const time=window.times={}
   document.addEventListener('load',e=>{
    const img=e.target
    if(img.matches?.('.heroFallback')&&!img.hidden){
     time.image=performance.now()
     requestAnimationFrame(()=>{if(!img.hidden)time.preview=performance.now()})
    }
   },true)
   const monitor=new MutationObserver(()=>{
    const el=document.querySelector('#heroViewport canvas')
    if(!el||!el.clientWidth)return
    monitor.disconnect()
    time.ready=performance.now()
    const gl=el.getContext('webgl2'),px=new Uint8Array(4)
    gl.readPixels(el.width>>1,el.height>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
    if(gl.isContextLost()||gl.getError())throw Error('GPU readback')
    time.frame=performance.now()
   })
   monitor.observe(document,{childList:true,subtree:true})
  },{key:ids.join(' '),id})
  await page.goto(pathToFileURL(resolve(dir,'index.html')).href,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.times.frame)
  assert.equal(await page.locator('#exhibit').getAttribute('data-scene'),id)
  const result=await page.evaluate(()=>window.times)
  assert.deepEqual(errors,[])
  return result
 }finally{await context.close()}
}
try{
 console.log(browser.version(),id,'1360×824 · file · ms')
 for(let n=0;n<rounds;n++){
  const order=dirs.map((_,i)=>i)
  if(n%2)order.reverse()
  for(const i of order){
   const row=await sample(dirs[i])
   records[i].push(row)
   console.log(n+1,dirs[i],Object.fromEntries(Object.entries(row).map(([k,v])=>[k,+v.toFixed(1)])))
  }
 }
 for(const [i,group] of records.entries()){
  const median=key=>{
   const list=group.map(r=>r[key]).filter(Number.isFinite).sort((a,b)=>a-b)
   return list.length?+((list[Math.floor(list.length/2)]+list[Math.floor((list.length-1)/2)])/2).toFixed(1):null
  }
  console.log(dirs[i],'median',{image:median('image'),preview:median('preview'),ready:median('ready'),frame:median('frame')})
 }
}finally{await browser.close()}
