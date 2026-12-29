// With WebGL deliberately held, the selected assembly should already
// be on the wire. A stale navigation may not replace the new studio.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const base=new URL('../dist/index.html',import.meta.url).href+'#experiments/free/'
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 page.setDefaultTimeout(10000)
 const errors=[],requests=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{
  const file=r.url().split('/').at(-1)
  if(file.startsWith('free-')&&!file.startsWith('free-studio.')&&file.endsWith('.js'))requests.push(file.split('.')[0])
 })
 let resume,held=false
 const gate=new Promise(resolve=>{resume=resolve})
 await page.route('**/webgl.*.js',async route=>{
  held=true
  await gate
  await route.continue()
 },{times:1})
 try{
  const requested=page.waitForRequest('**/free-pipes.*.js',{timeout:6000})
  await Promise.all([page.goto(base+'pipes',{waitUntil:'domcontentloaded'}),requested])
  assert(held)
  assert.deepEqual(requests,['free-pipes'])
  const switched=page.waitForRequest('**/free-clockwork.*.js')
  await page.evaluate(()=>{location.hash='experiments/free/clockwork'})
  await switched
 }finally{resume()}
 const ready=key=>page.locator('.freeStudio[data-ready="'+key+'"]').waitFor()
 await ready('clockwork')
 assert.deepEqual(requests,['free-pipes','free-clockwork'])
 await page.evaluate(()=>{location.hash='experiments/free/pipes'})
 await ready('pipes')
 assert.deepEqual(requests,['free-pipes','free-clockwork'])
 assert.deepEqual(errors,[])
 console.log('引擎等待期间按需加载两次指定装置，快速切换后只挂载当前装置，返回复用原包')
}finally{await browser.close()}
