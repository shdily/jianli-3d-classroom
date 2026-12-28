import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/pour.js'
import {investigations} from '../src/free/pour-lessons.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
const water=[0,200,250,300,340,350,400,420,440,450,460,480,500]
const amounts=[0,20,40,40,50],capacity=[500,600,600],areas=[50,60,50]
const unit=.278,floor=-1.72
const ml=x=>x+' mL'
const scenes=new Set()
let count=0,frames=0,streams=0
function enumerate(v=[]){
 if(v.length<lab.slots.length){
  for(const i of lab.slots[v.length].options.keys())enumerate([...v,i])
  return
 }
 const [cup,start,a,b,order,scale]=v
 const liquid=water[start],space=capacity[cup]-liquid,objects=liquid?amounts[a]+amounts[b]:0
 const change=Math.min(space,objects),collected=objects-change,total=liquid+change
 const result=lab.solve(v)
 assert(!/NaN|Infinity|undefined/.test(JSON.stringify(result)))
 const height=+(total/areas[cup]).toFixed(2)
 assert.deepEqual(result.readings,[['量杯读数',ml(total)],['刻度增加',ml(change)],
  ['接水杯',ml(collected)],['水面高度',liquid?height+' cm':'—']])
 if(objects)assert(result.headline.includes(ml(objects)))
 if(liquid&&a&&b&&order){
  const initial=order===1?a:b
  assert(result.detail.includes(ml(liquid+Math.min(space,amounts[initial]))))
 }
 if(start===12&&scale===(a+b)%3&&(!order||a&&b))scenes.add(v.join())
 if(start===1&&cup===1&&!order&&!scale)scenes.add(v.join())
 if(!start&&cup===0&&!order&&!scale)scenes.add(v.join())
 count++
}
enumerate()
assert.equal(count,8775)

