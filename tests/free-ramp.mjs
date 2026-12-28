import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/ramp.js'
import {dispose} from '../src/primitives.js'
import {Museum} from '../src/museum.js'

const near=(a,b,tol=3e-7)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
const bounds=o=>new T.Box3().setFromObject(o,true)
const pos=o=>o.getWorldPosition(new T.Vector3())
const round=n=>Math.round(1000*n)/1000
const angles=[null,0,10,15,20,25,30,35,40,45,50]
const surfaces=[null,[0,0],[.25,.2],[.5,.3],[1,.8]]
const counts=lab.slots.map(s=>s.options.length)
assert.deepEqual(counts,[11,5,5,4,4])
assert.deepEqual(lab.slots[0].options.slice(1),angles.slice(1).map(a=>a+'°'))
assert.deepEqual(lab.slots[1].options.slice(1).map(v=>v.match(/[\d.]+/g).map(Number)),surfaces.slice(1))
assert.deepEqual(lab.slots[2].options.slice(1).map(parseFloat),[.5,1,1.5,2])
assert.deepEqual(lab.slots[3].options.map(parseFloat),[.5,1,1.5,2])
assert.deepEqual(lab.slots[4].options,['关','0.1 s','0.2 s','0.3 s'])
assert.equal(lab.clockScale,.2)

// Reference: classify by friction angle, recover the two force components
// from their ratio, then use the work-energy theorem for speed and time.
function reference([a,b,c,d,e]){
 const length=(d+1)/2,dt=e/10,theta=angles[a]*Math.PI/180
 const setup={theta,length,dt}
 if(!a||!b||!c)return {...setup,time:0,forces:[0,0,0]}
 const mass=c/2,[s,k]=surfaces[b],moves=theta>Math.atan(s)
 const ratio=Math.tan(theta),normal=10*mass/Math.hypot(1,ratio),drive=normal*ratio
 const max=s*normal,friction=moves?k*normal:drive
 const speed=Math.sqrt(2*length*(drive-friction)/mass),time=moves?2*length/speed:0
 return {...setup,moves,speed,time,acc:moves?speed/time:0,normal,forces:[drive,max,friction]}
}
const layouts=new Map()
const remember=v=>layouts.set(v.join(),v)
let idle=0,staticCases=0,slides=0,critical=0,frames=0,picks=0
for(let a=0;a<11;a++)for(let b=0;b<5;b++)for(let c=0;c<5;c++){
 for(let d=0;d<4;d++)for(let e=0;e<4;e++){
  const v=[a,b,c,d,e],{moves,time,speed,acc,normal,forces:[drive,max,friction]}=reference(v)
  const {headline,detail,readings}=lab.solve(v)
  if(moves===undefined){
   idle++
   assert.equal(headline,'待装配')
   assert.deepEqual(readings.map(r=>r[1]),['—','—','—','—'])
   for(const [i,part] of ['斜面','接触面','滑块'].entries())if(!v[i])assert(detail.includes(part))
   if(!d&&!e&&(!a||c===0||c===4))remember(v)
   continue
  }
  assert.deepEqual(readings,[
   ['沿坡分力',round(drive)+' N'],[moves?'滑动摩擦力':'静摩擦力',round(friction)+' N'],
   ['加速度',round(acc)+' m/s²'],['到线用时',moves?round(time)+' s':'—']
  ],v.join())
  assert(detail.includes('支持力为 '+round(normal)+' N'))
  assert(detail.includes('最大静摩擦力为 '+round(max)+' N'))
  if(moves){
   slides++
   assert(headline.includes('下滑')&&detail.includes('到线速率为 '+round(speed)+' m/s'))
  }else{
   staticCases++
   assert(headline.includes('静止'))
   assert.equal(headline.includes('上限'),a===9&&b===4)
   if(a===9&&b===4)critical++
  }
  if(d===c-1&&e===(a+b+c)%4)remember(v)
 }
}
assert.deepEqual([idle,staticCases,slides,critical],[1840,1088,1472,64])
for(const {values} of lab.presets)remember(values)
remember([3,2,1,3,1]) // minimum acceleration and tightest strobe spacing
remember([10,1,4,3,1])

