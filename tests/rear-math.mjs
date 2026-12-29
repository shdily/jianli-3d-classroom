// node tests/rear-math.mjs
import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {mathModels} from '../src/math-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'

const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const box=o=>new Box3().setFromObject(o,true)
const pos=o=>o.getWorldPosition(new Vector3())
const vertex=(o,i)=>new Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
const ray=new Raycaster(),eye=new Vector3(8,4,-11),matrix=new Matrix4()
const stats={scenes:0,frames:0,samples:0,markers:0,boardGap:Infinity,traceGap:Infinity}

for(const id of ['line','parabola'])for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)for(let step=0;step<4;step++){
 const quad=id==='parabola',f=x=>quad?(x-a)**2+b:a*x+b
 if(!quad&&!a)continue
 const k=makeKit()
 mathModels[id](k,[a,b],step)
 const frame=t=>{k.ticks.forEach(fn=>fn(t));k.root.updateMatrixWorld(true);stats.frames++}
 frame(0);stats.scenes++
 const parts=studyParts(k,{id}),get=name=>parts.find(p=>p.name===name).nodes
 const back=k.root.getObjectByName('graph-back'),[board]=get('坐标方格板')
 const plot=back.getObjectByName('rear-plot'),cursor=back.getObjectByName('rear-cursor')
 const curve=k.root.getObjectByName(quad?'parabola':'straight-line')
 const rear=box(back),plate=box(board),skin=box(plot)
 stats.boardGap=Math.min(stats.boardGap,plate.min.z-rear.max.z)
 stats.traceGap=Math.min(stats.traceGap,skin.min.z-k.rearZ)
 assert(rear.min.x>plate.min.x&&rear.max.x<plate.max.x&&rear.min.y>plate.min.y&&rear.max.y<plate.max.y)
 assert.equal(k.controls.size,quad?1:2)
 for(const [node,{project}] of k.controls)near(pos(node).z,project.planeZ)
 for(const part of parts)assert(part.nodes.some(o=>o.parent!==back),'extra group '+part.name)

 // The silhouette and the grid retain every XY coordinate. The reverse
 // carries linework and arrows only, without any mirrored numeral meshes.
 for(const name of ['单位方格线','横轴与刻度','纵轴与刻度',...(quad?['抛物线对称轴']:[])]){
  const [lines]=get(name).filter(o=>o.parent===back)
  const front=get(name).find(o=>o.parent!==back&&o.isLineSegments)
  assert(lines.isLineSegments)
  for(let i=0;i<front.geometry.attributes.position.count;i++){
   const p=vertex(front,i),q=vertex(lines,i)
   near(p.x,q.x);near(p.y,q.y)
  }
 }
 assert.equal(curve.geometry,plot.geometry)
 for(let i=0;i<curve.geometry.attributes.position.count;i++){
  const p=vertex(curve,i),q=vertex(plot,i)
  near(p.x,q.x);near(p.y,q.y)
 }
 const marks=back.children.filter(o=>o.geometry.type==='RingGeometry'&&!o.isInstancedMesh)
 const samples=back.children.find(o=>o.isInstancedMesh)
 const occupied=new Set()
 for(const pin of marks){
  const p=pos(pin)
  near(p.z,k.rearZ);near(p.y/.306,f(p.x/.306))
  assert(k.labels.some(l=>pos(l.anchor).setZ(k.rearZ).distanceTo(p)<1e-6))
  occupied.add(Math.round(p.x/.306));stats.markers++
 }
 assert.equal(marks.length,quad?(step===3?3:1):2)
 for(let i=0;i<(samples?.count??0);i++){
  samples.getMatrixAt(i,matrix)
  const p=new Vector3().setFromMatrixPosition(matrix).applyMatrix4(samples.matrixWorld)
  const x=Math.round(p.x/.306)
  near(p.x,.306*x);near(p.y,.306*f(x));near(p.z,k.rearZ)
  assert(!occupied.has(x));occupied.add(x);stats.samples++
 }
 for(let x=-9;x<=9;x++)assert.equal(occupied.has(x),Math.abs(f(x))<=6)

 // Check the printed curve from behind and cast through the same point
 // from the front. The opaque board must occlude the rear print there.
 const [moving]=get('图像描点')
 for(const t of [.117,.5,.834,1,.5,0]){
  frame(t)
  const p=pos(cursor),q=pos(moving)
  near(p.x,q.x);near(p.y,q.y);assert(p.z<k.rearZ)
  if(t===0||t===1)continue
  const target=p.setZ((skin.min.z+skin.max.z)/2)
  ray.set(eye,target.clone().sub(eye).normalize())
  const hit=ray.intersectObject(plot)[0]
  assert(hit&&hit.distance<ray.intersectObject(board)[0].distance)
  const front=new Vector3(0,0,14.7)
  ray.set(front,target.sub(front).normalize())
  assert(ray.intersectObject(board)[0].distance<ray.intersectObject(plot)[0].distance)
 }
 dispose(k.root)
}
assert(stats.boardGap>.002&&stats.traceGap>.002)
console.log('line parabola rear',stats)
