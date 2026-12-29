import assert from 'node:assert/strict'
import * as T from 'three'
import {buildEngine,parts} from '../src/propulsion-models.js'
import {dispose,makeKit} from '../src/primitives.js'
import {enumerate} from '../src/parts.js'

const stats={frames:0,samples:0,inlet:0,outlet:0,joint:0,fanGap:Infinity,calls:0}
const v=new T.Vector3(),m=new T.Matrix4(),ray=new T.Raycaster()
const bounds=o=>new T.Box3().setFromObject(o,true)
const near=(a,b)=>{stats.joint=Math.max(stats.joint,Math.abs(a-b))}

// Shoot from the gas side towards the actual seat at each section
// vertex. A disappearing seat and an emerging intrusion both matter.
function seat(row,surface,outer,key){
 const p=row.geometry.attributes.position
 const dir=new T.Vector3()
 for(let i=0;i<row.count;i++){
  row.getMatrixAt(i,m)
  m.premultiply(row.matrixWorld)
  for(let j=0;j<12;j++){
   v.fromBufferAttribute(p,outer?p.count-12+j:j).applyMatrix4(m)
   dir.set(0,v.y,v.z).normalize().multiplyScalar(outer?1:-1)
   ray.set(v.addScaledVector(dir,-.035),dir)
   const hit=ray.intersectObject(surface,false)[0]
   assert(hit,surface.name+' 未承托第 '+(i+1)+' 片')
   stats[key]=Math.max(stats[key],Math.abs(hit.distance-.035))
   // A circular tip meets polygonal facets. Bound the residual
   // mismatch by the sagitta of the actual subdivision at this cut.
   const {segments,phiLength}=surface.geometry.parameters
   const r=Math.hypot(hit.point.y,hit.point.z)
   assert(Math.abs(hit.distance-.035)<=r*(1/Math.cos(phiLength/(2*segments))-1)+3e-7,surface.name)
   stats.samples++
  }
 }
}

// Use the submitted vertices at every angular station to check that
// the two annular end faces have coincident inner and outer boundaries.
function joint(a,b){
 const plane=bounds(a).max.x
 near(plane,bounds(b).min.x)
 const loop=o=>{
  const p=o.geometry.attributes.position,points=new Map()
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
   if(Math.abs(v.x-plane)<1e-6)points.set([v.y,v.z].join(','),v.clone())
  }
  return [...points.values()].sort((a,b)=>a.y-b.y||a.z-b.z)
 }
 const l=loop(a),r=loop(b)
 assert(l.length>=60)
 assert.equal(l.length,r.length)
 for(let i=0;i<l.length;i++)near(l[i].distanceTo(r[i]),0)
}

for(const [cut,count] of [[0,1340],[174,925],[240,755]]){
 const k=makeKit(),e=buildEngine(k,[30,5,cut],0,true)
 try{
  const get=name=>k.root.getObjectByName(name)
  const {list}=enumerate(k.root,parts)
  assert.equal(list.length,count)
  const find=name=>list.find(p=>p.name===name).node
  const vanes=find('风扇出口导向叶片'),splitter=get('风扇导叶内支承环')
  const front=get('压气机外壁'),burner=get('燃烧室外壁'),aft=get('涡轮机匣外壁')
  for(const [i,u] of [0,.25,.6,1,.45,0].entries()){
   e.split(u);e.advanceAt(i*.796)
   k.root.updateMatrixWorld(true)
   let calls=0
   k.root.traverseVisible(o=>{if(o.isMesh)calls++})
   stats.calls=Math.max(stats.calls,calls)
   joint(front,burner)
   joint(burner,aft)
   if(!u)joint(splitter,front)
   else assert(bounds(splitter).max.x<bounds(front).min.x)
   stats.fanGap=Math.min(stats.fanGap,bounds(splitter).min.x-bounds(find('大风扇叶片')).max.x)
   assert(bounds(vanes).max.x<bounds(front).min.x)
   seat(vanes,splitter,false,'inlet')
   seat(vanes,get('风扇导叶支承环'),true,'inlet')
   seat(get('尾锥支板'),get('排气尾锥'),false,'outlet')
   seat(get('尾锥支板'),get('尾喷管外壁'),true,'outlet')
   stats.frames++
  }
 }finally{dispose(k.root)}
}
console.log(stats)
assert(stats.joint<3e-7&&stats.fanGap>.01&&stats.calls<205)
