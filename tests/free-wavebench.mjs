import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,trace} from '../src/free/wavebench.js'
import {dispose} from '../src/primitives.js'
import {Museum,visibleLineage} from '../src/museum.js'

const near=(a,b,e=2e-7)=>assert(Math.abs(a-b)<e,a+' ≠ '+b)
const world=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
const settings=[
 ['未连接','固定端','自由端','无反射'],[1,1.5,2,2.5,3,4],[1,2,3,4],[1,2,3,4,5],[4,5,6,7,8,8.5,9,9.5,10]
]
assert.equal(lab.title,'行波与反射')
assert.equal(lab.clockScale,undefined)
assert.deepEqual(lab.slots.map(s=>s.name),['右端边界','波速','脉冲全宽','振幅','测点'])
for(const [i,{options}] of lab.slots.entries()){
 assert.deepEqual(i?options.map(n=>parseFloat(n)):options,settings[i])
}
const [a,b]=lab.presets
assert.deepEqual(a.values.slice(1),b.values.slice(1))
assert.equal(a.values[0],1)
assert.equal(b.values[0],2)
assert(a.values[4]>0&&a.values[4]+1<settings[4].length)
assert.deepEqual(lab.presets.at(-1).values,[0,0,0,0,0])
assert.match(lab.source[1],/^https:\/\/openstax.org\//)

// Independent construction from travel times. The return pulse starts its
// journey at the wall after 8/v, then travels the remaining 10-x metres.
function reference(values){
 const [,v,width,amplitude,x]=values.map((i,j)=>settings[j][i])
 const end=values[0],reflection=end===1?-1:end===2?1:0
 const hit=8/v,first=(x-2)/v,back=hit+(10-x)/v,span=width/v
 function pulse(delay){
  if(!end||Math.abs(delay)>=span/2)return 0
  return .5*amplitude*(1+Math.cos(2*Math.PI*delay/span))
 }
 function y(t,location=x){
  return pulse(t-(location-2)/v)+reflection*pulse(t-hit-(10-location)/v)
 }
 const total=end?hit*2:0
 return {end,first,back,span,total,reflection,amplitude,x,y}
}
let solved=0,idle=0,picks=0,frames=0
const show=(n,unit=' s')=>Math.round(n*1000)/1000+unit
function verify(values){
 const {end,first,back,span,total,reflection,amplitude,y}=reference(values)
 const {readings,headline,detail}=lab.solve(values)
 assert.deepEqual(readings,[
  ['入射中心到时',end?show(first):'—'],
  ['反射中心到时',reflection?show(back):'—'],
  ['单脉冲时宽',end?show(span):'—'],
  ['反射中心到时位移',reflection?show(y(back),' cm'):'—']
 ],String(values))
 if(!end){idle++;assert.equal(headline,'等待连接右端')}
 else{
  assert(detail.includes(show(total/2)))
  if(reflection){
   assert(detail.includes(show(back-first)))
   assert(detail.includes(back-first<span-1e-9?'有重叠':'没有非零位移重叠'))
  }else assert.match(detail,/只记录一次/)
 }
 const middle=trace(values,.5)
 near(middle.time,total)
 near(middle.at(10,total/2),end?(1+reflection)*amplitude:0)
 if(end===1)for(let i=0;i<=20;i++)near(middle.at(i/2,total/2),0)
 if(end===2)near(middle.at(9.99,total/2),middle.at(10.01,total/2))
 for(const p of [0,.123,.435,.5,.506,.56,1]){
  const actual=trace(values,p)
  near(actual.t,p*total)
  near(actual.y,y(p*total))
  if(end===1)near(actual.at(10,actual.t),0)
 }
 solved++
}
function combinations(prefix=[]){
 if(prefix.length===settings.length)return verify(prefix)
 for(const i of settings[prefix.length].keys())combinations([...prefix,i])
}
combinations()
assert.deepEqual([solved,idle],[4320,1080])

function camera(yaw,pitch,ortho=false){
 const camera=ortho?new T.OrthographicCamera(-1,1,1,-1,.04,98):new T.PerspectiveCamera(30,1.6,.04,98)
 Museum.prototype.aim.call({camera,yaw,pitch,dimensions:[960,600],lab:true,scale:1,distance:16,
  focus:new T.Vector3(),config:{width:9.3,height:5.7}})
 return camera
}
const initial=camera(.1,.085),front=camera(0,0,true),top=camera(0,1.56)
function pick(root,node,slot,index,slide=false){
 const ray=new T.Raycaster()
 for(const view of slide?[initial,front,top]:[initial,front]){
  const q=world(node).project(view)
  assert(Math.max(Math.abs(q.x),Math.abs(q.y))<1,node.name+' 在视野外')
  ray.setFromCamera(q,view)
  let hit=ray.intersectObject(root,true).find(h=>visibleLineage(h.object))?.object
  while(hit&&hit.userData.slot===undefined)hit=hit.parent
  assert.equal(hit?.userData.slot,slot,node.name+' 点到 '+hit?.name)
  assert.equal(hit.userData.value,index,node.name+' 点到 '+hit.name)
  assert.equal(!!hit.userData.slide,slide,node.name)
  picks++
 }
}
function controls(root,get,stops,values){
 const knob=get('slider-wavebench-测点')
 near(bounds(knob).min.z,bounds(get('测点轨')).max.z)
 near(world(knob).distanceTo(stops[values[4]]),0)
 assert.equal(stops.length,settings[4].length)
 pick(root,knob,4,undefined,true)
 for(const [i,row] of settings.entries())for(const [j,number] of row.entries()){
  const key=get(i===4?'测点档'+j:lab.slots[i].name+'键'+j)
  pick(root,key,i,j)
  if(i===4){
   near(stops[j].x,world(key).x)
   near(stops[j].x-stops[0].x,.845*(number-4))
   near(stops[j].z,stops[0].z)
   near(stops[j].y,stops[0].y)
  }
 }
}

// Reconstruct the centreline from opposite vertices of each 8-sided tube.
function graph(node,yAt,endX){
 const {attributes,drawRange}=node.geometry,positions=attributes.position
 const last=drawRange.count/48
 assert(Number.isInteger(last)&&last*8<positions.count)
 assert.equal(node.visible,last>0)
 let previous=-4
 for(let i=0;i<=last;i++){
  const start=8*i
  const x=positions.getX(start),y=(positions.getY(start)+positions.getY(start+4))/2
  assert(x>=previous)
  near(y,yAt(x),1.5e-6)
  near(positions.getZ(start),.15)
  previous=x
 }
 near(previous,endX)
}
const layouts=lab.presets.map(p=>p.values)
for(let i=0;i<9;i++)layouts.push([1+i%3,i%6,i%4,i%5,i])
layouts.push([0,5,3,4,8],[1,5,3,4,8],[2,0,3,4,8],[2,5,0,4,8],[3,0,0,0,8])
layouts.push([3,5,0,4,8])
for(const values of layouts){
 const {end,x,y,total,first,back,reflection,span}=reference(values)
 const {root,duration,update,stops}=lab.create(values)
 const get=name=>{const o=root.getObjectByName(name);assert(o,name);return o}
 near(duration,2*total)
 root.updateMatrixWorld(true)
 controls(root,get,stops,values)
 const box=bounds(root)
 for(const camera of [initial,front]){
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
   const screen=new T.Vector3(x,y,z).project(camera)
   assert(Math.max(Math.abs(screen.x),Math.abs(screen.y))<1,'机身超出画面')
  }
 }
 root.traverse(o=>{
  if(o.isMesh)assert(o.geometry.attributes.position.array.every(Number.isFinite),o.name)
 })
 near(world(get('绳平衡线')).y,1.14)
 near(world(get('记录平衡线')).y,-.78)
 if(!end){
  update(200)
  assert.equal(duration,0)
  assert(!root.getObjectByName('测点')&&!root.getObjectByName('位移记录'))
  dispose(root)
  continue
 }
 const probe=get('测点'),pen=get('记录点'),string=get('绳形'),history=get('位移记录')
 const forward=get('入射方向'),reflected=get('反射方向')
 const orientation=o=>new T.Vector3(1,0,0).applyQuaternion(o.quaternion).x
 near(orientation(forward),1)
 near(orientation(reflected),-1)
 let snapshot
 for(const value of [-1,0,.137,first/total,.485,.5,.53125,back/total,.821,1,2,.137,0]){
  update(duration*value)
  root.updateMatrixWorld(true)
  root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite),o.name))
  const f=Math.max(0,Math.min(1,value)),time=f*total
  near(world(probe).x,-3.48+.5*x)
  near(world(probe).y,1.14+.072*y(time))
  near(world(pen).x,-3.48+5*f)
  near(world(pen).y,-.78+.06*y(time))
  near(world(get('右端标记')).y,1.14+.072*y(time,10))
  assert.equal(forward.visible,time<total/2+span/2-1e-9)
  assert.equal(reflected.visible,!!reflection&&time>total/2-span/2+1e-9)
  graph(string,u=>1.14+.072*y(time,(u+3.48)*2),1.52)
  graph(history,u=>-.78+.06*y(total*(u+3.48)/5),-3.48+5*f)
  if(f>0){
   // Sight along the trace just inside each end. Both ends must close
   // at the current sample, including after a backwards time jump.
   for(const [x0,y0,side] of [[-3.48,-.78,-1],[world(pen).x,world(pen).y,1]]){
    const ray=new T.Raycaster(new T.Vector3(x0+side*.002,y0+.004,.156),new T.Vector3(-side,0,0))
    const stop=ray.intersectObject(history)[0]
    assert(stop,'位移记录端面未封口')
    near(stop.distance,.002)
   }
  }
  if(end===1){
   const rings=string.geometry.attributes.position
   for(let i=rings.count-8;i<rings.count;i++){
    const ray=new T.Raycaster(new T.Vector3(rings.getX(i),rings.getY(i),0),new T.Vector3(0,0,1))
    const contacts=ray.intersectObject(get('右端标记'))
    assert(contacts.some(h=>h.distance<rings.getZ(i))&&contacts.some(h=>h.distance>rings.getZ(i)),'绳端露出固定夹')
   }
  }
  if(end===3){
   // The continuation must fit the actual end section on a steep flank
   // as well as on the flat line. Sample both sides of its upper edge.
   const rings=string.geometry.attributes.position,center=world(get('右端标记'))
   const radius=rings.getY(rings.count-8)-center.y
   for(const scale of [.94,1.06]){
    const origin=center.clone().add(new T.Vector3(-.002,radius*scale,.001))
    const ray=new T.Raycaster(origin,new T.Vector3(1,0,0),0,.003)
    assert.equal(ray.intersectObject(get('右端标记')).length>0,scale<1,'无反射端截面脱节')
   }
  }
  assert(bounds(get('测点定位线')).max.z<bounds(string).min.z)
  assert(bounds(string).max.z<bounds(probe).min.z)
  assert(bounds(history).max.z<bounds(pen).min.z)
  if(end===2){
   const b=bounds(get('滑环'))
   assert(b.min.y>1.14-.832&&b.max.y<1.14+.832)
  }
  if(value===.137){
   const points=[string,history].map(o=>o.geometry.attributes.position.array.slice())
   if(snapshot)assert.deepEqual(points,snapshot)
   else snapshot=points
  }
  frames++
 }
 dispose(root)
}
console.log('行波与反射通过', {solved,idle,layouts:layouts.length,picks,frames})
