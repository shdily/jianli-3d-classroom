import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {natureModels} from '../src/nature-models.js'

const near=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' ≠ '+b)
const bbox=o=>new T.Box3().setFromObject(o,true)
const vector=()=>new T.Vector3()
function instances(o){
 o.geometry.computeBoundingBox()
 return Array.from({length:o.count},(_,i)=>{
  const m=new T.Matrix4()
  o.getMatrixAt(i,m)
  return o.geometry.boundingBox.clone().applyMatrix4(m.premultiply(o.matrixWorld))
 })
}
function stamp(o,positive=false){
 const mark=o.children.find(c=>c.geometry.type==='BufferGeometry')
 const a=mark.geometry.attributes.position
 const b=bbox(mark).getSize(vector())
 assert.equal(b.y/b.x>.9,positive)
 for(let i=0;i<a.count;i++){
  const p=vector().fromBufferAttribute(a,i)
  assert(p.length()>.99&&p.length()<1.028)
 }
 near(mark.scale.x,o.geometry.parameters.radius)
}
const costs={},stats={scenes:0,frames:0,minArrowClearance:Infinity,minMarkerClearance:Infinity}
function inspect(id,args,step,check){
 const k=makeKit()
 try{
  natureModels[id](k,args,step)
  const parts=name=>k.root.children.filter(o=>o.userData.assembly?.name===name)
  let triangles=0,meshes=0
  k.root.traverse(o=>{
   if(!o.isMesh)return
   assert(o.material.isMaterial)
   triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.isInstancedMesh?o.count:1)/3
   meshes++
  })
  if(!costs[id]||triangles>costs[id].triangles)costs[id]={triangles,meshes}
  k.root.updateMatrixWorld(true)
  const sample=check(k,parts,...args)
  const times=[0,.125,.25,.5,.75,.875,1,0]
  if(id==='shells')for(let j=0;j<args[0];j++)times.push((j+.5)/args[0])
  if(id==='salt')for(let j=0;j<args[0];j++)times.push(j/args[0])
  const first=[]
  for(const t of times){
   for(const tick of k.ticks)tick(t)
   k.root.updateMatrixWorld(true)
   const current=[]
   k.root.traverse(o=>{
    assert(o.matrixWorld.elements.every(Number.isFinite))
    if(!t)current.push(...o.matrixWorld.elements,o.visible,o.material?.emissiveIntensity)
   })
   if(!t){
    if(!first.length)first.push(...current)
    else assert.deepEqual(first,current)
   }
   sample(t)
   stats.frames++
  }
  stats.scenes++
 }finally{dispose(k.root)}
}

function globeClearance(earth){
 // The globe is inside its nominal sphere. The atmosphere contains
 // a sphere whose radius is the least distance to a supporting face.
 const triangle=new T.Triangle(),origin=vector(),temp=vector(),matrix=new T.Matrix4()
 let inner=Infinity,outer=0,atmosphere=Infinity
 for(const o of earth.children.filter(o=>o.isMesh)){
  const {index,attributes:{position}}=o.geometry
  for(let n=0;n<(o.isInstancedMesh?o.count:1);n++){
   if(o.isInstancedMesh){o.getMatrixAt(n,matrix);matrix.premultiply(o.matrix)}
   else matrix.copy(o.matrix)
   for(let i=0;i<index.count;i+=3){
    triangle.a.fromBufferAttribute(position,index.getX(i)).applyMatrix4(matrix)
    triangle.b.fromBufferAttribute(position,index.getX(i+1)).applyMatrix4(matrix)
    triangle.c.fromBufferAttribute(position,index.getX(i+2)).applyMatrix4(matrix)
    if(o.geometry.type==='SphereGeometry'){
     atmosphere=Math.min(atmosphere,triangle.getNormal(temp).dot(triangle.a))
    }else{
     inner=Math.min(inner,triangle.closestPointToPoint(origin,temp).length())
     outer=Math.max(outer,triangle.a.length(),triangle.b.length(),triangle.c.length())
    }
   }
  }
 }
 assert(Number.isFinite(atmosphere)&&outer>=inner)
 assert(inner-earth.geometry.parameters.radius>.00005,'经纬线穿入地球表面')
 assert(atmosphere-outer>.0001,'经纬线穿出大气层')
}

