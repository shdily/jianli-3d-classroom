// Run with node tests/free-orbitbench.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {dispose} from '../src/primitives.js'
import {Museum} from '../src/museum.js'
import {lab,trace} from '../src/free/orbitbench.js'

const tau=2*Math.PI,unit=.225/5000,mu=[0,398600,4902.8,42828.4]
const radii=[0,6371,1737.4,3389.5],velocityScale=[0,1.8,.2,.6]
const fraction=[0,.0625,.125,.25,.5,.75,1]
function near(x,y,tolerance=1e-8){
 if(!(Math.abs(x-y)<=tolerance))assert.fail(x+' ≠ '+y+' ± '+tolerance)
}

// Recover the initial radius from the conic equation and the eccentric
// anomaly from the half-angle formula. Invert the elapsed sector area
// with bisection, then compute speed from specific orbital energy.
function check(values){
 const [body,axis,shape,start,span]=values
 const {readings}=lab.solve(values),gm=mu[body]
 assert.equal(readings.length,4)
 assert(readings.every(([label,value])=>label&&typeof value==='string'&&value.length))
 if(!gm){
  assert(readings.every(([,s])=>s==='—'))
  assert.equal(trace(values).duration,0)
  return
 }
 const a=20000+5000*axis,e=shape/10,f=start*tau/8,b=a*Math.sqrt(1-e**2)
 const r0=a*(1-e**2)/(1+e*Math.cos(f))
 const E0=2*Math.atan2(Math.sqrt(1-e)*Math.sin(f/2),Math.sqrt(1+e)*Math.cos(f/2))
 const period=tau*a*Math.sqrt(a/gm),extent=fraction[span],h=Math.sqrt(gm*a*(1-e**2))
 assert(a*(1-e)>radii[body])
 for(const u of [0,.347,.837,1]){
  const point=trace(values,u),elapsed=period*u*extent
  const goal=h*elapsed/2
  let lo=E0,hi=E0+tau
  for(let j=0;j<52;j++){
   const angle=(lo+hi)/2
   const area=a*b*((angle-E0)-e*(Math.sin(angle)-Math.sin(E0)))/2
   if(area<goal)lo=angle
   else hi=angle
  }
  const E=(lo+hi)/2,r=Math.hypot(a*(Math.cos(E)-e),b*Math.sin(E))
  const v=Math.sqrt(gm*(2/r-1/a))
  near(point.T,period)
  near(point.time,elapsed)
  near(point.duration,extent*32)
  near(point.E,E,1e-12)
  near(point.x,a*(Math.cos(E)-e))
  near(point.y,b*Math.sin(E))
  near(point.r,r)
  near(point.v,v)
  near(Math.hypot(point.vx,point.vy),v)
  near(point.x*point.vy-point.y*point.vx,h)
  near(point.area,goal,4e-6)
  assert(point.nu>=0&&point.nu<360)
  near(point.x,r*Math.cos(point.nu*tau/360))
  near(point.y,r*Math.sin(point.nu*tau/360))
  if(!elapsed||extent*u===1){
   near(point.r,r0)
   near(point.nu,start*45)
   near(point.vx,-gm*Math.sin(f)/h)
   near(point.vy,gm*(e+Math.cos(f))/h)
  }
  if(u===1){
   for(const [i,expected] of [period/3600,r,v,goal/1e6].entries()){
    const [digits,suffix]=readings[i][1].split(' ')
    assert.equal(suffix,['h','km','km/s','Mm²'][i])
    near(Number(digits),expected,.000500001)
   }
  }
 }
}

assert.deepEqual(lab.slots.map(s=>s.options.length),[4,5,7,8,7])
assert(lab.presets.length>=4)
const [first,second]=lab.presets.map(p=>p.values)
assert.deepEqual(first,[1,2,4,0,3])
assert.deepEqual(second,[1,2,4,2,3])
near(trace(first).area,trace(second).area)
assert(trace(second).r-trace(first).r>5000)
let cases=0
function visit(values){
 if(values.length===lab.slots.length){check(values);cases++;return}
 for(const j of lab.slots[values.length].options.keys())visit([...values,j])
}
visit([])
assert.equal(cases,7840)

