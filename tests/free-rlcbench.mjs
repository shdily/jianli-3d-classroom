import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,measure} from '../src/free/rlcbench.js'
import {dispose} from '../src/primitives.js'
import {Museum,visibleLineage} from '../src/museum.js'

const near=(a,b,err=3e-7)=>assert(Math.abs(a-b)<err,a+' ≠ '+b)
const tau=Math.PI*2
const dials=[[0,10,20,40,80],[0,50,100,200,400],[0,10,20,40,80],[0,3,6,9,12],[100,125,200,250,400,500,625,800,1000]]
assert.deepEqual(lab.slots.map(s=>s.options.map(o=>parseFloat(o)||0)),dials)
assert.equal(lab.clockScale,undefined)
const first=lab.presets[0].values
assert(first[4]>0&&first[4]<8)
assert.deepEqual(lab.presets[1].values.slice(0,4),first.slice(0,4))
assert.deepEqual(lab.solve(first).readings,[['阻抗模','20 Ω'],['电流有效值','0.3 A'],['相位差','0°'],['有功功率','1.8 W']])
assert.equal(lab.solve([1,2,3,2,5]).readings[3][1],'3.6 W')

// Normalised frequency response and complex current components provide
// a check independent of the solver's reactance difference and atan2.
function reference(v){
 const [R,mH,uF,U,w]=v.map((n,i)=>dials[i][n])
 const L=mH/1e3,C=uF/1e6,f0=1/(tau*Math.sqrt(L*C)),Q=tau*f0*L/R
 const ratio=w/(tau*f0),x=Q*(ratio-1/ratio)
 const k=1/(1+x*x),parallel=U*k/R,quadrature=-parallel*x
 const I=Math.hypot(parallel,quadrature),Z=R/Math.sqrt(k)
 const phi=Math.asin(x*Math.sqrt(k))
 return {R,L,C,U,w,Z,I,phi,P:parallel*U,k,Q,f0}
}
let missing=0,idle=0,live=0,critical=0,frames=0,picks=0
const cases=new Map()
const add=v=>cases.set(v.join(),v)
for(let r=0;r<5;r++)for(let l=0;l<5;l++)for(let c=0;c<5;c++)for(let u=0;u<5;u++)for(let w=0;w<9;w++){
 const v=[r,l,c,u,w],m=measure(v),{headline,detail,readings}=lab.solve(v)
 if(!r||!l||!c){
  assert(!m.assembled&&m.duration===0)
  assert.equal(headline,'待装配')
  assert(readings.every(([,text])=>text==='—'))
  for(const [i,name] of ['电阻','电感','电容'].entries())if(!v[i])assert(detail.includes(name))
  missing++
  continue
 }
 const q=reference(v)
 for(const key of ['R','L','C','U','Z','I','phi','P','Q','f0'])near(m[key],q[key],1e-9)
 near(m.omega,q.w)
 near(m.f,q.w/tau)
 near(m.UR**2+(m.UL-m.UC)**2,q.U**2)
 near(m.P,m.U*m.I*Math.cos(m.phi))
 near(m.omega0/m.Q,q.R/q.L)
 assert(detail.includes('Q＝'+Math.round(1000*q.Q)/1000))
 const values=[q.Z,q.I,180*q.phi/Math.PI,q.P]
 for(const [j,[,text]] of readings.entries()){
  if(!u&&j===2){assert.equal(text,'—');continue}
  near(parseFloat(text),values[j],.000500001)
  assert(text.endsWith([' Ω',' A','°',' W'][j]))
 }
 if(!u){
  assert.equal(m.duration,0)
  assert.match(headline,/断开/)
  idle++
  continue
 }
 live++
 assert.equal(m.duration,8)
 if(Math.abs(q.phi)<1e-10){
  critical++
  assert.match(headline,/串联谐振/)
  assert.equal(m.phi,0)
  near(m.UL,m.Q*m.U)
  near(m.UC,m.Q*m.U)
 }else assert(headline.includes(q.phi>0?'感性':'容性'))
 for(const p of [0,.19,.5,.83,1]){
  const a=measure(v,p),theta=q.w*(tau/250)*p
  near(a.t,p*tau/250,1e-13)
  near(a.theta,theta,1e-12)
  near(a.i,Math.SQRT2*q.I*Math.cos(theta))
  near(a.u,Math.SQRT2*q.I*(q.R*Math.cos(theta)+(1/(q.w*q.C)-q.w*q.L)*Math.sin(theta)))
 }
 if(c===r&&u===l&&w===(l+2*r)%9)add(v)
}
assert.deepEqual([missing,idle,live],[2745,576,2304])
assert(critical>0)
for(const {values} of lab.presets)add(values)
for(const v of [[0,1,1,2,2],[1,0,2,3,1],[1,1,0,3,6],[4,4,4,0,7],[1,4,1,4,5],[4,1,4,4,0],[4,4,4,4,8]])add(v)

