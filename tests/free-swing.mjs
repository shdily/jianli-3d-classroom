import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/swing.js'
import {investigations} from '../src/free/swing-lessons.js'
import {dispose} from '../src/primitives.js'

const rad=Math.PI/180
const near=(a,b,tol=1e-7)=>assert(Math.abs(a-b)<=tol,a+' ≠ '+b)
const lengths=[0,50,64,81,96,99,100],angles=[5,10,20,30,35]
// Independent closed-form reference using the arithmetic-geometric mean,
// without reusing the quadrature or interpolation from the lab.
function pendulum(l,a,g,n,grams){
 const length=lengths[l]/100,angle=angles[a%5]*(a<5?-1:1)*rad
 let u=1,v=Math.cos(angle/2)
 for(let i=0;i<6;i++)[u,v]=[(u+v)/2,Math.sqrt(u*v)]
 const T=2*Math.PI*Math.sqrt(length/g)/u
 const speed=2*Math.abs(Math.sin(angle/2))*Math.sqrt(length*g)
 return {length,angle,g,n,T,end:T*n,speed,height:speed**2/(2*g),energy:grams*speed**2/2}
}
function reference([a,b,c,d,m,h,q]){
 const g=[9.8,4.9,2.45,19.6][h],n=[1,5,10,20][q]
 return [pendulum(a,c,g,n,100),pendulum(b,d,g,n,50*2**m)]
}
let cases=0,poses=0
const layouts=new Map()
function check(v=[]){
 if(v.length<lab.slots.length){
  for(const i of lab.slots[v.length].options.keys())check([...v,i])
  return
 }
 const [a,b]=reference(v),{readings,headline,detail}=lab.solve(v)
 const fmt=(x,d)=>x?x.toFixed(d)+' s':'—'
 assert.deepEqual(readings,[['左摆周期',fmt(a.T,4)],['右摆周期',fmt(b.T,4)],['左表终值',fmt(a.end,2)],['右表终值',fmt(b.end,2)]])
 if(a.T&&b.T){
  const dt=b.end-a.end
  const first=dt>0?'左':'右'
  if(dt===0)assert(headline.includes('两表同时停'))
  else if(Math.abs(dt).toFixed(3)==='0.000')assert(headline.includes(first+'表先停，时差小于 0.001 s'))
  else assert(headline.includes(first+'表早停 '+fmt(Math.abs(dt),3)))
 }
 if(a.T||b.T){
  const sample=b.T?b:a
  assert(detail.includes((100*sample.height).toFixed(2)+' cm'))
  assert(detail.includes(sample.speed.toFixed(3)+' m/s'))
  assert(detail.includes(sample.energy.toFixed(2)+' mJ'))
 }else assert(headline.includes('等待'))
 const [l,r,c,d,m,h,n]=v
 if(l===r&&d===(c+5)%10&&m===c%3&&h===c%4&&n===(l+c)%4)layouts.set(v.join(),v)
 cases++
}
check()
assert.equal(cases,235200)
for(const {values} of lab.presets)layouts.set(values.join(),values)
assert.equal(lab.clockScale,1)

const lessons={
 mirror:([a,b],[c,d])=>{
  near(a.angle,b.angle);near(c.angle,-d.angle);near(a.T,d.T);near(a.T/4,.455,.0001)
 },
 mass:([a,b],[c,d])=>{
  near(a.T,b.T);near(c.T,d.T);near(d.energy/b.energy,4);near(d.speed,b.speed)
 },
 amplitude:([a,b],[c,d])=>{assert(b.T/a.T<1.01&&d.T/c.T>1.01);near(d.end-c.end,.469,.0005)},
 reversal:([a,b],[c,d])=>{assert(a.length>b.length&&b.T<a.T&&d.T>c.T);near(d.end-c.end,.027,.0005)},
 accuracy:([a,b],[c,d])=>{
  assert.notEqual(a.T,b.T)
  assert.equal(a.end.toFixed(2),b.end.toFixed(2))
  assert.equal(c.end.toFixed(2),'20.08');assert.equal(d.end.toFixed(2),'20.11')
 },
 clock:([a],[c])=>{near(40-a.end,-.16,.005);near(40-c.end,.04,.005)},
 gravity:([a,b],[c,d])=>{
  near(b.end/a.end,1.25);near(d.end/c.end,1.25);near(d.end-c.end,2*(b.end-a.end))
 },
 speed:([,b],[,d])=>{near(d.height/b.height,2);near(d.energy/b.energy,2);near(d.speed/b.speed,Math.SQRT2)},
 launch:([,b],[,d])=>{
  near(b.height*.98,.0149,.00005);near(d.height*.98,.0591,.00005);near(d.energy,980*d.height)
 },
 drift:([a,b],[c,d])=>{
  near((b.end-a.end)/a.T,.023,.0005);near((d.end-c.end)/c.T,.467,.0005)
 },
 tally:([a],[c])=>{near(a.end/(a.n+1),1.18,.005);near(c.end/(c.n+1),1.35,.005);near(a.T,c.T)},
 restore:([,b],[,d])=>{
  const original=pendulum(6,0,9.8,10,100)
  near(b.end,28.40,.005);near(d.T,original.T);near(d.end,20.08,.005)
 }
}
const pairs=new Set(),ids=new Set()
for(const task of investigations){
 const {id,a,b,source}=task
 assert.match(id,/^m-swing-/)
 assert.equal(a.filter((v,i)=>v!==b[i]).length,1)
 assert.equal(new URL(source[1]).protocol,'https:')
 for(const name of ['title','question','observe','explain','expected','limit'])assert(task[name].trim().length>=6)
 for(const v of [a,b]){
  assert.equal(v.length,lab.slots.length)
  assert(v.every((j,i)=>lab.slots[i].options[j]))
  layouts.set(v.join(),v)
 }
 const key=id.slice(8)
 lessons[key](reference(a),reference(b))
 ids.add(key)
 pairs.add([a.join(),b.join()].sort().join('|'))
}
assert.equal(pairs.size,investigations.length)
assert.equal(ids.size,Object.keys(lessons).length)
assert.equal(ids.size,investigations.length)

