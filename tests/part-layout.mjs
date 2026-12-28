// The selected part must stay visible when a mobile explanation wraps or
// the user changes orientation midway through a multi-page inspection.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(10000)
 const q=s=>page.locator(s)
 const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
 const check=async key=>{
  await settle()
  const issues=await page.evaluate(()=>{
   const get=s=>document.querySelector(s),rect=s=>get(s).getBoundingClientRect()
   const shelf=rect('#partShelf'),info=rect('#partBar'),nav=rect('.toptools'),text=get('.partText')
   const errors=[]
   if(shelf.top<nav.bottom-1||shelf.bottom>info.top+1||shelf.height<120)errors.push('part area')
   if(text.scrollHeight>text.clientHeight+1||text.scrollWidth>text.clientWidth+1)errors.push('part explanation')
   if(document.documentElement.scrollWidth>innerWidth+1)errors.push('page overflow')
   for(const b of get('#partShelf').children){
    const box=b.getBoundingClientRect()
    if(box.top<shelf.top-1||box.bottom>shelf.bottom+1||box.left<shelf.left-1||box.right>shelf.right+1)errors.push(b.textContent)
   }
   return errors
  })
  assert.deepEqual(issues,[],key+' '+issues.join(' / '))
 }
 let screens=0
 for(const [id,label] of [['station','太阳翼'],['watch','分针'],['piston','连杆轴瓦'],['guitar','背板横梁'],['turbofan','风扇整流锥']]){
  await page.setViewportSize({width:320,height:740})
  await page.goto(new URL('../dist/lesson.html#'+id,import.meta.url).href)
  await q('#viewport[data-ready="'+id+'"]').waitFor()
  await q('#timeline').evaluate(el=>{el.value=347;el.dispatchEvent(new Event('input'))})
  await settle()
  await q('#disassemble').click()
  const btn=q('#partShelf button').filter({hasText:new RegExp('^'+label+'$')})
  const pages=new Set()
  while(!await btn.count()){
   await check(id+' overview')
   const n=await q('#partPage').innerText()
   assert(!pages.has(n),id+' missing '+label)
   pages.add(n)
   await q('#nextPiece').click()
  }
  await btn.click()
  for(const width of [320,390,820,1310,360]){
   await page.setViewportSize({width,height:840})
   await check(id+' '+width)
   assert.equal(await q('#partTitle').textContent(),label)
   assert((await q('#partNote').textContent()).length>=12)
   screens++
  }
  await q('#allPieces').click()
  await check(id+' overview after resize')
  assert.equal(await btn.count(),1)
  await q('#disassemble').click()
  assert.equal(await q('#timeline').inputValue(),'347')
 }
 assert.deepEqual(errors,[])
 console.log({screens})
}finally{await browser.close()}
