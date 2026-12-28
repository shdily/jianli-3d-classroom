import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {changesModels} from '../src/changes-models.js'

const box=o=>new T.Box3().setFromObject(o,true)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
let frames=0
function run(id,v,test){
 for(let step=0;step<4;step++){
  const k=makeKit()
  changesModels[id](k,v,step)
  const one=n=>k.root.getObjectByName(n),all=n=>k.root.getObjectsByProperty('name',n)
  const frame=t=>{
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   frames++
  }
  frame(0)
  const check=test({one,all,k})
  for(let i=0;i<=32;i++){
   frame(i/32)
   check(i/32)
  }
  dispose(k.root)
 }
}

for(const [a,b] of [[3,11],[11,3],[7,7],[4,6],[5,8],[9,10]])run('phscale',[a,b],({one,k})=>{
 for(const [i,n] of [a,b].entries()){
  const lane=one(i?'乙标尺':'甲标尺'),frame=lane.getObjectByName('读数标记')
  const finger=frame.getObjectByName('刻度指针')
  near(box(frame.children[0]).min.z,box(lane.children[1]).max.z)
  near(box(finger).min.z,box(frame.children[0]).max.z)
  for(let j=3;j<=11;j++){
   const key=lane.getObjectByName('pH '+j)
   assert.equal(key.children.filter(o=>o.geometry.type==='SphereGeometry').length,j)
   assert.equal(k.controls.get(finger).project(key.position.x)[i],j)
   near(box(key).min.z,box(lane.children[1]).max.z)
   if(n!==j)assert.ok(!box(frame).intersectsBox(box(key)))
   else{
    const ray=new T.Raycaster(new T.Vector3(key.position.x,lane.position.y,2),new T.Vector3(0,0,-1))
    assert.equal(ray.intersectObject(frame).length,0)
   }
  }
 }
 const track=one('指数间隔'),marker=track.children.at(-1)
 const z=Math.max(...track.children.slice(0,-1).map(o=>box(o).max.z))
 return t=>{
  near(marker.position.x,(a-7+(b-a)*(.5-.5*Math.cos(2*Math.PI*t)))*.64)
  assert.ok(box(marker).min.z>z)
 }
})

for(const [a,b] of [[10,10],[90,90],[60,30]])run('canopy',[a,b],({one,all})=>{
 const ground=box(one('垂直分层林地').children[1]).max.y
 assert.equal(all('树木').length,9)
 for(const tree of all('树木'))near(box(tree.children[0]).min.y,ground)
 for(const [i,name] of ['上方','层间','林下'].entries()){
  const tile=one(name),lit=one('光量 '+name),dim=one('暗格 '+name)
  assert.equal(lit.count,[100,a,a*b/100][i])
  assert.equal(lit.count+(dim?.count||0),100)
  if(i===2){
   const cuts=tile.children.find(o=>o.userData.assembly?.name==='灌木截光标记')
   near(box(cuts).min.z,box(tile.children[0]).max.z)
   assert.equal(cuts.count+lit.count,a)
  }
 }
 return t=>['上方','层间','林下'].forEach((n,i)=>near(one('光线 '+n).children[1].position.y,.321-.677*((2*t+i/3)%1)))
})

for(const [g,p] of [[40,10],[160,40],[240,80]])run('productivity',[g,p],({one,all,k})=>{
 const table=one('初级生产力收支'),base=box(table.children[1]).max.y
 const plant=one('植物'),tokens=[...all('呼吸份额'),...all('净生产份额')]
 assert.equal(tokens.length,10)
 assert.equal(all('呼吸份额').length,p/10)
 near(all('净生产份额').reduce((s,o)=>s+o.userData.energy,0),g*(1-p/100))
 for(const o of [...tokens,one('收支分界')]){
  near(box(o.children[0]).min.y,base)
  near(box(o.children[0]).max.y,box(o.children[1]).min.y)
 }
 assert.ok(box(table).max.y<box(plant).min.y)
 const blades=plant.children.filter(o=>o.userData.assembly?.name==='受光叶片')
 const rays=k.root.children.filter(o=>o.geometry?.type==='TubeGeometry'&&o.userData.assembly?.name==='入射光路')
 assert.equal(blades.length,6)
 assert.equal(rays.length,3)
 for(const [i,ray] of rays.entries()){
  const {path}=ray.geometry.parameters,leaf=blades[i]
  const hit=leaf.localToWorld(new T.Vector3().fromBufferAttribute(leaf.geometry.attributes.position,(11-i*2)*9+3))
  near(hit.distanceTo(path.getPoint(1)),0)
 }
 return t=>near(one('花盘').rotation.z,.09*Math.sin(2*Math.PI*t))
})
console.log('phscale / canopy / productivity',frames,'frames')
