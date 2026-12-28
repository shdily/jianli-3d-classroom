import assert from 'node:assert/strict'
import * as T from 'three'
import {AssemblySheet} from '../src/bench-assembly.js'
import {partCaption} from '../src/part-caption.js'
import {Museum} from '../src/museum.js'

const root=new T.Group()
const plate=new T.Mesh(new T.BoxGeometry(5,.12,2))
const rod=new T.Mesh(new T.CylinderGeometry(.08,.08,5,36))
rod.rotation.z=1.38
const bolts=new T.InstancedMesh(new T.CylinderGeometry(.2,.2,.8),undefined,3)
for(let i=0;i<bolts.count;i++)bolts.setMatrixAt(i,new T.Matrix4().makeTranslation(2*i-2,i*.3,0))
bolts.rotation.z=.28
root.add(plate,rod,bolts)
const sheet=new AssemblySheet(root,node=>({name:node.uuid}))
assert.equal(sheet.list.length,3)
let count=0
for(const size of [[880,604],[298,250],[350,470]]){
 for(const [yaw,pitch] of [[0,0],[1,.27],[.7,-.9],[3.1,1.21]]){
  sheet.arrange(size,yaw,pitch,1)
  sheet.layer.updateMatrixWorld(true)
  for(const [i,item] of sheet.list.entries()){
   const cell=sheet.cells[i],w=Math.min(76,cell.w-6),h=24
   const label=partCaption(sheet,i,w,h)
   assert(Math.abs(label.left-cell.x)+w/2<=cell.w/2+.01)
   assert(Math.abs(label.top-cell.y)+h/2<=cell.h/2+.01)
   // Compare the reduced sample against the full, transformed vertex set.
   const node=item.body.children[0],positions=node.geometry.attributes.position
   const v=new T.Vector3(),m=new T.Matrix4()
   let bottom=-Infinity
   for(let j=0;j<(node.isInstancedMesh?node.count:1);j++){
    if(node.isInstancedMesh)node.getMatrixAt(j,m)
    for(let n=0;n<positions.count;n++){
     v.fromBufferAttribute(positions,n).applyMatrix4(m).applyMatrix4(node.matrixWorld)
     bottom=Math.max(bottom,sheet.height/2-v.y)
    }
   }
   const gap=label.top-h/2-bottom
   assert(gap>=2&&gap<=6.01,'说明与零件底边相距 '+gap+' px')
   count++
  }
 }
}
sheet.dispose()

// A clicked instance moves independently of its siblings and parent.
const camera=new T.OrthographicCamera(-5,5,5,-5,.1,60)
camera.position.z=15;camera.updateMatrixWorld()
const local=new T.Vector3(.12,.3,.16),instanceId=2
function world(){
 const m=new T.Matrix4()
 bolts.getMatrixAt(instanceId,m)
 return local.clone().applyMatrix4(m).applyMatrix4(bolts.matrixWorld)
}
const project=Museum.prototype.projectHit.call({camera},{object:bolts,instanceId,point:world()})
bolts.setMatrixAt(instanceId,new T.Matrix4().makeRotationX(.3).setPosition(-1,2,.9))
root.rotation.y=.74;root.updateMatrixWorld(true)
assert(project().distanceTo(world().project(camera))<1e-6)
console.log(count+' 组部件轮廓与名称间距、实例点选跟随通过')
