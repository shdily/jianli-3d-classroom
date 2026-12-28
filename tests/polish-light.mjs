import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {dispose} from '../src/primitives.js'
import {lab as shadow} from '../src/free/shadow.js'
import {lab as rgb} from '../src/free/rgb.js'
import {lab as reflection} from '../src/free/reflectionbench.js'
import {lab as bending} from '../src/free/bending.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const both=[-1,1]
const world=o=>o.getWorldPosition(new Vector3())
const local=(o,parent)=>parent.worldToLocal(world(o))
const names=(o,name)=>o.getObjectsByProperty('name',name)
// Transform actual vertices back into the rail, fork or dial coordinates.
function vertices(part,frame){
 const inv=new Matrix4().copy(frame.matrixWorld).invert(),v=[]
 part.traverse(o=>{
  if(!o.isMesh)return
  const t=new Matrix4().multiplyMatrices(inv,o.matrixWorld),p=o.geometry.attributes.position
  for(let i=0;i<p.count;i++)v.push(new Vector3().fromBufferAttribute(p,i).applyMatrix4(t))
 })
 return v
}
const bounds=(part,frame)=>new Box3().setFromPoints(vertices(part,frame))
let frames=0,models=0
function run(lab,values,inspect){
 const model=lab.create(values),{root}=model
 try{
  root.updateMatrixWorld(true)
  const get=name=>root.getObjectByName(name)
  const cycle=(duration,points,check)=>{
   const state=()=>points.flatMap(o=>[...o.position.toArray(),...o.scale.toArray(),o.visible])
   const start=state()
   for(let step=0;step<=60;step++){
    model.update(duration*step/60)
    root.updateMatrixWorld(true)
    check(step/60)
    frames++
   }
   model.update(0)
   root.updateMatrixWorld(true)
   assert.deepEqual(state(),start)
  }
  inspect(root,get,cycle)
  models++
 }finally{dispose(root)}
}

function theater(root,get,cycle){
 const rails=names(root,'底座钢轨').map(o=>bounds(o,root))
 assert.equal(rails.length,2)
 const shoes=names(root,'滑座导向爪')
 assert.equal(shoes.length,3)
 for(const shoe of shoes){
  const lip=bounds(shoe,root),bar=bounds(shoe.parent.getObjectByName('滑座横梁'),root)
  near(bar.min.y,lip.max.y)
  for(const rail of rails){
   near(bar.min.y,rail.max.y)
   assert(lip.min.y>rail.min.y)
   const gaps=vertices(shoe,root).map(p=>Math.max(rail.min.z-p.z,p.z-rail.max.z))
   near(Math.min(...gaps),.006)
  }
 }
 const glass=bounds(get('透明片'),root),mask=local(get('遮光轮廓'),root)
 near(glass.min.x,mask.x)
 for(const clip of names(root,'夹片边卡')){
  near(local(clip,root).y,mask.y)
  const v=vertices(clip,root)
  assert(v.every(p=>Math.abs(p.z)>=glass.max.z-1e-6||p.x<=glass.min.x+1e-6||p.x>=glass.max.x-1e-6))
  near(Math.min(...v.map(p=>Math.abs(p.z))),.422)
 }
 const ticks=vertices(get('幕边双面刻度'),get('投影幕'))
 for(const x of both)for(const z of both){
  const ys=new Set(ticks.filter(p=>p.x*x>0&&p.z*z>0).map(p=>p.y.toFixed(4)))
  assert.equal(ys.size,30)
 }
 const dots=names(root,'追光点')
 cycle(2.4,dots,()=>{
  for(const o of dots)if(o.visible&&Math.abs(o.position.x-mask.x)<.1){
   assert(Math.abs(o.position.z)+o.geometry.parameters.radius*o.scale.x<.422)
  }
 })
}

