import assert from 'node:assert/strict'
import * as T from 'three'
import {collegeModels} from '../src/college-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o,true)
let frames=0,contact=Infinity,projectionError=0
function check(a,h,step){
 const k=makeKit()
 k.glow=()=>{}
 try{
  collegeModels.derivative(k,[a,h],step)
  function move(t){
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
  }
  move(0)
  const parts=studyParts(k,{id:'derivative'})
  const [plate,left,right,strokes,curve]=parts.find(o=>o.name==='坐标板与背撑').nodes
  const [P,Q]=k.controls.keys()
  assert.equal(k.controls.size,2)
  const [p,q]=[P,Q].map(g=>g.children.find(o=>o.geometry?.type==='CircleGeometry'))
  assert.equal(parts.length,[8,10,10,7][step]-(step===1||step===2?+(2*a+h===0):0))
  const lo=box(left).max.x,hi=box(right).min.x,back=box(plate).min.z
  const bounds=box(curve)
  assert(bounds.min.x>lo&&bounds.max.x<hi&&bounds.max.z<back)
  // The equation label sits on the same branch as its rear curve.
  const anchor=k.labels[1].anchor.getWorldPosition(new T.Vector3())
  const ray=new T.Raycaster(anchor.clone().setZ(-1),new T.Vector3(0,0,1))
  assert(ray.intersectObject(curve,false).length)
  assert.equal(strokes.material.side,T.BackSide)
  const matrix=new T.Matrix4()
  for(const t of [0,.5,.999,1,.21,0]){
   move(t)
   const dh=step===3?0:step===2?h*(1-.99*t*t*(3-2*t)):h
   const m=2*a+dh
   let secant=0,run=0,rise=0
   for(let i=0;i<strokes.count;i++){
    strokes.getMatrixAt(i,matrix)
    matrix.premultiply(strokes.matrixWorld)
    const point=(x,y)=>new T.Vector3(x,y,0).applyMatrix4(matrix)
    const A=point(-.5,0),B=point(.5,0)
    for(const x of [-.5,.5])for(const y of [-.5,.5]){
     const v=point(x,y)
     contact=Math.min(contact,v.x-lo,hi-v.x,back-v.z)
    }
    if(Math.abs(A.z-k.rearZ)<1e-6){
     secant++
     near((B.y-A.y)/(B.x-A.x),m)
     near(A.y+(a-A.x)*m,P.position.y)
     near(B.y+(a+dh-B.x)*m,Q.position.y)
     assert(A.z<bounds.min.z)
    }else if(A.z<k.rearZ){
     if(Math.abs(A.x-B.x)>1e-6){
      run++
      near(A.x,P.position.x);near(B.x,Q.position.x)
      near(A.y,P.position.y);near(B.y,A.y)
     }else{
      rise++
      near(A.x,Q.position.x);near(A.x,B.x)
      near(A.y,P.position.y);near(B.y,Q.position.y)
     }
    }
   }
   assert.equal(secant,1)
   assert.equal(run,+(step===1||step===2))
   assert.equal(rise,+(run&&Math.abs(Q.position.y-P.position.y)>1e-6))
   assert.equal(Q.visible,step!==3)
   for(const rear of [true,false]){
    const camera=new T.PerspectiveCamera(30,1.7,.1,65)
    camera.position.set(7,2,rear?-13:13)
    camera.lookAt(0,0,0);camera.updateMatrixWorld(true)
    strokes.onBeforeRender(null,null,camera)
    for(const [node,dot] of [[P,p],[Q,q]]){
     const centre=dot.getWorldPosition(new T.Vector3())
     near(centre.x,node.position.x);near(centre.y,node.position.y)
     const project=k.controls.get(node).project
     near(project.planeZ,rear?centre.z:0)
     const ndc=centre.clone().project(camera)
     ray.setFromCamera(ndc,camera)
     assert.equal(ray.intersectObject(dot,false).length>0,rear)
     if(rear){
      const label=node.position.clone().setZ(k.rearZ).project(camera)
      projectionError=Math.max(projectionError,Math.hypot(label.x-ndc.x,label.y-ndc.y))
      const hit=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),-project.planeZ),new T.Vector3())
      near(Object.values(project(hit.x,hit.y))[0],node===P?a:dh)
     }
    }
   }
   frames++
  }
 }finally{dispose(k.root)}
}
for(const values of [[-1,.7],[-.25,.5],[0,.1],[.5,.6],[1,.7]]){
 for(let step=0;step<4;step++)check(...values,step)
}
assert(contact>.003&&projectionError<.002)
console.log('derivative rear',{frames,contact,projectionError})
