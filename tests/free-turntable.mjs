import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/turntable.js'
import {dispose} from '../src/primitives.js'
import {Museum,visibleLineage} from '../src/museum.js'

const near=(a,b,e=2e-7)=>assert(Math.abs(a-b)<e,a+' ≠ '+b)
const rounded=x=>String(Math.round(x*1000)/1000)
const world=obj=>obj.getWorldPosition(new T.Vector3())
const bounds=obj=>new T.Box3().setFromObject(obj,true)
const axis=new T.Vector3(-1.62,-1,0),scale=2.5
const settings=[
 [0,50,100,150,200],[.3,.4,.5,.6,.8],[0,.5,1,1.5,2,2.5,3],[90,180,270,360,720],[0,.1,.2,.4,.5]
]
assert.equal(lab.title,'圆周运动台')
assert.equal(lab.clockScale,.2)
assert.deepEqual(lab.slots.map(s=>s.name),['滑块质量','轨道半径','线速率','转过角度','频闪间隔'])
for(const [i,row] of settings.entries()){
 assert.deepEqual(lab.slots[i].options.map(v=>parseFloat(v)||0),row)
}
assert.deepEqual(lab.presets.at(-1).values,[0,0,0,0,0])
assert.match(lab.source[1],/^https:\/\//)

// Independent reference from circumference and revolutions per second.
function reference(values){
 const [grams,r,v,degrees,dt]=values.map((index,i)=>settings[i][index])
 const circumference=2*Math.PI*r,frequency=v/circumference
 const period=v?1/frequency:0,arc=circumference*degrees/360
 const time=grams?degrees/360*period:0
 const acc=v*v/r,force=grams*acc/1000
 const flashes=dt&&time?1+Math.floor(time/dt):0
 return {grams,r,v,degrees,dt,period,frequency,arc,time,acc,force,flashes}
}
let cases=0,idle=0,picks=0,frames=0
const layouts=new Map()
const add=v=>layouts.set(v.join(),v)
for(let i=0;i<5;i++)for(let j=0;j<5;j++)for(let k=0;k<7;k++){
 for(let a=0;a<5;a++)for(let b=0;b<5;b++){
  const values=[i,j,k,a,b]
  const {grams,v,acc,force,frequency,period,time,arc,degrees,dt,flashes}=reference(values)
  const {readings,headline,detail}=lab.solve(values)
  assert.deepEqual(readings,[
   ['向心加速度',grams?rounded(acc)+' m/s²':'—'],
   ['绳拉力',grams?rounded(force)+' N':'—'],
   ['周期',time?rounded(period)+' s':'—'],
   ['运动用时',time?rounded(time)+' s':'—']
  ],values.join())
  if(!time){
   assert.equal(headline,grams?'滑块静止':'等待安装滑块')
   idle++
  }else{
   assert(headline.includes(degrees+'°'))
   assert(detail.includes(rounded(2*Math.PI*frequency)+' rad/s'))
   assert(detail.includes(rounded(arc)+' m。'))
   if(dt){
    assert(detail.includes(rounded(dt*frequency*360)+'°'))
    assert(detail.includes('共 '+flashes+' 个闪点'))
   }else assert.match(detail,/频闪已关闭/)
   near(v*time,arc)
  }
  cases++
 }
}
assert.deepEqual([cases,idle],[4375,1375])
for(const p of lab.presets)add(p.values)
for(let r=0;r<5;r++){
 add([4,r,6,4,4]) // largest forces and largest per-frame travel
 add([1,r,1,4,1]) // closest spacing, including two passes
 add([r,4-r,r,4-r,r])
}
add([4,0,0,2,1])
add([2,2,5,0,0])
add([0,4,6,3,4])

function camera(yaw,pitch,front=false){
 const camera=front?new T.OrthographicCamera(-1,1,1,-1,.04,98):new T.PerspectiveCamera(30,1.6,.04,98)
 Museum.prototype.aim.call({camera,yaw,pitch,dimensions:[960,600],lab:true,scale:1,distance:16,
  focus:new T.Vector3(),config:{width:9.3,height:5.7}})
 return camera
}
const defaultView=camera(.16,.18),frontView=camera(0,0,true),above=camera(0,1.56)
const ray=new T.Raycaster()
function hit(root,point,view){
 const q=point.clone().project(view)
 assert(Math.max(Math.abs(q.x),Math.abs(q.y))<1,'视野外 '+point.toArray())
 ray.setFromCamera(q,view)
 return ray.intersectObject(root,true).find(h=>visibleLineage(h.object))?.object
}
function pick(root,obj,slot,value,drag=false){
 for(const view of [defaultView,frontView]){
  let o=hit(root,world(obj),view)
  while(o&&o.userData.slot===undefined)o=o.parent
  assert.equal(o?.userData.slot,slot,obj.name+' 点到 '+o?.name)
  assert.equal(o.userData.value,value,obj.name+' 点到 '+o.name)
  assert.equal(!!o.userData.slide,drag,obj.name)
  picks++
 }
}

function checkControls(get,root,values,stops){
 const knob=get('半径手柄')
 assert.equal(stops.length,settings[1].length)
 near(world(knob).distanceTo(stops[values[1]]),0)
 near(bounds(knob).min.z,bounds(get('半径轨')).max.z)
 pick(root,knob,1,undefined,true)
 for(const [i,{name,options}] of lab.slots.entries()){
  pick(root,get(name),i)
  for(let j=0;j<options.length;j++){
   const button=get(i===1?'档位'+j:name+'键'+j)
   pick(root,button,i,j)
   if(i===1){
    near(stops[j].x,world(button).x)
    near(stops[j].x-stops[0].x,(settings[i][j]-.3)*9.6)
    near(stops[j].y,stops[0].y)
    near(stops[j].z,stops[0].z)
   }
  }
 }
 for(let i=1;i<5;i++){
  const key=get('质量旋钮'+i)
  let target=hit(root,world(key),above)
  while(target&&target.userData.slot===undefined)target=target.parent
  assert.equal(target,key,'俯视选择质量 '+i)
  assert.equal(target.userData.slot,0)
  assert.equal(target.userData.value,i)
  picks++
 }
}

function checkFraming(root){
 const p=new T.Vector3()
 for(const view of [frontView,defaultView,above]){
  root.traverseVisible(obj=>{
   if(!obj.isMesh||obj.isInstancedMesh)return
   const vertices=obj.geometry.attributes.position
   for(let i=0;i<vertices.count;i++){
    p.fromBufferAttribute(vertices,i).applyMatrix4(obj.matrixWorld).project(view)
    assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1,obj.name+' 超出取景范围')
   }
  })
 }
}