function stage(root,get,cycle){
 for(const color of ['红','绿','蓝']){
  const base=get(color+'灯座'),lamp=get(color+'灯头')
  const ears=names(base,'灯架轴孔'),pivots=names(base,'灯架穿轴')
  assert.equal(ears.length,2)
  for(const [i,ear] of ears.entries()){
   const pin=pivots[i],hub=names(base,'灯头转轴')[i]
   near(world(pin).distanceTo(world(ear)),0)
   near(bounds(pin,base).min.x,bounds(ear,base).min.x)
   near(bounds(pin,base).max.x,bounds(ear,base).max.x)
   near(local(pin,lamp).y,0)
   near(world(pin).distanceTo(world(hub))/root.scale.x,
    (pin.geometry.parameters.height+hub.geometry.parameters.height)/2)
   // The pin fits through a real hole, including at the sloped lamp angles.
   const axis=new Vector3(1,0,0).transformDirection(base.matrixWorld)
   const origin=world(pin).addScaledVector(axis,-.2)
   assert.equal(new Raycaster(origin,axis).intersectObject(ear).length,0)
   for(let j=0;j<24;j++){
    const a=j*Math.PI/12
    const dir=new Vector3(0,Math.sin(a),Math.cos(a)).transformDirection(base.matrixWorld)
    const r=new Raycaster(world(pin),dir).intersectObject(ear)[0].distance/root.scale.x
    assert(r-pin.geometry.parameters.radiusTop>.0025&&r<.053001)
   }
  }
 }
 const dots=names(root,'追光点')
 assert.equal(dots.length,15)
 cycle(2,dots,()=>{
  for(const o of dots){
   const r=o.geometry.parameters.radius*o.scale.x
   assert(o.position.z+r<=get('绿灯头').position.z+1e-7)
   assert(o.position.z-r>=get('幕架').position.z-1e-7)
  }
 })
}

function mirror(root,get,cycle){
 const dial=get('量角尺'),brace=bounds(get('角尺联动架'),dial)
 near(brace.min.z,bounds(get('前轴承'),dial).max.z)
 near(brace.min.z,bounds(get('角尺底'),dial).max.z)
 near(brace.max.z,bounds(get('镜轴座'),dial).min.z)
 near(bounds(get('后轴盖'),dial).max.z,bounds(get('背板'),dial).min.z)
 assert(brace.max.x>1.581&&brace.max.x<bounds(get('角刻90'),dial).min.x)
 assert(bounds(get('角尺联动架'),root).min.y>bounds(get('底座'),root).max.y)
 const face=bounds(get('靶面'),dial)
 for(const key of ['靶左边','靶右边','靶心线'])near(bounds(get(key),dial).min.z,face.max.z)
 const spot=get('光点'),O=world(get('入射点'))
 cycle(6,[spot],p=>{
  const q=p<=.4?world(get('光源点')).lerp(O,p/.4):O.clone().lerp(world(get('落点')),(p-.4)/.6)
  near(world(spot).distanceTo(q),0)
 })
}

function refraction(root,get,cycle){
 const source=get('准直光源'),tube=get('光源筒')
 near(bounds(get('弧轨滑靴'),source).max.z,bounds(get('光源弧托'),source).min.z)
 const contact=vertices(get('光源弧托'),source).filter(v=>v.z>.051)
 assert.equal(new Set(contact.map(v=>Math.round(v.x*1e5))).size,9)
 for(const v of contact)near(Math.hypot(v.x,v.z-tube.position.z),tube.geometry.parameters.radiusTop)
 const tip=bounds(get('出光口'),source).min.y
 const rays=['入射线']
 if(get('反射线')&&source.rotation.z===0){
  rays.push('反射线')
  assert(get('反射线光迹').position.z>get('入射线光迹').position.z)
 }
 const points=rays.flatMap(n=>[get(n+'光点'),get(n+'波头')])
 cycle(7.5,points,()=>{
  for(const o of points)if(o.visible){
   const r=o.geometry.parameters.radius??o.geometry.parameters.outerRadius
   assert(local(o,source).y+r*o.scale.x<=tip+1e-6)
  }
 })
}

const restore=geometryCanvas()
try{
 for(let j=0;j<4;j++){
  run(shadow,[1+j%3,1+j%3,j%3,j,3-j%3],theater)
  run(rgb,[3,2,3,j,j%3,3-j,j,0],stage)
 }
 for(let j=0;j<5;j++)run(reflection,[1,j===0?0:10,j,2*j,j%3],mirror)
 for(const j of bending.slots[2].options.keys())run(bending,[2,0,j,1,1],refraction)
 console.log('shadow rgb reflectionbench bending',models,'assemblies and resets,',frames,'motion frames')
}finally{restore()}
