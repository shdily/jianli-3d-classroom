import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/hydraulic.js'
import {dispose} from '../src/primitives.js'
import {Museum} from '../src/museum.js'

const near=(a,b,tol=3e-7)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
const pos=o=>o.getWorldPosition(new T.Vector3())
const box=o=>new T.Box3().setFromObject(o,true)
const width=b=>b.max.x-b.min.x
const height=b=>b.max.y-b.min.y
const inputs=[0,3,4,6],outputs=[0,4,6,8,12],loads=[0,48,96,144,192],strokes=[2,4,6,8],speeds=[1,2,4]
const format=(v,unit)=>Number(v.toFixed(3))+' '+unit
assert.equal(lab.clockScale,1)
assert.deepEqual(lab.slots.map(({options})=>options.map(v=>parseFloat(v)||0)),[inputs,outputs,loads,strokes,speeds])
assert.deepEqual(lab.presets.at(-1),{name:'空台',values:[0,0,0,0,0]})

// Independent SI calculation. Start from the load, use the input volume
// flow for speed and recover the driving force from output work.
function reference([i,j,k,l,m]){
 const a=inputs[i]*1e-4,b=outputs[j]*1e-4,w=loads[k],x=strokes[l]/100,v=speeds[m]/100
 if(!a||!b)return {a,b,time:0,w:0}
 const time=x/v,q=a*v,rise=q*time/b,work=w*rise,f=work/x
 return {a,b,w,f,x,v,rise,time,work,p:w/b/1000}
}
let idle=0,moving=0,unloaded=0,frames=0,picks=0
const models=new Map()
const remember=v=>models.set(v.join(),v)
for(const {values} of lab.presets)remember(values)
for(let i=0;i<4;i++)for(let j=0;j<5;j++)for(let k=0;k<5;k++){
 for(let l=0;l<4;l++)for(let m=0;m<3;m++){
  const values=[i,j,k,l,m]
  const {a,b,w,f,x,rise,time,work,p}=reference(values)
  const {readings,headline,detail}=lab.solve(values)
  if(!time){
   idle++
   assert.equal(headline,'待装配')
   if(!i)assert(detail.includes('输入活塞'))
   if(!j)assert(detail.includes('输出活塞'))
   assert.deepEqual(readings.map(r=>r[1]),Array(4).fill('—'))
   if(k===4&&!l&&!m)remember(values)
   continue
  }
  moving++
  if(!w)unloaded++
  assert.deepEqual(readings,[
   ['液体压强',format(p,'kPa')],['下压力',format(f,'N')],
   ['上升高度',format(rise*100,'cm')],['提升用时',format(time,'s')]
  ],values.join())
  assert(headline.includes(!w?'空载':a===b?'相等':a<b?'省力':'费力'))
  for(const part of ['排液体积 '+format(b*rise*1e6,'cm³'),'以 '+format(100*rise/time,'cm/s'),
   '托力为 '+format(w,'N'),'输入功 '+format(work,'J'),'输出功 '+format(work,'J'),'功率 '+format(work/time,'W')]){
   assert(detail.includes(part),values.join()+' 缺少 '+part)
  }
  near(x*f,work)
  near(f/a,p*1000)
  if(l===(k?3:k+i+j)%4&&m===(i+j+k)%3)remember(values)
 }
}
assert.deepEqual([idle,moving,unloaded],[480,720,144])

