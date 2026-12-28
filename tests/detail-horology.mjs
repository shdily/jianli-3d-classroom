import assert from 'node:assert/strict'
import * as T from 'three'
import {buildWatch} from '../src/horology-models.js'
import {makeKit,dispose} from '../src/primitives.js'

const TAU=2*Math.PI
const near=(a,b,eps=2e-6)=>assert(Math.abs(a-b)<eps,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o,true)
const at=o=>o.getWorldPosition(new T.Vector3())
const zGap=(a,b)=>box(b).min.z-box(a).max.z
const gear=o=>o.children.find(x=>x.userData.teeth)
const radial=o=>{
 const p=o.geometry.attributes.position
 let low=Infinity,high=0
 for(let j=0;j<p.count;j++){
  const r=Math.hypot(p.getX(j),p.getY(j))
  low=Math.min(low,r);high=Math.max(high,r)
 }
 return [low,high]
}
const costs={}
let states=0,pairs=0,smallest=.2
function check(a,b){
 const k=makeKit(),engine=buildWatch(k,[a,b],0,true)
 const all=new Map(),parts=name=>all.get(name),part=name=>parts(name)[0]
 k.root.traverse(o=>{
  const key=o.userData.part
  if(!key)return
  assert(o.userData.assemblyNote)
  if(!all.has(key))all.set(key,[])
  all.get(key).push(o)
 })
 assert.equal([...all.values()].flat().length,128)
 function pose(seconds,oscillator=seconds,split=0){
  engine.split(split)
  engine.advanceAt(seconds,oscillator)
  k.flush()
  k.root.updateMatrixWorld(true)
  states++
 }
 try{
  pose(0)
  const minute=part('分轮与管轴'),wheel=part('跨轮'),pinion=part('跨轮齿轴'),hour=part('时轮与套管')
  const shaft=minute.children.find(o=>o.userData.concept==='中央秒针')
  const hands=['时针','分针','秒针','表镜'].map(part)
  // Full axial and radial sweeps are independent of tooth phase.
  const dial=part('珐琅表盘')
  const lower=[gear(minute),gear(wheel)],upper=[gear(hour),gear(pinion)]
  for(const lo of lower){
   for(const top of upper)assert(zGap(lo,top)>.021)
   for(const key of ['主夹板','轴承座圈','宝石轴承','摆夹板','传动轮夹板','擒纵轮夹板']){
    for(const support of parts(key)){
     const gap=zGap(support,lo)
     smallest=Math.min(smallest,gap)
     assert(gap>.006,key+' enters motion work')
    }
   }
  }
  assert(zGap(pinion,dial)>.0075)
  for(const member of hour.children){
   if(member.geometry.type==='LatheGeometry'){
    const inner=Math.min(...member.geometry.parameters.points.map(q=>q.x))
    assert(inner*Math.cos(Math.PI/member.geometry.parameters.segments)>.041)
   }else assert(zGap(member,dial)>.02)
  }
  const bore=radial(gear(hour))[0]
  assert(bore>.0545)
  near(at(wheel).x,at(pinion).x);near(at(wheel).y,at(pinion).y)
  for(const [input,output] of [[minute,wheel],[pinion,hour],[part('走时传动轮'),part('走时从动轮')]]){
   const A=gear(input),B=gear(output)
   const dx=at(output).x-at(input).x,dy=at(output).y-at(input).y
   const span=Math.hypot(dx,dy),angle=Math.atan2(dy,dx)
   const n=A.userData.teeth,m=B.userData.teeth
   near(A.userData.pitchRadius+B.userData.pitchRadius,span)
   near(A.userData.pitchRadius/n,B.userData.pitchRadius/m)
   assert(radial(A)[1]+radial(B)[1]>span)
   assert(box(A).min.z<box(B).max.z&&box(A).max.z>box(B).min.z)
   pose(0)
   const start=input.rotation.z,other=output.rotation.z
   for(const sec of [.21,1.125,59.99,808,3600]){
    pose(sec)
    near(Math.cos(n*(angle-input.rotation.z)+m*(angle+Math.PI-output.rotation.z)),-1)
    near(n*(input.rotation.z-start),-m*(output.rotation.z-other))
   }
   pairs++
  }
  const sweep=.72+radial(gear(wheel))[1]
  for(const name of ['中壳','刻度圈与表圈']){
   for(const shell of part(name).children){
    if(shell.geometry?.type!=='LatheGeometry'||box(shell).min.z>=box(gear(wheel)).max.z)continue
    const {points,segments}=shell.geometry.parameters
    assert(Math.min(...points.map(p=>p.x))*Math.cos(Math.PI/segments)>sweep,name+' rim collision')
   }
  }
  if(a!==12||b!==48)return
  // The centre staff rotates about the same normal even when the minute
  // pipe moves. Include the exact wrap, where all three hands coincide.
  for(const time of [0,.01,59.99,60,1920,36632,43199.999,43200]){
   pose(time-36600)
   for(const [i,node] of hands.slice(0,3).entries()){
    const d=new T.Vector3(0,1,0).transformDirection(node.matrixWorld)
    const q=TAU*time/[43200,3600,60][i]
    near(d.x,Math.sin(q));near(d.y,Math.cos(q))
    assert(zGap(node,hands[i+1])>.0088)
   }
   near(new T.Vector3(0,1,0).transformDirection(shaft.matrixWorld).z,1)
   near(box(shaft).max.z,box(hands[2]).min.z)
   near(box(hour).max.z,box(hands[0]).min.z)
   near(box(minute.children.find(o=>Math.abs(box(o).max.z-.4975)<.00001)).max.z,box(hands[1]).min.z)
  }
  const spring=part('游丝'),fork=part('擒纵叉'),rim=part('摆轮')
  const centre=at(rim),attr=spring.geometry.attributes
  const end=new T.Vector3().fromBufferAttribute(attr.position,attr.position.count-1)
  const outer=at(part('游丝外桩'))
  const pallet=fork.children.filter(o=>o.geometry?.type==='BoxGeometry')
  assert.equal(pallet.length,2)
  const leaf=fork.children[0]
  for(let j=0;j<=64;j++){
   pose(0,j/64/1.77)
   near(rim.rotation.z,1.14*Math.sin(TAU*j/64))
   near(part('摆轴').rotation.z,rim.rotation.z)
   near(at(part('游丝外桩')).distanceTo(outer),0)
   near(new T.Vector3().fromBufferAttribute(attr.position,attr.position.count-1).distanceTo(end),0)
   assert(attr.normal.array.every(Number.isFinite))
   assert(zGap(rim,spring)>.004&&zGap(spring,leaf)>.005)
   for(const tip of pallet){
    const p=tip.geometry.attributes.position,v=new T.Vector3()
    for(let i=0;i<p.count;i++){
     v.fromBufferAttribute(p,i).applyMatrix4(tip.matrixWorld).sub(centre)
     assert(Math.hypot(v.x,v.y)>.462)
    }
   }
  }
  for(const node of parts('轴颈'))near(box(node).min.z,.055)
  for(const node of ['摆轴','条轴','走时传动轮','走时从动轮','擒纵轮'].map(part)){
   near(box(node).max.z,.055)
   near(box(node).min.z,-.1615)
  }
  const tips=parts('表链链节').flatMap(o=>o.children.filter(c=>c.geometry?.parameters.radiusTop===.022))
  assert.equal(tips.length,4)
  for(const tip of tips){
   const pin=box(tip)
   const side=Math.sign(at(tip).x)
   const lugs=parts('表耳').filter(o=>Math.sign(at(tip).y)===Math.sign(box(o).getCenter(new T.Vector3()).y)&&side===Math.sign(box(o).getCenter(new T.Vector3()).x))
   assert(lugs.some(o=>pin.intersectsBox(box(o))))
  }
  for(const mode of ['cut','flow','shell']){
   engine.setMode(mode);pose(0)
   let calls=0,triangles=0
   k.root.traverseVisible(o=>{
    if(!o.isMesh||!o.layers.isEnabled(0))return
    calls++
    triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.isInstancedMesh?o.count:1)/3
   })
   costs[mode]={calls,triangles}
   assert(calls<=295&&triangles<=308044)
   const capture=()=>{
    const x=[]
    k.root.traverse(o=>x.push(...o.matrixWorld.elements))
    assert(x.every(Number.isFinite))
    return x
   }
   const base=capture()
   for(const s of [.24,.48,.7,1,.9,.35,0]){
    pose(0,0,s)
    if(mode==='flow'){
     for(const g of [minute,wheel,pinion,hour])assert(zGap(part('刻度圈与表圈'),g)>0)
    }else assert(zGap(hands[2],hands[3])>.02)
   }
   assert.deepEqual(capture(),base)
  }
 }finally{dispose(k.root)}
}
for(let a=10;a<=16;a+=2)for(let b=36;b<=60;b+=4)check(a,b)
console.log('watch', {states,pairs,smallest, costs})
