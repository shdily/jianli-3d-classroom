import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {computingModels} from '../src/computing-models.js'
import {traversal} from '../src/computing.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`)
const bounds=o=>new T.Box3().setFromObject(o)
const V=(...a)=>new T.Vector3(...a)
const instance=(o,i)=>{
 const matrix=new T.Matrix4()
 o.getMatrixAt(i,matrix)
 if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
 return o.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(o.matrixWorld))
}
function vertices(o){
 const p=o.geometry.attributes.position
 return Array.from({length:p.count},(_,i)=>V().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld))
}
const end=(o,sign)=>V(0,sign*o.geometry.parameters.height/2,0).applyMatrix4(o.matrixWorld)
const meets=(a,b)=>near(a.distanceTo(b),0)
let scenes=0,frames=0,contacts=0,joints=0
function test(id,values,step,inspect){
 const k=makeKit()
 try{
  computingModels[id](k,values,step)
  k.root.updateMatrixWorld(true)
  k.root.traverse(o=>{
   if(!o.isMesh)return
   let a=o
   while(a&&!a.userData.assembly)a=a.parent
   assert(a?.userData.assembly.note,id+' '+o.name)
  })
  const check=inspect(k,s=>k.root.getObjectByName(s))
  for(const t of [...Array.from({length:33},(_,i)=>i/32),0]){
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   check(t)
   frames++
  }
  scenes++
 }finally{dispose(k.root)}
}
// Both ends of each plug must meet their own mating surfaces. Use the
// transformed vertices, including the mitre, not nominal cylinder bounds.
function contact(socket,node,rodEnd){
 const normal=socket.position.clone().sub(node.position).setZ(0).normalize()
 const wall=vertices(node.getObjectByName('housing'))
 const plane=Math.max(...wall.map(p=>p.dot(normal)))
 const flat=wall.filter(p=>Math.abs(p.dot(normal)-plane)<1e-6)
 assert(flat.length>=4)
 const side=V(-normal.y,normal.x,0)
 const along=flat.map(p=>p.dot(side))
 const p=vertices(socket),axis=V(0,1,0).applyQuaternion(socket.quaternion)
 const base=p.filter(v=>v.clone().sub(socket.position).dot(axis)<0)
 assert(base.length>=20)
 for(const v of base){
  near(v.dot(normal),plane)
  assert(v.dot(side)>Math.min(...along)&&v.dot(side)<Math.max(...along))
  assert(v.z>Math.min(...flat.map(q=>q.z))&&v.z<Math.max(...flat.map(q=>q.z)))
 }
 meets(end(socket,1),rodEnd)
 contacts++
}
function plate(node,value){
 const body=bounds(node.getObjectByName('housing'))
 for(const side of ['obverse','reverse']){
  const face=node.getObjectByName(side),panel=bounds(face.children[0])
  const digit=face.getObjectByName('glyph-'+value),letter=bounds(digit)
  const [back,front]=side==='obverse'?['min','max']:['max','min']
  near(body[front].z,panel[back].z)
  near(panel[front].z,letter[back].z)
  near(face.getWorldDirection(V()).z,side==='obverse'?1:-1)
 }
}
for(let order=1;order<=3;order++)for(let j=1;j<=7;j++)test('tree',[order,j],j%4,(k,get)=>{
 const ring=get('visit-ring'),current=traversal(order)[j-1]
 assert.equal(ring.parent,get('node-'+current))
 assert.equal(k.controls.get(ring.parent).value,j)
 for(let i=1;i<=7;i++){
  const node=get('node-'+i)
  plate(node,i)
  if(i===1)continue
  const parent=get('node-'+Math.floor(i/2)),[rod,lo,hi]=get('branch-'+i).children
  contact(lo,node,end(rod,-1));contact(hi,parent,end(rod,1))
  // Check the pulse against both shoulders and the branch's swept radius.
  if([node,parent].includes(ring.parent))for(const item of [lo,hi,rod]){
   const segment=new T.Line3(end(item,-1),end(item,1))
   for(const p of vertices(ring)){
    const q=p.sub(ring.parent.position).multiplyScalar(1.06).add(ring.parent.position)
    assert(q.distanceTo(segment.closestPointToPoint(q,true,V()))>.105)
   }
  }
 }
 return t=>{
  near(ring.scale.x,1+.06*Math.cos(t*Math.PI*4))
  assert((ring.geometry.parameters.radius-ring.geometry.parameters.tube)*ring.scale.x>.48)
 }
})
for(let x=1;x<=6;x++)for(let y=1;y<=7;y++)test('shortest',[x,y],(x+y)%4,(_,get)=>{
 const costs={ABD:6,ACD:y+2,ABCD:4+x},best=Math.min(...Object.values(costs))
 for(const s of 'ABCD')plate(get('node-'+s),s)
 const checks=[]
 for(const [id,value] of Object.entries({AB:2,AC:y,BC:x,BD:4,CD:2})){
  const edge=get('edge-'+id),label=get('cost-'+id),dot=get('light-'+id)
  const [a,b]=[...id].map(s=>get('node-'+s))
  const [arrow,rod,lo,hi,hub,stem,foot]=edge.children,[shaft,tip]=arrow.children
  contact(lo,a,end(rod,-1));contact(hi,b,end(tip,1));contact(foot,label,end(stem,1))
  meets(end(shaft,1),end(tip,-1))
  const axis=b.position.clone().sub(a.position).normalize()
  const side=label.position.clone().sub(hub.position).normalize()
  near(axis.dot(side),0)
  meets(end(rod,1),hub.position.clone().addScaledVector(axis,-.08))
  meets(end(shaft,-1),hub.position.clone().addScaledVector(axis,.08))
  meets(end(stem,-1),hub.position.clone().addScaledVector(side,.08))
  plate(label,value)
  assert.equal(!!dot,Object.entries(costs).some(([p,n])=>n===best&&p.includes(id)))
  if(!dot)continue
  const start=end(rod,-1),finish=end(tip,1),path=new T.Line3(start,finish)
  checks.push(t=>{
   const p=dot.position,q=path.closestPointToPoint(p,true,V())
   near(p.distanceTo(q),.23)
   near(q.distanceTo(start),.11+t*(path.distance()-.22))
   assert(p.z>q.z)
   assert(p.distanceTo(q)>dot.geometry.parameters.radius+tip.geometry.parameters.radiusBottom)
   assert(bounds(label).distanceToPoint(p)>.078)
  })
 }
 return t=>checks.forEach(fn=>fn(t))
})
for(let n=2;n<=10;n++)for(let step=0;step<4;step++)test('growth',[n],step,(k,get)=>{
 assert(k.grounded)
 const checks=[]
 for(let d=1;d<=3;d++){
  const deck=get('deck-'+d),tiles=get('loop-'+d),scan=get('scan-'+d)
  const rails=deck.getObjectByName('rails'),feet=scan.getObjectByName('runners')
  const bars=deck.getObjectByName('column-scale'),line=scan.getObjectByName('scan-line')
  const spacers=tiles.getObjectByName('interlayer')
  const track=d===1?'x':'z',across=d===1?'z':'x',pitch=2.08/n
  const floor=bounds(deck.children[1]).max.y
  near(bounds(deck.children[0]).max.y,bounds(deck.children[1]).min.y)
  near(bounds(deck).min.y,bounds(k.root).min.y)
  const cells=Array.from({length:tiles.count},(_,i)=>instance(tiles,i))
  assert.equal(cells.length,n**d)
  for(const [i,cell] of cells.entries()){
   if(i%n)near(cell.min.x-cells[i-1].max.x,pitch*.08)
   if(Math.floor(i/n)%n)near(cell.min.z-cells[i-n].max.z,pitch*.08)
   if(i<n)near(cell.getCenter(V()).x,instance(bars,2*i).getCenter(V()).x)
   if(i<n*n)near(cell.min.y,floor)
   else{
    const bridge=instance(spacers,i-n*n)
    near(bridge.min.y,cells[i-n*n].max.y)
    near(bridge.max.y,cell.min.y)
    assert(bridge.min.x>cell.min.x&&bridge.max.x<cell.max.x&&bridge.min.z>cell.min.z&&bridge.max.z<cell.max.z)
    joints++
   }
  }
  const pile=bounds(tiles)
  checks.push(t=>{
   const beam=bounds(line)
   assert.equal(scan.visible,step===d-1||step===3)
   near(beam.min.y-pile.max.y,.055)
   near(beam.getCenter(V())[track],(track==='x'?deck.position.x:0)+2.032*(t-.5))
   for(let s=0;s<2;s++){
    const rail=instance(rails,s),shoe=instance(feet,s*2),post=instance(feet,s*2+1)
    near(rail.min.y,floor);near(shoe.min.y,rail.max.y)
    near(post.min.y,shoe.max.y);near(post.max.y,beam.min.y)
    for(const a of [track,across]){
     assert(shoe.min[a]>rail.min[a]&&shoe.max[a]<rail.max[a])
     assert(post.min[a]>shoe.min[a]&&post.max[a]<shoe.max[a])
     assert(post.min[a]>beam.min[a]&&post.max[a]<beam.max[a])
    }
    for(const p of [rail,shoe,post])assert(!p.intersectsBox(pile))
   }
  })
 }
 return t=>checks.forEach(fn=>fn(t))
})
console.log(`tree / shortest / growth · ${scenes} 场景 · ${frames} 帧含复位 · ${contacts} 个斜接头 · ${joints} 个层间支点`)

