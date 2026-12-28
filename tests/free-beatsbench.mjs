import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,beats,tones} from '../src/free/beatsbench.js'
import {Museum} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const frequencies=[96,98,99,100,101,102,103,104,106,108]
const amp=[0,.25,.5,.75,1],phase=[0,45,90,135,180,225,270,315]
const sizes=[10,10,5,5,8,8],tau=2*Math.PI
const near=(x,y,tol=1e-9)=>assert(Math.abs(x-y)<tol,x+' ≠ '+y)
const display=n=>String(+n.toFixed(4))
assert.deepEqual(lab.slots.map(s=>s.options.length),sizes)
assert.equal(lab.clockScale,.05)
assert.equal(lab.tones,tones)
assert.equal(typeof lab.setupListening,'function')
for(const [i,s] of lab.slots.entries()){
 assert.deepEqual(s.options.map(parseFloat),i<2?frequencies:i<4?amp:phase)
}
assert.deepEqual(lab.presets[0].values,[3,7,4,4,0,0])
assert.deepEqual(lab.solve(lab.presets[0].values).readings,[
 ['拍频','4 Hz'],['拍周期','0.25 s'],['包络峰值','2'],['包络谷值','0']
])

// Reconstruct the envelope from the real and imaginary parts of the two
// phasors, independently of the half-angle expression used by the scope.
function point(v,t){
 const p=tau*(frequencies[v[0]]*t+v[4]/8),q=tau*(frequencies[v[1]]*t+v[5]/8)
 const a=amp[v[2]]*Math.sin(p),b=amp[v[3]]*Math.sin(q)
 const real=amp[v[2]]*Math.cos(p)+amp[v[3]]*Math.cos(q)
 return {a,b,sum:a+b,envelope:Math.hypot(real,a+b)}
}

const count=sizes.reduce((a,b)=>a*b,1)
let silent=0,constant=0,varying=0
for(let i=0;i<count;i++){
 let index=i
 const v=sizes.map(n=>{const j=index%n;index=Math.floor(index/n);return j})
 const m=beats(v),result=lab.solve(v)
 const [a,b]=lab.tones(v)
 assert.equal(m.a.frequency,frequencies[v[0]]);assert.equal(m.b.frequency,frequencies[v[1]])
 near(a.phase,v[4]*tau/8);near(b.phase,v[5]*tau/8)
 assert.equal(a.amplitude,amp[v[2]]);assert.equal(b.amplitude,amp[v[3]])
 const delta=frequencies[v[1]]-frequencies[v[0]]
 const rate=v[2]*v[3]?Math.abs(delta):0
 assert.equal(m.beat,rate)
 assert.equal(m.period,rate?1/rate:null)
 const start=point(v,0).envelope
 const hi=rate?a.amplitude+b.amplitude:start
 const lo=rate?Math.abs(a.amplitude-b.amplitude):start
 near(m.high,hi);near(m.low,lo)
 assert.equal(result.readings[0][1],rate?rate+' Hz':'—')
 assert.equal(result.readings[1][1],rate?display(1/rate)+' s':'—')
 assert.equal(result.readings[2][1],display(hi))
 assert.equal(result.readings[3][1],display(lo))
 assert(result.headline&&result.detail)
 if(rate){
  varying++
  const relative=(v[5]-v[4])/8
  const peak=(1-relative)/delta,trough=(1.5-relative)/delta
  near(m.sample(peak-Math.floor(peak)).envelope,hi)
  near(m.sample(trough-Math.floor(trough)).envelope,lo)
  near(m.envelope(.037+1/rate),m.envelope(.037))
 }else if(hi<1e-10)silent++
 else constant++
 for(const t of [0,.0137,.8391]){
  const expected=point(v,t),actual=m.sample(t)
  near(actual.a,expected.a);near(actual.b,expected.b)
  near(actual.sum,expected.sum);near(actual.envelope,expected.envelope)
  assert(Math.abs(actual.sum)<=actual.envelope+1e-10)
  assert(actual.envelope<=hi+1e-10&&actual.envelope>=lo-1e-10)
 }
}
assert.equal(count,160000)
assert.equal(varying,10*9*4*4*8*8)
assert.equal(silent,10*10*8*8+10*4*8)

