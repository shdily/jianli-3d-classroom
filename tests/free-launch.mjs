import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/launch.js'
import {investigations} from '../src/free/launch-lessons.js'
import {dispose} from '../src/primitives.js'
import {Museum} from '../src/museum.js'

const near=(a,b,t=2e-6)=>assert(Math.abs(a-b)<t,a+' ≠ '+b)
const pos=o=>new T.Vector3().setFromMatrixPosition(o.matrixWorld)
const bounds=o=>new T.Box3().setFromObject(o,true)
const layouts=new Map(),remember=v=>layouts.set(v.join(','),v)
const rounded=n=>Math.round(n*1000)/1000
let flights=0,idle=0,edges=0,frames=0

// Keep an independent reference table in centimetres and milliseconds.
// In particular, a band endpoint is evaluated without floating-point drift.
function reference([height,speed,mode,tape,flash]){
 const h=[0,20,45,80,125,180][height],v=[0,100,200,250,300,400,500][speed]
 const delay=[null,0,100,200][mode],target=[0,50,100,120,150,200,240,290][tape]
 const dt=[0,100,150,200,250,300][flash],ms=[0,200,300,400,500,600][height]
 const range=ms*v/1000
 return {h,v,delay,target,dt,ms,range,offset:range-target}
}
function checkSolution(values){
 const {h,v,delay,target,dt,ms,range,offset}=reference(values)
 const result=lab.solve(values),r=result.readings.map(([,v])=>v)
 assert.doesNotMatch(JSON.stringify(result),/NaN|Infinity|undefined/)
 if(!h||!v){
  idle++
  assert.equal(result.headline,'待装配')
  assert.deepEqual(r,['—','—','—','—'])
  return
 }
 flights++
 const speed=Math.sqrt((v/100)**2+20*h/100)
 assert.deepEqual(r.slice(0,3),[ms/1000+' s',range/100+' m',rounded(speed)+' m/s'])
 if(target){
  if(Math.abs(offset)===10)edges++
  assert.equal(result.headline,Math.abs(offset)<=10?'落在目标带内':offset<0?'落在目标带左侧':'落在目标带右侧')
  assert.equal(r[3],offset/100+' m')
 }else if(delay!==null){
  assert.equal(r[3],(ms+delay)/1000+' s')
  assert.equal(result.headline,delay?'橙球先落地':'两球同时落地')
 }else if(dt){
  assert.equal(r[3],dt<=ms?v*dt/100000+' m':'—')
 }else{
  const angle=Math.acos(v/100/speed)*180/Math.PI
  assert.equal(r[3],Math.round(angle*10)/10+'°')
 }
 if(dt>ms)assert.match(result.detail,/没有完整间隔/)
 else if(dt){
  assert(result.detail.includes(Math.floor(ms/dt)+' 个频闪间隔'))
  assert(result.detail.includes(ms%dt?'末段另用 '+ms%dt/1000+' s':'最后一闪恰好触地'))
 }
 if(delay!==null)assert(result.detail.includes(delay?'青球在 '+(ms+delay)/1000+' s 时触地':'同时触地'))
}
const counts=lab.slots.map(s=>s.options.length)
assert.deepEqual(counts,[6,7,4,8,6])
for(let a=0;a<6;a++)for(let b=0;b<7;b++)for(let c=0;c<4;c++){
 for(let d=0;d<8;d++)for(let e=0;e<6;e++)checkSolution([a,b,c,d,e])
 if((a&&b)||c===3)remember([a,b,c,(a+b+c)%8,(a+2*b+c)%6])
}
assert.equal(flights,5760)
assert.equal(idle,2304)
assert(edges>0)
for(const {values} of lab.presets)remember(values)

// Explicitly check the quantities used in the twelve worked examples.
const cases={
 sync:[[.6,1.2,.6],[.6,3,.6]],delay:[[.4,1.2,.4],[.4,1.2,.5]],
 height:[[.3,1.2,.6],[.6,2.4,.6]],spacing:[[.6,1.5,.5],[.6,3,1]],
 gravity:[[.6,1.8,.3],[.6,1.8,.6]],profile:[[.6,1.2,.3],[.6,2.4,.6]],
 angle:[[.4,.8,63.4],[.4,1.6,45]],calibrate:[[.3,.75,50.2],[.5,1.25,63.4]],
 energy:[[.2,.8,26.6],[.5,2,51.3]],edge:[[.3,.9,-.1],[.3,.9,-.3]],
 aim:[[.4,1.6,-.4],[.4,2,0]],tail:[[.3,.9,.45],[.3,.9,.6]]
}
assert.deepEqual(investigations.map(x=>x.id),Object.keys(cases).map(id=>'h-launch-'+id))
const pairs=new Set()
for(const item of investigations){
 const {id,a,b,source}=item
 assert.equal(a.filter((v,i)=>v!==b[i]).length,1)
 pairs.add([a.join(','),b.join(',')].sort().join('/'))
 for(const field of ['question','observe','explain','limit','expected'])assert(item[field].length>=15,id+' '+field)
 assert(source[0].length>10&&new URL(source[1]).protocol==='https:')
 for(const [i,v] of [a,b].entries()){
  remember(v)
  const r=lab.solve(v).readings.map(([,val])=>parseFloat(val))
  assert.deepEqual([r[0],r[1],r[3]],cases[id.slice('h-launch-'.length)][i],id)
  if(id==='h-launch-energy')near(r[2]**2,[20,41][i],.01)
 }
}
assert.equal(pairs.size,investigations.length)

