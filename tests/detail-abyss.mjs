import assert from 'node:assert/strict'
import * as T from 'three'
import {buildSubmarine,parts} from '../src/abyss-models.js'
import {enumerate} from '../src/parts.js'
import {makeKit,dispose} from '../src/primitives.js'

const k=makeKit(),root=k.root,art=buildSubmarine(k,[3000,0],0,true)
const {list,find}=enumerate(root,parts)
const all=name=>list.filter(p=>p.name===name).map(p=>p.node)
const group=name=>root.getObjectByName(name)
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const hits=(start,dir,target=root)=>new T.Raycaster(start,dir).intersectObject(target,true)
const pick=(node,p)=>find(hits(node.localToWorld(p),vec(0,0,-1).transformDirection(node.matrixWorld)))?.node
const radial=p=>Math.hypot(p.x,p.y),axial=p=>p.z
function span(node,frame,metric){
 const inv=frame.matrixWorld.clone().invert(),m=new T.Matrix4(),p=vec()
 let min=Infinity,max=-Infinity
 node.traverse(o=>{
  if(!o.isMesh)return
  const pos=o.geometry.attributes.position
  m.multiplyMatrices(inv,o.matrixWorld)
  for(let i=0;i<pos.count;i++){
   const n=metric(p.fromBufferAttribute(pos,i).applyMatrix4(m))
   min=Math.min(min,n);max=Math.max(max,n)
  }
 })
 return {min,max}
}
const pose=(mode,gap,t)=>{
 art.setMode(mode);art.split(gap);art.advanceAt(t);root.updateMatrixWorld(true)
}
const matrixState=()=>{
 const state=[]
 root.traverse(o=>state.push(...o.matrixWorld.elements,o.visible))
 return state
}

pose('cut',0,.36)
const start=matrixState()
let meshes=0,triangles=0
root.traverse(o=>{
 if(!o.isMesh)return
 meshes++
 triangles+=(o.geometry.index??o.geometry.attributes.position).count/3*(o.count??1)
})
assert(meshes<395&&triangles<372000)
assert.equal(list.length,411)
for(const [code,name] of [[2,'球壳前部剖示段'],[38,'主观察窗透明件'],[39,'斜向观察窗'],
 [53,'着底滑橇'],[58,'推进器支承架'],[209,'推进电机壳'],[211,'电机支臂'],[217,'螺旋桨与桨毂'],[350,'机械爪夹指']]){
 assert.equal(list[code-1].name,name)
}

const [cap]=all('球壳前部剖示段'),windows=group('观察窗'),cabin=group('驾驶与观测席')
const sides=all('斜向观察窗'),seats=all('舱内座椅'),panels=all('舱内显示控制台')
pose('shell',0,0)
// The two halves meet at the same vertices around the full section.
const hull=all('耐压舱球壳')[0].children.find(o=>o.geometry?.type==='SphereGeometry')
const verts=cap.geometry.attributes.position
let seam=0
for(let i=0;i<hull.geometry.parameters.widthSegments;i++){
 const p=hull.localToWorld(vec().fromBufferAttribute(hull.geometry.attributes.position,i))
 let nearest=Infinity
 for(let j=0;j<verts.count;j++)nearest=Math.min(nearest,p.distanceTo(vec().fromBufferAttribute(verts,j).applyMatrix4(cap.matrixWorld)))
 seam=Math.max(seam,nearest)
}
assert(seam<1e-6)
// Look out through the openings, then in at each lip. A solid yellow
// sphere behind a raised window would fail the first test.
for(const port of sides)for(let j=0;j<32;j++){
 const a=(j+.25)*Math.PI/16,axis=vec(0,0,1).transformDirection(port.matrixWorld)
 const point=(r,z)=>vec(r*Math.cos(a),r*Math.sin(a),z)
 for(const r of [0,.144,.15]){
  assert.equal(hits(port.localToWorld(point(r,-.2)),axis,cap).length>0,r>.146)
 }
 for(const r of [.08,.128,.16,.188])assert.equal(pick(port,point(r,2)),port)
}
for(const gap of [0,.5,1])for(const mode of ['shell','cut','flow']){
 pose(mode,gap,1)
 const cut=mode==='cut'
 assert.equal(windows.visible,!cut);assert.equal(cabin.visible,cut)
 assert.equal(hits(vec(0,.062,4),vec(0,0,-1),cut?windows:cabin).length,0)
 if(!cut)assert.equal(pick(windows,vec(.02,.01,3)),all('主观察窗透明件')[0])
 for(const [i,port] of sides.entries()){
  if(cut){
   assert.equal(pick(cabin,vec((i?1:-1)*.326,0,3)),seats[i])
   assert.equal(pick(cabin,vec((i?1:-1)*.326,-.309,3)),panels[i])
  }else assert.equal(pick(port,vec(.16,.01,2)),port)
 }
}

