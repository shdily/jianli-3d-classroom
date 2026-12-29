import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {academyModels} from '../src/academy-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const restore=geometryCanvas(),v=(...p)=>new Vector3(...p)
const points=o=>{
 const q=o.geometry.attributes.position
 return Array.from({length:q.count},(_,i)=>v().fromBufferAttribute(q,i).applyMatrix4(o.matrixWorld))
}
const frame=o=>new Box3().setFromPoints(points(o))
const centre=o=>frame(o).getCenter(v())
let scenes=0,frames=0,picks=0,error=0,clearance=Infinity
function near(a,b){
 error=Math.max(error,Math.abs(a-b))
 assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
}
try{
 for(let i=-4;i<=4;i++)for(let lambda=0;lambda<=4;lambda++)for(let step=0;step<4;step++){
  const k=makeKit()
  try{
   const b=i/2,x=2+b,y=1+2*b,s=1.76/Math.max(2,Math.abs(x),Math.abs(y),Math.abs(lambda*b),lambda)
   academyModels.eigen(k,[b,lambda],step)
   const tick=t=>{k.ticks.forEach(fn=>fn(t));k.root.updateMatrixWorld(true)}
   tick(.37)
   assert(Number.isFinite(k.rearZ))
   const parts=studyParts(k,{id:'eigen'})
   const group=name=>parts.find(p=>p.name===name).nodes
   const reverse=name=>group(name).find(o=>frame(o).max.z<-.153)
   const match=x===lambda&&y===lambda*b
   assert.equal(parts.length,10+Number(lambda>0)+Number(!match))
   assert.equal(k.controls.size,2)
   const board=frame(group('向量坐标板')[0]),grid=reverse('单位方格')
   const cells=points(grid)
   for(const q of cells){
    assert(Math.abs(q.y)<1.9165)
    const r=Math.abs(q.y)===Math.abs(cells[0].y)?q.x/s:q.y/s
    near(r,Math.round(r))
   }
   const batch=k.root.children.find(o=>o.userData.helper&&o.material?.vertexColors)
   const rendered=points(batch)
   for(const p of rendered.concat(points(grid))){
    assert(Math.abs(p.x)<2.89&&Math.abs(p.y)<1.9165)
    clearance=Math.min(clearance,board.min.z-p.z)
   }
   const a=reverse('变换结果 Av'),handle=reverse('原向量终点'),mark=reverse('候选终点环')
   for(const [o,end] of [[a,[s*x,s*y]],[reverse('第一分量轴'),[2.81,0]],[reverse('第二分量轴'),[0,1.9]]]){
    near(Math.min(...points(o).map(q=>Math.hypot(q.x-end[0],q.y-end[1]))),0)
   }
   for(const [o,px,py] of [[handle,s,s*b],[mark,s*lambda,s*lambda*b]]){
    const p=centre(o)
    near(p.x,px);near(p.y,py)
    if(o===mark){p.x+=.104;p.y+=.031}
    // An oblique pick must land on the visible mark, not on the hidden
    // original several tenths of a unit farther down the ray.
    const dir=v(.82,.4,1).normalize()
    const ray=new Raycaster(p.clone().addScaledVector(dir,-4),dir)
    const hit=ray.intersectObjects([...k.controls.keys()])[0]
    assert(hit,'missing control at '+[b,lambda,o.geometry.type])
    const control=k.controls.get(hit.object)
    near(hit.point.distanceTo(p),0)
    if(o===handle){
     near(control.project.planeZ,p.z)
     near(control.project(p.x,p.y)[0],b)
    }else assert.equal(control.index,1)
    assert(ray.intersectObject(batch,false).length)
    ray.set(p.clone().addScaledVector(dir,4),dir.negate())
    assert.equal(ray.intersectObject(batch,false).length,0)
    picks++
   }
   const front=[...k.controls.keys()].find(o=>k.controls.get(o).project)
   front.raycast(new Raycaster(v(0,0,4),v(0,0,-1)),[])
   near(k.controls.get(front).project.planeZ,front.position.z)
   const tracer=reverse('变换前后对照点')
   for(const t of [0,.125,.5,1,.37,0]){
    tick(t)
    const p=centre(tracer)
    near(p.x,s*(1+t*(x-1)));near(p.y,s*(b+t*(y-b)))
    assert(p.z<frame(batch).min.z)
    frames++
   }
   scenes++
  }finally{dispose(k.root)}
 }
 assert(clearance>.001)
 console.log('eigen rear',{scenes,frames,picks,error,clearance})
}finally{restore()}