function picking(root){
 const camera=new T.PerspectiveCamera(2*Math.atan(5.7*1.068/32)*180/Math.PI,1.72,.04,98)
 camera.position.setFromSphericalCoords(16,Math.PI/2-.14,.18)
 camera.lookAt(0,0,0);camera.updateMatrixWorld()
 const ray=new T.Raycaster()
 for(const [i,slot] of lab.slots.entries()){
  const key=root.getObjectByName(slot.name)
  const aim=key.localToWorld(new T.Vector3(0,0,.075)).project(camera)
  assert(Math.abs(aim.x)<1&&Math.abs(aim.y)<1)
  ray.setFromCamera(aim,camera)
  let slotIndex
  for(const {object} of ray.intersectObjects(root.children,true)){
   for(let o=object;o;o=o.parent)if(o.userData.slot!==undefined){slotIndex=o.userData.slot;break}
   if(slotIndex!==undefined)break
  }
  assert.equal(slotIndex,i,slot.name+' 无法点选')
 }
}
function checkGantry(beam){
 const bounds=node=>new T.Box3().setFromObject(node,true)
 const middle=bounds(beam.getObjectByName('横梁中段'))
 for(const side of [-1,1]){
  function member(name){
   const pair=beam.getObjectByName(name),matrix=new T.Matrix4()
   assert.equal(pair.count,2)
   pair.getMatrixAt(side<0?0:1,matrix)
   pair.geometry.computeBoundingBox()
   return pair.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(pair.matrixWorld))
  }
  const post=member('立柱'),arm=member('顶臂'),foot=member('柱脚')
  near(post.min.y,foot.max.y)
  near(post.max.y,arm.min.y)
  for(const seat of [foot,arm])for(const axis of ['x','z']){
   assert(post.min[axis]>seat.min[axis]&&post.max[axis]<seat.max[axis])
  }
  const outer=member('横梁外段')
  near(side<0?outer.min.x:outer.max.x,side<0?arm.max.x:arm.min.x)
  const drum=beam.getObjectByName((side<0?'左':'右')+'绕线轮')
  const housing=bounds(drum.getObjectByName('轮壳'))
  // Probe both ends of each joint. The two rail sections must stop
  // outside the housing, with solid fittings spanning the entire gap.
  for(const dir of [-1,1]){
   const rail=dir===side?outer:middle
   const start=dir<0?housing.min.x:housing.max.x,end=dir<0?rail.max.x:rail.min.x
   assert((end-start)*dir>0)
   for(const [from,sign,expected] of [[housing,dir,start],[rail,-dir,end]]){
    const ray=new T.Raycaster(from.getCenter(new T.Vector3()),new T.Vector3(sign,0,0))
    near(ray.intersectObjects(beam.children,false)[0].point.x,expected)
   }
  }
 }
}
function verify(v){
 const [cup,start,a,b,order,scale]=v
 const initial=water[start],area=areas[cup],cap=capacity[cup],step=[10,20,50][scale]
 const moving=initial&&(a||b),wait=!!(moving&&a&&b&&order)
 const model=lab.create(v),{root,duration}=model
 const find=name=>root.getObjectByName(name)
 root.updateMatrixWorld(true)
 root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
 checkGantry(find('升降架'))
 const bounds=new T.Box3(new T.Vector3(-4,-2.45,-2.1),new T.Vector3(4,2.45,2.1))
 assert(bounds.containsBox(new T.Box3().setFromObject(root)))
 if(lab.presets.some(p=>p.values.join()===v.join()))picking(root)
 assert.equal(duration,moving?(wait?8.75:4):0)
 const main=find('量杯水体'),catcher=find('溢出水体'),spout=find('导流槽')
 const surface=main.getObjectByName('水面'),cup2=catcher.getObjectByName('水面')
 const drops=root.getObjectsByProperty('name','水滴')
 const sheets=surface.children.filter(o=>o.geometry.type==='PlaneGeometry')
 const bodies=[a,b].map((piece,i)=>{
  const s=i?'右':'左',body=find(s+'样块'),line=find(s+'吊线')
  assert.equal(!!body,!!piece)
  assert.equal(!!line,!!piece)
  if(!piece)return null
  const parts=body.getObjectsByProperty('name','实体')
  assert.equal(parts.length,piece===3?2:1)
  assert.equal(body.userData.slot,2+i)
  near(body.position.x-main.position.x,(i-.5)*5*unit)
  let sum=0,totalHeight=0
  for(const part of parts){
   const {width:w,height:h,depth:d}=part.geometry.parameters
   near(part.position.y-h/2,totalHeight)
   totalHeight+=h
   sum+=w*h*d/unit**3
   assert(w<unit*5&&d<unit*area/10)
  }
  near(sum,amounts[piece])
  return {body,line,totalHeight,parts,previous:Infinity}
 })
 const graduations=(name,max,stride,unitValue)=>{
  const ruler=find(name),ticks=ruler.getObjectByName('刻线').children
  assert.equal(ticks.length,max/stride)
  ticks.forEach((tick,i)=>near(tick.position.y,(i+1)*stride*unitValue))
 }
 graduations('毫升尺',cap,step,unit/area)
 graduations('高度尺',cap/area,1,unit)
 graduations('溢水尺',120,10,unit/20)
 near(spout.position.y,floor+cap/area*unit)
 near(find('初始标记').position.y,floor+initial/area*unit)
 const wetVolume=initial?amounts[a]+amounts[b]:0,spill=Math.max(0,initial+wetVolume-cap)
 assert.equal(drops.length,spill)
 const seen=new Set(),history=[]
 function pose(t){
  model.update(t)
  root.updateMatrixWorld(true)
  const matrices=[]
  root.traverseVisible(node=>matrices.push(node.matrixWorld.elements.slice()))
  return matrices
 }
 const halfway=pose(duration/2)
 pose(duration)
 pose(0)
 assert.deepEqual(pose(duration/2),halfway,'回看时量杯、样块、液面和水滴应返回原位')
 let last=0,prior=0
 // Integrate submerged volumes from the actual meshes. The collector must
 // receive exactly the volume that crossed the lip 0.66 seconds earlier.
 for(let j=0;j<=(duration?Math.ceil(duration*50):2);j++){
  const t=j/50
  model.update(t)
  const level=surface.position.y,litres=level/unit*area,caught=cup2.position.y/unit*20
  const y=floor+level
  near(find('读数标记').position.y,y)
  near(find('接水标记').position.y,catcher.position.y+cup2.position.y)
  assert.equal(main.visible,!!initial)
  assert.equal(catcher.visible,caught>0)
  assert(litres<=cap+1e-6&&litres>=last-1e-6&&caught>=prior-1e-6)
  last=litres;prior=caught
  let displaced=0,cut=0
  for(const item of bodies){
   if(!item)continue
   const {body,line,totalHeight,parts,previous}=item
   const base=body.position.y,top=base+totalHeight
   assert(base>=floor+.2*unit-1e-7&&base<=previous+1e-7,'样块须连续下降且不穿杯底')
   item.previous=base
   assert(line.scale.y>0)
   near(line.position.y-line.scale.y/2,top)
   near(line.position.y+line.scale.y/2,find('升降架').position.y-.119)
   near(line.position.x,body.position.x)
   if(duration&&t>=duration)assert(top<y,'水没有盖住样块')
   for(const part of parts){
    const {width:w,height:h,depth:d}=part.geometry.parameters
    const wet=y-(base+part.position.y-h/2)
    displaced+=w*d*Math.max(0,Math.min(wet,h))/unit**3
    if(wet>1e-8&&wet<h-1e-8){
     cut+=w*d
     for(const tile of sheets){
      const gap=Math.abs(body.position.x-main.position.x-tile.position.x)-(w+tile.scale.x*tile.geometry.parameters.width)/2
      assert(gap>=-1e-6||Math.abs(tile.position.z)>=(d+tile.geometry.parameters.height)/2-1e-6,'水面穿过样块')
     }
    }
   }
  }
  near(Math.min(cap,initial+displaced),litres)
  const drawn=sheets.reduce((sum,tile)=>sum+tile.geometry.parameters.width*tile.scale.x*tile.geometry.parameters.height,0)
  if(!bodies.some(x=>x?.parts.some(p=>Math.abs(y-x.body.position.y-p.position.y-p.geometry.parameters.height/2)<1e-8)))
   near(drawn+cut,area*unit**2)
  history.push(Math.max(0,initial+displaced-cap))
  near(caught,history[j-33]||0)
  for(const dot of drops){
   if(!dot.visible)continue
   seen.add(dot)
   const {x,y,z}=dot.position,r=dot.geometry.parameters.radius*dot.scale.x
   assert(x>=spout.position.x&&Math.abs(z)+r<.237)
   assert(y-r>=catcher.position.y+cup2.position.y-1e-6)
   if(y-r<spout.position.y){
    assert(x-r>2.054&&Math.abs(x-catcher.position.x)+r<2.5*unit)
   }
   streams++
  }
  frames++
 }
 near(prior,spill);near(last+prior,initial+wetVolume)
 assert.equal(seen.size,spill)
 if(wait){
  model.update(4.4)
  near(surface.position.y/unit*area,Math.min(initial+amounts[order===1?a:b],cap))
 }
 model.update(0)
 near(surface.position.y/unit*area,initial)
 near(cup2.position.y,0)
 assert(!drops.some(dot=>dot.visible))
 dispose(root)
}

