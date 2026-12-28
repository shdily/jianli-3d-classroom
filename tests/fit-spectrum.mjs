import assert from 'node:assert/strict'
import {Box3,Matrix4,Vector3} from 'three'
import {spectrumModels} from '../src/spectrum-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'

const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const box=o=>new Box3().setFromObject(o,true)
const range=(n,start=0,step=1)=>Array.from({length:n},(_,i)=>start+i*step)
const position=(o,i)=>{const m=new Matrix4();o.getMatrixAt(i,m);return new Vector3().setFromMatrixPosition(m.premultiply(o.matrixWorld))}
const stats={}
let frames=0,scannerGap=Infinity,handleGap=Infinity
function build(id,values,step,inspect){
 const k=makeKit()
 try{
  spectrumModels[id](k,values,step)
  const frame=t=>{k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true);frames++}
  frame(.5)
  const parts=studyParts(k,{id})
  assert(parts.every(p=>p.note?.length>8))
  const part=name=>parts.find(p=>p.name===name).nodes
  const groups=name=>{const groups=[];k.root.traverse(o=>{if(o.userData.assembly?.name===name)groups.push(o)});return groups}
  const meshes=parts.flatMap(p=>p.nodes).filter(o=>o.isMesh)
  const count=meshes.reduce((s,o)=>s+(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count??1)/3,0)
  if(!(id in stats)||count>stats[id].triangles)stats[id]={meshes:meshes.length,triangles:count}
  inspect({frame,part,groups,node:name=>k.root.getObjectByName(name),k})
 }finally{dispose(k.root)}
}
for(const a of [2,5,9])for(const b of [2,4,9])for(const step of range(4)){
 build('logscale',[a,b],step,({frame,node,part,groups,k})=>{
  const slider=node('slider'),cursor=node('cursor'),pivot=groups('滑尺起点')[0]
  const top=cursor.children.find(o=>o.isGroup&&o.position.y>0)
  const rail=part('平移导轨与尺座')[0]
  near(box(part('上方滑尺')[0]).min.z,box(rail).max.z)
  near(box(part('下方固定尺')[0]).min.z,box(rail).max.z)
  const marks=part('固定尺刻度').find(o=>o.count===81)
  assert(marks)
  for(const x of [0,.001,.24,.5,.999,1,.183,0]){
   frame(x)
   const ease=x*x*(3-2*x)
   const left=3.061*((step===0?0:step===1?ease:1)*Math.log10(a)-1)
   near(slider.position.x,left)
   near(cursor.position.x,left+3.061*Math.log10(b)*(step===1?0:step===3?1:ease))
   if(cursor.visible)handleGap=Math.min(handleGap,box(top).min.z-box(pivot).max.z)
   if(step>=2)near(k.controls.get(pivot).project(left)[0],a)
   if(step===3)near(k.controls.get(cursor).project(cursor.position.x)[1],b)
  }
 })
}
assert(handleGap>.02)
for(const d of range(6,30,10))for(const A of range(10,30,5)){
 build('sinerule',[d,A],3,({frame,node,part,groups})=>{
  const {a,b,c,unit}=node('survey').userData,from=p=>new Vector3(...p)
  near(from(a).distanceTo(from(c))/unit,d*Math.sin(Math.PI/3)/Math.sin((120-A)*Math.PI/180))
  const floor=box(part('测区底座')[1]),water=box(part('河面')[0]),banks=part('两侧河岸').map(box)
  near(water.min.y,floor.max.y);near(water.max.z,banks[2].min.z);near(water.min.z,banks[0].max.z)
  for(const g of groups('测点三脚架')){
   const [leg,pad]=g.children.filter(o=>o.isInstancedMesh)
   const lawn=g.position.z>0?banks[3]:banks[1]
   near(box(pad).min.y,lawn.max.y)
   for(let i=0;i<3;i++){
    const foot=position(pad,i),m=new Matrix4()
    leg.getMatrixAt(i,m)
    const tip=new Vector3(0,-leg.geometry.parameters.height/2,0).applyMatrix4(m.premultiply(leg.matrixWorld))
    near(tip.x,foot.x);near(tip.z,foot.z)
    assert(foot.z>lawn.min.z+.04&&foot.z<lawn.max.z-.04)
   }
  }
  for(const scope of groups('测角仪镜筒')){
   const direction=new Vector3(1,0,0).transformDirection(scope.matrixWorld)
   near(direction.dot(from(c).sub(scope.parent.position).normalize()),1)
  }
  for(const t of [0,.5,1,.2]){
   frame(t)
   near(part('测线追踪点')[0].position.distanceTo(from(a).lerp(from(c),t*t*(3-2*t))),0)
  }
 })
}
for(const n of range(7,3))for(const d of [1,2,3])for(const step of [0,1,2,3]){
 build('arithmetic',[n,d],step,({frame,node,k,part})=>{
  const cols=k.root.children.filter(o=>o.name==='column')
  const high=node('scanner'),tip=high.children.find(o=>o.geometry.type==='SphereGeometry')
  const {unit,base}=cols[0].userData
  near(box(part('项序标尺')[0]).max.y,base)
  for(const col of cols)assert.equal(col.children[0].count,col.userData.count)
  for(const t of [0,...range(n).map(i=>(i+.5)/n),1,.1]){
   frame(t)
   const gap=step===1?.379:step===2?.379*(1-t*t*(3-2*t)):0
   for(const col of cols){
    const {i,layer,count}=col.userData
    const core=box(col.children[1])
    near(core.min.y,base+(layer?(2+i*d)*unit+gap:0))
    near(core.max.y-core.min.y,count*unit)
    if(layer)near(core.max.y,base+3.045+gap)
    if(high.visible){
     const point=tip.getWorldPosition(new Vector3())
     near(point.y,base+3.045)
     scannerGap=Math.min(scannerGap,point.z-tip.geometry.parameters.radius-(col.position.z+.385))
    }
   }
  }
 })
}
assert(scannerGap>.02)
console.log({frames,handleGap,scannerGap,stats})
