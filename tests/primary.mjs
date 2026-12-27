import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,normalize} from '../src/courses.js'
import {primaryModels} from '../src/foundations-primary.js'
import {foundationsMissions} from '../src/foundations-missions.js'
import {guides} from '../src/guides/primary.js'
import {makeKit,dispose} from '../src/primitives.js'

const answers={regroup:[7,8],share:[22,5],fence:[7,3],decimal:[5,2],area:[7,4,3],ratio:[48,3]}
const close=(x,y,eps=1e-7)=>assert.ok(Math.abs(x-y)<eps,x+' ≠ '+y)
const allInputs=params=>params.reduce((v,p)=>v.flatMap(a=>Array.from({length:(p.max-p.min)/p.step+1},(_,i)=>[...a,p.min+p.step*i])),[[]])
const polygonArea=vertices=>Math.abs(vertices.reduce((s,[x,y],i)=>{
 const [x1,y1]=vertices[(i+1)%vertices.length]
 return s+x*y1-y*x1
},0))/2
const xyz=o=>o.position.toArray()
const ids=Object.keys(answers)
assert.deepEqual(Object.keys(primaryModels),ids)
assert.deepEqual(Object.keys(guides),ids)
let inputs=0,scenes=0
for(const id of ids){
 const lesson=catalog.find(c=>c.id===id),mission=foundationsMissions[id],all=allInputs(lesson.params)
 assert.equal(mission.test(lesson.params.map(p=>p.value)),false)
 assert.deepEqual(all.filter(mission.test),[answers[id]])
 const {terms,why,compare:[from,to,idea],check,apply}=guides[id]
 assert.deepEqual(terms.map(t=>t[2]),[0,1,2,3])
 assert.ok(why.length>=60&&why.length<=140,id+' '+why.length)
 assert.ok(idea.length>20&&apply[0]&&apply[1].length>20&&check[0]&&typeof check[1]==='boolean'&&check[2])
 assert.deepEqual(normalize(lesson,from),from)
 assert.deepEqual(normalize(lesson,to),to)
 assert.equal(from.filter((v,j)=>v!==to[j]).length,1)
 for(const v of all){
  const [a,b,d]=v,content=lesson.build(v)
  inputs++
  assert.equal(content.steps.length,4)
  assert.ok(!/NaN|Infinity|undefined/.test(JSON.stringify(content)))
  for(const step of [0,1,2,3]){
   const k=makeKit()
   primaryModels[id](k,v,step)
   scenes++
   assert.ok(k.pose.every(Number.isFinite))
   assert.ok(k.labels.length>=2&&k.labels.length<=4)
   assert.ok(k.controls.size&&k.ticks.length)
   const obj=name=>k.root.getObjectByName(name)
   const tick=t=>{for(const fn of k.ticks)fn(t)}
   const array=prefix=>{const out=[];k.root.traverse(o=>{if(o.name.startsWith(prefix))out.push(o)});return out}
   for(const control of k.controls.values())if(!control.project){
    const next=v.slice();next[control.index]=control.value
    assert.deepEqual(normalize(lesson,next),next)
   }
   tick(.318);tick(1)
   k.root.updateMatrixWorld(true)
   const scanned=new Set(),placements=[]
   k.root.traverse(o=>{
    if(!o.matrixWorld.elements.every(Number.isFinite))assert.fail('nonfinite '+[id,v,o.name])
    if(o.name)placements.push([o,...xyz(o)])
    if(o.geometry&&!scanned.has(o.geometry)){
     scanned.add(o.geometry)
     o.geometry.computeBoundingBox()
     for(const p of [o.geometry.boundingBox.min,o.geometry.boundingBox.max])assert.ok(p.toArray().every(Number.isFinite))
    }
   })
   if(id==='regroup'){
    const lamps=array('lamp-'),upper=lamps.filter(o=>o.position.y>0),lower=lamps.filter(o=>o.position.y<0)
    assert.equal(array('port-').length,20)
    assert.equal(lamps.length,a+b)
    assert.equal(upper.length,step<2?a:10)
    assert.equal(lower.length,step<2?b:a+b-10)
    assert.equal(upper.filter(o=>o.userData.row===1).length,step<2?0:10-a)
    if(step!==1)for(const [row,arr] of [upper,lower].entries()){
     for(const [i,lamp] of arr.entries()){
      const port=obj('port-'+row+'-'+i)
      close(lamp.position.x,port.position.x);close(lamp.position.y,port.position.y)
     }
    }
   }else if(id==='share'){
    const trucks=array('rover-'),cargo=array('cargo-')
    assert.equal(cargo.length,a);assert.equal(trucks.length,Math.floor(a/b))
    for(const truck of trucks)assert.equal(cargo.filter(o=>o.parent===truck).length,b)
    assert.equal(cargo.filter(o=>o.parent===obj('remaining')).length,a%b)
    close(new Set(cargo.map(o=>o.getWorldPosition(new T.Vector3()).toArray().join(','))).size,a)
   }else if(id==='fence'){
    const tiles=array('lawn-'),posts=array('post-'),rails=array('rail-')
    assert.equal(tiles.length,a*b);assert.equal(posts.length,2*(a+b));assert.equal(rails.length,posts.length)
    assert.equal(new Set(tiles.map(o=>[o.position.x,o.position.z].join(','))).size,a*b)
    for(let j=0;j<posts.length;j++){
     const start=obj('post-'+j).position,end=obj('post-'+((j+1)%posts.length)).position,mid=obj('rail-'+j).position
     close(start.distanceTo(end),1)
     close(mid.x,(start.x+end.x)/2);close(mid.z,(start.z+end.z)/2)
     assert.ok(Math.abs(mid.x)===a/2||Math.abs(mid.z)===b/2)
     if(step===0){
      tick(j/posts.length)
      close(obj('walker').position.x,start.x);close(obj('walker').position.z,start.z)
     }
    }
   }else if(id==='decimal'){
    const cells=array('cell-')
    assert.equal(cells.length,100)
    assert.equal(cells.filter(o=>o.userData.state==='row').length,a*10)
    assert.equal(cells.filter(o=>o.userData.state==='unit').length,b)
    assert.equal(cells.filter(o=>o.userData.state==='blank').length,100-10*a-b)
    assert.equal(obj('decimal-value').userData.value,'0.'+a+b)
   }else if(id==='area'){
    const triangle=obj('triangle'),rest=obj('trapezoid'),V=triangle.userData.vertices,W=rest.userData.vertices
    const u=(V[1][0]-V[0][0])/d
    close((V[2][1]-V[1][1])/b,u)
    close(polygonArea(V),d*b*u*u/2)
    close(polygonArea(V)+polygonArea(W),a*b*u*u)
    close(triangle.position.x,step<2?0:a*u)
    if(step>=2){
     for(const [i,j] of [[0,1],[2,2]]){
      close(V[i][0]+triangle.position.x,W[j][0]);close(V[i][1],W[j][1])
     }
    }
    const drag=k.controls.get(obj('offset-handle')).project
    for(const t of [1,2,3])assert.deepEqual(drag(V[0][0]+u*t,0),{2:t})
    assert.deepEqual(drag(-200,0),{2:1});assert.deepEqual(drag(200,0),{2:3})
   }else if(id==='ratio'){
    const packs=array('pack-'),cells=array('batteries-')
    assert.equal(packs.length,1+b)
    assert.equal(cells.length,1+b)
    assert.equal(packs.filter(o=>o.userData.team==='甲').length,1)
    assert.equal(packs.filter(o=>o.userData.team==='乙').length,b)
    for(const group of cells)assert.equal(group.count,a/(1+b))
    assert.equal(cells.reduce((s,g)=>s+g.count,0),a)
   }
   tick(0);tick(1)
   for(const [o,x,y,z] of placements){
    close(o.position.x,x);close(o.position.y,y);close(o.position.z,z)
   }
   dispose(k.root)
  }
 }
}
assert.equal(inputs,291)
assert.equal(scenes,1164)
console.log('小学数学六课通过 '+inputs+' 组参数、'+scenes+' 个场景，逐件核对数量、边界、拼合与交互。')

