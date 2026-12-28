import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,sources,normalize} from '../src/courses.js'
import {atelierModels} from '../src/atelier-models.js'
import {atelierMissions} from '../src/atelier-missions.js'
import {storage,echoTime,imageHeight,period,sky,eclipseView,stopDistance,effort} from '../src/atelier.js'
import {makeKit,dispose} from '../src/primitives.js'

const targets={"thermometer":[24],"displacement":[50,20],"weathercock":[4],"circuit":[1,1],"watershed":[40,20],"echo":[136],"pinhole":[30,30],"eclipse":[3],"pendulum":[100],"screw":[4,3],"winch":[40,180],"braking":[4,4]}
const ids=Object.keys(targets)
const quizzes=[1,0,2,1,0,2,1,0,2,1,0,2]
const close=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' ≠ '+b)
assert.deepEqual(Object.keys(atelierModels).sort(),ids.slice().sort())
assert.deepEqual(Object.keys(atelierMissions).sort(),ids.slice().sort())
let inputs=0,scenes=0
function checkVolume(stone,cylinder,amount){
 const points=stone.geometry.attributes.position,r=cylinder.geometry.parameters.radiusTop
 let volume=0
 for(let i=0;i<points.count;i+=3){
  const [a,b,c]=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(points,i+j).add(stone.position))
  for(const p of [a,b,c]){
   assert.ok(Math.hypot(p.x,p.z)<r)
   assert.ok(p.y>=-1e-7&&p.y<cylinder.geometry.parameters.height)
  }
  volume+=a.dot(b.cross(c))/6
 }
 close(volume/(Math.PI*r*r*.03),amount,1e-5)
}
for(const [i,id] of ids.entries()){
 const l=catalog.find(c=>c.id===id),m=atelierMissions[id]
 assert.ok(l.limit&&sources[l.ref][1].startsWith('https://'))
 assert.equal(l.quiz[2],quizzes[i])
 for(const key of ['prompt','why','hint'])assert.ok(m[key].length>=10,key)
 const all=l.params.reduce((rows,p)=>rows.flatMap(row=>Array.from({length:(p.max-p.min)/p.step+1},(_,i)=>row.concat(p.min+i*p.step))),[[]])
 assert.equal(m.test(l.params.map(p=>p.value)),false)
 assert.deepEqual(all.filter(m.test),[targets[id]])
 for(const v of all){
  inputs++
  const [a,b]=v,{steps,question}=l.build(v)
  assert.ok(question.length>10&&steps.length===4)
  assert.ok(!/undefined|NaN|Infinity|\.\d{6}/.test(JSON.stringify(steps)))
  if(id==='thermometer')assert.ok(steps[3].formula.includes(Math.abs(a-12)/2+' 格'))
  if(id==='watershed')assert.equal(storage(a,b)-50,a-b)
  if(id==='echo')close(echoTime(a)*340,2*a)
  if(id==='pinhole')close(imageHeight(a,b)/8,b/a)
  if(id==='pendulum')close((period(a)/period(25))**2,a/25)
  if(id==='winch')close(effort(a/10,b)*a,b*10)
  if(id==='braking')close(b*stopDistance(a,b),.5*a*a)
  for(const s of [0,1,2,3]){
   const k=makeKit()
   k.glow=(p,c,r,parent)=>k.group(p,parent)
   atelierModels[id](k,v,s)
   scenes++
   assert.ok(k.labels.length>=2&&k.labels.length<=4&&k.controls.size&&k.ticks.length,id)
   const obj=n=>k.root.getObjectByName(n),pos=n=>obj(n).position
   for(const bind of k.controls.values())if(!bind.project){
    const t=v.slice()
    t[bind.index]=bind.value
    assert.deepEqual(normalize(l,t),t)
   }
   if(id==='thermometer'){
    for(const [i,temp] of [12,a].entries()){
     const col=obj('liquid-'+i)
     close(col.position.y+col.geometry.parameters.height/2,-1.18+.069*temp)
     close(pos('pointer-'+i).y,-1.18+.069*temp)
    }
    assert.equal(k.controls.get(obj('pointer-1')).project(0,-1.18+.069*a)[0],a)
   }else if(id==='displacement'){
    checkVolume(obj('pebble'),obj('level-1'),b)
    close((pos('level-1').y-pos('level-0').y)*2/.03,b)
   }else if(id==='weathercock'){
    const front=new T.Vector3(0,0,-1).applyQuaternion(obj('vane').quaternion)
    close(front.x,[0,1,0,-1][a-1]);close(front.z,[-1,0,1,0][a-1])
    const wind=new T.Vector3(0,0,1).applyQuaternion(obj('vane').quaternion)
    close(front.dot(wind),-1)
   }else if(id==='circuit'){
    assert.equal(Boolean(obj('pulse')),a+b===2)
    assert.equal(obj('bulb').material.emissive.getHex()>0,a+b===2)
    for(const i of [0,1])assert.equal(obj('blade-'+i).rotation.x===0,v[i]===1)
    k.root.updateMatrixWorld(true)
    const bounds=n=>new T.Box3().setFromObject(obj(n),true)
    for(const part of ['socket-foot','switch-foot-0','switch-foot-1','cell-case'])
     close(bounds(part).min.y,bounds('board').max.y)
    const filament=obj('filament').geometry.parameters.path
    for(const i of [0,1]){
     const lead=obj('lead-'+i)
     const end=new T.Vector3(0,lead.geometry.parameters.height/2,0)
      .applyQuaternion(lead.quaternion).add(lead.position)
     close(end.distanceTo(pos('weld-'+i)),0)
     close(end.distanceTo(filament.getPoint(i)),0)
    }
    if(a&&b){
     // The pulse must follow the helix on both sides of its central plane.
     let min=Infinity,max=-Infinity
     for(let frame=0;frame<480;frame++){
      k.ticks.forEach(f=>f(frame/480))
      const p=obj('filament').parent.worldToLocal(pos('pulse').clone())
      if(Math.abs(p.x)<.193&&p.y>.9){
       min=Math.min(min,p.z);max=Math.max(max,p.z)
      }
     }
     assert(min<-.035&&max>.035)
    }
   }else if(id==='pinhole'){
    for(const j of [1,-1]){
     const ray=obj('ray-'+j),d=new T.Vector3(0,ray.geometry.parameters.height/2,0).applyQuaternion(ray.quaternion)
     const start=ray.position.clone().sub(d),end=ray.position.clone().add(d)
     close(Math.abs(end.y/start.y),b/a)
     close(start.clone().lerp(end,a/(a+b)).y,0)
     close(start.clone().lerp(end,a/(a+b)).x,pos('aperture').x+.027)
    }
   }else if(id==='eclipse'){
    const view=eclipseView(a)
    assert.equal(view.kind,a-1)
    const p=pos('observer-'+a)
    close(p.distanceTo(pos('earth')),sky.earthR)
    const u=pos('sun').clone().sub(p),v=pos('moon').clone().sub(p)
    close(u.angleTo(v),view.delta)
    close(u.length()*Math.sin(view.bs),sky.sunR);close(v.length()*Math.sin(view.bm),sky.moonR)
    for(const kind of [1,-1])for(const side of [1,-1]){
     const beam=obj('boundary-'+kind+'-'+side)
     const dir=new T.Vector3(0,1,0).applyQuaternion(beam.quaternion)
     const along=beam.geometry.parameters.height
     const start=beam.position.clone().addScaledVector(dir,-along/2)
     const end=beam.position.clone().addScaledVector(dir,along/2)
     close(start.distanceTo(pos('sun')),sky.sunR)
     close(end.distanceTo(pos('earth')),sky.earthR)
     close(new T.Line3(start,end).closestPointToPoint(pos('moon'),true,new T.Vector3()).distanceTo(pos('moon')),sky.moonR)
    }
   }
   for(const t of [0,.25,.5,.75,1]){
    k.ticks.forEach(fn=>fn(t));k.root.updateMatrixWorld(true)
    k.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),id))
    if(id==='watershed')close(obj('water').scale.y/.024,50+(a-b)*t)
    else if(id==='echo')close((pos('packet').x-pos('horn').x)/.029,Math.min(2*t,2-2*t)*a)
    else if(id==='pendulum'){
     const f=obj('arm-0').rotation.z,g=obj('arm-1').rotation.z
     close(f,-Math.PI/18*Math.cos(Math.PI*4*t));close(g,-Math.PI/18*Math.cos(Math.PI*4*t/Math.sqrt(a/25)))
     close(pos('bob-1').length()/pos('bob-0').length(),a/25)
    }else if(id==='screw'){
     close(obj('shaft').rotation.y/(2*Math.PI),b*t)
     close((pos('bench').y+1.457-.396)/.109,a*b*t)
    }else if(id==='winch'){
     close(-obj('drum').rotation.x*.309,pos('bucket').y+.596)
     close(pos('bucket').y+obj('rope').scale.y,.249)
    }else if(id==='braking'){
     const dt=t*a/b
     close((pos('block').x+2.703)/1.344,a*dt-.5*b*dt**2)
     assert.equal(obj('friction').visible,t<1)
    }
   }
   dispose(k.root)
  }
 }
}
console.log('科学、物理与工程通过 · '+ids.length+' 课 · '+inputs+' 组全域参数 · '+scenes+' 个场景 · 12 个唯一挑战解')
