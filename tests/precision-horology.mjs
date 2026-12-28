import assert from 'node:assert/strict'
import * as T from 'three'
import {buildWatch} from '../src/horology-models.js'
import {makeKit,dispose} from '../src/primitives.js'

const tau=2*Math.PI
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const bounds=o=>new T.Box3().setFromObject(o,true)
const centre=o=>o.getWorldPosition(new T.Vector3())
const contact=(lower,upper)=>near(bounds(lower).max.z,bounds(upper).min.z)
const gear=o=>o.children.find(c=>c.userData.teeth)
let hinges=0,phases=0,minBore=1,minCheek=1,minFlank=1

// Use the widest (bevelled) outline from the mesh, excluding the windows.
function teeth(wheel){
 const g=gear(wheel),{teeth:n,pitchRadius:r}=g.userData
 const p=g.geometry.attributes.position,outer=new Map()
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),d=Math.hypot(x,y)
  if(p.getZ(i)===0&&d>r*(1-2.48/n))outer.set(Math.atan2(y,x),d)
 }
 assert.equal(outer.size,n*5)
 return (axis,sign)=>{
  const facing=[]
  for(const [a,d] of outer){
   const angle=a+wheel.rotation.z-axis
   const x=d*Math.cos(angle)-sign*r
   if(sign*x>-.08)facing.push([x,d*Math.sin(angle),Math.atan2(Math.sin(angle)*sign,Math.cos(angle)*sign)])
  }
  assert(facing.length>=5)
  return facing.sort((p,q)=>p[2]-q[2])
 }
}
function distance(a,b){
 for(const [x,y] of a)for(let i=1;i<b.length;i++){
  const [u,v]=b[i-1],dx=b[i][0]-u,dy=b[i][1]-v
  const t=Math.min(1,Math.max(0,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy)))
  minFlank=Math.min(minFlank,(x-u-t*dx)**2+(y-v-t*dy)**2)
 }
}

// The crown's local axis is the watch's +X. The stop must stay on the
// case even as the case is scaled and translated in the exploded view.
function crownSeats(part,get){
 const seat=(inner,outer)=>near(bounds(inner).max.x,bounds(outer).min.x)
 const stack=[part('中壳'),...['表冠后肩','表冠隔圈','表冠前肩','表冠垫圈','表冠轮体','表冠端圈','表冠镶口','表冠压边'].map(get)]
 for(let i=1;i<stack.length;i++)seat(stack[i-1],stack[i])
 seat(get('柄轴'),get('表冠轮体'))
 seat(get('表冠轮体'),get('表冠嵌座'))
 seat(get('表冠嵌座'),get('表冠弧面嵌件'))
}
function crownProfiles(part,get){
 const drum=get('表冠轮体'),ribs=get('表冠防滑纹')
 const inv=ribs.matrixWorld.clone().invert().multiply(drum.matrixWorld)
 const positions=drum.geometry.attributes.position,q=new T.Vector3(),mat=new T.Matrix4()
 ribs.geometry.computeBoundingBox()
 assert.equal(ribs.count,26)
 for(let i=0;i<ribs.count;i++){
  ribs.getMatrixAt(i,mat)
  mat.invert().multiply(inv)
  let outer=-Infinity
  for(let j=0;j<positions.count;j++)outer=Math.max(outer,q.fromBufferAttribute(positions,j).applyMatrix4(mat).x)
  near(outer,ribs.geometry.boundingBox.min.x)
 }
 const toCrown=part('表冠与柄轴').matrixWorld.clone().invert()
 function rings(name){
  const node=get(name),vertices=node.geometry.attributes.position
  const local=toCrown.clone().multiply(node.matrixWorld),byZ=new Map()
  for(let j=0;j<vertices.count;j++){
   q.fromBufferAttribute(vertices,j).applyMatrix4(local)
   const z=Math.round(q.z*1e6),radius=Math.hypot(q.x,q.y)
   byZ.set(z,Math.min(byZ.get(z)??Infinity,radius))
  }
  return byZ
 }
 const dome=rings('表冠弧面嵌件'),lip=rings('表冠压边')
 const clearances=[]
 for(const [z,r] of lip)if(dome.has(z))clearances.push(r-dome.get(z))
 assert.equal(clearances.length,3)
 clearances.forEach(gap=>near(gap,.0015))
 assert(Math.min(...rings('表冠镶口').values())*Math.cos(Math.PI/80)>Math.max(...dome.values())+.001)
 assert(Math.min(...rings('表冠端圈').values())*Math.cos(Math.PI/80)>get('表冠嵌座').geometry.parameters.radiusTop+.001)
}

