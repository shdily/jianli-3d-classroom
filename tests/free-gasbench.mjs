import assert from 'node:assert/strict'
import * as T from 'three'
import {gasState,lab} from '../src/free/gasbench.js'
import {Museum,visibleLineage} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const near=(x,y,tol=1e-7)=>assert(Math.abs(x-y)<tol,x+' ≠ '+y)
const world=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
const options=[[0,.05,.1,.15,.2],[200,250,300,350,400],[0,2,2.5,3,3.5,4],['等压','等温','等容'],[.5,.75,1,1.25,1.5,1.75,2]]
const units=[' kPa',' L',' K',' J']
assert.equal(lab.title,'气体状态台')
assert.equal(lab.clockScale,undefined)
assert.deepEqual(lab.slots.map(s=>s.name),['物质的量','初温','初始容积','过程','变化倍率'])
assert.deepEqual(lab.slots.map((s,i)=>s.options.map(t=>i===3?t:parseFloat(t)||0)),options)
assert.deepEqual(lab.presets.at(-1).values,[0,0,0,0,0])
assert.match(lab.source[1],/^https:\/\//)
assert.equal(lab.presets[0].values.filter((v,i)=>v!==lab.presets[1].values[i]).length,1)

// Independent SI calculation. Integrate p(V) numerically instead of using ln.
function reference(values,part){
 const [n,T0,v,process,factor]=values.map((a,i)=>options[i][a])
 if(!v||!n)return null
 const k=1+(factor-1)*Math.min(1,Math.max(0,part))
 const Vi=v/1000,V=process==='等容'?Vi:k*Vi,T=process==='等温'?T0:k*T0
 const P=n*8.314*T/V,steps=128,dV=(V-Vi)/steps
 let W=0
 if(dV)for(let j=0;j<=steps;j++){
  const p=process==='等压'?P:n*8.314*T0/(Vi+dV*j)
  W+=p*dV*(j===0||j===steps?1:j%2?4:2)/3
 }
 return {p:P/1000,V:V*1000,T,W,n}
}

let cases=0,empty=0,picks=0,frames=0
for(let a=0;a<5;a++)for(let b=0;b<5;b++)for(let c=0;c<6;c++){
 for(let m=0;m<3;m++)for(let f=0;f<7;f++){
  const v=[a,b,c,m,f]
  const {readings,headline,detail}=lab.solve(v)
  assert.deepEqual(readings.map(([k])=>k),['终态压强','终态体积','终态温度','气体做功'])
  assert(headline&&detail)
  cases++
  if(!a||!c){
   empty++
   assert.equal(gasState(v),null)
   assert(readings.every(([_,text])=>text==='—'))
   continue
  }
  for(const t of [0,.25,.5,.9,1]){
   const ref=reference(v,t),q=gasState(v,t)
   near(q.p*q.V,q.n*8.314*q.T)
   for(const [i,key] of ['p','V','T','W'].entries()){
    near(q[key],ref[key],1e-6)
    if(t===1){
     const s=readings[i][1]
     assert(s.endsWith(units[i]))
     near(parseFloat(s),ref[key],.000501)
    }
   }
   assert.equal(Math.sign(q.W),Math.sign(q.V-q.V0))
  }
 }
}
assert.deepEqual([cases,empty],[3150,1050])

function camera(yaw,pitch,flat=false){
 const camera=flat?new T.OrthographicCamera(-1,1,1,-1,.04,98):new T.PerspectiveCamera(30,1.6,.04,98)
 Museum.prototype.aim.call({camera,yaw,pitch,dimensions:[960,600],lab:true,scale:1,distance:16,
  focus:new T.Vector3(),config:{width:9.3,height:5.7}})
 return camera
}
const main=camera(.11,.14),front=camera(0,0,true),top=camera(0,1.56),ray=new T.Raycaster()
function hit(root,point,view){
 const v=point.clone().project(view)
 assert(Math.max(Math.abs(v.x),Math.abs(v.y))<1)
 ray.setFromCamera(v,view)
 return ray.intersectObject(root,true).find(h=>visibleLineage(h.object))?.object
}
function checkControls(root,get,values,stops){
 const handle=get('slider-gasbench-factor')
 assert.equal(stops.length,7)
 near(world(handle).distanceTo(stops[values[4]]),0)
 near(bounds(handle).min.z,bounds(get('倍率滑轨')).max.z)
 for(const view of [main,front,top]){
  let node=hit(root,world(handle),view)
  while(node&&!node.userData.slide)node=node.parent
  assert(node===handle,'无法拖动手柄')
  assert.equal(node.userData.slot,4)
  picks++
  if(view===top)continue
  const keys=[...lab.slots.map(s=>get(s.name)),...stops.map((_,i)=>get('倍率档'+i))]
  for(const key of keys){
   let o=hit(root,world(key),view)
   while(o&&o.userData.slot===undefined)o=o.parent
   assert(o===key,key.name+' 点到 '+o?.name)
   if(key.userData.value!==undefined){
    near(world(key).x,stops[key.userData.value].x)
    near(stops[key.userData.value].x-stops[0].x,.88*key.userData.value)
   }
   picks++
  }
 }
}
function checkFraming(root){
 const point=new T.Vector3()
 root.traverseVisible(o=>{
  if(!o.isMesh||o.isInstancedMesh)return
  const pos=o.geometry.attributes.position
  for(const cam of [front,main,top])for(let i=0;i<pos.count;i++){
   point.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).project(cam)
   assert(Math.max(Math.abs(point.x),Math.abs(point.y))<1,o.name+' 超出取景范围')
  }
 })
}

