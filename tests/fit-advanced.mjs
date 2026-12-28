import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {advancedModels} from '../src/advanced-models.js'
import {makeKit,dispose} from '../src/primitives.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const box=o=>new Box3().setFromObject(o,true)
const by=(list,name)=>list.filter(o=>o.userData.assembly?.name===name)
const restore=geometryCanvas()
let frames=0,maxError=0
function check(id,v,step,verify){
 const k=makeKit(),nodes=[]
 try{
  advancedModels[id](k,v,step)
  k.root.traverse(o=>nodes.push(o))
  for(const t of [0,.002,.25,.347,.5,.999,1,.347,0]){
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   verify(k,nodes,t)
   frames++
  }
 }finally{dispose(k.root)}
}

try{
 for(let step=0;step<4;step++){
  for(const area of [100,400])for(const gap of [1,2,3,4]){
   check('capacitor',[area,gap],step,(k,nodes,t)=>{
    const h=.29*gap
    assert.equal(k.controls.size,2)
    for(const [slab,{index}] of k.controls){
     const b=box(slab),s=index?-1:1
     near(index?-b.max.y:b.min.y,h)
     near(b.max.x-b.min.x,Math.sqrt(area)*.207)
     const socket=box(slab.children.find(o=>o.isGroup))
     assert(index?socket.max.y< -h-.1:socket.min.y>h+.1)
    }
    assert.equal(by(nodes,'极性标志').length,8)
    const arrows=by(nodes,'电场方向')
    assert.equal(arrows.length,9)
    for(const g of arrows){
     const b=box(g)
     near(b.min.y,-h+.028)
     near(b.max.y,h-.028)
     near(g.children[0].scale.x,1+.17*Math.sin(t*2*Math.PI))
     assert(g.children[1].position.y<g.children[0].position.y)
    }
    if(step===2){
     const lines=by(nodes,'板间距标尺').slice(1).map(m=>m.position.y).sort((a,b)=>a-b)
     assert.equal(lines.length,gap+1)
     lines.forEach((y,i)=>near(y,.58*i-h))
    }
   })
  }

  for(const R of [3,4,5])for(const r of [1,1.5,2]){
   check('torus',[R,r],step,(k,nodes,t)=>{
    const [disk]=by(nodes,'旋转圆盘')
    const centre=disk.getWorldPosition(new Vector3())
    const a=2.56*R/(R+r),q=2*Math.PI*t
    near(centre.x,a*Math.cos(q))
    near(centre.z,-a*Math.sin(q))
    near(disk.geometry.parameters.radius+a,2.56)
    const [wall,cap]=by(nodes,'圆盘扫过区域'),geo=wall.geometry
    const {tubularSegments:n,radialSegments:m}=geo.parameters
    const end=step===3?n:Math.ceil(t*n)
    assert.equal(geo.drawRange.count,end*6*m)
    if(step<3)assert.equal(cap.visible,t>0&&t<1)
    for(let j=0;j<=end;j++){
     const phi=step<3&&j===end?q:2*Math.PI*j/n
     const p=new Vector3().fromBufferAttribute(geo.attributes.position,j).applyMatrix4(wall.matrixWorld)
     const error=Math.abs(Math.atan2(-p.z,p.x)-phi)
     maxError=Math.max(maxError,Math.abs(Math.sin(error)))
     near(Math.cos(error),1)
    }
   })
  }

  for(let n=1;n<=3;n++)check('crystal',[n],step,(k,nodes,t)=>{
   const cells=[...k.controls.keys()],side=[0,2.324,2.035,1.666][n]
   const split=!!step&&t!==0&&t!==1
   assert.equal(cells.length,n)
   cells.forEach((g,i)=>{
    near(g.position.x,(i-(n-1)/2)*(side+(step?.417*Math.sin(Math.PI*t)**2:0)))
    const pane=g.children.find(o=>o.geometry?.type==='BoxGeometry')
    assert.equal(pane.geometry.drawRange.count,i<n-1&&!split?30:36)
   })
   const corners=by(nodes,'顶点原子'),faces=by(nodes,'面心原子')
   assert.equal(corners.length,step===2?0:step?8*n:4*(n+1))
   assert.equal(faces.length,step===1?0:step?6*n:5*n+1)
   const caps=[...corners,...faces].flatMap(o=>o.children.slice(1))
   const hidden=step&&!split?2*(n-1)*((step!==2?4:0)+(step!==1?1:0)):0
   assert.equal(caps.filter(o=>!o.visible).length,hidden)
   const rods=nodes.filter(o=>o.visible&&o.geometry?.type==='CylinderGeometry')
   assert.equal(rods.length,12*n-(split?0:4*(n-1)))
   if(step&&n===1&&t===0)for(const dot of [corners[0],faces[0]].filter(Boolean)){
    const surface=dot.children[0].geometry.attributes.position
    const points=Array.from({length:surface.count},(_,i)=>new Vector3().fromBufferAttribute(surface,i))
    for(const cap of dot.children.slice(1)){
     const {position:p,normal}=cap.geometry.attributes
     const outward=new Vector3().fromBufferAttribute(normal,0)
     assert(points.every(v=>v.dot(outward)<1e-6))
     for(let i=(p.count+1)/2;i<p.count;i++){
      const edge=new Vector3().fromBufferAttribute(p,i)
      assert(points.some(v=>v.distanceTo(edge)<1e-6))
     }
    }
   }
  })
 }
 assert(maxError<1e-6)
 console.log('capacitor / torus / crystal',{frames,maxError})
}finally{restore()}
