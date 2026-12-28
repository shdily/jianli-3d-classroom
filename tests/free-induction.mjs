import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,measure} from '../src/free/induction.js'
import {dispose} from '../src/primitives.js'
import {Museum,visibleLineage} from '../src/museum.js'

const near=(a,b,tol=3e-7)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
const round=x=>Math.round(1000*x)/1000
const tau=Math.PI*2,frequency=[25,50,100],resistance=[Infinity,6,12,24,48]
const numeric=i=>lab.slots[i].options.map(s=>parseFloat(s)||0)
assert.deepEqual(numeric(0),[0,50,100,150,200])
assert.deepEqual(numeric(1),numeric(0))
assert.deepEqual(numeric(2),[3,6,9,12])
assert.deepEqual(numeric(3),[0,6,12,24,48])
assert.deepEqual(numeric(4),frequency)
assert.deepEqual(lab.slots[5].options,['断开','接通'])
assert.equal(lab.clockScale,.01)

// Independent source-side calculation via the reflected resistance.
// Integrate over a full cycle to recover both RMS values and real power.
function reference([p,s,v,r,h,on]){
 const reflected=resistance[r]*(p/s)**2
 const U1=on?3*(v+1):0,I1=U1/reflected
 const U2=U1*s/p,I2=I1*p/s,f=frequency[h]
 const peak=U1/(Math.SQRT2*Math.PI*50*p*f)
 return {U1,U2,I1,I2,f,peak,power:U1*I1}
}
let idle=0,live=0,off=0,unloaded=0,frames=0,picks=0
const layouts=new Map()
const add=v=>layouts.set(v.join(),v)
for(let p=0;p<5;p++)for(let s=0;s<5;s++)for(let v=0;v<4;v++)for(let r=0;r<5;r++){
 for(let h=0;h<3;h++)for(const on of [0,1]){
  const values=[p,s,v,r,h,on],{readings,headline}=lab.solve(values)
  const m=measure(values)
  assert.deepEqual(readings.map(r=>r[0]),['副边电压','原边电流','副边电流','输出功率'])
  assert.deepEqual([m.n1,m.n2,m.R,m.f],[50*p,50*s,resistance[r],frequency[h]])
  if(!p||!s){
   assert.equal(headline,'待装配')
   assert(readings.every(r=>r[1]==='—'))
   assert(!m.live&&m.duration===0)
   idle++
   continue
  }
  const q=reference(values)
  for(const key of ['U1','U2','I1','I2','power'])near(m[key],q[key])
  near(m.peakFlux,q.peak,1e-14)
  assert.deepEqual(readings.map(r=>r[1]),[
   round(q.U2)+' V',round(q.I1)+' A',round(q.I2)+' A',round(q.power)+' W'
  ],values.join())
  if(!on){
   assert.equal(m.duration,0)
   assert.match(headline,/断开/)
   off++
   continue
  }
  assert(m.live&&m.duration===8)
  assert(headline.includes(p>s?'降压':p<s?'升压':'等压'))
  if(!r){assert(m.U2>0&&m.I1===0&&m.I2===0&&m.power===0);unloaded++}
  const sums=[0,0,0,0,0]
  for(let j=0;j<16;j++){
   const t=j/(16*q.f)
   const {u1,u2,i1,i2,flux}=measure(values,t)
   const dt=1e-8
   const slope=(measure(values,t+dt).flux-measure(values,t-dt).flux)/(2*dt)
   near(flux,q.peak*Math.sin(tau*j/16),1e-12)
   near(50*p*slope,u1)
   near(50*s*slope,u2)
   near(i1*p,i2*s)
   near(u1*i1,u2*i2)
   near(i2,u2/resistance[r])
   for(const [i,z] of [u1*u1,u2*u2,i1*i1,i2*i2,u2*i2].entries())sums[i]+=z/16
  }
  for(const [i,z] of [q.U1,q.U2,q.I1,q.I2,q.power].entries())near(i===4?sums[i]:Math.sqrt(sums[i]),z)
  live++
  if(v===(p+s)%4&&h===(p+s)%3&&r===(p+2*s)%5)add(values)
 }
}
assert.deepEqual([idle,off,live,unloaded],[1080,960,960,192])
for(const {values} of lab.presets)add(values)
for(const v of [[4,4,3,4,2,0],[0,2,1,2,1,1],[4,0,2,1,1,1],[1,4,3,1,0,1],[4,1,0,4,2,1]])add(v)

