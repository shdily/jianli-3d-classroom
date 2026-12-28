import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {buildEngine,parts} from '../src/propulsion-models.js'
import {enumerate} from '../src/parts.js'

const near=(a,b,e=1e-6)=>assert(Math.abs(a-b)<e,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o,true)
const range=values=>({min:Math.min(...values),max:Math.max(...values)})
const ring=o=>{
 const p=o.geometry.attributes.position
 return range(Array.from({length:p.count},(_,i)=>Math.hypot(p.getY(i),p.getZ(i))))
}
const axle=o=>{
 const v=new T.Vector3()
 o.getWorldPosition(v)
 near(v.y,0);near(v.z,0)
 near(Math.abs(o.getWorldDirection(v).x),0)
}

// A consistently wound, closed indexed solid with no doubled faces.
function sealed(row){
 const p=row.geometry.attributes.position,index=row.geometry.index.array
 const vertices=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i))
 const edges=new Set(),normal=new T.Vector3()
 let volume=0
 for(let i=0;i<index.length;i+=3){
  const [a,b,c]=[index[i],index[i+1],index[i+2]].map(id=>vertices[id])
  volume+=a.dot(normal.crossVectors(b,c))/6
  assert(normal.crossVectors(b.clone().sub(a),c.clone().sub(a)).lengthSq()>1e-19)
  for(let j=0;j<3;j++){
   const edge=index[i+j]*p.count+index[i+(j+1)%3]
   assert(!edges.has(edge))
   edges.add(edge)
  }
 }
 assert(volume>0)
 for(const edge of edges)assert(edges.has(edge%p.count*p.count+Math.floor(edge/p.count)))
 assert.equal(vertices.length-edges.size/2+index.length/3,2)
}

// Test the most restrictive casing radius at each blade tip chord
// station. Account for the flat facets between lathe samples.
function tipGap(row,casings){
 const p=row.geometry.attributes.position,{max:tip}=ring(row)
 const mat=new T.Matrix4()
 row.getMatrixAt(0,mat)
 let gap=Infinity
 for(let i=0;i<p.count;i++){
  if(Math.hypot(p.getY(i),p.getZ(i))<tip-1e-6)continue
  const x=mat.elements[12]+p.getX(i)
  let limit=Infinity
  for(const surface of casings){
   const {points,segments,phiLength}=surface.geometry.parameters
   for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j]
    if(a.y===b.y||x<Math.min(a.y,b.y)||x>Math.max(a.y,b.y))continue
    const r=a.x+(x-a.y)*(b.x-a.x)/(b.y-a.y)
    limit=Math.min(limit,r*Math.cos(phiLength/segments/2))
   }
  }
  assert(Number.isFinite(limit))
  gap=Math.min(gap,limit-tip)
 }
 return gap
}

function rotors(engine,rows,get){
 const casings=engine.components[3].children.filter(o=>o.name==='压气机级间内衬')
 assert.equal(casings.length,8)
 for(const shell of [engine.components[0],engine.components[2],engine.center.children.find(n=>n.userData.part==='核心机机匣')]){
  shell.traverse(o=>{if(o.geometry?.isLatheGeometry||o.geometry?.type==='LatheGeometry')casings.push(o)})
 }
 const shafts=engine.center.children.filter(o=>['低压轴','高压空心轴'].includes(o.userData.part))
 const [lp,hp]=shafts
 near(ring(hp).min-ring(lp).max,.011)
 const discs=[],gaps=[]
 for(const owner of [engine.low,engine.lowComp,engine.high,engine.highTurbine,engine.lowTurbine]){
  const shaft=owner===engine.high||owner===engine.highTurbine?hp:lp
  const hubList=owner.children.filter(o=>/压轮盘$/.test(o.name))
  const moving=rows.filter(o=>o.parent===owner)
  assert.equal(hubList.length,moving.length)
  for(const [i,hub] of hubList.entries()){
   const row=moving[i],radial=ring(hub)
   near(radial.min,ring(shaft).max)
   assert(box(hub).min.x>=box(shaft).min.x&&box(hub).max.x<=box(shaft).max.x)
   const profile=hub.geometry.parameters.points
   const web=profile.filter(v=>Math.abs(v.x-(radial.min+.058))<1e-6)
   near(web[1].y-web[0].y,.056)
   near(ring(row).min,radial.max)
   const skin=row.geometry.attributes.position
   let pad=0
   for(let j=0;j<skin.count;j++){
    const y=skin.getY(j),z=skin.getZ(j)
    if(Math.hypot(y,z)>radial.max+1e-6)break
    assert(Math.abs(Math.atan2(z,y))<Math.PI/row.count)
    pad++
   }
   assert(pad>=12)
   const gap=tipGap(row,casings)
   if(owner===engine.lowComp||owner===engine.high)assert(gap>.008&&gap<.009)
   gaps.push(gap)
   discs.push(hub)
  }
 }
 assert.equal(discs.length,14)
 near(box(get('风扇前鼓筒')).max.x,box(discs[0]).min.x)
 near(box(get('排气尾锥')).min.x-box(discs.at(-1)).max.x,.024)
 const gap=Math.min(...gaps)
 assert(gap>.004,'叶尖与机匣间隙 '+gap)
 return {discs,shafts,gap}
}

