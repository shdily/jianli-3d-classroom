import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {catalog} from '../src/library.js'
import {models} from '../src/models.js'
import {lessonSheet} from '../src/lesson-parts.js'
import {makeKit,dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const restore=geometryCanvas(),defaults={salt:[],shells:[]}
let scenes=0,picks=0
const position=o=>new Vector3().setFromMatrixPosition(o.matrix)
function pick(k,target,view,expected){
 const origin=target.getWorldPosition(new Vector3()).addScaledVector(view,6)
 const ray=new Raycaster(origin,view.clone().negate())
 let hit=ray.intersectObjects([...k.controls.keys()],true)[0]?.object
 while(hit&&!k.controls.has(hit))hit=hit.parent
 assert.equal(hit,target)
 assert.deepEqual(k.controls.get(hit),expected)
 picks++
}
function salt(k,parts,[d,type]){
 const ions=[...k.controls.keys()]
 assert.equal(ions.length,1+2*d)
 assert.equal(parts.size,d+4)
 assert.equal(parts.get(type===1?'中心钠离子':'中心氯离子').length,2)
 for(const [j,axis] of ['左右','上下','前后'].slice(0,d).entries()){
  const pair=parts.get(axis+'一对近邻')
  assert.equal(pair.length,2)
  assert(position(pair[0]).add(position(pair[1])).length()<1e-6)
  assert(Math.abs(position(pair[1]).getComponent(j)-1.47)<1e-6)
 }
 const positive=parts.get('钠离子正号'),negative=parts.get('氯离子负号')
 assert.equal(positive.length,type===1?1:2*d)
 assert.equal(negative.length,type===2?1:2*d)
 for(const [i,ion] of ions.entries()){
  const marks=(i===0)===(type===1)?positive:negative
  assert(marks.some(o=>position(o).equals(ion.position)&&o.geometry===ion.children[0].geometry))
  pick(k,ion,new Vector3(1,1,1).normalize(),{index:1,value:3-type})
 }
 assert.equal(parts.get('近邻等距虚线')[0].count,22*d)
}
function shells(k,parts,[z]){
 assert.equal(parts.size,z>2?8:7)
 assert.equal(parts.get('第一电子层').length,1+Math.min(z,2))
 assert.equal(parts.get('第二电子层')?.length??0,z>2?z-1:0)
 assert.equal(parts.get('电子负号').length,z)
 assert.equal(parts.get('选键底座').length,4)
 const keys=[...k.controls.keys()],rows=parts.get('原子序数点列')
 assert.equal(keys.length,10)
 for(const [i,key] of keys.entries()){
  const period=parts.get(i<2?'第一周期键':'第二周期键')
  assert.equal(period.length,i<2?2:8)
  assert(position(period[i<2?i:i-2]).equals(key.getWorldPosition(new Vector3())))
  assert.equal(rows[i].count,2*(i+1))
  pick(k,key,new Vector3(0,0,1),{index:0,value:i+1})
 }
}
function check(id,args,step,inspect){
 const k=makeKit(),course=catalog.find(c=>c.id===id)
 try{
  models[id](k,args,step)
  k.ticks.forEach(fn=>fn(.347))
  k.flush?.()
  const sheet=lessonSheet(k,course)
  try{
   if(course.params.every((p,i)=>args[i]===p.value))defaults[id].push(sheet.list.length)
   for(const item of sheet.list)assert(item.note?.trim()&&item.body.children.length&&item.diameter>0)
   inspect(k,new Map(sheet.list.map(item=>[item.name,item.body.children])),args)
  }finally{sheet.dispose()}
  scenes++
 }finally{dispose(k.root)}
}
try{
 for(let step=0;step<4;step++){
  for(let d=1;d<=3;d++)for(const type of [1,2])check('salt',[d,type],step,salt)
  for(let z=1;z<=10;z++)check('shells',[z],step,shells)
 }
 console.log({defaults,scenes,picks})
}finally{restore()}
