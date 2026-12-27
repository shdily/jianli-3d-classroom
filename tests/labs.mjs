// Run after building the classroom. Exercise the exact offline entry point
// and lazy-loaded production bundles without a web server.
import assert from 'node:assert/strict'
import {access,readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {exhibits} from '../src/showcase.js'

const entry=new URL('../dist/lab.html',import.meta.url)
await access(entry)
const ids=['piston','edrive','drone','watch','station','submarine','turbofan']
for(const id of ids)assert.ok(exhibits.some(e=>e.id===id),id)
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const errors=[]
const stats=[]
const desktop={width:1330,height:830}
const context=await browser.newContext({viewport:desktop,acceptDownloads:true,reducedMotion:'reduce',deviceScaleFactor:1})
const page=await context.newPage()
page.setDefaultTimeout(9500)
page.on('pageerror',e=>errors.push(page.url()+' '+e.message))
page.on('console',msg=>{if(msg.type()==='error')errors.push(page.url()+' '+msg.text())})
page.on('requestfailed',req=>errors.push(req.url()+' '+req.failure()?.errorText))
page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('Unexpected network request '+req.url())})
const q=s=>page.locator(s)
const click=s=>q(s).click()
const text=s=>q(s).innerText().then(t=>t.trim())
const pressed=async(s,active=true)=>assert.equal(await q(s).getAttribute('aria-pressed'),String(active),s)
const draw=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
const waitText=(selector,value)=>page.waitForFunction(([s,v])=>document.querySelector(s)?.textContent.trim()===v,[selector,value])
const select=async id=>{
 if(await q('#machine').inputValue()!==id)await q('#machine').selectOption(id)
 await q('#labVisual[data-ready="'+id+'"]').waitFor()
 await draw()
 assert.equal(new URL(page.url()).hash,'#'+id)
 assert.equal(await q('#machine').inputValue(),id)
 assert.equal(await q('.lecture').getAttribute('href'),'./lesson.html#'+id)
 assert.ok(await q('.benchStatus').isHidden())
 assert.equal(await q('#demo').getAttribute('aria-label'),'播放运动')
 assert.ok(await q('.itemRow').count()>0)
}
const total=async()=>Number((await text('#numbers')).match(/(\d+)\s*项$/)?.[1])
const visibleCount=async()=>Number((await text('#numbers')).match(/^\d+/)?.[0])
const snapshot=async()=>{
 await draw()
 return q('#labVisual canvas').screenshot({animations:'disabled'})
}
async function changed(before,name){
 const after=await snapshot()
 assert.ok(!after.equals(before),name+' did not redraw')
 return after
}
async function assertMobile(id,state){
 await draw()
 const report=await page.evaluate(()=>{
  const w=window.innerWidth
  const controls='.labNav a,.labNav button,.labTitle,#modes button,.lens,#labelToggle,#fullField,.labControls button,.partFilters button,.states button,#system,.actions button,#searchPart,#partsCSV,#backAssembly'
  const outside=Array.from(document.querySelectorAll(controls)).filter(e=>e.getClientRects().length>0)
   .map(e=>({key:e.id||e.textContent,rect:e.getBoundingClientRect()}))
   .filter(({rect})=>rect.left< -1||rect.right>w+1)
   .map(({key,rect})=>[key,rect.left,rect.right])
  return {overflow:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-w,outside}
 })
 assert.ok(report.overflow<=1,id+' '+state+' page overflow '+report.overflow)
 assert.deepEqual(report.outside,[],id+' '+state+' clipped controls')
}
async function checkMobile(id){
 for(const [width,height] of [[390,844],[320,720]]){
  await page.setViewportSize({width,height})
  await assertMobile(id,'assembly '+width)
  await click('#tryBolt')
  await q('#pieceSummary').waitFor()
  await assertMobile(id,'detail '+width)
  await click('#backAssembly')
  await click('#restore')
 }
 await page.setViewportSize(desktop);await draw()
}
async function checkCanvas(){
 await pressed('#labelToggle')
 assert.ok(await q('#callouts button:visible').count()>0,'missing part labels')
 await q('#callouts button:visible').first().click()
 await q('#solo').waitFor()
 assert.ok((await text('#readPart h1')).length>0)
 await click('#cancelPart')
 await click('#labelToggle')
 await pressed('#labelToggle',false)
 await draw()
 assert.ok(await q('#callouts').isHidden())
 const canvas=q('#labVisual canvas'),b=await canvas.boundingBox()
 assert.ok(b.width>180&&b.height>180)
 // Test real projected surface picking, including models with an open centre.
 for(const [fx,fy] of [[.5,.5],[.47,.44],[.56,.49],[.39,.56],[.6,.43],[.31,.49],[.68,.6],[.47,.67]]){
  await page.mouse.click(b.x+b.width*fx,b.y+b.height*fy)
  if(await q('#solo').isVisible())break
 }
 assert.ok(await q('#solo').isVisible(),'no surface could be picked')
 assert.ok(await q('.itemRow[aria-current="true"]').count()===1)
 await click('#cancelPart')
 const baseline=await snapshot()
 await q('#labVisual').press('ArrowRight')
 await changed(baseline,'keyboard orbit')
 await q('#labVisual').press('0')
 await click('#labelToggle')
 await draw()
}
async function checkEngine(){
 const slider=q('#crank')
 await slider.press('Home')
 await waitText('#degree','0°')
 const stages=['进气','压缩','做功','排气'],phase=[0,3,1,2]
 for(const angle of [0,90,180,270,360,450,540,630,720]){
  await slider.evaluate((el,value)=>{el.value=String(value);el.dispatchEvent(new Event('input',{bubbles:true}))},angle)
  await waitText('#degree',angle+'°')
  const expected=phase.map((s,i)=>(i+1)+'缸 '+stages[(Math.floor(angle/180)-s+4)%4])
  assert.deepEqual(await q('.states button').allTextContents(),expected,'wrong crank phase '+angle)
 }
 await click('.states [data-cyl="3"]')
 await pressed('[data-tour="1"]')
 assert.ok((await text('#readPart h1')).includes('连杆'))
 await click('#restore')
}
function parseCSV(csv){
 // All cells are quoted. Accept embedded commas, doubled quotes and newlines.
 const rows=[],row=[]
 let cell='',quoted=false
 for(let i=0;i<csv.length;i++){
  const c=csv[i]
  if(c==='"'){
   if(quoted&&csv[i+1]==='"'){cell+='"';i++}
   else quoted=!quoted
  }else if(!quoted&&c===','){row.push(cell);cell=''}
  else if(!quoted&&c==='\n'){rows.push([...row,cell]);row.length=0;cell=''}
  else if(quoted||c!=='\r')cell+=c
 }
 assert.equal(quoted,false)
 if(cell||row.length)rows.push([...row,cell])
 return rows
}
async function exportCSV(config,code,part,count){
 const [file]=await Promise.all([page.waitForEvent('download'),click('#partsCSV')])
 assert.ok(file.suggestedFilename().includes(config.name))
 assert.equal(await file.failure(),null)
 const csv=await readFile(await file.path(),'utf8')
 await file.delete()
 assert.equal(csv.charCodeAt(0),0xfeff)
 const [header,...rows]=parseCSV(csv.slice(1))
 assert.deepEqual(header,['展品','结构视图','编号','单件或总成','所属系统','同名序号','同名总数','用途与简化','观察状态'])
 assert.equal(rows.length,count)
 assert.equal(new Set(rows.map(r=>r[2])).size,count)
 const mode=await text('#modes button[aria-pressed="true"]')
 for(const row of rows){
  assert.equal(row.length,header.length)
  assert.equal(row[0],config.name)
  assert.equal(row[1],mode)
  assert.ok(row[3]&&row[4]&&Number(row[5])>0&&Number(row[5])<=Number(row[6])&&row[7])
  assert.equal(row[8],row[2]===code?'移出':'原位')
 }
 assert.equal(rows.find(r=>r[2]===code)[3],part)
 return rows
}
async function checkPiece(config){
 const count=await total()
 assert.ok(count>=20)
 await click('#tryBolt')
 await q('#pieceSummary').waitFor()
 const part=await text('#pieceSummary b')
 assert.match(part,/螺钉|螺栓|螺丝/)
 assert.doesNotMatch(part,/螺钉座|螺栓孔|螺丝座|螺钉孔|垫圈|螺母/)
 const current='.itemRow[aria-current="true"]'
 const code=await q(current).getAttribute('data-key')
 assert.match(code,/^P\d+$/)
 assert.equal(await text(current+' b'),part)
 await pressed('#onlyHardware')
 assert.ok(await visibleCount()<count)
 await waitText('#fit','100%')
 const original=await snapshot()
 await click('#near')
 await waitText('#fit','130%')
 await changed(original,'part zoom')
 await click('#far')
 await waitText('#fit','100%')
 await click('#near')
 await click('#resetView')
 await waitText('#fit','100%')
 await click('#backAssembly')
 await q('#pieceSummary').waitFor({state:'hidden'})
 assert.equal(await text('#detach'),'移出观察')
 await click('#detach')
 await waitText('#removed span','1')
 await draw()
 assert.equal(await text('#detach'),'装回原位')
 await click('#removed')
 await pressed('#removed')
 assert.equal(await q('.itemRow').count(),1)
 assert.equal(await q('.itemRow').getAttribute('data-key'),code)
 assert.equal(await text('.itemRow small'),'已移出')
 const rows=await exportCSV(config,code,part,count)
 await click('#locate')
 await waitText('#removed span','0')
 await draw()
 assert.equal(await text('#detach'),'移出观察')
 assert.ok(await q('#clearFilter').isVisible())
 await click('#clearFilter')
 assert.equal(await visibleCount(),count)
 await q('#searchPart').fill(code.toLowerCase())
 assert.equal(await q('.itemRow').count(),1)
 assert.equal(await text('.itemRow b'),part)
 await q('#searchPart').fill(part)
 const matching=await visibleCount()
 assert.equal(matching,rows.filter(r=>(r[3]+r[4]).includes(part)).length)
 await q('#searchPart').fill('无此零件_00000000')
 assert.equal(await visibleCount(),0)
 await click('#clearFilter')
 await click('#onlyHardware')
 await pressed('#onlyHardware')
 const hardware=await visibleCount()
 assert.ok(hardware>=1&&hardware<count)
 await q('#searchPart').fill('螺丝')
 assert.ok(await visibleCount()>0)
 await q('#searchPart').fill('')
 await click('#onlyHardware')
 const group=rows.find(r=>r[2]===code)[4]
 await q('#system').selectOption({label:group})
 assert.equal(await visibleCount(),rows.filter(r=>r[4]===group).length)
 await q('#system').selectOption('')
 if(count>70){
  const n=await q('.itemRow').count()
  await click('#moreRows')
  assert.ok(await q('.itemRow').count()>n)
 }
 await click('#detach')
 await waitText('#removed span','1')
 await click('#restore')
 await waitText('#removed span','0')
 await waitText('#fit','100%')
 assert.equal(await visibleCount(),count)
 assert.ok(await q('#tryBolt').isVisible())
 return {count,hardware,part}
}
async function checkLab(id){
 const config=exhibits.find(x=>x.id===id)
 await select(id)
 assert.deepEqual(await q('#modes button').allTextContents(),config.modes)
 for(const mode of ['flow','shell','cut']){
  const button='#modes [data-mode="'+mode+'"]'
  await click(button);await draw()
  await pressed(button)
  assert.equal(await q('#modes [aria-pressed="true"]').count(),1)
  assert.ok(await total()>0)
 }
 await click('#restore');await draw()
 await checkCanvas()
 assert.equal(await q('.engineMotion').isVisible(),id==='piston')
 if(id==='piston')await checkEngine()
 const result=await checkPiece(config)
 await click('#explode')
 await waitText('#percent','100%')
 await pressed('#explode')
 await draw()
 await click('#restore')
 await waitText('#percent','0%')
 await pressed('#explode',false)
 await click('#evidence')
 await q('dialog[open] .evidence').waitFor()
 assert.ok(await q('dialog .evidence a[href^="https:"]').count()>=1)
 await click('#close')
 await checkMobile(id)
 stats.push({id,...result})
 console.log('PASS',id,result)
}
try{
 await page.goto(entry.href+'#piston')
 await q('#labVisual[data-ready="piston"]').waitFor()
 assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),true)
 assert.deepEqual((await q('#machine option').evaluateAll(opts=>opts.map(e=>e.value))).sort(),ids.slice().sort())
 for(const id of ids){
  try{await checkLab(id)}
  catch(error){
   const info=await page.evaluate(()=>['#numbers','#readPart h1','.benchStatus','#pieceSummary b'].map(s=>document.querySelector(s)?.textContent||'')).catch(()=>[])
   console.error('FAIL',id,info,error.stack)
   errors.push(id+' '+error.message)
   await page.setViewportSize(desktop)
   await page.keyboard.press('Escape')
   await page.reload()
   await q('#labVisual[data-ready]').waitFor()
  }
 }
 await select('piston')
 assert.deepEqual(errors,[])
 assert.equal(stats.length,ids.length)
 console.log('All seven offline engineering labs passed.')
}finally{await browser.close()}
