import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/shadow.js'
import {investigations} from '../src/free/shadow-lessons.js'
import {benches} from '../src/free-catalog.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,eps=1e-6)=>{if(Math.abs(a-b)>eps||!Number.isFinite(a-b))assert.fail(a+' ≠ '+b)}
const cm=.09,x0=-2.7,y0=.28
const limits=new T.Box3(new T.Vector3(-4,-2.45,-2.1),new T.Vector3(4,2.45,2.1))
const camera=new T.PerspectiveCamera(2*Math.atan(5.7*1.068/32)*180/Math.PI,1.7,.04,98)
function checkControls(root,[yaw,pitch]){
 camera.position.setFromSphericalCoords(16,Math.PI/2-pitch,yaw)
 camera.lookAt(0,0,0)
 camera.updateMatrixWorld()
 const ray=new T.Raycaster(),point=new T.Vector3()
 root.traverse(o=>{
  if(!o.isMesh)return
  const attr=o.geometry.attributes.position
  for(let i=0;i<attr.count;i++){
   point.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld).project(camera)
   assert(Math.abs(point.x)<1&&Math.abs(point.y)<1,'预设镜头裁切器材')
  }
 })
 function pick(node,p){
  ray.setFromCamera(node.localToWorld(p).project(camera),camera)
  for(const {object} of ray.intersectObjects(root.children,true)){
   for(let n=object;n;n=n.parent)if(n.userData.slot!==undefined)return n.userData.slot
  }
 }
 for(const [i,{name}] of lab.slots.entries()){
  assert.equal(pick(root.getObjectByName(name),new T.Vector3(0,0,.074)),i,name)
 }
 const mask=root.getObjectByName('遮光轮廓')
 if(mask)assert.equal(pick(mask,new T.Vector3(0,3*cm,0)),1,'点选遮光片')
}

function readings(values){
 const {readings,detail,headline}=lab.solve(values)
 assert(headline&&detail&&!/NaN|undefined|Infinity/.test(detail))
 assert.deepEqual(readings.map(r=>r[0]),['放大倍数','整影高度','幕上高度','影心位置'])
 const [scale,full,visible,center]=readings.map(r=>r[1])
 if(scale==='—'){
  assert.deepEqual([full,visible,center],['—','—','—'])
  return null
 }
 assert.match(center,/^(居中|[上下]移 [\d.]+ cm)$/)
 const y=center==='居中'?0:parseFloat(center.slice(3))*(center.startsWith('上')?1:-1)
 return [parseFloat(scale),parseFloat(full),parseFloat(visible),y]
}

let models=0,samples=0,animations=0,tangents=0,misses=0
const observations=new Map()
function checkScreen(surface,{light,card,d,h,s},values){
 const {width,height,data}=surface.material.map.image
 const dpi=width/36
 near(height,32*dpi)
 near(surface.geometry.parameters.width,36*cm)
 near(surface.geometry.parameters.height,32*cm)
 assert.equal(surface.material.side,T.DoubleSide)
 near(surface.rotation.y,-Math.PI/2)
 // Trace a ray backwards from each screen cell's sampled pixel to the
 // actual mask plane. This needs neither magnification nor image centre.
 let shaded=0
 for(let j=-15;j<16;j+=2)for(let i=-17;i<18;i+=2){
  const k=4*((j+16)*dpi*width+(i+18)*dpi)
  const z=(i+.5/dpi)*d/s,y=((j+.5/dpi)*d+light*(s-d))/s-h
  const r=card===2?Math.max(Math.abs(y),Math.abs(z)):Math.hypot(y,z)
  const blocked=!!card&&r<4&&(card!==3||r>2)
  if(light===null)assert(data[k]===73&&data[k+1]===108&&data[k+2]===134)
  else assert.equal(data[k]<145,blocked,'幕面采样点 '+[i,j])
  if(data[k]<145)shaded++
  assert.equal(data[k+3],255)
  samples++
 }
 // Some comparisons have identical readings. Check what a pupil sees at
 // the four specified intersections and along the central twelve cells.
 const lit=(y,z)=>data[4*((y+16)*dpi*width+(z+18)*dpi)]>=145
 let corners=0,opening=0
 for(const i of [-6,6])for(const j of [-6,6])if(lit(i,j))corners++
 for(let j=-11;j<=11;j+=2)if(lit(.25,j))opening++
 observations.set(values.join(),{shaded,corners,opening})
}

