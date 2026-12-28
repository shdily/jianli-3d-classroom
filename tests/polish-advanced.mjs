import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {advancedModels} from '../src/advanced-models.js'
import {makeKit,dispose} from '../src/primitives.js'

const restore=geometryCanvas()
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
// The soft halo is a camera-facing sprite with no physical thickness.
const box=n=>{
 const b=new Box3()
 n.traverse(o=>{if(o.isMesh)b.expandByObject(o,true)})
 return b
}
const global=n=>n.getWorldPosition(new Vector3())
const vertex=(o,i)=>new Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
let scenes=0,frames=0,minProjection=Infinity,minBoard=Infinity,largestError=0
function verify(id,v,step,inspect){
 const k=makeKit(),objects=[]
 try{
  advancedModels[id](k,v,step)
  k.root.updateMatrixWorld(true)
  k.root.traverse(o=>objects.push(o))
  const all=name=>objects.filter(o=>o.userData.assembly?.name===name)
  const sample=inspect(k,name=>all(name)[0],all)
  let start
  for(const t of [0,.125,.25,.347,.5,.75,.875,1,.347,0]){
   k.ticks.forEach(f=>f(t))
   k.root.updateMatrixWorld(true)
   const state=sample(t)
   if(!start)start=state
   else if(t===0)assert.deepEqual(state,start)
   frames++
  }
  scenes++
 }finally{dispose(k.root)}
}
try{
 for(let step=0;step<4;step++){
  for(const area of [100,400])for(const gap of [1,4]){
   verify('capacitor',[area,gap],step,(k,one,all)=>{
    const posts=all('接线柱'),rails=all('极板边框')
    assert.equal(posts.length,2)
    assert.equal(rails.length,8)
    for(const post of posts){
     const slab=post.parent,board=slab.parent,[collar,metal]=post.children
     const origin=global(post),s=Math.sign(origin.y)
     near(origin.y,s*(gap*.29+.113))
     // Raycast the plate alone, then look into the open jack. Its blind
     // end must be conducting, not the top of a solid insulating disk.
     const ray=new Raycaster(origin.clone().add(new Vector3(.01,s,0)),new Vector3(0,-s,0))
     near(ray.intersectObject(slab,false)[0].distance,1)
     const floor=ray.intersectObject(post)[0]
     assert.equal(floor.object,metal)
     near(floor.distance,1-.035)
     for(const part of [collar,metal])near(s>0?box(part).min.y:box(part).max.y,origin.y)
     // Probe both walls from the middle of the annular clearance.
     for(const h of [.001,.018,.03])for(const d of [-1,1]){
      ray.set(origin.clone().add(new Vector3(.0625,s*h,0)),new Vector3(d,0,0))
      const hit=ray.intersectObject(post)[0]
      assert.equal(hit.object,d<0?metal:collar)
      near(hit.distance,.0005)
     }
     const grid=all('正对面积网格').find(o=>o.parent===board)
     for(let i=0;i<grid.geometry.attributes.position.count;i+=2){
      const a=vertex(grid,i).sub(origin),b=vertex(grid,i+1).sub(origin)
      const dx=Math.max(0,Math.min(a.x,b.x),-Math.max(a.x,b.x))
      const dz=Math.max(0,Math.min(a.z,b.z),-Math.max(a.z,b.z))
      assert(Math.hypot(dx,dz)>=.134-1e-6)
     }
     // At each diagonal, both adjoining rails must share the entire
     // section, including the inside of the bend, with no exposed caps.
     const rim=rails.filter(o=>o.parent===board)
     assert.equal(rim.length,4)
     for(const rail of rim){
      const {openEnded,radialSegments:n}=rail.geometry.parameters
      assert(openEnded&&n>=12)
      for(const j of [0,rail.geometry.attributes.position.count-n-1]){
       const p=vertex(rail,j)
       near(Math.abs(p.x),Math.abs(p.z))
       const ends=rim.filter(o=>o!==rail).flatMap(o=>[0,o.geometry.attributes.position.count-n-1].map(q=>[o,q]))
       const mate=ends.find(([o,q])=>vertex(o,q).distanceTo(p)<1e-6)
       assert(mate)
       for(let i=0;i<n;i++)near(vertex(rail,j+i).distanceTo(vertex(mate[0],mate[1]+i)),0)
      }
     }
    }
    return ()=>posts.map(post=>{
     const y=global(post).y
     near(Math.abs(y),gap*.29+.113)
     return y
    })
   })
  }
  for(const m of [1,4])for(const stiffness of [4,36]){
   verify('spring',[m,stiffness],step,(k,one)=>{
    const block=one('振动滑块'),base=one('弹簧固定座')
    const eyes=[],ray=new Raycaster(),up=new Vector3(0,1,0)
    k.root.traverse(o=>{if(o.geometry?.type==='TorusGeometry')eyes.push(o)})
    assert.equal(eyes.length,2)
    return t=>{
     near(global(block).x,.47+1.36*Math.cos(2*Math.PI*t))
     for(const [support,d] of [[base,-1],[block,1]]){
      const eye=eyes.find(o=>o.parent.parent===support),seat=eye.parent
      const x=global(seat).x,wire=box(eye),center=global(eye)
      near(d>0?x-wire.max.x:wire.min.x-x,.005)
      // Sample the inner edge of the eye and the pin at the wire plane.
      ray.set(center,up)
      const bore=ray.intersectObject(eye)[0].distance
      ray.set(center.addScaledVector(up,-.1),up)
      const pin=.1-ray.intersectObjects(seat.children.filter(o=>o!==eye))[0].distance
      near(bore-pin,.003)
      // The entire flange bears on the post or slider, including the
      // curved belt transitions and the two shoulders outside the belt.
      const backing=support.children.filter(o=>o!==seat)
      for(const y of [-.14,-.075,0,.075,.14]){
       ray.set(new Vector3(x-d*.04,y,0),new Vector3(d,0,0))
       near(ray.intersectObjects(backing)[0].distance,.04)
      }
     }
     return [global(block).x,...eyes.map(o=>global(o).x)]
    }
   })
  }
  for(const a of [3,6])for(const angle of [30,45,85,90,120,150]){
   verify('cosine',[a,angle],step,(k,one,all)=>{
    const x=a*Math.cos(angle*Math.PI/180),y=a*Math.sin(angle*Math.PI/180)
    const slab=box(one('航线图板')),arc=all('等航程弧线')
    assert.equal(arc.length,6)
    for(const layer of arc){
     const b=box(layer)
     assert(b.min.x>slab.min.x&&b.max.x<slab.max.x&&b.min.z>slab.max.z)
    }
    const [rod,dot]=all('可调航线')
    near(rod.geometry.parameters.height,a*.57)
    const drag=k.controls.get(dot).project(dot.position.x,dot.position.y)
    near(drag[0],a);near(drag[1],angle)
    assert(box(dot).min.z>slab.max.z)
    if(step>0&&angle!==90){
     const b=box(one('水平投影')),rail=box(one('基准航线'))
     assert(b.min.z>rail.max.z)
     minProjection=Math.min(minProjection,b.min.z-rail.max.z)
     near(b.max.x-b.min.x,Math.abs(x)*.57)
     near(one('垂线与直角标').geometry.parameters.height,.57*y)
    }
    const cursor=one('描线光点')
    return t=>{
     const p=global(cursor)
     near(p.x,.57*(step<2?t*x:x+(4-x)*t))
     near(p.y,.57*y*(step<2?t:1-t)-1.58)
     assert(box(cursor).min.z>.1)
     return p.toArray()
    }
   })
  }
  for(let b=-2;b<=2;b++)for(const d of [-1,1]){
   verify('determinant',[b,d],step,(k,one)=>{
    const a=one('第一列向量'),v=one('第二列向量'),zero=one('定向描边点')
    const boardTop=box(one('向量坐标板')).max.y
    minBoard=Math.min(minBoard,box(a).min.y-boardTop,box(v).min.y-boardTop)
    assert(minBoard>0)
    const s=one('单位正方形').geometry.attributes.position.getX(1)
    const path=[[0,0],[2,1],[2+b,1+d],[b,d],[0,0]]
    for(const [i,node] of [a,v].entries()){
     const [x,y]=path[i?3:1],base=global(node)
     let reach=0,lo=0,hi=0
     for(let j=0;j<node.geometry.attributes.position.count;j++){
      const p=vertex(node,j).sub(base),cross=x*(-p.z)-y*p.x
      reach=Math.max(reach,p.x*x-p.z*y)
      lo=Math.min(lo,cross);hi=Math.max(hi,cross)
     }
     near(reach,s*(x*x+y*y))
     if(b===2&&d===1){
      if(!i){near(lo,0);assert(hi>.1)}
      else{near(hi,0);assert(lo<-.1)}
     }
    }
    assert.equal(!!one('变换后的区域'),2*d!==b)
    return t=>{
     const j=Math.min(Math.floor(4*t),3),f=4*t-j
     const [x,y]=path[j].map((h,i)=>s*(h*(1-f)+path[j+1][i]*f))
     near(zero.position.x,x);near(zero.position.z,-y)
     return zero.position.toArray()
    }
   })
  }
  for(const x of [-1.5,0,1])for(const y of [-.5,0,1.5]){
   verify('saddle',[x,y],step,(k,one)=>{
    const point=one('截线交点'),cursor=one('截线追踪点')
    near(point.position.y,.625*(x*x-y*y))
    for(const name of ['开口向上截线','开口向下截线']){
     const rib=one(name),geo=rib.geometry
     const {tubularSegments:n,radialSegments:m}=geo.parameters
     assert.equal(geo.index.count,6*n*m+6*(m-2))
     assert(k.controls.has(rib))
     for(let i=0;i<=n;i++){
      const centre=new Vector3()
      for(let j=0;j<m;j++)centre.add(vertex(rib,i*(m+1)+j))
      centre.divideScalar(m)
      const fx=centre.x/1.28,fy=-centre.z/1.28
      if(name==='开口向上截线')near(fy,y)
      else near(fx,x)
      const e=Math.abs(centre.y-.625*(fx**2-fy**2))
      largestError=Math.max(e,largestError)
      assert(e<1e-6)
     }
    }
    return t=>{
     const p=global(cursor),q=t*3-1.5
     const a=step===1?x:q,b=step===1?q:step===3?0:y
     near(p.x,1.28*a);near(p.z,-1.28*b);near(p.y,.625*(a*a-b*b))
     const ring=cursor.children.find(node=>node.geometry?.type==='TorusGeometry')
     const normal=new Vector3(0,0,1).applyQuaternion(ring.quaternion)
     const tangent=step===1?new Vector3(0,-1.25*q,-1.28):new Vector3(1.28,1.25*q,0)
     near(tangent.normalize().dot(normal),1)
     return [...p,...normal]
    }
   })
  }
 }
 console.log('cosine determinant saddle',{scenes,frames,minProjection,minBoard,largestError})
}finally{restore()}
