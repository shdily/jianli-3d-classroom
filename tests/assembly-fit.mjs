import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {partition} from '../src/bench-assembly.js'

// At 320 px the former single row in the 274 × 182 shelf left just
// 62.5 px per button. Keep at least the old model diameter available.
const size=c=>Math.min(c.w,c.h-c.foot)
const original=partition(4,274,182)
const short=partition(4,274,191,w=>w-6<76?38:22)
assert.equal(short[0].w,137)
assert(size(short[0])>=size(original[0]))
for(const [width,height,n] of [[274,191,4],[344,260,4],[678,245,6],[1004,309,6]]){
 for(let count=1;count<=n;count++)for(const characters of [3,6,10,16]){
  const measure=w=>6+16*Math.ceil(characters/Math.max(1,Math.floor((w-22)/12)))
  const cells=partition(count,width,height,measure)
  for(const c of cells){
   assert(c.foot>=measure(c.w)+4)
   assert(size(c)>36)
   assert(c.x-c.w/2>=-1e-6&&c.x+c.w/2<=width+1e-6)
   assert(c.y-c.h/2>=-1e-6&&c.y+c.h/2<=height+1e-6)
  }
 }
}
console.log('拆分陈列 · 横竖屏分栏、长名称换行和模型空间通过')

// Run against the offline classroom after building. Text metrics depend
// on the actual browser font, and navigation must survive a live resize.
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:320,height:750}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(12000)
 const q=s=>page.locator(s)
 const tick=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
 async function resize(width,height){
  await page.setViewportSize({width,height})
  await tick()
 }
 async function grid(id){
  await tick()
  const state=await page.evaluate(()=>{
   const shelf=document.querySelector('#partShelf'),area=shelf.getBoundingClientRect()
   const buttons=[...shelf.children],issues=[]
   const rects=[...document.querySelectorAll('.toptools,#partBar')].map(el=>el.getBoundingClientRect())
   for(const el of buttons){
    const b=el.getBoundingClientRect()
    if(b.left<area.left-1||b.right>area.right+1||b.top<area.top-1||b.bottom>area.bottom+1)
     issues.push(el.textContent+' 超出拆分区域')
    if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)
     issues.push(el.textContent+' 名称不完整')
    for(const r of rects)if(b.left<r.right&&b.right>r.left&&b.top<r.bottom&&b.bottom>r.top)
     issues.push(el.textContent+' 与按钮或其他名称重叠')
    rects.push(b)
   }
   return {
    issues,indices:buttons.map(b=>+b.dataset.piece),
    page:document.querySelector('#partPage').textContent,
    count:parseInt(document.querySelector('#partTitle').textContent.match(/\d+/)?.[0]),
    columns:document.querySelector('#viewport').clientWidth<560?4:6
   }
  })
  assert.deepEqual(state.issues,[],id+' '+state.issues.join('，'))
  const {indices,page:label,count,columns}=state
  const first=indices[0],last=Math.min(count,first+columns)
  assert(Number.isInteger(first)&&first%columns===0,id)
  assert.deepEqual(indices,Array.from({length:last-first},(_,i)=>first+i),id)
  assert.equal(label,(first/columns+1)+' / '+Math.ceil(count/columns),id)
  return {indices,more:last<count}
 }
 const molecules=['water','co2','conserve','methane','ethane','molarmass','vsepr','octa','isomers']
 for(const id of ['watch','submarine','riemannpair','canopy','piston','sine','guitar',...molecules]){
  await resize(320,750)
  await page.goto(new URL('../dist/lesson.html#'+id,import.meta.url).href)
  await q('#viewport[data-ready="'+id+'"]').waitFor()
  await q('#timeline').evaluate(el=>{el.value='347';el.dispatchEvent(new Event('input'))})
  await q('#disassemble').click()
  let state=await grid(id)
  if(molecules.includes(id)){
   const names=await q('#partShelf button').allTextContents()
   assert(!names.some(s=>/球状结构|杆与线段|圆柱结构| · [AB]$/.test(s)),id+' '+names)
   if(process.env.REVIEW_STUDIO)await q('#viewport').screenshot({path:'.cache/molecule-'+id+'.png'})
  }
  while(state.more){
   await q('#nextPiece').click()
   state=await grid(id)
  }
  const anchor=state.indices[0]
  await resize(750,320)
  assert((await grid(id)).indices.includes(anchor))
  const item=q('[data-piece="'+anchor+'"]'),name=await item.textContent()
  await item.click()
  await q('#viewport canvas').press('=')
  await tick()
  const zoom=await q('#scale').textContent()
  assert.notEqual(zoom,'100%')
  for(const [w,h] of [[320,750],[1360,780],[390,844]]){
   await resize(w,h)
   assert.equal(await q('#partTitle').textContent(),name)
   assert.equal(await q('#scale').textContent(),zoom)
   assert.equal(await q('#partShelf button').count(),0)
  }
  await q('#allPieces').click()
  assert((await grid(id)).indices.includes(anchor))
  await q('#disassemble').click()
  assert.equal(await q('#timeline').inputValue(),'347')
  console.log(id,'拆分页码、完整名称、旋转后选中项、缩放与复位通过')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
