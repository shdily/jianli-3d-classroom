import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/echolab.js'
import {dispose} from '../src/primitives.js'
import {Museum,visibleLineage} from '../src/museum.js'

const near=(a,b,e=2e-7)=>assert(Math.abs(a-b)<e,a+' ≠ '+b)
const unit=(n,u)=>Math.round(n*1000)/1000+' '+u
const settings=[[0,340,1500,1000],[.85,1.7,2.55,3.4,4.25,5.1,5.95,6.8],[1,2,5,10,15,20],[0,1,3,5,10],[0,.34,.85,1.7,2.55,3.4]]
assert.equal(lab.title,'回声测距')
assert(!('clockScale' in lab))
assert.deepEqual(lab.slots.map(s=>s.name),['传播介质','近靶距离','发射脉宽','恢复时间','两靶间距'])
for(const [i,slot] of lab.slots.entries()){
 assert.deepEqual(slot.options.map(txt=>Number(txt.match(/[\d.]+/)?.[0]||0)),settings[i])
}
assert.equal(lab.presets[0].values.filter((v,i)=>v!==lab.presets[1].values[i]).length,1)
assert.deepEqual(lab.presets.at(-1).values,[0,0,0,0,0])
assert.match(lab.source[1],/^https:\/\//)

// Independently work in seconds and metres. Classify the two intervals
// in time, including contact at a single boundary and pulses in the gate.
function reference(v){
 const [c,d,t,r,g]=v.map((k,i)=>settings[i][k])
 const w=t/1000,open=w+r/1000
 const distances=g?[d,d+g]:[d],starts=distances.map(m=>c?2*m/c:0)
 const hits=starts.map((s,i)=>!!c&&s+1e-12>=open&&(!i||s+1e-12>=starts[0]+w))
 return {c,w,open,distances,starts,hits}
}
let cases=0,frames=0,controls=0
const outcomes=new Set()
for(let i=0;i<4;i++)for(let j=0;j<8;j++)for(let k=0;k<6;k++){
 for(let l=0;l<5;l++)for(let m=0;m<6;m++){
  const v=[i,j,k,l,m]
  const {c,w,open,distances,starts,hits}=reference(v)
  const {readings,headline,detail}=lab.solve(v)
  const detected=starts.filter((_,i)=>hits[i]).map(s=>unit(c*s/2,'m')).join('、')
  assert.deepEqual(readings,[
   ['近靶往返',c?unit(1000*starts[0],'ms'):'—'],
   ['远靶往返',c&&m?unit(1000*starts[1],'ms'):'—'],
   ['盲区边界',c?unit(c*open/2,'m'):'—'],
   ['测得距离',c?detected||'未测得':'—']
  ],v.join())
  if(c){
   assert(detail.includes('脉冲列长 '+unit(c*w,'m')))
   assert(detail.includes('至少相隔 '+unit(c*w/2,'m')))
   if(m){
    assert(detail.includes('远靶在 '+unit(distances[1],'m')))
    assert(detail.includes('前沿相隔 '+unit(1000*(starts[1]-starts[0]),'ms')))
    assert.equal(headline.includes('重叠'),starts[1]+1e-12<starts[0]+w)
   }
  }else assert.equal(headline,'探头未接通')
  outcomes.add(headline)
  cases++
 }
}
assert.equal(cases,5760)
assert.equal(outcomes.size,8)
assert.equal(lab.solve([1,0,2,0,2]).readings[3][1],'0.85 m、1.7 m')
assert.equal(lab.solve([1,0,2,1,1]).readings[3][1],'未测得')
assert.equal(lab.solve([1,0,2,1,2]).readings[3][1],'1.7 m')

const bounds=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new T.Vector3())
function camera(yaw,pitch,front=false){
 const camera=front?new T.OrthographicCamera(-1,1,1,-1,.04,98):new T.PerspectiveCamera(30,1.6,.04,98)
 Museum.prototype.aim.call({camera,yaw,pitch,dimensions:[960,600],lab:true,scale:1,distance:16,
  focus:new T.Vector3(),config:{width:9.3,height:5.7}})
 return camera
}
const main=camera(.11,.115),front=camera(0,0,true),top=camera(0,1.56)
const ray=new T.Raycaster()
function pick(root,object,slot,views,slide=false){
 for(const cam of views){
  const point=world(object).project(cam)
  assert(Math.abs(point.x)<1&&Math.abs(point.y)<1)
  ray.setFromCamera(point,cam)
  let obj=ray.intersectObject(root,true).find(h=>visibleLineage(h.object))?.object
  while(obj&&obj.userData.slot===undefined)obj=obj.parent
  assert.equal(obj?.userData.slot,slot,object.name+' 命中 '+obj?.name)
  assert.equal(!!obj.userData.slide,slide)
  controls++
 }
}