function checkMotion({root,update,duration},{light,card,d,h,s}){
 const dots=root.getObjectsByProperty('name','追光点')
 assert.equal(dots.length,light===null?0:card===3?5:4)
 assert.equal(duration,dots.length?Infinity:0)
 if(!dots.length)return
 const xCard=x0+d*cm,xEnd=x0+(s||60)*cm
 const directions=new Set()
 const paths=dots.map(dot=>{
  const rods=dot.parent.children.filter(o=>o.geometry.type==='CylinderGeometry')
  const axis=new T.Vector3(0,1,0).applyQuaternion(rods[0].quaternion)
  const dy=axis.y/axis.x,dz=axis.z/axis.x
  const a=light+dy*d-h,b=dz*d
  const hole=card===3&&Math.hypot(a,b)<1e-6
  if(!card){
   near(Math.abs(light+dy*(s||60)),10)
   near(Math.abs(dz*(s||60)),12)
  }else if(card===2){
   near(Math.abs(a),4);near(Math.abs(b),4)
  }else if(!hole){
   near(Math.hypot(a,b),4);near(a*b,0)
  }
  directions.add([Math.round(a*100),Math.round(b*100)].join(','))
  const edge=card&&!hole
  for(const rod of rods){
   const {height,radiusTop:r}=rod.geometry.parameters
   const left=rod.position.x-axis.x*height/2-r,right=rod.position.x+axis.x*height/2+r
   assert(left>=x0&&right<=xEnd)
   if(edge)assert(right<=xCard-.024||left>=xCard+.048,'边线穿过夹片或夹具')
   near(rod.position.y,y0+light*cm+dy*(rod.position.x-x0))
   near(rod.position.z,dz*(rod.position.x-x0))
  }
  return {dot,dy,dz,edge,min:Infinity,max:-Infinity}
 })
 assert.equal(directions.size,dots.length)
 const initial=dots.map(o=>o.position.clone())
 for(let i=0;i<=240;i++){
  update(i/100)
  for(const p of paths){
   const {dot,dy,dz,edge}=p
   const {x,y,z}=dot.position,r=dot.geometry.parameters.radius*dot.scale.x
   near(y,y0+light*cm+dy*(x-x0))
   near(z,dz*(x-x0))
   assert.equal(dot.visible,r>0)
   assert(x-r>=x0-1e-8&&x+r<=xEnd+1e-8,'追光点穿过灯或幕')
   assert(Math.abs(y-y0)+r<=16*cm+1e-8&&Math.abs(z)+r<=18*cm,'追光点穿过幕框')
   if(!dot.visible)continue
   if(edge)assert(x+r<=xCard-.024+1e-8||x-r>=xCard+.048-1e-8,'追光点穿过遮光片')
   p.min=Math.min(x,p.min);p.max=Math.max(x,p.max)
  }
 }
 for(const [i,{dot,min,max}] of paths.entries()){
  near(dot.position.distanceTo(initial[i]),0)
  assert(min<xCard&&max>xCard,'光路未延伸到夹片两侧')
 }
 animations++
}

