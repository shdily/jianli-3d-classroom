// node tests/life-groups.mjs
import assert from 'node:assert/strict'
import {catalog} from '../src/library.js'
import {lifeModels} from '../src/life-models.js'
import {lessonSheet,studyParts} from '../src/lesson-parts.js'
import {makeKit,dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const restore=geometryCanvas()
const values={ear:[1,3,5],elbow:[45,0,120],isotopes:[8,9,10],ions:[11,8,9,10,12],carbon:[1,2]}
function verify(id,value,step,parts){
 const nodes=name=>{
  const item=parts.find(p=>p.name===name)
  assert(item?.nodes.length,name)
  return item.nodes
 }
 if(id==='ear'){
  assert.equal(parts.length,9)
  const chain=['锤骨','砧骨','镫骨'].map(nodes)
  assert.deepEqual(chain.map(group=>group.length),[4,3,4])
  assert.equal(new Set(chain.flat().map(node=>node.parent)).size,1)
  assert.equal(nodes('镫骨').at(-1).geometry.type,'CylinderGeometry')
  assert.equal(nodes('卵圆窗').length,2)
  assert.equal(nodes('鼓膜边缘')[0].geometry.type,'TorusGeometry')
 }else if(id==='elbow'){
  assert.equal(parts.length,value||step===3?10:9)
  assert.equal(nodes('腕部标记')[0].name,'wrist')
  assert.equal(nodes('前臂骨').length,4)
  assert.equal(nodes('肘关节面').length,2)
  assert.equal(nodes('肘关节转轴').length,1)
  for(const muscle of ['肱二头肌','肱三头肌']){
   const tendon=nodes(muscle+'腱')
   assert.equal(tendon.length,3)
   assert(tendon.every(o=>o.material===tendon[0].material))
   assert(nodes(muscle).some(o=>o.material!==tendon[0].material))
  }
 }else if(id==='isotopes'){
  assert.equal(parts.length,6)
  assert.equal(nodes('质子计数珠').length,8)
  assert.equal(nodes('中子计数珠').filter(o=>!o.material.transparent).length,value)
 }else if(id==='ions'){
  const excess=Math.abs(value-10)
  assert.equal(parts.length,excess?5:4)
  for(const name of ['质子','电子'])assert.equal(nodes(name).length,2*Math.min(10,value))
  if(excess){
   const group=nodes(value>10?'多出的正电荷':'多出的负电荷')
   assert.equal(group.filter(o=>o.geometry.type==='TorusGeometry').length,excess)
  }
 }else{
  assert.equal(parts.length,value===1?5:6)
  if(value===2){
   const adjacent=nodes('相邻碳层')
   assert(adjacent.some(o=>o.name==='bond'))
   assert(adjacent.some(o=>o.userData.layer===1))
   assert(adjacent.every(o=>o.position.y<0))
   assert(nodes('其余碳原子').every(o=>o.position.y>0))
  }
 }
}
for(const [id,cases] of Object.entries(values))for(const value of cases){
 const course=catalog.find(c=>c.id===id),counts=[]
 for(let step=0;step<4;step++){
  const k=makeKit()
  lifeModels[id](k,[value],step)
  k.ticks.forEach(fn=>fn(.347));k.flush?.()
  const parts=studyParts(k,course),sheet=lessonSheet(k,course),all=sheet.list
  verify(id,value,step,parts)
  assert.deepEqual(all.map(p=>p.name),parts.map(p=>p.name))
  counts.push(all.length)
  for(let offset=0;offset<all.length;offset+=4){
   sheet.list=all.slice(offset,offset+4)
   sheet.index=-1;sheet.width=0
   sheet.arrange([320,250],.2,.3,1)
   for(const [i,part] of sheet.list.entries()){
    const {x,y}=sheet.cells[i]
    assert.equal(sheet.pick(x/320,y/250),i)
    sheet.index=i
    sheet.arrange([320,250],.2,.3,1)
    assert.equal(sheet.selected,part)
    assert.equal(sheet.list.filter(p=>p.pivot.visible).length,1)
    assert(part.pivot.visible&&part.note?.trim())
    sheet.index=-1
   }
  }
  sheet.dispose()
  k.root.updateMatrixWorld(true)
  for(const [i,part] of parts.entries())for(const [j,node] of part.nodes.entries()){
   const copy=all[i].body.children[j]
   assert.equal(copy.geometry,node.geometry)
   assert(copy.matrix.equals(node.matrixWorld))
  }
  dispose(k.root)
 }
 console.log(id,value,counts)
}
restore()
