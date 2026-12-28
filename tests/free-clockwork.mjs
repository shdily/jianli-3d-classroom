import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/clockwork.js'
import {Museum} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const near=(x,y,tol=2e-7)=>assert(Math.abs(x-y)<tol,x+' ≠ '+y)
const pos=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
const minutes=[0,5,10,15,20,25,30,35,40,45,50,55,59]
const seconds=[0,10,15,20,30,40,45,50,55,59]
const lengths=[0,1,10,30,60,300,600,900,1800,2700,3600]
const elapsedLabels=['0 秒','1 秒','10 秒','30 秒','1 分钟','5 分钟','10 分钟','15 分钟','30 分钟','45 分钟','1 小时']
const play=[0,6,6,6,6,6,10,15,30,45,60]
const options=lab.slots.map(s=>s.options)
assert.deepEqual(options[0].map(parseFloat),[12,1,2,3,4,5,6,7,8,9,10,11])
assert.deepEqual(options[1].map(parseFloat),minutes)
assert.deepEqual(options[2].map(parseFloat),seconds)
assert.deepEqual(options[3],['停住',...elapsedLabels.slice(1)])
assert.deepEqual(options[4],['慢看','快看'])
assert(!lab.clockScale,'播放速度改变时，统一进度条应使用百分比')

// UTC normalizes carries across seconds, minutes and hours independently
// of the clock model and without introducing local daylight-saving rules.
function stamp(t){
 const date=new Date(Math.floor(t)*1000)
 return (date.getUTCHours()%12||12)+date.toISOString().slice(13,19)
}
const startTime=([h,m,s])=>Date.UTC(1970,0,1,h,minutes[m],seconds[s])/1000
const layouts=new Map()
const remember=v=>layouts.set(v.join(),v)
let cases=0,frames=0,picks=0,rollovers=0
for(let h=0;h<12;h++)for(let m=0;m<13;m++)for(let s=0;s<10;s++){
 for(const [d,interval] of lengths.entries())for(let fast=0;fast<2;fast++){
  const v=[h,m,s,d,fast],t=startTime(v),end=t+interval
  const {readings,headline,detail}=lab.solve(v)
  assert.deepEqual(readings,[
   ['开始',stamp(t)],['结束',stamp(end)],['经过',elapsedLabels[d]],['合计秒数',interval+' 秒']
  ],v.join())
  assert(headline.includes(stamp(t))&&headline.includes(stamp(end)))
  if(!d)assert.match(headline,/停在/)
  if(end>=43200)rollovers++
  if(Math.floor(end/3600)!==h)assert.match(detail,/小时数/)
  if(m===12&&s===9&&d===1)remember(v)
  if(h===(d+fast)%12&&m===(7*d+fast)%13&&s===(3*d+fast)%10)remember(v)
  cases++
 }
}
assert.equal(cases,34320)
assert(rollovers>0)
for(const {values} of lab.presets)remember(values)
remember([11,12,9,10,1])
remember([0,0,0,10,0])

const cameras=[new T.OrthographicCamera(-1,1,1,-1,.04,98),new T.PerspectiveCamera(30,1.6,.04,98)]
for(const [i,camera] of cameras.entries()){
 Museum.prototype.aim.call({camera,dimensions:[960,600],yaw:i*.09,pitch:i*.09,lab:true,
  distance:16,focus:new T.Vector3(),scale:1,config:{width:9.3,height:5.7}})
}
const ray=new T.Raycaster()
function pick(root,point,slot,value,slide=false){
 for(const camera of cameras){
  const p=point.clone().project(camera)
  assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1)
  ray.setFromCamera(p,camera)
  let obj=ray.intersectObjects(root.children,true).find(hit=>hit.object.visible)?.object
  while(obj&&obj.userData.slot===undefined)obj=obj.parent
  assert.equal(obj?.userData.slot,slot,'选中 '+obj?.name)
  if(value!==undefined)assert.equal(obj.userData.value,value)
  if(slide)assert(obj.userData.slide)
  picks++
 }
}

