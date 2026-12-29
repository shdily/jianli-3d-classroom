import assert from 'node:assert/strict'
import * as T from 'three'
import {balance} from '../src/instrument-balance.js'
import {AssemblySheet} from '../src/bench-assembly.js'
import {makeKit,dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const names=['底座与调平脚','立柱与斜撑','中央支点','分度盘与零线','等臂横梁','指针',
 '左秤盘','右秤盘','吊架与悬丝','待测物体','十克砝码','五克砝码']
const vec=(...v)=>new T.Vector3(...v),box=o=>new T.Box3().setFromObject(o,true)
const xyz=o=>o.getWorldPosition(vec()),ray=new T.Raycaster(),error={}
let builds=0,frames=0,snapshots=0,contacts=0,pointerGap=Infinity,draws=0,triangles=0
function seat(key,d){
 error[key]=Math.max(error[key]??0,Math.abs(d))
 assert(Math.abs(d)<1e-6,key+' '+d)
}
function unit(o){
 for(let p=o;p;p=p.parent)if(p.userData.assembly)return p.userData.assembly.name
 assert.fail(o.name+' 无所属分件')
}
function inspectParts(root){
 const sheet=new AssemblySheet(root)
 try{
  assert.deepEqual(new Set(sheet.list.map(p=>p.name)),new Set(names))
  assert.equal(sheet.list.length,names.length)
  for(const p of sheet.list){
   assert(p.note.length>=25&&p.diameter>0)
   const source=[]
   root.traverseVisible(o=>{if(o.isMesh&&unit(o)===p.name)source.push(o)})
   assert.equal(p.body.children.length,source.length)
   for(const [i,clone] of p.body.children.entries()){
    assert.equal(clone.geometry,source[i].geometry)
    assert(clone.matrix.equals(source[i].matrixWorld))
   }
  }
  snapshots++
 }finally{sheet.dispose()}
}
// Shoot out from each journal and back in from beyond the rim. The rays
// sample the interior of every facet, including those near the arm ends.
function fitArc(beam,web,shaft,side,count,first,last,key){
 const origin=xyz(shaft)
 for(let j=first;j<last;j++){
  const a=(j+.5)*Math.PI*2/count
  const dir=vec(side*Math.sin(a),Math.cos(a),0).transformDirection(beam.matrixWorld)
  ray.set(origin,dir)
  const [wall]=ray.intersectObject(web,false)
  ray.set(origin.clone().addScaledVector(dir,.35),dir.clone().negate())
  const [rim]=ray.intersectObject(shaft,false)
  assert(wall&&rim,key+' 缺少接触面')
  seat(key,wall.point.distanceTo(rim.point))
  contacts++
 }
}
function inspectScale(get){
 const plate=get('balance-scale'),lines=get('balance-graduations')
 const pivot=xyz(get('balance-pivot'))
 for(const sign of [-1,1])for(let j=-12;j<=12;j++){
  const a=.0245*j,r=1.25
  const x=r*Math.sin(a),y=pivot.y-r*Math.cos(a)
  ray.set(vec(x,y,sign),vec(0,0,-sign))
  const [print]=ray.intersectObject(lines,true),[dial]=ray.intersectObject(plate,false)
  assert(print&&dial)
  seat('graduation',dial.distance-print.distance-.012)
  assert.equal(print.object.material.color.getHex(),j===0?0xfe522c:0x103b56)
 }
 const carrier=get('pivot-bearing')
 for(const radius of [.076,.081]){
  ray.set(vec(radius,pivot.y,.6),vec(0,0,-1))
  assert.equal(ray.intersectObject(carrier,false).length>0,radius>.079)
 }
 seat('keeper',box(get('pivot-keeper')).max.z-box(carrier).min.z)
}
function inspectColumn(get){
 const column=get('balance-column'),at=xyz(column)
 const bars=column.children.find(o=>o.material?.color.getHex()===0xeda948)
 const stem=column.children.find(o=>o.material?.vertexColors)
 const p=bars.geometry.attributes.position,v=vec()
 let checked=0
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).applyMatrix4(bars.matrixWorld)
  if(v.y<-1)seat('diagonalFoot',v.y+1.4305)
  else{
   const side=Math.sign(v.x-at.x)
   ray.set(v.clone().setX(at.x+side*.5),vec(-side,0,0))
   const [hit]=ray.intersectObject(stem,false)
   assert(hit)
   seat('diagonal',v.x-hit.point.x)
   checked++
  }
 }
 assert(checked>30)
}
function run(v){
 const k=makeKit(),model=balance.build(k,v),get=name=>k.root.getObjectByName(name)
 const [m,n,s]=v,beam=get('balance-beam'),pointer=get('balance-pointer')
 const webs=beam.children.filter(o=>o.geometry?.parameters?.shapes?.holes?.length===1)
 assert.equal(webs.length,2)
 try{
  const peak=Math.atan(5.3/1.085)/5.3
  for(const t of [0,.07,peak,.71,Math.PI/1.8,2.41,12,.71,0]){
   model.update(t)
   k.root.updateMatrixWorld(true)
   if(!t||t===peak||t===12){
    inspectParts(k.root)
    inspectScale(get)
    inspectColumn(get)
    for(const web of webs){
     const side=web.rotation.y? -1:1
     fitArc(beam,web,get('beam-hub'),side,56,0,28,'hub')
     fitArc(beam,web,get('end-pin-'+side),-side,40,5,13,'endPin')
    }
   }
   const base=box(get('balance-base')),trim=box(get('base-trim')),deck=box(get('base-deck'))
   seat('base',base.max.y-trim.min.y)
   seat('deck',trim.max.y-deck.min.y)
   seat('column',deck.max.y-box(get('balance-column')).min.y)
   const tray=box(get('spare-tray'))
   seat('tray',deck.max.y-tray.min.y)
   for(const i of [0,1])seat('spare',tray.max.y-box(get('spare-'+i)).min.y)
   seat('cap',box(get('beam-hub')).max.z-box(get('pointer-cap')).min.z)
   pointerGap=Math.min(pointerGap,box(pointer).min.z-box(get('balance-graduations')).max.z)
   assert(pointerGap>0)
   const tip=vec(0,-1.415,0).applyMatrix4(pointer.matrixWorld)
   assert.equal(Math.sign(tip.x),Math.sign(m-10*n-5*s))
   const left=get('balance-left'),right=get('balance-right')
   seat('arms',xyz(left).y+xyz(right).y-2*xyz(beam).y)
   for(const side of [-1,1]){
    const marker=get('arm-guide-'+side),pan=side<0?left:right
    assert.equal(unit(marker),'等臂横梁')
    assert.equal(unit(get('balance-dish-'+side)),side<0?'左秤盘':'右秤盘')
    assert.equal(unit(get('hanger-bearing-'+side+'-1')),'吊架与悬丝')
    seat('marker',beam.worldToLocal(xyz(marker)).y)
    seat('horizontal',vec(0,1,0).transformDirection(pan.matrixWorld).y-1)
   }
   for(let i=0;i<n;i++)assert.equal(unit(get('weight-'+i)),'十克砝码')
   if(s)assert.equal(unit(get('fine-weight')),'五克砝码')
   assert.equal(k.controls.get(get('spare-0')).value,Math.min(10,n+1))
   assert.equal(k.controls.get(get('spare-1')).value,1-s)
   frames++
  }
  let calls=0,faces=0
  k.root.traverseVisible(o=>{
   if(!o.isMesh)return
   calls++
   faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count??1)/3
  })
  draws=Math.max(draws,calls);triangles=Math.max(triangles,faces)
  builds++
 }finally{dispose(k.root)}
}
const restore=geometryCanvas()
try{
 for(const m of [10,65,100])for(const n of [0,1,5,6,10])for(const s of [0,1])run([m,n,s])
 console.log({builds,frames,snapshots,contacts,error,pointerGap,draws,triangles})
}finally{restore()}
