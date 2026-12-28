import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/odometer.js'
import {Museum,visibleLineage} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const near=(x,y,tol=3e-7)=>assert(Math.abs(x-y)<tol,x+' ≠ '+y)
const pos=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
const cm=n=>Number(n.toFixed(2))+' cm'
const diameters=[0,10,12,16,20],turns=[0,.25,.5,.75,1,1.25,1.5,2],starts=[150,160,175,180,200],steps=[5,10,20,25]
const options=lab.slots.map(s=>s.options)
assert.equal(lab.title,'滚轮测距车')
assert(!lab.clockScale)
assert.deepEqual(options[0].map(v=>parseFloat(v)||0),diameters)
assert.deepEqual(options[1],['0 圈','1/4 圈','1/2 圈','3/4 圈','1 圈','1 又 1/4 圈','1 又 1/2 圈','2 圈'])
assert.deepEqual(options[2].map(parseFloat),starts)
assert.deepEqual(options[3],['向右','向左'])
assert.deepEqual(options[4].map(parseFloat),steps)
assert.deepEqual(lab.presets.at(-1).values,[0,0,0,0,0])
assert.equal(lab.presets[0].values.filter((v,i)=>v!==lab.presets[1].values[i]).length,1)

// Recover travel from the angle in radians. Enumerate painted stripes
// individually so a mistake at an endpoint cannot hide in a floor formula.
function reference([i,j,k,l,h],u=1){
 const r=diameters[i]/2,start=starts[k],sgn=l?-1:1,step=steps[h]
 const angle=sgn*turns[j]*2*Math.PI*u,dx=r*angle,end=start+dx
 const marks=[]
 for(let x=step;x<350;x+=step)if(sgn*(x-start)>0&&sgn*(x-end)<=0)marks.push(x)
 return {r,start,sgn,angle,dx,end,marks,step}
}
const models=new Map()
const remember=v=>models.set(v.join(),v)
for(const row of lab.presets)remember(row.values)
let empty=0,idle=0,runs=0,picks=0,frames=0
for(const i of diameters.keys())for(const j of turns.keys())for(const k of starts.keys()){
 for(let l=0;l<2;l++)for(const h of steps.keys()){
  const v=[i,j,k,l,h],{r,dx,end,marks}=reference(v),{headline,readings,detail}=lab.solve(v)
  assert(!/undefined|NaN|Infinity/.test(headline+detail))
  if(!r){
   assert.deepEqual(readings.map(s=>s[1]),Array(4).fill('—'))
   empty++
  }else{
   assert.deepEqual(readings,[['滚轮周长',cm(2*Math.PI*r)],['滚动路程',cm(Math.abs(dx))],
    ['终点刻度',cm(end)],['经过标线',marks.length+' 条']],v.join())
   if(!dx){idle++;assert.match(headline,/停在起点/)}
   else {runs++;assert(headline.includes(options[3][l]))}
  }
  if((i||j===7)&&k===(i+j+l)%5&&h===(i+j)%4)remember(v)
 }
}
assert.deepEqual([empty,idle,runs],[320,160,1120])
remember([4,7,4,0,0])
remember([4,7,0,1,0])
remember([4,4,2,0,3])
remember([4,5,0,1,0])

const cameras=[new T.PerspectiveCamera(30,1.6,.04,98),new T.OrthographicCamera(-1,1,1,-1,.04,98),new T.PerspectiveCamera(30,1.6,.04,98)]
for(const [i,camera] of cameras.entries()){
 Museum.prototype.aim.call({camera,dimensions:[960,600],yaw:i?0:.1,pitch:[.11,0,1.56][i],lab:true,
  distance:16,focus:new T.Vector3(),scale:1,config:{width:9.3,height:5.7}})
}
const ray=new T.Raycaster()
function pick(root,o,slot,value,drag=false){
 for(const camera of drag?cameras:cameras.slice(0,2)){
  const p=pos(o).project(camera)
  assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1)
  ray.setFromCamera(p,camera)
  let hit=ray.intersectObjects(root.children,true).find(h=>visibleLineage(h.object))?.object
  while(hit&&hit.userData.slot===undefined)hit=hit.parent
  assert.equal(hit?.userData.slot,slot,o.name+' 选中 '+hit?.name)
  if(value!==undefined)assert.equal(hit.userData.value,value)
  if(drag)assert(hit.userData.slide)
  picks++
 }
}
function display(group){
 const codes=[63,6,91,79,102,109,125,7,127,111]
 return group.children.filter(o=>o.isGroup).map(digit=>{
  let code=0
  for(const segment of digit.children){
   if(segment.material.color.getHex()===0x1a394f)continue
   const {x,y}=segment.position
   const i=x>0?y>0?1:2:x<0?y>0?5:4:y>0?0:y<0?3:6
   code|=1<<i
  }
  if(!code)return ' '
  if(code===64)return '-'
  assert(codes.includes(code))
  return codes.indexOf(code)
 }).join('')
}