// Read the illuminated bars by their positions (top, upper right, lower
// right, bottom, lower left, upper left, middle), including a blank tens
// digit. Checking only the formatted string wouldn't catch a broken LED.
function readDigits(digits){
 const masks=[63,6,91,79,102,109,125,7,127,111]
 const result=digits.map(digit=>{
  let mask=0
  for(const bar of digit.children)if(bar.visible){
   const {x,y}=bar.position
   const n=x>0?y>0?1:2:x<0?y>0?5:4:y>0?0:y<0?3:6
   mask|=1<<n
  }
  const n=masks.indexOf(mask)
  assert(!mask||n>=0,'七段数码管显示异常')
  return mask?String(n):''
 })
 return result.slice(0,2).join('')+':'+result.slice(2,4).join('')+':'+result.slice(4).join('')
}
// A matching bounding height alone misses the gap under the front fillet.
// Probe the actual case above each point on both circular top edges.
function checkPanelSeats(get){
 const posts=get('面板支柱'),span=bounds(posts),base=bounds(get('面板脚板'))
 near(base.max.y,span.min.y)
 near(bounds(get('底座')).max.y,base.min.y)
 const centre=pos(posts),supports=[new Set(),new Set()],p=new T.Vector3(),up=new T.Vector3(0,1,0)
 posts.traverse(node=>{
  if(!node.isMesh)return
  const vertices=node.geometry.attributes.position
  for(let i=0;i<vertices.count;i++){
   p.fromBufferAttribute(vertices,i).applyMatrix4(node.matrixWorld)
   if(Math.abs(p.y-span.max.y)>1e-6)continue
   if(Math.hypot(Math.abs(p.x-centre.x)-1.13,p.z-centre.z)<.143)continue
   const samples=supports[Number(p.x>centre.x)]
   const key=p.x.toFixed(6)+','+p.z.toFixed(6)
   if(samples.has(key))continue
   samples.add(key)
   ray.set(p.addScaledVector(up,-.04),up)
   const contact=ray.intersectObject(get('面板背壳'))[0]
   assert(contact)
   near(contact.distance,.04,1e-6)
  }
 })
 assert(supports.every(samples=>samples.size>=48))
}
function checkSpacers(get){
 const shaft=get('表轴'),centre=pos(shaft),spacers=get('表轴隔圈')
 assert.equal(spacers.count,4)
 const surface=spacers.geometry.attributes.position
 const rings=[],point=new T.Vector3(),matrix=new T.Matrix4()
 for(let i=0;i<spacers.count;i++){
  spacers.getMatrixAt(i,matrix)
  matrix.premultiply(spacers.matrixWorld)
  const ring=new T.Box3()
  let inner=Infinity,outer=0
  for(let j=0;j<surface.count;j++){
   point.fromBufferAttribute(surface,j).applyMatrix4(matrix)
   ring.expandByPoint(point)
   const r=Math.hypot(point.x-centre.x,point.y-centre.y)
   inner=Math.min(inner,r);outer=Math.max(outer,r)
  }
  near(inner,shaft.geometry.parameters.radiusTop)
  near(outer,.081)
  rings.push(ring)
 }
 near(rings[0].min.z,bounds(get('轴座')).max.z)
 near(rings[3].max.z,bounds(get('轴帽')).min.z)
 return ()=>{
  for(const [i,name] of ['时针轴套','分针轴套','秒针轴套'].entries()){
   const b=bounds(get(name))
   near(b.min.z-rings[i].max.z,.0015)
   near(rings[i+1].min.z-b.max.z,.0015)
  }
  // The second-hand weight extends into the top ring's axial range,
  // but its circular path is entirely outside the bearing stack.
  const weight=get('秒针尾配重'),p=pos(weight)
  assert(Math.hypot(p.x-centre.x,p.y-centre.y)-weight.geometry.parameters.radiusBottom>.081)
 }
}
function checkAssembly(get){
 const deck=bounds(get('底座')),foot=bounds(get('钟座脚板')),post=bounds(get('后支柱'))
 near(deck.max.y,foot.min.y)
 near(foot.max.y,post.min.y)
 near(post.max.z,bounds(get('钟背')).min.z)
 assert(foot.max.y<bounds(get('表壳')).min.y)
 assert(bounds(get('钟面')).max.x<bounds(get('走时面板')).min.x)
 const plate=bounds(get('表盘')),hub=bounds(get('轴座')),shaft=bounds(get('表轴')),cap=bounds(get('轴帽'))
 near(plate.max.z,hub.min.z);near(hub.max.z,shaft.min.z);near(shaft.max.z,cap.min.z)
 const axis=pos(get('表轴')),radius=(shaft.max.x-shaft.min.x)/2
 let front=hub.max.z,lastLength=0
 for(const name of ['时针','分针','秒针']){
  const hand=get(name),p=pos(hand),b=bounds(hand)
  near(p.x,axis.x);near(p.y,axis.y)
  assert(front<b.min.z&&b.max.z<cap.min.z,name+'与其他针层或轴帽穿插')
  front=b.max.z
  const body=get(name+'针身'),vertices=body.geometry.attributes.position
  let tip=0,bore=Infinity
  for(let i=0;i<vertices.count;i++){
   const x=vertices.getX(i),y=vertices.getY(i)
   bore=Math.min(bore,Math.hypot(x,y))
   tip=Math.max(tip,y)
   assert(Math.hypot(x,y)<1.4,'指针遮住小时数字')
  }
  assert(bore>radius&&tip>lastLength)
  lastLength=tip
  // Ray through the axis must pass through a real bore in the hand.
  ray.set(new T.Vector3(axis.x,axis.y,2),new T.Vector3(0,0,-1))
  assert.equal(ray.intersectObject(body).length,0)
 }
 for(let i=0;i<60;i++){
  const tick=get('分度'+i),p=pos(tick).sub(axis),r=Math.hypot(p.x,p.y)
  near(p.x/r,Math.sin(i*Math.PI/30));near(p.y/r,Math.cos(i*Math.PI/30))
  near(bounds(tick).min.z,plate.max.z)
  assert.equal(tick.geometry.parameters.height>.1,i%5===0)
 }
}