function camera(yaw,pitch,flat=false){
 const camera=flat?new T.OrthographicCamera(-1,1,1,-1,.04,98):new T.PerspectiveCamera(30,930/570,.04,98)
 Museum.prototype.aim.call({camera,yaw,pitch,dimensions:[930,570],lab:true,scale:1,distance:16,
  focus:new T.Vector3(),config:{width:9.3,height:5.7}})
 return camera
}
const views=[camera(.09,.1),camera(0,0,true),camera(0,1.56)]
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const bounds=o=>new T.Box3().setFromObject(o,true)
function picking(model,values){
 const {root,stops}=model,ray=new T.Raycaster()
 const handle=root.getObjectByName('slider-orbitbench-e')
 assert.equal(stops.length,7)
 assert.deepEqual(handle.userData,{slot:2,slide:true})
 assert.equal(handle.position.distanceTo(stops[values[2]]),0)
 near(bounds(handle).min.z,bounds(root.getObjectByName('偏心率导轨')).max.z,1e-6)
 for(let j=1;j<stops.length;j++)near(stops[j].x-stops[j-1].x,.49)
 for(const [i,camera] of views.entries()){
  function hit(point){
   const {x,y}=point.clone().project(camera)
   assert(Math.abs(x)<1&&Math.abs(y)<1)
   const picked=Museum.prototype.hit.call({ray,camera,k:model},(x+1)/2,(1-y)/2)
   let o=picked[0]?.object
   while(o&&o.userData.slot===undefined)o=o.parent
   return o
  }
  assert.equal(hit(stops[values[2]])===handle,true)
  if(i===2)continue
  for(const slot of [0,1,3,4]){
   const name=lab.slots[slot].name+'键'
   for(const j of lab.slots[slot].options.keys()){
    const button=root.getObjectByName(name+j)
    assert.deepEqual(hit(button.localToWorld(vec(0,0,.14)))?.userData,{slot,value:j})
   }
  }
 }
}