for(const v of models.values()){
 const {root,duration,stops,update}=lab.create(v)
 const get=name=>root.getObjectByName(name),at=name=>pos(get(name)),box=name=>bounds(get(name))
 const {r,start,sgn,step}=reference(v)
 root.updateMatrixWorld(true)
 assert.equal(duration,v[0]&&v[1]?8:0)
 assert.equal(stops.length,turns.length)
 const grip=get('slider-odometer-turns')
 near(pos(grip).distanceTo(stops[v[1]]),0)
 pick(root,grip,1,undefined,true)
 for(let i=1;i<=4;i++)pick(root,get('直径键'+i),0,i)
 for(let i=0;i<=1;i++)pick(root,get('方向键'+i),3,i)
 for(const i of [2,4])pick(root,get(lab.slots[i].name),i)
 for(const j of turns.keys())pick(root,get('圈数键'+j),1,j)
 const foot=box('路面'),unit=(at('尺刻'+(start+5)).x-at('尺刻'+start).x)/5
 const x0=at('出发线').x
 near(x0,at('尺刻'+start).x)
 const center=start+60*sgn
 const markers=[]
 for(let n=center-75;n<=center+75;n++){
  if(!(n%5))near(at('尺刻'+n).x,x0+(n-start)*unit)
  assert.equal(!!get('标线'+n),n%step===0)
  if(n%step===0)markers.push(n)
 }
 if(!r){
  assert(!get('滚轮')&&!get('放大轮')&&!get('读尺针'))
  assert.equal(display(get('里程计')),'-----')
  update(100)
  dispose(root)
  continue
 }
 near(at('轮心').y-foot.max.y,r*unit)
 const rail=box('指针导轨'),railCenter=rail.getCenter(new T.Vector3())
 const shoe=get('读尺针').children.find(o=>o.geometry?.parameters?.shapes?.holes?.length)
 assert.ok(shoe,'读尺针要有套住导轨的滑座')
 // A bounding box cannot distinguish a through slot from a solid block.
 // Probe the actual inner walls from the centre of the rail.
 const probe=new T.Raycaster()
 function innerWall(x,z,dy,dz){
  probe.set(new T.Vector3(x,railCenter.y,z),new T.Vector3(0,dy,dz))
  const [hit]=probe.intersectObject(shoe,false)
  assert.ok(hit,'滑座缺少限位面')
  return hit.point
 }
 if(v.join()==='4,5,0,1,0'){
  // The LED already rounds to 75.00 cm while the pointer is a fraction
  // short of the 75 cm line. Count that line only at the crossing.
  for(const [d,count] of [[74.9999,14],[75,15],[75.0001,15],[74.9999,14]]){
   update(duration*d/(25*Math.PI))
   assert.equal(Number(display(get('里程计'))),7500)
   assert.equal(Number(display(get('计线器'))),count)
   assert.equal(get('标线75').children[0].material.color.getHex()===0xffbf42,count===15)
  }
 }
 const times=[-1,0,.03,.125,.25,.5,.73,.75,.998,1,1.7,.297,0]
 if(duration&&turns[v[1]]===2)times.push(1/8,3/8,5/8)
 for(const t of times){
  update(duration*t);root.updateMatrixWorld(true)
  const u=Math.min(1,Math.max(0,t)),{angle,dx,marks}=reference(v,u)
  const hub=at('轮心'),point=at('轮上橙点'),zoom=at('放大橙点'),tire=box('车轮轮胎')
  near((hub.x-x0)/unit,dx)
  near(at('读尺针').x,hub.x)
  const seat=bounds(shoe)
  near((seat.min.x+seat.max.x)/2,hub.x)
  assert.ok(seat.min.x>rail.min.x+.48&&seat.max.x<rail.max.x-.48)
  near(seat.min.y-box('展开第1圈').max.y,.0025)
  for(const x of [hub.x-.09,hub.x+.09]){
   near(rail.min.z-innerWall(x,railCenter.z,0,-1).z,.001)
   near(innerWall(x,railCenter.z,0,1).z-rail.max.z,.001)
   near(rail.min.y-innerWall(x,railCenter.z,-1,0).y,.001)
   for(const z of [rail.min.z,rail.max.z])near(innerWall(x,z,1,0).y,rail.max.y)
  }
  near(get('滚轮').rotation.z,-angle)
  near(get('放大轮').rotation.z,-angle)
  const ref=new T.Vector2(-Math.sin(angle),-Math.cos(angle))
  for(const [dot,axis] of [[point,hub],[zoom,at('放大轴心')]]){
   const d=new T.Vector2(dot.x-axis.x,dot.y-axis.y).normalize()
   near(d.distanceTo(ref),0)
  }
  // A 96-sided tyre is inscribed in the ideal rolling circle.
  assert(tire.min.y>=foot.max.y-2e-7)
  near(tire.min.y,foot.max.y,r*unit*(1-Math.cos(Math.PI/96))+2e-7)
  assert(tire.min.x>foot.min.x&&tire.max.x<foot.max.x)
  assert(tire.max.y<box('表壳').min.y&&tire.min.z>box('滑车背板').max.z)
  assert(box('滑套0').max.x<box('右立柱').min.x&&box('滑套0').min.x>box('左立柱').max.x)
  let edge=x0
  for(let j=1;j<=2;j++){
   const band=get('展开第'+j+'圈')
   assert.equal(band.visible,turns[v[1]]*u>j-1)
   if(!band.visible)continue
   const b=bounds(band)
   near(sgn>0?b.min.x:b.max.x,edge)
   edge=sgn>0?b.max.x:b.min.x
  }
  near(edge,hub.x)
  const lit=markers.filter(n=>get('标线'+n).children.every(o=>o.material.color.getHex()===0xffbf42))
  assert.deepEqual(lit,marks)
  assert.equal(Number(display(get('里程计'))),Math.round(Math.abs(dx)*100))
  assert.equal(Number(display(get('计线器'))),marks.length)
  if(t===1||t===0)pick(root,get('轮心'),0)
  root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
  frames++
 }
 dispose(root)
}
console.log('滚轮测距车通过',empty,'组空台、',idle,'组静止、',runs,'组滚动、',models.size,'套模型、',frames,'帧、',picks,'次点选')
