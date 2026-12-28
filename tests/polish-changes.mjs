import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {changesModels} from '../src/changes-models.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
const box=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new T.Vector3())
let frames=0
function run(id,examples,check){
 for(const values of examples){
  const k=makeKit()
  changesModels[id](k,values,2)
  const frame=t=>{
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   frames++
  }
  frame(0)
  const start=new Map()
  k.root.traverse(o=>start.set(o,o.matrixWorld.clone()))
  const test=check(n=>k.root.getObjectByName(n),values,k)
  for(let j=0;j<=32;j++){
   frame(j/32)
   test(j/32)
  }
  frame(0)
  start.forEach((m,o)=>assert.ok(m.equals(o.matrixWorld),id+' 复位'))
  dispose(k.root)
 }
}

function hit(mesh,p,dir){
 const ray=new T.Raycaster(p,dir)
 ray.layers.enable(1) // include the source meshes of fixed batches
 return ray.intersectObject(mesh,false)[0]?.point
}

run('melting',[[3,0],[3,1002],[4,334],[6,1002]],one=>{
 const up=new T.Vector3(0,1,0),down=up.clone().negate(),joints=[]
 for(const rack of [one('冰的质量标记'),one('水的质量标记')]){
  const rows=rack.children.filter(o=>o.userData.assembly?.name==='分层托板')
  const shelves=rows.filter(o=>o.geometry.constructor.name==='RoundedBoxGeometry')
  const beams=rows.filter(o=>o.geometry.constructor.name!=='RoundedBoxGeometry')
  const posts=rack.children.filter(o=>o.geometry?.parameters?.height>2.85)
  assert.equal(beams.length,4)
  assert.equal(posts.length,2)
  for(const [i,beam] of beams.entries()){
   const shelf=shelves[i+1]
   joints.push([beam,shelf])
   for(const post of posts){
    const p=world(post).setY(world(beam).y)
    assert.equal(hit(beam,p.clone().addScaledVector(up,.1),down),undefined)
    // Sample both sides of each flat, not just the vertices of the bore.
    for(let j=0;j<24;j++){
     const angle=(j+.25)*Math.PI/12
     const d=new T.Vector3(Math.sin(angle),0,Math.cos(angle))
     const inner=hit(beam,p,d)
     const outer=hit(post,p.clone().addScaledVector(d,.15),d.clone().negate())
     near(inner.distanceTo(outer),0)
    }
    const ledge=p.clone().setZ(-.286)
    near(hit(beam,ledge.clone().addScaledVector(up,.04),down).y,hit(shelf,ledge,up).y)
   }
  }
 }
 return ()=>joints.forEach(([beam,shelf])=>near(box(beam).max.y,box(shelf).min.y))
})

run('phscale',[[3,3],[11,11],[5,7],[3,11],[11,3]],(one,values)=>{
 const track=one('指数间隔'),light=track.children.at(-1)
 const brackets=track.children.filter(o=>!o.isInstancedMesh&&o.geometry?.type==='ExtrudeGeometry')
 const pins=track.children.filter(o=>!o.isInstancedMesh&&o.geometry?.parameters?.radiusTop===.018)
 const ends=new Set(values)
 assert.equal(brackets.length,ends.size*2)
 for(const n of ends)for(const s of [-1,1]){
  const lane=one(s>0?'甲标尺':'乙标尺')
  const x=world(lane.getObjectByName('pH '+n)).x
  const pin=pins.find(o=>Math.abs(world(o).x-x)<1e-6)
  const bracket=brackets.find(o=>Math.abs(world(o).x-x)<1e-6&&box(o).max.y*s>0)
  const d=new T.Vector3(0,s,0),back=d.clone().negate(),p=world(pin)
  near(hit(pin,p.clone().addScaledVector(d,.24),back).y,hit(bracket,p,d).y)
  const land=new T.Vector3(x,s*.43,-.172)
  near(hit(bracket,land.clone().addScaledVector(d,.18),back).y,hit(lane.children[0],land,d).y)
 }
 const limits=brackets.map(box)
 return ()=>{
  const pulse=box(light)
  for(const b of limits)assert.ok(b.min.y-pulse.max.y>.05||pulse.min.y-b.max.y>.05)
 }
})

