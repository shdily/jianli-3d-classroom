// The blue selection must move with each descendant, including shafts inside
// a fixed housing. A correct top-level matrix alone does not guarantee that.
import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas,inspectScene} from '../scripts/parts.mjs'
import {exhibits} from '../src/showcase.js'
import {Workbench} from '../src/parts.js'
import {dispose} from '../src/primitives.js'

const examples={
 piston:['气缸盖','正时传动支承','发电机总成'],
 edrive:['支承轴承','驱动半轴'],
 turbofan:['风扇','轴流压气机','双转子涡轮']
}
const restore=geometryCanvas()
let frames=0,compared=0
try{
 for(const [id,names] of Object.entries(examples)){
  const view=await inspectScene(exhibits.find(e=>e.id===id),'cut')
  const bench=new Workbench(view)
  try{
   for(const name of names){
    const part=bench.list.find(p=>p.name===name&&p.index===-1)
    assert(part,id+' · '+name)
    const original=[],highlight=[]
    bench.choose(part)
    part.node.traverse(n=>original.push(n))
    bench.overlay.copy.traverse(n=>highlight.push(n))
    assert.equal(original.length,highlight.length)
    const initial=original.map(n=>n.matrix.clone())
    let moved=false
    for(const [time,spread] of [[.21,0],[.69,.28],[1.36,.81],[2.41,1],[.21,0]]){
     bench.restore()
     view.engine.split(spread)
     view.engine.advanceAt(time)
     bench.apply()
     view.k.flush?.()
     view.scene.updateMatrixWorld(true)
     view.k.root.updateMatrixWorld(true)
     for(const [i,o] of original.entries()){
      const h=highlight[i]
      if(o.userData.helper||o.isSprite){assert(!h.visible);continue}
      const where=[id,name,i,time,spread].join(' / ')
      if(i){
       if(!o.matrix.equals(initial[i]))moved=true
       assert.equal(h.visible,o.visible,where)
      }
      assert(h.matrixWorld.elements.every((x,j)=>Math.abs(x-o.matrixWorld.elements[j])<1e-7),where+' 高亮与实物错位')
      if(o.isInstancedMesh){
       assert.equal(h.count,o.count,where)
       assert.deepEqual(h.instanceMatrix.array.slice(0,h.count*16),o.instanceMatrix.array.slice(0,o.count*16),where)
      }
      compared++
     }
     frames++
    }
    assert(moved,id+' · '+name+' 未覆盖内部运动')
   }
  }finally{bench.clear();dispose(view.k.root)}
 }
}finally{restore()}
// A moving array inside an assembly has one transform per instance.
// Its active count can also change without a new matrix buffer.
const root=new T.Group(),group=new T.Group()
root.add(group)
group.userData.part='轮架'
const wheels=new T.InstancedMesh(new T.CylinderGeometry(),new T.MeshBasicMaterial(),2)
group.add(wheels)
const bench=new Workbench({k:{root},config:{width:3,height:3},scene:new T.Scene()})
try{
 bench.choose(bench.list[0])
 const copy=bench.overlay.copy.children[0]
 assert.notEqual(copy.instanceMatrix,wheels.instanceMatrix)
 const offset=new T.Matrix4().makeTranslation(2,1,0)
 wheels.setMatrixAt(1,offset);wheels.instanceMatrix.needsUpdate=true
 bench.refresh()
 assert.deepEqual(copy.instanceMatrix.array,wheels.instanceMatrix.array)
 wheels.count=1;wheels.visible=false
 bench.refresh()
 assert.equal(copy.count,1)
 assert(!copy.visible)
 wheels.count=2;wheels.visible=true
 bench.refresh()
 assert.equal(copy.count,2)
 assert(copy.visible)
}finally{bench.clear();dispose(root)}
console.log('工程总成高亮与内部运动对齐',frames,'帧',compared,'次节点比对')
