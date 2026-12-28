import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/reflectionbench.js'
import {Museum} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,tol=3e-7)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
const position=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
const rad=Math.PI/180,vector=a=>new T.Vector3(Math.sin(a*rad),Math.cos(a*rad),0)
const degrees=v=>Math.atan2(v.x,v.y)/rad
const sources=[10,15,20,25,30,35,40,45,50,55,60],turns=[-10,-5,0,5,10]
const targets=[0,10,20,30,40,50,60,70,80],widths=[5,10,15]
const direction=a=>a?(a<0?'左偏 ':'右偏 ')+Math.abs(a)+'°':'0°'
const options=lab.slots.map(s=>s.options)
assert.deepEqual(options[0],['关','开'])
assert.deepEqual(options[1],sources.map(n=>'左偏 '+n+'°'))
assert.deepEqual(options[2].map(parseFloat),turns)
assert.deepEqual(options[3],targets.map(direction))
assert.deepEqual(options[4].map(parseFloat),widths)
assert(!lab.clockScale)
assert.deepEqual(lab.presets.at(-1),{name:'空台',values:[0,0,0,0,0]})

// Compute the outgoing direction by reflecting the velocity vector in
// the plane of the mirror. Test the target by the dot product alone.
function reference([on,i,j,k,l]){
 const normal=vector(turns[j]),incident=vector(-sources[i]).negate()
 const reflected=incident.clone().reflect(normal),target=vector(targets[k])
 const bearing=Math.round(degrees(reflected))
 const angle=Math.round(incident.clone().negate().angleTo(normal)/rad)
 const error=Math.round(target.angleTo(reflected)/rad)*Math.sign(bearing-targets[k])
 const gap=target.dot(reflected)-Math.cos(widths[l]*rad)
 const result=!on?'光源已关':!error?'正中靶心':Math.abs(gap)<1e-12?'命中靶边':gap>0?'命中靶面':'没有命中'
 return {normal,incident,reflected,bearing,angle,error,result}
}
const layouts=new Map(),results=new Map()
const remember=v=>layouts.set(v.join(),v)
for(const {values} of lab.presets)remember(values)
let cases=0,frames=0,picks=0
for(const on of [0,1])for(const i of sources.keys())for(const j of turns.keys()){
 for(const k of targets.keys())for(const l of widths.keys()){
  const v=[on,i,j,k,l],{angle,bearing,error,result}=reference(v)
  const {readings,headline,detail}=lab.solve(v)
  assert.equal(headline,result,v.join())
  results.set(result,(results.get(result)||0)+1)
  if(!on){
   assert.deepEqual(readings.map(r=>r[1]),Array(4).fill('—'))
  }else{
   assert.deepEqual(readings,[['入射角',angle+'°'],['反射角',angle+'°'],
    ['反射方位',bearing?direction(bearing):'竖直向上'],['偏离靶心',direction(error)]],v.join())
   assert(detail.includes(angle?'夹角为 '+2*angle+'°':'原路返回'))
  }
  if(on&&k===(i+2*j)%9&&l===(i+j)%3)remember(v)
  cases++
 }
}
assert.equal(cases,2970)
assert.equal(results.get('光源已关'),1485)
assert.equal(results.size,5)
remember([1,10,4,8,2]) // target extends beyond horizontal
remember([1,0,0,0,2]) // return through the light source
remember([1,1,0,0,0]) // left edge
remember([0,10,4,8,2])

const cameras=[new T.OrthographicCamera(-1,1,1,-1,.04,98),new T.PerspectiveCamera(30,1.6,.04,98)]
for(const [j,camera] of cameras.entries()){
 Museum.prototype.aim.call({camera,dimensions:[960,600],yaw:j*.1,pitch:j*.1,lab:true,
  distance:16,focus:new T.Vector3(),scale:1,config:{width:9.3,height:5.7}})
}
const ray=new T.Raycaster()
function checkPick(root,point,slot,value,drag=false){
 for(const camera of cameras){
  const p=point.clone().project(camera)
  assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1)
  ray.setFromCamera(p,camera)
  let o=ray.intersectObjects(root.children,true)[0]?.object
  while(o&&o.userData.slot===undefined)o=o.parent
  assert.equal(o?.userData.slot,slot,'点选槽位 '+o?.name)
  if(value!==undefined)assert.equal(o.userData.value,value)
  if(drag)assert(o.userData.slide)
  picks++
 }
}

// Check actual surface vertices against the optical plane. A box in
// world coordinates alone cannot detect a beam crossing a tilted mirror.
function checkPath(rayGroup,axis,normal,origin,bound){
 let max=0
 const v=new T.Vector3()
 rayGroup.traverse(o=>{
  if(!o.isMesh)return
  const points=o.geometry.attributes.position
  for(let n=0;n<points.count;n++){
   v.fromBufferAttribute(points,n).applyMatrix4(o.matrixWorld).sub(origin)
   const along=v.dot(axis)
   assert(v.dot(normal)>=-1e-7,'光束穿进镜面')
   assert(along>=-1e-7&&along<=bound+1e-6)
   assert(Math.abs(v.x*axis.y-v.y*axis.x)<.086)
   max=Math.max(max,along)
  }
 })
 near(max,bound)
}

