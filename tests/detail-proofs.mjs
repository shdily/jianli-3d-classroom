import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {catalog,normalize} from '../src/library.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'
import {proofsModels} from '../src/proofs-models.js'

const tau=2*Math.PI
const near=(v,w,eps=1e-6)=>assert(Math.abs(v-w)<eps,v+' ≠ '+w)
const bounds=o=>new Box3().setFromObject(o,true)
const position=o=>o.getWorldPosition(new Vector3())
const kind=(o,name)=>o.geometry?.type===name+'Geometry'
const maxCost={},metrics={builds:0,frames:0,rollGap:0,areaError:0}

function build(id,args,step,test){
 const course=catalog.find(c=>c.id===id),k=makeKit()
 try{
  proofsModels[id](k,args,step)
  metrics.builds++
  const get=name=>k.root.getObjectByName(name)
  function seek(t){
   for(const tick of k.ticks)tick(t)
   k.root.updateMatrixWorld(true)
   metrics.frames++
  }
  seek(.37)
  const sections=studyParts(k,course)
  for(const part of sections)assert(part.note&&!/ · [AB]$/.test(part.name),part.name)
  const parts=name=>sections.find(p=>p.name===name).nodes
  const cost=maxCost[id]??={meshes:0,triangles:0}
  let meshes=0,triangles=0
  k.root.traverseVisible(o=>{
   assert(o.matrixWorld.elements.every(Number.isFinite))
   if(!o.isMesh||!o.material.visible)return
   meshes++
   triangles+=(o.geometry.index??o.geometry.attributes.position).count/3
  })
  cost.meshes=Math.max(cost.meshes,meshes)
  cost.triangles=Math.max(cost.triangles,triangles)
  const key=id==='rimroll'?'diameter':'section-height',handle=get(key)
  const {project}=k.controls.get(handle),{x,y,z}=position(handle)
  near(z,project.planeZ)
  assert.deepEqual(normalize(course,Object.assign([...args],project(x,y))),args)
  test({get,parts,seek,k})
 }finally{dispose(k.root)}
}

for(const d of [2,3,4,5])for(const n of [1,2])for(let s=0;s<4;s++){
 build('rimroll',[d,n],s,({get,parts,seek,k})=>{
  const wheel=get('measuring-wheel'),mark=get('contact-point'),deck=get('rolling-surface')
  const {r,L}=wheel.userData,y=bounds(deck).max.y
  const tyre=parts('测量轮').find(o=>o.geometry.parameters.radiusTop===r)
  const points=parts('整圈落点').map(o=>position(o).x)
  const ruler=parts('圆周展开尺').filter(o=>kind(o,'Box')&&o.geometry.parameters.height===.226).map(o=>position(o).x)
  const indicator=k.root.children.filter(o=>o.userData.assembly?.name==='已滚过的距离')
  const bar=indicator.find(o=>kind(o,'Cylinder')),tip=indicator.find(o=>kind(o,'Extrude'))
  assert.equal(k.controls.get(wheel).value,3-n)
  near(L,tau*r*n)
  near(wheel.position.y-r,y)
  assert.equal(ruler.length,n*d+1)
  assert.equal(points.length,n+1)
  ruler.forEach((x,i)=>near(x,-L/2+L*i/(n*d)))
  points.forEach((x,i)=>near(x,ruler[i*d]))
  seek(0)
  near(bounds(mark).min.y,y)
  // No dial markings, hub or badge may enlarge the running radius.
  const inverse=wheel.matrixWorld.clone().invert(),p=new Vector3()
  wheel.traverse(o=>{
   if(!o.isMesh)return
   if(o.parent.userData.helper){
    // The separate measuring cursor is in front of the track.
    assert(bounds(o).min.z>bounds(deck).max.z)
    return
   }
   const matrix=inverse.clone().multiply(o.matrixWorld),v=o.geometry.attributes.position
   for(let j=0;j<v.count;j++){
    p.fromBufferAttribute(v,j).applyMatrix4(matrix)
    assert(Math.hypot(p.x,p.y)<=r+1e-6)
   }
  })
  for(let j=0;j<=96;j++){
   const t=j/96
   seek(t)
   const phi=-wheel.rotation.z,x=wheel.position.x
   near(x+L/2,r*phi)
   const m=position(mark)
   near(m.x,x-r*Math.sin(phi))
   near(m.y,y+r*(1-Math.cos(phi)))
   const gap=bounds(tyre).min.y-y
   assert(gap>=-1e-6&&gap<.00009)
   metrics.rollGap=Math.max(metrics.rollGap,gap)
   near(position(tip).x,x)
   if(bar.visible){
    near(bar.position.x-bar.scale.y/2,-L/2)
    near(bar.position.x+bar.scale.y/2,x)
   }else near(x,-L/2,1.1e-5)
   if(!j||j===96)near(x,points[s===0?0:s===1?j/96:s===2||!j?1:n])
  }
 })
}