// A pop changes the stack discretely. Its exit must nevertheless admit a
// straight lift of the whole block through both rear caps, at every pulse.
for(let n=0;n<=5;n++)test('stack',[n],n%4,(k,get)=>{
 const guides=k.root.children.filter(o=>o.userData.assembly?.name==='栈口导轨')
 const heads=guides.filter(o=>o.geometry.type==='SphereGeometry').sort((a,b)=>a.position.x-b.position.x)
 assert.equal(heads.length,2)
 const [left,right]=heads.map((head,i)=>{
  const post=guides.find(o=>o.geometry.parameters.height>3&&o.position.x===head.position.x)
  const cap=bounds(head),shaft=bounds(post),side=i?'min':'max'
  near(shaft.max.y,cap.min.y)
  near(shaft[side].x,cap[side].x)
  const rim=vertices(head).filter(p=>Math.abs(p.y-cap.min.y)<1e-6)
  const top=vertices(post).filter(p=>Math.abs(p.y-shaft.max.y)<1e-6)
  assert(rim.length>=32)
  for(const p of rim)assert(top.some(q=>p.distanceTo(q)<1e-6))
  return cap[side].x
 })
 near(right-left,1.81)
 const top=get('inside-'+(5-n))
 assert.equal(!!top,n<5)
 if(top){
  const body=bounds(top.children[0])
  near(body.min.x-left,.04);near(right-body.max.x,.04)
 }
 return ()=>{
  if(!top)return
  const all=bounds(top)
  assert(all.min.x-left>.03&&right-all.max.x>.03)
 }
})

