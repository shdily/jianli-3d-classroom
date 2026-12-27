import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const base=process.env.CLASS_URL||pathToFileURL(resolve('dist')+'/').href
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const context=await browser.newContext({reducedMotion:'reduce',viewport:{width:1380,height:910}})
 const p=await context.newPage(),errors=[]
 p.setDefaultTimeout(5600)
 p.on('pageerror',e=>errors.push(String(e)))
 await p.goto(base+'index.html')
 for(let name of ['小学','高中','大学','初中','全部']){
  const sel='#levelBar [data-level="'+name+'"]'
  await p.click(sel)
  await p.reload()
  assert.equal(await p.locator(sel).getAttribute('aria-pressed'),'true')
  await p.click('a.math')
  assert.equal(await p.locator('#subjectFilter [aria-pressed=true]').textContent(),name)
  await p.goto(base+'lesson.html#sine')
  await p.click('#catalog')
  assert.equal(await p.locator('#stages button.active').textContent(),name)
  await p.click('#close');await p.click('#brand')
  await p.waitForSelector(sel)
 }
 await p.goto(base+'lesson.html#piston')
 await p.click('#catalog')
 await p.locator('#stages').getByText('小学',{exact:true}).click()
 await p.goto(base+'index.html')
 assert.equal(await p.locator('#levelBar [aria-pressed=true]').textContent(),'小学')
 assert.deepEqual(errors,[])
 console.log('学段记忆通过 · 四学段和全部 · 重载、首页、学科页与课堂目录双向同步')
}finally{await browser.close()}