function exhaust(engine,get,cut){
 const duct=engine.components.at(-1),wall=get('尾喷管外壁'),stays=get('尾锥支板'),cone=get('排气尾锥')
 assert([wall,stays,cone].every(o=>o.parent===duct))
 sealed(stays)
 assert(stays.count>0&&stays.count<=4)
 if(cut===0)assert.equal(stays.count,4)
 const {min:hub,max:rim}=ring(stays)
 near(hub,.427);near(rim,.82)
 const a=1.12+cut*Math.PI/360,d=(360-cut)*Math.PI/180
 const p=stays.geometry.attributes.position,matrix=new T.Matrix4()
 const point=new T.Vector3()
 for(let i=0;i<stays.count;i++){
  stays.getMatrixAt(i,matrix)
  for(let j=0;j<p.count;j++){
   point.fromBufferAttribute(p,j).applyMatrix4(matrix)
   const r=Math.hypot(point.y,point.z)
   const phase=(Math.atan2(point.z,point.y)-a+4*Math.PI)%(2*Math.PI)
   assert(phase<=d)
   if(r<hub+1e-6)assert(point.x>=2.469&&point.x<=2.595)
   if(r>rim-1e-6)assert(point.x>=2.433&&point.x<=2.595)
   if(Math.abs(r-.6)<.09){
    for(const t of [.6,1.35,2.22])assert(Math.hypot(point.y-.6*Math.cos(t),point.z-.6*Math.sin(t))>.09)
   }
  }
 }
 for(const [geometry,r,start,end] of [[cone.geometry,hub,2.469,2.595],[wall.geometry,rim,2.433,2.595]]){
  for(const x of [start,end])assert(geometry.parameters.points.some(v=>Math.abs(v.x-r)<1e-6&&v.y===x))
 }
}

const reports=[]
for(const [cut,count,lastGroup,limit] of [[174,925,'P732',450000],[0,1340,'P987',640000],[240,755,'P632',365000]]){
 const k=makeKit(),e=buildEngine(k,[30,5,cut],0,true)
 const get=name=>k.root.getObjectByName(name)
 function pose(t,u){
  e.split(u);e.advanceAt(t)
  k.root.updateMatrixWorld(true)
 }
 pose(0,0)
 const {list}=enumerate(k.root,parts)
 assert.equal(list.length,count)
 assert.equal(list.at(-1).name,'高压空心轴')
 assert.equal(list.find(v=>v.name==='尾喷管').code,lastGroup)
 assert.equal(list.filter(v=>v.name==='大风扇叶片').length,22)
 assert(list.every(v=>v.description&&!v.description.includes('观察它在总成中的相对位置')))
 let triangles=0
 k.root.traverseVisible(o=>{
  if(o.isMesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
 })
 assert(triangles<limit)
 const rows=[...new Set(list.filter(v=>v.name.includes('叶')).map(v=>v.node))].sort((a,b)=>box(a).min.x-box(b).min.x)
 assert.equal(rows.length,28)
 rows.forEach(sealed)
 const {discs,shafts,gap}=rotors(e,rows,get)
 exhaust(e,get,cut)
 const state=()=>{
  const matrices=[]
  k.root.traverse(o=>matrices.push(...o.matrixWorld.elements))
  assert(matrices.every(Number.isFinite))
  return matrices
 }
 const initial=state()
 let clearance=Infinity
 for(let j=0;j<=32;j++){
  const t=j/4
  pose(t,1-Math.abs(1-j/16))
  for(const rotor of [e.low,e.lowComp,e.lowTurbine,shafts[0]])near(rotor.rotation.x,-1.07*t)
  for(const rotor of [e.high,e.highTurbine,shafts[1]])near(rotor.rotation.x,-1.642*t)
  for(const node of [...discs,...shafts,get('排气尾锥')])axle(node)
  const extents=rows.map(box)
  for(let i=1;i<rows.length;i++)clearance=Math.min(clearance,extents[i].min.x-extents[i-1].max.x)
  assert(extents[0].max.x<box(get('风扇导叶支承环')).min.x)
  const fixed=extents.filter((_,i)=>/静叶|导向叶片/.test(rows[i].userData.part))
  for(const hub of discs){
   const b=box(hub)
   assert(fixed.every(v=>b.max.x<v.min.x||b.min.x>v.max.x))
  }
  assert(box(discs.at(-1)).max.x<box(get('排气尾锥')).min.x)
  state()
 }
 assert(clearance>.01)
 pose(0,0)
 assert.deepEqual(state(),initial)
 reports.push({cut,count,triangles,tipGap:gap.toFixed(5),axial:clearance.toFixed(5)})
 dispose(k.root)
}
console.table(reports)
