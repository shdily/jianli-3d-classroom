import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {natureModels} from '../src/nature-models.js'
import {route} from '../src/nature.js'

const close=(a,b,tolerance=1e-6)=>assert(Math.abs(a-b)<tolerance,a+' vs '+b)
const vec=(...p)=>new T.Vector3(...p)
const parts=(k,name)=>k.root.children.filter(x=>x.userData.assembly?.name===name)
const advance=(k,t)=>{
 k.ticks.forEach(update=>update(t))
 k.root.updateMatrixWorld(true)
}
const get=(mesh,i)=>vec().fromBufferAttribute(mesh.geometry.attributes.position,i)
const metrics={}
let frames=0,minPollenGap=Infinity,minPathGap=Infinity

function bladeTest(o){
 const {position,normal}=o.geometry.attributes
 const edges=new Map(),indices=o.geometry.index.array
 for(let i=0;i<position.count;i++){
  const p=get(o,i)
  assert(Math.abs(Math.atan2(p.x,p.z))<Math.PI/5,'花瓣或萼片越过相邻边界')
  close(vec().fromBufferAttribute(normal,i).length(),1)
 }
 // Every directed edge of the closed petal has one reversed partner.
 for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
  const a=indices[i+j],b=indices[i+(j+1)%3]
  assert(!edges.has(a+','+b))
  edges.set(a+','+b,true)
 }
 for(const key of edges.keys())assert(edges.has(key.split(',').reverse().join(',')))
 const ray=new T.Raycaster(vec(0,1,1),vec(0,-1,0))
 o.updateMatrixWorld(true)
 ray.ray.applyMatrix4(o.matrixWorld)
 const side=o.material.side
 o.material.side=T.DoubleSide
 const hits=ray.intersectObject(o,false)
 o.material.side=side
 assert(hits.length>=2&&hits.at(-1).distance-hits[0].distance>.014,'叶片应有厚度')
}

function flowerTest(k,selected,step){
 const petals=parts(k,'花瓣'),sepals=parts(k,'萼片')
 for(const set of [petals,sepals]){
  assert.equal(set.length,5)
  assert(set.every(x=>x.geometry===set[0].geometry))
  if(selected===1&&step===0)bladeTest(set[0])
 }
 assert(petals.every(x=>x.material.transparent===(selected===1||selected===5)))
 const filaments=parts(k,'花丝'),tips=parts(k,'花药')
 assert.equal(filaments.length,5);assert.equal(tips.length,5)
 for(const [j,f] of filaments.entries()){
  const c=f.geometry.parameters.path,start=c.getPoint(0),end=c.getPoint(1)
  assert((start.x/.61)**2+((start.y+.87)/.24)**2+(start.z/.61)**2<1,'花丝根部离开花托')
  assert(end.distanceTo(tips[j].position)<.07,'花药与花丝断开')
  for(const p of c.getPoints(40)){
   const radius=Math.hypot(p.x,p.z)
   assert((radius/.37)**2+((p.y+.46)/.455)**2>1,'花丝伸入子房')
  }
 }
 const ovary=parts(k,'子房')[0],ovules=parts(k,'胚珠')[0].children.filter(x=>x.geometry.type==='SphereGeometry')
 assert.equal(ovules.length,4)
 for(const seed of ovules){
  for(let i=0;i<seed.geometry.attributes.position.count;i++){
   const v=get(seed,i).applyMatrix4(seed.matrixWorld).sub(ovary.position).divide(ovary.scale)
   assert(v.length()<1,'胚珠露出子房')
  }
 }
 const [pollen]=parts(k,'花粉'),moving=step>=2||selected===4
 assert.equal(pollen.count,13)
 for(let n=0;n<=48;n++){
  const t=n/48
  advance(k,t);frames++
  const group=[]
  for(let j=0;j<pollen.count;j++){
   const matrix=new T.Matrix4()
   pollen.getMatrixAt(j,matrix)
   const p=vec().setFromMatrixPosition(matrix).applyMatrix4(pollen.matrixWorld)
   for(const q of group)minPollenGap=Math.min(minPollenGap,p.distanceTo(q)-.048)
   group.push(p)
   const gap=p.y-.69-.189*Math.sqrt(1-((p.x+.79)/.094)**2-((Math.abs(p.z)-.072)/.081)**2)
   const tip=p.y-1.34-.132*Math.sqrt(1-(p.x/.248)**2-(p.z/.246)**2)
   if(!moving||t===0)close(gap,.02)
   if(moving&&t===1)close(tip,.021)
   if(Number.isFinite(gap))assert(gap>.0199)
   if(Number.isFinite(tip))assert(tip>.0209)
  }
 }
 assert(minPollenGap>.002,'相邻花粉交叠')
}

