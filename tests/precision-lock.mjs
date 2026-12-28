import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {lock} from '../src/landscape-lock.js'
import {AssemblySheet} from '../src/bench-assembly.js'

const vec=(...a)=>new T.Vector3(...a),near=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<eps,a+' ≠ '+b)
const world=o=>o.getWorldPosition(vec())
function parts(group){
 const rows=[]
 for(const batch of group.children){
  if(!batch.isInstancedMesh||batch.instanceMatrix.usage===T.DynamicDrawUsage)continue
  const geo=batch.geometry
  if(!geo.boundingBox)geo.computeBoundingBox()
  for(let i=0;i<batch.count;i++){
   const matrix=new T.Matrix4()
   batch.getMatrixAt(i,matrix)
   matrix.premultiply(batch.matrixWorld)
   const box=geo.boundingBox.clone().applyMatrix4(matrix)
   rows.push({type:geo.type,box,p:vec().setFromMatrixPosition(matrix),size:box.getSize(vec()),matrix})
  }
 }
 return rows
}
function checkDisplay(root,panel){
 const sheet=new AssemblySheet(root)
 try{
  sheet.index=sheet.list.findIndex(part=>part.name==='补水量读数屏')
  assert(sheet.selected?.note)
  sheet.arrange([960,600],.25,.2,1)
  const {body}=sheet.selected
  assert(body.getObjectByName('volume display face'))
  assert.equal(body.children.reduce((sum,o)=>sum+(o.isInstancedMesh?o.count:1),0),5)
  const copies=sheet.list.flatMap(part=>part.body.children)
  for(const node of panel.children){
   const matches=copies.filter(o=>o.geometry===node.geometry&&o.matrix.equals(node.matrixWorld))
   assert.equal(matches.length,1,'读数屏部件遗漏或重复')
   assert.equal(matches[0].parent,body)
   if(node.isInstancedMesh)assert.deepEqual(matches[0].instanceMatrix.array,node.instanceMatrix.array)
  }
 }finally{sheet.dispose()}
}
const swept=new Map()
let scenes=0,frames=0,tris=0,calls=0,clearance=1,guideGap=1
for(const lift of [1,2,3,4])for(const length of [20,25,30])for(const width of [6,7,8,9,10]){
 for(const pct of [0,50,100]){
  const kit=makeKit(),values=[lift,pct,length,width],model=lock.build(kit,values)
  const find=name=>kit.root.getObjectByName(name)
  const boat=find('lock vessel'),panel=find('volume display'),floor=panel.parent
  const pipe=floor.children.find(n=>n.userData.assembly?.name==='旁通水路')
  const pulse=pipe.children.find(n=>n.instanceMatrix?.usage===T.DynamicDrawUsage)
  assert.equal(!!pulse,pct===50)
  const level=.668+.611*lift*pct/100
  const tick=(time,view)=>{
   model.setView(view)
   model.update(time)
   kit.root.updateMatrixWorld(true)
   near(world(boat).y,level+.011)
   near(world(find('section pointer')).y,level)
   near(world(find('rise pointer')).y,level)
   assert.equal(find('section wall').visible,view<2)
   assert.equal(find('section pointer').parent.visible,view>=2)
   if(lift===3&&length===25&&width===8)checkDisplay(kit.root,panel)
   frames++
   const state=Array.from(pulse?.instanceMatrix.array??[])
   boat.traverse(n=>{if(n.isGroup)state.push(...n.matrixWorld.elements)})
   return state
  }
  const initial=tick(.31,2)
  for(let v=0;v<4;v++)assert.notDeepEqual(tick(v/3,v),initial)
  assert.deepEqual(tick(.31,2),initial)
  const deck=parts(floor).find(n=>n.size.x>12&&Math.abs(n.p.y+.047)<1e-5).box
  const room=[...kit.controls.keys()].find(o=>o.position.z<0&&o.position.y>1)
  const basin=room.parent,fixtures=parts(basin)
  const wall=basin.children.find(o=>o.isGroup&&o.position.z<0&&o.position.x===0)
  const masonry=parts(wall)
  const cap=masonry.find(n=>n.p.x===0&&Math.abs(n.size.y-.106)<1e-5).box
  const platform=fixtures.find(n=>Math.abs(n.size.x-1.788)<1e-5).box
  const columns=fixtures.filter(n=>Math.abs(n.size.x-.129)<1e-5)
  assert.equal(columns.length,2)
  for(const {box} of columns){
   near(box.min.y,deck.max.y)
   near(box.max.y,platform.min.y)
  }
  near(platform.max.y,Math.min(...parts(room).map(n=>n.box.min.y)))
  near(platform.min.y,cap.max.y)
  // Sample the actual flat contact strip between the two rounded edges.
  const ray=new T.Raycaster(vec(0,cap.max.y+.025,cap.min.z+.027),vec(0,-1,0),0,.05)
  for(const group of [basin,wall])near(ray.intersectObjects(group.children,false)[0].point.y,cap.max.y)
  const guards=masonry.filter(n=>n.type==='CylinderGeometry'&&n.p.y>cap.max.y&&Math.abs(n.p.x)<cap.max.x)
  assert(guards.length&&guards.every(n=>n.box.min.z>platform.max.z+.01),'护栏或系船柱穿入控制室平台')
  const stand=parts(find('section pointer').parent).filter(n=>n.type==='BoxGeometry')
  const foot=stand.find(n=>n.p.y<.1),leg=stand.find(n=>n.p.y>.2&&n.p.y<.5)
  assert(deck.intersectsBox(foot.box)&&leg.box.intersectsBox(foot.box))
  assert(stand.some(n=>n.p.y>.65&&n.box.intersectsBox(leg.box)))
  const board=parts(panel),feet=board.filter(n=>n.p.y<.1)
  assert.equal(feet.length,2)
  for(const {box} of feet){
   assert(box.intersectsBox(board[0].box)&&box.intersectsBox(deck))
   near(box.min.y,deck.max.y,.001)
  }
  const hardware=parts(pipe),wheels=hardware.filter(n=>n.type==='TorusGeometry')
  // The last cross-section must be submerged between the hull and the
  // chamber wall, even when the boat's keel is below the top of the pipe.
  const hull=parts(boat).filter(n=>n.type==='ExtrudeGeometry').sort((a,b)=>a.p.y-b.p.y)[0].box
  const water=parts(find('chamber')).find(n=>n.size.y>.6).box
  const tube=pipe.children.find(o=>o.geometry?.type==='TubeGeometry').geometry
  const ring=tube.attributes.position,outlet=hardware.find(n=>n.type==='TubeGeometry')
  for(let i=ring.count-tube.parameters.radialSegments-1;i<ring.count;i++){
   const point=vec().fromBufferAttribute(ring,i).applyMatrix4(outlet.matrix)
   assert(water.containsPoint(point)&&point.z>hull.max.z+.15,'旁通管出口侵入船底或伸出水体')
  }
  assert.equal(wheels.length,2)
  for(const wheel of wheels){
   const spokes=hardware.filter(n=>n.type==='CylinderGeometry'&&
    Math.abs(vec().setFromMatrixColumn(n.matrix,1).length()-.111)<1e-6&&n.p.distanceTo(wheel.p)<.11)
   assert.equal(spokes.length,4)
   for(const spoke of spokes){
    const start=vec(0,-.5,0).applyMatrix4(spoke.matrix)
    const end=vec(0,.5,0).applyMatrix4(spoke.matrix)
    near(start.distanceTo(wheel.p),.044)
    near(end.distanceTo(wheel.p),.155)
    assert(end.distanceTo(wheel.p)<wheel.size.x/2)
   }
   const hub=hardware.find(n=>n.p.distanceTo(wheel.p)<1e-5&&n.type==='CylinderGeometry')
   assert(hub.size.x/2>.044)
   assert(hardware.some(n=>n.size.y>.3&&n.type==='CylinderGeometry'&&n.box.intersectsBox(hub.box)))
  }
  for(const end of ['upper','lower'])for(const side of [-1,1]){
   const door=find(end+' gate '+side)
   const structure=kit.root.children.flatMap(o=>o.children).find(o=>o!==door&&!o.name&&
    o.userData.assembly?.name===door.userData.assembly.name&&Math.sign(o.position.z)===side)
   const frameParts=parts(structure),leaf=parts(door)
   const key=[lift,length,width,door.name].join()
   const span=swept.get(key)??new T.Box3()
   for(const {box} of leaf)span.union(box)
   swept.set(key,span)
   const guide=frameParts.find(n=>Math.abs(n.size.x-.245)<1e-5).box
   const slider=leaf.find(n=>Math.abs(n.size.x-.166)<1e-5).box
   assert(guide.min.z<slider.min.z&&guide.max.z>slider.max.z)
   assert(guide.min.x<slider.min.x&&guide.max.x>slider.max.x)
   guideGap=Math.min(guideGap,guide.min.y-slider.max.y)
   near(guide.min.y-slider.max.y,.0015)
   // The swept union covers intermediate positions between closed and fully
   // retracted, including the leading edges, top shoe and diagonal braces.
   for(const {box} of frameParts)assert(!span.intersectsBox(box))
   near(span.min.y-deck.max.y,.001)
   const stop=frameParts.find(n=>Math.abs(n.size.x-.491)<1e-5).box
   if(pct===100){
    const gap=side>0?stop.min.z-span.max.z:span.min.z-stop.max.z
    near(gap,.02)
    clearance=Math.min(clearance,gap)
   }
  }
  let count=0,cost=0
  kit.root.traverse(o=>{
   if(!o.isMesh)return
   count++
   cost+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.count??1)
  })
  calls=Math.max(calls,count)
  tris=Math.max(tris,cost)
  scenes++
  dispose(kit.root)
 }
}
assert.equal(swept.size,240)
assert(calls<85&&tris<27000)
console.log('landscape-lock',{scenes,frames,clearance,guideGap,tris,calls})