const pos=obj=>obj.getWorldPosition(new T.Vector3())
const bounds=obj=>new T.Box3().setFromObject(obj,true)
const cameras=[new T.OrthographicCamera(-1,1,1,-1,.04,98),new T.PerspectiveCamera(30,1.6,.04,98)]
for(const [i,camera] of cameras.entries()){
 Museum.prototype.aim.call({camera,dimensions:[960,600],yaw:i*.09,pitch:i*.12,lab:true,
  distance:16,focus:new T.Vector3(),scale:1,config:{width:9.3,height:5.7}})
}
const ray=new T.Raycaster()
let picks=0,frames=0,coordinates=0
function pick(root,point,slot,value,slide=false){
 for(const camera of cameras){
  const p=point.clone().project(camera)
  assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1)
  ray.setFromCamera(p,camera)
  let obj=ray.intersectObjects(root.children,true)[0]?.object
  while(obj&&obj.userData.slot===undefined)obj=obj.parent
  assert.equal(obj?.userData.slot,slot,'触控目标 '+obj?.name)
  if(value!==undefined)assert.equal(obj.userData.value,value)
  if(slide)assert(obj.userData.slide)
  picks++
 }
}

function assembly(root,get,values,stops){
 const body=bounds(get('机壳')),face=bounds(get('前面板'))
 const plot=bounds(get('屏幕底板')),bank=bounds(get('信号源')),rail=bounds(get('滑轨底板'))
 const handle=bounds(get('调频手柄'))
 const contact=(x,y)=>near(x,y,3e-7)
 contact(body.max.z,face.min.z)
 contact(face.max.z,plot.min.z);contact(face.max.z,bank.min.z);contact(face.max.z,rail.min.z)
 contact(body.min.z,bounds(get('后面板')).max.z)
 contact(body.max.y,bounds(get('提手')).min.y)
 for(const foot of root.getObjectsByProperty('name','机脚'))contact(body.min.y,bounds(foot).max.y)
 // A matching box height can still leave gaps where the chassis rolls
 // into the front or back wall. Sample the full flat top of each plate.
 for(const foot of root.getObjectsByProperty('name','机脚')){
  for(const x of [-.35,0,.35])for(const z of [-.165,0,.165]){
   const ray=dy=>new T.Raycaster(pos(foot).add(new T.Vector3(x,-dy*.07,z)),new T.Vector3(0,dy,0))
   const bottom=ray(1).intersectObject(get('机壳'))[0]
   const plate=ray(-1).intersectObject(foot)[0]
   assert(bottom&&plate,'机脚安装面应完全落在机壳下方')
   contact(bottom.point.y,plate.point.y)
  }
 }
 contact(body.min.x,bounds(get('左护套')).max.x)
 contact(body.max.x,bounds(get('右护套')).min.x)
 assert(plot.max.x<bank.min.x)
 assert(rail.max.y<Math.min(plot.min.y,bank.min.y))
 contact(rail.max.z,bounds(get('槽')).min.z)
 contact(bounds(get('槽')).max.z,bounds(get('轨')).min.z)
 contact(bounds(get('轨')).max.z,handle.min.z)
 assert(handle.max.y<plot.min.y&&handle.min.y>rail.min.y)
 const dials=[]
 for(const [i,slot] of lab.slots.entries()){
  const dial=get(slot.name),p=pos(dial),b=bounds(dial)
  assert(!dials.some(other=>b.intersectsBox(other)),'旋钮互相遮挡')
  dials.push(b)
  const dot=pos(get('指示点'+i)).sub(p)
  const angle=(values[i]/(sizes[i]-1)-.5)*Math.PI*1.5
  near(Math.hypot(dot.x,dot.y),.207)
  near(dot.x,.207*Math.sin(angle));near(dot.y,.207*Math.cos(angle))
  pick(root,p,i,(values[i]+1)%sizes[i])
 }
 assert.equal(stops.length,frequencies.length)
 for(const [i,v] of stops.entries()){
  const mark=get('乙频档'+i)
  if(i)assert(v.x>stops[i-1].x)
  near(v.x,pos(mark).x);assert(bounds(mark).max.y<handle.min.y)
  pick(root,pos(mark),1,i)
 }
 near(pos(get('调频手柄')).distanceTo(stops[values[1]]),0)
 pick(root,stops[values[1]],1,undefined,true)
}

