// node tests/inspection-edge.mjs [path/to/dist/lesson.html]
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'

const lesson=process.argv[2]?pathToFileURL(process.argv[2]):new URL('../dist/lesson.html',import.meta.url)
const cases=[
 ['cylinder','圆柱上底面'],['angle','两条射线的夹角'],['flow','圆管内壁'],
 ['conserve','H—H 单键','左视图'],['timezone','读时内圈','后视图'],
 ['canopy','林下地被','仰视图'],['dryparcel','山地高度参照','仰视图'],
 ...['上方光量','层间光量','未透光暗格','林下光量'].map(name=>['canopy',name,'后视图'])
]
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:390,height:844}})
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 page.on('console',m=>{if(m.type()==='error'&&/shader/i.test(m.text()))errors.push(m.text())})
 page.setDefaultTimeout(15000)
 const q=s=>page.locator(s)
 for(const [id,name,view='右视图'] of cases){
  await page.goto(new URL('#'+id,lesson).href)
  await q('#viewport[data-ready="'+id+'"]').waitFor()
  await q('#timeline').evaluate(el=>{el.value=347;el.dispatchEvent(new Event('input'))})
  await q('#disassemble').click()
  await q('[data-piece]').first().waitFor()
  await page.evaluate(name=>{
   for(let i=0;i<40;i++){
    const part=[...document.querySelectorAll('[data-piece]')].find(el=>el.textContent===name)
    if(part){part.click();return}
    document.querySelector('#nextPiece').click()
   }
   throw Error('找不到单件 '+name)
  },name)
  await q('.stage.singlePiece').waitFor()
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  const counts=[]
  for(const action of ['start','axis','magnify','home']){
   const result=await page.evaluate(async ({action,view})=>{
    const canvas=document.querySelector('#viewport canvas')
    const key=key=>canvas.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))
    if(action==='axis')document.querySelector('.gizmo button[title="'+view+'"]').click()
    else if(action==='magnify')for(let i=0;i<12;i++)key('+')
    else key('Home')
    // The stage has already requested its draw. Read in that same frame,
    // before WebGL discards the buffer. DOM controls cannot add pixels here.
    await new Promise(resolve=>requestAnimationFrame(resolve))
    const image=document.createElement('canvas')
    image.width=canvas.width;image.height=canvas.height
    if(!image.width||!image.height)throw Error('画布尺寸为零')
    const ctx=image.getContext('2d')
    ctx.drawImage(canvas,0,0)
    const rgba=ctx.getImageData(0,0,image.width,image.height).data
    let pixels=0
    for(let i=3;i<rgba.length;i+=4)if(rgba[i]>8)pixels++
    return {pixels,scale:document.querySelector('#scale').textContent,title:document.querySelector('#partTitle').textContent}
   },{action,view})
   const label=id+' '+name+' '+action
   assert.equal(result.title,name,label)
   assert.equal(result.scale,action==='magnify'?'500%':'100%',label)
   assert(result.pixels>8,label+' 画布空白，可见像素 '+result.pixels)
   counts.push(result.pixels)
  }
  assert(Math.abs(counts[3]-counts[0])<=Math.max(8,counts[0]*.02),id+' Home 未恢复原视图')
  console.log(id,name,view,'初始、切换、放大、复位像素',counts)
  await q('#disassemble').click()
  assert.equal(await q('#timeline').inputValue(),'347')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