const camera=new T.PerspectiveCamera(30,1.6,.04,98),ray=new T.Raycaster()
camera.position.set(16*Math.sin(.12)*Math.cos(.105),16*Math.sin(.105),16*Math.cos(.12)*Math.cos(.105))
camera.lookAt(0,0,0)
camera.updateMatrixWorld()
function firstHit(root,point){
 ray.setFromCamera(point.clone().project(camera),camera)
 return ray.intersectObjects(root.children,true).find(hit=>{
  for(let o=hit.object;o;o=o.parent)if(!o.visible)return false
  return true
 })?.object
}
function checkCarriage(get,installed){
 const slide=get('滑座'),track=get('升降槽')
 for(const name of ['左导轨滑套','右导轨滑套']){
  const shoe=get(name)
  assert.equal(!!shoe,installed)
  if(!installed)continue
  const centre=pos(shoe),box=bounds(shoe)
  const shaft=track.parent.children.find(o=>o!==track&&Math.abs(pos(o).x-centre.x)<1e-6)
  near(centre.z,pos(shaft).z)
  near(centre.y,pos(slide).y)
  near(bounds(slide).min.z,box.max.z)
  near(box.min.z-bounds(track).max.z,.008)
  assert(box.min.y>bounds(shaft).min.y&&box.max.y<bounds(shaft).max.y)
  // The opening faces the fixed backing. Probe the actual bore and shaft
  // surfaces through the rest of the arc, including both retaining lips.
  assert.equal(new T.Raycaster(centre,new T.Vector3(0,0,-1)).intersectObject(shoe,false).length,0)
  for(let i=-6;i<=38;i++){
   // Offset from the cylinder's exact longitudinal seam.
   const a=i*Math.PI/32+.001,d=new T.Vector3(Math.cos(a),0,Math.sin(a))
   const inside=new T.Raycaster(centre,d).intersectObject(shoe,false)[0]
   const outside=new T.Raycaster(centre.clone().addScaledVector(d,.1),d.clone().negate()).intersectObject(shaft,false)[0]
   assert(inside&&outside,'测线须经过导杆表面和滑套内壁')
   const gap=inside.distance+outside.distance-.1
   assert(gap>.0019&&gap<.0025,'滑套与导杆的径向间隙异常')
  }
 }
}
for(const values of layouts.values()){
 assert.equal(values.length,counts.length)
 values.forEach((n,i)=>assert(lab.slots[i].options[n]))
 const {h,v,ms,dt,target,delay,range}=reference(values)
 const {root,duration,update}=lab.create(values)
 const get=name=>root.getObjectByName(name)
 update(0)
 root.updateMatrixWorld(true)
 checkCarriage(get,!!h)
 for(const [i,s] of lab.slots.entries()){
  const p=get(s.name).localToWorld(new T.Vector3(0,0,.088))
  let hit=firstHit(root,p)
  while(hit&&hit.userData.slot===undefined)hit=hit.parent
  assert.equal(hit?.userData.slot,i,s.name)
 }
 const deck=bounds(get('接球台')),x0=pos(get('横尺0')).x,y0=pos(get('纵尺0')).y
 const cm=(pos(get('横尺30')).x-x0)/300
 for(const i of [0,5,10,15,18])near(pos(get('纵尺'+i)).y,y0+10*i*cm)
 for(const i of [0,5,10,15,20,25,30])near(pos(get('横尺'+i)).x,x0+10*i*cm)
 assert.equal(!!get('目标带'),!!target)
 if(target){
  const tape=bounds(get('目标带'))
  near(tape.min.y,deck.max.y)
  near(tape.max.y,deck.max.y)
  near(tape.min.x,x0+(target-10)*cm)
  near(tape.max.x,x0+(target+10)*cm)
  assert(bounds(get('目标带').parent).min.z>bounds(get('背板')).max.z,'目标带埋入背板')
 }
 if(!h||!v){
  assert.equal(duration,0)
  assert(!get('平抛球')&&!get('对照球体')&&!get('平抛轨迹'))
  assert.equal(!!get('滑座'),!!h)
  dispose(root)
  continue
 }
 near(duration,(ms+(delay??0))/100)
 near(duration*lab.clockScale,(ms+(delay??0))/1000)
 const ball=get('平抛球'),green=get('对照球体'),trace=get('平抛轨迹')
 if(dt){
  const front=new T.OrthographicCamera(-1,1,1,-1,.04,98)
  for(const dimensions of [[300,180],[900,420]]){
   Museum.prototype.aim.call({camera:front,yaw:0,pitch:0,lab:true,focus:new T.Vector3(),
    distance:16,scale:1.2,config:{width:9.3,height:5.7},dimensions})
   const origin=pos(get('横尺0')).project(front),end=pos(get('横尺30')).project(front)
   const read=o=>300*(pos(o).project(front).x-origin.x)/(end.x-origin.x)
   for(let i=0;i<=Math.floor(ms/dt);i++)near(read(get('频闪点'+i)),v*i*dt/1000)
   update(duration);root.updateMatrixWorld(true)
   near(read(ball),range)
   update(0);root.updateMatrixWorld(true)
  }
 }
 const radius=ball.geometry.parameters.radius,otherX=green&&pos(green).x
 near(deck.max.y+radius,y0)
 near(bounds(get('推头')).max.x,x0-radius)
 near(pos(ball).y,pos(get('推头')).y)
 assert.equal(!!green,delay!==null)
 assert.equal(!!get('等高线'),delay===0)
 if(green){
  near(bounds(get('吸头')).min.x,otherX+radius)
  near(pos(green).y,pos(get('吸头')).y)
 }
 const arc=trace.geometry.parameters.path
 for(let i=0;i<=20;i++){
  const u=i/20,p=arc.getPoint(u)
  near(p.x,x0+range*cm*u)
  near(p.y,y0+h*cm*(1-u*u))
 }
 const n=dt?Math.floor(ms/dt)+1:0
 assert(!get('频闪点'+n))
 for(let i=0;i<n;i++){
  const p=pos(get('频闪点'+i)),t=i*dt/1000
  near(p.x,x0+cm*v*t)
  near(p.y,y0+cm*(h-500*t*t))
  assert(bounds(get('频闪点'+i)).max.z<-radius)
  if(i)assert(bounds(get('频闪点'+(i-1))).max.x<bounds(get('频闪点'+i)).min.x)
 }
 const start=pos(get('秒尺0')).x,end=pos(get('秒尺8')).x
 assert(bounds(trace).max.z<-radius)
 for(const t of [-100,0,20,delay??0,100,150,ms*.5,ms-1,ms,ms+50,ms+(delay??0),1000,0]){
  update(t/100)
  root.updateMatrixWorld(true)
  frames++
  const now=Math.min(Math.max(0,t),ms+(delay??0)),age=Math.min(ms,now)
  const p=pos(ball)
  near(p.x,x0+v*age/1000*cm)
  near(p.y,y0+cm*(h-500*(age/1000)**2))
  near(pos(get('时标')).x,start+(end-start)*now/800)
  near(pos(get('落点指针')).x,p.x)
  assert(p.x+radius<deck.max.x&&p.y-radius>=deck.max.y-1e-6)
  assert(bounds(get('推头')).max.x<=p.x-radius+1e-6)
  assert.equal(firstHit(root,p),ball,'橙球受遮挡')
  if(!age)assert.equal(trace.geometry.drawRange.count,0)
  if(age===ms){
   near(p.y-radius,deck.max.y)
   assert.equal(trace.geometry.drawRange.count,trace.geometry.index.count)
  }
  for(let i=0;i<n;i++)assert.equal(get('频闪点'+i).visible,i*dt<=age)
  if(green){
   const second=Math.max(0,now-delay),q=pos(green)
   near(q.x,otherX)
   near(q.y,y0+cm*(h-500*(second/1000)**2))
   assert(q.y-radius>=deck.max.y-1e-6)
   assert(bounds(get('吸头')).min.x>=q.x+radius-1e-6)
   assert.equal(firstHit(root,q),green,'青球受遮挡')
   if(!delay){
    near(p.y,q.y)
    near(pos(get('等高线')).y,q.y)
   }
   if(second===ms)near(q.y-radius,deck.max.y)
  }
 }
 dispose(root)
}
console.log('平抛与落点通过',flights,'组抛射、',idle,'组未装配、',edges,'组边界命中、',layouts.size,'套模型、',frames,'帧测量与遮挡检查、',pairs.size,'项单变量探究。')
