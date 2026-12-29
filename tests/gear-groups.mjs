import assert from 'node:assert/strict'
import {buildWatch,parts,watchDrive} from '../src/horology-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {lessonSheet} from '../src/lesson-parts.js'

const first=['分轮','分轮管轴','分轮托肩','分针承座','跨轮','复合轮轴','复合轮隔套']
const second=['跨轮齿轴','齿轴挡圈','复合轮轴帽','时轮','时轮套管','时轮管肩']
const sweep=['秒针','秒针轴','秒针轴帽']
const full=[...first,...second,'分针','分针座圈','时针','时针座圈','擒纵轮','擒纵叉',
 '条盒夹板','走时轮夹板','传动轮夹板','摆夹板','擒纵轮夹板','轴承座圈','宝石轴承','轴颈',
 '夹板定位销','夹板螺钉','走时传动轮','走时从动轮','主夹板','摆轮','摆轴','游丝','游丝外桩']
const counts=[],phases=[0,.347,1]
const near=(x,y)=>assert(Math.abs(x-y)<1e-8,`${x} ≠ ${y}`)
for(const [a,b] of [[12,48],[10,60],[16,36]])for(let step=0;step<4;step++){
 const k=makeKit(),record=new Map()
 buildWatch(k,[a,b],step)
 k.root.traverse(o=>{if(o.userData.part)record.set(o.userData.part,o)})
 const wheels=['分轮与管轴','跨轮','跨轮齿轴','时轮与套管'].map(name=>record.get(name))
 assert.equal(k.controls.get(wheels[0]).index,0)
 assert.equal(k.controls.get(wheels[1]).index,1)
 assert.equal(k.controls.get(record.get('分针')).index,0)
 for(const t of phases){
  k.ticks.forEach(fn=>fn(t))
  k.flush?.()
  k.root.updateMatrixWorld(true)
  // All visible logical meshes (including layer 1 batch sources) must
  // appear once with the original pose. Exclude the renderer's batches.
  const sources=[]
  k.root.traverseVisible(o=>{
   if(o.isMesh&&!o.userData.helper)sources.push([o,o.matrixWorld.clone(),o.parent])
  })
  const sheet=lessonSheet(k,{id:'watch'},parts)
  const groups=new Map(sheet.list.map(p=>[p.name,p]))
  counts[step]??=groups.size
  assert.equal(groups.size,counts[step])
  const expected=step===1?first:step===2?second:full
  for(const name of expected)assert(groups.has(name),step+' 缺少 '+name)
  if(step===1||step===2)assert.equal(groups.size,expected.length)
  for(const name of sweep)assert.equal(groups.has(name),step===0)
  const remaining=new Map(sources.map(([o,m])=>[o.geometry.uuid+' '+m.elements.join(),o]))
  assert.equal(remaining.size,sources.length)
  for(const {name,note,diameter,body} of sheet.list){
   assert(diameter>0&&body.children.length>0&&note.length>15,name)
   for(const o of body.children){
    const key=o.geometry.uuid+' '+o.matrix.elements.join()
    assert(remaining.delete(key),name+' 网格重复或偏移')
   }
  }
  assert.equal(remaining.size,0)
  for(const [name,n] of [['分轮',a],['跨轮',b],['跨轮齿轴',12],['时轮',36],['走时传动轮',40],['走时从动轮',30]]){
   if(groups.has(name))assert.deepEqual(groups.get(name).body.children.filter(o=>o.userData.teeth).map(o=>o.userData.teeth),[n])
  }
  sheet.dispose()
  k.root.updateMatrixWorld(true)
  for(const [o,m,parent] of sources){
   assert(o.parent===parent&&m.equals(o.matrixWorld),'拆装改变了原件位置')
  }
  const {angles,secondAngle}=watchDrive(a,b,step===0?(t-1)*60:t*3600)
  wheels.forEach((o,i)=>near(o.rotation.z,angles[i]))
  near(record.get('分针').rotation.z,angles[0])
  near(record.get('时针').rotation.z,angles[3])
  near(record.get('秒针').rotation.z,secondAngle)
 }
 dispose(k.root)
}
const preview=makeKit()
buildWatch(preview,[12,48],0,true)
preview.root.traverse(o=>assert.equal(o.userData.assembly,undefined))
assert.equal(preview.controls.size,0)
assert.equal(preview.labels.length,0)
dispose(preview.root)
console.log('腕表四步可选组数',counts)
