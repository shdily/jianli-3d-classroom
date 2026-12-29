// node tests/inspection-engineering.mjs [path/to/lab.html]
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {exhibits} from '../src/showcase.js'

const url=process.argv[2]?pathToFileURL(process.argv[2]):new URL('../dist/lab.html',import.meta.url)
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const errors=[]
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1340,height:840}})
 page.setDefaultTimeout(20000)
 page.on('pageerror',e=>errors.push(e.message))
 // Observe the camera basis submitted for the actual WebGL draws. The zoom
 // readout alone cannot detect a fastener turning back to its initial angle.
 await page.addInitScript(()=>{
  const gl=WebGL2RenderingContext.prototype
  const lookup=gl.getUniformLocation,submit=gl.uniformMatrix4fv
  const locations=new WeakSet()
  const sample=window.inspectionCamera={updates:0}
  // Three can reuse the view uniform after a resize. Count the draws
  // themselves and compare the latest submitted orientation separately.
  for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
   const draw=gl[name]
   gl[name]=function(){
    if(this.canvas.parentElement?.id==='labVisual')sample.updates++
    return draw.apply(this,arguments)
   }
  }
  gl.getUniformLocation=function(program,name){
   const location=lookup.call(this,program,name)
   if(location&&name==='viewMatrix')locations.add(location)
   return location
  }
  gl.uniformMatrix4fv=function(location,transpose,matrix){
   if(locations.has(location)&&this.canvas.parentElement?.id==='labVisual'){
    sample.basis=Array.from(matrix).slice(0,12)
   }
   return submit.apply(this,arguments)
  }
 })
 const state=()=>page.evaluate(async()=>{
  for(let j=0;j<3;j++)await new Promise(requestAnimationFrame)
  const host=document.querySelector('#labVisual'),summary=document.querySelector('#pieceSummary')
  return {...window.inspectionCamera,width:host.clientWidth,height:host.clientHeight,
   zoom:document.querySelector('#fit').textContent,part:summary.hidden?'':summary.textContent}
 })
 const click=async id=>{await page.locator('#'+id).click();return state()}
 const difference=(a,b)=>Math.max(...a.basis.map((v,i)=>Math.abs(v-b.basis[i])))
 const samePose=(a,b,label)=>{
  assert(b.updates>a.updates,label+' 缺少新画面')
  assert.equal(b.part,a.part,label+' 选件改变')
  assert(difference(a,b)<1e-5,label+' 三维方向改变')
 }
 for(const {id} of exhibits){
  url.hash=id
  await page.goto(url.href)
  await page.locator('#labVisual[data-ready="'+id+'"]').waitFor()
  const before=await click('tryBolt')
  assert.match(before.part,/螺钉|螺栓|螺丝/)
  assert.equal(before.zoom,'100%')
  assert.equal(before.basis?.length,12,id+' 未采到相机方向')
  const box=await page.locator('#labVisual canvas').boundingBox()
  const x=box.x+box.width/2,y=box.y+box.height/2
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.move(x+84,y+36,{steps:4})
  await page.mouse.up()
  await click('near')
  const turned=await click('near')
  assert.equal(turned.zoom,'169%')
  assert(difference(before,turned)>.1,id+' 拖动未旋转紧固件')
  const fit=await click('fit')
  assert.equal(fit.zoom,'100%')
  samePose(turned,fit,id+' 适配')
  const zoom=await click('near')
  assert.equal(zoom.zoom,'130%')
  samePose(fit,zoom,id+' 放大')
  const full=await click('fullField')
  assert(full.width>zoom.width,id+' 大画幅未展开')
  assert.equal(full.zoom,zoom.zoom,id+' 大画幅倍率')
  samePose(zoom,full,id+' 大画幅')
  const normal=await click('fullField')
  assert.equal(normal.width,zoom.width)
  assert.equal(normal.zoom,zoom.zoom,id+' 返回原画幅倍率')
  samePose(full,normal,id+' 返回原画幅')
  const reset=await click('resetView')
  assert.equal(reset.zoom,'100%')
  samePose(before,reset,id+' 复位')
  assert(difference(normal,reset)>.1,id+' 复位未恢复初始方向')
  assert.equal((await click('backAssembly')).part,'')
  console.log(id,'紧固件旋转、适配、画幅往返和复位通过')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