function planets(k,parts,selected){
 const ruler=parts('行星顺序尺')[0]
 const tick=ruler.children.find(o=>o.isMesh&&!o.isInstancedMesh)
 const marker=k.root.children.find(o=>o.isGroup&&o.userData.helper)
 const marks=[bbox(tick),...instances(ruler.children.find(o=>o.isInstancedMesh))]
 assert.equal(marks.length,8)
 for(const [planet,control] of k.controls){
  assert(marks.some(b=>Math.abs(b.getCenter(vector()).x-planet.position.x)<1e-6))
  if(control.value===selected)near(tick.position.x,planet.position.x)
 }
 for(const earth of [...parts('地球'),...parts('放大图 · 地球')])globeClearance(earth)
 return ()=>{
  const ring=bbox(marker)
  near(ring.getCenter(vector()).x,tick.position.x)
  const gap=ring.min.y-Math.max(...marks.map(b=>b.max.y))
  assert(gap>.012,'选中环碰到行星顺序尺')
  stats.minRulerClearance=Math.min(stats.minRulerClearance??Infinity,gap)
 }
}

function shells(k,parts,z){
 const atom=k.root.children[0],keypad=parts('元素选择键')[0]
 const dots=atom.children.filter(o=>o.geometry?.parameters?.radius===.104)
 const highlights=atom.children.filter(o=>o.userData.helper)
 assert.equal(dots.length,z)
 assert.equal(highlights.length,z)
 assert.equal(k.controls.size,10)
 for(const [j,dot] of dots.entries()){
  near(dot.position.length(),j<2?.844:1.61)
  stamp(dot)
  const layer=atom.children.find(o=>o!==dot&&o.userData.assembly===dot.userData.assembly)
  const vertices=layer.geometry.attributes.position
  for(let i=0;i<vertices.count;i++){
   assert(vector().fromBufferAttribute(vertices,i).distanceTo(dot.position)>.098)
  }
 }
 for(const [key,{value}] of k.controls){
  near(bbox(key).min.y,bbox(keypad.children[0]).max.y)
  const pips=instances(key.children[0])
  for(const dir of [-1,1])assert.equal(pips.filter(p=>Math.sign(p.getCenter(vector()).z)===dir).length,value)
 }
 const initial=dots.map(o=>o.position.clone())
 return t=>{
  assert.equal(highlights.filter(o=>o.visible).length,t===1?0:1)
  dots.forEach((dot,j)=>{
   near(dot.position.distanceTo(initial[j]),0)
   const active=Math.floor(t*z)===j
   assert.equal(highlights[j].visible,active)
   assert.equal(dot.material.emissiveIntensity>1,active)
   if(active)assert(bbox(highlights[j]).min.y>bbox(keypad).max.y)
  })
 }
}

function salt(k,parts,d,type){
 const [core,...neighbors]=k.controls.keys(),r=core.geometry.parameters.radius
 const cursors=k.root.children.filter(o=>o.name==='测量光标')
 stamp(core,type===1)
 assert.equal(neighbors.length,2*d)
 assert.equal(cursors.length,neighbors.length)
 const outer=neighbors[0].geometry.parameters.radius
 for(const [j,o] of neighbors.entries()){
  stamp(o,type!==1)
  near(o.position.length(),1.47)
  near(o.position.getComponent(Math.floor(j/2)),j%2?1.47:-1.47)
  assert.equal(o.material,neighbors[j^1].material)
  assert.equal(k.controls.get(o).value,3-type)
 }
 const guides=instances(k.root.children.find(o=>o.isInstancedMesh))
 assert.equal(guides.length,d*22)
 for(const b of guides){
  assert(b.distanceToPoint(core.position)>r+.027)
  for(const o of neighbors)assert(b.distanceToPoint(o.position)>outer*1.027)
 }
 return t=>cursors.forEach((o,j)=>{
  const neighbor=neighbors[j],a=o.position.length()
  near(o.position.dot(neighbor.position),1.47*a)
  near(a,r+.15+(1.47-r-outer-.3)*t)
  const clearance=Math.min(a-r-.027,1.47-a-outer*1.027)-.061*1.52
  stats.minMarkerClearance=Math.min(stats.minMarkerClearance,clearance)
  assert(clearance>.03)
  if(Math.abs(t-Math.floor(j/2)/d)<1e-8)near(neighbor.material.emissiveIntensity,.81)
 })
}

