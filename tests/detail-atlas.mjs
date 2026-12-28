import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {atlasModels} from '../src/atlas-models.js'

const tau=2*Math.PI
const near=(a,b,eps=2e-7)=>{if(!(Math.abs(a-b)<=eps))assert.fail(a+' ≠ '+b)}
const bounds=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new T.Vector3())
const costs={pulley:[0,0],gears:[0,0]}
let frames=0,handleGap=Infinity,maxGap=0
function assemble(id,params,scene){
 const k=makeKit()
 k.glow=(p,c,r,parent)=>k.group(p,parent)
 atlasModels[id](k,params,scene)
 const find=name=>k.root.getObjectByName(name)
 const parts=name=>{
  const nodes=[]
  k.root.traverse(o=>{if(o.userData.assembly?.name===name)nodes.push(o)})
  return nodes
 }
 const tick=t=>{
  k.ticks.forEach(fn=>fn(t))
  k.root.updateMatrixWorld(true)
  frames++
 }
 tick(0)
 let calls=0,triangles=0
 k.root.traverseVisible(o=>{
  if(!o.isMesh)return
  const g=o.geometry
  calls++
  triangles+=(g.index?.count??g.attributes.position.count)/3
  if(!g.boundingSphere)g.computeBoundingSphere()
  assert(g.boundingSphere.radius>0&&Number.isFinite(g.boundingSphere.radius))
 })
 const peak=costs[id]
 peak[0]=Math.max(peak[0],calls)
 peak[1]=Math.max(peak[1],triangles)
 assert(k.pose.every(Number.isFinite))
 assert.equal(k.controls.size,2)
 return {k,find,parts,tick}
}