function checkSector(fan,point){
 const {attributes,index,drawRange}=fan.geometry
 const pos=attributes.position
 const n=drawRange.count/3
 assert.equal(fan.visible,point.area>0)
 assert(n<=384)
 if(!point.area){assert.equal(n,0);return}
 const x=pos.getX(0),y=pos.getY(0)
 let total=0
 for(let j=0;j<n;j++){
  const p=index.getX(j*3+1),q=index.getX(j*3+2)
  const area=((pos.getX(p)-x)*(pos.getY(q)-y)-(pos.getX(q)-x)*(pos.getY(p)-y))/2
  assert(area>0)
  total+=area
 }
 near(pos.getX(n+1)-x,point.x*unit,2e-7)
 near(pos.getY(n+1)-y,point.y*unit,2e-7)
 // Chords with eccentric-anomaly steps up to 2π/384 approximate the sector.
 near(total,point.area*unit**2,5e-5*Math.PI*point.a*point.b*unit**2)
}
// Check the actual contact plane, including the two metal end stops in
// the packed scale mesh. The cursor may reach an end tick but never run
// past the track or enter either stop.
function checkPeriodGuide(find){
 const cursor=find('周期游标'),rail=find('周期滑轨')
 const pad=bounds(cursor),bed=bounds(rail)
 near(pad.min.z,bed.max.z,1e-7)
 assert(pad.min.x-bed.min.x>.057&&bed.max.x-pad.max.x>.057)
 const hardware=rail.parent.children.filter(o=>o.isMesh&&o!==cursor&&o!==rail)
 const p=pad.getCenter(vec())
 for(const sign of [-1,1]){
  const ray=new T.Raycaster(p,vec(sign,0,0))
  const hit=ray.intersectObjects(hardware,false)[0]
  assert(hit)
  const edge=sign<0?pad.min.x:pad.max.x
  const clearance=sign*(hit.point.x-edge)
  assert(clearance>.0034)
  near(Math.abs(hit.point.x-bed.getCenter(vec()).x),1.305,1e-6)
 }
}
function frame(model,values,u){
 const {root,duration}=model
 model.update(u*duration)
 root.updateMatrixWorld(true)
 const find=name=>root.getObjectByName(name)
 const globe=find('中心天体球面'),sat=find('卫星标记'),display=find('实时读数')
 checkPeriodGuide(find)
 const [body]=values
 root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
 if(!body){
  assert(!globe&&!sat&&!find('扫过扇面')&&!find('椭圆轨道'))
  assert.deepEqual(display.userData.labels,['—','—','—','—'])
  return
 }
 const point=trace(values,u),focus=find('引力焦点'),plate=find('轨道观测盘')
 const relative=(obj,x=0)=>plate.worldToLocal(obj.localToWorld(vec(x)))
 const mark=relative(sat),origin=relative(focus),arrow=relative(find('速度箭尖'))
 const radius=relative(find('矢径线'),.5),start=relative(find('起始标记'))
 const initial=trace(values,0),vCell=.225/velocityScale[body]
 near(origin.x,point.a*point.e*unit)
 near(origin.y,0)
 near(start.x-origin.x,initial.x*unit)
 near(start.y-origin.y,initial.y*unit)
 near(mark.x-origin.x,point.x*unit)
 near(mark.y-origin.y,point.y*unit)
 near(mark.x,radius.x)
 near(mark.y,radius.y)
 near(arrow.x-mark.x,point.vx*vCell)
 near(arrow.y-mark.y,point.vy*vCell)
 near(find('周期游标').position.x,.307+2.56*(point.time/point.T-.5))
 assert.deepEqual(display.userData.labels,[(point.time/3600).toFixed(3),
  (Math.round(point.nu*10)/10%360).toFixed(1),point.r.toFixed(1),point.v.toFixed(3)])
 checkSector(find('扫过扇面'),point)

 // The velocity arrow and both solar panels lie within a narrow strip
 // about the tangent. Check actual vertices against its supporting line.
 const R=radii[body]*unit
 near(bounds(globe).getSize(vec()).x,2*R,1e-7)
 sat.traverse(o=>{
  const p=o.geometry?.attributes.position
  if(!p)return
  for(let j=0;j<p.count;j++){
   const v=plate.worldToLocal(o.localToWorld(vec().fromBufferAttribute(p,j)))
   assert(Math.hypot(v.x,v.y)<2.06)
   const d=((v.x-origin.x)*point.vy-(v.y-origin.y)*point.vx)/point.v
   assert(d>R)
  }
 })
 assert(bounds(sat).min.z>bounds(find('椭圆轨道')).max.z)
 assert(bounds(find('矢径线')).max.z<bounds(focus).min.z)
 assert(bounds(find('扫过扇面')).max.z<bounds(find('初始方向')).min.z)
}

const layouts=[...lab.presets.map(p=>p.values),[0,0,0,0,0],[0,4,6,7,6],[1,0,6,0,0],
 ...Array.from({length:7},(_,j)=>[1,j%2?4:0,j,7,6]),[2,4,6,1,6],[3,4,6,6,6],[1,4,6,0,6]]
for(const values of layouts){
 const model=lab.create(values),{root}=model
 try{
  near(model.duration,values[0]?32*fraction[values[4]]:0)
  frame(model,values,0)
  const {min,max}=bounds(root)
  assert(min.x> -4.65&&max.x<4.65&&min.y> -2.85&&max.y<2.85)
  assert(bounds(root.getObjectByName('表底')).min.y>bounds(root.getObjectByName('底座')).max.y)
  picking(model,values)
  const vertices=()=>root.getObjectByName('扫过扇面')?.geometry.attributes.position.array.slice()
  frame(model,values,.347)
  const saved=vertices()
  for(const u of [.5,.837,1,1.25,.347])frame(model,values,u)
  assert.deepEqual(vertices(),saved)
  frame(model,values,-.1)
 }finally{dispose(root)}
}
console.log('椭圆轨道实验台通过',cases,'组物理验算和',layouts.length,'套几何、拾取及回拖测试')
