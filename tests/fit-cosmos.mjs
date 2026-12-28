import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {cosmosModels} from '../src/cosmos-models.js'

const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const bounds=o=>new T.Box3().setFromObject(o,true)
const point=(o,y)=>new T.Vector3(0,y,0).applyMatrix4(o.matrixWorld)
let frames=0,scenes=0,solar=Infinity,margin=Infinity,gap=Infinity
const cost={}
function run(id,args,step,check){
 const k=makeKit(),list=[]
 cosmosModels[id](k,args,step)
 k.root.updateMatrixWorld(true)
 k.root.traverse(o=>list.push(o))
 const geom=list.filter(o=>o.isMesh)
 const faces=geom.reduce((a,o)=>a+(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.isInstancedMesh?o.count:1)/3,0)
 const peak=cost[id]??={meshes:0,faces:0}
 peak.meshes=Math.max(peak.meshes,geom.length)
 peak.faces=Math.max(peak.faces,faces)
 const verify=check({find:n=>k.root.getObjectByName(n),parts:n=>list.filter(o=>o.userData.assembly?.name===n),k},...args)
 for(const t of [0,.067,.25,.421,.5,.749,.867,.99999,1,.421,0]){
  k.ticks.forEach(fn=>fn(t))
  k.root.updateMatrixWorld(true)
  verify(t)
  frames++
 }
 dispose(k.root)
 scenes++
}
function sky({find,parts},q){
 const globe=find('earth'),star=find('target'),beam=find('sightline')
 const plate=parts('轨道方位盘')[0],sun=parts('太阳')[0]
 const floor=plate.children.filter(o=>o.geometry?.type==='LatheGeometry').at(-1)
 const halo=sun.children.find(o=>o.geometry?.parameters?.radius===.417*1.17)
 const floorY=point(floor,floor.geometry.parameters.points.at(-1).y).y
 solar=Math.min(solar,bounds(halo).min.y-floorY)
 near(star.position.y,.79+1.04*(200-q)/175)
 const marks=plate.children.find(o=>o.isInstancedMesh)
 assert.equal(marks.count,5)
 const base=parts('观测基线')
 assert.deepEqual(base.map(x=>x.count),[9,9])
 const bisector=parts('日星距离线')[0]
 assert.equal(bisector.count,11)
 const p=new T.Matrix4(),v=new T.Vector3()
 for(let j=0;j<marks.count;j++){
  marks.getMatrixAt(j,p)
  v.setFromMatrixPosition(p)
  near(Math.hypot(v.x,v.z),2.23)
  near(Math.atan2(v.z,v.x),(j+1)*Math.PI/6)
 }
 return t=>{
  near(globe.position.x,-2.23*Math.cos(Math.PI*t))
  near(globe.position.z,2.23*Math.sin(Math.PI*t))
  near(point(beam,-.5).distanceTo(globe.position),0)
  near(point(beam,.5).distanceTo(star.position),0)
  assert(globe.position.y-.235>bounds(plate).max.y)
 }
}
function photometer({find,parts},a,b){
 const deck=bounds(parts('测光台底座')[1]).max.y
 const columns=[find('column-0'),find('column-1')]
 const detectors=parts('星光接收器')
 const light=parts('入射星光')
 near(columns[0].geometry.parameters.height/columns[1].geometry.parameters.height,10**(.4*(b-a)))
 const scale=parts('相对亮度标尺').filter(o=>o.isInstancedMesh)
 assert.deepEqual(scale.map(o=>o.count),[8,8])
 const faces=[]
 for(let i=0;i<2;i++){
  const column=bounds(columns[i]),rim=parts(i?'乙星亮度柱':'甲星基准柱')[1]
  near(column.min.y,deck)
  near(bounds(rim).max.y,column.max.y)
  const side=detectors.filter(o=>o.position.x===1.95*(2*i-1))
  const face=bounds(side.find(o=>o.geometry.parameters.radiusTop===.354)).max.y
  const bottom=bounds(side.find(o=>o.geometry.parameters.radiusBottom===.503)).min.y
  assert(bottom<=deck&&deck-bottom<.002)
  near(bounds(light[i*5]).min.y,face)
  faces.push(face)
 }
 return t=>{
  for(let j=0;j<8;j++){
   const i=Math.floor(j/4),photon=light[5*i+j%4+1],phase=(t+j%4/4)%1
   assert.equal(photon.visible,!i||phase<10**(-.4*(b-a)))
   assert(photon.position.y-photon.geometry.parameters.radius>=faces[i]-1e-6)
  }
 }
}
function stack({find,parts,k},n,l,bits){
 const layers=Array.from({length:l},(_,i)=>find('slice-'+i))
 const [base,deck,arm]=parts('切片堆叠底座').map(bounds)
 const panel=parts('单格位数面板')[0]
 assert(base.intersectsBox(arm)||deck.intersectsBox(arm))
 assert(bounds(panel).intersectsBox(arm))
 assert.equal(Array.from({length:16},(_,i)=>find('bit-'+i)).filter(o=>o.material.color.getHex()!==0x35546d).length,bits)
 const pitch=2.395/n
 for(const [j,layer] of layers.entries()){
  const cells=layer.children.filter(o=>o.name.startsWith('voxel-'))
  assert.equal(cells.length,n*n)
  const tag=layer.children.find(o=>o.userData.assembly?.name==='层号标记')
  const tray=layer.children.find(o=>o.material?.transparent)
  const box=bounds(tray),stamp=bounds(tag)
  near(box.max.y,bounds(cells[0]).min.y)
  near(box.max.y,stamp.min.y)
  if(j===0)near(box.min.y,deck.max.y)
  assert.equal(k.controls.get(tag).index,1)
  assert.equal(tag.children[0].count,j+1)
  const last=bounds(cells.at(-1))
  margin=Math.min(margin,stamp.min.z-last.max.z)
  near(last.max.z-last.min.z,pitch*.943)
 }
 return t=>{
  for(let j=1;j<l;j++){
   const d=layers[j].position.y-layers[j-1].position.y
   gap=Math.min(gap,d-.17-.196)
   if(t===0||t===1)near(d,.404)
  }
 }
}
for(let step=0;step<4;step++){
 for(let q=25;q<=200;q+=25)run('parallax',[q],step,sky)
 for(let a=0;a<=2;a++)for(let b=3;b<=5;b++)run('magnitude',[a,b],step,photometer)
 for(let n=3;n<=6;n++)for(let l=2;l<=6;l++)for(const bits of [8,16])run('voxels',[n,l,bits],step,stack)
}
assert(solar>.058&&margin>.03&&gap>.0379)
console.log('cosmos',{scenes,frames,solar,margin,gap,cost})
