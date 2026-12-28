import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {academyModels} from '../src/academy-models.js'

const tau=2*Math.PI,V=(...xyz)=>new T.Vector3(...xyz),bounds=n=>new T.Box3().setFromObject(n,true)
const near=(a,b,d=4e-7)=>assert(Math.abs(a-b)<d,a+' ≠ '+b)
const restore=geometryCanvas(),cost={}
let scenes=0,frames=0,edge=1,minWire=1
function exercise(id,values,check){
 for(let step=0;step<4;step++){
  const k=makeKit(),parts={}
  academyModels[id](k,values,step)
  let triangles=0
  k.root.traverse(o=>{
   if(o.userData.assembly)(parts[o.userData.assembly.name]??=[]).push(o)
   if(o.isMesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count??1)/3
  })
  cost[id]=Math.max(cost[id]||0,triangles)
  assert(k.controls.size>=2&&k.labels.length>=2)
  const state=t=>{
   k.ticks.forEach(f=>f(t))
   k.root.updateMatrixWorld(true)
   frames++
  }
  const samples=step===0?80:8
  for(let j=0;j<=samples;j++){
   state(j/samples)
   check(parts,j/samples)
  }
  const snapshot=()=>{
   state(.357)
   const a=[]
   k.root.traverse(o=>a.push(...o.matrixWorld.elements))
   if(parts.驻波弦)a.push(...parts.驻波弦[0].geometry.attributes.position.array)
   return a
  }
  const before=snapshot()
  state(.1)
  assert.deepEqual(snapshot(),before)
  scenes++
  dispose(k.root)
 }
}
try{
 for(let R=3;R<=5;R++)for(let H=2;H<=5;H++)exercise('helix',[R,H],(parts,t)=>{
  const [deck]=parts.螺旋坡面,[dot]=parts.沿线行进点,[line]=parts.步道中心线
  const s=Math.min(2.46/(R+.72),2.7/(H+.85)),p=dot.position
  near(p.x,R*s*Math.cos(t*tau))
  near(p.z,-R*s*Math.sin(t*tau))
  near(p.y,(t-.5)*H*s+.021+.104*Math.hypot(1,H/(tau*R)))
  assert(p.y-dot.children[0].geometry.parameters.radius>(t-.5)*H*s+.04)
  near(line.geometry.parameters.path.getPointAt(t).y,(t-.5)*H*s+.021)
  if(t)return
  const bottom=bounds(parts.水平投影底板[0]).max.y
  const columns=parts.步道梁柱.find(o=>o.isInstancedMesh)
  assert.equal(columns.count,24)
  assert.equal(parts.内外护栏.find(o=>o.isInstancedMesh).count,78)
  for(let j=0;j<24;j++){
   const m=new T.Matrix4()
   columns.getMatrixAt(j,m)
   const foot=V(0,-.5,0).applyMatrix4(m).applyMatrix4(columns.matrixWorld)
   near(bottom-foot.y,.003)
   near(V(0,.5,0).applyMatrix4(m).y,(j%12/12-.5)*H*s-.076)
  }
  const a=deck.geometry.attributes.position
  near(a.getY(0)-a.getY(a.count/2),.055)
  assert(deck.geometry.attributes.normal.getY(0)>.9&&deck.geometry.attributes.normal.getY(a.count/2)<-.9)
 })
 for(let L=1;L<=3;L+=.5)for(let n=1;n<=5;n++)exercise('standing',[L,n],(parts,t)=>{
  const {position,normal}=parts.驻波弦[0].geometry.attributes,w=3.7+.75*L
  const rows=position.count/11-1,a=Math.cos(2*tau*t)
  assert.equal(rows%(2*n),0)
  assert.equal(parts.波节.length,n+1)
  if(!t)for(const peg of [parts.弦长调节端[0],parts.谐波选择端[0]]){
   near(bounds(peg).min.y,bounds(parts.弦架底座[0].children[0]).max.y)
  }
  for(let i=0;i<=2*n;i++){
   const u=i/(2*n),q=V(w*(u-.5),a*Math.sin(n*Math.PI*u),0)
   const tip=i%2?parts.波腹[(i-1)/2]:parts.波节[i/2]
   near(tip.position.distanceTo(q),0)
   const slope=a*n*Math.PI/w*Math.cos(n*Math.PI*u)
   for(let j=0;j<10;j++){
    const k=(1-u)*rows*11+j,idx=Math.round(k)
    const p=V().fromBufferAttribute(position,idx).sub(q)
    minWire=Math.min(minWire,p.length())
    near(p.length(),.034)
    near(p.x+slope*p.y,0)
    near(V().fromBufferAttribute(normal,idx).dot(p),.034)
   }
  }
 })
 for(let R=2;R<=5;R++)for(let v=2;v<=6;v++)exercise('centripetal',[R,v],(parts,t)=>{
  const car=parts.匀速小车[0],r=1.07+R*.25
  near(car.parent.rotation.y,tau*t)
  const trucks=car.children.filter(o=>o.isGroup&&!o.userData.assembly)
  assert.equal(trucks.length,4)
  if(!t){
   const slab=bounds(parts.水平环形车道[0])
   near(slab.max.y,0)
   near(slab.min.y,-.083)
  }
  for(const truck of trucks){
   const [wheel]=truck.children,p=truck.getWorldPosition(V()),rho=Math.hypot(p.x,p.z)
   const axle=V(1,0,0).transformDirection(truck.matrixWorld)
   near(p.x*axle.x+p.z*axle.z,rho)
   near(wheel.rotation.x*.084,-tau*t*rho)
   const tire=wheel.children[0].geometry.parameters.points
   near(p.y,Math.max(...tire.map(o=>o.x)))
   const gap=.265-.017-Math.abs(r-rho)-.028
   edge=Math.min(edge,gap)
   assert(gap>.03)
  }
 })
}finally{restore()}
console.log({scenes,frames,cost,minWire,edge})