// The single-sided, lit output numeral needs both an outward normal and
// front-facing triangles. Check each stroke, including the two bars of 0.
const restoreCanvas=geometryCanvas()
try{
 // Verify the lamp by itself. Its separate switch base must not mask
 // a hole in the lower face when inspecting a lit or unlit component.
 for(const n of [0,10,21,31])test('binary',[n],n%4,(k,get)=>{
  const ray=new T.Raycaster(),mounts=[]
  for(const w of [16,8,4,2,1]){
   const lamp=get('bit-'+w)
   const foot=lamp.children.find(o=>o.geometry?.type==='LatheGeometry')
   const [body,panel,print]=lamp.children[0].children
   const centre=lamp.getWorldPosition(V()),level=bounds(body).max.y
   mounts.push([foot,body])
   near(bounds(panel).max.z,bounds(print).min.z)
   for(const r of [.01,.31,.43])for(let j=0;j<8;j++){
    const a=(j+.27)*Math.PI/4
    ray.set(V(centre.x+r*Math.cos(a),level-.1,centre.z+r*Math.sin(a)),V(0,1,0))
    const face=ray.intersectObject(foot)[0]
    assert(face)
    near(face.point.y,level);near(face.face.normal.y,-1)
   }
   assert.equal(k.controls.get(lamp).value,n^w)
  }
  return ()=>{for(const [foot,body] of mounts)near(bounds(foot).min.y,bounds(body).max.y)}
 })
 for(const a of [0,1])for(const b of [0,1])for(const gate of [1,2,3]){
  test('logic',[a,b,gate],2*a+b,(_,get)=>{
   const value=[a&b,a|b,a^b][gate-1]
   const glyph=get('output-'+value).getObjectByName('glyph-'+value)
   const {attributes:{normal,position},index}=glyph.geometry
   assert(glyph.material.isMeshStandardMaterial&&glyph.material.side===T.FrontSide)
   assert.equal(normal.count,position.count)
   for(let j=0;j<normal.count;j++){
    const p=V().fromBufferAttribute(position,j),n=V().fromBufferAttribute(normal,j)
    near(n.length(),1);meets(n,p.normalize())
   }
   const pts=vertices(glyph),ray=new T.Raycaster()
   assert.equal(index.count/3,value?24:72)
   for(let j=0;j<index.count;j+=3){
    const center=V()
    for(let i=0;i<3;i++)center.add(pts[index.getX(j+i)])
    center.divideScalar(3)
    ray.set(center.clone().add(V(0,0,1)),V(0,0,-1))
    assert(ray.intersectObject(glyph).some(hit=>hit.faceIndex===j/3))
   }
   return ()=>meets(glyph.localToWorld(V()),get('output-'+value).getWorldPosition(V()))
  })
 }
}finally{restoreCanvas()}