// Probe the actual packed surfaces so a bolt buried inside a clamp cannot pass.
function checkFlange(tank){
 const origin=world(tank),probe=new T.Raycaster(),down=new T.Vector3(0,-1,0)
 for(let i=0;i<12;i++){
  if(i===3||i===9)continue
  const a=i*Math.PI/6,x=1.006*Math.cos(a),z=1.006*Math.sin(a)
  const seat=i%6===0?3.837:3.742
  const layers=(dx,dz)=>{
   probe.set(origin.clone().add(new T.Vector3(x+dx,4,z+dz)),down)
   return probe.intersectObject(tank,true).map(h=>h.point.y-origin.y)
  }
  near(layers(.001,.002)[0],seat+.0335,1e-6)
  // Outside the cap, the washer must bear on a level surface all around.
  for(const [dx,dz] of [[.044,.001],[-.044,.001],[.001,.044],[.001,-.044]]){
   const [washer,support]=layers(dx,dz)
   near(washer,seat+.012,1e-6)
   near(support,seat,1e-6)
  }
 }
}

function checkPiston(get,ref){
 const h=.4*ref.V
 const edge=bounds(get('活塞下沿')).min.y
 near(edge,-1.38+h)
 near(world(get('容积指针')).y,edge)
 assert(bounds(get('活塞')).max.y<bounds(get('玻璃筒')).max.y)
 const dots=get('气体粒子'),r=dots.geometry.parameters.radius,points=[]
 assert.equal(dots.count,Math.round(ref.n*240))
 for(let i=0;i<dots.count;i++){
  const matrix=new T.Matrix4()
  dots.getMatrixAt(i,matrix)
  const p=new T.Vector3().setFromMatrixPosition(matrix)
  assert(Math.hypot(p.x,p.z)+r<.943)
  assert(p.y>r&&p.y+r<h)
  for(const other of points)assert(p.distanceTo(other)>2*r)
  points.push(p)
 }
}

