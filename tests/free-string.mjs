// node tests/free-string.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,stringMode} from '../src/free/string.js'
import {investigations} from '../src/free/string-lessons.js'
import {dispose} from '../src/primitives.js'

function near(a,b,tolerance=1e-10){
 if(!(Math.abs(a-b)<=tolerance))assert.fail(a+' ≠ '+b)
}
function* configurations(v=[]){
 if(v.length===lab.slots.length)yield v
 else for(const i of lab.slots[v.length].options.keys())yield* configurations([...v,i])
}
const layouts=new Map()
function remember(v){
 assert.equal(v.length,lab.slots.length)
 v.forEach((n,i)=>assert(lab.slots[i].options[n]))
 layouts.set(v.join(),v)
}
const fmt=(x,d=3)=>String(Number(x.toFixed(d))).replace('-','−')
const params=lab.slots.map(({options},i)=>options.map(label=>{
 if(i!==5)return parseFloat(label)||0
 const [num,den]=label.split('L/')
 return (Number(num)||1)/Number(den)
}))
// Independent reference: superpose right- and left-travelling waves, each
// of half the antinode amplitude. Infer energy from the maximum strain.
let idle=0,active=0
for(const values of configurations()){
 const [cm,d,F,n,mm,u,deg]=values.map((j,i)=>params[i][j])
 const q=stringMode(values),{headline,detail,readings}=lab.solve(values)
 assert.equal(readings.length,4)
 assert.doesNotMatch(headline+detail,/NaN|Infinity|undefined/)
 if(!d){
  idle++
  assert.equal(q,null)
  assert(readings.every(([,v])=>v==='—'))
  continue
 }
 active++
 const L=cm/100,mu=d/1000,peak=mm/1000,lambda=L*2/n
 const k=Math.PI*n/L,omega=k*Math.sqrt(F/mu),f=omega/(2*Math.PI),E=F*L*(peak*k)**2/4
 near(q.L,L);near(q.x,L*u);near(q.n,n);near(q.f,f);near(q.lambda,lambda);near(q.energy,E)
 assert(k*peak<.1)
 const amplitude=mm*Math.abs(Math.sin(Math.PI*n*u))
 near(q.amplitude*1000,amplitude)
 // Divide the wave speed by wavelength directly to preserve exact half
 // hundredths such as 15.625 Hz when rounding the meter to two decimals.
 const meters=[fmt(Math.sqrt(F/mu)/lambda,2)+' Hz',fmt(lambda*100,2)+' cm',fmt(amplitude)+' mm',fmt(E*1000)+' mJ']
 for(let i=0;i<4;i++)assert.equal(readings[i][1],meters[i])
 if(amplitude<1e-9){
  assert.equal(q.amplitude,0)
  assert.match(detail,/位于波节。/)
 }
 for(const t of [0,.137/f]){
  const angle=omega*t+Math.PI*deg/180
  const l=n*Math.PI*u+angle,r=n*Math.PI*u-angle
  const y=peak*(Math.sin(l)+Math.sin(r))/2
  const v=peak*omega*(Math.cos(l)-Math.cos(r))/2
  const slope=peak*k*(Math.cos(l)+Math.cos(r))/2
  const p=q.sample(t)
  near(p.y,y);near(p.v,v);near(p.slope,slope)
  near(p.kinetic+p.potential,E);near(p.kinetic,E*Math.sin(angle)**2)
  near(p.densityK,mu*v*v/2);near(p.densityU,F*slope*slope/2);near(p.power,-F*slope*v)
 }
}
assert.equal(active,396000);assert.equal(idle,79200)

