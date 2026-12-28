import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {microscope} from '../src/instrument-microscope.js'

const bounds=o=>new T.Box3().setFromObject(o,true)
const near=(a,b)=>assert.ok(Math.abs(a-b)<2e-6,a+' ≠ '+b)
const vertical=(objects,x,y,z,h)=>new T.Raycaster(
 new T.Vector3(x,y,z),new T.Vector3(0,Math.sign(h),0),0,Math.abs(h)
).intersectObjects(objects,false).map(hit=>hit.point.y)
let scenes=0,frames=0,rays=0
const mags=[4,10,40],gaps=[.338,.184,.042]
for(const [index,mag] of mags.entries())for(const period of [50,200])for(const shift of [-100,0,100]){
 const k=makeKit(),model=microscope.build(k,[index,period,shift])
 const find=name=>k.root.getObjectByName(name)
 const tick=t=>{model.update(t);k.root.updateMatrixWorld(true);frames++}
 const slide=find('specimen'),optic=find('transmission'),turret=find('nosepiece')
 const selected=find('objective-'+mag),ray=find('objective-light'),probe=find('field-probe')
 model.setView(0);tick(0)
 const origin=selected.getWorldPosition(new T.Vector3()),x=origin.x
 near(x,-1.33);near(origin.z,0)
 const top=bounds(slide).max.y,nose=bounds(selected).min.y
 near(nose-top,gaps[index])
 const [base,cover]=slide.children.filter(o=>o.material?.transparent).map(bounds).sort((a,b)=>a.min.y-b.min.y)
 near(base.max.y,cover.min.y)
 for(const o of slide.children)if(o.isMesh&&!o.material.transparent)near(bounds(o).min.y,cover.max.y)
 const support=k.root.children.filter(o=>o.isMesh&&!o.material.transparent&&o!==ray)
 for(const d of [-1,1]){
  // Probe inside each bare glass end toward the spring above and the rail below.
  const u=x+d*.69
  assert.ok(u>base.min.x&&u<base.max.x&&(u<cover.min.x||u>cover.max.x))
  near(vertical(support,u,slide.position.y,.079,.1)[0],base.max.y)
  near(vertical(support,u,slide.position.y,.079,-.1)[0],base.min.y)
 }
 const plates=turret.children.filter(o=>o.isMesh)
 for(const n of mags){
  const barrel=find('objective-'+n),p=barrel.getWorldPosition(new T.Vector3())
  // All three sockets are open through both plates, with material at the rim.
  near(Math.hypot(p.x-turret.position.x,p.z-turret.position.z),.454)
  const rim=vertical(plates,p.x+.192,.55,p.z,.25)
  near(rim[0],bounds(barrel).max.y);near(rim[1],.6325)
  for(const dx of [-.154,0,.154])assert.deepEqual(vertical(plates,p.x+dx,.55,p.z,.25),[])
 }
 const start=ray.position.clone()
 for(const t of [0,Math.PI/4.2,2*Math.PI/4.2,11.61]){
  tick(t)
  const spot=bounds(ray)
  assert.ok(spot.min.y>top&&spot.max.y<nose)
  near(ray.position.y,top+gaps[index]*(.5-.216*Math.cos(4.2*t)))
  near(probe.position.x,-2*1.115*shift*mag/18000)
 }
 model.setView(3);tick(0)
 assert.ok(optic.visible&&!selected.visible&&!ray.visible)
 const cuts=optic.children.filter(o=>o.geometry?.type==='LatheGeometry'&&o.material.transparent)
  .map(bounds).sort((a,b)=>a.min.y-b.min.y)
 near(cuts[0].min.y,nose);near(cuts[0].max.y,bounds(selected).max.y)
 near(cuts[1].min.y,.7755)
 const packets=optic.children.filter(o=>o.geometry?.type==='SphereGeometry')
 assert.equal(packets.length,7)
 // Exclude moving light markers and the specimen's own engraved markings.
 const hardware=[]
 k.root.traverseVisible(o=>{
  if(o.isMesh&&!o.material.transparent&&!packets.includes(o)&&o.parent!==slide)hardware.push(o)
 })
 for(const dx of [-.15,-.03,0,.03,.15]){
  assert.deepEqual(vertical(hardware,x+dx,-1.44,0,3.753),[])
  rays++
 }
 const walls=vertical(hardware,x+.212,-1.4,.011,.66)
 for(const y of [-1.298,-1.257,-1.202,-1.116,-.9345,-.806])assert.ok(walls.some(v=>Math.abs(v-y)<2e-6))
 for(const t of [.28,1.161,1/.345,12]){
  tick(t)
  for(const [i,light] of packets.entries()){
   const p=light.getWorldPosition(new T.Vector3())
   near(p.x,x);near(p.z,0);near(p.y,-1.44+3.65*((t*.345+i/7)%1))
  }
 }
 model.setView(0);tick(0)
 assert.ok(!optic.visible&&selected.visible&&ray.visible)
 near(ray.position.distanceTo(start),0);near(bounds(selected).min.y,nose)
 dispose(k.root);scenes++
}
console.log('instrument-microscope', {scenes,frames,rays,gaps})