function distance(p,a,b){
 const x=b.x-a.x,y=b.y-a.y
 const t=Math.min(1,Math.max(0,((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1)))
 return Math.hypot(p.x-a.x-x*t,p.y-a.y-y*t)
}
function chainDistance(p,points){
 let min=Infinity
 for(let i=1;i<points.length;i++)min=Math.min(min,distance(p,points[i-1],points[i]))
 return min
}
function vertices(mesh){
 const {position,normal}=mesh.geometry.attributes
 return Array.from({length:position.count},(_,i)=>({
  p:new T.Vector3().fromBufferAttribute(position,i),
  n:new T.Vector3().fromBufferAttribute(normal,i)
 }))
}
function axialPick(group,x,y,sign){
 const origin=group.localToWorld(new T.Vector3(x,y,sign))
 const ray=new T.Raycaster(origin,new T.Vector3(0,0,-sign))
 let node=ray.intersectObject(group,true)[0]?.object
 while(node&&!node.userData.assembly)node=node.parent
 return node?.userData.assembly?.name
}
function checkSheave({parts,find},R,r){
 const channel=parts('绳槽挡边')[0].geometry.parameters.points
 near(chainDistance(new T.Vector2(R,0),channel),r)
 near(channel.find(p=>p.y===0).x,R-r)
 const spin=find('spin'),arc=parts('绕轮绳段')[0]
 assert.equal(spin.children.find(o=>o.geometry?.type==='ExtrudeGeometry').geometry.parameters.shapes.holes.length,7)
 for(const sign of [-1,1]){
  assert.equal(axialPick(find('wheel'),0,0,sign),'滑轮轴')
  assert.equal(axialPick(find('wheel'),0,-.48,sign),'吊架')
  for(let i=0;i<6;i++){
   const a=tau*i/6
   assert.equal(axialPick(spin,.329*Math.cos(a),.329*Math.sin(a),sign),undefined)
  }
 }
 const points=vertices(arc)
 for(const {p} of points){
  assert(p.y<1e-7)
  near(Math.hypot(Math.hypot(p.x,p.y)-R,p.z),r)
 }
 // Match both end loops point for point, including the normals. No caps
 // or kinked spline ends are allowed inside the continuous rope.
 for(const rope of [find('fixed-rope'),find('free-rope')]){
  const x=rope.position.x
  assert(rope.geometry.parameters.openEnded)
  const edge=points.filter(({p})=>Math.abs(p.y)<1e-7&&p.x*x>0)
  assert(edge.length>=32)
  for(const {p,n} of vertices(rope))if(p.y<0){
   p.x+=x;p.y=0
   assert(edge.some(v=>p.distanceTo(v.p)<1e-7&&n.distanceTo(v.n)<1e-7))
  }
 }
 const weight=find('weight'),shaft=parts('滑轮轴')[0]
 const radius=shaft.geometry.parameters.radiusTop
 const boss=spin.children.find(o=>o.geometry?.type==='LatheGeometry'&&!o.userData.assembly)
 const inner=Math.min(...boss.geometry.parameters.points.map(p=>p.x))
 assert(inner*Math.cos(Math.PI/boss.geometry.parameters.segments)>radius)
 const support=parts('吊架')
 for(const side of [-1,1]){
  const [arm,foot]=support.filter(o=>side*o.position.z>0)
  const path=arm.geometry.parameters.shapes.holes[0]
  assert(chainDistance(new T.Vector2(),path.getPoints(20))>radius)
  const a=bounds(arm),b=bounds(foot)
  near(a.min.y,b.max.y)
  near(b.min.y,bounds(weight.children[0]).max.y)
  near(Math.max(Math.abs(a.min.z),Math.abs(a.max.z)),bounds(shaft).max.z)
  assert(Math.min(Math.abs(a.min.z),Math.abs(a.max.z))>bounds(spin).max.z)
 }
}

for(let i=1;i<=5;i++)for(let scene=0;scene<4;scene++){
 const w=20+20*i,h=5*i,rig=assemble('pulley',[w,h],scene)
 const {k,find,parts,tick}=rig
 const wheel=find('wheel'),spin=find('spin'),handle=find('handle')
 const l=find('fixed-rope'),r=find('free-rope'),R=r.position.x
 near(R,.639);near(l.position.x,-R)
 assert.deepEqual(k.controls.get(handle),{index:1,value:h===25?5:h+5})
 assert.deepEqual(k.controls.get(find('weight')),{index:0,value:w===120?40:w+20})
 if(!scene)checkSheave(rig,R,r.geometry.parameters.radiusTop)
 const outer=Math.max(...parts('绳槽挡边')[0].geometry.parameters.points.map(p=>p.x))
 const seatY=Math.min(...parts('绳端固定座').map(o=>bounds(o).min.y))
 const grip=handle.children.filter(o=>o.isMesh)
 near(seatY,1.659)
 const start=world(find('weight')).y
 const length=l.scale.y+r.scale.y+Math.PI*R
 const marker=parts('轮体转动标记')[0]
 for(const t of [...Array.from({length:97},(_,j)=>j/96),.31,0,1]){
  tick(t)
  const cy=world(wheel).y,dy=t*h*.033,fy=world(handle).y
  near(cy,-.653+dy)
  near(fy,-.065+2*dy)
  near(world(find('weight')).y,start+dy)
  near(spin.rotation.z*R,dy)
  near(world(marker).x,-R*.75*Math.sin(dy/R))
  near(l.scale.y+r.scale.y+Math.PI*R,length)
  for(const strand of [l,r]){
   near(strand.position.y-strand.scale.y/2,cy)
   near(strand.position.y+strand.scale.y/2,strand===l?seatY:fy)
  }
  const boxes=grip.map(bounds)
  near(Math.min(...boxes.map(b=>b.min.y)),fy)
  for(const box of boxes){
   const gap=box.distanceToPoint(world(wheel))-outer
   assert(gap>.04)
   handleGap=Math.min(handleGap,gap)
  }
  assert(seatY>cy+outer&&bounds(find('weight')).max.y<cy-outer)
 }
 dispose(k.root)
}

function gearSection(gear,z){
 const rp=.105*z/2
 const shape=gear.getObjectByName('teeth').geometry.parameters.shapes
 const points=shape.getPoints()
 const tip=rp+.105,root=rp-1.25*.105
 near(Math.max(...points.map(p=>p.length())),tip)
 near(Math.min(...points.map(p=>p.length())),root)
 for(let i=0;i<z;i++){
  const a=i*tau/z
  const peak=new T.Vector2(tip*Math.cos(a),tip*Math.sin(a))
  assert(points.some(p=>p.distanceTo(peak)<1e-8))
 }
 const index=gear.getObjectByName('index')
 near(Math.hypot(index.position.x,index.position.y),.762*rp)
 assert(.762*rp+index.geometry.parameters.radius<root)
 const children=name=>gear.children.filter(o=>o.userData.assembly?.name===name)
 const spokes=children('轮辐')
 assert.equal(spokes.length,6)
 const [hub,boss]=children('轮毂'),[shaft,pin]=children('齿轮轴')
 const section=o=>o.geometry.parameters.points.map(p=>p.x)
 near(pin.geometry.parameters.radiusTop,Math.min(...section(shaft)))
 assert.equal(pin.geometry.parameters.radialSegments,shaft.geometry.parameters.segments)
 near(Math.max(...section(shaft)),Math.min(...section(boss)))
 near(Math.max(...section(boss)),Math.min(...section(hub)))
 const radius=Math.max(...section(hub))
 const hole=shape.holes[0].getPoints(48)
 const mid=(radius+hole[0].length())/2
 for(const sign of [-1,1]){
  assert.equal(axialPick(gear,0,0,sign),'齿轮轴')
  assert.equal(axialPick(gear,mid,0,sign),'轮辐')
  assert.equal(axialPick(gear,mid*Math.cos(tau/12),mid*Math.sin(tau/12),sign),undefined)
  assert(axialPick(gear,index.position.x,0,sign).endsWith(sign>0?'计圈点':'连接件'))
 }
 for(const [i,arm] of spokes.entries()){
  near(arm.rotation.z,i*tau/6)
  const profile=arm.children[0].geometry.parameters.shapes.getPoints()
  near(Math.min(...profile.map(p=>p.length())),radius)
  near(Math.max(...profile.map(p=>p.length())),hole[0].length())
  for(const p of profile)if(p.length()>radius+1e-5){
   const q=p.clone().rotateAround(new T.Vector2(),arm.rotation.z)
   assert(hole.some(h=>h.distanceTo(q)<1e-7))
  }
 }
 return points
}

// A contact can occur only where the addendum discs overlap. Rotate the
// actual extruded profiles, reject edges outside this strip and check the
// remaining pairs for crossings and for the nearest flank separation.
function contactEdges(gear,profile,x){
 const a=gear.rotation.z,c=Math.cos(a),s=Math.sin(a),dx=gear.position.x-x
 const point=p=>({x:p.x*c-p.y*s+dx,y:p.x*s+p.y*c})
 let u=point(profile.at(-1))
 const edges=[]
 for(const p of profile){
  const v=point(p)
  if(Math.min(u.x,v.x)<=.106&&Math.max(u.x,v.x)>=-.106)edges.push([u,v])
  u=v
 }
 return edges
}
function straddles(a,b,p,q){
 const side=v=>(b.x-a.x)*(v.y-a.y)-(b.y-a.y)*(v.x-a.x)
 return side(p)*side(q)<-1e-19
}
function checkMesh(left,right){
 let gap=Infinity
 for(const [a,b] of left)for(const [p,q] of right){
  if(Math.min(a.y,b.y)>Math.max(p.y,q.y)+.002||Math.min(p.y,q.y)>Math.max(a.y,b.y)+.002)continue
  assert(!(straddles(a,b,p,q)&&straddles(p,q,a,b)),'齿面交叉')
  gap=Math.min(gap,distance(a,p,q),distance(b,p,q),distance(p,a,b),distance(q,a,b))
 }
 assert(gap<.00017,'齿面间隙 '+gap)
 maxGap=Math.max(maxGap,gap)
 return gap
}
for(const z of [18,24,30,36])for(const n of [20,40,60,80,100]){
 const scene=(n/20-1)%4
 const {k,find,tick,parts}=assemble('gears',[z,n],scene)
 const a=find('driver'),b=find('follower')
 near(b.position.x-a.position.x,.105*(18+z)/2)
 assert.deepEqual(k.controls.get(a),{index:1,value:n===100?20:n+20})
 assert.deepEqual(k.controls.get(b),{index:0,value:z===36?18:z+6})
 const circles=parts('啮合节圆')
 if(scene===1||scene===2){
  const [left,right]=circles
  near(left.geometry.parameters.radius+right.geometry.parameters.radius,b.position.x-a.position.x)
  assert(bounds(left).max.z<bounds(right).min.z)
 }else assert.equal(circles.length,0)
 for(const t of [0,.25,.5,2/3,1,.347,0,1]){
  tick(t)
  near(a.rotation.z,-tau*n*t/60)
  near(18*a.rotation.z+z*(b.rotation.z-Math.PI),Math.PI)
  for(const gear of [a,b]){
   const index=gear.getObjectByName('index')
   const v=world(index).sub(world(gear))
   near(v.x,index.position.x*Math.cos(gear.rotation.z))
   near(v.y,index.position.x*Math.sin(gear.rotation.z))
  }
 }
 if(n===60){
  const left=gearSection(a,18),right=gearSection(b,z),contact=a.position.x+.105*9
  for(let i=0;i<=240;i++){
   tick(i/(240*18))
   const gap=checkMesh(contactEdges(a,left,contact),contactEdges(b,right,contact))
   if(i===60||i===180)near(gap,0,1e-10)
  }
 }
 dispose(k.root)
}
assert(costs.pulley[0]<=45&&costs.pulley[1]<=20500)
assert(costs.gears[0]<=60&&costs.gears[1]<=33000)
console.log('pulley / gears',frames,'帧，柄轮最小净空',handleGap.toFixed(6),
 '齿面最大间隙',maxGap.toFixed(7),'峰值网格数及三角形数',costs)