for(const v of layouts.values()){
 const [,,,d,fast]=v,interval=lengths[d],start=startTime(v)
 const {root,update,duration,stops}=lab.create(v)
 const get=name=>root.getObjectByName(name)
 root.updateMatrixWorld(true)
 near(duration,play[d]/(1+fast))
 checkAssembly(get)
 checkPanelSeats(get)
 const checkEndplay=checkSpacers(get)
 for(const [i,slot] of lab.slots.entries())pick(root,pos(get(slot.name)),i)
 for(let h=0;h<12;h++){
  const hour=get('小时键'+(h||12)),minute=get('分钟键'+h*5)
  pick(root,pos(hour),0,h)
  pick(root,pos(minute),1,h)
  const a=pos(hour).sub(pos(get('钟面'))).setZ(0).normalize()
  const b=pos(minute).sub(pos(get('钟面'))).setZ(0).normalize()
  near(a.dot(b),1)
  near(a.x,Math.sin(h*Math.PI/6));near(a.y,Math.cos(h*Math.PI/6))
 }
 for(const [i,name] of options[4].entries())pick(root,pos(get(name)),4,i)
 assert.equal(stops.length,options[3].length)
 for(const [i,p] of stops.entries()){
  near(p.x,pos(get('档位'+i)).x)
  if(i)assert(p.x>stops[i-1].x)
 }
 const knob=get('走时手柄')
 near(pos(knob).distanceTo(stops[d]),0)
 near(bounds(get('调节轨')).max.z,bounds(knob).min.z)
 pick(root,stops[d],3,undefined,true)
 const hands=['时针','分针','秒针'].map(get)
 const digits=Array.from({length:6},(_,i)=>get('数位'+i))
 const now=get('现在')
 assert.equal(get('开始').userData.time,stamp(start))
 assert.equal(get('结束').userData.time,stamp(start+interval))
 const phases=[-1,0,.125,.25,.5,.75,.999,1,1.25,.2,0]
 if(interval)for(const t of [1,5,15,30,59,60,600,1800,3600])if(t<=interval){
  phases.push((t-.001)/interval,t/interval)
 }
 for(const phase of phases){
  update(duration*phase)
  root.updateMatrixWorld(true)
  checkEndplay()
  const time=start+Math.min(1,Math.max(0,phase))*interval
  const expected=stamp(time)
  assert.equal(now.userData.time,expected)
  assert.equal(readDigits(digits),expected)
  for(const [i,hand] of hands.entries()){
   const degrees=time*[1/120,.1,6][i]
   near(hand.rotation.z*180/Math.PI,-degrees)
   const p=hand.localToWorld(new T.Vector3(0,1,0)).sub(pos(hand))
   near(p.x,Math.sin(degrees*Math.PI/180))
   near(p.y,Math.cos(degrees*Math.PI/180))
  }
  frames++
 }
 dispose(root)
}
console.log('机械钟表通过',cases,'组搭配、',rollovers,'组跨十二点、',layouts.size,'套三针及轴座装配、',
 frames,'帧读钟与回看、',picks,'次正面和斜视点选。')