function readDegrees(get){
 const masks=['abcdef','bc','abged','abcgd','fgbc','afgcd','afgecd','abc','abcdefg','abcdfg']
 const ordered=s=>s.split('').sort().join('')
 const digits=[0,1,2].map(i=>{
  const bars=get('角度数位'+i).children
  const code=bars.filter(o=>o.visible).map(({position:{x,y}})=>
   x>0?y>0?'b':'c':x<0?y>0?'f':'e':y>0?'a':y<0?'d':'g').sort().join('')
  if(!code)return ' '
  const d=masks.findIndex(m=>ordered(m)===code)
  assert(d>=0,'七段字形错误 '+code)
  return d
 })
 return digits.join('')
}

function checkClearances(get,{grams,r,v}){
 const base=bounds(get('底座')),plate=bounds(get('滑行面'))
 near(base.max.y,bounds(get('台座')).min.y)
 near(base.max.z,bounds(get('半径轨')).min.z)
 near(plate.max.y,axis.y-.15)
 near(world(get('转臂')).distanceTo(axis),0)
 assert(bounds(get('控制箱背板')).min.x>bounds(get('水平转台')).max.x)
 const tray=bounds(get('俯视质量选择'))
 near(tray.min.y,base.max.y)
 assert(tray.min.x>bounds(get('水平转台')).max.x)
 assert(tray.min.z>bounds(get('测量控制箱')).max.z)
 assert(bounds(get('俯视盘外沿')).min.y>bounds(get('水平转台')).max.y)
 for(const side of [-1,1]){
  const support=bounds(get('俯视盘支腿'+side))
  near(support.min.y,base.max.y)
  assert(support.distanceToPoint(axis)>2.46)
  near(bounds(get('俯视盘立柱'+side)).max.z,bounds(get('俯视盘背盖')).min.z)
 }
 assert.equal(!!get('滑块'),!!grams)
 assert.equal(!!get('细绳'),!!grams)
 assert.equal(!!get('速度箭头'),!!(grams&&v))
 assert.equal(!!get('拉力箭头'),!!(grams&&v))
 if(!grams)return
 const pad=bounds(get('滑块气垫')),cord=bounds(get('细绳')),puck=bounds(get('橙色滑块'))
 assert(pad.min.y>plate.max.y+.004)
 near(cord.min.x,axis.x+.115)
 near(cord.max.x,puck.min.x)
 near(cord.max.x-cord.min.x,scale*r-.17-.115)
 assert(cord.min.y>puck.min.y&&cord.max.y<puck.max.y)
 if(!v)return
 for(const name of ['速度箭头','拉力箭头']){
  const arrow=get(name),b=bounds(arrow)
  assert(b.min.y>puck.max.y)
  const tip=get(name+'尖')
  near(tip.geometry.parameters.radiusTop,0)
  const end=tip.localToWorld(new T.Vector3(0,tip.geometry.parameters.height/2,0)).sub(axis)
  assert(Math.hypot(end.x,end.z)>.115&&Math.hypot(end.x,end.z)<2.24)
 }
}

