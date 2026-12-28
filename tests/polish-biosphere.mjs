import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {biosphereModels} from '../src/biosphere-models.js'
import {molecules,masses,relativeMass} from '../src/biosphere.js'

const v=(...args)=>new Vector3(...args)
const close=(a,b,e=2e-6)=>assert(Math.abs(a-b)<e,a+' ≠ '+b)
const matrix=(o,i)=>{const m=new Matrix4();o.getMatrixAt(i,m);return m}
const position=o=>o.getWorldPosition(v())
const box=o=>new Box3().setFromObject(o,true)
const points=o=>{
 const p=o.geometry.attributes.position
 return Array.from({length:p.count},(_,i)=>o.localToWorld(v().fromBufferAttribute(p,i)))
}
const checks={},costs={}
let scenes=0,frames=0,maxError=0,minGap=Infinity,chainGap=Infinity,wingGap=Infinity

checks.bean=({n,one,parts})=>{
 const bud=one('part-3'),[stem,,left,right]=bud.children
 const [ring]=parts('部位标记')
 const middle=position(stem).x
 assert(box(left).max.x<middle-.003&&box(right).min.x>middle+.003,'两侧幼叶越过芽轴中线')
 for(const shoot of [left,right]){
  // Trace inward to the stem at the actual basal pole of the tilted
  // ellipsoid. Clearing the opposite blade must not detach the leaf.
  const blade=shoot.children[0],base=blade.localToWorld(v(0,-1,0))
  const radial=base.clone().sub(position(stem)).setY(0).normalize()
  const from=base.clone().addScaledVector(radial,.1)
  const contact=new Raycaster(from,radial.negate()).intersectObject(stem)[0]
  assert(contact&&contact.distance>.09&&contact.distance<.099,'幼叶基部与芽轴未贴合')
 }
 return ()=>{
  if(n===3)assert(box(ring).min.z>box(bud).max.z+.01,'胚芽金环穿进幼叶')
 }
}

