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
 // With the head removed, trace both sides of each joint. The pivot
 // meets the top plate and the saddle without relying on the hidden shell.
 const mounts=optic.children.filter(o=>o.isMesh&&!o.material.transparent&&!packets.includes(o))
 const tube=optic.children.find(o=>o.material?.transparent&&bounds(o).min.y>.77&&bounds(o).max.y>2)
 const cast=(objects,p,d)=>new T.Raycaster(p,d).intersectObjects(objects,false)[0]?.point
 const rear=new T.Vector3(0,0,-1),front=new T.Vector3(0,0,1)
 for(const dx of [-.2,0,.2])for(const y of [1.132,1.193,1.254]){
  const a=cast(support,new T.Vector3(x+dx,y,-.3),rear)
  const b=cast(mounts,new T.Vector3(x+dx,y,-.7),front)
  near(a.z,-.573);near(b.z,a.z)
 }
 for(let i=0;i<12;i++){
  const angle=i*Math.PI/6,u=x+.109*Math.cos(angle),z=turret.position.z+.109*Math.sin(angle)
  const pivotBase=vertical(mounts,u,.75,z,.1)[0]
  const pivotTop=vertical(mounts,u,1.17,z,-.1)[0]
  near(pivotBase,vertical(plates,u,.8,z,-.1)[0])
  near(pivotTop,vertical(mounts,u,1,z,.2)[0])
  near(pivotTop-pivotBase,.3475)
 }
 // The back half of the barrel seats on all 48 facet midpoints. The
 // front remains open so the moving light is visible through the cutaway.
 const centre=new T.Vector3(x,1.193,0)
 for(let i=-24;i<24;i++){
  const angle=(i+.5)*Math.PI/48,d=new T.Vector3(Math.sin(angle),0,-Math.cos(angle))
  const seat=cast(mounts,centre,d)
  const wall=cast([tube],centre.clone().addScaledVector(d,.4),d.clone().negate())
  near(seat.distanceTo(wall),0)
  assert.equal(cast(mounts,centre,d.clone().negate()),undefined)
 }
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

// Record the actual eyepiece canvas commands. Check the field boundary in
// integer specimen units independently of the drawing's pixel conversion.
let field,views=0,labels=0,leaders=0,clearance=Infinity
function canvas(){
 const ctx={
  ticks:[],numbers:[],guides:[],
  beginPath(){this.start=null},clip(){},stroke(){},strokeText(){},
  createRadialGradient(){return {addColorStop(){}}},
  arc(x,y,r){
   if(!this.start){field=this;this.radius=r}
   else this.start.curved=true
  },
  moveTo(x,y){this.start={x,y}},
  lineTo(x,y){if(this.start?.curved)this.guides.push({from:this.start.x,x,y})},
  fillRect(x,y,w,h){if(w===2||w===6)this.ticks.push({x:x+w/2,w,end:y+h})},
  fillText(str,x,y,width){
   if(this===field&&/^-?\d+$/.test(str)){
    assert.equal(this.textBaseline,'middle')
    assert.equal(this.textAlign,'center')
    this.numbers.push({value:Number(str),x,y,width})
   }
  }
 }
 return {getContext:()=>ctx}
}
const savedDocument=globalThis.document
try{
 globalThis.document={createElement:canvas}
 for(const [index,mag] of mags.entries())for(let step=50;step<=200;step+=50)for(let shift=-100;shift<=100;shift+=25){
  const k=makeKit()
  field=null
  const model=microscope.build(k,[index,step,shift])
  model.setView(2);model.update(0)
  const {radius:r,ticks,numbers,guides}=field
  const expected=[]
  for(let n=60;n>=-60;n--){
   const offset=(n*step+shift)*mag
   if(Math.abs(offset)<=9000)expected.push({n,x:r-r*offset/9000})
  }
  assert.equal(ticks.length,expected.length)
  const major=[]
  for(const [i,{x,n}] of expected.entries()){
   near(ticks[i].x,x)
   assert.equal(ticks[i].w,n?2:6)
   if(n%5===0)major.push({x,n,end:ticks[i].end})
  }
  assert.deepEqual(numbers.map(a=>a.value),major.map(a=>a.n))
  for(const [j,{x,y,width}] of numbers.entries()){
   const mark=major[j]
   const gap=r-Math.hypot(Math.abs(x-r)+width/2,Math.abs(y-r)+14)
   assert(gap>=7.99,'目镜数字被圆边裁切 '+[mag,step,shift,mark.n])
   clearance=Math.min(clearance,gap)
   if(y>r){
    near(x,mark.x)
    assert(y-14>mark.end)
   }else{
    const guide=guides.find(g=>Math.abs(g.from-mark.x)<1e-6)
    assert(guide&&Math.abs(guide.x-x)<=width/2+5)
    near(guide.y,y)
    leaders++
   }
   for(const other of numbers.slice(0,j)){
    assert(Math.abs(x-other.x)>(width+other.width)/2||Math.abs(y-other.y)>28)
   }
   labels++
  }
  dispose(k.root);views++
 }
}finally{
 if(savedDocument===undefined)delete globalThis.document
 else globalThis.document=savedDocument
}
assert.equal(views,108)
console.log('目镜读数',{views,labels,leaders,clearance})