const cameras=[new T.PerspectiveCamera(30,1.6,.04,98),new T.OrthographicCamera(-1,1,1,-1,.04,98)]
for(const [i,camera] of cameras.entries()){
 Museum.prototype.aim.call({camera,yaw:i?0:.14,pitch:i?0:.13,lab:true,distance:16,
  focus:new T.Vector3(),scale:1,config:{width:9.3,height:5.7},dimensions:[960,600]})
}
const world=node=>node.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
function pick(root,target,slot,value,drag=false){
 for(const camera of cameras){
  const p=target.clone().project(camera),ray=new T.Raycaster()
  assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1)
  ray.setFromCamera(p,camera)
  let o=ray.intersectObject(root,true).find(h=>visibleLineage(h.object))?.object
  while(o&&o.userData.slot===undefined)o=o.parent
  assert.equal(o?.userData.slot,slot,'槽位 '+slot+' 选中 '+o?.name)
  assert.equal(o.userData.value,value,o.name)
  assert.equal(!!o.userData.slide,drag,o.name)
  picks++
 }
}

function winding(root,v,slot){
 const get=name=>root.getObjectByName(name),primary=!slot
 const label=primary?'原线圈':'副线圈',side=primary?-1:1
 pick(root,world(get(label+'匝数')),slot)
 const coil=get(label)
 assert.equal(!!coil,!!v[slot])
 if(!coil)return
 const {path,radius,tubularSegments,radialSegments}=coil.geometry.parameters
 const vertices=coil.geometry.attributes.position
 const first=24/tubularSegments,turns=2*v[slot]
 const point=t=>path.getPointAt(first+(1-2*first)*t)
 pick(root,coil.localToWorld(point(.25/turns)),slot)
 // Check complete terminal rings, including flat tangencies. The coil
 // may not leave gaps or enter even the back side of either stud.
 for(const end of [0,1]){
  const post=bounds(get((primary?'原边':'副边')+(end?'下':'上')+'接线柱'))
  for(let j=0;j<=radialSegments;j++){
   const i=end*tubularSegments*(radialSegments+1)+j
   const p=coil.localToWorld(new T.Vector3().fromBufferAttribute(vertices,i))
   near(p.x,primary?post.max.x:post.min.x)
   for(const dir of ['y','z'])assert(p[dir]>post.min[dir]&&p[dir]<post.max[dir])
  }
 }
 const former=bounds(get(label+'骨架')),rim=bounds(get(label+'上挡板'))
 const bore=(former.max.x-former.min.x)/2,flange=(rim.max.x-rim.min.x)/2
 near(former.max.y,rim.min.y)
 const middle=world(coil)
 for(let j=0;j<=tubularSegments*4;j++){
  const p=path.getPointAt(j/(tubularSegments*4))
  const d=Math.hypot(p.x,p.z),y=Math.abs(p.y)
  assert(d-radius>bore)
  assert(Math.hypot(Math.max(d-flange,0),Math.max(rim.min.y-middle.y-y,0,middle.y+y-rim.max.y))>radius)
 }
 for(let j=0;j<=48*turns;j++){
  const p=point(j/(48*turns)),angle=tau*j/48
  near(p.x,side*.402*Math.cos(angle))
  near(p.z,.402*Math.sin(angle))
  near(p.y,.826*(1-2*j/(48*turns)))
  // Compare north/south winding hands and neighbouring-turn clearance.
  if(j+48<=48*turns)assert(p.distanceTo(point((j+48)/(48*turns)))>2*radius)
 }
}

function sourceEmblem(source){
 const mark=source.getObjectByName('交流电源标志')
 const body=source.getObjectByName('交流电源'),center=world(body)
 // Probe the circular panel off the sine stroke, including in the
 // unpowered state when the steel parts share a material.
 const ray=new T.Raycaster(center.clone().add(new T.Vector3(.14,0,1)),new T.Vector3(0,0,-1))
 const hit=ray.intersectObject(source,true)[0]
 assert(hit&&hit.object!==mark&&hit.point.z>bounds(body).max.z)
 near(bounds(mark).min.z,hit.point.z)
 near(bounds(mark).max.z-hit.point.z,.042)
 const {index,attributes:{position}}=mark.geometry,edges=new Map()
 let contact=0
 for(let j=0;j<(index?.count??position.count);j+=3){
  const p=[0,1,2].map(i=>new T.Vector3().fromBufferAttribute(position,index?index.getX(j+i):j+i).applyMatrix4(mark.matrixWorld))
  if(p.every(v=>Math.abs(v.z-hit.point.z)<1e-6))contact+=new T.Triangle(...p).getArea()
  for(let i=0;i<3;i++){
   const key=[p[i],p[(i+1)%3]].map(v=>v.toArray().join(',')).sort().join('|')
   edges.set(key,(edges.get(key)??0)+1)
  }
 }
 assert(contact>.013,'交流电源标志缺少平贴底面')
 for(const n of edges.values())assert.equal(n,2,'交流电源标志有敞口或重叠面')
}

