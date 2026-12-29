// Three updates world matrices even on invisible branches. Switching pages
// should prune them, but the snapshot must still own every instance buffer.
import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {models} from '../src/models.js'
import {catalog} from '../src/library.js'
import {makeKit,dispose} from '../src/primitives.js'
import {lessonSheet,LessonInspection} from '../src/lesson-parts.js'
import {assemblyNotes} from '../src/lazy-models.js'

const restore=geometryCanvas()
const canvas=document.createElement
document.createElement=t=>t==='button'?{dataset:{}}:canvas(t)
const area={replaceChildren(){},append(){}}
const stage={scene:new T.Scene(),pose:[0,0,1],pan:[0,0],change(){},ask(){}}
let frames=0,all=0,active=0,instances=0
try{
 for(const id of ['watch','station','guitar','turbofan']){
  const k=makeKit(),course=catalog.find(c=>c.id===id)
  models[id](k,course.params.map(p=>p.value),0)
  k.ticks.forEach(f=>f(.347));k.flush?.()
  const sheet=lessonSheet(k,course,assemblyNotes[id])
  const parts=sheet.list
  const released=new Map()
  let visits=0,size=0
  sheet.layer.traverse(node=>{
   if(node===sheet.layer)return
   size++
   const update=node.updateMatrixWorld
   node.updateMatrixWorld=function(force){visits++;return update.call(this,force)}
   if(node.isInstancedMesh){
    released.set(node,0)
    node.addEventListener('dispose',()=>released.set(node,released.get(node)+1))
   }
  })
  stage.w=390
  const view=new LessonInspection(stage,sheet,area,()=>{})
  function check(expected){
   visits=0
   sheet.arrange([stage.w,420],.72,.3,1)
   view.scene.updateMatrixWorld(true)
   let n=0
   for(const item of expected){
    assert.equal(item.pivot.parent,sheet.layer)
    assert(item.pivot.visible)
    item.pivot.traverse(()=>n++)
   }
   assert.equal(visits,n,id+' 更新了当前视图外的零件')
   frames++;active+=visits;all+=size
  }
  for(const width of [390,1310]){
   stage.w=width;view.perPage=view.pageSize
   for(let i=0;i<parts.length;i+=view.perPage){
    view.show(-1,i/view.perPage)
    check(parts.slice(i,i+view.perPage))
    view.show(i)
    check([parts[i]])
   }
  }
  assert([...released.values()].every(n=>n===0))
  view.dispose()
  assert([...released.values()].every(n=>n===1),id+' 实例缓冲未正确释放')
  instances+=released.size
  dispose(k.root)
 }
 assert(instances>0)
 console.log({frames,all,active,instances})
}finally{restore()}
