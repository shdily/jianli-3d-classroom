// Build first. Run with node tests/detail-angles.mjs.
import assert from 'node:assert/strict'
import * as T from 'three'
import {chromium} from 'playwright-core'
import {geometryCanvas,inspectScene} from '../scripts/parts.mjs'
import {exhibitFor} from '../src/showcase.js'
import {Museum} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const restore=geometryCanvas()
let frames=0,edge=0
try{
 const {config,engine,k,list}=await inspectScene(exhibitFor('station'))
 try{
  const camera=new T.PerspectiveCamera(30,1,.04,98),focus=new T.Vector3()
  const view={camera,config,engine,distance:16,focus,lab:true,scale:1}
  const aim=()=>Museum.prototype.aim.call(view)
  const panels=list.filter(p=>p.name==='太阳电池板')
  assert(panels.length>=4)
  for(const spread of [0,1]){
   engine.split(spread)
   k.root.updateMatrixWorld(true)
   const positions=[]
   for(const {node} of panels)node.traverse(mesh=>{
    if(!mesh.isMesh)return
    const attr=mesh.geometry.attributes.position
    for(let i=0;i<attr.count;i++)positions.push(new T.Vector3().fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld))
   })
   assert(positions.length)
   const projected=new T.Vector3(),projection=new T.Matrix4()
   for(const [w,h] of [[358,384],[798,664],[1000,500]]){
    view.dimensions=[w,h]
    camera.aspect=w/h
    for(const pitch of [-1.4,-.352,.208,1.4])for(let i=0;i<24;i++){
     view.pitch=pitch
     view.yaw=config.pose[0]-i*Math.PI/12
     aim()
     projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
     for(const p of positions){
      projected.copy(p).applyMatrix4(projection)
      edge=Math.max(edge,Math.abs(projected.x),Math.abs(projected.y))
     }
     assert(edge<.96,'太阳翼出框 '+[w,h,spread,pitch,view.yaw,edge])
     frames++
    }
   }
   const wide=camera.fov
   view.scale=2;aim()
   assert(camera.fov<wide,'用户仍可主动放大')
   view.scale=1
  }
 }finally{dispose(k.root)}
}finally{restore()}

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const q=s=>page.locator(s)
 const labels=()=>q('#callouts button:visible').allTextContents()
 const paint=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
 const checks=[
  ['watch','表扣','折叠表扣'],['piston','进气歧管','进气歧管'],['edrive','电机主壳','电机主壳'],
  ['drone','机身下壳','机身下壳'],['station','太阳翼','太阳电池板'],
  ['submarine','耐压舱','耐压舱球壳'],['turbofan','尾喷管','尾喷管']
 ]
 for(const width of [1310,390])for(const [id,label,name] of checks){
  await page.setViewportSize({width,height:864})
  await page.goto(new URL('../dist/lab.html#'+id,import.meta.url).href)
  const canvas=q('#labVisual[data-ready="'+id+'"] canvas').first()
  await canvas.waitFor()
  await paint()
  const turn=async sign=>{
   for(let i=0;i<2;i++){
    const [x,y]=await canvas.evaluate((node,sign)=>{
     const r=node.getBoundingClientRect(),x=r.x+r.width/2-98*sign
     for(const f of [.5,.38,.62,.27,.7]){
      const y=r.y+r.height*f
      if(document.elementFromPoint(x,y)===node)return [x,y]
     }
     throw Error('画布被遮挡')
    },sign)
    await page.mouse.move(x,y);await page.mouse.down()
    await page.mouse.move(x+196*sign,y-35*sign,{steps:3})
    await page.mouse.up()
    await paint()
   }
  }
  const initial=await labels()
  assert(initial.length>=2,id)
  await turn(1)
  const back=await labels()
  assert(back.includes(label)&&back.length>=3,id+' '+width+' '+back)
  if(id==='watch')assert(back.includes('后盖')&&!back.some(s=>s.endsWith('针')))
  if(process.env.REVIEW_STUDIO)await q('#labVisual').screenshot({path:'.cache/back-'+id+'-'+width+'.png'})
  await turn(-1)
  assert.deepEqual(await labels(),initial,id+' 转回正面')
  await turn(1)
  await q('#callouts').getByText(label,{exact:true}).click({timeout:5000})
  assert.equal(await q('#readPart h1').evaluate(h=>h.firstChild.textContent),name)
  await q('#cancelPart').click()
  await paint()
  assert.deepEqual(await labels(),initial,id+' 返回整机')
  console.log(id,width,'正反面标签与选件通过')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
console.log('空间站',frames,'个视角，太阳翼最大归一化坐标',edge)
