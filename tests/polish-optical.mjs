import assert from 'node:assert/strict'
import * as T from 'three'
import {lab as h} from '../src/free/high.js'
import {lab as fringe,trace as diffraction} from '../src/free/fringe.js'
import {lab as polar,trace as polarization} from '../src/free/polar.js'
import {dispose} from '../src/primitives.js'

const near=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' ≠ '+b)
const box=node=>new T.Box3().setFromObject(node,true)
const pos=node=>node.getWorldPosition(new T.Vector3())
let layouts=0,frames=0
function inspect(lab,values,check){
 const {root,update,duration}=lab.create(values)
 const get=name=>root.getObjectByName(name)
 function frame(t){
  update(t);root.updateMatrixWorld(true)
  const state=[]
  root.traverse(o=>state.push(...o.matrixWorld.elements))
  assert(state.every(Number.isFinite))
  check(root,get,duration)
  frames++
  return state
 }
 const zero=frame(0),mid=frame(.387)
 if(duration===0)assert.deepEqual(zero,mid)
 else assert.notDeepEqual(zero,mid)
 frame(8);frame(1e4)
 assert.deepEqual(frame(.387),mid)
 assert.deepEqual(frame(0),zero)
 dispose(root)
 layouts++
}

for(const values of [[1,0,0,4,0,0,6],[2,1,2,5,3,4,6],[2,3,3,0,0,0,6],[0,0,3,0,0,0,6]]){
 inspect(h,values,(root,get)=>{
  for(const [i,item] of values.entries()){
   const station=get('station-'+i),seat=box(station.getObjectByName('导轨滑座'))
   for(const s of [-1,1])near(seat.min.y,box(get('导轨'+s)).max.y)
   if(!item)continue
   const post=box(station.getObjectByName('升降杆'))
   const saddle=box(station.getObjectByName('镜架鞍座'))
   near(post.max.y,saddle.min.y)
   near(saddle.max.y,.48-[0,.335,.59,.715,.715,.715,.933][item])
   if(item>2)continue
   const x=station.position.x
   near(box(station.getObjectByName('发光面')).max.x,x)
   const end=values.findIndex((kind,j)=>j>i&&[1,2,6].includes(kind))
   const stop=end<0?34*.114:values[end]===6?get('station-'+end).position.x:
    box(get('station-'+end).getObjectByName('lamp-housing')).min.x
   for(const dot of get('rays-'+i).children.filter(o=>o.name==='pulse')){
    const r=dot.geometry.parameters.radius
    assert(dot.position.x-r>x+.064&&dot.position.x+r<stop-.024)
   }
  }
 })
}

for(const values of [[0,2,3,2,2,7],[4,0,3,2,0,7],[4,4,0,3,1,23],[2,2,3,2,5,15],[2,2,2,2,2,11]]){
 const state=diffraction(values)
 inspect(fringe,values,(root,get,duration)=>{
  assert.equal(duration,state.lambda?Infinity:0)
  const rails=[-1,1].map(s=>box(get('滑轨'+s)))
  for(const [i,s] of [-1,1].entries()){
   near(box(get('挡块-1／'+s)).max.x,rails[i].min.x)
   near(box(get('挡块1／'+s)).min.x,rails[i].max.x)
  }
  for(const seat of root.getObjectsByProperty('name','滑座')){
   const b=box(seat)
   for(const rail of rails){
    near(b.min.y,rail.max.y)
    assert(b.min.x>rail.min.x&&b.max.x<rail.max.x)
   }
  }
  if(!state.lambda)assert(!get('光路位置')&&!get('相位指针0'))
  if(state.mask){
   const slits=get('缝片').getObjectsByProperty('name','缝位标记')
   assert.equal(slits.length,state.mask===1?2:4)
   for(let i=0;i<slits.length;i+=2){
    near(slits[i].position.y,slits[i+1].position.y)
    near(slits[i].position.z,-slits[i+1].position.z)
   }
  }
  if(!state.L)return
  const probe=get('探针'),cursor=box(probe)
  near(pos(get('背侧游标')).y,pos(probe).y)
  for(const cap of root.getObjectsByProperty('name','限位片')){
   const edge=box(cap)
   assert(edge.min.y>cursor.max.y+.004||edge.max.y<cursor.min.y-.004)
  }
 })
}

for(const values of [...polar.presets.map(o=>o.values),[4,3,15,3,15,3,15],[0,0,0,0,0,0,0]]){
 const path=polarization(values)
 inspect(polar,values,(root,get)=>{
  for(const column of root.getObjectsByProperty('name','仪表支柱'))near(box(column).max.y,box(get('表壳')).min.y)
  for(const s of [-1,1]){
   const base=box(get('轨托'+s)),rod=box(get('轨杆'+s))
   near(base.min.y,box(get('台板')).max.y)
   near(rod.min.y,base.max.y)
   for(const shoe of root.getObjectsByProperty('name','滑座'))near(box(shoe).min.y,rod.max.y)
  }
  for(const name of ['准直筒','探测机壳']){
   const shell=get(name)
   near(box(shell.parent.getObjectByName('固定鞍座')).max.y,box(shell).min.y)
  }
  for(let j=1;j<=3;j++){
   const m=get('镜座'+j),axis=m.getObjectByName('光轴标线')
   assert.equal(!!get('光束'+j),!!path[j].I)
   if(axis){
    const axisTip=axis.localToWorld(new T.Vector3(0,.6165,0)).sub(pos(m))
    near(Math.atan2(axisTip.z,axisTip.y),get('旋钮'+j).children[2].rotation.z)
    near(box(m.getObjectByName('镜杆')).max.y,box(m.getObjectByName('压座')).min.y)
   }
  }
  const meter=get('光强指示')
  if(path[3].I)near(box(meter).getSize(new T.Vector3()).y,.542*path[3].I)
  else assert(!meter)
 })
}
console.log('h fringe polar',layouts,'套装配',frames,'帧，导轨接合、光路端面、探针限位、复位通过')