for(const v of layouts.values()){
 const [on,i,j,k,l]=v,{normal,incident,reflected,bearing}=reference(v)
 const {root,duration,update,stops}=lab.create(v)
 const get=name=>root.getObjectByName(name),pos=name=>position(get(name)),box=name=>bounds(get(name))
 root.updateMatrixWorld(true)
 assert.equal(duration,on?6:0)
 for(const [s,slot] of lab.slots.entries())checkPick(root,pos(slot.name),s)
 checkPick(root,pos('灯开关'),0,1-on)
 for(const n of sources.keys())checkPick(root,pos('方位键'+n),1,n)
 for(const [n,angle] of targets.entries())checkPick(root,pos('靶心键'+angle),3,n)
 for(const n of widths.keys())checkPick(root,pos('半角键'+n),4,n)
 assert.equal(stops.length,turns.length)
 near(pos('转镜手柄').distanceTo(stops[j]),0)
 checkPick(root,stops[j],2,undefined,true)
 for(let n=1;n<stops.length;n++)assert(stops[n].y<stops[n-1].y)
 const deck=box('底座'),board=box('背板')
 near(deck.max.y,board.min.y)
 const shaft=box('镜面转轴'),bush=box('镜轴衬套'),hub=pos('镜面转轴')
 near(shaft.max.z,box('前轴承').min.z)
 near(shaft.min.z,box('后轴盖').max.z)
 near(bush.min.z,board.min.z)
 near(bush.max.z,board.max.z)
 near(box('后轴座圈').max.z,board.min.z)
 for(const name of ['前轴承','后轴盖','镜轴衬套','后轴座圈','入射点']){
  near(pos(name).setZ(hub.z).distanceTo(hub),0)
 }
 for(const name of ['镜面转轴','后轴盖']){
  const along=new T.Vector3(1,0,0).transformDirection(get(name).matrixWorld)
  near(along.distanceTo(vector(turns[j]+90)),0)
 }
 // Probe the actual bore, bush and rotating shaft, including intermediate
 // facets where comparing bounding boxes would miss interference.
 for(const sign of [-1,1]){
  const axial=new T.Raycaster(hub.clone().setZ(sign),new T.Vector3(0,0,-sign))
  assert.equal(axial.intersectObject(get('背板')).length,0)
  axial.ray.origin.x+=.17
  near(axial.intersectObject(get('背板'))[0].point.z,sign>0?board.max.z:board.min.z)
 }
 for(let n=0;n<13;n++){
  const side=vector(360*n/13+.7)
  const outer=new T.Raycaster(hub.clone(),side)
  const inner=new T.Raycaster(hub.clone().addScaledVector(side,.5),side.clone().negate())
  const inside=name=>outer.intersectObject(get(name))[0].distance
  const outside=name=>.5-inner.intersectObject(get(name))[0].distance
  near(inside('背板'),outside('镜轴衬套'))
  near(inside('镜轴衬套')-outside('镜面转轴'),.003,.0001)
  outer.ray.origin.z=inner.ray.origin.z=board.min.z-.013
  assert(inside('后轴座圈')-outside('后轴盖')>.0048)
 }
 for(const part of ['方位尺','平面镜','量角尺','光源头','灯轨','转镜手柄']){
  assert(box(part).min.y>deck.max.y,part+'与底座相交')
 }
 assert(box('光源面板').max.x<box('方位尺').min.x)
 assert(box('调镜板').max.x<box('光源头').min.x)
 assert(box('镜面').max.z>box('镜托').max.z)
 const origin=pos('入射点'),start=pos('光源点')
 const angle=name=>degrees(pos(name).sub(origin))
 const mirror=get('镜面'),facePoint=mirror.worldToLocal(origin.clone())
 near(facePoint.y,mirror.geometry.parameters.height/2)
 near(facePoint.x,0)
 assert(Math.abs(facePoint.z)<mirror.geometry.parameters.depth/2)
 const rotated=new T.Vector3(0,1,0).transformDirection(mirror.matrixWorld)
 near(rotated.distanceTo(normal),0)
 near(angle('法线端'),turns[j])
 near(angle('光源点'),-sources[i])
 near(angle('靶心'),targets[k])
 near(angle('靶左边'),targets[k]-widths[l])
 near(angle('靶右边'),targets[k]+widths[l])
 near(start.distanceTo(origin),2.4)
 near(pos('靶心').distanceTo(origin),3.6)
 for(let a=-90;a<=90;a+=5)near(angle('角刻'+a),a+turns[j])
 for(let a=-15;a<=95;a+=5)near(angle('方位刻'+a),a)
 for(const name of ['入射光','反射光','光点','落点'])assert.equal(!!get(name),!!on)
 if(!on){dispose(root);continue}
 near(angle('落点'),bearing)
 near(pos('落点').distanceTo(origin),3.6)
 checkPath(get('入射光'),incident.clone().negate(),normal,origin,2.4)
 checkPath(get('反射光'),reflected,normal,origin,3.6)
 assert(box('光源头').max.z<box('反射光').min.z)
 assert(box('光点').min.z>box('镜面').max.z)
 // The arrows must point in the actual propagation direction.
 for(const [label,dir] of [['入射箭头',incident],['反射箭头',reflected]]){
  const arrow=get(label),vertices=arrow.geometry.attributes.position
  let max=-Infinity
  for(let n=0;n<vertices.count;n++){
   const v=new T.Vector3().fromBufferAttribute(vertices,n).applyMatrix4(arrow.matrixWorld)
   max=Math.max(max,v.sub(position(arrow)).dot(dir))
  }
  near(max,0)
 }
 for(const fraction of [-.5,0,.2,.39,.4,.41,.7,1,2,.67,.1,0]){
  const travelled=6*Math.max(0,Math.min(1,fraction))
  const expected=start.clone().addScaledVector(incident,Math.min(2.4,travelled))
   .addScaledVector(reflected,Math.max(0,travelled-2.4))
  update(fraction*duration)
  near(pos('光点').distanceTo(expected),0)
  frames++
 }
 dispose(root)
}
console.log('平面镜反射台通过',cases,'组',Object.fromEntries(results),layouts.size,'套模型、',frames,'帧光路、',picks,'次点选。')