function camera(yaw,pitch,front=false){
 const camera=front?new T.OrthographicCamera(-1,1,1,-1,.04,98):new T.PerspectiveCamera(30,1.6,.04,98)
 Museum.prototype.aim.call({camera,yaw,pitch,focus:new T.Vector3(),distance:16,lab:true,
  dimensions:[960,600],scale:1,config:{width:9.3,height:5.7}})
 return camera
}
const views=[camera(.13,.13),camera(0,0,true)],above=camera(0,1.56)
const world=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
function pick(root,point,slot,value,drag=false,cameras=views){
 for(const camera of cameras){
  const p=point.clone().project(camera)
  assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1)
  const ray=new T.Raycaster()
  ray.setFromCamera(p,camera)
  let o=ray.intersectObject(root,true).find(h=>visibleLineage(h.object))?.object
  while(o&&o.userData.slot===undefined)o=o.parent
  assert.equal(o?.userData.slot,slot,'选中 '+o?.name+' 目标 '+slot)
  assert.equal(o.userData.value,value,o.name)
  assert.equal(!!o.userData.slide,drag,o.name)
  picks++
 }
}
function controls(root,get,v,stops){
 assert.equal(stops.length,9)
 const handle=get('slider-rlcbench-omega')
 near(world(handle).distanceTo(stops[v[4]]),0)
 near(bounds(handle).min.z,bounds(get('调频轨')).max.z)
 pick(root,stops[v[4]],4,undefined,true,[...views,above])
 for(const [j,stop] of stops.entries()){
  const button=get('调频键'+j)
  near(world(button).x,stop.x)
  near(stop.x-stops[0].x,.736*j)
  pick(root,world(button),4,j)
 }
 for(const [slot,s] of lab.slots.entries()){
  pick(root,world(get(s.name)),slot)
  if(slot<4)for(let i=0;i<5;i++)pick(root,world(get(s.name+'键'+i)),slot,i,false,[above])
 }
 for(const [slot,name] of ['电阻瓷体','电感绕组','电介质','电源机身'].entries()){
  const body=get(name)
  if(slot<3)assert.equal(!!body,!!v[slot])
  if(!body)continue
  const point=slot===1?body.localToWorld(body.geometry.parameters.path.getPointAt(.5)):world(body)
  pick(root,point,slot)
 }
}

