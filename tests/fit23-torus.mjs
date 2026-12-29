import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {advancedModels} from '../src/advanced-models.js'
import {makeKit,dispose} from '../src/primitives.js'

const restore=geometryCanvas()
const vertex=(o,i)=>new Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
let gap=0,frames=0
function join(a,b){
 gap=Math.max(gap,a.distanceTo(b))
 assert(gap<1e-6,'torus seam '+gap)
}
try{
 for(const R of [3,4,5])for(const r of [1,1.5,2])for(let step=0;step<4;step++){
  const k=makeKit(),nodes=[]
  try{
   advancedModels.torus(k,[R,r],step)
   k.root.traverse(o=>nodes.push(o))
   const by=name=>nodes.filter(o=>o.userData.assembly?.name===name)
   const [disk]=by('旋转圆盘'),[rim]=by('圆盘边界'),[skin]=by('圆环体表面')
   const [wall,start]=by('圆盘扫过区域')
   const {radialSegments:m,tubularSegments:n}=wall.geometry.parameters
   const {radialSegments:s,tubularSegments:h}=rim.geometry.parameters
   const stride=skin.geometry.parameters.tubularSegments+1
   k.root.updateMatrixWorld(true)
   if(start)join(vertex(start,1),vertex(skin,0))
   assert.equal(m,disk.geometry.parameters.segments)
   assert.equal(m,h)
   assert.equal(m,skin.geometry.parameters.radialSegments)
   // Include seeks across the closing seam and back into the same angular cell.
   for(const t of [0,.001,.203,.5,.997,.9999,1,.75,.999,.002,0]){
    k.ticks.forEach(f=>f(t))
    k.root.updateMatrixWorld(true)
    const end=step===3?n:Math.ceil(n*t)
    assert.equal(wall.geometry.drawRange.count,6*m*end)
    // The grid must stay at fixed azimuths when the moving column crosses
    // a grid line. Look for a fold or a stale UV left by a backward seek.
    const {uv}=skin.geometry.attributes
    for(let j=0;j<stride;j++){
     const u=uv.getX(j),p=vertex(skin,j)
     if(j)assert(u>uv.getX(j-1))
     const a=u*2*Math.PI
     join(p,new Vector3(2.56*Math.cos(a),0,-2.56*Math.sin(a)))
    }
    for(let i=0;i<=m;i++){
     const base=i*(n+1),outer=i*stride
     const p=vertex(disk,i+1)
     // Diametrically opposed vertices of the bead locate its centreline.
     join(p,vertex(rim,i).lerp(vertex(rim,i+s/2*(h+1)),.5))
     join(vertex(skin,outer),vertex(skin,outer+stride-1))
     join(vertex(skin,outer),vertex(wall,base))
     if(start){
      join(vertex(start,i+1),vertex(wall,base))
      join(p,vertex(wall,base+end))
      join(p,vertex(skin,outer+(t===1?stride-1:end)))
     }else join(vertex(wall,base+n),vertex(wall,base))
    }
    frames++
   }
  }finally{dispose(k.root)}
 }
 console.log('torus',{frames,gap})
}finally{restore()}