function pressure(k,parts,force,area){
 const n=area/10,top=parts('压板')[0],bench=parts('承载底座')[0]
 const platform=bbox(bench.children[0]),footprint=bbox(top.children[0])
 const arrow=parts('总压力箭头')[0],arrows=parts('各格的压力方向')
 assert(k.grounded)
 assert.equal(arrows.length,n)
 const feet=instances(bench.children.find(o=>o.isInstancedMesh))
 for(const f of feet){
  near(f.max.y,platform.min.y)
  near(f.min.y,bbox(k.root).min.y)
 }
 let x=footprint.min.x
 const ledges=[]
 for(let j=1;j<=4;j++){
  const [tile,light]=parts('第'+j+'格 · '+(j<=n?'受力':'空置'))
  const panel=bbox(tile),front=light.geometry
  near(panel.min.y,platform.max.y)
  near(panel.max.y,footprint.min.y)
  near(panel.min.x,x)
  x=panel.max.x
  if(j===n)near(x,footprint.max.x)
  near(light.position.z-front.parameters.depth/2,panel.max.z)
  near(bbox(light.children[0]).max.z,panel.min.z)
  assert.equal(k.controls.get(tile).value,j*10)
  ledges.push(bbox(light).max.y)
 }
 near(bbox(top.children[1]).min.y,footprint.max.y)
 const [pad,post,button]=top.children.slice(-3).map(bbox)
 near(pad.min.y,bbox(top.children[1]).max.y)
 near(pad.max.y,post.min.y)
 near(post.max.y,button.min.y)
 near(button.max.y,bbox(arrow).min.y)
 near(bbox(arrow).max.y,.47+.113*force)
 near(bbox(arrow).getCenter(vector()).x,footprint.getCenter(vector()).x)
 assert.equal(k.controls.get(arrow).project(0,bbox(arrow).max.y)[0],force)
 return t=>arrows.forEach((o,j)=>{
  const gap=bbox(o).min.y-ledges[j]
  stats.minArrowClearance=Math.min(stats.minArrowClearance,gap)
  near(gap,.063+.056*Math.cos(4*Math.PI*t))
  assert(gap>.006)
  near(bbox(o).getCenter(vector()).x,(j-1.5)*1.22)
 })
}
function lensSeat(k,parts){
 const [,rim]=parts('凸透镜和镜框')[0].children
 const [post,seat]=parts('带刻度的光具座')[0].children.slice(-2)
 const rise=new T.Raycaster(vector(),new T.Vector3(0,1,0))
 const fall=new T.Raycaster(vector(),new T.Vector3(0,-1,0))
 const face=(o,x,z,fromBelow)=>{
  const ray=fromBelow?rise:fall
  ray.ray.origin.set(x,fromBelow?-1.8:-1.3,z)
  const [hit]=ray.intersectObject(o,false)
  assert(hit,'missing support at '+[x,z])
  return hit.point.y
 }
 // Inspect both contact surfaces. Overlapping bounding boxes alone
 // cannot detect a flat seat cutting into the rim and missing its edges.
 for(const x of [-.038,0,.038])for(let j=-15;j<=15;j++){
  const z=j*.02
  const gap=Math.abs(face(rim,x,z,true)-face(seat,x,z,false))
  assert(gap<1e-6)
  stats.maxSeatMismatch=Math.max(stats.maxSeatMismatch??0,gap)
 }
 const vertices=post.geometry.attributes.position,top=bbox(post).max.y
 for(let i=0;i<vertices.count;i++){
  const p=vector().fromBufferAttribute(vertices,i).applyMatrix4(post.matrixWorld)
  if(Math.abs(p.y-top)<1e-6)near(face(seat,p.x,p.z,true),top)
 }
 const dots=k.root.children.filter(o=>o.userData.helper)
 assert.equal(dots.length,2)
 const ceiling=bbox(seat).max.y
 return ()=>{
  for(const dot of dots)assert(bbox(dot).min.y>ceiling)
  near(face(rim,0,0,true),face(seat,0,0,false))
 }
}
const restore=geometryCanvas()
try{
 for(let step=0;step<4;step++){
  for(let i=1;i<=8;i++)inspect('planets',[i],step,planets)
  for(const u of [15,20,25,30])inspect('lens',[u],step,lensSeat)
  for(let z=1;z<=10;z++)inspect('shells',[z],step,shells)
  for(let d=1;d<=3;d++)for(const type of [1,2])inspect('salt',[d,type],step,salt)
  for(let f=2;f<=10;f++)for(const a of [10,20,30,40])inspect('pressure',[f,a],step,pressure)
 }
 console.log(stats,costs)
}finally{restore()}