pose('flow',0,0)
const ducts=root.getObjectsByProperty('name','双推进器')
const props=all('螺旋桨与桨毂'),liners=all('导管内衬'),arms=all('电机支臂')
const braces=all('推进器支承架'),hoops=all('导管加强环')
const shells=all('推进导管外筒')
const outline=shells[0].geometry.parameters.points
function barrelGap(p){
 for(let i=1;i<outline.length;i++){
  const a=outline[i-1],b=outline[i]
  if(a.y>b.y&&p.z<=a.y&&p.z>=b.y){
   return radial(p)-T.MathUtils.mapLinear(p.z,a.y,b.y,a.x,b.x)
  }
 }
 return Infinity
}
let radialGap=Infinity,axialGap=Infinity,equipmentGap=Infinity
for(const [i,duct] of ducts.entries()){
 const liner=liners[i],bore=span(liner,duct,radial).min
 const inner=bore*Math.cos(Math.PI/liner.geometry.parameters.segments)
 radialGap=Math.min(radialGap,inner-span(props[i],duct,radial).max)
 const hub=span(all('推进电机壳')[i],duct,radial)
 for(const arm of arms.slice(4*i,4*i+4)){
  const r=span(arm,duct,radial)
  assert(r.min<hub.max&&r.max>bore)
  axialGap=Math.min(axialGap,span(props[i],duct,axial).min-span(arm,duct,axial).max)
 }
 for(const row of [2*i,2*i+1]){
  const center=hoops[row].getWorldPosition(vec()),bracket=braces[row]
  assert(Math.abs(center.z-bracket.getWorldPosition(vec()).z)<1e-7)
  for(const angle of [-.67,.414,.828]){
   const axis=vec((i?-1:1)*Math.cos(angle),Math.sin(angle),0)
   const shoe=hits(center,axis,bracket)[0].distance
   const rim=1-hits(center.clone().add(axis),axis.clone().negate(),hoops[row])[0].distance
   assert(shoe>rim&&shoe-rim<.004,'shoe must clear the raised hoop')
   for(const offset of [-.041,.041]){
    const p=center.clone().add(vec(0,0,offset))
    const foot=hits(p,axis,bracket)[0].distance
    const shell=1-hits(p.clone().add(axis),axis.clone().negate(),shells[i])[0].distance
    assert(foot<=shell&&shell-foot<.0015,'shoe must meet the tapered barrel')
   }
  }
 }
}
assert(radialGap>.009&&axialGap>.21)
for(const skid of all('着底滑橇')){
 const tube=skid.children.find(o=>o.geometry?.type==='TubeGeometry')
 const rail=skid.children.find(o=>o.geometry instanceof T.BoxGeometry)
 const base=new T.Box3().setFromObject(rail,true)
 for(const end of [0,1]){
  const p=tube.localToWorld(tube.geometry.parameters.path.getPoint(end))
  const across=y=>hits(vec(p.x+.2,y,p.z),vec(-1,0,0),skid)
  const upper=across(p.y+.02),lower=across(base.max.y-.002)
  const socket=upper[0].object
  assert(upper[0].distance<.12&&socket!==tube&&upper.some(h=>h.object===tube))
  assert(lower[0].object===socket&&lower.some(h=>h.object===rail))
 }
}
for(let step=0;step<=24;step++){
 const gap=step/24
 pose('flow',gap,Math.PI*2*gap)
 assert.equal(props[0].parent.rotation.z,-props[1].parent.rotation.z)
 for(const [j,bracket] of braces.entries()){
  const side=j<2?-1:1
  const cylinder=all('圆筒设备舱')[side<0?0:3]
  const origin=cylinder.getWorldPosition(vec())
  origin.z=bracket.getWorldPosition(vec()).z
  const upright=hits(origin,vec(side,0,0),bracket)[0]
  equipmentGap=Math.min(equipmentGap,upright.distance-cylinder.geometry.parameters.radiusTop)
  assert(span(bracket,ducts[j>>1],barrelGap).min>-.0015)
 }
}
assert(equipmentGap>.01)
pose('cut',0,.36)
assert.deepEqual(matrixState(),start)
dispose(root)
console.log('submarine detail passed',{meshes,triangles,seam,radialGap,axialGap,equipmentGap})
