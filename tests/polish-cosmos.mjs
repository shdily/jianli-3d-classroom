import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {cosmosModels} from '../src/cosmos-models.js'

const near=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o,true)
const poses=[0,.023,.21,.347,.5,.663,.817,.99999,1,.347,0]
const margins={}
let scenes=0,frames=0
function clearance(id,delta,min=0){
 assert(delta>min,id+' '+delta)
 margins[id]=Math.min(margins[id]??Infinity,delta)
}
function check(id,args,step,inspect){
 const k=makeKit(),all=[]
 cosmosModels[id](k,args,step)
 assert(k.grounded)
 k.root.updateMatrixWorld(true)
 k.root.traverse(o=>all.push(o))
 const get=n=>k.root.getObjectByName(n),part=n=>all.filter(o=>o.userData.assembly?.name===n)
 const [base,verify]=inspect({get,part},...args)
 const floor=Math.min(...base.map(o=>box(o).min.y))
 near(box(k.root).min.y,floor)
 const snapshot=()=>all.map(o=>[o.visible,...o.matrixWorld.elements])
 let first,intermediate
 for(const t of poses){
  k.ticks.forEach(f=>f(t))
  k.root.updateMatrixWorld(true)
  verify(t)
  if(t===0){first??=snapshot();assert.deepEqual(snapshot(),first)}
  if(t===.347){intermediate??=snapshot();assert.deepEqual(snapshot(),intermediate)}
  frames++
 }
 scenes++
 dispose(k.root)
}
function transitGuide(ratio,offset,step){
 const k=makeKit()
 cosmosModels.transit(k,[ratio,offset],step)
 k.root.updateMatrixWorld(true)
 const part=name=>k.root.children.filter(o=>o.userData.assembly?.name===name)
 const [cursor,line,pointer,shoe]=part('光度读数游标')
 const [screen,...hardware]=part('测光记录屏')
 const rail=hardware.find(o=>o.geometry.type==='ExtrudeGeometry')
 const stops=hardware.find(o=>o.isInstancedMesh)
 assert(rail&&shoe&&stops?.count===2)
 stops.geometry.computeBoundingBox()
 const ends=[0,1].map(i=>{
  const m=new T.Matrix4()
  stops.getMatrixAt(i,m)
  return stops.geometry.boundingBox.clone().applyMatrix4(m.premultiply(stops.matrixWorld))
 })
 near(ends[0].max.x,box(rail).min.x)
 near(ends[1].min.x,box(rail).max.x)
 const lampY=Math.min(...hardware.filter(o=>o.geometry.type==='SphereGeometry').map(o=>box(o).min.y))
 const face=box(screen.children[1]).max.z,ray=new T.Raycaster()
 const touch=(mesh,start,d)=>{
  ray.set(start,d)
  const hit=ray.intersectObject(mesh,false)[0]
  assert(hit,'导轨或滑座缺少配合面')
  return hit.point
 }
 for(const t of poses){
  k.ticks.forEach(f=>f(t))
  k.root.updateMatrixWorld(true)
  for(const m of [cursor,line,pointer,shoe])near(m.position.x,.54+2.84*t)
  const pad=box(shoe),index=box(pointer)
  near(index.max.y,pad.min.y)
  assert(index.min.z>pad.min.z&&index.max.z<pad.max.z&&index.min.x>pad.min.x&&index.max.x<pad.max.x)
  clearance('endStop',Math.min(pad.min.x-ends[0].max.x,ends[1].min.x-pad.max.x),.0029)
  clearance('screen',pad.min.z-face,.007)
  clearance('lamps',lampY-pad.max.y,.017)
  // The flange is inside the shoe's bounding box. Probe both faces of
  // each undercut and the front slide instead of relying on box overlap.
  for(const [y,z,dy,dz] of [[0,.015,0,1],[0,.015,1,0],[0,.015,-1,0],
   [0,-.002,1,0],[0,-.002,-1,0],[.017,.015,0,-1],[-.017,.015,0,-1]]){
   const p=new T.Vector3(shoe.position.x+.013,rail.position.y+y,z),d=new T.Vector3(0,dy,dz)
   const a=touch(shoe,p,d)
   const b=touch(rail,p.clone().addScaledVector(d,.1),d.clone().negate())
   const gap=a.sub(b).dot(d)
   near(gap,.004)
   clearance('guideFit',gap,.0039)
  }
  frames++
 }
 scenes++
 dispose(k.root)
}
function wind({get,part},dp,latitude){
 const plate=part('等高面图板'),map=part('气压分布色带')[0]
 assert.equal(map.count,24)
 const field=box(map),axes=part('等压线').filter(o=>o.name.startsWith('isobar-'))
 assert.equal(axes.length,dp+1)
 for(const [i,line] of axes.entries()){
  near(box(line).min.y,field.max.y)
  near(line.position.z,-1.74+3.48*i/dp)
 }
 const rows=part('气流方向标')
 const top=Math.max(...axes.map(o=>box(o).max.y))
 const length=n=>get(n).children.reduce((s,o)=>s+o.geometry.parameters.height,0)
 const velocity=100*dp/(1.2*2*7.292e-5*Math.sin(latitude*Math.PI/180)*5e5)
 near(length('wind'),velocity*.175)
 near(length('gradient'),length('deflection'))
 const extent=box(rows[0]).translate(rows[0].position.clone().negate())
 return [plate,t=>{
  for(const [j,row] of rows.entries()){
   near(row.position.x,-2.61+(t*velocity*.134+j*.39)%1.74)
   assert(row.position.x+extent.min.x>field.min.x&&row.position.x+extent.max.x<field.max.x)
   clearance('air',row.position.y+extent.min.y-top,.03)
  }
 }]
}
function parcel({get,part},temp,h){
 const base=part('山脚林地'),land=box(base[1]),peaks=part('山地高度参照')
 const body=get('parcel'),tube=get('temperature'),target=part('抬升终点环')[0]
 for(let j=0;j<peaks.length;j+=2){
  const foot=box(peaks[j]),snow=box(peaks[j+1])
  near(foot.max.y,snow.min.y)
  assert(foot.min.z>land.min.z&&foot.max.z<land.max.z)
 }
 const ring=body.children.find(o=>o.geometry.type==='TorusGeometry').geometry.parameters
 const bulb=part('气块温度柱')[1]
 const top=box(bulb).max.y,minY=box(body).min.y
 const [back,foot,brace,channel]=part('温标支架'),[zero,...ticks]=part('摄氏温标')
 near(box(foot).min.y,land.max.y)
 near(box(foot).max.y,box(back).min.y)
 near(box(foot).max.y,box(bulb).min.y)
 near(box(back).min.z,box(brace).max.z)
 near(box(back).max.z,box(bulb).min.z)
 near(box(back).max.z,box(channel).min.z)
 near(box(channel).max.z,box(zero).min.z)
 near(top,box(tube).min.y)
 const neck=bulb.geometry.attributes.position
 let rim=0
 for(let i=0;i<neck.count;i++){
  const p=bulb.localToWorld(new T.Vector3().fromBufferAttribute(neck,i))
  if(Math.abs(p.y-top)>1e-6)continue
  near(Math.hypot(p.x-tube.position.x,p.z-tube.position.z),tube.geometry.parameters.radiusBottom)
  rim++
 }
 assert(rim>=tube.geometry.parameters.radialSegments)
 for(const [i,tick] of ticks.entries()){
  near(box(tick).min.x,box(zero).max.x)
  near(box(tick).min.z,box(channel).max.z)
  near(tick.position.z,tube.position.z)
  near(tick.position.y,top+i*.112)
 }
 const ray=new T.Raycaster()
 clearance('soil',minY-land.max.y,.02)
 for(const mark of part('抬升高度尺').slice(2)){
  const b=box(mark)
  clearance('rail',Math.hypot(body.position.x-b.max.x,-b.max.z)-target.geometry.parameters.radius-target.geometry.parameters.tube,.03)
 }
 return [base,t=>{
  near(body.position.y,-1.215+.000903*h*t)
  const end=tube.position.y+tube.scale.y/2
  near(end,-1.295+.056*(temp-.0098*h*t+20))
  near(tube.position.y-tube.scale.y/2,top)
  // Probe the actual round stem and the inside of the curved guide,
  // including the two lips near the changing height of the reading.
  for(const angle of [-1.35,-1.06,-.44,0,.44,1.06,1.35]){
   const d=new T.Vector3(Math.sin(angle),0,-Math.cos(angle))
   const p=new T.Vector3(tube.position.x,end-.01,tube.position.z)
   ray.set(p,d)
   const seat=ray.intersectObject(channel)[0]
   ray.set(p.addScaledVector(d,.3),d.clone().negate())
   const stem=ray.intersectObject(tube)[0]
   assert(seat&&stem,'温度柱缺少弧形配合面')
   const gap=seat.point.sub(stem.point).dot(d)
   clearance('stemFit',gap,.0038)
   assert(gap<.0042,'温度柱偏离导槽')
  }
  clearance('reading',end-top,.05)
  clearance('hoop',target.geometry.parameters.radius-target.geometry.parameters.tube-(ring.radius+ring.tube)*body.scale.x,.02)
  if(t===1)near(body.position.y,target.position.y)
 }]
}
function river({get,part},drop){
 const sections=part('河谷剖面'),p=get('river').geometry.attributes.position
 const markers=part('河道示踪点')
 const poles=[part('上游高程标')[0],part('下游高程标')[0]]
 // Materials meet on common boundaries, not duplicate faces.
 for(const z of [-1.41,1.41]){
  const layers=sections.filter(o=>o.geometry.attributes.position.count===p.count&&Math.abs(o.geometry.attributes.position.getZ(0)-z)<1e-6)
  assert.equal(layers.length,5)
  for(let j=0;j<5;j++){
   const a=layers[j].geometry.attributes.position
   for(let i=0;i<p.count;i+=2){
    assert(a.getY(i)>a.getY(i+1))
    if(j)near(a.getY(i),layers[j-1].geometry.attributes.position.getY(i+1))
   }
  }
 }
 const samples=[],arc=[0]
 let slope=0
 for(let i=0;i<p.count;i+=2){
  const [x,y,z]=[p.getX(i),p.getY(i),(p.getZ(i)+p.getZ(i+1))/2],prev=samples.at(-1)
  if(prev){
   arc.push(arc.at(-1)+Math.hypot(x-prev.x,z-prev.z))
   slope=Math.max(slope,(prev.y-y)/(x-prev.x))
  }
  samples.push(new T.Vector3(x,y,z))
 }
 near(samples[0].y-samples.at(-1).y,.0092*drop)
 return [sections,t=>markers.forEach((ball,i)=>{
  const d=arc.at(-1)*((t+i/7)%1)
  const j=arc.findIndex((s,k)=>k&&s>=d)
  const c=samples[j-1].clone().lerp(samples[j],(d-arc[j-1])/(arc[j]-arc[j-1]))
  near(c.x,ball.position.x);near(c.z,ball.position.z)
  const r=ball.geometry.parameters.radius
  clearance('river',(ball.position.y-c.y)/Math.hypot(1,slope)-r,.005)
  for(const pole of poles)clearance('post',Math.hypot(c.x-pole.position.x,c.z-pole.position.z)-.11-r,.1)
 })]
}
function shore({get,part},h,slope){
 const stones=part('陆侧干滩').filter(o=>o.geometry.type==='DodecahedronGeometry')
 for(let i=1;i<stones.length;i++){
  const a=stones[i-1],b=stones[i]
  clearance('stones',a.position.distanceTo(b.position)-a.geometry.parameters.radius-b.geometry.parameters.radius,.013)
 }
 const umbrella=part('坡度调节伞')[0]
 const panels=umbrella.children.filter(o=>o.geometry.parameters.thetaLength===Math.PI/4)
 assert.equal(panels.length,8)
 assert.equal(new Set(panels.map(o=>o.geometry)).size,1)
 for(const [i,cloth] of panels.entries())near(cloth.rotation.y,i*Math.PI/4)
 const [mast,collar,sole,socket]=umbrella.children
 near(box(mast).min.y,box(sole).max.y)
 near(box(socket).min.y,box(sole).max.y)
 const terrain=[...part('均匀滩坡'),...part('陆侧干滩').filter(o=>o.geometry.type==='BoxGeometry')]
 const ray=new T.Raycaster()
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8,d=new T.Vector3(Math.sin(a),0,Math.cos(a))
  const p=umbrella.position.clone().addScaledVector(d,.079)
  ray.set(p.clone().setY(3),new T.Vector3(0,-1,0))
  const land=ray.intersectObjects(terrain,false)[0]
  ray.set(p.clone().setY(-3),new T.Vector3(0,1,0))
  const contact=ray.intersectObject(sole)[0]
  assert(land&&contact,'伞座底面或滩面缺口')
  near(contact.point.y,land.point.y)
  for(const ring of [socket,collar]){
   const center=box(ring).getCenter(new T.Vector3())
   ray.set(center,d)
   const bore=ray.intersectObject(ring)[0]
   ray.set(center.addScaledVector(d,.1),d.clone().negate())
   const pole=ray.intersectObject(mast)[0]
   assert(bore&&pole,'伞杆或套筒内壁缺口')
   near(bore.point.sub(pole.point).dot(d),.0005)
  }
 }
 const tide=get('tide'),edge=get('shore'),lines=part('水面标线')
 return [part('剖面水平底座'),t=>{
  const x=edge.position.x,y=edge.position.y-.016
  near(x+1.962,9.4*h*t/slope)
  near(y+.298,.48*h*t)
  near(tide.position.y+tide.scale.y,y)
  near(tide.position.x+tide.scale.x,x)
  for(const rod of lines){
   near(rod.position.y-.017,y)
   assert(rod.position.x>tide.position.x&&rod.position.x<x)
  }
  assert(x<umbrella.position.x-.09)
 }]
}
function records({get,part},w,n){
 const base=part('编码记录行'),top=part('原始像素行'),beam=box(top[1])
 const slots=box(base[0]),paths=part('游程对应线').filter(o=>o.geometry.type==='TubeGeometry')
 const lights=part('当前编码标记'),scan=get('scanner')
 assert.equal(paths.length,n)
 assert(box(base[1]).intersectsBox(box(top[0])))
 for(const [j,wire] of paths.entries()){
  const path=wire.geometry.parameters.path
  near(path.getPoint(0).x,(get('pixel-'+j*w).position.x+get('pixel-'+(j*w+w-1)).position.x)/2)
  near(path.getPoint(1).x,get('pair-'+j).position.x)
 }
 return [base,t=>{
  near(scan.position.x,get('pixel-'+Math.min(n*w-1,Math.floor(t*n*w))).position.x)
  assert(beam.intersectsBox(box(scan.children[1])))
  const active=Math.min(n-1,Math.floor(t*n))
  for(let i=0;i<n;i++){
   const card=get('pair-'+i).children[0],tail=box(card.children[0])
   assert(tail.intersectsBox(slots))
   clearance('guide',slots.max.z-tail.min.z,.05)
   const packet=lights[i]
   assert.equal(packet.visible,i===active)
   if(i===active){
    near(packet.position.distanceTo(paths[i].geometry.parameters.path.getPointAt(t*n-i)),0)
    clearance('scanner',box(scan.children[0]).min.y-packet.position.y-packet.geometry.parameters.radius,.08)
   }
  }
 }]
}
for(let step=0;step<4;step++){
 for(const ratio of [5,20])for(const offset of [0,60])transitGuide(ratio,offset,step)
 for(let dp=2;dp<=10;dp+=2)for(let lat=30;lat<=60;lat+=15)check('geowind',[dp,lat],step,wind)
 for(let temp=12;temp<=30;temp+=6)for(let h=500;h<=3000;h+=500)check('dryparcel',[temp,h],step,parcel)
 for(let drop=40;drop<=200;drop+=40)for(let l=20;l<=100;l+=20)check('rivergrade',[drop,l],step,river)
 for(let h=.5;h<=2;h+=.5)for(let slope=5;slope<=20;slope+=5)check('tideline',[h,slope],step,shore)
 for(let w=1;w<=6;w++)for(let n=2;n<=6;n++)check('runlength',[w,n],step,records)
}
console.log('cosmos',scenes,frames,JSON.stringify(margins,(k,v)=>typeof v==='number'?+v.toFixed(6):v))