function inspect(v){
 const {root,stops,update,duration}=lab.create(v)
 const get=name=>root.getObjectByName(name)
 const box=name=>bounds(get(name))
 const m=measure(v)
 root.updateMatrixWorld(true)
 assert.equal(duration,m.live?8:0)
 const power=box('电源开关'),load=box('负载电阻'),bar=box('原边电压'),screen=box('示波器外壳')
 for(const part of [power,load,bar])near(part.min.z,screen.min.z)
 assert(power.min.y>bar.max.y&&load.min.y>bar.max.y)
 assert(load.max.x<screen.min.x&&bar.max.x<screen.min.x)
 assert(box('铁芯').min.y>bar.max.y)
 for(let i=-4;i<4;i++)near(box('叠片'+i).max.z,box('叠片'+(i+1)).min.z)
 assert.equal(stops.length,4)
 near(world(get('调压手柄')).distanceTo(stops[v[2]]),0)
 pick(root,stops[v[2]],2,undefined,true)
 for(let i=0;i<4;i++){
  near(stops[i].x-stops[0].x,i*(stops[1].x-stops[0].x))
  pick(root,world(get('电压档'+(i+1)*3)),2,i)
 }
 for(const [i,f] of frequency.entries())pick(root,world(get('频率档'+f)),4,i)
 pick(root,world(get('闸刀')),5,1-v[5])
 pick(root,world(get('负载电阻')),3)
 if(v[3]){
  near(box('上引线').max.y,box('副边上接线柱').min.y)
  near(box('下引线').min.y,box('副边下接线柱').max.y)
 }else assert(!get('上引线')&&!get('下引线')&&!get('负载电阻体'))
 const blade=get('闸刀')
 sourceEmblem(get('电源开关'))
 near(box('开关支座').max.z,box('导电片').min.z)
 near(box('静触点').max.z,box('导电片').min.z)
 assert.equal(blade.rotation.z===0,m.live)
 if(!m.live)for(const x of [0,.191]){
  const p=box('静触点').min.clone()
  p.x+=x
  assert(blade.worldToLocal(p).x>.137/2)
 }
 winding(root,v,0)
 winding(root,v,1)
 const channels=[['原边电压','u1','V'],['副边电压','u2','V'],['磁通','flux','mWb']]
 const ctx=name=>get(name).material.map.image.getContext('2d')
 const scale=key=>key==='flux'?m.peakFlux:Math.SQRT2*Math.max(m.U1,m.U2)
 for(const [name,key] of channels){
  const canvas=get(name+'波形').material.map.image
  const {lines}=ctx(name+'波形')
  assert.equal(lines.length,m.assembled?2:1)
  if(!m.assembled)continue
  const graph=lines.at(-1)
  assert.equal(graph.length,481)
  for(const [j,[x,y]] of graph.entries()){
   const q=measure(v,j/6000)
   near((x/canvas.width-.5)*2.28,2.22*(j/480-.5))
   near((.5-y/canvas.height)*.664,m.live?.303*q[key]/scale(key):0)
  }
 }
 for(const time of [-1,0,.25,.5,.75,1,2,3,4.7,6,8,15,.02,0]){
  update(time)
  root.updateMatrixWorld(true)
  const t=Math.min(Math.max(time,0),duration)/100,q=measure(v,t)
  for(const [name,key,unit] of channels){
   const dot=get(name+'点')
   assert.equal(dot.visible,m.live)
   near(dot.position.x,2.22*(t/.08-.5))
   near(get(name+'游标').position.x,dot.position.x)
   near(dot.position.y,m.live?.303*q[key]/scale(key):0)
   const n=m.assembled?round(q[key]*(key==='flux'?1000:1)):'—'
   assert.equal(ctx(name+'瞬时值').labels[1],n+' '+unit)
  }
  for(const s of [-1,1]){
   const end=s>0?'上':'下'
   for(const [name,value] of [[end+'磁通',q.flux],['原边'+end+'电流',q.i1],['副边'+end+'电流',q.i2]]){
    const arrow=get(name+'箭头')
    assert.equal(arrow.visible,value!==0)
    if(arrow.visible)near(Math.cos(arrow.rotation.z),s*Math.sign(value))
   }
  }
  frames++
 }
 dispose(root)
}
globalThis.document={createElement(){
 const c={labels:[],lines:[],clearRect(){this.labels=[]},fillText(s){this.labels.push(s)},
  beginPath(){this.lines.push([])},lineTo(x,y){this.lines.at(-1).push([x,y])},
  moveTo(x,y){this.lineTo(x,y)},stroke(){}}
 return {getContext:()=>c}
}}
try{for(const v of layouts.values())inspect(v)}finally{delete globalThis.document}
console.log('理想变压器通过',idle,'组未装配、',off,'组断电、',live,'组接通（含',unloaded,
 '组空载）、',layouts.size,'套模型、',frames,'帧波形相位及',picks,'次点选。')
