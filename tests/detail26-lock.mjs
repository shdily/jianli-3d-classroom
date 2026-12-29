import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {AssemblySheet} from '../src/bench-assembly.js'
import {lock} from '../src/landscape-lock.js'

const names=['船闸底座','水位浮标','升程标尺','甲板货物','过闸船舶','上下游河段','闸室水体',
 '闸墙与控制室','上游闸门','下游闸门','旁通水路','补水量读数屏'].sort()
const v=(...p)=>new T.Vector3(...p),up=v(0,1,0),ray=new T.Raycaster()
const world=o=>o.getWorldPosition(v())
const close=(a,b)=>Math.abs(a-b)<1e-6
let scenes=0,frames=0,probes=0,worst=0,draws=0,triangles=0
// Retain the instance ID so a ray striking a different piece of the same
// batch cannot hide a missed joint. Bounds use transformed vertices.
function pieces(g){
 const items=[]
 for(const batch of g.children){
  if(!batch.isInstancedMesh)continue
  const pos=batch.geometry.attributes.position
  for(let index=0;index<batch.count;index++){
   const m=new T.Matrix4(),box=new T.Box3()
   batch.getMatrixAt(index,m)
   m.premultiply(batch.matrixWorld)
   for(let i=0;i<pos.count;i++)box.expandByPoint(v().fromBufferAttribute(pos,i).applyMatrix4(m))
   items.push({batch,index,box,c:box.getCenter(v()),size:box.getSize(v()),kind:batch.geometry.type})
  }
 }
 return items
}
function meet(a,b,p,d=up){
 const face=(part,sign)=>{
  ray.set(p.clone().addScaledVector(d,.4*sign),d.clone().multiplyScalar(-sign))
  const hit=ray.intersectObject(part.batch,false).find(h=>h.instanceId===part.index)
  assert(hit,'没有接到 '+part.kind+' @ '+p.toArray())
  return hit.point
 }
 const error=face(a,1).distanceTo(face(b,-1))
 assert(error<1e-6,'接合误差 '+error+' @ '+p.toArray())
 worst=Math.max(worst,error)
 probes++
}
const width=(items,x)=>items.find(n=>close(n.size.x,x))
function gates(root,get){
 for(const name of ['upper','lower'])for(const sign of [-1,1]){
  const leaf=get(name+' gate '+sign)
  const frame=root.children.flatMap(o=>o.children).find(o=>o.isGroup&&!o.name&&
   o.userData.assembly?.name===leaf.userData.assembly.name&&Math.sign(o.position.z)===sign)
  const fixed=pieces(frame),moving=pieces(leaf)
  const beam=width(fixed,.54),light=fixed.find(n=>n.kind==='CylinderGeometry')
  const posts=fixed.filter(n=>close(n.size.x,.109))
  assert.equal(posts.length,2)
  for(const post of posts){
   meet(post,beam,v(post.c.x,beam.box.min.y,post.c.z))
   assert(close(post.box.min.y,.008))
  }
  for(const z of [-.09,0,.09])meet(beam,light,v(light.c.x,beam.box.max.y,light.c.z+z))
  const panel=width(moving,.145),head=width(moving,.213),shoe=width(moving,.166)
  const ribs=moving.filter(o=>close(o.size.x,.0305))
  assert.equal(ribs.length,10)
  for(const rib of ribs)meet(panel,rib,rib.c,v(Math.sign(rib.c.x-panel.c.x),0,0))
  meet(panel,head,v(panel.c.x,head.box.min.y,panel.c.z))
  meet(head,shoe,v(shoe.c.x,head.box.max.y,shoe.c.z))
 }
}
function cabin(room){
 const items=pieces(room),body=width(items,1.18),roof=width(items,1.287)
 meet(body,roof,v(body.c.x,body.box.max.y,body.c.z))
 const mast=items.find(n=>n.kind==='CylinderGeometry'),light=items.find(n=>n.kind==='SphereGeometry')
 meet(roof,mast,v(mast.c.x,roof.box.max.y,mast.c.z))
 // At the lower pole every incident triangle shares the same vertex.
 assert(close(mast.box.max.y,light.box.min.y)&&close(mast.c.x,light.c.x)&&close(mast.c.z,light.c.z))
 for(const sign of [-1,1]){
  const front=items.filter(o=>Math.sign(o.c.z-body.c.z)===sign)
  const glass=front.filter(o=>close(o.size.x,.184))
  assert.equal(glass.length,5)
  const door=width(front,.296),sill=width(front,1.096)
  assert(door.box.max.y<sill.box.min.y)
  for(const node of [door,sill,...glass])meet(body,node,node.c,v(0,0,sign))
  for(const node of glass)meet(sill,node,v(node.c.x,sill.box.max.y,node.c.z))
 }
}
function vessel(boat,cargo){
 const items=pieces(boat),deck=items.filter(n=>n.kind==='ExtrudeGeometry').sort((a,b)=>a.c.y-b.c.y)
 assert.equal(deck.length,3)
 for(const i of [0,1])for(const x of [-1,0,1]){
  meet(deck[i],deck[i+1],v(x,deck[i].box.max.y,0))
 }
 const lower=width(items,.788),glass=width(items,.72),roof=width(items,.854)
 meet(deck[2],lower,lower.c)
 meet(lower,glass,glass.c)
 meet(glass,roof,roof.c)
 const barrels=pieces(cargo).filter(n=>n.kind==='CylinderGeometry')
 assert.equal(barrels.length,4)
 for(const barrel of barrels)meet(deck[2],barrel,barrel.c)
}
for(const [lift,length,width] of [[1,20,6],[2,25,7],[3,25,8],[4,30,10]]){
 for(const pct of [0,10,50,90,100]){
  const k=makeKit(),values=[lift,pct,length,width],model=lock.build(k,values)
  const get=name=>k.root.getObjectByName(name)
  const boat=get('lock vessel'),radar=get('ship radar'),room=get('lock control room')
  const cargo=boat.children.find(g=>g.userData.assembly?.name==='甲板货物')
  try{
   k.root.updateMatrixWorld(true)
   const level=.668+.611*lift*pct/100
   const [used,rise,left,total]=lock.measure(values)
   assert(close(used.value,length*width*lift*pct/100)&&close(rise.value,lift*pct/100))
   assert(close(used.value+left.value,total.value))
   gates(k.root,get)
   cabin(room)
   vessel(boat,cargo)
   assert.equal(k.controls.get(boat).index,1)
   assert.equal(k.controls.get(room).index,0)
   assert.equal(k.labels.find(l=>l.text.startsWith('已升')).anchor.parent,boat)
   assert(k.labels.every(l=>l.anchor.parent!==k.root))
   let calls=0,cost=0
   k.root.traverse(o=>{
    if(!o.isMesh)return
    cost+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count??1)/3
    calls++
   })
   draws=Math.max(draws,calls)
   triangles=Math.max(triangles,cost)
   for(const view of [0,1,2,3]){
    model.setView(view)
    for(const time of [0,.81,1.52,.81]){
     model.update(time)
     k.root.updateMatrixWorld(true)
     assert(close(world(boat).y,level+.011)&&close(world(cargo).y,level+.249))
     assert(close(radar.rotation.y,time*2.185))
     assert(close(world(get(view<2?'rise pointer':'section pointer')).y,level))
     frames++
    }
    const sheet=new AssemblySheet(k.root)
    try{
     assert.deepEqual(sheet.list.map(p=>p.name).sort(),names)
     assert(sheet.list.every(p=>p.note&&p.diameter>0))
     const copies=sheet.list.flatMap(p=>p.body.children)
     let shown=0
     k.root.traverseVisible(o=>{if(o.isMesh)shown++})
     assert.equal(copies.length,shown)
     const scale=sheet.list.find(p=>p.name==='升程标尺')
     assert.equal(scale.body.children.length,3)
    }finally{sheet.dispose()}
   }
   scenes++
  }finally{dispose(k.root)}
 }
}
assert(draws<=81&&triangles<27000)
console.log('landscape-lock',{scenes,frames,groups:names.length,probes,worst,draws,triangles})
