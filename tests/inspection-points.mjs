import assert from 'node:assert/strict'
import {Matrix4,Vector3,MathUtils} from 'three'
import {catalog} from '../src/library.js'
import {makeKit,dispose} from '../src/primitives.js'
import {collegeModels} from '../src/college-models.js'
import {lessonSheet} from '../src/lesson-parts.js'

const context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>context})}
const names={wave:'绳上各质点',surface:'膜面积采样点',field:'场向光标'}
const sizes=new Map(),p=new Vector3(),view=new Matrix4()
let builds=0,frames=0,points=0

// Node has no WebGL context. Check the branch in the actual snapshot
// shader, then use its bounds on the submitted vertex attributes.
function inspect(mesh,camera,name){
 const {material,geometry}=mesh
 assert(mesh.isPoints&&material.isShaderMaterial&&camera.isOrthographicCamera)
 const shader=material.vertexShader.replace(/\s/g,'')
 const match=shader.match(/gl_PointSize=isOrthographic\?clamp\(diameter,([\d.]+),([\d.]+)\):([^;]+);/)
 assert(match,name+' must size orthographic points independently of depth')
 assert.equal(match[3],'clamp(diameter*14.7/(-p.z),1.,50.)')
 const {position,diameter,hue}=geometry.attributes
 assert.equal(position.count,diameter.count)
 assert.equal(position.count,hue.count)
 if(!sizes.has(name))sizes.set(name,new Set())
 view.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld)
 for(let i=0;i<position.count;i++){
  p.fromBufferAttribute(position,i).applyMatrix4(view)
  assert(-p.z>camera.near&&-p.z<camera.far)
  const d=diameter.getX(i)
  assert(d*14.7/(-p.z)<1,'perspective sizing would shrink the point to one pixel')
  const pixels=MathUtils.clamp(d,Number(match[1]),Number(match[2]))
  assert(pixels>=7&&pixels<=18)
  sizes.get(name).add(pixels)
  points++
 }
}

for(const id of Object.keys(names)){
 const course=catalog.find(c=>c.id===id)
 for(const key of ['min','value','max'])for(let step=0;step<4;step++){
  const kit=makeKit()
  try{
   collegeModels[id](kit,course.params.map(p=>p[key]),step)
   const name=id==='field'&&step===1?'球面采样点':names[id]
   builds++
   for(const t of [0,.347,1]){
    kit.ticks.forEach(f=>f(t));kit.flush?.()
    const sheet=lessonSheet(kit,course)
    try{
     const index=sheet.list.findIndex(item=>item.name===name)
     assert(index>=0,name)
     const item=sheet.list[index]
     assert.equal(item.body.children.length,id==='surface'?2:1)
     for(const [w,h,zoom] of [[320,205,1],[600,380,1],[1300,770,5]]){
      sheet.index=index
      sheet.arrange([w,h],kit.pose[0],kit.pose[1],zoom)
      sheet.layer.updateMatrixWorld(true)
      sheet.camera.updateMatrixWorld(true)
      for(const mesh of item.body.children)inspect(mesh,sheet.camera,name)
      frames++
     }
    }finally{sheet.dispose()}
   }
  }finally{dispose(kit.root)}
 }
}
delete globalThis.document
assert.equal(sizes.size,4)
for(const [name,diameters] of sizes){
 const expected=name==='膜面积采样点'?[7]:name==='绳上各质点'?[9]:[7,10,18]
 assert.deepEqual([...diameters].sort((a,b)=>a-b),expected)
}
console.log({builds,frames,points,sizes})
