import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {biosphereModels} from '../src/biosphere-models.js'
import {beanParts,leafParts} from '../src/biosphere.js'

const V=(...p)=>new Vector3(...p)
const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
const named=(g,name)=>g.children.filter(o=>o.userData.assembly?.name===name)
const hits=(g,p,d)=>new Raycaster(p,V(...d)).intersectObject(g,true)
const position=m=>V().setFromMatrixPosition(m)
const instances=o=>Array.from({length:o.count},(_,i)=>{
 const m=new Matrix4()
 o.getMatrixAt(i,m)
 return m
})
const box=o=>new Box3().setFromObject(o,true)
let minGap=Infinity,minShoot=Infinity
const costs={}

// The support radius of an oriented ellipsoid in the given unit direction.
function radius(m,d){
 const e=m.elements
 return Math.hypot(...[0,4,8].map(j=>d.x*e[j]+d.y*e[j+1]+d.z*e[j+2]))
}
function mesophyll(group,n,count){
 const meshes=group.children.filter(o=>o.isInstancedMesh)
 const cells=instances(meshes[0]),dots=instances(meshes[1])
 assert.equal(cells.length,n)
 assert.equal(dots.length,n*count)
 for(const [i,cell] of cells.entries()){
  const faces=new Set()
  for(const dot of dots.slice(i*count,(i+1)*count)){
   const local=position(dot).applyMatrix4(cell.clone().invert())
   faces.add(Math.sign(local.z))
   // Check attachment to the actual faceted surface, not just the ideal sphere.
   const d=position(dot).sub(position(cell)).normalize()
   const origin=position(dot).add(group.position).addScaledVector(d,.09)
   const hit=hits(meshes[0],origin,d.clone().negate().toArray()).find(h=>h.instanceId===i)
   assert(hit&&Math.abs(hit.distance-.09)<radius(dot,d)*.8,'叶绿体未贴合')
  }
  assert.equal(faces.size,2)
  for(const other of cells.slice(i+1)){
   const d=position(cell).sub(position(other)),length=d.length()
   d.normalize()
   assert(length>radius(cell,d)+radius(other,d),'相邻叶肉细胞相交')
  }
 }
 return cells
}
function leafSection([top,palisade,spongy,bottom]){
 assert.equal(top.children[0].count,27)
 assert.equal(bottom.children[0].count,26)
 mesophyll(palisade,33,5)
 const cells=mesophyll(spongy,30,3)
 const [vein]=named(spongy,'叶脉')
 assert(vein.userData.assembly.note.includes('木质部')&&vein.userData.assembly.note.includes('韧皮部'))
 for(const cell of cells){
  const r=position(cell).sub(vein.position)
  r.z=0
  const distance=r.length()
  assert(distance>radius(cell,r.normalize())+.221)
 }
 for(const side of [-1,1]){
  // Both end faces have two open xylem conduits above three smaller cells.
  const through=(x,y)=>hits(vein,vein.localToWorld(V(x,y,1.2*side)),[0,0,-side])
  for(const x of [-.089,.089]){
   assert.equal(through(x,.065).length,0)
   near(through(x+.063,.065)[0].point.z,.978*side)
  }
  for(const [x,y] of [[-.102,-.082],[0,-.116],[.102,-.082]]){
   assert.equal(through(x,y)[0].object.geometry.type,'CylinderGeometry')
  }
 }
 const guards=named(bottom,'保卫细胞')
 assert.equal(guards.length,2)
 assert(box(guards[0]).max.x<box(guards[1]).min.x)
 for(const guard of guards){
  const p=guard.geometry.attributes.position
  for(let i=0;i<p.count;i++){
   // Even the bevel must lie inside the inscribed radius of the 40-sided socket.
   assert(Math.hypot(p.getX(i)/.31,p.getZ(i)/.3035)<Math.cos(Math.PI/40))
  }
 }
 for(const sign of [-1,1]){
  const upward=(x,z)=>hits(bottom,V(x*sign,-2,.68+z),[0,1,0])
  assert.equal(upward(.048,0).length,0)
  assert(guards.includes(upward(.048,.19)[0].object))
  assert(guards.includes(upward(.13,0)[0].object))
  assert(upward(.3,.23).length)
 }
}

