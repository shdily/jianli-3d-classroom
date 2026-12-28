// node tests/fit-math.mjs
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {mathModels} from '../src/math-models.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const bounds=o=>new Box3().setFromObject(o,true)
const local=o=>{o.geometry.computeBoundingBox();return o.geometry.boundingBox}
const point=(o,x,y,z)=>o.localToWorld(new Vector3(x,y,z))
let frames=0,tipGap=Infinity,hinges=0
function inspect(id,v,step,check){
 const k=makeKit(),nodes=[]
 mathModels[id](k,v,step)
 k.root.traverse(o=>nodes.push(o))
 for(const t of [0,.1,.25,.5,.75,.95,.99,1,.5,0]){
  k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true)
  check(nodes,t);frames++
 }
 dispose(k.root)
}
for(const v of [[1,1],[1,12],[8,1],[8,12],[3,5]])for(let step=0;step<4;step++){
 inspect('cylinder',v,step,(nodes,t)=>{
  const layers=nodes.filter(o=>o.name==='centimetre-layer')
  const ends=nodes.filter(o=>o.visible&&o.geometry?.type==='CircleGeometry')
  const spread=v[1]>1&&(step===2||step===3&&t<1)
  const planes=ends.map(o=>bounds(o).min.y).sort((a,b)=>a-b)
  assert.equal(planes.length,spread?v[1]*2:2)
  const shells=layers.map(o=>o.children[0])
  assert(shells.every(o=>o.geometry.parameters.openEnded))
  const extents=shells.flatMap(o=>[bounds(o).min.y,bounds(o).max.y])
  for(let i=0;i<planes.length;i++){
   if(i)assert(planes[i]>planes[i-1])
   near(planes[i],spread?extents[i]:i?extents.at(-1):extents[0])
  }
 })
 inspect('cone',v,step,nodes=>{
  const side=nodes.find(o=>o.geometry?.parameters?.radiusTop===0)
  const {height:H,radiusBottom:R}=side.geometry.parameters
  const section=nodes.find(o=>o.userData.assembly?.name==='平行截面圆周')
  const disk=section.children.find(o=>o.geometry.type==='CircleGeometry')
  const rim=section.children.find(o=>o.geometry.type==='TorusGeometry')
  const y=bounds(disk).max.y,r=R*(.5-y/H)
  near(bounds(disk).max.x,r)
  near(point(rim,rim.geometry.parameters.radius,0,0).x,r)
  const tip=nodes.find(o=>o.userData.assembly?.name==='锥顶')
  const gap=bounds(tip).min.y-y
  assert(gap>0);tipGap=Math.min(gap,tipGap)
  if(step){
   const lines=nodes.find(o=>o.isLineSegments&&o.userData.assembly?.name==='同底等高的圆柱')
   near(bounds(lines).min.y,-H/2);near(bounds(lines).max.y,H/2)
  }
 })
}

// Measure the actual end faces of both tabs in each adjoining panel's
// coordinates, so a detached barrel or a tab rotating on the wrong leaf fails.
for(const [v,step] of [[[1,0],0],[[8,90],1],[[3,55],2],[[8,90],3]]){
 inspect('net',v,step,nodes=>{
  const faces=nodes.filter(o=>o.name==='cube-face')
  const pins=nodes.filter(o=>o.name==='hinge-pin')
  assert.equal(pins.length,5)
  for(const pin of pins){
   const fixed=pin.parent,centre=fixed.getObjectByName('hinge-centre')
   const ends=fixed.children.find(o=>o.name==='hinge-ends')
   const span=local(ends).max.x
   assert(pin.geometry.parameters.height>2*span)
   near(point(fixed,0,0,0).distanceTo(point(centre,0,0,0)),0)
   const contacts=[]
   for(const [o,z] of [[ends,local(ends).min.z],[centre,local(centre).max.z]]){
    const x=o===ends?span-.02:0
    const p=point(o,x,0,z)
    const touching=faces.filter(face=>{
     const q=face.worldToLocal(p.clone())
     return Math.abs(q.y)<1e-6&&Math.abs(Math.max(Math.abs(q.x),Math.abs(q.z))-local(face).max.x)<1e-6
    })
    assert.equal(touching.length,1);contacts.push(touching[0])
   }
   assert(contacts[0]!==contacts[1]);hinges++
  }
 })
}
console.log('cylinder cone net',{frames,hinges,tipGap})
