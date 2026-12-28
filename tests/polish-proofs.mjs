import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {proofsModels} from '../src/proofs-models.js'

const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const world=o=>o.getWorldPosition(new T.Vector3())
function bounds(o){
 if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
 return o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)
}
const contact=(front,back)=>near(bounds(front).min.z,bounds(back).max.z)
const cases={
 commonbase:[[2,3],[3,4],[6,7],[6,3],[5,5]],
 fracproduct:[[1,1],[3,2],[4,3]],
 doubletriangle:[[4,2],[5,3],[4,5],[7,2],[7,5]],
 trapezoid:[[2,6,3],[3,7,4],[2,8,3],[5,6,5],[5,8,5]],
 squaregap:[[4,1],[4,3],[6,2],[7,1],[7,3]],
 completequad:[[1,4],[1,20],[2,12],[3,4],[3,20]],
 pointdistance:[[1,1],[1,3],[2,2],[4,1],[4,3]]
}
let builds=0,frames=0,picks=0
for(const [id,conditions] of Object.entries(cases))for(const v of conditions)for(let s=0;s<4;s++){
 const k=makeKit(),[a,b]=v
 proofsModels[id](k,v,s)
 const get=name=>k.root.getObjectByName(name)
 const parts=name=>k.root.children.filter(o=>o.userData.assembly?.name===name)
 const part=name=>parts(name)[0]
 builds++
 let before
 for(const t of [...Array.from({length:33},(_,i)=>i/32),.5,0]){
  k.ticks.forEach(tick=>tick(t))
  k.root.updateMatrixWorld(true)
  frames++
  for(const [o,{project}] of k.controls)if(project){
   const p=world(o)
   near(p.z,project.planeZ)
   for(const [i,x] of Object.entries(project(p.x,p.y)))near(x,v[i])
   picks++
  }
  if(t===0){
   const pose=[]
   k.root.traverse(o=>pose.push(o.visible,...o.matrixWorld.elements))
   if(before)assert.deepEqual(pose,before)
   else before=pose
  }
  if(id==='commonbase'){
   const rows=['第一条分数带','第二条分数带','公共刻度带'].map(part)
   for(const row of rows){
    const [plate,liner,tiles]=row.children
    contact(liner,plate)
    contact(tiles.children[0],liner)
   }
   assert(bounds(part('通分对照尺')).max.y<bounds(rows[2].children[0]).min.y)
   const out=get('unit-total'),shelf=rows[2].children[2].children
   near(out.children.length,out.userData.total)
   if(s>=2)for(const [i,o] of out.children.entries()){
    const chip=bounds(o)
    if(s===3||t===1){
     contact(o,shelf[i])
     near(world(o).x,world(shelf[i]).x)
    }
    for(let j=0;j<2;j++)assert(!chip.intersectsBox(new T.Box3().setFromObject(get('fraction-'+j),true)))
   }
  }
  if(id==='fracproduct'){
   const frame=part('整张纸的边框')
   for(const [name,knob] of [['选列标尺','selected-columns'],['选行标尺','selected-rows']]){
    near(bounds(part(name)).max.z,new T.Box3().setFromObject(get(knob),true).min.z)
   }
   let selected=0
   for(let i=0;i<5;i++)for(let j=0;j<4;j++){
    const tile=get('cell-'+i+'-'+j)
    if(tile.userData.kept)selected++
    for(const child of tile.children){
     if(child.geometry.type==='CylinderGeometry'&&child.geometry.parameters.height===1){
      if(child.visible){contact(child,frame);contact(tile,child)}
      else contact(tile,frame)
     }else contact(child,tile)
    }
    if(!tile.userData.kept||s<2)contact(tile,frame)
   }
   near(selected,a*b)
  }
  if(id==='doubletriangle'||id==='trapezoid'){
   const base=get(id+'-base'),copy=get(id+'-copy')
   if(!s)assert(!copy.parent.visible)
   else{
    const pivot=copy.parent,upper=bounds(copy),lower=bounds(base)
    const pivotCap=pivot.parent.children.flatMap(o=>o.children).find(o=>o.userData.assembly?.name==='旋转中心')
    contact(pivotCap,copy)
    near(world(pivotCap).x,world(pivot).x)
    if(Math.abs(pivot.rotation.z+Math.PI)>1e-6)assert(upper.min.z>lower.max.z)
    if(s>1||t===1){
     near(pivot.rotation.z,-Math.PI)
     near(upper.max.z,lower.max.z)
     const [,lo,hi]=base.userData.vertices
     near(lo[0]+hi[0],2*pivot.position.x)
     near(lo[1]+hi[1],2*pivot.position.y)
    }
   }
  }
  if(id==='squaregap'){
   const strip=get('gap-strip'),cap=world(get('small-edge')),base=get('gap-bottom')
   const [width,height,depth]=new T.Box3().setFromBufferAttribute(strip.geometry.attributes.position).getSize(new T.Vector3()).toArray()
   const corner=strip.localToWorld(new T.Vector3(width/2,-height/2,depth/2))
   near(cap.x,corner.x);near(cap.y,corner.y)
   assert(cap.z-.0803>=corner.z-1e-6)
   if(!s)assert(cap.z-.0803>=bounds(get('gap-square')).max.z-1e-6)
   if(s===2&&strip.rotation.z<0&&strip.rotation.z>-Math.PI/2)assert(bounds(strip).min.z>bounds(base).max.z)
   if(s===3||s===2&&t===1){
    near(bounds(strip).min.x,bounds(base).max.x)
    near(bounds(strip).min.y,bounds(base).min.y)
    near(bounds(strip).max.y,bounds(base).max.y)
   }
  }
  if(id==='completequad'){
   const board=part('配方拼图底板')
   const tiles=[get('x-square'),part('上方一次项拼片'),part('右侧一次项拼片'),get('filled-corner')]
   tiles.forEach((o,i)=>{
    const seat=board.children[i]
    contact(seat,board)
    if(s===2&&i===3&&t<1)assert(bounds(o).min.z>bounds(seat).max.z)
    else contact(o,seat)
   })
   if(s===3){
    const center=world(part('两根的对称中心')).x
    for(const o of parts('开方得到的距离'))near(o.geometry.parameters.height,.466*Math.sqrt(a*a+b))
    near(world(get('negative-root')).x+world(get('positive-root')).x,2*center)
   }
  }
  if(id==='pointdistance'){
   const h=new T.Box3().setFromObject(part('横坐标轴'),true)
   const v=new T.Box3().setFromObject(part('纵坐标轴'),true)
   assert(h.max.z<v.min.z)
   assert(bounds(part('单位方格板')).max.z<h.min.z)
   const leg=part('横向路段'),upright=part('竖向路段'),corner=part('转角直角标记')
   near(bounds(leg).max.x,bounds(corner).min.x)
   near(bounds(upright).min.y,bounds(corner).max.y)
   near(.044+leg.geometry.parameters.height,(a+2)*.745)
   near(.044+upright.geometry.parameters.height,(b+1)*.745)
   if(s){
    const triangle=part('辅助直角三角形'),route=part('两点间的直线段')
    assert(v.max.z<bounds(triangle).min.z)
    contact(leg,triangle)
    contact(upright,triangle)
    if(route.visible)contact(route,leg)
    if(t===1||s>1)near(route.scale.y,.745*Math.hypot(a+2,b+1))
   }
  }
 }
 dispose(k.root)
}
// Probe the assembled wheel from both ends, then cross the complete stack
// radially. A full disk hidden behind a smaller disk would give extra hits.
for(const diameter of [2,5])for(const laps of [1,2])for(let s=0;s<4;s++){
 const k=makeKit()
 proofsModels.rimroll(k,[diameter,laps],s)
 const wheel=k.root.getObjectByName('measuring-wheel')
 const {r}=wheel.userData
 const solids=[]
 wheel.traverse(o=>{if(o.isMesh&&!o.parent.userData.helper)solids.push(o)})
 const ray=new T.Raycaster()
 const surfaces=(from,direction)=>{
  ray.set(wheel.localToWorld(from),direction.transformDirection(wheel.matrixWorld))
  return ray.intersectObjects(solids,false)
 }
 let initial
 for(const t of [0,.217,.5,.803,1,0]){
  k.ticks.forEach(fn=>fn(t))
  k.root.updateMatrixWorld(true)
  if(t===0){
   if(initial)assert.deepEqual(wheel.matrixWorld.elements,initial)
   else initial=wheel.matrixWorld.elements.slice()
  }
  for(const side of [-1,1])for(const [u,z] of [[0,.253],[.06,.253],[.12,.239],[.165,.217],[.44,.19],[.86,.1825],[.981,.169]]){
   const hits=surfaces(new T.Vector3(r*u*Math.cos(.211),r*u*Math.sin(.211),side),new T.Vector3(0,0,-side))
   assert.equal(new Set(hits.map(h=>h.object)).size,1,'轴孔或轮面被另一层实心件占据')
   near(hits[0].distance,1-z)
  }
  for(const a of [.167,1.219,2.81]){
   const axis=new T.Vector3(Math.cos(a),Math.sin(a),0)
   const bores=surfaces(new T.Vector3(),axis.clone())
   const across=surfaces(axis.clone().multiplyScalar(r*1.1),axis.negate())
   // A through ray sees six outer walls up to the axis, then the five
   // bore walls on the far side of the wheel.
   assert.equal(across.length,11)
   const outer=across.filter(h=>h.distance<1.1*r).reverse()
   assert.equal(bores.length,5)
   assert.equal(outer.length,6)
   for(const [i,[radius,n]] of [[.089,24],[.145,44],[.185,44],[.81,80],[.903,80],[1,216]].entries()){
    const contact=1.1*r-outer[i].distance
    near(contact,r*radius*Math.cos(Math.PI/n)/Math.cos(a%(2*Math.PI/n)-Math.PI/n))
    if(i<5){
     near(contact,bores[i].distance)
     near(contact,across[i+6].distance-1.1*r)
    }
   }
  }
 }
 dispose(k.root)
}
// The origin is the most crowded point of the two Riemann panels.
// Cast through the actual stepped profile, not its enclosing box.
for(const [L,n] of [[1,2],[2,4],[3,16],[1,16]])for(let s=0;s<4;s++){
 const k=makeKit(),groups=new Map()
 proofsModels.riemannpair(k,[L,n],s)
 k.root.traverse(o=>{
  const name=o.userData.assembly?.name
  if(!name)return
  if(!groups.has(name))groups.set(name,[])
  groups.get(name).push(o)
 })
 builds++
 let initial
 for(const t of [0,.05,.1,.175,.23,.5,.83,1,.175,0]){
  for(const update of k.ticks)update(t)
  k.root.updateMatrixWorld(true)
  frames++
  for(const j of [0,1]){
   const deck=groups.get('上下和对照底座')[j].children[0]
   const [bar,ticks]=groups.get('积分区间')[j].children
   const zero=world(deck.parent)
   const height=(obj,x,z,sign=-1)=>{
    const ray=new T.Raycaster(new T.Vector3(x,zero.y-sign,z),new T.Vector3(0,sign,0))
    const hit=ray.intersectObject(obj)[0]
    assert(hit,'缺少支承面')
    return hit.point.y
   }
   const clears=node=>{
    const b=new T.Box3().setFromObject(node,true)
    for(const z of [b.min.z,(b.min.z+b.max.z)/2,b.max.z]){
     const floor=height(deck,Math.max(zero.x,b.min.x),z)
     assert(b.min.y-floor>.017,'曲线或标记插入底座')
    }
   }
   if(s){
    const cursor=groups.get('同步比较点')[j]
    near(world(cursor).x,zero.x+2.867*t)
    near(world(cursor).y,zero.y+2.73*t*t)
    clears(cursor)
   }
   if(t!==0)continue
   clears(groups.get('被积函数曲线')[j])
   clears(groups.get(j?'右端采样点':'左端采样点')[0])
   // The higher shelf still supports the full depth of each block.
   for(let i=1-j;i<n;i++){
    const panel=k.root.getObjectByName('rectangle-'+j+'-'+i)
    const b=bounds(panel)
    for(const z of [b.min.z,b.max.z])near(height(deck,world(panel).x,z),b.min.y)
   }
   // Check all three seating facets at both ends and in the middle.
   for(const u of [.005,.5,.995])for(const dz of [-.025,-.01,.011]){
    const x=zero.x+2.867*u,z=world(bar).z+dz
    near(height(bar,x,z,1),height(deck,x,z))
   }
   const marks=ticks.geometry.attributes.position
   assert.equal(marks.count,2*(n+1))
   for(let i=0;i<marks.count;i++){
    const p=ticks.localToWorld(new T.Vector3().fromBufferAttribute(marks,i))
    near(p.x,zero.x+2.867*Math.floor(i/2)/n)
    const ray=new T.Raycaster(p,new T.Vector3(0,0,-1))
    near(ray.intersectObject(deck)[0]?.distance,.001)
   }
  }
  if(t===0){
   const state=[]
   k.root.traverse(o=>state.push(o.visible,...o.matrixWorld.elements))
   if(initial)assert.deepEqual(state,initial)
   else initial=state
  }
 }
 dispose(k.root)
}
console.log('七组拼接与运动通过',{builds,frames,picks})