// Check the actual instance matrices as well as the time-ordered point nodes.
function checkLights(get,ref,t,prefix){
 const {r,frequency,dt,flashes}=ref
 const dots=get(prefix+'光迹')
 assert.equal(!!dots,!!flashes)
 if(!flashes)return
 const total=Math.min(Math.floor(t/dt+1e-10)+1,flashes)
 assert.equal(dots.count,total)
 const matrix=new T.Matrix4()
 const first=get(prefix+'频闪点0')
 assert(first.visible)
 if(total<flashes)assert(!get(prefix+'频闪点'+total).visible)
 for(const j of new Set([0,Math.floor(total/2),total-1])){
  const point=get(prefix+'频闪点'+j)
  assert(point.visible)
  dots.getMatrixAt(j,matrix)
  const pos=new T.Vector3().setFromMatrixPosition(matrix)
  const a=2*Math.PI*frequency*dt*j
  near(pos.x,scale*r*Math.cos(a))
  near(pos.z,-scale*r*Math.sin(a))
  near(dots.localToWorld(pos).distanceTo(world(point)),0)
 }
}

function checkMotion(root,get,ref,t){
 const {grams,r,v,frequency}=ref
 const angle=2*Math.PI*frequency*t
 near(get('转臂').rotation.y,angle)
 near(get('俯视转臂').rotation.y,angle)
 const degrees=get('累计转角').userData.degrees
 assert(Math.abs(degrees-angle*180/Math.PI)<=.50000001)
 assert.equal(readDegrees(get),String(degrees).padStart(3))
 if(!grams)return
 const cos=Math.cos(angle),sin=Math.sin(angle)
 const radial=new T.Vector3(cos,0,-sin),velocity=new T.Vector3(-sin,0,-cos)
 const puck=world(get('滑块')).sub(axis)
 near(puck.distanceTo(radial.clone().multiplyScalar(scale*r)),0)
 const monitor=world(get('俯视滑块')).sub(world(get('俯视转臂')))
 near(monitor.distanceTo(new T.Vector3(cos,sin,0).multiplyScalar(.518*scale*r)),0)
 const thread=world(get('细绳')).sub(axis)
 near(thread.clone().normalize().dot(radial),1)
 // Probe the two mating faces on both sides of the first cylinder seam.
 // Use the moving body's coordinates, including after a rewind.
 const body=get('橙色滑块'),eye=get('滑块绳眼')
 for(const z of [-.027,-.0224,-.019,.013,.0221,.026]){
  const y=Math.sqrt(.028**2-z**2)
  const towardBody=body.localToWorld(new T.Vector3(-.25,y,z))
  const towardEye=body.localToWorld(new T.Vector3(-.15,y,z))
  const seat=new T.Raycaster(towardEye,radial.clone().negate()).intersectObject(eye,false)[0]
  const skin=new T.Raycaster(towardBody,radial).intersectObject(body,false)[0]
  assert(seat&&skin)
  near(seat.point.distanceTo(skin.point),0)
 }
 const bore=new T.Raycaster(world(eye),new T.Vector3(0,1,.37).normalize().transformDirection(eye.matrixWorld))
 const inner=bore.intersectObject(eye,false)[0]
 assert(inner&&inner.distance>get('细绳').geometry.parameters.radiusTop+.001)
 checkLights(get,ref,t,'')
 checkLights(get,ref,t,'俯视')
 if(!v)return
 const dir=g=>new T.Vector3(0,1,0).transformDirection(g.matrixWorld)
 const red=dir(get('拉力箭头')),green=dir(get('速度箭头'))
 near(green.dot(velocity),1)
 near(red.dot(radial),-1)
 near(red.dot(green),0)
 near(dir(get('俯视速度箭头')).dot(new T.Vector3(-sin,cos,0)),1)
 near(dir(get('俯视拉力箭头')).dot(new T.Vector3(-cos,-sin,0)),1)
 // The projection screen is used when the horizontal stage is edge-on.
 // Cover each radius on the fastest and slowest loaded runs.
 if(v!==3&&v!==.5)return
 for(const name of ['速度箭头尖','拉力箭头尖']){
  const tip=get(name),screen=get('俯视'+name)
  for(const view of [frontView,defaultView]){
   const visible=hit(root,world(screen),view)
   assert(visible===screen,name+' 同步盘遮挡 '+visible?.name)
  }
  const visible=hit(root,world(tip),above)
  assert(visible===tip,name+' 俯视遮挡 '+visible?.name)
 }
}

