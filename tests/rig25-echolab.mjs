import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {lab} from '../src/free/echolab.js'
import {dispose} from '../src/primitives.js'

const stats={frames:0,calls:0,ringGap:0,cableGap:0,panelGap:0,scanError:0,packetError:0,lit:0,picks:0}
const check=(key,a,b)=>{stats[key]=Math.max(stats[key],Math.abs(a-b))}
const bounds=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new T.Vector3())
const ray=new T.Raycaster()
ray.layers.enable(1)

function inspectProbe(get){
 const sleeve=get('探头指示环'),barrel=get('探头筒体'),centre=world(sleeve)
 // Sample every bore facet between its vertices. Equal nominal radii
 // are insufficient when a 48-sided drum sits inside a 96-sided sleeve.
 for(let j=0;j<96;j++)for(const offset of [.001,.5]){
  const angle=(j+offset)*Math.PI/48
  const dir=new T.Vector3(0,Math.cos(angle),Math.sin(angle))
  ray.set(centre,dir)
  const inner=ray.intersectObject(sleeve)[0].point
  ray.set(centre.clone().add(dir),dir.clone().negate())
  const outer=ray.intersectObject(barrel)[0].point
  check('ringGap',inner.distanceTo(outer),0)
 }
 const lead=get('探头引线'),v=lead.geometry.attributes.position
 const count=lead.geometry.parameters.radialSegments+1
 const out=bounds(get('探头出线口')),entry=bounds(get('底座进线口'))
 for(let i=0;i<count;i++){
  const start=new T.Vector3().fromBufferAttribute(v,i).applyMatrix4(lead.matrixWorld)
  const end=new T.Vector3().fromBufferAttribute(v,v.count-count+i).applyMatrix4(lead.matrixWorld)
  check('cableGap',start.x,out.min.x)
  check('cableGap',end.y,entry.max.y)
  assert(out.containsPoint(start.clone().setX(out.min.x)))
  assert(entry.containsPoint(end.clone().setY(entry.max.y)))
 }
}

function checkTime(get,time,connected){
 const digits=get('计时数码管'),panel=get('计时与接收')
 const front=bounds(panel.children[0]).max.z,actual=[0,0,0]
 const bit=[1,2,4,8,16,32,64],m=new T.Matrix4(),v=digits.geometry.attributes.position
 for(let i=0;i<digits.count;i++){
  digits.getMatrixAt(i,m)
  const p=new T.Vector3().setFromMatrixPosition(m)
  const digit=p.x<-.2?0:p.x>.17?2:1,dx=p.x-[-.379,-.029,.375][digit]
  const segment=dx>.05?p.y>.215?1:2:dx<-.05?p.y>.215?5:4:p.y>.3?0:p.y<.1?3:6
  assert(!(actual[digit]&bit[segment]))
  actual[digit]|=bit[segment]
  const base=new T.Box3().setFromBufferAttribute(v).applyMatrix4(m.premultiply(digits.matrixWorld))
  check('panelGap',base.min.z,front)
  stats.lit++
 }
 const patterns=[63,6,91,79,102,109,125,7,127,111]
 const encoded=String(Math.round(time*10)).padStart(3,'0')
 assert.deepEqual(actual,connected?[...encoded].map(c=>patterns[c]):[64,64,64])
 check('panelGap',bounds(get('接收指示').children.find(o=>o.geometry?.parameters.radiusTop===.072)).min.z,front)
}

function checkStops(root,get,selected){
 // The default ray uses only the render layer. A studio ray also
 // enables layer 1. Both must report each face of the detent once.
 for(let i=0;i<8;i++)if(i!==selected){
  const target=get('近靶档位'+i)
  for(const sign of [-1,1])for(const layers of [1,3]){
   ray.layers.mask=layers
   ray.set(world(target).add(new T.Vector3(.005,sign*.112,1)),new T.Vector3(0,0,-1))
   const hits=ray.intersectObject(root,true).filter(h=>h.object.parent===target)
   assert.equal(hits.length,2) // front and rear of the double-sided box
   assert(hits[1].distance-hits[0].distance>.015)
   assert.equal(target.userData.value,i)
   stats.picks++
  }
 }
 ray.layers.enable(1)
}

function checkSignals(model,get,time,values){
 const [medium,index,pulse,,gap]=values
 const speed=[0,.34,1.5,1][medium],near=.85*(index+1),far=near+[0,.34,.85,1.7,2.55,3.4][gap]
 const width=[1,2,5,10,15,20][pulse],x0=world(get('收发探头')).x
 for(const [i,label] of ['发射','近靶','远靶'].entries()){
  if(i===2&&!gap)continue
  const d=i===1?near:far,start=i?2*d/speed:0
  const signal=get(label+'包络'),g=signal.geometry
  if(time<=start+1e-10)assert.equal(g.drawRange.count,0)
  else{
   const p=new T.Vector3()
   let right=-Infinity
   for(let j=0;j<g.drawRange.count;j++){
    p.fromBufferAttribute(g.attributes.position,g.index.getX(j)).applyMatrix4(signal.matrixWorld)
    right=Math.max(right,p.x)
   }
   const end=world(signal).x+5.1*width/model.span
   check('scanError',right,Math.min(world(get('扫描光标')).x,end))
  }
  const packet=get(i?label+'回波':'发射脉冲')
  const at=t=>x0+.655*T.MathUtils.clamp(i?2*d-speed*t:speed*t,0,d)
  const a=at(time),b=at(time-width)
  assert.equal(packet.visible,Math.abs(a-b)>1e-9)
  if(!packet.visible)continue
  for(const tube of packet.children.slice(0,2)){
   const box=bounds(tube)
   check('packetError',box.min.x,Math.min(a,b))
   check('packetError',box.max.x,Math.max(a,b))
  }
 }
}

const restore=geometryCanvas()
try{
 const cases=[...lab.presets.map(p=>p.values),[1,7,5,4,5],[2,0,5,4,1],[3,4,0,1,2],[1,3,5,0,3]]
 for(const values of cases){
  const model=lab.create(values),{root,duration,span}=model,get=name=>root.getObjectByName(name)
  try{
   root.updateMatrixWorld(true)
   inspectProbe(get)
   checkStops(root,get,values[1])
   const times=[0,.0013,.249,.737,.998,1,.347,.3471,.347,0].map(t=>t*span)
   for(const t of [9.94,9.96,10,19.95,20,23.721,29.95,30])if(t<span)times.push(t)
   for(const time of duration?times:[0]){
    model.update(duration*time/span)
    root.updateMatrixWorld(true)
    checkTime(get,time,!!duration)
    if(duration)checkSignals(model,get,time,values)
    let calls=0
    root.traverseVisible(o=>{
     if(!o.isMesh||!o.layers.isEnabled(0)||!o.geometry.drawRange.count||o.isInstancedMesh&&!o.count)return
     const m=o.material
     calls+=m.transparent&&m.side===T.DoubleSide&&!m.forceSinglePass?2:1
    })
    stats.calls=Math.max(stats.calls,calls)
    stats.frames++
   }
  }finally{dispose(root)}
 }
}finally{restore()}
console.log(stats)
for(const key of ['ringGap','cableGap','panelGap','scanError','packetError'])assert(stats[key]<3e-7,key)
assert(stats.calls<95)
