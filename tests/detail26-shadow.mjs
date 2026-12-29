// node tests/detail26-shadow.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {shadow} from '../src/landscape-shadow.js'
import {makeKit,dispose} from '../src/primitives.js'
import {AssemblySheet} from '../src/bench-assembly.js'

const previous=globalThis.document
globalThis.document={createElement(){
 const words=[]
 return {words,getContext:()=>({fillRect(){},fillText(text){words.push(text)}})}
}}
const stats={scenes:0,frames:0,copies:0,faces:0,calls:0,jointError:0}
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const contact=(x,y)=>{near(x,y);stats.jointError=Math.max(stats.jointError,Math.abs(x-y))}
const pos=o=>o.getWorldPosition(new T.Vector3())
const part=(o,name)=>o.children.find(p=>p.userData.assembly?.name===name)
function rows(parent,type,frame){
 const result=[]
 for(const o of parent.children)if(o.isInstancedMesh&&o.geometry.type===type+'Geometry'){
  const p=o.geometry.attributes.position
  for(let i=0;i<o.count;i++){
   const matrix=new T.Matrix4(),bounds=new T.Box3(),vertex=new T.Vector3()
   o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld)
   if(frame)matrix.premultiply(frame.matrixWorld.clone().invert())
   for(let j=0;j<p.count;j++)bounds.expandByPoint(vertex.fromBufferAttribute(p,j).applyMatrix4(matrix))
   result.push({o,bounds,center:new T.Vector3().setFromMatrixPosition(matrix)})
  }
 }
 return result
}
function inspect(root,view){
 const live=[],sheet=new AssemblySheet(root)
 root.traverseVisible(o=>{if(o.isMesh)live.push(o)})
 stats.calls=Math.max(stats.calls,live.length)
 try{
  const names=['校园参照物','平行光与影尖','标杆量尺','直角标记','一米标杆','旗杆量尺',
   '旗面','旗杆与垂线','水平测量场','测量台底座']
  if(view!==1)names.push('影长读数牌')
  if(view===0)names.push('旗杆高度显示牌')
  assert.deepEqual(sheet.list.map(p=>p.name).sort(),names.sort())
  for(const {body,note,name,diameter} of sheet.list){
   assert(note.length>20&&diameter>0)
   for(const copy of body.children){
    const i=live.findIndex(o=>o.geometry===copy.geometry&&o.material===copy.material&&o.matrixWorld.equals(copy.matrix))
    assert(i>=0,'misplaced copy in '+name)
    let [o]=live.splice(i,1)
    if(o.isInstancedMesh)assert.deepEqual(o.instanceMatrix.array,copy.instanceMatrix.array)
    while(o&&!o.userData.assembly)o=o.parent
    assert.equal(o?.userData.assembly.name,name)
    stats.copies++
   }
  }
  assert.equal(live.length,0)
 }finally{sheet.dispose()}
}
function screen(panel,reading,surface){
 const stand=panel.getObjectByName('display support')
 const [{bounds:base}]=rows(stand,'Box'),[bar,...posts]=rows(stand,'Cylinder')
 contact(base.min.y,surface)
 assert.equal(posts.length,2)
 for(const {bounds} of posts){
  contact(bounds.min.y,base.max.y);contact(bounds.max.y,bar.bounds.min.y)
 }
 const [casework,,rear]=rows(panel,'Box',panel)
 contact(rows(stand,'Cylinder',panel)[0].bounds.max.y,casework.bounds.min.y)
 contact(rear.bounds.max.z,casework.bounds.min.z)
 for(const side of [1,-1]){
  const face=panel.getObjectByName(panel.name+(side===1?' face':' rear'))
  assert.equal(face.material.map.image.words[0],reading)
  const start=panel.localToWorld(new T.Vector3(.01,.01,.2*side))
  const dir=new T.Vector3(0,0,-side).transformDirection(panel.matrixWorld)
  const [hit,backing]=new T.Raycaster(start,dir).intersectObject(panel)
  assert.equal(hit.object,face)
  near(backing.distance-hit.distance,.003)
  const right=new T.Vector3(1,0,0).transformDirection(face.matrixWorld)
  near(right.dot(new T.Vector3(1,0,0).transformDirection(panel.matrixWorld)),side)
  stats.faces++
 }
}
function diagram(stick,length,h){
 const base=pos(stick),rays=part(stick,'平行光与影尖'),corner=part(stick,'直角标记')
 const [strip]=rows(rays,'Box'),cylinders=rows(rays,'Cylinder')
 const disc=cylinders.find(p=>p.center.y-base.y<.02),beam=cylinders.find(p=>p!==disc)
 const [arm,leg]=rows(corner,'Box')
 contact(arm.bounds.min.y,leg.bounds.max.y)
 contact(leg.bounds.min.y,strip.bounds.max.y)
 const edge=new T.Vector3(arm.bounds.min.x+.02,arm.center.y,base.z)
 const shafts=stick.children.filter(o=>o.isInstancedMesh)
 const hit=new T.Raycaster(edge,new T.Vector3(-1,0,0)).intersectObjects(shafts)[0]
 contact(hit.point.x,arm.bounds.min.x)
 contact(beam.bounds.min.y,disc.bounds.max.y)
 // The lowest point of the oblique end must actually land on the disk.
 const p=beam.o.geometry.attributes.position,m=new T.Matrix4(),v=new T.Vector3()
 beam.o.getMatrixAt(0,m);m.premultiply(beam.o.matrixWorld)
 for(let j=0;j<p.count;j++){
  v.fromBufferAttribute(p,j).applyMatrix4(m)
  if(Math.abs(v.y-disc.bounds.max.y)>1e-6)continue
  const ray=new T.Raycaster(v.clone().setY(v.y+.01),new T.Vector3(0,-1,0))
  near(ray.intersectObject(disc.o)[0].distance,.01)
 }
 const tip=stick.getObjectByName('shadow tip')
 const witness=rows(tip.parent,'Box').at(-1)
 near(pos(tip).x,base.x+length*.551)
 near(witness.center.x,disc.center.x);near(pos(tip).x,disc.center.x)
 near(witness.bounds.min.y,base.y)
 for(const row of rows(rays,'Torus').filter(r=>r.o.count>1)){
  const x=row.center.x-base.x,y=row.center.y-base.y
  near(y,h*(1-x/(length*.551)));near(row.center.z,base.z)
  assert(row.bounds.min.y>disc.bounds.max.y)
 }
}
try{
 for(let short=1;short<=2;short+=.25)for(let long=5;long<=9;long++){
  const k=makeKit(),model=shadow.build(k,[short,long]),get=n=>k.root.getObjectByName(n)
  const flag=get('flagpole'),stick=get('reference'),cloth=part(flag,'旗面')
  const initial=cloth.geometry.attributes.position.array.slice()
  assert.equal(k.controls.size,2);assert.equal(k.readouts.length,6)
  for(const [view,t] of [[0,0],[1,.71],[2,1.42],[3,2.67],[1,.19],[0,0]]){
   model.setView(view);model.update(t);k.root.updateMatrixWorld(true)
   inspect(k.root,view)
   diagram(stick,short,.551);diagram(flag,long,.551*long/short)
   if(view!==1){
    screen(stick.getObjectByName('shadow length'),short+' m',pos(stick).y)
    screen(flag.getObjectByName('shadow length'),long+' m',pos(flag).y-.024)
   }
   if(view===0)screen(get('derived height'),(long/short).toFixed(2)+' m',pos(flag).y-.024)
   if(t===0)assert.deepEqual(cloth.geometry.attributes.position.array,initial)
   else assert.notDeepEqual(cloth.geometry.attributes.position.array,initial)
   stats.frames++
  }
  dispose(k.root);stats.scenes++
 }
 assert(stats.calls<=60)
 console.log('landscape-shadow',stats)
}finally{globalThis.document=previous}