function checkLampSeat(head){
 // Check the actual two arc edges in the lamp frame, including after
 // the rest of the chrome hardware has been packed into one mesh.
 const points=o=>{
  const p=o.geometry.attributes.position
  return Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrix))
 }
 const seat=head.children.find(o=>o.geometry?.type==='ExtrudeGeometry')
 const barrel=head.children.find(o=>o.geometry?.parameters?.height===.55)
 const support=head.children.find(o=>o.geometry?.type==='BoxGeometry')
 assert(seat&&barrel&&support)
 const vertices=points(seat),bounds=new T.Box3().setFromPoints(vertices)
 const r=barrel.geometry.parameters.radiusTop
 const arc=points(barrel).filter(v=>v.y<0&&Math.abs(v.z)<=-v.y+1e-7)
 const contacts=new Set()
 for(const p of vertices){
  const radius=Math.hypot(p.y,p.z)
  assert(radius>=r-1e-6,'弧托穿入灯筒')
  if(Math.abs(radius-r)<1e-6){
   assert(arc.some(v=>Math.hypot(v.y-p.y,v.z-p.z)<1e-6))
   contacts.add([p.x,p.z].map(n=>n.toFixed(5)).join())
  }
 }
 assert.equal(contacts.size,2*(barrel.geometry.parameters.radialSegments/4+1))
 const fixed=head.children.filter(o=>o.geometry?.type==='BufferGeometry').flatMap(points)
 const post=fixed.filter(p=>p.x>bounds.min.x&&p.x<bounds.max.x)
 const fins=fixed.filter(p=>p.x<bounds.min.x)
 assert(!!post.length&&!!fins.length)
 near(Math.min(...post.map(p=>p.y)),Math.max(...points(support).map(p=>p.y)))
 near(Math.max(...post.map(p=>p.y)),bounds.min.y)
 assert(bounds.min.x-Math.max(...fins.map(p=>p.x))>.007,'弧托碰到最后一片散热片')
}
function verify(values){
 const [l,card,dist,offset,screen]=values
 const light=[null,0,6,-6][l],d=[15,20,30][dist],h=[0,4,-4,10][offset],s=[null,40,50,60][screen]
 const result=readings(values),{headline}=lab.solve(values)
 if(!l||!card||!s){
  assert.equal(result,null)
  assert.match(headline,!l?/小灯/:!s?/没有幕布/:/亮了/)
 }else{
  // Project the upper and lower edges separately, then intersect with
  // the finite screen. Compare integers at the exact contact boundary.
  const low=(h-4)*s-light*(s-d),high=(h+4)*s-light*(s-d)
  const overlap=Math.min(high,16*d)-Math.max(low,-16*d)
  const expected=[s/d,(high-low)/d,Math.max(0,overlap)/d,(high+low)/(2*d)]
  expected.forEach((n,i)=>near(result[i],n,.005001))
  if(overlap<0){assert.match(headline,/没有落到/);misses++}
  else if(!overlap){assert.match(headline,/刚好碰到/);tangents++}
  else assert.match(headline,overlap===high-low?/完整/:/裁掉/)
 }
 const model=lab.create(values),{root}=model
 root.updateMatrixWorld(true)
 assert(limits.containsBox(new T.Box3().setFromObject(root)))
 root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
 if(lab.presets.some(p=>p.values.every((v,i)=>v===values[i]))){
  checkControls(root,benches.shadow.pose)
  checkControls(root,[.78,.22])
 }
 const lamp=root.getObjectByName('点光源'),mask=root.getObjectByName('遮光轮廓')
 const surface=root.getObjectByName('幕面')
 assert.equal(!!lamp,!!l);assert.equal(!!mask,!!card);assert.equal(!!surface,!!s)
 near(root.getObjectByName('灯到片滑座').position.x,x0+d*cm)
 if(lamp){near(lamp.position.x,x0);near(lamp.position.y,y0+light*cm)}
 if(lamp)checkLampSeat(lamp)
 if(mask){
  near(mask.position.x,x0+d*cm);near(mask.position.y,y0+h*cm)
  const shape=mask.children[0].geometry
  assert.equal(shape.type,['','CircleGeometry','PlaneGeometry','RingGeometry'][card])
  shape.computeBoundingBox()
  const size=shape.boundingBox.getSize(new T.Vector3())
  near(size.x,8*cm);near(size.y,8*cm)
  if(card===3)near(shape.parameters.innerRadius,2*cm)
 }
 const setup={light,card,d,h,s}
 if(surface){
  near(surface.parent.position.x,x0+s*cm);near(surface.parent.position.y,y0)
  checkScreen(surface,setup,values)
 }
 checkMotion(model,setup)
 dispose(root)
 models++
}
function enumerate(values){
 if(values.length===lab.slots.length)return verify(values)
 for(const i of lab.slots[values.length].options.keys())enumerate([...values,i])
}
enumerate([])
assert.deepEqual([models,animations,samples,tangents,misses],[768,576,165888,3,36])

const checkpoints={
 light:[[2,16,16,0],null],block:[null,[2.5,20,20,0]],catch:[[2,16,16,0],null],
 near:[[2,16,16,0],[4,32,32,0]],area:[[2,16,16,0],[3,24,24,0]],
 corners:[[2,16,16,0],[2,16,16,0]],hole:[[3,24,24,0],[3,24,24,0]],
 'lift-lamp':[[2,16,16,0],[2,16,16,-6]],'lift-card':[[2,16,16,0],[2,16,16,8]],
 crop:[[3,24,24,0],[3,24,16,-12]],miss:[[4,32,16,16],[4,32,0,40]]
}
assert.equal(investigations.length,Object.keys(checkpoints).length)
assert.equal(new Set(investigations.map(x=>x.id)).size,investigations.length)
for(const x of investigations){
 assert.match(x.id,/^p-shadow-/)
 assert.equal(x.a.filter((v,i)=>v!==x.b[i]).length,1)
 for(const v of [x.a,x.b])v.forEach((n,i)=>assert(lab.slots[i].options[n]))
 assert.deepEqual([x.a,x.b].map(readings),checkpoints[x.id.slice(9)],x.id)
 const images=key=>[x.a,x.b].map(v=>observations.get(v.join())[key])
 if(x.id==='p-shadow-area')assert.deepEqual(images('shaded'),[64,144])
 if(x.id==='p-shadow-corners')assert.deepEqual(images('corners'),[4,0])
 if(x.id==='p-shadow-hole')assert.deepEqual(images('opening'),[0,6])
 for(const key of ['title','question','observe','expected','explain','limit'])assert(x[key].length)
 assert.match(x.source[1],/^https:\/\//)
}
console.log('光影剧场通过 · '+models+' 种搭配与模型 · '+animations+' 组动画 · '+samples+' 个幕面采样点 · '+investigations.length+' 项对照探究')
