import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {changesModels} from '../src/changes-models.js'
import {studyParts} from '../src/lesson-parts.js'

const box=o=>new T.Box3().setFromObject(o,true)
const pos=o=>o.getWorldPosition(new T.Vector3())
const ray=new T.Raycaster(),up=new T.Vector3(0,1,0)
const eps=1e-6,groups={}
let frames=0,seat=0,archGap=Infinity,join=0,leafError=0,legError=0,legs=0,lightGap=Infinity
function touch(a,b){
 join=Math.max(join,Math.abs(a-b))
 assert(Math.abs(a-b)<eps,a+' vs '+b)
}
function instance(o,i){
 const m=new T.Matrix4()
 o.getMatrixAt(i,m)
 return m.premultiply(o.matrixWorld)
}
function scene(id,args,step,check){
 const k=makeKit()
 changesModels[id](k,args,step)
 const frame=t=>{
  k.ticks.forEach(fn=>fn(t))
  k.root.updateMatrixWorld(true)
  frames++
 }
 frame(0)
 const items=studyParts(k,{id})
 for(const item of items)assert(/[㐀-鿿]/.test(item.name)&&item.note,item.name)
 groups[id]=Math.max(groups[id]||0,items.length)
 const units=name=>{
  const match=items.find(row=>row.name===name)
  assert(match,id+' '+name)
  return match.nodes
 }
 check({one:name=>k.root.getObjectByName(name),units,frame})
 dispose(k.root)
}
function layers(g){
 const [soil,grass,base]=g.children.slice(0,3).map(box)
 touch(soil.max.y,grass.min.y)
 touch(base.max.y,soil.min.y)
 return grass.max.y
}

for(let i=1;i<=3;i++)scene('respiration',[4,i],i,({units,one,frame})=>{
 const [arch]=units('当前核对元素'),[base,stem,ball]=arch.parent.children
 const attr=arch.geometry.attributes.position,post=box(stem),top=box(base).max.y,center=pos(ball)
 for(let j=0;j<attr.count;j++){
  const p=arch.localToWorld(new T.Vector3().fromBufferAttribute(attr,j))
  archGap=Math.min(archGap,post.distanceToPoint(p),p.distanceTo(center)-ball.scale.x)
  if(j<9||j>=attr.count-9)touch(p.y,top)
 }
 const rows=['葡萄糖','氧气','二氧化碳','水'].map(s=>{
  const [lift,tray]=units(s+'计数托盘')
  return [lift,tray,units(s+'原子计数')[0]]
 })
 assert.equal(one('线粒体剖面示意').children.filter(o=>o.userData.assembly?.name==='线粒体嵴').length,7)
 for(let j=0;j<=24;j++){
  frame(j/24)
  for(const [lift,tray,mark] of rows){
   touch(box(lift).max.z,box(tray).min.z)
   const depth=box(tray).max.z-box(mark).min.z
   assert(depth>0)
   seat=Math.max(seat,depth)
  }
 }
})

scene('productivity',[240,80],0,({one,units,frame})=>{
 const [stand]=units('样地支座'),rows=one('初级生产力收支')
 touch(box(stand).max.y,box(one('植物').children[0]).min.y)
 touch(box(stand).min.y,box(rows).min.y)
 assert(box(stand).max.z<box(rows).min.z)
 assert.equal(units('叶柄').length,6)
 assert.equal(units('花瓣').length,12)
 const tails=one('呼吸消耗示意').children
 for(let i=0;i<tails.length;i+=2)touch(box(tails[i]).max.y,box(tails[i+1].children[0]).min.y)
 const blades=units('受光叶片'),rays=units('入射光路'),lights=units('入射光点')
 for(const [i,beam] of rays.entries()){
  // The first intersection matters. A second hit at the prescribed tip
  // would conceal a segment passing through the curled leaf.
  const {path}=beam.geometry.parameters,origin=path.getPoint(0),end=path.getPoint(1)
  ray.set(origin,end.clone().sub(origin).normalize())
  const [hit]=ray.intersectObjects(blades,false)
  assert(hit?.object===blades[i],'光路没有先落到目标叶片上')
  leafError=Math.max(leafError,end.distanceTo(hit.point))
 }
 for(let j=0;j<=48;j++){
  frame(j/48)
  for(const [i,pulse] of lights.entries()){
   const {path,radius}=rays[i].geometry.parameters
   const d=new T.Line3(path.getPoint(0),path.getPoint(1)),p=pos(pulse)
   const q=d.closestPointToPoint(p,true,new T.Vector3())
   lightGap=Math.min(lightGap,p.distanceTo(q)-pulse.scale.x-radius)
  }
 }
})

for(const amount of [-15,0,15])scene('population',[amount,amount],3,({one,units,frame})=>{
 const floor=layers(one('观察区域')),body=one('身体')
 const [joints,feet]=units('鸟足')
 assert.equal(units('鸟喙与朝向')[0].count,body.count)
 assert.equal(units('鸟头与眼睛').length,2)
 // Work on the transformed instance, never on the bounding box of the flock.
 const torso=new T.Mesh(body.geometry,body.material),attr=joints.geometry.attributes.position
 const tip=new T.Vector3()
 for(let i=0;i<attr.count;i++)if(attr.getY(i)>tip.y)tip.fromBufferAttribute(attr,i)
 for(let j=0;j<=16;j++){
  frame(j/16)
  touch(box(feet).min.y,floor)
  for(let i=0;i<joints.count;i++){
   torso.matrixWorld.copy(instance(body,Math.floor(i/2)))
   const p=tip.clone().applyMatrix4(instance(joints,i))
   ray.set(p.clone().setY(floor),up)
   const [hit]=ray.intersectObject(torso,false)
   assert(hit)
   legError=Math.max(legError,Math.abs(hit.point.y-p.y))
   legs++
  }
 }
})

for(const [a,b] of [[10,10],[70,50],[90,90]])scene('canopy',[a,b],2,({one,units,frame})=>{
 const floor=layers(one('垂直分层林地'))
 for(const patch of units('林下地被'))touch(box(patch).min.y,floor)
 const guides=['上方','层间','林下'].map(name=>{
  const front=box(units(name+'百格板')[0]).max.z
  const cells=[one('光量 '+name),one('暗格 '+name)].filter(Boolean)
  assert.equal(cells.reduce((sum,m)=>sum+m.count,0),100)
  for(const mesh of cells){
   const attr=mesh.geometry.attributes.position
   for(let i=0;i<mesh.count;i++){
    let back=Infinity
    const p=new T.Vector3(),m=instance(mesh,i)
    for(let j=0;j<attr.count;j++)back=Math.min(back,p.fromBufferAttribute(attr,j).applyMatrix4(m).z)
    touch(back,front)
   }
  }
  return units(name+'下行光路')
 })
 for(let j=0;j<=32;j++){
  frame(j/32)
  for(const [shaft,pulse] of guides)lightGap=Math.min(lightGap,box(pulse).min.z-box(shaft).max.z)
 }
})
console.log({groups,frames,seat,archGap,join,leafError,legError,legs,lightGap})
assert(archGap>.02&&seat<.0011,'元素键和计数珠')
assert(leafError<eps&&lightGap>.01,'叶面首次入射点和光点间隙')
assert(legError<eps&&legs===4080,'鸟足与腹部接合')
