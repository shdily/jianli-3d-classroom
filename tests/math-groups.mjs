// node tests/math-groups.mjs
import assert from 'node:assert/strict'
import {catalog,normalize} from '../src/library.js'
import {models} from '../src/models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {lessonSheet} from '../src/lesson-parts.js'

let frames=0,picks=0
const counts={}
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
function checkCircle(k,items,n){
 const wedges=k.root.children.filter(o=>o.name==='rearranged-sector')
 const rays=items('半径分割线'),jade=items('青色扇片的弧'),orange=items('橙色扇片的弧')
 const bodies=[...items('左端扇片'),...items('中间交错扇片'),...items('右端扇片')]
 assert.equal(wedges.length,n);assert.equal(bodies.length,n)
 assert.equal(jade.length,n/2);assert.equal(orange.length,n/2)
 assert.equal(rays.length,n);assert.equal(items('中间交错扇片').length,n-2)
 assert.equal(items('半径标线').length,1);assert.equal(items('半径调节钮').length,2)
 // Compare every copied cut and arc with its actual rendered outline, including
 // the reverse face. The inspection meshes must follow the animated pivots.
 for(const [i,arc] of [...jade,...orange].entries()){
  const pivot=wedges[i],cut=rays[i]
  for(const obj of [cut,arc,bodies[i]])assert(obj.matrix.equals(pivot.matrixWorld))
  const live=pivot.children.find(o=>o.isLineSegments&&o.layers.isEnabled(0))
  const source=live.geometry.attributes.position
  const a=arc.geometry.attributes.position,c=cut.geometry.attributes.position
  assert.equal(c.count,8);assert.equal(a.count+c.count,source.count)
  const r=Math.hypot(a.getX(0),a.getZ(0))
  let ai=0,ci=0
  for(let j=0;j<source.count;j+=2){
   const d=Math.hypot(source.getX(j),source.getZ(j))
   const data=d<1e-6?c:a,start=d<1e-6?ci:ai
   near(d,d<1e-6?0:r)
   near(Math.hypot(source.getX(j+1),source.getZ(j+1)),r)
   for(let q=0;q<6;q++)assert.equal(data.array[3*start+q],source.array[3*j+q])
   if(data===c)ci+=2
   else ai+=2
  }
  assert.equal(ai,a.count);assert.equal(ci,c.count)
 }
}
function checkSolid(id,items,step,h){
 const types=name=>items(name).map(o=>o.geometry.type)
 assert(types('底面半径尺').includes('CylinderGeometry'))
 assert(types('底面半径尺').includes('SphereGeometry'))
 assert.deepEqual(types('半径调节钮'),['SphereGeometry','TorusGeometry'])
 if(id==='cylinder'){
  for(const end of ['上','下'])assert.deepEqual(types('圆柱'+end+'底面'),['CircleGeometry'])
  assert.deepEqual(types('上下底面圆周'),['TorusGeometry','TorusGeometry'])
  for(let i=1;i<=h;i++)assert.equal(types('第'+i+'个圆柱薄层')[0],'CylinderGeometry')
  assert(items('圆柱高度尺').length>=2)
 }else{
  assert.deepEqual(types('圆锥底面'),['CircleGeometry'])
  assert.deepEqual(types('底面圆周'),['TorusGeometry'])
  assert.deepEqual(types('平行截面圆面'),['CircleGeometry'])
  assert.deepEqual(types('平行截面圆周'),['TorusGeometry'])
  if(step){
   assert.deepEqual(types('对照圆柱上底圈'),['TorusGeometry'])
   assert(items('同底等高的圆柱')[0].isLineSegments)
  }
 }
}
for(const id of ['circle','cone','cylinder']){
 const course=catalog.find(c=>c.id===id)
 counts[id]={}
 for(const preset of ['value','min','max']){
  const params=normalize(course,course.params.map(p=>p[preset]))
  counts[id][preset]=[]
  for(let step=0;step<4;step++){
   const k=makeKit(),n=params[1]
   models[id](k,params,step)
   for(const t of [0,.347,.5,.725,.875,1,0]){
    k.ticks.forEach(f=>f(t));k.flush?.();k.root.updateMatrixWorld(true)
    const before=[]
    k.root.traverse(o=>before.push(o.matrixWorld.clone()))
    const sheet=lessonSheet(k,course),all=sheet.list
    const items=name=>all.find(p=>p.name===name).body.children
    assert.equal(all.length,id==='circle'?8:id==='cone'?(step?12:10):n+6)
    if(t===.347)counts[id][preset].push(all.length)
    if(id==='circle')checkCircle(k,items,n)
    else checkSolid(id,items,step,n)
    for(let i=0;i<all.length;i+=4){
     sheet.list=all.slice(i,i+4);sheet.width=0
     sheet.arrange([320,205],...k.pose)
     for(const [j,cell] of sheet.cells.entries()){
      assert.equal(sheet.pick(cell.x/320,cell.y/205),j)
      assert(sheet.list[j].note?.trim()&&sheet.list[j].diameter>0);picks++
     }
    }
    sheet.dispose();k.root.updateMatrixWorld(true)
    let i=0
    k.root.traverse(o=>assert(o.matrixWorld.equals(before[i++])))
    frames++
   }
   dispose(k.root)
  }
 }
}
console.log('lessonSheet',JSON.stringify(counts),{frames,picks})
