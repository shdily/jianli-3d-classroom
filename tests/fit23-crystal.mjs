import assert from 'node:assert/strict'
import {Matrix4,Raycaster,Triangle,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {biosphereModels} from '../src/biosphere-models.js'

const v=()=>new Vector3()
const world=o=>o.getWorldPosition(v())
const stats={}
function report(id,part,gap){
 const row=stats[id+' '+part]??={samples:0,min:Infinity,max:-Infinity}
 row.samples++
 row.min=Math.min(row.min,gap)
 row.max=Math.max(row.max,gap)
}

// Include the facets between rings and every instance of the graduations.
function surface(mesh){
 const {index,attributes:{position}}=mesh.geometry,faces=[]
 for(let i=0;i<(mesh.count??1);i++){
  const m=new Matrix4()
  if(mesh.isInstancedMesh)mesh.getMatrixAt(i,m)
  m.premultiply(mesh.matrixWorld)
  const points=Array.from({length:position.count},(_,j)=>v().fromBufferAttribute(position,j).applyMatrix4(m))
  for(let j=0;j<index.count;j+=3)faces.push(new Triangle(...[0,1,2].map(k=>points[index.getX(j+k)])))
 }
 const q=v()
 return p=>{
  let d=Infinity
  for(const face of faces)d=Math.min(d,face.closestPointToPoint(p,q).distanceToSquared(p))
  return Math.sqrt(d)
 }
}

function gauge(id,n,step){
 const k=makeKit()
 k.glow=()=>{}
 try{
  biosphereModels[id](k,[n],step)
  const marker=k.root.getObjectByName('夹角指示点'),scale=marker.parent
  const ball=marker.children.find(o=>o.isMesh),size=ball.geometry.parameters.radius
  const rail=scale.children.find(o=>/^(Tube|Torus)Geometry$/.test(o.geometry?.type))
  const ticks=scale.children.find(o=>o.isInstancedMesh)
  const move=t=>{for(const fn of k.ticks)fn(t);k.root.updateMatrixWorld(true)}
  move(0)
  const origin=world(scale),toRail=surface(rail),toTicks=surface(ticks)
  const a=world(ball).sub(origin)
  const vertices=ball.geometry.attributes.position
  const nearSide=Array.from({length:vertices.count},(_,i)=>v().fromBufferAttribute(vertices,i))
   .find(p=>Math.abs(p.x+size)<1e-7)
  assert(nearSide)
  move(1)
  const b=world(ball).sub(origin)
  move(.5)
  const normal=a.clone().cross(world(ball).sub(origin)).normalize()
  for(const [i,d] of [a,b].entries()){
   const tangent=normal.clone().cross(d).normalize().multiplyScalar(i?-1:1)
   const radius=rail.geometry.type==='TubeGeometry'?d.length():rail.geometry.parameters.radius
   // Avoid the central vertex and the radial edges of the cap triangles.
   for(const dx of [-.005,.005])for(const dz of [-.012,.012]){
    const end=origin.clone().addScaledVector(d.clone().normalize(),radius+dx).addScaledVector(normal,dz)
    const ray=new Raycaster(end.addScaledVector(tangent,-.01),tangent,0,.02)
    const hit=ray.intersectObject(rail)[0]
    report(id,'missed cap',Number(!hit||Math.abs(hit.distance-.01)>1e-6))
   }
  }
  const posts=scale.children.filter(o=>o.geometry?.type==='CylinderGeometry'&&!o.isInstancedMesh)
  const rods=scale.parent.children.filter(o=>o.geometry?.type==='CylinderGeometry')
  assert.equal(posts.length,2)
  for(const post of posts)for(const side of [-1,1]){
   const direction=new Vector3(0,side,0).transformDirection(post.matrixWorld)
   const ray=new Raycaster(world(post),direction)
   const hit=ray.intersectObjects(side<0?rods:[ticks],false)[0]
   assert(hit,id+' 支杆端头脱离')
   report(id,'post inset',post.geometry.parameters.height/2-hit.distance)
  }
  for(let i=0;i<=64;i++){
   const t=i/64
   move(t)
   const p=world(ball)
   assert(a.clone().applyAxisAngle(normal,t*a.angleTo(b)).add(origin).distanceTo(p)<1e-6)
   const contact=p.clone().lerp(origin,size/p.distanceTo(origin))
   assert(ball.localToWorld(nearSide.clone()).distanceTo(contact)<1e-6,id+' 球面顶点脱离接触方向')
   report(id,'rail',toRail(p)-size)
   report(id,'ticks',toTicks(p)-size)
  }
 }finally{dispose(k.root)}
}
for(const id of ['octa','vsepr'])for(let j=1;j<=5;j++)for(let step=0;step<4;step++){
 gauge(id,id==='octa'?j:j+1,step)
}
console.table(stats)
for(const id of ['octa','vsepr']){
 const rail=stats[id+' rail']
 assert(rail.min>=-1e-6&&rail.max<.0002,id+' 指示球与弧尺未贴合')
 assert(stats[id+' ticks'].min>.015,id+' 指示球穿入刻度')
 assert.equal(stats[id+' missed cap'].max,0,id+' 弧尺端口未封闭')
 const post=stats[id+' post inset']
 assert(post.min>=0&&post.max<.008,id+' 夹角尺支杆装配错误')
}