// Compare the observed rotation to a fourth-order Runge-Kutta solution of
// theta'' = -sin(theta), scaled to the local gravity and length.
function angleAt(m,seconds){
 const h=(seconds%m.T)*Math.sqrt(m.g/m.length)/512
 let a=m.angle,v=0
 for(let i=0;i<512;i++){
  const f1=-Math.sin(a),v2=v+h*f1/2
  const f2=-Math.sin(a+h*v/2),v3=v+h*f2/2
  const f3=-Math.sin(a+h*v2/2),v4=v+h*f3
  const f4=-Math.sin(a+h*v3)
  a+=h*(v+2*v2+2*v3+v4)/6
  v+=h*(f1+2*f2+2*f3+f4)/6
 }
 return a
}

// Recover each lit segment from its physical position to test actual
// counts and clock digits even if playback leaps over a return event.
function verifyDisplay(display,m,t){
 const masks=[0,0,0,0,0,0],matrix=new T.Matrix4(),point=new T.Vector3()
 const centres=[-1.131,-.865,-.083,.183,.567,.833]
 let dot=0
 for(let i=0;i<display.count;i++){
  display.getMatrixAt(i,matrix)
  point.setFromMatrixPosition(matrix)
  if(Math.abs(point.x-.375)<1e-5){dot++;continue}
  const digit=centres.findIndex(x=>Math.abs(x-point.x)<.09)
  assert(digit>=0)
  const {x,y}=point
  const bit=y>.1?0:y<-.1?3:Math.abs(y)<.01?6:x<centres[digit]?(y>0?5:4):(y>0?1:2)
  masks[digit]|=1<<bit
 }
 assert.equal(dot,1)
 const actual=masks.map(mask=>[63,6,91,79,102,109,125,7,127,111].indexOf(mask)).join('')
 const count=Math.min(Math.floor(t/m.T+1e-9),m.n)
 const time=Math.round(100*Math.min(t,m.end))
 assert.equal(actual,String(count).padStart(2,'0')+String(time).padStart(4,'0'))
}

