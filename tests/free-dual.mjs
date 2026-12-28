import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {benches,loadBench} from '../src/free-catalog.js'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 page.setDefaultTimeout(10000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const q=s=>page.locator(s)
 const inputs=()=>q('[data-slot]').evaluateAll(els=>els.map(e=>+e.value))
 const frame=q('.freeFrame'),canvas=q('.freeFrame canvas')
 const tick=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 const compare=q('#freeTwin')
 for(const key of process.argv.length>2?process.argv.slice(2):Object.keys(benches)){
  const {lab,investigations}=await loadBench(key)
  const x=investigations[0]
  await page.goto(new URL('../dist/index.html#experiments/free/'+key+'?task='+x.id,import.meta.url).href)
  await q('.freeStudio[data-ready="'+key+'"]').waitFor()
  assert.deepEqual(await inputs(),x.a)
  assert(await q('.freeCaptions').isHidden())
  await compare.click()
  assert.deepEqual(await inputs(),x.b)
  assert(await q('#freeResults').isHidden())
  const i=x.a.findIndex((n,i)=>n!==x.b[i])
  for(const [j,v] of [x.a,x.b].entries()){
   const caption=await q('.freeCaptions span').nth(j).innerText()
   assert(caption.startsWith('AB'[j])&&caption.includes(lab.slots[i].options[v[i]]),caption)
  }
  for(const width of [1440,320]){
   await page.setViewportSize({width,height:880})
   await tick()
   const r=await canvas.boundingBox()
   assert.equal(r.width<=620,width===320)
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   assert(await frame.evaluate(el=>el.querySelectorAll('canvas').length===1))
   if(process.env.REVIEW_STUDIO)await q('.freeStage').screenshot({path:'.cache/dual-'+key+'-'+width+'.png'})
   const pixels=async()=>{
    const data=await canvas.screenshot()
    return page.evaluate(async url=>{
     const img=new Image()
     img.src=url;await img.decode()
     const c=document.createElement('canvas')
     const w=c.width=img.width,h=c.height=img.height
     const ctx=c.getContext('2d');ctx.drawImage(img,0,0)
     const result=[]
     for(let i=0;i<2;i++){
      const pix=w<=620?ctx.getImageData(0,i*h/2+30,w,h/2-30):ctx.getImageData(i*w/2,30,w/2,h-30)
      let color=0,n=0
      for(let j=0;j<pix.data.length;j+=4)if(pix.data[j]<148){
       n++;color+=pix.data[j+1]
      }
      result.push({n,color})
     }
     return result
    },'data:image/png;base64,'+data.toString('base64'))
   }
   const before=await pixels()
   await q('#freeTop').click()
   const after=await pixels()
   for(let i=0;i<2;i++){
    assert(before[i].n>100,key+' '+width+' 第 '+i+' 组无装置')
    assert.notDeepEqual(after[i],before[i],key+' 视角不同步')
   }
   await q('#freeReset').click()
   if(key==='u'){
    await q('#freePlay').click()
    await page.waitForTimeout(180)
    await q('#freePlay').click()
    const advanced=await pixels()
    for(let i=0;i<2;i++)assert.notDeepEqual(advanced[i],before[i],'耦合振子缺少运动 '+i)
    assert.deepEqual(await pixels(),advanced,'暂停时仍有运动')
   }
   if(key==='p'){
    // Select the blue block in B. A tap on A must not change the setup.
    await canvas.scrollIntoViewIfNeeded()
    await q('#freeFront').click()
    const hit=await canvas.boundingBox()
    const stack=hit.width<=620,w=stack?hit.width:Math.floor(hit.width/2)
    const h=(stack?Math.floor(hit.height/2):hit.height)-28
    const scale=Math.min(w/9.3,h/5.7)/1.068
    const point={x:hit.x+hit.width-w/2-2.08*scale,y:hit.y+hit.height-h/2-.51*scale}
    await page.evaluate(()=>{
     window.picks=[]
     document.querySelectorAll('[data-slot]').forEach(s=>{s.showPicker=()=>window.picks.push(s.dataset.slot)})
    })
    await page.mouse.click(point.x-(stack?0:w),point.y-(stack?h+28:0))
    assert.deepEqual(await page.evaluate(()=>window.picks),[],'点选固定组触发了器材选择')
    await page.mouse.click(point.x,point.y)
    assert.deepEqual(await page.evaluate(()=>window.picks),['1'],'点选没有映射到第 2 格')
   }
  }
  await compare.click()
  assert(await q('.freeCaptions').isHidden())
  assert.deepEqual(await inputs(),x.b)
  await q('#freePin').click()
  await q('[data-setup="a"]').click()
  await compare.click()
  assert((await q('.freeCaptions span').first().innerText()).startsWith('固定'))
  assert.deepEqual(await inputs(),x.a)
  await q('#freeRestore').click()
  assert.deepEqual(await inputs(),x.b)
  assert((await q('.freeCaptions span').last().innerText()).includes('相同'))
  await q('#freePin').click()
  assert(await q('.freeCaptions').isHidden())
  assert.deepEqual(errors,[])
  console.log(key,'双画面独立装配、同步视角、窄屏与固定读数通过')
 }
}finally{await browser.close()}