const checks={
 gap:[q=>q.f,125,166.67],
 calibration:[q=>q.f,44.72,63.25],
 inertia:[q=>q.energy*1000,.395,.395],
 mode:[q=>q.energy*1000,.329,2.961],
 amplitude:[q=>q.energy*1000,.395,1.579],
 length:[q=>q.energy*1000,2.632,1.316],
 mass:[q=>2*q.energy/q.sample(0).v**2*1000,2,8],
 strain:[q=>q.sample(0).densityU*1000,4.935,0],
 exchange:[q=>q.sample(0).kinetic/q.energy*100,25,75],
 initial:[q=>q.sample(0).v,-1.257,1.257],
 balance:[q=>q.sample(0).densityK*1000,0,.395],
 flux:[q=>q.sample(0).power*1000,39.478,-39.478]
}
assert.deepEqual(investigations.map(l=>l.id),Object.keys(checks).map(x=>'u-string-'+x))
assert.equal(new Set(investigations.map(i=>i.question)).size,investigations.length)
for(const item of investigations){
 const {a,b,id,source,expected}=item
 assert.equal(a.filter((v,i)=>v!==b[i]).length,1,id)
 assert.equal(new URL(source[1]).protocol,'https:')
 for(const field of ['title','question','observe','explain','expected','limit'])assert(item[field].length,id)
 const key=id.slice('u-string-'.length),[read,...predicted]=checks[key]
 const visible=v=>[lab.solve(v).headline,lab.solve(v).readings]
 assert.notDeepEqual(visible(a),visible(b),id)
 for(const [i,v] of [a,b].entries()){
  remember(v)
  const q=stringMode(v)
  near(read(q),predicted[i],['gap','calibration'].includes(key)?.005:.0005)
  assert(expected.includes(fmt(predicted[i])),id)
  let sum=0
  for(let j=0;j<80;j++){
   const state=q.sample(j/(80*q.f))
   sum+=state.power
   if(id==='u-string-balance')near(state.densityK+state.densityU,q.energy/q.L)
  }
  near(sum,0)
 }
}
for(const p of lab.presets)remember(p.values)
remember(lab.slots.map(()=>0))
for(let i=0;i<11;i++)remember(lab.slots.map(({options})=>i%options.length))
for(let m=0;m<6;m++)remember([0,1,5,m,4,10,0])

