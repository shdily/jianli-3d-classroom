import assert from 'node:assert/strict'
import * as T from 'three'
import {dispose} from '../src/primitives.js'
import {lab as college,modes} from '../src/free/college.js'
import {lab as elastic} from '../src/free/elastic.js'
import {lab as gas,gasState} from '../src/free/gasbench.js'
import {lab as inertia,rolling} from '../src/free/inertiabench.js'

const near=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' ≠ '+b)
const bounds=o=>new T.Box3().setFromObject(o,true)
const list=(node,name)=>node.getObjectsByProperty('name',name)
const vertex=(o,j)=>new T.Vector3().fromBufferAttribute(o.geometry.attributes.position,j).applyMatrix4(o.matrixWorld)
const frame=(o,local)=>{
 const box=new T.Box3()
 for(let j=0;j<o.geometry.attributes.position.count;j++)box.expandByPoint(local.worldToLocal(vertex(o,j)))
 return box
}
function examine(lab,rows,check){
 let count=0
 for(const row of rows){
  const {root,duration,update}=lab.create(row)
  const get=name=>root.getObjectByName(name)
  const times=lab===college?[0,.58,4.28,23.32,23.87,17.6,0]:[0,.12,.55,1,.33,0]
  let first
  for(const t of times){
   update(lab===college?t:t*duration)
   root.updateMatrixWorld(true)
   const signature=check({get,row,t,root})
   if(!first)first=signature
   else if(!t)assert.deepEqual(signature,first)
   count++
  }
  dispose(root)
 }
 console.log(lab.title,rows.length,'套',count,'帧')
}

examine(college,[[1,1,1,1,1,1],[0,3,1,2,2,4],[3,0,2,3,0,4],[3,0,2,2,1,4],[2,2,3,3,3,6]],
 ({get,row,t,root})=>{
 const xy=modes(row).at(t),left=get('左车'),right=get('右车')
 const rails=list(root,'滑轨面'),rulers=list(root,'位移尺')
 for(const [i,car] of [left,right].entries()){
  near(car.position.x,(i?1:-1)*1.32+8*xy[i])
  for(const [j,shoe] of list(car,'滑靴').entries()){
   near(bounds(shoe).min.y,bounds(rails[j]).max.y)
   near(bounds(shoe).getCenter(new T.Vector3()).z,rails[j].position.z)
  }
  const tip=bounds(car.getObjectByName('位移指针')),ruler=bounds(rulers[i])
  assert(tip.min.z>ruler.min.z&&tip.max.z<ruler.max.z&&tip.min.y>ruler.max.y+.008)
 }
 near(bounds(get('屏架立柱')).max.y,bounds(get('记录屏后壳')).min.y)
 near(bounds(get('屏架脚座')).max.y,bounds(get('屏架立柱')).min.y)
 const seats=[[-3.43,left.position.x-.52],[left.position.x+.52,right.position.x-.52],[right.position.x+.52,3.43]]
 for(const [i,[start,end]] of seats.entries()){
  const link=get('弹簧'+i)
  if(!row[i+2]){assert(!link);continue}
  const box=bounds(link),wire=link.children[0],diameter=.044+.008*row[i+2]
  near(box.min.x,start);near(box.max.x,end)
  // Opposite points on each section stay one wire diameter apart.
  const centre=j=>vertex(wire,j*12).lerp(vertex(wire,j*12+6),.5)
  for(let j=0;j<=144;j++){
   near(vertex(wire,j*12+3).distanceTo(vertex(wire,j*12+9)),diameter)
   if(j>=24)assert(centre(j).distanceTo(centre(j-24))>diameter)
  }
 }
 return seats
})

