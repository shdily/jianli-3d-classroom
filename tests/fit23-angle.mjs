// node tests/fit23-angle.mjs
import assert from 'node:assert/strict'
import {Box3,Raycaster,Triangle,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {mathModels} from '../src/math-models.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const box=o=>new Box3().setFromObject(o,true)
const pos=o=>o.getWorldPosition(new Vector3())
const vertex=(o,i)=>new Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
const ray=new Raycaster()
let frames=0,strokes=0,minHubGap=Infinity,minStrip=1,minFront=Infinity,minBack=Infinity
function inspect(id,v,step,check){
 const k=makeKit(),nodes=[]
 mathModels[id](k,v,step)
 k.root.traverse(o=>nodes.push(o))
 const part=name=>nodes.filter(o=>o.userData.assembly?.name===name)
 const frame=t=>{k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true);frames++}
 try{check(k,part,frame)}finally{dispose(k.root)}
}

for(let a=5;a<=180;a+=5)for(let step=0;step<4;step++){
 inspect('angle',[a],step,(k,part,frame)=>{
  const [pivot]=part('顶点转轴'),[fixed]=part('起始射线'),[moving]=part('活动射线')
  const [marker]=part('弧上标记点'),[sector]=part('两条射线的夹角')
  const grip=moving.children.at(-1),project=k.controls.get(moving).project
  const [,,digits]=part('角度刻度带'),opaque=[]
  moving.traverse(o=>{if(o.isMesh&&!o.material.transparent)opaque.push(o)})
  const [yaw,pitch]=k.pose,cam=new Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),
   Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(14.7)
  for(const t of [0,.37,.75,1,.12,0]){
   frame(t)
   const origin=pos(pivot),r=box(pivot).max.x-origin.x,phi=moving.rotation.z
   const xy=p=>p.sub(origin).setZ(0)
   near(project(pos(grip).x,pos(grip).y)[0],phi*180/Math.PI)
   near(project.planeZ,pos(grip).z)
   for(const rod of [fixed.children[0],moving.children[0]]){
    const end=rod.localToWorld(new Vector3(0,-rod.geometry.parameters.height/2,0))
    near(xy(end).length(),r)
   }
   // Inspect triangle interiors, including the chord between the innermost vertices.
   const index=sector.geometry.index,tri=new Triangle(),centre=new Vector3(),q=new Vector3()
   const point=i=>xy(vertex(sector,index.getX(i)))
   if(phi>0)for(let i=0;i<index.count;i+=3){
    tri.set(point(i),point(i+1),point(i+2))
    minHubGap=Math.min(minHubGap,tri.closestPointToPoint(centre,q).length()-r)
   }
   const tip=xy(vertex(sector,sector.geometry.attributes.position.count-1))
   near(Math.atan2(tip.y,tip.x),phi)
   const mark=xy(pos(marker))
   near(mark.length(),tip.length())
   near(Math.atan2(mark.y,mark.x),phi*(step===1?.5:t))
   assert.equal(marker.visible,phi>0)
   if(t!==1)continue
   // Each engraved stroke consists of two triangles. Sight its midpoint
   // from the lesson camera, including the oblique view in the first step.
   for(let i=0;i<digits.geometry.attributes.position.count;i+=6){
    const mid=vertex(digits,i).lerp(vertex(digits,i+2),.5)
    ray.set(cam,mid.sub(cam).normalize())
    assert.equal(ray.intersectObjects(opaque,false).length,0,'obscured numeral at '+a+'°')
    strokes++
   }
  }
 })
}
assert(minHubGap>0&&minHubGap<.002&&strokes>20000)

for(let a=1;a<=8;a++)for(let b=1;b<=8;b++)for(const step of [2,3]){
 inspect('pythagoras',[a,b],step,(k,part,frame)=>{
  frame(1)
  const [face,back]=part(a<=b?'与a²等积的矩形':'与b²等积的矩形')
  const square=face.parent,triangle=part('直角三角形')[0]
  const [front,rear]=part('斜边高与分割线').filter(o=>o.parent===square)
  const top=vertex(face,0).z
  const frontGap=box(front).min.z-top,rearGap=vertex(back,0).z-box(rear).max.z
  assert(frontGap>0&&frontGap<.005)
  near(rearGap,0)
  minFront=Math.min(minFront,frontGap)
  minBack=Math.min(minBack,rearGap)
  for(const plate of k.root.children.filter(o=>o.name==='outward-square')){
   const vertices=plate.geometry.attributes.position
   near(new Box3().setFromBufferAttribute(vertices).max.z,box(triangle).max.z)
  }
  // Sample the narrow rectangle across its middle. Count actual unobstructed
  // rays to the colored surface, including the border and dividing rail.
  const A=vertex(face,0).lerp(vertex(face,3),.5),B=vertex(face,1).lerp(vertex(face,2),.5)
  const solids=square.children.filter(o=>o.isMesh&&!o.material.transparent)
  const samples=A.distanceTo(B)<.05?1000:100,down=new Vector3(0,0,-1)
  let seen=0
  for(let i=0;i<samples;i++){
   ray.set(A.clone().lerp(B,(i+.5)/samples).setZ(1),down)
   if(!ray.intersectObjects(solids,false).some(hit=>hit.point.z>top))seen++
  }
  minStrip=Math.min(minStrip,seen/samples)
 })
}
assert(minStrip>=.63&&minStrip<1)
console.log('angle pythagoras',{frames,strokes,minHubGap,minStrip,minFront,minBack})