const ray=new T.Raycaster()
const cameras=[new T.PerspectiveCamera(30,1.6,.04,98),new T.OrthographicCamera(-1,1,1,-1,.04,98)]
for(const [i,camera] of cameras.entries()){
 Museum.prototype.aim.call({camera,yaw:i?0:.1,pitch:i?0:.135,lab:true,distance:16,
  focus:new T.Vector3(),scale:1,config:{width:9.3,height:5.7},dimensions:[960,600]})
}
function checkPick(root,point,slot,value,slide){
 for(const camera of cameras){
  const p=point.clone().project(camera)
  assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1)
  ray.setFromCamera(p,camera)
  let o=ray.intersectObjects(root.children,true).find(hit=>hit.object.visible)?.object
  while(o&&o.userData.slot===undefined)o=o.parent
  assert.equal(o?.userData.slot,slot,o?.name+' 选中槽位')
  if(value!==undefined)assert.equal(o.userData.value,value)
  if(slide)assert(o.userData.slide)
  picks++
 }
}
// Transform real vertices, not world axis-aligned bounding boxes, into
// the frame parallel to the inclined surface.
function inRail(rail,obj){
 const transform=rail.matrixWorld.clone().invert().multiply(obj.matrixWorld)
 const box=new T.Box3(),p=new T.Vector3(),vertices=obj.geometry.attributes.position
 for(let j=0;j<vertices.count;j++)box.expandByPoint(p.fromBufferAttribute(vertices,j).applyMatrix4(transform))
 return box
}
for(const v of layouts.values()){
 const [a,b,c,d]=v
 const {theta,dt,forces,moves,length,time,acc}=reference(v)
 const {root,duration,update,stops}=lab.create(v)
 const get=name=>root.getObjectByName(name)
 root.updateMatrixWorld(true)
 near(duration*lab.clockScale,time)
 for(const [i,slot] of lab.slots.entries())checkPick(root,pos(get(slot.name)),i)
 for(let i=1;i<=4;i++)checkPick(root,pos(get('试样'+i)),1,i)
 for(const [i,force] of forces.entries()){
  const track=bounds(get('量程'+i)),bar=get('示力条'+i)
  assert.equal(!!bar,force>0)
  if(bar){
   const r=bounds(bar)
   near(r.min.x,track.min.x);near(r.min.z,track.max.z)
   near(20*(r.max.x-r.min.x)/(track.max.x-track.min.x),force,2e-6)
  }
 }
 const deck=bounds(get('底座')),rail=get('斜面')
 assert.equal(!!rail,!!a)
 assert.equal(!!get('接触层'),!!(a&&b))
 assert.equal(!!get('滑块'),!!(a&&b&&c))
 assert.equal(!!get('倾角针'),!!a)
 if(!rail){dispose(root);continue}
 const beam=inRail(rail,get('斜面梁'))
 const front=bounds(rail)
 assert(front.min.y>deck.max.y)
 assert(front.min.x>bounds(get('样片架')).max.x)
 assert(front.max.x<bounds(get('测力屏')).min.x)
 near(-get('倾角针').rotation.z,theta)
 const start=pos(get('斜尺0')),axis=pos(get('斜尺20')).sub(start).normalize()
 near(Math.atan2(-axis.y,axis.x),theta)
 const read=p=>p.clone().sub(start).dot(axis)/2
 for(let j=0;j<=20;j++)near(read(pos(get('斜尺'+j))),j/10)
 for(const name of ['高支架','低支架']){
  const jack=get(name),seat=jack.getObjectByName('托座')
  // Sight along the brace from both directions. Its curved end must
  // meet the actual polygonal post over the width, not just at x=0.
  const brace=jack.getObjectByName('支架横撑')
  for(const sign of [-1,1])for(const x of [-.12,-.1,-.064,0,.064,.1,.12]){
   const center=pos(brace).add(new T.Vector3(x,0,0))
   ray.set(center,new T.Vector3(0,0,sign))
   const post=ray.intersectObject(jack).find(hit=>hit.object!==brace)
   assert(post,'横撑外侧缺立柱')
   center.z+=sign*.246
   ray.set(center,new T.Vector3(0,0,-sign))
   const end=ray.intersectObject(brace)[0]
   assert(end,'横撑宽度不足')
   near(end.point.distanceTo(post.point),0)
  }
  near(bounds(jack).min.y,deck.max.y)
  const support=inRail(rail,seat)
  near(support.max.y,beam.min.y)
  assert(support.min.x>beam.min.x&&support.max.x<beam.max.x)
  for(const x of [-.18,.18]){
   const rise=(.18-x)*Math.tan(theta)
   const p=seat.localToWorld(new T.Vector3(x,.105+rise,0))
   near(rail.worldToLocal(p).y,beam.min.y)
  }
 }
 const handle=get('终点手柄')
 near(pos(handle).distanceTo(stops[d]),0)
 for(const [i,p] of stops.entries())near(read(p),(i+1)/2)
 checkPick(root,stops[d],3,undefined,true)
 assert(bounds(handle).min.y>deck.max.y)
 if(!b){dispose(root);continue}
 const contact=inRail(rail,get('接触层')),line=inRail(rail,get('终点线'))
 near(contact.min.y,beam.max.y)
 near(contact.max.y,line.min.y);near(contact.max.y,line.max.y)
 near(read(pos(get('终点线'))),length)
 if(!c){dispose(root);continue}
 const toe=inRail(rail,get('滑块指针')),arm=inRail(rail,get('指针臂'))
 near(arm.max.z,toe.min.z)
 assert(toe.min.z>contact.max.z)
 const n=moves&&dt?1+Math.floor(time/dt+1e-9):0
 assert(!get('频闪点'+n))
 let edge=-Infinity
 for(let j=0;j<n;j++){
  const dot=get('频闪点'+j),mark=inRail(rail,dot)
  near(read(pos(dot)),acc*(j*dt)**2/2)
  assert(mark.min.x>edge,'频闪点相交')
  near(mark.min.z,beam.max.z)
  edge=mark.max.x
 }
 for(const t of [-1,0,.2,.5,.75,.99,1,2,.4,0]){
  update(duration*t);root.updateMatrixWorld(true)
  const u=Math.max(0,Math.min(1,t)),x=moves?length*u*u:0
  const shoe=inRail(rail,get('滑块底面'))
  near(shoe.min.y,contact.max.y)
  assert(shoe.min.x>contact.min.x&&shoe.max.x<contact.max.x)
  assert(shoe.min.z>contact.min.z&&shoe.max.z<contact.max.z)
  near(read(pos(get('橙块'))),x)
  near(read(pos(get('滑块指针'))),x)
  for(let j=0;j<n;j++)assert.equal(get('频闪点'+j).visible,j*dt<=u*time+1e-10)
  if(t===0||t===1)checkPick(root,pos(get('橙块')),2)
  frames++
 }
 dispose(root)
}
console.log('斜面与摩擦通过',idle,'组未装配、',staticCases,'组静止（含',critical,'组临界）、',
 slides,'组下滑、',layouts.size,'套模型、',frames,'帧接触与读尺、',picks,'次点选检查。')