const answers={
 steps:[[300,0,0,6],[340,40,0,6.8]],
 count:[[300,0,0,6],[340,0,0,6.8]],
 graduation:[[440,0,0,8.8],[440,0,0,8.8]],
 width:[[300,0,0,6],[300,0,0,5]],
 outline:[[340,40,0,6.8],[340,40,0,6.8]],
 baseline:[[300,50,0,6],[450,50,0,9]],
 rise:[[360,60,0,7.2],[360,60,0,6]],
 double:[[240,40,0,4.8],[280,80,0,5.6]],
 brim:[[500,40,0,10],[500,20,20,10]],
 full:[[500,0,20,10],[500,0,50,10]],
 taller:[[500,40,20,10],[520,60,0,10.4]],
 order:[[500,60,10,10],[500,60,10,10]]
}
const pairs=new Set(),controls=new Set()
assert.deepEqual(investigations.map(x=>x.id),Object.keys(answers).map(k=>'p-pour-'+k))
for(const lesson of investigations){
 const {id,a,b,source}=lesson
 assert.equal(a.filter((n,i)=>n!==b[i]).length,1)
 pairs.add([a.join(),b.join()].sort().join('|'))
 controls.add(a.findIndex((n,i)=>n!==b[i]))
 assert.equal(new URL(source[1]).protocol,'https:')
 for(const field of ['title','question','observe','expected','explain','limit'])assert(lesson[field].length>=5)
 for(const [i,v] of [a,b].entries()){
  assert.equal(v.length,lab.slots.length)
  v.forEach((n,k)=>assert(lab.slots[k].options[n]))
  assert.deepEqual(lab.solve(v).readings.map(r=>parseFloat(r[1])),answers[id.slice(7)][i])
  scenes.add(v.join())
 }
}
assert.equal(pairs.size,investigations.length)
assert.equal(controls.size,lab.slots.length)
for(const p of lab.presets)scenes.add(p.values.join())
for(const scene of scenes)verify(scene.split(',').map(Number))
console.log('量杯与排水通过 · '+count+' 种搭配 · '+scenes.size+' 组装配 · '+frames+' 帧液面与吊线 · '+streams+' 次溢水轨迹 · '+pairs.size+' 项对照探究')