function closedSection(geometry){
 const edges=new Map(),a=geometry.index.array
 for(let i=0;i<a.length;i++){
  const u=a[i],v=a[i%3===2?i-2:i+1]
  assert(u!==v)
  const key=Math.min(u,v)+'/'+Math.max(u,v)
  const item=edges.get(key)||[0,0]
  item[0]++
  item[1]+=Math.sign(u-v)
  edges.set(key,item)
 }
 for(const item of edges.values())assert.deepEqual(item,[2,0])
}
function beanSection([skin,cotyledons,bud,axis,root]){
 const coat=skin.children[0],spots=skin.children.find(o=>o.isInstancedMesh)
 closedSection(coat.geometry)
 assert.equal(named(skin,'种脐').length,1)
 assert.equal(spots.count,24)
 for(const [i,m] of instances(spots).entries()){
  const side=i%2?-1:1,p=skin.localToWorld(position(m))
  const hit=hits(coat,V(p.x,p.y,side),[0,0,-side])[0]
  assert(hit&&Math.abs(hit.point.z-p.z)<.012,'种皮斑纹脱离表面')
 }
 const [a,b]=cotyledons.children
 const lobe=a.children[0].geometry
 assert.equal(lobe,b.children[0].geometry)
 closedSection(lobe)
 for(const l of [a,b]){
  const back=x=>l.worldToLocal(hits(l,l.localToWorld(V(x,0,-1.2)),V(0,0,1).applyQuaternion(l.quaternion).toArray())[0].point).z
  const side=l===a?-1:1
  assert(back(side*.201)<back(side*.84)-.09)
  assert(back(side*.201)<back(0)-.003)
 }
 for(const shoot of bud.children.slice(1)){
  const [blade,...ridges]=shoot.children
  assert.equal(ridges.length,2)
  for(const ridge of ridges)for(let i=0;i<=16;i++){
   const p=ridge.geometry.parameters.path.getPointAt(i/16)
   near(p.clone().divide(blade.scale).length(),1,.021)
  }
 }
 // Both cotyledons only translate outwards. Sweep the embryo vertices
 // against the two inner surfaces at their closest approach.
 const samples=new Map()
 for(const organ of [bud,axis,root])organ.traverse(o=>{
  if(!o.geometry)return
  const p=o.geometry.attributes.position
  for(let i=0;i<p.count;i++){
   const point=o.localToWorld(V().fromBufferAttribute(p,i))
   samples.set(point.toArray().map(x=>x.toFixed(4)).join(),point)
  }
 })
 for(const p of samples.values()){
  const sign=p.x<axis.position.x?-1:1
  const hit=hits(sign<0?a:b,V(axis.position.x,p.y,p.z),[sign,0,0])[0]
  if(hit)minShoot=Math.min(minShoot,sign*(hit.point.x-p.x))
 }
 assert(minShoot>.08&&Number.isFinite(minShoot))
 for(const [lower,upper] of [[root,axis],[axis,bud]]){
  const join=box(lower).max.y-box(upper).min.y
  assert(join>0&&join<.016)
 }
}

for(const [id,names] of [['leaf',leafParts],['bean',beanParts]]){
 for(let n=1;n<=names.length;n++)for(let step=0;step<4;step++){
  const k=makeKit()
  biosphereModels[id](k,[n],step)
  const groups=names.map((name,i)=>{
   const g=k.root.getObjectByName('part-'+(i+1))
   assert.equal(g.userData.assembly.name,name)
   assert.deepEqual(k.controls.get(g),{index:0,value:i+1})
   return g
  })
  assert(k.labels.some(l=>l.text.includes(names[n-1])))
  let meshes=0,triangles=0
  const geos=new Set()
  k.root.traverse(o=>{
   if(!o.geometry)return
   meshes++
   geos.add(o.geometry)
   triangles+=(o.geometry.index||o.geometry.attributes.position).count/3*(o.isInstancedMesh?o.count:1)
  })
  const cost=[meshes,triangles,geos.size]
  costs[id]??=cost
  assert.deepEqual(cost,costs[id])
  assert(meshes<=25&&triangles<=(id==='leaf'?61000:20000))
  for(const t of [0,.125,.25,.347,.5,.625,.75,.875,1]){
   for(const tick of k.ticks)tick(t)
   k.root.updateMatrixWorld(true)
   const s=Math.sin(Math.PI*t)**2
   const bounds=groups.map(box)
   if(id==='leaf'){
    if(n===1&&!step&&!t)leafSection(groups)
    for(let j=1;j<4;j++)minGap=Math.min(minGap,bounds[j-1].min.y-bounds[j].max.y)
    near(groups[2].position.y,-.58-.092*(.36+.64*s))
    const probe=V(0,-2,.68)
    assert.equal(hits(groups[2],probe,[0,1,0]).length,0)
    assert.equal(hits(groups[3],probe,[0,1,0]).length,0)
   }else{
    if(n===1&&!step&&!t)beanSection(groups)
    assert(bounds[0].max.x<bounds[1].min.x)
    const [a,b]=groups[1].children
    near(a.position.x,.703-1.004-.129*s)
    near(b.position.x,.703+1.004+.129*s)
    near(a.rotation.y,.273)
    near(b.rotation.y,-.273)
   }
   for(const bound of bounds)assert(bound.min.x>-4.1&&bound.max.x<4.1&&bound.min.y>-2.46&&bound.max.y<2.49)
  }
  dispose(k.root)
 }
}
assert(minGap>.03)
console.log('biosphere · 36 scenes · 324 frames · meshes/triangles/geometries',costs,
 '· layer clearance',minGap.toFixed(4),'· embryo clearance',minShoot.toFixed(4))