const layouts=new Map()
const add=v=>layouts.set(v.join(),v)
for(const {values} of lab.presets)add(values)
for(let i=0;i<8;i++){
 add([1,i,0,0,1])
 add([2,i,5,4,5])
}
for(const v of [[3,1,3,0,4],[3,6,4,4,0],[0,7,5,4,5],[1,0,2,0,2],[1,0,2,1,1],[2,0,0,0,0],[1,7,5,4,5]])add(v)
const X=d=>-3.25+.655*d
function checkSupport(rail,leg){
 near(leg.min.y,rail.max.y)
 for(const axis of ['x','z'])assert(leg.min[axis]>=rail.min[axis]&&leg.max[axis]<=rail.max[axis])
}
function checkSight(target,ruler,distance){
 const marker=target.getObjectByName('靶距指针'),b=bounds(marker)
 const y=bounds(ruler).max.y,back=new T.Vector3(0,0,-1)
 const [tick]=new T.Raycaster(new T.Vector3(X(0),y-.01,2),back).intersectObject(ruler)
 near(b.min.y,y)
 near(b.min.z-tick.point.z,.001)
 const p=marker.geometry.attributes.position,v=new T.Vector3()
 let tips=0
 for(let j=0;j<p.count;j++){
  v.fromBufferAttribute(p,j).applyMatrix4(marker.matrixWorld)
  if(Math.abs(v.y-y)>1e-6)continue
  near(v.x,X(distance))
  // At 45 degrees a unit of stand-off adds a unit of lateral parallax.
  assert(v.z-tick.point.z<.011)
  tips++
 }
 assert(tips>=2)
 const origin=new T.Vector3(X(distance)+.008,-.846,1)
 const [arm]=new T.Raycaster(origin,back).intersectObjects(target.children.filter(o=>o!==marker))
 near(arm.point.z,b.min.z)
}
function checkFraming(root){
 const point=new T.Vector3()
 root.traverseVisible(o=>{
  if(!o.isMesh||o.isInstancedMesh)return
  const geo=o.geometry
  if(!geo.boundingBox)geo.computeBoundingBox()
  const {min,max}=geo.boundingBox
  for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
   point.set(x,y,z).applyMatrix4(o.matrixWorld).project(main)
   assert(Math.max(Math.abs(point.x),Math.abs(point.y))<1,o.name+' 超出默认画面')
  }
 })
}
for(const values of layouts.values()){
 const {c,w,open,distances,starts,hits}=reference(values)
 const {root,stops,duration,span,update}=lab.create(values)
 const get=name=>root.getObjectByName(name)
 const lever=get('slider-echolab-range')
 assert.equal(stops.length,8)
 assert.equal(duration,c?8:0)
 near(world(lever).distanceTo(stops[values[1]]),0)
 for(let i=1;i<stops.length;i++)assert(stops[i].x>stops[i-1].x)
 root.updateMatrixWorld(true)
 checkFraming(root)
 const guide=bounds(get('滑靴导板'))
 checkSupport(guide,bounds(get('探头底脚')))
 assert(bounds(get('探头引线')).max.x<guide.min.x)
 pick(root,lever,1,[main,front,top],true)
 for(const [i,s] of lab.slots.entries())pick(root,get(s.name),i,[main,front])
 if(!c){
  assert(!get('近靶')&&!get('远靶')&&!get('发射脉冲'))
  update(4)
  assert(!get('接收灯').visible&&!get('扫描光标').visible)
  dispose(root)
  continue
 }
 const tEnd=span/1000
 assert(tEnd+1e-12>=Math.max(open,starts.at(-1)+w))
 near(bounds(get('盲区标带')).max.x,X(Math.min(10.2,c*open/2)))
 const targets=distances.map((_,i)=>get(i?'远靶':'近靶'))
 for(const [i,target] of targets.entries()){
  near(world(target).x,X(distances[i]))
  checkSight(target,get('米尺'),distances[i])
  checkSupport(guide,bounds(target.getObjectByName('滑靴')))
  if(i)assert(bounds(targets[0]).max.x<bounds(target).min.x)
  else assert(bounds(get('收发探头')).max.x<bounds(target).min.x)
 }
 assert.equal(!!get('远靶'),distances.length===2)
 const panel=get('示波屏')
 const signals=['发射','近靶','远靶'].slice(0,1+targets.length)
 function frame(t){
  update(t/tEnd*duration)
  root.updateMatrixWorld(true)
  const now=T.MathUtils.clamp(t,0,tEnd)
  near(panel.userData.time,now*1000)
  near(get('扫描光标').position.x,-2.82+5.1*now/tEnd)
  assert.equal(get('接收灯').visible,now+1e-12>=open)
  for(const [i,label] of signals.entries()){
   const start=i?starts[i-1]:0
   const plot=get(label+'包络'),count=plot.geometry.drawRange.count
   near(count/plot.geometry.index.count,T.MathUtils.clamp((now-start)/w,0,1),1/160+1e-10)
   if(i)assert.equal(get(label+'前沿标记').visible,hits[i-1]&&now+1e-12>=start)
   const packet=get(i?label+'回波':'发射脉冲')
   const distance=distances[i?i-1:distances.length-1]
   const A=i?2*distance-now*c:(now-w)*c
   const B=i?2*distance-(now-w)*c:now*c
   const left=Math.max(0,A),right=Math.min(distance,B)
   assert.equal(packet.visible,right-left>1e-9)
   if(!packet.visible)continue
   const shell=packet.children[0]
   near(shell.position.x-shell.scale.y/2,X(left))
   near(shell.position.x+shell.scale.y/2,X(right))
   const discs=packet.getObjectByName('脉冲截面')
   assert(discs.count<=discs.instanceMatrix.count)
   for(let j=0;j<discs.count;j++){
    const matrix=new T.Matrix4()
    discs.getMatrixAt(j,matrix)
    assert(matrix.elements.every(Number.isFinite))
    assert(matrix.elements[12]>=X(left)-1e-6&&matrix.elements[12]<=X(right)+1e-6)
   }
  }
  root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
  frames++
 }
 for(const t of [-1,0,w/2,w,open,...starts.flatMap(s=>[s/2,s,s+w/2,s+w]),tEnd,tEnd+1,tEnd*.33,0,tEnd])frame(t)
 dispose(root)
}
console.log('回声测距',cases,'组解算',layouts.size,'种装配',frames,'帧',controls,'次点选与手柄命中')