// Measure real bevel throats and full swept wheels in the bridge frame,
// independently of which layer is currently being shown or lifted.
function bridgeMounts(part,split){
 function radii(mesh,axis){
  const toAxis=axis.matrixWorld.clone().invert().multiply(mesh.matrixWorld)
  const p=mesh.geometry.attributes.position,v=new T.Vector3()
  let inner=Infinity,outer=0
  for(let j=0;j<p.count;j++){
   v.fromBufferAttribute(p,j).applyMatrix4(toAxis)
   const r=Math.hypot(v.x,v.y)
   inner=Math.min(inner,r);outer=Math.max(outer,r)
  }
  return {inner,outer}
 }
 const wheels=['发条盒轮','摆轮','走时传动轮','走时从动轮','擒纵轮'].map(name=>{
  const g=part(name)
  return {axis:centre(g).setZ(0),radius:radii(g.children[0],g).outer}
 })
 const plate=part('主夹板').children[0]
 const bridges=['条盒夹板','摆夹板','走时轮夹板','传动轮夹板','擒纵轮夹板']
 for(const [i,name] of bridges.entries()){
  const cap=part(name),[body,,,washer,post]=cap.children
  const [,screw,pin,bearing]=cap.parent.children
  const [setting,jewel,pivot]=bearing.children
  const [seat,lip]=setting.children
  const throat=axis=>radii(body,axis).inner*Math.cos(Math.PI/48)
  const radius=radii(post,cap).outer,dowel=pin.children[0].geometry.parameters.radiusTop
  near(throat(bearing)-radii(seat,bearing).outer,.0003)
  near(throat(pin)-dowel,.001)
  const thread=radii(screw.children[3],screw).outer
  assert(thread<throat(cap)&&thread<radii(post,cap).inner*Math.cos(Math.PI/28))
  const ruby=radii(jewel.children[0],bearing)
  near(ruby.outer,radii(seat,bearing).inner)
  assert(ruby.inner*Math.cos(Math.PI/28)>radii(pivot.children[0],bearing).outer+.0015)
  contact(post,body);contact(body,washer);contact(washer,screw.children[1])
  contact(seat,lip);contact(body,lip)
  near(bounds(pin).max.z,bounds(body).max.z)
  if(split){
   assert(bounds(post).min.z>bounds(plate).max.z)
   continue
  }
  contact(plate,post);contact(plate,pin)
  near(centre(bearing).setZ(0).distanceTo(wheels[i].axis),0)
  for(const [axis,r] of [[cap,radius],[pin,dowel]]){
   const c=centre(axis).setZ(0)
   for(const wheel of wheels)assert(c.distanceTo(wheel.axis)>r+wheel.radius+.01,name+'侵入轮缘')
   // Cast onto the actual plate, avoiding false contacts across a window.
   const ray=new T.Raycaster()
   ray.layers.enableAll()
   for(let j=0;j<12;j++){
    ray.ray.origin.set(c.x+r*Math.cos(tau*j/12),c.y+r*Math.sin(tau*j/12),0)
    ray.ray.direction.set(0,0,-1)
    const hit=ray.intersectObject(plate,false)[0]
    assert(hit,name+'底部悬空')
    near(hit.point.z,bounds(post).min.z)
   }
  }
 }
}

