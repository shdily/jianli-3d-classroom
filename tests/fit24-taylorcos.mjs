import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {proofsModels} from '../src/proofs-models.js'
import {studyParts} from '../src/lesson-parts.js'

const box=o=>new Box3().setFromObject(o,true)
const metrics={builds:0,frames:0,rings:0,curveError:0,jointError:0,lensError:0,
 markerGap:Infinity,digitGap:Infinity,pivotGap:Infinity}
const joint=(a,b)=>{metrics.jointError=Math.max(metrics.jointError,Math.abs(a-b))}
function lens(control){
 const [disk,bezel,glass]=control.children
 for(const part of [bezel,glass]){
  const error=box(part).min.z-box(disk).max.z
  metrics.lensError=Math.max(metrics.lensError,Math.abs(error))
 }
}
function build(id,args,s,check){
 const k=makeKit()
 try{
  proofsModels[id](k,args,s)
  metrics.builds++
  const seek=t=>{
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   metrics.frames++
  }
  seek(0)
  const parts=studyParts(k,{id})
  for(const part of parts)assert(part.note&&/[一-龥]/.test(part.name),part.name)
  const group=name=>parts.find(p=>p.name===name).nodes
  const get=name=>k.root.getObjectByName(name)??group(name)[0]
  check({k,seek,get,group})
 }finally{dispose(k.root)}
}

// Average each real tube ring, excluding its duplicated seam vertex.
const poly=(x,d)=>1-x*x/2+(d>=4?x**4/24:0)-(d>=6?x**6/720:0)+(d>=8?x**8/40320:0)
function checkTube(mesh,fn){
 const {attributes:{position:v},parameters:{radialSegments:m,tubularSegments:n}}=mesh.geometry
 const p=new Vector3(),centre=new Vector3()
 for(let i=0;i<=16;i++){
  const x=i/4-2,ring=i*n/16
  assert(Number.isInteger(ring))
  centre.setScalar(0)
  for(let j=0;j<m;j++)centre.add(p.fromBufferAttribute(v,ring*(m+1)+j))
  centre.divideScalar(m).applyMatrix4(mesh.matrixWorld)
  metrics.rings++
  metrics.curveError=Math.max(metrics.curveError,Math.hypot(centre.x-1.505*x,centre.y-.259-1.336*fn(x)))
 }
}
for(const d of [2,4,6,8])for(let i=-8;i<=8;i++)for(let s=0;s<4;s++){
 const x=i/4
 build('taylorcos',[x,d],s,({get,group,k,seek})=>{
  checkTube(get('余弦曲线'),Math.cos)
  checkTube(get('余弦近似多项式'),u=>poly(u,d))
  if(s&&d>2)checkTube(get('前一次近似曲线'),u=>poly(u,d-2))
  const rail=box(get('多项式次数调节尺')),knob=get('degree')
  const stops=group('偶数次档位')
  assert.equal(stops.length,4)
  lens(knob)
  lens(get('cosine-sample'))
  for(const stop of stops){
   joint(rail.max.z,box(stop).min.z)
   const {value}=k.controls.get(stop)
   joint(k.controls.get(knob).project(stop.position.x)[1],value)
   if(value===d){
    joint(knob.position.x,stop.position.x)
    joint(box(knob).min.z,box(stop).max.z)
    assert(box(stop).max.x>box(knob.children[0]).max.x+.02)
   }
  }
  for(const tick of group('整弧度刻度'))joint(box(tick).min.z,box(group('弧度横轴')[0]).max.z)
  seek((x+2)/4)
  const dot=get('近似曲线示踪点').parent
  joint(dot.position.x,get('cosine-sample').position.x)
  joint(dot.position.y,.259+1.336*poly(x,d))
 })
}

for(let i=1;i<=5;i++)for(let j=1;j<=10;j++)for(let s=0;s<4;s++){
 build('arearate',[i/2,j/10],s,({get,group})=>{
  const left=get('upper-bound'),right=get('extra-width')
  lens(left)
  lens(right)
  const height=box(get('左端高度')),other=box(get('右端高度'))
  for(const edge of [height,other])joint(edge.min.z,box(get('被积函数直线')).max.z)
  if(s<2){
   joint(box(left).min.z,height.max.z)
   joint(box(right).min.z,other.max.z)
   return
  }
  const [top,a,bottom,b]=group('等面积矩形边界').map(box),pivot=box(get('斜边中点'))
  for(const edge of [a,b]){
   joint(edge.min.z,height.max.z)
   joint(edge.max.z,top.min.z)
   joint(edge.max.z,bottom.min.z)
  }
  joint(pivot.min.z,top.max.z)
  joint(pivot.getCenter(new Vector3()).x,(height.min.x+other.max.x)/2)
  joint(box(right).min.z,bottom.max.z)
  const pin=box(left.children.at(-1))
  joint(pin.min.z,a.max.z)
  joint(pin.max.z,box(left.children[0]).min.z)
  metrics.pivotGap=Math.min(metrics.pivotGap,pivot.min.x-box(left.children[0]).max.x)
  const pad=box(left.children.find(o=>o.material?.visible===false))
  joint(pad.max.x-pad.min.x,.38)
 })
}

for(let n=4;n<=8;n++)for(let r=1;r<=3;r++)for(let s=0;s<4;s++){
 build('pascalpath',[n,r],s,({k,get,seek})=>{
  const goal=get('pascal-'+n+'-'+r)
  assert.equal(get('目标结点外圈').parent,goal)
  for(const name of ['向左下选 a','向右下选 b'])assert(get(name).count>0)
  if(s===1){
   const pair=k.root.children.filter(o=>o.name==='测量光标')
   assert.equal(pair.length,2)
   for(const t of [0,.25,.5,.75,1,.3]){
    seek(t)
    metrics.markerGap=Math.min(metrics.markerGap,box(pair[1]).min.x-box(pair[0]).max.x)
   }
  }else if(!s||s===3){
   const ring=get('选取顺序示例'),v=ring.geometry.attributes.position
   let aperture=Infinity
   for(let i=0;i<v.count;i++)aperture=Math.min(aperture,Math.hypot(v.getX(i),v.getY(i)))
   aperture*=Math.cos(Math.PI/ring.geometry.parameters.tubularSegments)
   for(let row=0;row<=n;row++){
    seek(row/n)
    const col=s===0?Math.min(row,r):Math.max(0,row-n+r)
    const node=get('pascal-'+row+'-'+col),text=node.children[2]
    joint(ring.position.x,node.position.x)
    joint(ring.position.y,node.position.y)
    const glyph=text.geometry.attributes.position
    for(let i=0;i<glyph.count;i++){
     metrics.digitGap=Math.min(metrics.digitGap,aperture-Math.hypot(glyph.getX(i),glyph.getY(i)))
    }
   }
  }
 })
}

// Also exercise the two existing flush-mounted controls at every setting.
for(let p=1;p<=3;p++)for(let x=-4;x<=4;x++)build('focalparabola',[p,x],3,({get,k})=>{
 lens(k.root.children.find(o=>o.userData.assembly?.name==='焦点 F'))
 lens(get('parabola-point'))
})
for(let r=2;r<=5;r++)for(let f=0;f<=100;f+=10)build('cavsphere',[r,f],0,({get})=>lens(get('section-height')))
console.log(metrics)
assert(metrics.curveError<2e-7&&metrics.jointError<2e-7&&metrics.lensError<2e-7)
assert(metrics.pivotGap>.008&&metrics.digitGap>.005&&metrics.markerGap>.08)