run('mole',[[1,1],[2,2],[3,3],[6,4]],(one,[n],k)=>{
 const stand=one('实体托座'),base=box(one('摩尔计数塔').children[0]).min.y
 near(box(stand).min.y,base)
 for(let i=1;i<=4;i++){
  const pad=one('实体选项 '+i)
  near(box(pad).min.y,base)
  near(box(pad.getObjectByName('单个实体')).min.y,box(pad.children[0]).max.y)
 }
 const tokens=k.root.getObjectsByProperty('name','摩尔圆牌')
 assert.equal(tokens.length,n)
 const r=one('摩尔计数塔').children[1].geometry.parameters.radiusTop
 for(const disk of tokens)assert.ok(disk.children[0].geometry.parameters.points.every(p=>p.x>r))
 const tower=one('摩尔计数塔'),shaft=tower.children[1],axis=world(shaft)
 const stops=tower.children.find(o=>o.isInstancedMesh)
 assert.equal(stops.count,2*n)
 // The fixed stops follow the same polygon as the shaft. Probe a common
 // radius so the contact checks cannot pass for disjoint annular faces.
 const bore=Math.min(...stops.geometry.parameters.points.map(p=>p.x))
 near(bore,r)
 assert.equal(stops.geometry.parameters.segments,shaft.geometry.parameters.radialSegments)
 const collars=tokens.flatMap((disk,i)=>{
  const body=disk.children[0]
  const pair=disk.children.filter(o=>o!==body&&o.geometry?.type==='LatheGeometry')
   .sort((a,b)=>a.position.y-b.position.y)
  assert.equal(pair.length,2)
  const probe=new T.Vector3(axis.x+.124,world(disk).y,axis.z+.039)
  for(const [j,collar] of pair.entries()){
   const dir=new T.Vector3(0,j?1:-1,0)
   const stop=new T.Raycaster(probe,dir).intersectObject(stops,false)[0]
   assert.equal(stop.instanceId,i*2+j)
   const inner=new T.Raycaster(probe,dir).intersectObject(collar,false)[0]
   near(inner.point.y,j?box(body).max.y:box(body).min.y)
   const outer=new T.Raycaster(probe.clone().addScaledVector(dir,.2),dir.clone().negate()).intersectObject(collar,false)[0]
   near((stop.point.y-outer.point.y)*dir.y,j?.004:0)
   const {points,segments}=collar.geometry.parameters
   assert.ok(Math.min(...points.map(p=>p.x))*Math.cos(Math.PI/segments)-r>.0025)
  }
  return pair
 })
 const zoom=one('实体观察台').getObjectByName('单个实体')
 return t=>{
  near(zoom.rotation.y,.651*Math.sin(t*2*Math.PI))
  near(box(zoom).min.y,box(stand.children[2]).max.y)
  tokens.forEach((o,i)=>near(o.rotation.y,.427*Math.sin(2*Math.PI*t-i*.417)))
  for(const collar of collars){
   const p=world(collar)
   near(p.x,axis.x);near(p.z,axis.z)
   const ray=new T.Raycaster(p,new T.Vector3(.28,0,1).normalize())
   const gap=ray.intersectObject(collar,false)[0].distance-r
   assert.ok(gap>.0025&&gap<.0031)
  }
 }
})

run('molarity',[[6,1],[1,5],[6,5],[3,2]],(one,[n,V],k)=>{
 const tube=one('刻度筒'),measure=one('每升浓度'),base=world(tube).y
 const floor=box(one('浓度观察台').children[1]).max.y
 near(box(measure).min.y,floor)
 near(box(tube).min.y,floor)
 near(world(one('液面')).y-base,2.667*V/5)
 const bar=measure.children.find(o=>o.userData.concentration)
 near(box(bar).max.y-base,.127+.413*n/V)
 const beads=k.root.getObjectsByProperty('name','溶质计数珠')
 assert.equal(beads.length,n)
 return ()=>beads.forEach(o=>{
  assert.ok(box(o).min.y>base&&box(o).max.y<world(one('液面')).y)
  near(Math.hypot(o.position.x,o.position.z),.766)
 })
})

run('dynamicbalance',[[1,1],[6,12],[1,12],[6,1]],(one,[a,b],k)=>{
 const lanes=['正反应','逆反应'].map(n=>one(n).children.filter(o=>o.geometry?.type==='SphereGeometry'))
 for(const [i,s] of ['A','B'].entries()){
  const mark=one('浓度指针 '+s),plates=k.root.getObjectsByProperty('name','浓度片 '+s)
  near(world(mark).y,world(plates.at(-1)).y)
  assert.equal(k.controls.get(mark).project(0,world(mark).y)[i],[a,b][i])
  assert.equal(lanes[i].length,[2*a,b][i])
  const axis=one('浓度 '+s).children[1].geometry.parameters.radiusTop
  assert.ok(plates.every(p=>p.children[0].geometry.parameters.points.every(v=>v.x>axis)))
 }
 return t=>lanes.forEach((lane,i)=>lane.forEach((o,j)=>{
  const u=.018+.852*((j/lane.length+t*2)%1)
  assert.ok(Math.abs(o.position.x-1.577*(i?1:-1)*(1-2*u))<.001)
  for(let h=0;h<j;h++)assert.ok(o.position.distanceTo(lane[h].position)>.178)
 }))
})

run('respiration',[[1,1],[4,2],[4,3]],(one,_,k)=>{
 const boards=['反应物','产物'].map(one)
 const pieces=boards.map(b=>b.children.filter(o=>o.userData.atoms!==undefined))
 const total=groups=>groups.reduce((s,g)=>s+g.userData.atoms,0)
 assert.equal(total(pieces[0]),total(pieces[1]))
 const section=one('线粒体剖面示意')
 const gap=boards.map(b=>box(b))
 return ()=>{
  const cell=box(section)
  assert.ok(cell.min.x>gap[0].max.x&&cell.max.x<gap[1].min.x)
  for(const groups of pieces)for(const g of groups){
   const tray=g.parent.children[g.parent.children.indexOf(g)-1]
   const lift=g.parent.children[g.parent.children.indexOf(g)-2]
   near(box(lift).max.z,box(tray).min.z)
   assert.ok(box(g).min.z<box(tray).max.z&&box(g).max.z>box(tray).max.z)
  }
 }
})

run('population',[[-15,-15],[0,0],[15,15]],(one,[a,b],k)=>{
 const floor=box(one('观察区域').children[1]).max.y
 for(const tree of k.root.getObjectsByProperty('name','树木'))near(box(tree).min.y,floor)
 const legs=[]
 k.root.traverse(o=>{if(o.isInstancedMesh&&o.userData.assembly?.name==='鸟足')legs.push(o)})
 assert.equal(one('身体').count,40+a+b)
 assert.equal(legs.length,2)
 for(const mesh of legs)assert.equal(mesh.count,2*(40+a+b))
 return t=>{
  for(const mesh of legs)near(box(mesh).min.y,floor)
  near(one('期末个体').position.y,.189+.028*Math.sin(4*Math.PI*t))
  assert.ok(box(one('身体')).min.y>floor&&box(one('身体')).min.y<Math.max(...legs.map(o=>box(o).max.y)))
 }
})
console.log('changes polish',frames,'frames')