function traceEnds(node){
 const {parameters,attributes:{position}}=node.geometry
 const {path,tubularSegments:n,radialSegments:sides}=parameters
 const vertex=i=>new T.Vector3().fromBufferAttribute(position,i)
 for(const end of [0,1]){
  const p=path.getPointAt(end),normal=path.getTangentAt(end).multiplyScalar(end?1:-1)
  const start=end*n*(sides+1)
  // Cast through each sector from just outside, not through the tube wall.
  for(let i=0;i<sides;i++){
   const mid=vertex(start+i).lerp(vertex(start+i+1),.5)
   const target=p.clone().lerp(mid,.64).addScaledVector(normal,.008)
   const ray=new T.Raycaster(node.localToWorld(target),normal.clone().negate(),0,.009)
   const hit=ray.intersectObject(node)[0]
   assert(hit&&hit.face.normal.dot(normal)>.999,'波形端面开口或背向 '+node.name)
   near(hit.distance,.008)
  }
 }
}
function sourceSeat(source){
 const sign=source.children.find(o=>o.geometry?.isTubeGeometry||o.geometry?.type==='TubeGeometry')
 traceEnds(sign)
 const disk=source.children.find(o=>o.geometry?.parameters.radiusTop===.218)
 const face=bounds(disk).max.z
 const {parameters:{tubularSegments:n,radialSegments:sides},attributes:{position}}=sign.geometry
 for(let i=0;i<=n;i++){
  const feet=[]
  for(let j=0;j<sides;j++){
   const p=sign.localToWorld(new T.Vector3().fromBufferAttribute(position,i*(sides+1)+j))
   assert(p.z>=face-1e-7)
   if(Math.abs(p.z-face)<1e-7)feet.push(p)
  }
  assert(feet.some(p=>feet.some(q=>p.distanceTo(q)>.024)),'交流源正弦标记没有贴合底面')
 }
}
function geometry(root,get,v,m){
 sourceSeat(get('交流源'))
 if(m.assembled)for(const channel of ['电压','电流'])traceEnds(get(channel+'波形'))
 const b=name=>bounds(get(name))
 const housing=b('仪表外壳'),center=b('响应表外壳'),base=b('底座'),back=b('背板')
 near(base.max.y,back.min.y)
 near(housing.min.z,back.max.z+.039)
 near(center.min.z,housing.min.z)
 assert(housing.min.x>b('电容器').max.x)
 assert(housing.min.y>base.max.y&&b('串联回路').min.y>base.max.y)
 for(const name of ['电阻器','电感器','电容器','交流源'])assert(!center.intersectsBox(b(name)))
 const terminal=(i,s)=>bounds(get('端子'+i+'-'+s).getObjectByName('铜座'))
 // Every end of the four bent leads lands on a flat terminal face.
 for(const sx of [-1,1])for(const sy of [-1,1]){
  const corner=b('弯导线'+sx+','+sy)
  const main=terminal(sy>0?0:1,sx),side=terminal(sx>0?2:3,sy)
  near(sx>0?corner.min.x:corner.max.x,sx>0?main.max.x:main.min.x)
  near(sy>0?corner.min.y:corner.max.y,sy>0?side.max.y:side.min.y)
  assert(corner.min.z>main.min.z&&corner.max.z<main.max.z)
 }
 for(const slot of [2,3]){
  const badge=b('标牌接头'+slot),low=b('引线'+slot+'-2')
  near(terminal(slot,-1).max.y,low.min.y)
  near(low.max.y,badge.min.y)
  if(slot===2&&!v[2]){assert(!get('引线2-3'));continue}
  const lead=b('引线'+slot+'-3'),top=b('引线'+slot+'-1')
  near(badge.max.y,lead.min.y)
  near(top.max.y,terminal(slot,1).min.y)
  if(slot===3){
   near(lead.max.y,b('电源机身').min.y)
   near(top.min.y,b('电源机身').max.y)
  }else{
   near(lead.max.y,b('电容极板-1').min.y)
   near(b('电容极板-1').max.y,b('电介质').min.y)
   near(b('电介质').max.y,b('电容极板1').min.y)
   near(top.min.y,b('电容极板1').max.y)
  }
 }
 if(v[0]){
  near(b('电阻引线-1').min.x,terminal(0,-1).max.x)
  near(b('电阻引线1').max.x,terminal(0,1).min.x)
 }
 if(v[1]){
  const coil=get('电感绕组'),g=coil.geometry
  const {radius,path,tubularSegments:n,radialSegments:sides}=g.parameters
  const a=terminal(1,-1),z=terminal(1,1)
  for(const end of [0,1])for(let j=0;j<=sides;j++){
   const p=new T.Vector3().fromBufferAttribute(g.attributes.position,end*n*(sides+1)+j)
   coil.localToWorld(p)
   near(p.x,end?z.min.x:a.max.x)
   assert(p.y>a.min.y&&p.y<a.max.y&&p.z>a.min.z&&p.z<a.max.z)
  }
  // Include both curved lead-ins in the nonlocal clearance check.
  const points=Array.from({length:n+1},(_,j)=>path.getPointAt(j/n))
  for(let i=0;i<n;i++)for(let j=i+24;j<=n;j++)
   assert(points[i].distanceToSquared(points[j])>(2*radius)**2)
  assert(b('电感绕组').min.y>b('电感 L').max.y)
 }
 assert.equal(!!get('当前功率点'),!!m.duration)
 if(m.duration){
  const dot=get('当前功率点'),pos=get('功率曲线').geometry.attributes.position
  near(dot.position.x,1.854*(m.omega/1600-.5))
  near((dot.position.y+.388)/.753,m.P*m.R/(m.U*m.U))
  near(dot.position.x,get('角频率游标').position.x)
  for(let j=0;j<=800;j++){
   const w=2*j,ratio=w?1/(1+(m.Q*(w/m.omega0-m.omega0/w))**2):0
   near(pos.getX(2*j+1),1.854*(w/1600-.5))
   near(pos.getY(2*j+1),-.388+.753*ratio)
  }
 }
 for(const cam of [...views,above]){
  const point=new T.Vector3()
  root.traverseVisible(o=>{
   if(!o.isMesh)return
   const pos=o.geometry.attributes.position
   for(let j=0;j<pos.count;j++){
    point.fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld).project(cam)
    assert(Math.max(Math.abs(point.x),Math.abs(point.y))<1,o.name+' 超出视野')
   }
  })
 }
}
function test(values){
 const {root,stops,update,duration}=lab.create(values),get=name=>root.getObjectByName(name)
 const m=measure(values)
 root.updateMatrixWorld(true)
 assert.equal(duration,m.duration)
 controls(root,get,values,stops)
 geometry(root,get,values,m)
 for(const p of [-.2,0,.0625,.125,.25,.375,.571,.75,.99,1,1.3,.125,0]){
  update(8*p)
  root.updateMatrixWorld(true)
  const frac=duration?Math.max(0,Math.min(1,p)):0,q=measure(values,frac)
  root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite),o.name))
  for(const [name,key,scale] of [['电压','u',q.U],['电流','i',q.I]]){
   const hand=get(name+'相量'),dot=get(name+'光点'),wave=get(name+'波形')
   assert.equal(!!wave,m.assembled)
   assert.equal(dot.visible,!!duration)
   assert.equal(hand.visible,!!duration)
   if(!duration)continue
   near(hand.rotation.z,q.theta+(key==='u'?q.phi:0))
   near(dot.position.x,2.63*(frac-.5))
   near(dot.position.x,get(name+'游标').position.x)
   near(dot.position.y/.246,Math.cos(hand.rotation.z))
   near(dot.position.y/.246,q[key]/(scale*Math.SQRT2))
   const point=wave.geometry.parameters.path.getPointAt(frac)
   near(point.x,dot.position.x);near(point.y,dot.position.y)
   assert(bounds(wave).max.z<bounds(dot).min.z)
  }
  if(duration)assert(bounds(get('电压指针')).max.z<bounds(get('电流指针')).min.z)
  for(const sx of [-1,1])for(const sy of [-1,1]){
   const arrow=get('电流方向'+sx+','+sy)
   assert.equal(arrow.visible,!!q.i)
   if(arrow.visible)near(Math.cos(arrow.rotation.z),sy*Math.sign(q.i))
  }
  frames++
 }
 dispose(root)
}
for(const values of cases.values())test(values)
console.log('串联谐振台通过',missing,'组缺件、',idle,'组断电、',live,'组通电（含',critical,'组谐振）、',
 cases.size,'套装置、',frames,'帧相量与波形、',picks,'次点选与拖动起点检查。')