function check(a,b){
 const k=makeKit(),engine=buildWatch(k,[a,b],0,true),{root}=k
 const groups=new Map()
 root.traverse(node=>{
  if(!node.userData.part)return
  const name=node.userData.part
  if(!groups.has(name))groups.set(name,[])
  groups.get(name).push(node)
 })
 const part=name=>groups.get(name)[0],get=name=>root.getObjectByName(name)
 const update=(s,split=0)=>{
  engine.split(split);engine.advanceAt(s);k.flush()
  root.updateMatrixWorld(true)
 }
 try{
  update(0)
  crownSeats(part,get)
  if((a===10||a===16)&&(b===36||b===60)){
   crownProfiles(part,get)
   for(const t of [0,.5,1,0]){update(3600*t,t);bridgeMounts(part,t)}
   for(const t of [.5,1,0]){update(3600*t,t);crownSeats(part,get)}
  }
  const first=part('分轮与管轴'),second=part('跨轮')
  contact(get('分轮托肩'),gear(first))
  contact(gear(second),get('复合轮隔套'))
  contact(get('复合轮隔套'),gear(part('跨轮齿轴')))
  contact(gear(part('时轮与套管')),get('时轮管肩'))
  const A=teeth(first),B=teeth(second)
  const axis=Math.atan2(second.position.y,second.position.x)
  for(let i=0;i<=128;i++){
   engine.advanceAt(3600*i/(128*a))
   const x=A(axis,1),y=B(axis,-1)
   distance(x,y);distance(y,x)
   phases++
  }
  if(a!==12||b!==48)return
  update(0)
  for(const [lo,hi] of [['背窗压圈','透底表镜'],['背窗压圈','背窗垫圈'],
    ['后盖内肩','中壳止口'],['后盖内肩','主夹板承台'],['珐琅盘基片','表盘压唇'],
    ['时标承圈','分度承圈'],['秒针轴帽','秒针帽芯']])contact(get(lo),get(hi))
  contact(get('主夹板承台'),part('主夹板').children[0])
  contact(get('表镜承圈'),part('表镜'))
  const gasket=get('背窗垫圈').geometry.parameters
  assert(Math.min(...gasket.points.map(p=>p.x))*Math.cos(Math.PI/gasket.segments)>get('透底表镜').geometry.parameters.radiusTop)
  const marks=root.getObjectsByProperty('name','立体时标')
  assert.equal(marks.length,13)
  for(const m of marks){
   contact(get('时标承圈'),m.children[0]);contact(m.children[0],m.children[1])
   assert(bounds(m).max.z+.05<bounds(part('分针').children[0]).min.z)
  }
  const dial=[]
  for(const n of ['分钟分度','五分钟分度']){
   const ticks=get(n),matrix=new T.Matrix4()
   contact(get('分度承圈'),ticks)
   for(let i=0;i<ticks.count;i++){
    ticks.getMatrixAt(i,matrix)
    const p=new T.Vector3().setFromMatrixPosition(matrix).applyMatrix4(ticks.matrixWorld)
    const j=(Math.round(Math.atan2(p.x,p.y)*60/tau)+60)%60
    assert(!dial[j]);assert.equal(j%5===0,n==='五分钟分度')
    dial[j]=p.setZ(0).normalize()
   }
  }
  assert.equal(dial.filter(Boolean).length,60)
  for(const [key,step] of [['秒针',1],['分针',60],['时针',720]]){
   const hand=part(key),p=hand.children[0].geometry.attributes.position
   const tip=new T.Vector3()
   for(let i=0;i<p.count;i++)if(p.getY(i)>tip.y)tip.fromBufferAttribute(p,i)
   for(let i=0;i<=60;i++){
    update(i*step-36600)
    near(hand.localToWorld(tip.clone()).sub(centre(hand)).setZ(0).normalize().distanceTo(dial[i%60]),0)
    if(key==='秒针')assert(bounds(part('表镜')).min.z-bounds(hand).max.z>.029)
   }
  }
  update(0)
  const sockets=root.getObjectsByProperty('name','生耳衬套')
  assert.equal(sockets.length,4)
  const tips=groups.get('表链链节').flatMap(o=>o.children.filter(x=>x.geometry?.parameters.radiusTop===.022))
  for(const socket of sockets)near(Math.min(...tips.map(x=>centre(x).distanceTo(centre(socket)))),0)
  // In each transverse pin's own frame all three bores must be coaxial,
  // including the first straight section and both ends of the clasp.
  const ears=['中链耳','外链耳'].flatMap(n=>root.getObjectsByProperty('name',n))
  assert.equal(ears.length,84)
  for(const pin of groups.get('链节销轴')){
   const inv=pin.matrixWorld.clone().invert(),shaft=pin.children[0]
   const spans=[]
   for(const ear of ears){
    const m=inv.clone().multiply(ear.matrixWorld),q=new T.Vector3(.195,0,0).applyMatrix4(m)
    if(Math.hypot(q.x,q.z)>.04)continue
    const p=ear.geometry.attributes.position
    let lo=Infinity,hi=-Infinity,inner=Infinity
    for(let j=0;j<p.count;j++){
     q.fromBufferAttribute(p,j).applyMatrix4(m)
     lo=Math.min(lo,q.y);hi=Math.max(hi,q.y)
     inner=Math.min(inner,Math.hypot(q.x,q.z))
    }
    near(inner,.056)
    minBore=Math.min(minBore,inner*Math.cos(Math.PI/20)-shaft.geometry.parameters.radiusTop)
    spans.push([lo,hi])
   }
   assert.equal(spans.length,3)
   spans.sort((p,q)=>p[0]-q[0])
   minCheek=Math.min(minCheek,spans[1][0]-spans[0][1],spans[2][0]-spans[1][1])
   near(shaft.geometry.parameters.height/2-spans[2][1],.008)
   hinges++
  }
  for(const mode of ['cut','flow','shell']){
   engine.setMode(mode);update(0)
   const capture=()=>[part('表镜'),part('分针'),part('跨轮'),part('后盖'),...ears].flatMap(o=>o.matrixWorld.toArray())
   const initial=capture()
   for(const split of [.15,.48,.73,1,.63,.1,0]){
    update(split*75,split)
    crownSeats(part,get)
    if(mode==='shell')assert(bounds(get('表盘压唇')).min.z>=bounds(get('珐琅盘基片')).max.z-1e-6)
    if(mode!=='flow')assert(bounds(part('表镜')).min.z-bounds(part('秒针')).max.z>.02)
   }
   assert.deepEqual(capture(),initial)
  }
 }finally{dispose(root)}
}
for(let a=10;a<=16;a+=2)for(let b=36;b<=60;b+=4)check(a,b)
assert(hinges===28&&minBore>.0032&&minCheek>.025)
assert(Math.sqrt(minFlank)>.00045)
console.log('watch',{phases,hinges,minBore,minCheek,minFlank:Math.sqrt(minFlank)})