// Integrate the actual projected triangles, independently of userData.
function area(o,y){
 const {index,attributes:{position:v}}=o.geometry
 const pts=Array.from({length:v.count},(_,i)=>{
  const p=new Vector3().fromBufferAttribute(v,i).applyMatrix4(o.matrixWorld)
  near(p.y,y)
  return p
 })
 let total=0
 for(let i=0;i<index.count;i+=3){
  const a=pts[index.getX(i)],b=pts[index.getX(i+1)],c=pts[index.getX(i+2)]
  total+=Math.abs((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x))/2
 }
 return total
}
for(const R of [2,3,4,5])for(let f=0;f<=100;f+=10)for(let s=0;s<4;s++){
 build('cavsphere',[R,f],s,({get,parts,seek})=>{
  const left=get('hemisphere-slice'),right=get('cylinder-slice')
  const ruler=parts('截面高度尺')[0],a=ruler.geometry.parameters.height
  const base=position(ruler).y-a/2,z=a*f/100,y=base+z,rho=Math.sqrt(Math.max(0,a*a-z*z))
  near(get('section-height').position.y,y)
  near(position(left).y,y);near(position(right).y,y)
  near(left.userData.radius,rho*R/a)
  near(right.userData.innerRadius,z*R/a)
  const expected=Math.PI*(a-z)*(a+z)
  for(const surface of [left,right]){
   assert.equal(surface.visible,f<100)
   near(surface.userData.slice,expected*(R/a)**2)
   const value=area(surface,y)
   if(expected>1e-8){
    const err=Math.abs(value/expected-1)
    assert(err<.00027)
    metrics.areaError=Math.max(metrics.areaError,err)
   }else near(value,0)
  }
  const shell=parts('半球外表面')[0].geometry.attributes.position
  let onShell=false
  for(let i=0;i<shell.count;i++)if(Math.abs(shell.getY(i)-z)<1e-6){
   near(Math.hypot(shell.getX(i),shell.getZ(i)),rho)
   onShell=true
  }
  assert(onShell,'missing exact cut latitude')
  const edges=name=>parts(name).filter(o=>kind(o,'Lathe'))
  const foot=parts('等高对照底座').filter(o=>kind(o,'Lathe'))
  assert.equal(foot.length,2)
  edges('底面基准圆').forEach((ring,i)=>assert(bounds(ring).min.y<=bounds(foot[i]).max.y))
  // Meeting boundaries must cover one cross-section, never stacked rings.
  const span=o=>{
   const pts=o.geometry.parameters.points
   return (pts.length-1)/8
  }
  if(f===0){
   near(span(edges('底面基准圆')[0])+span(edges('半球截面圆周')[0]),1)
   near(span(edges('底面基准圆')[1])+span(edges('圆柱截面外缘')[0]),1)
  }
  if(f===100)near(['顶面公共圆周','圆锥截面内缘','圆柱截面外缘'].reduce((t,n)=>t+span(edges(n)[0]),0),1)
  for(const t of [0,.125,.25,.375,.5,.625,.75,.875,1,0]){
   seek(t)
   if(s===1){
    const p=position(get('测量光标')),d=(a+rho)*t
    near(p.x-left.position.x,d<=a?rho*d/a:a+rho-d)
    near(p.y,d<=a?base+z*d/a:y)
    near(p.z,0)
   }
   const cursors=s===0||s===3?parts('截面边缘示踪点'):s===2?[get('测量光标')]:[]
   for(const cursor of cursors){
    const p=position(cursor),isLeft=p.x<0
    near(p.y,y)
    near(Math.hypot(p.x-(isLeft?left:right).position.x,p.z),isLeft?rho:a)
   }
  }
 })
}
assert(maxCost.rimroll.meshes<60&&maxCost.rimroll.triangles<13500)
assert(maxCost.cavsphere.meshes<60&&maxCost.cavsphere.triangles<38000)
console.log('rimroll / cavsphere',metrics,maxCost)
