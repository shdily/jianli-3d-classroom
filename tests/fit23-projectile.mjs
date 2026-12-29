import assert from 'node:assert/strict'
import * as T from 'three'
import {collegeModels} from '../src/college-models.js'
import {makeKit,dispose} from '../src/primitives.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const bounds=o=>new T.Box3().setFromObject(o,true)
const point=(o,i)=>new T.Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
let scenes=0,frames=0,beadGap=Infinity,shaftGap=Infinity,shellGap=Infinity,projectionError=0
function run(id,values,step,test){
 const k=makeKit(),parts={}
 k.glow=()=>{} // Only canvas sprites are omitted.
 try{
  collegeModels[id](k,values,step)
  k.root.traverse(o=>{
   const name=o.userData.assembly?.name
   if(name)(parts[name]??=[]).push(o)
  })
  for(const t of [1,.001,.2371,.5,.987,0,.75,.125,1]){
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   test(parts,k.labels,t,step)
   frames++
  }
  scenes++
 }finally{dispose(k.root)}
}

function projectile(p,labels,t){
 const [ball]=p['飞行中的球'],[guide,line]=p['球的地面投影']
 const bottom=Math.min(...ball.children.filter(o=>o.isMesh).map(o=>bounds(o).min.y))
 const top=bounds(guide).max.y
 near(guide.position.x,ball.position.x)
 if(t===0||t===1){
  near(bottom,top)
  assert(!line.visible)
 }else{
  assert(line.visible)
  const box=bounds(line)
  projectionError=Math.max(projectionError,Math.abs(box.max.y-bottom),Math.abs(box.min.y-top))
  near(projectionError,0)
  near(box.getCenter(new T.Vector3()).x,ball.position.x)
 }
 if(t!==1)return
 const [trail]=p['已经飞过的弧线'],dots=p['等时位置点'].find(o=>o.isInstancedMesh)
 const {tubularSegments:n,radialSegments:m}=trail.geometry.parameters
 assert.equal(dots.count,17)
 // Compare each solid marker against the complete, opaque tube cross-section.
 const matrix=new T.Matrix4(),sphere=dots.geometry
 sphere.computeBoundingBox()
 for(let i=0;i<dots.count;i++){
  dots.getMatrixAt(i,matrix)
  const box=sphere.boundingBox.clone().applyMatrix4(matrix.premultiply(dots.matrixWorld))
  const centre=new T.Vector3()
  let depth=-Infinity
  for(let j=0;j<m;j++){
   const v=point(trail,i*n/16*(m+1)+j)
   centre.add(v)
   depth=Math.max(depth,v.z)
  }
  near(centre.divideScalar(m).distanceTo(box.getCenter(new T.Vector3())),0)
  beadGap=Math.min(beadGap,box.max.z-depth)
 }
 assert(beadGap>.01)
}

function orbit(p,labels,t,step){
 const [ticks,lights]=p['轨道等分刻度']
 assert.equal(lights.geometry.attributes.position.count,24)
 for(let i=0;i<24;i++)near(point(lights,i).distanceTo(point(ticks,10*i+1)),0)
 if(!step)return
 const [gravity]=p['地球引力方向'],[velocity]=p['切向速度']
 const [sat]=p['卫星主体'],[,shell]=p['地球与经纬网']
 const tip=g=>point(g.children[1],0)
 shellGap=Math.min(shellGap,tip(gravity).length()-bounds(shell).max.y)
 assert(shellGap>.0249)
 if(step===1||step===2){
  const anchor=labels.at(-1).anchor.getWorldPosition(new T.Vector3())
  near(anchor.distanceTo(tip(step===1?gravity:velocity)),0)
 }
 // Probe the exposed shaft just outside the bus. At the end of a lap
 // both the reference tube and the thicker travelled arc run beneath it.
 const probe=sat.localToWorld(new T.Vector3(0,0,-.25))
 const hit=(objects,side)=>new T.Raycaster(probe.clone().setY(side),new T.Vector3(0,-side,0))
  .intersectObjects(objects,false)[0].point.y
 const rail=hit([...p['圆形轨道'],...p['已飞过的轨道弧']],1)
 shaftGap=Math.min(shaftGap,hit([velocity.children[0]],-1)-rail)
 assert(shaftGap>.03)
}

for(let a=20;a<=70;a+=5)for(const v of [12,28])run('projectile',[v,a],(a/5)%4,projectile)
for(let r=8000;r<=16000;r+=1000)for(let i=0;i<4;i++)run('orbit',[r],i,orbit)
console.log('projectile orbit',{scenes,frames,beadGap,projectionError,shaftGap,shellGap})
