import assert from 'node:assert/strict'
import {Box3,Matrix4,Vector3} from 'three'
import {collegeModels} from '../src/college-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {supportHeight} from '../src/studio-light.js'

const gaps={dial:Infinity,needle:Infinity,scale:Infinity,stream:Infinity,shadow:0}
let scenes=0
const box=o=>new Box3().setFromObject(o,true)
const point=(o,i)=>new Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
for(let ratio=.5;ratio<=2;ratio+=.25)for(let m=1;m<=3;m++)for(let step=0;step<4;step++){
 const k=makeKit()
 try{
  collegeModels.flow(k,[ratio,m],step)
  k.ticks.forEach(f=>f(.37))
  k.root.updateMatrixWorld(true)
  const parts={}
  k.root.traverse(o=>{
   const name=o.userData.assembly?.name
   if(name)(parts[name]??=[]).push(o)
  })
  const supports=parts['水平管支架'],dial=parts['压差表与引压管'].find(o=>o.isGroup)
  const bottom=Math.min(...supports.map(o=>box(o).min.y))
  const runners=supports.find(o=>o.isInstancedMesh&&box(o).min.y===bottom)
  const deck=supports.find(o=>k.controls.has(o))
  assert.equal(runners.count,2)
  assert(Math.abs(box(runners).max.y-box(deck).min.y)<1e-6,'底脚与平台接合')
  gaps.dial=Math.min(gaps.dial,box(dial).min.y-bottom)
  gaps.shadow=Math.max(gaps.shadow,Math.abs(bottom-supportHeight(k)-.01))
  const needle=dial.children.find(o=>o.geometry?.parameters?.radiusTop===.019)
  const ticks=dial.children.find(o=>o.isLineSegments)
  gaps.needle=Math.min(gaps.needle,box(needle).min.z-box(ticks).max.z)

  // Only count marks over the circular foot where its top can obstruct them.
  const foot=supports.find(o=>o.geometry?.parameters?.radiusTop===.258)
  const top=box(foot).max.y
  const matrix=new Matrix4()
  for(let j=0;j<foot.count;j++){
   foot.getMatrixAt(j,matrix)
   matrix.premultiply(foot.matrixWorld)
   const center=new Vector3().setFromMatrixPosition(matrix)
   const marks=parts[center.x<0?'高压入口':'低压出口'].find(o=>o.isLineSegments)
   for(let i=0;i<marks.geometry.attributes.position.count;i++){
    const v=point(marks,i)
    if(Math.hypot(v.x-center.x,v.z-center.z)<foot.geometry.parameters.radiusTop)
     gaps.scale=Math.min(gaps.scale,v.y-top)
   }
  }
  const rail=parts['轴向流线'][0]
  const beads=parts['示踪粒子'].find(o=>o.isInstancedMesh)
  for(const arrow of parts['各层流速']??[]){
   for(const mesh of arrow.children){
    const end=mesh.getWorldPosition(new Vector3())
    const {radiusTop,radiusBottom}=mesh.geometry.parameters
     if(Math.hypot(end.y,end.z)<1e-6)
      assert(mesh.material.transparent&&!mesh.material.depthWrite,'轴线箭头遮挡中心粒子')
    for(let i=0;i<rail.geometry.attributes.position.count;i+=2){
     const v=point(rail,i)
     // A bead sweeps the full length of the rail. Its nearest pass is
     // across the widest part of the arrow. The axial arrow is an overlay.
     if(Math.hypot(v.y,v.z)<1e-6)continue
     const gap=Math.hypot(v.y-end.y,v.z-end.z)-Math.max(radiusTop,radiusBottom)-beads.geometry.parameters.radius
     gaps.stream=Math.min(gaps.stream,gap)
    }
   }
  }
  scenes++
 }finally{dispose(k.root)}
}
console.log('flow',{scenes,...Object.fromEntries(Object.entries(gaps).map(([key,v])=>[key,+v.toFixed(6)]))})
assert(Object.values(gaps).every(Number.isFinite))
assert(gaps.dial>.01,'表圈应在支脚底面之上')
assert(gaps.shadow<.003,'支脚应紧贴阴影平面')
assert(gaps.needle>.003,'压差表针穿入刻度面')
assert(gaps.scale>.001,'端部刻度穿入支架')
assert(gaps.stream>.001,'离轴粒子扫过速度箭头')