for(let n=0;n<=10;n++)test('bubble',[n],n%4,k=>{
 const brace=k.root.children.find(o=>o.userData.assembly?.name==='相邻比较指针')
 const pair=[...k.controls.keys()].sort((a,b)=>a.position.x-b.position.x)
 if(n===10){
  assert(!brace)
  return ()=>assert.equal(pair.length,0)
 }
 const rail=brace.children[0],arrows=brace.children.filter(o=>o.isGroup)
 const turns=brace.children.filter(o=>o.geometry?.type==='TorusGeometry')
 assert.equal(pair.length,2);assert.equal(arrows.length,2);assert.equal(turns.length,2)
 for(const [i,turn] of turns.entries()){
  const shaft=arrows[i].children[0],curve=vertices(turn)
  // Each elbow must share a complete ring of vertices with both tubes.
  for(const straight of [rail,shaft]){
   const tube=vertices(straight)
   const seam=curve.filter(p=>tube.some(q=>p.distanceTo(q)<1e-6))
   assert.equal(seam.length,straight.geometry.parameters.radialSegments+1)
  }
 }
 return t=>{
  near(brace.position.y,1.995+.047*Math.sin(4*Math.PI*t))
  for(const [i,arrow] of arrows.entries()){
   const [shaft,tip]=arrow.children
   assert(!bounds(shaft).intersectsBox(bounds(rail)))
   near(bounds(turns[i]).min.y,bounds(shaft).max.y)
   meets(end(shaft,1),end(tip,-1))
   const point=end(tip,1)
   near(point.x,pair[i].position.x)
   near(point.y,brace.position.y-.34)
   assert(point.y-bounds(pair[i]).max.y>.09)
  }
 }
})