const cameras=[new T.PerspectiveCamera(30,1.6,.04,98),new T.OrthographicCamera(-1,1,1,-1,.04,98)]
for(const [i,camera] of cameras.entries()){
 Museum.prototype.aim.call({camera,yaw:i?0:.12,pitch:i?0:.11,lab:true,distance:16,scale:1,
  focus:new T.Vector3(),config:{width:9.3,height:5.7},dimensions:[960,600]})
}
const ray=new T.Raycaster()
function pick(root,point,slot,value,drag=false){
 for(const camera of cameras){
  const p=point.clone().project(camera)
  assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1)
  ray.setFromCamera(p,camera)
  let o=ray.intersectObjects(root.children,true)[0]?.object
  while(o&&o.userData.slot===undefined)o=o.parent
  assert.equal(o?.userData.slot,slot,'选中器材 '+o?.name)
  if(value!==undefined)assert.equal(o.userData.value,value)
  if(drag)assert(o.userData.slide)
  picks++
 }
}
function bore(mesh){
 const vertices=mesh.geometry.attributes.position
 let result=Infinity
 for(let i=0;i<vertices.count;i++)result=Math.min(result,Math.hypot(vertices.getX(i),vertices.getZ(i)))
 return result
}
function checkGaugeMount(panel){
 const housing=panel.getObjectByName('表壳'),parts=panel.children.filter(o=>o!==housing)
 const up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0)
 // Probe both sides of each joint. The rear edge of the post extends
 // beyond the case and needs a bearing face there as well.
 for(const x of [-.759,.759])for(const z of [-.302,-.428,-.485,-.51,-.531,-.552]){
  ray.set(new T.Vector3(x,-1.11,z),down)
  const contact=ray.intersectObjects(parts)
  const top=contact[0],post=contact.find(h=>h.object!==top.object)
  ray.set(new T.Vector3(x,-1.56,z),up)
  const seat=ray.intersectObjects(parts)[0]
  assert(post&&seat)
  near(seat.point.y,post.point.y)
  assert(top.point.y>seat.point.y)
  if(z>-.532)near(top.point.y,ray.intersectObject(housing)[0].point.y)
 }
}
for(const values of models.values()){
 const {root,duration,update,stops}=lab.create(values)
 const {a,b,w,f,rise,p,time,v,x}=reference(values)
 const get=name=>root.getObjectByName(name)
 const bounds=name=>box(get(name))
 root.updateMatrixWorld(true)
 checkGaugeMount(get('仪表'))
 near(duration,time)
 for(const [index,slot] of lab.slots.entries())pick(root,pos(get(slot.name)),index)
 for(const [index,side] of [[4,'左'],[2,'右']]){
  for(const j of lab.slots[index].options.keys())pick(root,pos(get(side+'按钮'+j)),index,j)
 }
 near(pos(get('行程手柄')).distanceTo(stops[values[3]]),0)
 pick(root,stops[values[3]],3,undefined,true)
 const step=pos(get('右刻1')).y-pos(get('右刻0')).y
 for(const [j,stop] of stops.entries())near(pos(get('左刻0')).y-stop.y,step*strokes[j])
 const deck=bounds('底座'),connection=bounds('连通管')
 assert(connection.min.y>deck.max.y)
 assert.equal(!!get('管内液体'),!!time)
 assert.equal(!!get('表针'),!!time)
 if(time)near(420-get('表针').rotation.z*360/Math.PI,p)
 for(const [j,value] of [f,w].entries()){
  const range=bounds('力量程'+j),bar=get('力条'+j)
  assert.equal(!!bar,!!value)
  if(bar){
   const rect=box(bar)
   near(rect.min.x,range.min.x)
   near(rect.min.z,range.max.z)
   near(300*width(rect)/width(range),value,3e-5)
  }
 }
 for(const [index,side] of ['左','右'].entries()){
  const area=index?b:a,flange=bounds(side+'法兰')
  near(flange.min.y,connection.max.y)
  assert.equal(!!get(side+'活塞'),!!area)
  assert.equal(!!get(side+'液柱'),!!time)
  for(let j=0;j<=(index?12:8);j++){
   near(pos(get(side+'刻'+j)).y-pos(get(side+'刻0')).y,j*step*(index?1:-1))
  }
  if(!area)continue
  const wall=get(side+'缸壁'),r=bore(wall),rod=bounds(side+'杆')
  pick(root,pos(wall),index)
  near(box(wall).min.y,flange.max.y)
  near(box(wall).max.y,bounds(side+'导向盖').min.y)
  assert(width(rod)<2*bore(get(side+'导套')))
  assert(width(rod)<2*bore(get(side+'导向盖')))
  assert(width(bounds(side+'底面'))<2*r)
  if(time)near(width(bounds(side+'液柱'))/2,r)
  const head=bounds(side+'导向盖'),housing=bounds('表壳'),scale=bounds(side+'尺座')
  if(index)assert(head.max.x<scale.min.x&&head.min.x>housing.max.x)
  else assert(head.min.x>scale.max.x&&head.max.x<housing.min.x)
 }
 assert.equal(!!get('砝码0'),!!w)
 if(!time){dispose(root);continue}
 const r1=bore(get('左缸壁')),r2=bore(get('右缸壁'))
 near((r1/r2)**2,a/b,5e-7)
 const initial=[height(bounds('左液柱')),height(bounds('右液柱'))]
 const flowStart=pos(get('示踪点0')).x
 update(.001)
 const flowStep=pos(get('示踪点0')).x-flowStart,tube=height(bounds('管内液体'))/2
 near(flowStep*tube**2,r1**2*step*v*.1)
 for(const fraction of [-1,0,.125,.5,.8,1,2,.319,0]){
  update(time*fraction);root.updateMatrixWorld(true)
  const u=Math.min(1,Math.max(0,fraction))
  let volume=0
  for(const [j,side] of ['左','右'].entries()){
   const distance=(j?rise:-x)*100*u
   const rod=bounds(side+'杆'),piston=bounds(side+'底面'),liquid=bounds(side+'液柱')
   const plate=bounds(side+'平台'),pointer=get(side+'针')
   near(liquid.min.y,bounds(side+'法兰').max.y)
   near(liquid.max.y,piston.min.y)
   near((height(liquid)-initial[j])/step,distance)
   near((pos(pointer).y-pos(get(side+'刻0')).y)/step,distance)
   near(rod.min.y,bounds(side+'顶面').max.y)
   near(rod.max.y,plate.min.y)
   assert(bounds(side+'下轴肩').max.y<bounds(side+'导向盖').min.y)
   assert(bounds(side+'上轴肩').min.y>bounds(side+'导套').max.y)
   assert(plate.min.y>bounds(side+'导套').max.y)
   assert(box(pointer).min.z>bounds(side+'刻0').max.z)
   volume+=(height(liquid)-initial[j])*width(liquid)**2
   if(fraction===0||fraction===1)pick(root,pos(get(side+'平台')),j?2:4)
  }
  near(volume,0,6e-7)
  let y=bounds('右平台').max.y+.04
  for(let i=0;i<w/48;i++){
   const weight=bounds('砝码'+i)
   near(y,weight.min.y)
   y=weight.max.y
  }
  assert(!get('砝码'+w/48))
  assert(y<2.72)
  frames++
 }
 dispose(root)
}
console.log('液压升降台通过',idle,'组待装配、',moving,'组匀速（含',unloaded,'组空载）、',
 models.size,'套模型、',frames,'帧体积与间隙、',picks,'次点选检查。')
