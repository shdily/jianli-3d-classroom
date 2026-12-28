import assert from 'node:assert/strict'
import * as T from 'three'
import {Museum} from '../src/museum.js'
import {dispose} from '../src/primitives.js'
import {lab as pipes} from '../src/free/pipes.js'
import {lab as echo} from '../src/free/echolab.js'
import {lab as string} from '../src/free/string.js'
import {lab as beats} from '../src/free/beatsbench.js'
import {benches} from '../src/free-catalog.js'

const near=(x,y,e=2e-6)=>assert(Math.abs(x-y)<e,x+' ≠ '+y)
const bounds=o=>new T.Box3().setFromObject(o,true)
const position=o=>o.getWorldPosition(new T.Vector3())
const ray=new T.Raycaster()
ray.layers.enable(1)
function camera(yaw,pitch){
 const camera=new T.PerspectiveCamera(30,930/570,.04,98)
 Museum.prototype.aim.call({camera,yaw,pitch,dimensions:[930,570],lab:true,scale:1,distance:16,
  focus:new T.Vector3(),config:{width:9.3,height:5.7}})
 return camera
}
const pipeView=camera(...benches.pipes.pose),top=camera(0,1.56)
function picked(root,point,view){
 ray.setFromCamera(point.clone().project(view),view)
 let o=ray.intersectObject(root,true)[0]?.object
 while(o&&o.userData.slot===undefined)o=o.parent
 return o
}
let frames=0,layouts=0
function check(lab,values,seconds,test){
 const {root,update,stops}=lab.create(values)
 const get=name=>root.getObjectByName(name)
 let initial
 for(const t of [0,.25,.5,.75,1,0]){
  update(seconds*t);root.updateMatrixWorld(true)
  const point=test(get,root,stops,t)
  if(!initial)initial=point
  else if(!t)assert.deepEqual(point,initial)
  else if(t===.5)assert.notDeepEqual(point,initial)
  frames++
 }
 dispose(root)
 layouts++
}

for(const closed of [0,1])for(let i=0;i<5;i++){
 const v=[7,1,0,2,3,closed,i+1]
 v[i]=i%2?7:1
 check(pipes,v,400/pipes.solve(v).frequency,(get,root)=>{
  for(let j=0;j<5;j++){
   const plate=get('管长铭牌'+j),saddle=get('管托接座'+j)
   assert.equal(picked(root,position(plate),pipeView)?.userData.slot,j)
   const beam=get('rack').children.find(o=>o.isMesh&&Math.abs(o.position.y-1.02)<1e-5)
   near(bounds(saddle).min.z,bounds(beam).max.z)
   const p=position(get('slot-'+j))
   assert(bounds(saddle).max.z<p.z-.408)
  }
  const air=get('air').children
  for(let j=1;j<air.length;j++){
   assert.equal(air[j].children[0].geometry,air[0].children[0].geometry)
   assert(bounds(air[j]).max.y<bounds(air[j-1]).min.y)
  }
  return position(air[0]).toArray()
 })
}

// Recover the curved contact strip of each actual extruded support in
// barrel coordinates. Its base must sit flush on the sliding shoe.
for(const values of [[1,0,0,0,1],[2,7,5,4,5],[3,4,2,2,0]]){
 check(echo,values,1,(get,root,stops,t)=>{
  for(const name of ['收发探头','近靶','远靶']){
   const barrel=get(name)
   if(!barrel)continue
   const head=name==='收发探头'
   const foot=barrel.getObjectByName(head?'探头底脚':'滑靴')
   const seats=barrel.getObjectsByProperty('name','弧形托座')
   assert.equal(seats.length,head?2:1)
   for(const seat of seats){
    const base=bounds(foot).max.y
    near(bounds(seat).min.y,base)
    const vertices=seat.geometry.attributes.position,p=new T.Vector3()
    let bearing=0
    for(let i=0;i<vertices.count;i++){
     p.fromBufferAttribute(vertices,i).applyMatrix4(seat.matrix)
     if(p.y+barrel.position.y<base+1e-6)continue
     near(Math.hypot(p.y,p.z),head?.47:.468)
     bearing++
    }
    assert(bearing>12)
   }
  }
  const pulse=get('发射脉冲').userData
  assert(pulse.start>=0&&pulse.end>=pulse.start)
  return [get('扫描光标').position.x,pulse.start,pulse.end]
 })
}

for(let l=0;l<5;l++){
 check(string,[l,3,4,5,4,2,0],2.4,get=>{
  const pos=get('振弦').geometry.attributes.position
  const x=position(get('振弦')).x
  for(const [j,name] of ['左弦枕','张紧器'].entries()){
   const jaw=get(name),collet=jaw.getObjectByName('夹弦套')
   const end=j?bounds(collet).min.x:bounds(collet).max.x
   const bore=Math.min(...collet.geometry.parameters.points.map(p=>p.x))*Math.cos(Math.PI/32)
   near(end,position(jaw).x)
   for(let k=0;k<16;k++){
    const i=j*480*16+k
    near(pos.getX(i)+x,end)
    assert(Math.hypot(pos.getY(i),pos.getZ(i))<bore)
   }
  }
  return [pos.getY(40*16)]
 })
}

// Oblique top rays previously reached the oscilloscope or dial bank
// before the grip. Verify every detent and the actual carriage contact.
for(let j=0;j<10;j++){
 check(beats,[3,j,4,4,0,0],20,(get,root,stops)=>{
  const handle=get('调频手柄')
  near(position(handle).distanceTo(stops[j]),0)
  near(bounds(get('调频滑座')).min.z,bounds(get('轨')).max.z)
  assert.equal(picked(root,stops[j],top)?.userData.slide,true)
  return [get('时间游标').position.x,get('包络游标').position.y]
 })
}
console.log({layouts,frames})
