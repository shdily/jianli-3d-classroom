// node tests/detail26-atlas.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {atlas,keyLocation,highlighted} from '../src/element-atlas.js'
import {elements} from '../src/element-data.js'
import {makeKit,dispose} from '../src/primitives.js'
import {AssemblySheet} from '../src/bench-assembly.js'

const drawn=[]
const ctx=new Proxy({fillText:t=>drawn.push(String(t))},{get:(o,k)=>o[k]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const near=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' ≠ '+b)
const centre=o=>new T.Vector3().setFromMatrixPosition(o.matrixWorld)
function bounds(o,i){
 const m=new T.Matrix4()
 if(o.isInstancedMesh)o.getMatrixAt(i??0,m)
 return new T.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(m.premultiply(o.matrixWorld))
}
function costs(root){
 let draws=0,triangles=0
 root.traverseVisible(o=>{
  if(!o.isMesh||!o.material.visible)return
  draws++
  triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count??1)/3
 })
 return {draws,triangles}
}
function plane(o,index){
 const p=o.geometry.attributes.position,b=new T.Box3()
 for(let j=0;j<4;j++)b.expandByPoint(new T.Vector3().fromBufferAttribute(p,4*index+j).applyMatrix4(o.matrixWorld))
 return b
}
const names=['周期与族刻度板','背面周期对照图','镧系与锕系入口','原子序数直尺','高亮方式选择器',
 '元素键座','分组升降柱','元素键与符号','当前元素金框','元素读数窗','元素符号盘','相邻序号键']
let builds=0,frames=0,keys=0,picks=0
for(const z of [1,2,17,18,19,29,56,57,71,72,89,103,104,118])for(const mode of [0,1,2]){
 drawn.length=0
 const k=makeKit(),model=atlas.build(k,[z,mode]),root=k.root
 const get=name=>root.getObjectByName(name)
 model.update(0);root.updateMatrixWorld(true)
 const chosen=elements[z-1],groups=new Set()
 const inspect=()=>{
  const sheet=new AssemblySheet(root)
  try{
   assert.deepEqual(new Set(sheet.list.map(p=>p.name)),new Set(names))
   sheet.arrange([520,336],.27,.19,1)
   for(const [i,item] of sheet.list.entries()){
    assert(item.note?.length>12&&item.diameter>0&&item.body.children.length)
    groups.add(item.name)
    const cell=sheet.cells[i]
    assert.equal(sheet.pick(cell.x/520,cell.y/336),i);picks++
   }
  }finally{sheet.dispose()}
 }
 inspect()
 const rim=get('rotor rim'),bed=bounds(rim,1)
 if(!builds)console.log({groups,...costs(root),rotorGap:bounds(get('graduation carrier')).min.z-bed.max.z,
  lightGap:bounds(get('light carrier')).min.z-bed.max.z})
 const {draws,triangles}=costs(root)
 assert(draws<=43&&triangles<=32200)
 assert(drawn.includes('质子 '+z+' 个'))
 assert(drawn.some(text=>text.includes(chosen.symbol+'　原子序数 '+z)&&text.includes('第 '+chosen.inPeriod+' 个元素')))
 for(const n of [2,8,8,18,18,32,32])assert(drawn.includes(n+' 个'))
 const rear=get('rear access cover and rails'),print=get('period guide print')
 assert.equal(print.parent,rear.parent)
 for(let i=0;i<2;i++){
  const card=plane(print,i),seat=bounds(rear,rear.count-2+i)
  near(card.max.z,seat.min.z)
  assert(card.min.x>seat.min.x&&card.max.x<seat.max.x&&card.min.y>seat.min.y&&card.max.y<seat.max.y)
 }
 for(const parent of [root,rear.parent]){
  const hw=['bolt wells','hex bolts','screw slots'].map(name=>parent.children.find(o=>o.name===name))
  for(let i=0;i<hw[0].count;i++){
   const [a,b,c]=hw.map(o=>bounds(o,i))
   if(parent===root){near(a.max.z,b.min.z);near(b.max.z,c.min.z)}
   else{near(a.min.z,b.max.z);near(b.min.z,c.max.z)}
  }
 }
 near(bounds(get('readout plate')).max.z,bounds(get('element readout')).min.z)
 near(bounds(rim,2).max.z,bounds(get('selected symbol')).min.z)
 for(const [labels,bodies,n] of [['series ranges','series bays',4],['adjacent labels','adjacent selectors',2],['grouping captions','grouping keys',3]]){
  for(let i=0;i<n;i++){
   const face=plane(get(labels),i),body=bounds(get(bodies),i)
   near(face.min.z,body.max.z)
   assert(face.min.x>=body.min.x&&face.max.x<=body.max.x&&face.min.y>=body.min.y&&face.max.y<=body.max.y)
  }
 }
 const neighbors=[...k.controls].filter(([o])=>o.name==='neighbor').map(([,c])=>c.value)
 assert.deepEqual(neighbors,[z-1,z+1].filter(n=>n>=1&&n<=118))
 for(const [i,a] of elements.entries()){
  const [x,y]=keyLocation(a)
  const foot=bounds(get('element sockets'),i),lift=bounds(get('element risers'),i)
  const head=bounds(get('element caps'),i),top=i+1===z?bounds(get('element gilding')):head
  const p=lift.getCenter(new T.Vector3())
  near(p.x,x);near(p.y,y);near(foot.max.z,lift.min.z);near(lift.max.z,top.min.z)
  assert(lift.min.x>foot.min.x&&lift.max.x<foot.max.x&&lift.min.y>foot.min.y&&lift.max.y<foot.max.y)
  near(head.max.z,a===chosen?.494:highlighted(a,chosen,mode)?.356:.266)
  keys++
 }
 const readout=get('element readout'),carrier=get('graduation carrier'),light=get('light carrier')
 const track=get('light track'),lamps=get('dial lights'),ticks=get('dial gradations')
 for(const t of [0,.19,.5,2.18,18,32,.19,0]){
  model.update(t);root.updateMatrixWorld(true)
  near(bounds(carrier).min.z,bed.max.z);near(bounds(light).min.z,bed.max.z)
  near(bounds(track).min.z,bounds(light).max.z)
  for(let i=0;i<2;i++){
   const bulb=bounds(lamps,i)
   near(bulb.min.z,bounds(track).max.z)
   assert(bulb.min.z>bounds(ticks).max.z+.007)
  }
  if(t===2.18)inspect()
  frames++
 }
 // Independent motion of the holders must carry their diagrams with them.
 for(const item of [readout,print,get('series ranges'),get('adjacent labels')]){
  const p=centre(item),g=item.parent
  g.position.x+=.37;root.updateMatrixWorld(true)
  near(centre(item).x-p.x,.37)
  g.position.x-=.37;root.updateMatrixWorld(true)
 }
 builds++
 dispose(root)
}
delete globalThis.document
console.log({builds,frames,keys,picks})