for(const values of layouts.values()){
 const ref=reference(values)
 // Include the actual textured label planes in the pick and framing tests.
 const decorated=values.join()===lab.presets[0].values.join()
 if(decorated)globalThis.document={createElement:()=>({getContext:()=>({fillText(){}})})}
 const {root,duration,stops,update}=lab.create(values)
 if(decorated)delete globalThis.document
 const get=name=>root.getObjectByName(name)
 try{
  near(duration*lab.clockScale,ref.time)
  root.updateMatrixWorld(true)
  if(decorated)checkFraming(root)
  checkControls(get,root,values,stops)
  checkClearances(get,ref)
  const times=[-1,0,.07,.25,.5,.75,.934,1,1.4,.34,0].map(t=>t*duration)
  if(ref.flashes>1)for(const i of [1,ref.flashes-1]){
   const t=i*ref.dt/lab.clockScale
   times.push(t-1e-5,t,t+1e-5)
  }
  if(ref.degrees===720)times.push(ref.period/lab.clockScale,0)
  if(ref.grams&&ref.v===3&&ref.r===.8)for(let j=0;j<72;j++)times.push(ref.period/lab.clockScale*j/72)
  for(const s of times){
   update(s)
   root.updateMatrixWorld(true)
   checkMotion(root,get,ref,Math.min(ref.time,Math.max(0,s*lab.clockScale)))
   frames++
  }
 }finally{dispose(root)}
}
console.log('圆周运动台通过',cases,'组数学读数、',layouts.size,'套装配、',frames,'帧转角和矢量、',picks,'次点选及拖动起点检查。')
