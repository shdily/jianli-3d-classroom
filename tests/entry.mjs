// A direct visit to a tool is not a visit to the last lesson.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const p=await browser.newPage({offline:true,reducedMotion:'reduce'})
 const base=new URL('../dist/lesson.html',import.meta.url).href,errors=[]
 p.setDefaultTimeout(6500)
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
  window.opens=[]
  window.addEventListener('jianli',e=>{if(e.detail.action==='open')window.opens.push(e.detail.id)})
 })
 for(const name of ['history','classroom','paths','settings','catalog','suggest']){
  await p.goto('about:blank')
  await p.goto(base+'#'+name)
  await p.waitForSelector('dialog[open]')
  const [opens,history,model]=await p.evaluate(()=>[window.opens,localStorage.getItem('jl3.history'),document.querySelector('#viewport').dataset.ready])
  assert.deepEqual(opens,[],name);assert(!history);assert(!model)
 }
 await p.click('#close')
 await p.waitForSelector('#viewport[data-ready]')
 assert.deepEqual(await p.evaluate(()=>window.opens),['turbofan'])
 await p.goto('about:blank')
 await p.goto(base+'#catalog')
 await p.locator('[data-id=piston]').click()
 await p.waitForSelector('#viewport[data-ready=piston]')
 assert.deepEqual(await p.evaluate(()=>window.opens),['piston'])
 assert.deepEqual(errors,[])
 console.log('无虚增记录 · 六种工具入口不加载模型、不写历史，明确进入课程仅计一次')
}finally{await browser.close()}