examine(elastic,[[1,4,0,9],[3,4,1,9],[2,1,1,4],[2,4,1,9]],({get,row})=>{
 const serial=row[0]===2
 for(const label of row[0]===1?'甲':'甲乙'){
  const wire=get(label+'线圈'),coil=bounds(wire)
  const up=serial&&label==='乙'?'串联接片':label+'上座'
  const down=serial&&label==='甲'?'串联接片':'下座'
  near(coil.max.y,bounds(get(up)).min.y)
  near(coil.min.y,bounds(get(down)).max.y)
  for(const upper of [true,false]){
   const clip=bounds(get(label+(upper?'上压片':'下压片')))
   near(upper?clip.max.y:clip.min.y,upper?coil.max.y:coil.min.y)
   const end=vertex(wire,wire.geometry.attributes.position.count-(upper?2:1))
   near(clip.getCenter(new T.Vector3()).x,end.x-.002)
   assert(clip.min.y<end.y&&end.y<clip.max.y)
   near((upper?clip.min.z:-clip.max.z),.0135)
  }
 }
 return [get('移动横板').position.y,get('串联接片')?.position.y]
})

examine(gas,[[4,2,5,0,6],[1,1,1,1,0],[2,2,4,2,4]],({get,row,t})=>{
 const b=name=>bounds(get(name)),state=gasState(row,t)
 const slider=b('标尺滑座'),guide=b('指针轨道')
 near(get('容积指针').position.y,.4*state.V)
 near(slider.getCenter(new T.Vector3()).y,b('活塞下沿').min.y)
 near(slider.min.z,guide.max.z)
 near(b('标尺滑靴右').min.x-guide.max.x,.001)
 near(guide.min.x-b('标尺滑靴左').max.x,.001)
 near(b('标尺滑靴左').max.z,slider.min.z)
 assert(b('标尺滑靴左').max.y<guide.max.y-.09)
 near(b('表针轴座').min.z,b('压强表盘').max.z)
 near(b('表针轴座').max.z,b('表针轴').min.z)
 near(b('表针轴').max.z,b('表针帽').min.z)
 near(b('压强指针').min.z-b('表针轴座').max.z,.002)
 near(b('表针帽').min.z-b('压强指针').max.z,.0005)
 const angle=get('压强指针').rotation.z
 near(angle,(225-270*state.p/get('绝对压强表').userData.fullScale)*Math.PI/180)
 return [angle,slider.min.y]
})

examine(inertia,[[1,5,5,5,3],[2,0,0,0,6],[3,5,2,5,2],[4,0,1,0,0]],({get,row,t,root})=>{
 const rail=get('滚道'),q=rolling(row),state=q.sample(t*q.time)
 const pins=list(root,'支架通轴')
 assert.equal(pins.length,2)
 for(const pin of pins){
  const caps=list(pin.parent,'通轴挡帽'),fixed=list(pin.parent,'支架轴承'),eyes=list(pin.parent,'滚道铰耳')
  for(const nodes of [caps,fixed,eyes])assert.equal(nodes.length,2)
  near(bounds(pin).min.z,bounds(caps[0]).max.z)
  near(bounds(pin).max.z,bounds(caps[1]).min.z)
  for(const lug of [...fixed,...eyes]){
   const cloud=lug.geometry.attributes.position
   let bore=Infinity
   for(let j=0;j<cloud.count;j++)bore=Math.min(bore,Math.hypot(cloud.getX(j),cloud.getY(j)))
   near(bore-pin.geometry.parameters.radiusTop,.003)
   near(pin.position.y,lug.position.y)
  }
  for(const eye of eyes)near(frame(eye,rail).max.y,-.24)
 }
 const b=name=>frame(get(name),rail)
 near(b('测距导轨').min.y,b('测距滑靴').max.y)
 near(b('测距滑靴').max.z,b('测距指针臂').min.z)
 near(b('测距指针臂').max.z,b('接触点指针').min.z)
 near(b('接触点指针').getCenter(new T.Vector3()).x,(state.distance-q.length/2)*Math.min(3,5.5/q.length))
 near(bounds(get('转角表盘')).max.z,bounds(get('转角轴座')).min.z)
 near(bounds(get('转角轴座')).max.z,bounds(get('转角指针')).min.z)
 const body=get('滚动物体')
 if(q.shape<=2)near(frame(get('转动标记'),body).min.z,frame(body.getObjectByName(q.shape===1?'实心圆柱':'薄圆环'),body).max.z)
 near(body.rotation.z,-state.angle)
 return [body.rotation.z,get('滚动位置').position.x]
})