const bounds=o=>new T.Box3().setFromObject(o,true)
const limit=new T.Box3(new T.Vector3(-4,-2.4,-1.6),new T.Vector3(4,2.4,1.6))
function controls(root){
 root.updateMatrixWorld(true)
 assert(limit.containsBox(bounds(root)))
 const knobs=[]
 for(const [i,{name}] of lab.slots.entries()){
  const knob=root.getObjectByName(name+'旋钮'),box=bounds(knob)
  assert(knobs.every(b=>!b.intersectsBox(box)))
  knobs.push(box)
  const to=knob.localToWorld(new T.Vector3(0,0,.278))
  for(const [yaw,pitch] of [[.13,.105],[0,0]]){
   const from=new T.Vector3().setFromSphericalCoords(16,Math.PI/2-pitch,yaw)
   const ray=new T.Raycaster(from,to.clone().sub(from).normalize())
   let hit=ray.intersectObject(root)[0]?.object
   while(hit&&hit.userData.slot===undefined)hit=hit.parent
   assert.equal(hit?.userData.slot,i,name)
  }
 }
}
// The browser uses these exact canvas operations. Read the synchronized
// display and the printed ruler without requiring a browser or WebGL.
function canvas(){
 const g={
  texts:[],nodes:[],fillRect(x,y){if(!x&&!y)this.texts=[]},
  fillText(s,x){this.texts.push([s,x])},arc(x,y){this.nodes.push([x,y])},
  beginPath(){},fill(){},moveTo(){},lineTo(){},stroke(){},setLineDash(){}
 }
 return {getContext:()=>g}
}
let frames=0
function scene(values){
 const {root,update,duration}=lab.create(values),q=stringMode(values)
 const get=s=>root.getObjectByName(s),context=s=>get(s).material.map.image.getContext('2d')
 controls(root)
 for(const s of [-1,1]){
  const jaw=get(s<0?'左弦枕':'张紧器'),collet=jaw.getObjectByName('夹弦套')
  const ray=(x,y,z,dx,dz)=>new T.Raycaster(jaw.localToWorld(new T.Vector3(s*x,y,z)),new T.Vector3(s*dx,0,dz))
  // The lead-in opens towards the vibrating span. Behind the narrow
  // throat, the enlarged end must bear on both walls of the recess.
  const entry=ray(-.1,.036,0,1,0).intersectObject(collet)[0].distance
  assert(entry>.101&&entry<.114,'夹弦套缺少导入斜面')
  // Offset both sight lines from the seam of the turned surfaces.
  const throat=ray(.02,.003,0,0,1).intersectObject(collet)[0].distance
  const recess=ray(.033,.003,0,0,1).intersectObject(collet)[0].distance
  const stop=ray(.039,.038,0,-1,0).intersectObject(collet)[0]
  assert(stop,'弦头缺少止挡')
  const shoulder=.039-stop.distance
  assert(throat>.028&&throat<.038&&recess>.038&&shoulder>.02&&shoulder<.033)
  const head=ray(.033,.003,.06,0,-1).intersectObject(jaw).find(h=>h.object!==collet&&h.distance<.06)
  assert.equal(!!head,!!q)
  if(head){
   near(.06-head.distance,recess,1e-7)
   near(.018+ray(.018,.038,0,1,0).intersectObject(head.object)[0].distance,shoulder,1e-7)
  }
 }
 const rail=bounds(get('导轨')),panel=bounds(get('背板'))
 const left=bounds(get('左弦枕')),right=bounds(get('张紧器'))
 for(const jaw of [left,right]){
  near(jaw.min.y,rail.max.y,1e-6)
  assert(jaw.min.z>panel.max.z)
 }
 const wire=get('振弦'),probe=get('测点光圈')
 if(!q){
  assert.equal(duration,0);assert(!wire&&!probe)
  update(5);dispose(root);return
 }
 assert.equal(duration,Infinity)
 const ruler=context('刻度尺').texts.slice(1)
 for(const [label,x] of ruler)near((x-753)/200,left.max.x+Number(label)*.052,1e-6)
 near(right.min.x-left.max.x,q.L*5.2,1e-6)
 const nodes=context('振幅包络').nodes
 assert.equal(nodes.length,q.n-1)
 for(const [j,[x,y]] of nodes.entries()){
  near((x-712)/200,left.max.x+(j+1)*q.L*5.2/q.n,1e-6)
  near(y,197)
 }
 const {position,normal}=wire.geometry.attributes
 for(const t of [0,.144,.3,.6,1.2,1.79,2.4,4.875,0]){
  frames++
  update(t);root.updateMatrixWorld(true)
  const seconds=(t/2.4%1)/q.f,p=q.sample(seconds)
  const band=bounds(wire),ring=bounds(probe)
  near(band.min.x,left.max.x,1e-6);near(band.max.x,right.min.x,1e-6)
  assert(band.min.z>panel.max.z&&ring.min.z>band.max.z)
  assert(ring.min.y>rail.max.y&&band.min.y>rail.max.y)
  assert(ring.min.x>left.max.x&&ring.max.x<right.min.x)
  near(probe.position.x,left.max.x+5.2*q.x,1e-6)
  near(probe.position.y,.49+280*p.y)
  const percent=Math.round(100*p.kinetic/q.energy)
  assert.deepEqual(context('周期与能量').texts.map(([s])=>s),[
   't  '+fmt(seconds*1000,2)+' ms','y  '+fmt(p.y*1000,2)+' mm','动能 '+percent+'%','势能 '+(100-percent)+'%'
  ])
  // Each slice must touch the analytical centreline, retain its radius
  // and never fold back through a neighbour, including at the end jaws.
  for(let i=0;i<=480;i++){
   const x=(i/480-.5)*5.2*q.L,y=280*q.A*Math.sin(q.n*Math.PI*i/480)*p.cos
   for(let j=0;j<16;j++){
    const k=i*16+j
    const X=position.getX(k),Y=position.getY(k),Z=position.getZ(k)
    near(Math.hypot(X-x,Y-y,Z),.028,2e-7)
    near(X-.028*normal.getX(k),x,2e-7)
    near(Y-.028*normal.getY(k),y,2e-7)
    if(i)assert(X>position.getX(k-16),'弦截面发生翻折')
   }
  }
 }
 dispose(root)
}
const noCanvas=lab.create(lab.presets[0].values)
noCanvas.update(2);controls(noCanvas.root);dispose(noCanvas.root)
globalThis.document={createElement:canvas}
try{for(const v of layouts.values())scene(v)}
finally{delete globalThis.document}
console.log(lab.title,active,'组振动、',idle,'组空台、',investigations.length,'项探究、',layouts.size,'套点选与几何、',frames,'帧弦形及同步读数通过')