checks.butterfly=({one,parts})=>{
 const larva=one('stage-2')
 const legs=larva.children.filter(o=>o.geometry?.type==='CylinderGeometry')
 const pads=larva.children.find(o=>o.isInstancedMesh)
 assert.equal(legs.length,7)
 assert.equal(pads.count,7)
 const front=parts('前翅'),back=parts('后翅')
 for(const g of [...front,...back]){
  const veins=g.children.filter(o=>o.geometry?.type==='TubeGeometry')
  assert(veins.length>=5)
  for(const vein of veins){
   assert.equal(vein.count,2)
   const r=vein.geometry.parameters.radius
   assert(Math.abs(matrix(vein,0).elements[14]-.043)<r&&Math.abs(matrix(vein,1).elements[14])<r)
  }
 }
 return t=>{
  for(const [i,leg] of legs.entries()){
   const p=larva.worldToLocal(leg.localToWorld(v(0,.5,0)))
   close(p.distanceTo(v().setFromMatrixPosition(matrix(pads,i))),0)
   const y=-.308+.077*Math.sqrt(1-(p.x/.672)**2-(p.z/.299)**2)
   assert(p.y>y&&p.y-y<.014)
   const joint=larva.worldToLocal(leg.localToWorld(v(0,-.5,0)))
   close(joint.y,.053+.097*Math.cos(1.17*i)+.045*Math.sin(2*Math.PI*t-i*.59))
  }
  for(const [i,o] of front.entries()){
   close(o.rotation.y,back[i].rotation.y)
   close(o.rotation.y,o.scale.x*(.244+.407*Math.sin(6*Math.PI*t)))
   const distance=(o.position.z-back[i].position.z)*Math.cos(o.rotation.y)
   wingGap=Math.min(wingGap,distance-(.045+.012)-(.002+.012))
  }
 }
}
checks.molarmass=({n,s,all,parts})=>{
 const rails=parts('质量条底座'),counts=Object.entries(molecules[n-1][2])
 for(const [i,[element,q]] of counts.entries()){
  const bars=all('bar-'+element),[base,ticks]=rails[i].children
  assert.equal(bars.length,q)
  for(const o of bars)close(box(o).min.y,box(base).max.y)
  for(let side=0;side<2;side++){
   const graduation=index=>v().setFromMatrixPosition(matrix(ticks,index*2+side)).x
   for(let j=0;j<32;j++)close(graduation(j+1)-graduation(j),.081)
   close(box(bars[0]).min.x-.0045,graduation(0))
   close(box(bars.at(-1)).max.x+.0045,graduation(q*masses[element]))
  }
 }
 const cursors=all('测量光标')
 return t=>{
  assert.equal(cursors.length,s<2?2:1)
  for(const [j,o] of cursors.entries()){
   const [element,q]=counts[j]
   close(o.position.x,s<2?.167+.081*t*q*masses[element]:.121+.073*t*relativeMass(n))
  }
 }
}
function gauge({id,one,n,all}){
 const octa=id==='octa',bead=one('夹角指示点'),ruler=bead.parent
 const directions=octa?all('ligand-B').reverse():all('domain')
 const a=directions[0].position.clone().normalize(),b=directions[!octa&&n===5?2:1].position.clone().normalize()
 const rods=ruler.parent.children.filter(o=>o.geometry?.type==='CylinderGeometry')
 assert.equal(rods.length,octa?18:({2:2,3:6,4:10,5:14,6:18})[n])
 close(a.dot(ruler.position),0)
 close(b.dot(ruler.position),0)
 const ticks=ruler.children.find(o=>o.isInstancedMesh)
 assert.equal(ticks.count,Math.ceil(a.angleTo(b)*18/Math.PI-1e-8)+1)
 return t=>{
  close(a.angleTo(bead.position),t*a.angleTo(b))
  const p=position(bead)
  for(const rod of rods){
   const q=rod.worldToLocal(p.clone()),{height,radiusTop}=rod.geometry.parameters
   const d=Math.hypot(q.x,q.z,Math.max(0,Math.abs(q.y)-height/2))
   minGap=Math.min(minGap,d-radiusTop-.061)
  }
 }
}
checks.vsepr=checks.octa=gauge
checks.isomers=({n,all,parts})=>{
 const carbons=all('pentane-C'),atoms=[...carbons,...all('pentane-H')]
 const path=([null,[0,1,2,3,4],[0,1,2,3],[1,0,2]])[n].map(j=>carbons[j].position)
 const [marker]=parts('最长链指示点')
 for(const link of all('pentane-link')){
  const ends=link.userData.vertices.map(j=>carbons[j].position)
  const profile=link.geometry.parameters.points
  for(const [i,p] of [profile[0],profile.at(-1)].entries()){
   const d=v(p.x,p.y,0).applyMatrix4(link.matrix).distanceTo(ends[i])
   assert(d>.244&&d<.253)
  }
 }
 return t=>{
  const u=t*(path.length-1),j=Math.min(Math.floor(u),path.length-2)
  const shift=marker.position.clone().sub(path[j].clone().lerp(path[j+1],u-j))
  close(shift.length(),.364)
  for(const p of path)close(shift.dot(p.clone().sub(path[0])),0)
  for(const atom of atoms)chainGap=Math.min(chainGap,marker.position.distanceTo(atom.position)-atom.geometry.parameters.radius-.084)
 }
}
checks.ethane=({k,n,one,all})=>{
 const end=one('rear-end'),chart=end.parent.parent,tip=end.children[1]
 assert.equal(end.userData.index,0)
 const p=chart.worldToLocal(tip.localToWorld(v(0,tip.geometry.parameters.height/2,0)))
 const rail=chart.children[0].children[0]
 close(Math.hypot(p.x,p.y),rail.geometry.parameters.radius)
 close(Math.atan2(p.y,p.x)-rail.rotation.z,n*Math.PI/180)
 assert(p.z-rail.position.z>tip.geometry.parameters.radiusTop+rail.geometry.parameters.tube)
 const projected=position(end)
 assert.equal(k.controls.get(end).project(projected.x,projected.y)[0],n)
 for(const atom of all('carbon')){
  const joint=atom.parent.children.find(o=>o.userData.assembly?.name===(atom.position.z>0?'前端':'后端')+' C—H 单键')
  const sleeves=joint.children.filter(o=>o.geometry.parameters.radiusBottom===.087)
  assert.equal(sleeves.length,3)
  for(const o of sleeves)assert(Math.hypot(o.position.distanceTo(atom.position)-o.geometry.parameters.height/2,.087)<.318)
 }
 const rings=chart.children.flatMap(o=>o.children.filter(c=>c.geometry?.type==='TorusGeometry'&&c.geometry.parameters.radius<.25))
 assert.equal(rings.length,2)
 // Look into both cut ends of the fixed rail and the swept orange arc.
 const arcs=rail.parent.children.filter(o=>o.geometry?.type==='TorusGeometry')
 assert.equal(arcs.length,n?2:1)
 for(const arc of arcs)for(const end of [0,1]){
  const {radius,tube,arc:extent}=arc.geometry.parameters,a=extent*end
  const inward=v(-Math.sin(a),Math.cos(a),0).multiplyScalar(end?-1:1)
  const start=v(radius*Math.cos(a),radius*Math.sin(a),tube*.31).addScaledVector(inward,-.01)
  const ray=new Raycaster(arc.localToWorld(start),inward.transformDirection(arc.matrixWorld),0,.02)
  const hit=ray.intersectObject(arc)[0]
  assert(hit,'二面角弧尺端口未封闭')
  close(hit.distance,.01)
 }
 return t=>{for(const ring of rings){
  close(ring.scale.x,1+.046*Math.sin(t*2*Math.PI))
  const [bond,atom]=ring.parent.children
  close(ring.position.x,atom.position.x);close(ring.position.y,atom.position.y)
  const {radius,tube}=ring.geometry.parameters
  assert((radius-tube)*ring.scale.x>atom.geometry.parameters.radius)
  const a=box(ring),b=box(bond)
  assert(a.min.z>b.max.z+.01||b.min.z>a.max.z+.01,'纽曼投影端点金环穿入键杆')
 }}
}
checks.membrane=({k,n,parts})=>{
 const [ring]=parts('膜区标记'),items=[]
 k.root.traverse(o=>{
  if(!o.isInstancedMesh)return
  for(let i=0;i<o.count;i++){
   const m=matrix(o,i),p=v().setFromMatrixPosition(m),s=v().setFromMatrixScale(m)
   // Unit sphere or unit cylinder. Use an enclosing radius so the
   // clearance covers every face, including between the sampled vertices.
   const r=o.geometry.type==='CylinderGeometry'?Math.hypot(s.x,s.y/2):Math.max(s.x,s.y,s.z)
   items.push({o,i,p,r})
  }
 })
 return ()=>{
  const {radius,tube}=ring.geometry.parameters,scale=ring.scale.x
  const enclosed=new Set(),d=v()
  for(const {o,i,p,r} of items){
   d.copy(p).applyMatrix4(o.matrixWorld).sub(ring.position)
   const radial=Math.hypot(d.x,d.y)
   assert(Math.hypot(radial-radius*scale,d.z)>tube*scale+r+.01,'呼吸金环穿入磷脂或水分子')
   if(radial+r>=(radius-tube)*scale||Math.abs(d.z)>.3)continue
   if(o.name==='water-O'||o.name==='polar-heads')enclosed.add(o.name)
   if(o.name==='tail-beads-1'&&i%9===8)enclosed.add(i<o.count/2?'下层尾端':'上层尾端')
  }
  for(const name of [['water-O'],['polar-heads'],['下层尾端','上层尾端']][n-1]){
   assert(enclosed.has(name),'标记应对准'+name)
  }
 }
}
checks.bcc=({all,one,parts})=>{
 const corners=all('corner'),center=points(one('center'))
 assert.equal(corners.length,8)
 for(const part of corners){
  const [shell,cuts]=part.children,outer=points(shell)
  const key=p=>p.toArray().map(q=>q.toFixed(6)).join()
  const edge=new Set(outer.map(key))
  for(const p of points(cuts))assert(p.distanceTo(part.position)<1e-7||edge.has(key(p)))
  const contact=part.position.clone().multiplyScalar(.5)
  for(const cloud of [outer,center]){
   const d=Math.min(...cloud.map(p=>p.distanceTo(contact)))
   maxError=Math.max(maxError,d)
  }
 }
 const marker=parts('体对角线').find(o=>o.isGroup)
 return t=>close(marker.position.distanceTo(corners[1].position.clone().lerp(corners[6].position,t)),0)
}
const restore=geometryCanvas()
try{
 const ranges={butterfly:[1,4],molarmass:[1,4],vsepr:[2,6],isomers:[1,3],ethane:[0,120,10],bcc:[250,400,25],octa:[1,5]}
 ranges.bean=[1,5]
 ranges.membrane=[1,3]
 for(const [id,[lo,hi,step=1]] of Object.entries(ranges))for(let n=lo;n<=hi;n+=step)for(let s=0;s<4;s++){
  const k=makeKit(),all=name=>k.root.getObjectsByProperty('name',name)
  const parts=name=>{const result=[];k.root.traverse(o=>{if(o.userData.assembly?.name===name)result.push(o)});return result}
  biosphereModels[id](k,[n],s)
  const move=t=>{for(const tick of k.ticks)tick(t);k.root.updateMatrixWorld(true)}
  const snapshot=()=>{
   const state=[]
   k.root.traverse(o=>state.push(...o.matrixWorld.elements,o.material?.emissiveIntensity??0))
   return state
  }
  move(0)
  const initial=snapshot(),check=checks[id]({id,k,n,s,all,one:name=>all(name)[0],parts})
  let count=0
  k.root.traverse(o=>{if(o.isMesh)count++})
  costs[id]=Math.max(costs[id]||0,count)
  for(let i=0;i<=24;i++){move(i/24);check(i/24);frames++}
  move(0)
  assert.deepEqual(snapshot(),initial)
  dispose(k.root)
  scenes++
 }
}finally{restore()}
assert(maxError<1e-6&&chainGap>.015&&minGap>.009&&wingGap>.012)
console.log({scenes,frames,wingGap,minGap,chainGap,maxError,costs})