// Read the actual centerline of each strip. A trace translated to the
// wrong channel, a reversed time axis, or a stale update must all fail.
function verifyCurve(curve,at){
 const p=curve.geometry.attributes.position,n=p.count/2-1
 assert(n>=300)
 for(let i=0;i<=n;i++){
  const j=2*i
  const x=(p.getX(j)+p.getX(j+1))/2,y=(p.getY(j)+p.getY(j+1))/2
  near(x,-1.864+4.42*i/n,3e-7)
  near(y,at(i/n),3e-7)
  coordinates++
 }
}
const layouts=lab.presets.map(x=>x.values)
for(let i=0;i<10;i++)layouts.push([(i+1)%10,i,(i+2)%5,(i+1)%5,i%8,(i+4)%8])
layouts.push([9,0,4,4,1,7],[4,4,4,4,0,2],[3,7,0,3,4,5],[3,0,1,0,4,1])
const names=['甲波形','乙波形','叠加波形','上包络','下包络','一秒包络']
for(const v of layouts){
 const {root,update,duration,stops}=lab.create(v)
 root.updateMatrixWorld(true)
 const get=name=>root.getObjectByName(name)
 assert.equal(duration,v[2]||v[3]?20:0)
 assembly(root,get,v,stops)
 const scope=get('波形显示')
 const [a,b,sum,upper,lower,overview]=names.map(get)
 const layer=bounds(get('示波刻度'))
 const buffers=names.map(name=>get(name).geometry.attributes.position)
 verifyCurve(overview,u=>-1.492+.245*point(v,u).envelope)
 for(const t of [-.1,0,.001,.05,.125,.274,.5,.875,1,1.07,.25,0]){
  update(20*t)
  root.updateMatrixWorld(true)
  const now=duration?Math.min(1,Math.max(0,t)):0
  near(scope.userData.time,now)
  const sample=point(v,now)
  const read=u=>point(v,now+.05*u)
  verifyCurve(a,u=>1.181+.245*read(u).a)
  verifyCurve(b,u=>.562+.245*read(u).b)
  verifyCurve(sum,u=>-.336+.245*read(u).sum)
  verifyCurve(upper,u=>-.336+.245*read(u).envelope)
  verifyCurve(lower,u=>-.336-.245*read(u).envelope)
  const x=-1.864+4.42*now
  near(get('时间游标').position.x,x);near(get('包络游标').position.x,x)
  near(get('包络游标').position.y,-1.492+.245*sample.envelope)
  for(const [i,name] of names.entries()){
   const band=get(name),extent=bounds(band)
   assert.equal(band.geometry.attributes.position,buffers[i])
   assert(layer.max.z<extent.min.z)
   for(const axis of ['x','y'])assert(extent.min[axis]>layer.min[axis]&&extent.max[axis]<layer.max[axis])
   if(i<3){
    const cursor=get(name+'游标')
    near(cursor.position.x,-1.864)
    near(cursor.position.y,[1.181,.562,-.336][i]+.245*[sample.a,sample.b,sample.sum][i])
    assert(bounds(cursor).min.z>extent.max.z)
   }
  }
  assert(bounds(a).min.y>bounds(b).max.y)
  assert(bounds(b).min.y>bounds(upper).max.y)
  assert(bounds(lower).min.y>bounds(overview).max.y)
  assert(bounds(sum).min.z>bounds(upper).max.z)
  assert(bounds(upper).min.z>bounds(lower).max.z)
  assert(bounds(overview).max.z<bounds(get('时间游标')).min.z)
  assert(bounds(get('时间游标')).max.z<bounds(get('包络游标')).min.z)
  frames++
 }
 dispose(root)
}
console.log('双音拍频台通过',count,'组信号，含',varying,'组拍音、',constant,'组等包络、',silent,'组静音。',
 layouts.length,'套装配、',picks,'次点选、',frames,'帧回放、',coordinates,'个波形坐标。')