function heartTest(k,selected,step){
 const [flow]=parts(k,'血液循环路径')
 const tubes=flow.children.filter(x=>x.geometry?.type==='TubeGeometry')
 const paths=tubes.map(x=>x.geometry.parameters.path)
 const markers=k.root.children.filter(x=>x.isGroup&&x.userData.helper)
 const station=route.map(name=>parts(k,name)[0])
 assert.equal(paths.length,6);assert.equal(markers.length,6)
 for(const [j,curve] of paths.entries()){
  const a=curve.getPointAt(0),b=curve.getPointAt(1)
  close(a.x,station[j].position.x);close(a.y,station[j].position.y)
  close(b.distanceTo(paths[(j+1)%6].getPointAt(0)),0)
  assert.equal(tubes[j].material.color.getHex(),[0,1,5].includes(j)?0x126ef5:0xfb174b)
  const mid=curve.getPointAt(.5)
  const ray=new T.Raycaster(vec(mid.x,mid.y,5),vec(0,0,-1))
  const visible=ray.intersectObject(k.root,true).find(x=>!x.object.material.transparent)
  assert.equal(visible.object.material.color.getHex(),0xfff6dc,'管道遮挡白色流向箭头')
  if(j===2||j===5){
   const mesh=station[j].children.find(x=>x.material.vertexColors)
   const colors=mesh.geometry.attributes.color
   const redFirst=colors.getX(0)>colors.getZ(0),redLast=colors.getX(colors.count-1)>colors.getZ(colors.count-1)
   assert.equal(redFirst,j===5);assert.equal(redLast,j===2)
  }
 }
 if(selected===1&&step===0){
  const samples=paths.map(c=>c.getSpacedPoints(144))
  for(let a=0;a<6;a++)for(let b=a+2;b<6;b++)if(b-a!==5){
   for(const p of samples[a])for(const q of samples[b])minPathGap=Math.min(minPathGap,p.distanceTo(q)-.168)
  }
  assert(minPathGap>.48,'非相邻通路相交')
  const backing=new T.Box3().setFromObject(flow.children[0])
  for(const j of [0,1,3,4])assert(backing.intersectsBox(new T.Box3().setFromObject(station[j])))
  assert(station[4].children[1].scale.x<station[1].children[1].scale.x,'左心室肌层应较厚')
 }
 for(let n=0;n<=48;n++){
  const t=n/48
  advance(k,t);frames++
  for(const [j,m] of markers.entries())close(m.position.distanceTo(paths[j].getPointAt((2*t+.27)%1)),0)
 }
}
for(const id of ['flower','heart'])for(let i=1;i<=(id==='heart'?6:5);i++)for(let step=0;step<4;step++){
 const k=makeKit()
 k.glow=(p,c,size,parent)=>k.group(p,parent)
 natureModels[id](k,[i],step)
 advance(k,0)
 try{
  const values=[...k.controls.values()].map(c=>c.value)
  for(let j=1;j<=(id==='heart'?6:5);j++)assert(values.includes(j))
  if(id==='flower')flowerTest(k,i,step)
  else heartTest(k,i,step)
  const geometries=new Set()
  let meshes=0,triangles=0,vertices=0
  k.root.traverse(node=>{
   assert(node.matrixWorld.elements.every(Number.isFinite))
   if(!node.isMesh)return
   meshes++
   const geo=node.geometry
   if(!geometries.has(geo))vertices+=geo.attributes.position.count
   geometries.add(geo)
   triangles+=(geo.index?.count??geo.attributes.position.count)*node.count/3
  })
  metrics[id]={meshes,triangles,geometries:geometries.size,vertices}
  assert(meshes<=72&&triangles<102000)
  const bounds=new T.Box3().setFromObject(k.root)
  assert(bounds.min.x>-4.1&&bounds.max.x<4.1&&bounds.min.y>-2.4&&bounds.max.y<2.48)
 }finally{dispose(k.root)}
}
console.log({metrics,frames,minPollenGap,minPathGap})