const box=o=>new T.Box3().setFromObject(o,true)
const pos=o=>o.getWorldPosition(new T.Vector3())
const point=new T.Vector3(),ray=new T.Raycaster()
function cameraAt(yaw,pitch){
 const camera=new T.PerspectiveCamera(2*Math.atan(5.7*1.068/32)/rad,9.3/5.7,.04,98)
 camera.position.set(16*Math.sin(yaw)*Math.cos(pitch),16*Math.sin(pitch),16*Math.cos(yaw)*Math.cos(pitch))
 camera.lookAt(0,0,0)
 camera.updateMatrixWorld()
 return camera
}
const front=cameraAt(0,0),defaultView=cameraAt(.12,.09)
function hit(root,camera,position){
 ray.setFromCamera(position.clone().project(camera),camera)
 return ray.intersectObjects(root.children,true)[0]?.object
}
function checkFrame(root){
 const bounds=box(root)
 for(const camera of [defaultView,front]){
  for(const x of ['min','max'])for(const y of ['min','max'])for(const z of ['min','max']){
   point.set(bounds[x].x,bounds[y].y,bounds[z].z).project(camera)
   assert(Math.abs(point.x)<1&&Math.abs(point.y)<1,'默认视口裁切器材')
  }
  for(const [index,slot] of lab.slots.entries()){
   const button=root.getObjectByName(slot.name)
   let obj=hit(root,camera,button.localToWorld(point.set(0,0,.08)))
   while(obj&&obj.userData.slot===undefined)obj=obj.parent
   assert.equal(obj?.userData.slot,index,slot.name)
  }
 }
}
function checkArcMounts(root,pivot,track){
 // Cast from both sides of the packed rail. The head, spacer and clamp
 // each expose one face to each ray. Both internal interfaces must meet.
 for(const height of [.747,track])for(const side of [-1,1]){
  const faces=(z,dz)=>{
   ray.set(point.set(pivot.x+side*.158+.009,pivot.y-height+.007,z),new T.Vector3(0,0,dz))
   return ray.intersectObjects(root.children,true).map(hit=>hit.point.z)
  }
  const back=faces(-.198,1),front=faces(-.121,-1)
  near(back[0],-.184)
  near(front[0],-.125)
  near(back[1],front[2])
  near(back[2],front[1])
  assert(back[2]>back[1]&&front[1]>front[2])
 }
}
function inspect(v){
 const {root,update,duration}=lab.create(v),m=reference(v),get=name=>root.getObjectByName(name)
 near(duration,Math.max(m[0].end,m[1].end))
 if(v===lab.presets[0].values)assert(duration>0)
 root.updateMatrixWorld()
 checkFrame(root)
 const top=box(get('台面')).max.y,posesToCheck=new Set([0,.13,.71,1.6,duration,duration*3])
 const lanes=[]
 for(const [i,side] of ['左','右'].entries()){
  const ref=m[i],arm=get(side+'摆'),bob=get(side+'球'),wire=get(side+'摆线')
  const track=get(side+'轨迹'),dial=get(side+'弧尺')
  let display
  get(side+'表').traverse(o=>{if(o.isInstancedMesh)display=o})
  for(const part of [arm,bob,wire,track,dial,display])assert.equal(Boolean(part),Boolean(ref.T))
  if(!ref.T)continue
  const p=pos(arm),length=2.65*ref.length,scale=box(dial)
  checkArcMounts(root,p,length+.32)
  assert(scale.min.y>top)
  // Check the real geometry of both arc endpoints, not a nominal angle.
  const attr=track.geometry.attributes.position
  let min=Infinity,max=-Infinity
  for(let j=0;j<attr.count;j++){
   point.fromBufferAttribute(attr,j).applyMatrix4(track.matrixWorld).sub(p)
   const a=Math.atan2(point.x,-point.y)
   min=Math.min(min,a);max=Math.max(max,a)
   near(Math.abs(Math.hypot(point.x,point.y)-length-.32),.0295,3e-7)
  }
  near(min,-Math.abs(ref.angle));near(max,Math.abs(ref.angle))
  const local=wire.position.y,h=wire.geometry.parameters.height
  near(local-h/2,-length+.305)
  near(local+h/2,-.132)
  near(bob.position.y,-length)
  for(const f of [.125,.25,.398,.5,.75,.9999,1,1.00001,ref.n-.001,ref.n])posesToCheck.add(ref.T*f)
  lanes.push({arm,bob,display,ref,p,length,scale,i,track})
 }
 for(const time of [...posesToCheck,0]){
  update(time)
  root.updateMatrixWorld()
  const t=Math.min(duration,time)
  for(const {arm,bob,display,ref,p,length,scale,i,track} of lanes){
   const theta=angleAt(ref,t),center=pos(bob),delta=center.clone().sub(p)
   near(arm.rotation.z,theta,3e-7)
   near(delta.x,length*Math.sin(theta),7e-7)
   near(delta.y,-length*Math.cos(theta),7e-7)
   near(delta.z,0)
   near(delta.length(),length)
   // The bounding sphere of the moving bob and collar clears the
   // measuring scales, deck, end posts and the opposite lane.
   assert(center.y-.305>top)
   assert(center.z-.305>scale.max.z)
   assert(Math.abs(center.x)>.305)
   assert(center.z-.305>-.286+.187)
   verifyDisplay(display,ref,t)
   if(!t||time===duration){
    let o=hit(root,defaultView,center)
    while(o&&o.userData.slot===undefined)o=o.parent
    assert.equal(o?.userData.slot,i?4:0)
    // The visible sweep is much shorter than a bob diameter at 5°.
    // Sample the actual band through the lens from both supported views.
    for(const camera of [front,defaultView]){
     let visible=0
     for(const f of [-.65,.65,-.42,.42,-.25,.25]){
      const angle=f*ref.angle
      const mark=point.set((length+.32)*Math.sin(angle),-(length+.32)*Math.cos(angle),-.003)
      if(hit(root,camera,track.localToWorld(mark))===track)visible++
      if(visible>=2)break
     }
     assert(visible>=2,'球体遮挡彩色弧尺 '+v.join())
    }
   }
  }
  poses++
 }
 dispose(root)
}
for(const values of layouts.values())inspect(values)
console.log('单摆与计时通过 · '+cases+' 种搭配 · '+layouts.size+' 套装配 · '+poses+' 次摆角、双表与间隙校验 · '+investigations.length+' 项探究')
