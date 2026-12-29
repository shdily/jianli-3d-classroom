import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {cistern,budget} from '../src/landscape-cistern.js'
import {AssemblySheet} from '../src/bench-assembly.js'
import {inherited} from '../src/museum.js'
import {geometryCanvas} from '../scripts/parts.mjs'

let frames=0,snapshots=0,contacts=0,worst=0
const near=(a,b)=>{
 const error=Math.abs(a-b)
 assert(error<1e-6,a+' ≠ '+b)
 worst=Math.max(worst,error)
 contacts++
}
const point=o=>o.getWorldPosition(new T.Vector3())
const matrices=o=>Array.from({length:o.count},(_,i)=>{
 const m=new T.Matrix4()
 o.getMatrixAt(i,m)
 return m.premultiply(o.matrixWorld)
})
const meshes=(o,type)=>o.children.filter(c=>c.geometry?.constructor===T[type])
const boxes=o=>matrices(o).map(m=>new T.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(m))
const expected=['校园地面与树木','储水占比条','集雨屋顶','檐口集水槽','进水管','储水箱','水位标尺','储水量读数屏','溢流管','雨水花园','溢流量读数屏']
function parts(root,raining){
 const sheet=new AssemblySheet(root)
 try{
  const groups=new Map(sheet.list.map(p=>[p.name,p]))
  assert.deepEqual(new Set(groups.keys()),new Set(raining?[...expected,'云与雨滴']:expected))
  assert(sheet.list.every(p=>p.note.length>20&&p.diameter>0))
  let total=0
  root.traverseVisible(o=>{
   if(!o.isMesh)return
   const name=inherited(o,'assembly')?.name
   assert(groups.has(name),'未分组 '+(o.name||o.parent.name))
   const copy=groups.get(name).body.children.find(c=>c.geometry===o.geometry&&c.material===o.material&&c.matrix.equals(o.matrixWorld))
   assert(copy,name+' 缺少对应网格')
   if(o.isInstancedMesh)assert.deepEqual(copy.instanceMatrix.array,o.instanceMatrix.array)
   total++
  })
  assert.equal(total,sheet.list.reduce((n,p)=>n+p.body.children.length,0))
  snapshots++
 }finally{sheet.dispose()}
}

function scaleFit(get){
 const gauge=get('tank fill marker').parent.parent
 const tank=get('water cistern'),center=point(tank)
 const [foot]=meshes(tank,'CylinderGeometry')
 const lid=meshes(tank,'LatheGeometry').find(o=>o.geometry.parameters.points[0].y===1.747)
 const supports=meshes(gauge,'ExtrudeGeometry')
 assert.equal(supports.length,2)
 const [back]=meshes(get('tank fill marker').parent,'BoxGeometry')
 // Probe both mating faces across each bracket, including where the
 // normal changes at the joint between two tank facets.
 for(const [i,solid] of [foot,lid].entries()){
  const bracket=supports[i],y=boxes(bracket)[0].getCenter(new T.Vector3()).y
  for(let j=-16;j<=16;j++){
   const x=center.x-.558+j*.0026
   const ray=(o,z,d)=>new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,0,d)).intersectObject(o)[0].point.z
   near(ray(solid,3,-1),ray(bracket,center.z,1))
   near(ray(bracket,3,-1),ray(back,center.z,1))
  }
 }
}

function screenFit(g){
 const layers=meshes(g,'BoxGeometry')
 const base=layers.find(o=>o.count===3),legs=layers.find(o=>o.count===2)
 const [body]=matrices(base),local=body.clone().invert(),p=legs.geometry.attributes.position
 const [housing,...pads]=boxes(base)
 assert(housing.max.y>pads[0].max.y)
 for(const [i,m] of matrices(legs).entries()){
  near(pads[i].min.y,.113)
  for(let j=0;j<p.count;j++){
   const v=new T.Vector3().fromBufferAttribute(p,j).applyMatrix4(m)
   if(p.getY(j)<0)near(v.y,pads[i].max.y)
   else near(v.applyMatrix4(local).y,-.5)
  }
 }
 const face=g.getObjectByName(g.name+' face')
 near(point(face).applyMatrix4(local).z,.5)
 const casing=g.children.find(o=>o.isGroup).children.find(o=>o.isInstancedMesh)
 const rear=matrices(casing)[0]
 near(new T.Vector3(0,0,.5).applyMatrix4(rear).applyMatrix4(local).z,-.5)
}

function roofFit(get,area){
 const edge=get('eave gutter')
 const [bed]=boxes(meshes(edge,'BoxGeometry')[0])
 const brackets=boxes(meshes(edge.children.find(o=>o.isGroup),'ExtrudeGeometry')[0])
 const shelves=boxes(meshes(edge,'BoxGeometry')[0]).filter(b=>Math.abs(b.max.x-b.min.x-.052)<1e-6)
 assert.equal(brackets.length,1+area/10)
 for(const [i,b] of brackets.entries()){
  near(b.max.y,shelves[i].min.y)
  near(shelves[i].max.y,bed.min.y)
  near(b.min.z,point(get('catchment building')).z+1.504)
 }
 const windows=boxes(meshes(get('catchment building'),'BoxGeometry')[0])
 const bars=windows.filter(b=>Math.abs(b.max.x-b.min.x-.1185)<1e-6)
 const panes=windows.filter(b=>Math.abs(b.max.x-b.min.x-.24)<1e-6)
 assert.equal(bars.length,area/10*4)
 for(const [i,b] of bars.entries())near(b.max.z,panes[Math.floor(i/2)].min.z)
}

const restore=geometryCanvas()
try{
 for(const values of [[0,60,50,1000],[15,70,60,2500],[25,100,80,2000],[30,100,80,2000],[30,100,80,4000],[50,120,100,1000],[50,120,100,6000]]){
  const k=makeKit(),app=cistern.build(k,values),get=name=>k.root.getObjectByName(name)
  const {rain,collected,overflow,capacity}=budget(values)
  try{
   k.root.updateMatrixWorld(true)
   scaleFit(get);roofFit(get,values[1])
   for(const id of ['tank output','spill output'])screenFit(get(id))
   assert.deepEqual(k.labels.map(o=>inherited(o.anchor,'assembly').name),['集雨屋顶','檐口集水槽','储水箱','溢流管','雨水花园'])
   const bar=get('storage share')
   const [strip]=meshes(bar,'BoxGeometry')
   const [plinth]=boxes(bar.children.find(o=>o.isInstancedMesh&&o!==strip))
   near(plinth.min.y,.113)
   let width=0
   for(const [i,b] of boxes(strip).entries()){
    const c=new T.Color()
    strip.getColorAt(i,c)
    if(c.getHex()===0x1762cb)width+=b.max.x-b.min.x
    if(b.max.x-b.min.x>.014)near(b.min.y,plinth.max.y)
   }
   near(width/7.72,rain?collected/rain:0)
   const marker=get('tank fill marker')
   near(point(marker).y-point(marker.parent).y,1.464*collected/capacity)
   assert.equal(!!get('overflow drops'),overflow>0)
   for(let view=0;view<4;view++){
    app.setView(view)
    for(const t of [0,.342,1.73,0]){
     app.update(t);k.root.updateMatrixWorld(true)
     assert.equal(get('rain streaks').visible,view!==1)
     if(t)parts(k.root,!!rain&&view!==1)
     frames++
    }
   }
  }finally{dispose(k.root)}
 }
}finally{restore()}
console.log('cistern',{frames,snapshots,contacts,worst})