function checkPlot(root,get,ref,checkView){
 const chart=get('p-V 图'),[Vmax,pMax]=chart.userData.range
 const dot=get('状态点'),needle=get('压强指针')
 assert(ref.V<Vmax+1e-7&&ref.p<pMax)
 near((dot.position.x+.815)*Vmax/1.965,ref.V)
 near((dot.position.y+.696)*pMax/1.299,ref.p)
 near(needle.rotation.z,(225-270*ref.p/pMax)*Math.PI/180)
 assert.equal(get('绝对压强表').userData.fullScale,pMax)
 get('实时数显').userData.text.forEach((s,i)=>near(+s,ref[['p','V','T','W'][i]],.000501))
 const area=get('体积功面积'),line=get('状态轨迹')
 assert.equal(area.visible,!!ref.W)
 const pos=area.geometry.attributes.position
 let integral=0
 for(let i=3;i<pos.count;i+=2){
  const width=pos.getX(i)-pos.getX(i-2)
  const height=(pos.getY(i)+pos.getY(i-2))/2-pos.getY(i-1)
  integral+=width*height
 }
 near(integral*Vmax*pMax/(1.965*1.299),ref.W,.0001+Math.abs(ref.W)*.00005)
 const path=line.geometry.attributes.position
 for(const [j,o] of [[0,get('初态环')],[path.count-2,dot]]){
  near((path.getX(j)+path.getX(j+1))/2,o.position.x)
  near((path.getY(j)+path.getY(j+1))/2,o.position.y)
 }
 if(checkView)for(const view of [main,front]){
  assert(hit(root,world(dot),view)===dot,'状态点被挡')
  const tip=needle.localToWorld(new T.Vector3(.59,0,0))
  assert(hit(root,tip,view).parent===needle,'表针被挡')
 }
}

const layouts=new Map(),add=v=>layouts.set(v.join(),v)
for(const preset of lab.presets)add(preset.values)
add([0,1,2,0,4])
add([1,1,0,1,4])
for(let m=0;m<3;m++)for(let f=0;f<7;f++){
 add([4,4,f<3?1:5,m,f])
 add([1,0,f<3?5:1,m,f])
}
for(const v of layouts.values()){
 const decorated=v.join()===lab.presets[0].values.join()
 // Exercise label planes and the live canvas branch without a browser.
 if(decorated)globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}
 const {root,duration,update,stops}=lab.create(v)
 if(decorated)delete globalThis.document
 const get=name=>root.getObjectByName(name)
 try{
  root.updateMatrixWorld(true)
  assert.equal(duration,v[0]&&v[2]?8:0)
  if(decorated)checkFraming(root)
  checkControls(root,get,v,stops)
  if(v[2]){
   checkFlange(get('量气缸'))
   assert(bounds(get('量气缸')).max.x<bounds(get('测量箱')).min.x)
   near(bounds(get('玻璃筒')).min.y,bounds(get('气缸座')).max.y)
   get('活塞').traverse(o=>{
    if(!o.isMesh)return
    const pos=o.geometry.attributes.position
    for(let i=0;i<pos.count;i++)assert(Math.hypot(pos.getX(i),pos.getZ(i))<.943)
   })
  }
  let snapshot
  for(const t of [-.2,0,.01,.1,.25,.5,.72,.95,.999,1,1.2,.25,.1,0]){
   update(t*duration)
   root.updateMatrixWorld(true)
   root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
   frames++
   const q=reference(v,t)
   if(!q){
    assert(!get('气体粒子')&&!get('状态点')&&!get('压强指针').visible)
    assert.deepEqual(get('实时数显').userData.text,['—','—','—','—'])
    continue
   }
   checkPiston(get,q)
   checkPlot(root,get,q,t===1)
   if(t===.25){
    const data=get('气体粒子').instanceMatrix.array
    if(snapshot)assert.deepEqual(data,snapshot)
    else snapshot=data.slice()
   }
  }
 }finally{dispose(root)}
}
console.log('气体状态台通过',cases,'组读数，含',empty,'组未装配状态，',layouts.size,'套装配，',frames,'帧与',picks,'次点选。')
