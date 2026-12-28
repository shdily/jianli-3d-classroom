import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const base=new URL('../dist/lesson.html',import.meta.url).href
try{
 const p=await browser.newPage({offline:true,reducedMotion:'no-preference',viewport:{width:1340,height:852}})
 p.setDefaultTimeout(12000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
  window.actions=[]
  window.addEventListener('jianli',e=>window.actions.push(e.detail.action))
 })
 const go=async id=>{
  await p.goto(base+'#'+id)
  await p.waitForSelector('#viewport[data-ready="'+id+'"]')
 }
 const value=()=>p.locator('#timeline').inputValue()
 await go('piston')
 await p.waitForFunction(()=>+document.querySelector('#timeline').value>10)
 const first=await value()
 await p.waitForFunction(x=>+document.querySelector('#timeline').value>+x,first)
 assert.equal(await p.locator('#play').getAttribute('data-state'),'preview')
 assert.deepEqual(await p.evaluate(()=>window.actions),['open'])
 await p.click('#play')
 const paused=await value()
 await p.waitForTimeout(220)
 assert.equal(await value(),paused)
 assert.equal(await p.locator('#play').getAttribute('data-state'),'paused')
 await p.click('#play')
 await p.waitForFunction(x=>+document.querySelector('#timeline').value>+x,paused)
 assert.equal(await p.evaluate(()=>window.actions.filter(x=>x==='play').length),1)
 await go('cylinder')
 await p.waitForFunction(()=>+document.querySelector('#timeline').value>0)
 await p.emulateMedia({reducedMotion:'reduce'})
 await p.waitForSelector('#play[data-state="paused"]')
 await go('earth')
 await p.waitForTimeout(170)
 assert.equal(await value(),'0')
 await p.click('#play')
 await p.waitForFunction(()=>+document.querySelector('#timeline').value>0)
 await p.click('#play')
 for(const name of ['正视图','俯视图','右视图','后视图','左视图','仰视图','初始视角']){
  await p.click('#cam')
  assert.equal(await p.textContent('#toast'),name)
 }
 assert.deepEqual(errors,[])
 console.log('默认静音演示、暂停与继续、切课、减少动态效果、六面视角通过')
}finally{await browser.close()}
