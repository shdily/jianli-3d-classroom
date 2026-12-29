import assert from 'node:assert/strict'
import {Raycaster,Triangle,Vector3} from 'three'
import {biosphereModels} from '../src/biosphere-models.js'
import {studyParts} from '../src/lesson-parts.js'
import {makeKit,dispose} from '../src/primitives.js'

const V=(...p)=>new Vector3(...p),world=o=>o.getWorldPosition(V())
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const stats={}
function check(key,d,lo,hi){
 const row=stats[key]??={count:0,min:Infinity,max:-Infinity}
 row.count++
 row.min=Math.min(row.min,d)
 row.max=Math.max(row.max,d)
 assert(d>=lo&&d<=hi,key+' '+d)
}
function vertices(o){
 const p=o.geometry.attributes.position
 return Array.from({length:p.count},(_,j)=>V().fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld))
}

// Measure the depth of each end vertex below the *faceted* ball surface.
function seat(rod,balls,key,limit){
 const ends=balls.map(o=>({o,p:world(o)}))
 for(const vertex of vertices(rod)){
  const {o,p}=ends.reduce((a,b)=>a.p.distanceToSquared(vertex)<b.p.distanceToSquared(vertex)?a:b)
  // Cast through the vertex at a slight angle to miss the sphere's UV seam.
  const d=vertex.clone().sub(p).normalize().add(V(.00031,.00019,.00023)).normalize()
  const ray=new Raycaster(vertex.addScaledVector(d,.06),d.negate())
  const hit=ray.intersectObject(o,false)[0]
  assert(hit)
  check(key,.06-hit.distance,0,limit)
 }
}
function chain(links){
 assert.equal(links.length,4)
 for(const o of links)for(const side of [-1,1]){
  const reach=Math.abs(o.geometry.parameters.points[0].y)
  for(const x of [-.064,.013,.073]){
   const start=V(x,side*(reach+.01),.017).applyMatrix4(o.matrixWorld)
   const dir=V(0,-side,0).transformDirection(o.matrixWorld)
   const hit=new Raycaster(start,dir,0,.02).intersectObject(o,false)[0]
   assert(hit,'碳碳键端盖开口')
   close(hit.distance,.01)
   check('C–C cap',hit.distance,.00999,.01001)
  }
 }
}

// The complete nearest triangle can be closer than any of its vertices.
function distanceToRing(o){
 const p=vertices(o),idx=o.geometry.index.array,triangles=[],q=V()
 for(let i=0;i<idx.length;i+=3)triangles.push(new Triangle(p[idx[i]],p[idx[i+1]],p[idx[i+2]]))
 return pos=>{
  let d=Infinity
  for(const face of triangles)d=Math.min(d,face.closestPointToPoint(pos,q).distanceToSquared(pos))
  return Math.sqrt(d)
 }
}
function crystal(k,get,part,n){
 const center=get('center')[0],r=center.geometry.parameters.radius
 const ends=get('corner').filter(o=>o.userData.assembly.name==='对角线两端的顶点球')
 const rings=part('相切点标记'),spans=part('顶点球半径'),[diameter]=part('体心球直径')
 assert.equal(ends.length,2)
 assert.equal(rings.length,2)
 assert.equal(spans.length,2)
 const [light]=part('体对角线'),sweep=[]
 close(diameter.geometry.parameters.height,2*r)
 for(const [i,ring] of rings.entries()){
  const p=world(ring),corner=world(ends[i]),dist=distanceToRing(ring)
  close(p.distanceTo(corner.clone().multiplyScalar(.5)),0)
  close(spans[i].geometry.parameters.height,r)
  close(world(spans[i]).distanceTo(p.clone().lerp(corner,.5)),0)
  for(const mesh of [center,ends[i].children[0]]){
   close(Math.min(...vertices(mesh).map(v=>v.distanceTo(p))),0)
   check('ring to sphere',dist(world(mesh))-r,.002,.02)
  }
  sweep.push(dist)
 }
 for(let j=0;j<=32;j++){
  for(const tick of k.ticks)tick(j/32)
  k.root.updateMatrixWorld(true)
  const p=world(light)
  close(p.distanceTo(world(ends[0]).lerp(world(ends[1]),j/32)),0)
  for(const dist of sweep)check('ring to light',dist(p)-light.geometry.parameters.radius,.12,5)
 }
 const [handle]=part('当前棱长'),stops=part('棱长刻度点').concat(handle).sort((a,b)=>world(a).x-world(b).x)
 assert.equal(stops.length,7)
 assert.equal(k.controls.get(handle).project(world(handle).x)[0],n)
 const rods=part('棱长调节尺')
 assert.equal(rods.length,6)
 for(const [i,o] of rods.entries())seat(o,stops.slice(i,i+2),'scale inset',.018)
}
for(const [id,start,count,inc] of [['molarmass',1,4,1],['isomers',1,3,1],['bcc',250,7,25]]){
 for(let j=0;j<count;j++)for(let step=0;step<4;step++){
  const k=makeKit(),n=start+j*inc
  k.glow=()=>{}
  try{
   biosphereModels[id](k,[n],step)
   k.root.updateMatrixWorld(true)
   const parts=studyParts(k,{id}),get=name=>k.root.getObjectsByProperty('name',name)
   const part=name=>parts.find(p=>p.name===name).nodes
   assert(parts.every(p=>p.note?.length>=12))
   check(id+' parts',parts.length,id==='isomers'?9:11,14)
   if(id==='bcc')crystal(k,get,part,n)
   else{
    assert.equal(parts.filter(p=>p.name.endsWith('选择键')).length,count)
    for(let v=1;v<=count;v++)assert.equal(k.controls.get(get('tab-'+v)[0]).value,v)
    if(id==='isomers')chain(get('pentane-link'))
    else{
     assert.deepEqual(part('相对质量刻度').map(o=>o.count),[66,66])
     if(n===4)for(const rod of part('C＝O 双键'))seat(rod,get('atom-C').concat(get('atom-O')),'C=O inset',.0037)
    }
   }
  }finally{dispose(k.root)}
 }
}
console.table(stats)
