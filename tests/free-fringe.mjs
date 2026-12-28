// node tests/free-fringe.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,trace} from '../src/free/fringe.js'
import {investigations} from '../src/free/fringe-lessons.js'
import {benches} from '../src/free-catalog.js'
import {dispose} from '../src/primitives.js'

const near=(x,y,tol=1e-10)=>{if(!(Math.abs(x-y)<tol))assert.fail(x+' ≠ '+y)}
const percent=(s,x)=>{
 if(!x)assert.equal(s,'0%')
 else if(x<.0001)assert.equal(s,'<0.01%')
 else near(parseFloat(s),100*x,.005001)
}
function* combinations(values=[]){
 if(values.length===lab.slots.length){yield values;return}
 for(const i of lab.slots[values.length].options.keys())yield* combinations([...values,i])
}
// 从面板读值并换算成 SI 单位。直接积分孔径上的复振幅，再相加取模平方，
// 不使用被测函数中的“包络 × 干涉因子”分解。
function reference({lambda,a,d,L,mask},y){
 const k=2*Math.PI*(y*.001/L)/(lambda*1e-9)
 const slit=center=>{
  if(!k)return [1,0]
  const l=k*(center-a/2)*.001,r=k*(center+a/2)*.001
  return [(Math.sin(r)-Math.sin(l))/(r-l),(Math.cos(l)-Math.cos(r))/(r-l)]
 }
 const envelope=slit(0)[0]**2
 if(mask===1)return {I:envelope,envelope,phase:0,factor:1}
 const [x1,y1]=slit(-d/2),[x2,y2]=slit(d/2)
 const weight=mask===4?-1:mask===3?.5:1
 const norm=1+Math.abs(weight)
 const I=((x1+weight*x2)**2+(y1+weight*y2)**2)/norm**2
 const angle=k*d*.001
 const factor=Math.hypot(1+weight*Math.cos(angle),weight*Math.sin(angle))**2/norm**2
 return {I,envelope,phase:angle/Math.PI+(weight<0?1:0),factor}
}
let count=0,valid=0
for(const values of combinations()){
 count++
 const t=trace(values),{readings,detail}=lab.solve(values)
 const [lamp,mask,sep,width,screen,probe]=values.map((v,i)=>lab.slots[i].options[v])
 assert.deepEqual([t.lambda,t.d,t.a,t.L,t.y,t.mask],[
  Number(lamp.match(/\d+/)?.[0]??0),parseFloat(sep),parseFloat(width),parseFloat(screen)||0,parseFloat(probe),values[1]
 ])
 assert.equal(t.measurable,Boolean(t.lambda&&mask!=='空座'&&t.L))
 const [period,first,peak,intensity]=readings.map(r=>r[1])
 if(!t.measurable){
  assert.deepEqual([period,first,peak,intensity],['—','—','—','—'])
  assert.equal(t.sample,undefined)
  continue
 }
 valid++
 const expected=reference(t,t.y)
 for(const key of ['envelope','phase','factor','I'])near(t[key],expected[key])
 assert.ok(t.I>=0&&t.I<=t.envelope&&t.envelope<=1)
 near(t.sample(-t.y).I,t.I)
 near(t.sample(0).envelope,1)
 near(t.b*t.a,t.lambda*1e-6*t.L*1000)
 near(parseFloat(first),t.b,.000501)
 assert.equal(t.sample(t.b).I,0)
 percent(peak,t.envelope);percent(intensity,t.I)
 if(t.mask===1){
  assert.equal(period,'—');assert.equal(t.p,null)
  assert.doesNotMatch(detail,/两缝|上缝/)
 }else{
  near(t.p*t.d,t.b*t.a)
  near(parseFloat(period),t.p,.000501)
  near(t.sample(t.y+t.p).factor,t.factor)
  if(t.mask===2)near(trace([values[0],4,...values.slice(2)]).I+t.I,t.envelope)
  if(t.mask===3)assert.ok(t.factor>=1/9)
  if(t.mask===4)assert.equal(t.sample(0).I,0)
  if(t.envelope){
   const angle=Math.atan2(Math.sin(t.phase*Math.PI),Math.cos(t.phase*Math.PI))/Math.PI
   const label=detail.match(/相位差为 (.+?)（/)?.[1]
   if(Math.abs(angle)>.999999)assert.equal(label,'π')
   else if(Math.abs(angle)<1e-10)assert.equal(label,'0')
   else near(parseFloat(label),angle,.000501)
  }
 }
}
assert.equal(count,57600);assert.equal(valid,30720)

const outputs={
 open:[94.96,0],width:[40.53,0],order:[40.53,0],distance:[40.53,81.06],
 color:[0,3.65],fade:[81.06,9.01],count:[.52,5.47],leak:[0,10.55],
 reverse:[100,0],side:[4.5,0],sum:[6.74,63.8],symmetry:[79.94,79.94]
}
assert.equal(investigations.length,Object.keys(outputs).length)
assert.equal(new Set(investigations.map(i=>i.id)).size,investigations.length)
for(const x of investigations){
 assert.match(x.id,/^h-fringe-/)
 assert.equal(x.a.filter((v,i)=>x.b[i]!==v).length,1)
 for(const key of ['title','question','observe','explain','expected','limit'])assert.ok(x[key].length)
 assert.match(x.source[1],/^https:\/\//)
 const name=x.id.slice(9),a=trace(x.a),b=trace(x.b)
 const [A,B]=outputs[name]
 near(a.I*100,A,.005);near(b.I*100,B,.005)
 if(name==='order'){near(a.p,b.p);near(b.y/b.p,3);assert.match(lab.solve(x.b).headline,/缺级/)}
 if(name==='distance')near(b.sample(10).I,a.I)
 if(name==='color')near(b.sample(12).I,0)
 if(name==='fade')near(a.I/b.I,9)
 if(name==='sum')near(a.I+b.I,a.envelope)
 if(name==='symmetry')near(a.phase,-b.phase)
}

// 记录实际纹理绘制命令，检查两个屏面、横向色带、曲线和黄标是否使用相同坐标。
function canvas(){
 const ctx={
  rows:[],lines:[],arcs:[],texts:[],globalAlpha:1,
  fillRect(x,y,w,h){if(h===1||w===1)this.rows.push(this.globalAlpha**2)},
  beginPath(){this.path=[]},lineTo(x,y){this.path.push([x,y])},
  stroke(){if(this.path.length)this.lines.push(this.path)},
  arc(x,y){this.arcs.push([x,y])},fillText(s){this.texts.push(s)},
  fill(){},setLineDash(){},ellipse(){}
 }
 return {getContext:()=>ctx}
}
function checkTextures(root,t,values){
 const chart=root.getObjectByName('条纹图').material.map.image.getContext('2d')
 const face=root.getObjectByName('入射面')?.material.map
 assert.equal(root.getObjectByName('背面')?.material.map,face)
 if(!t.measurable){
  assert.equal(chart.rows.length,0)
  assert.equal(face?.image.getContext('2d').rows.length||0,0)
  return
 }
 const rows=face.image.getContext('2d').rows
 assert.equal(rows.length,768);assert.equal(chart.rows.length,1024)
 rows.forEach((x,i)=>near(x,reference(t,24-48*(i+.5)/rows.length).I))
 chart.rows.forEach((x,i)=>near(x,reference(t,48*(i+.5)/chart.rows.length-24).I))
 for(const [i,key] of ['I','envelope'].entries()){
  const line=chart.lines[i]
  assert.equal(line.length,1025)
  for(const [x,y] of line)near((245-y)/136,reference(t,(x-73)*48/1024-24)[key])
 }
 const [[x,y]]=chart.arcs
 near((x-73)*48/1024-24,t.y);near((245-y)/136,t.I)
 assert.equal(chart.texts.at(-1),lab.solve(values).readings[3][1])
}

const [yaw,pitch]=benches.fringe.pose
function view(angle){
 const camera=new T.PerspectiveCamera(22,1.7,.04,98)
 camera.position.setFromSphericalCoords(16,Math.PI/2-pitch,angle)
 camera.lookAt(0,0,0);camera.updateMatrixWorld()
 return camera
}
const camera=view(yaw),reverse=view(-yaw)
function pickPoint(root,p,eye){
 const ray=new T.Raycaster()
 ray.setFromCamera(p.project(eye),eye)
 for(const {object} of ray.intersectObjects(root.children,true)){
  for(let o=object;o;o=o.parent)if(o.userData.slot!==undefined)return o.userData.slot
 }
}
function pick(root,name,dy=0){
 const p=root.getObjectByName(name).getWorldPosition(new T.Vector3())
 p.y+=dy
 return pickPoint(root,p,camera)
}
const bounds=o=>new T.Box3().setFromObject(o,true)
function checkGuide(root,station){
 const block=station.getObjectByName('滑座导向块')
 const shoe=bounds(station.getObjectByName('滑座'))
 near(bounds(block).max.y,shoe.min.y,1e-6)
 for(const s of [-1,1]){
  const rail=bounds(root.getObjectByName('滑轨'+s))
  near(rail.max.y,shoe.min.y,1e-6)
  // Probe the actual side faces at the front, middle and rear of the shoe.
  for(const dx of [-.33,0,.33]){
   const from=rail.getCenter(new T.Vector3())
   from.x=station.position.x+dx
   from.z=s>0?rail.min.z:rail.max.z
   const [hit]=new T.Raycaster(from,new T.Vector3(0,0,-s)).intersectObject(block)
   assert.ok(hit,station.name+' 导向面未覆盖钢轨轴线')
   near(hit.distance,.003,1e-6)
  }
 }
}
function checkProbe(root,screen,probe){
 const clip=bounds(probe.children[0])
 for(const [side,eye] of [[1,camera],[-1,reverse]]){
  const face=screen.getObjectByName(side>0?'背面':'入射面')
  const target=face.getWorldPosition(new T.Vector3())
  target.y+=probe.position.y
  // 标线从夹具延伸至光轴附近。屏心留空，仍能读到真实条纹和点选接收屏。
  assert.equal(pickPoint(root,target.clone(),eye),4)
  const tip=target.clone()
  tip.z+=.03
  assert.equal(pickPoint(root,tip,eye),5,'条纹旁黄标应可直接选中探针')
  const guide=bounds(probe.getObjectByName(side>0?'背面黄标':'入射面黄标'))
  near(guide.getCenter(new T.Vector3()).y,target.y)
  near(guide.max.z,clip.min.z,1e-6)
  near(side>0?guide.min.x:guide.max.x,target.x,1e-6)
  assert.ok(guide.min.z>target.z+.012&&guide.min.z<=tip.z)
 }
}
const limits=new T.Box3(new T.Vector3(-4,-2.45,-2.1),new T.Vector3(4,2.45,2.1))
function checkClearance(root){
 const meshes=[]
 root.traverse(o=>{if(o.isMesh)meshes.push(o)})
 const boxes=meshes.map(o=>new T.Box3().setFromObject(o,true))
 // 光路本身允许重合。光束、光点和所有实体之间须留出净空或仅端面相接。
 const optical=meshes.map(o=>['入射光束','入射线','出射线','衍射范围','光路位置'].includes(o.name))
 for(const [i,a] of boxes.entries()){
  assert.ok(limits.containsBox(a))
  for(let j=0;j<i;j++){
   if(optical[i]&&optical[j])continue
   const b=boxes[j]
   if(a.intersectsBox(b)){
    const overlap=a.clone().intersect(b).getSize(new T.Vector3())
    if(Math.min(...overlap.toArray())>1e-6)assert.fail([i,j].map(k=>meshes[k].parent.name+'/'+meshes[k].name+' #'+k).join(' 碰撞 '))
   }
  }
 }
}

const scenes=[...lab.presets.map(x=>x.values),...investigations.flatMap(x=>[x.a,x.b]),
 [0,0,0,0,0,0],[4,0,0,0,5,23],[0,3,1,1,4,3],[4,4,0,3,0,23]]
for(const mask of [1,2,3,4])for(const sep of [0,1,2,3])for(const width of [0,1,2,3]){
 scenes.push([4,mask,sep,width,1,width%2?23:15])
}
for(const values of scenes){
 values.forEach((v,i)=>assert.ok(lab.slots[i].options[v]))
 const t=trace(values)
 globalThis.document={createElement:canvas}
 let model
 try{model=lab.create(values)}finally{delete globalThis.document}
 const {root,update}=model
 root.updateMatrixWorld()
 checkTextures(root,t,values)
 checkClearance(root)
 for(const [i,{name}] of lab.slots.entries()){
  // 点在遮光区，避免射线恰好穿过单缝。空座则点下方滑块。
  const dy=i<2&&!values[i]?-.87:i===1?.52:0
  assert.equal(pick(root,name,dy),i,name+' '+values)
 }
 const plate=root.getObjectByName('缝片'),screen=root.getObjectByName('接收屏')
 for(const station of [root.getObjectByName('光源'),plate,screen])checkGuide(root,station)
 const probe=root.getObjectByName('探针'),walls=plate.children.filter(o=>o.name==='遮光区')
 const film=plate.getObjectByName('调制片')
 const centers=t.mask>1?[-t.d*1.55,t.d*1.55]:t.mask?[0]:[]
 assert.equal(walls.length,t.mask?centers.length+1:0)
 assert.equal(Boolean(film),t.mask>=3)
 if(film){near(film.position.y,centers[1]);near(film.geometry.parameters.height,3.1*t.a)}
 centers.forEach((c,i)=>{
  const lo=walls[i],hi=walls[i+1]
  const left=lo.position.y+lo.geometry.parameters.height/2,right=hi.position.y-hi.geometry.parameters.height/2
  near((left+right)/2,c);near(right-left,t.a*3.1)
 })
 assert.equal(Boolean(probe),Boolean(t.L))
 if(probe){
  near(probe.position.y,.57*t.y/24)
  near(screen.position.x-.08-plate.position.x,1.645*t.L)
  assert.equal(pick(root,'探针'),5)
  checkProbe(root,screen,probe)
 }
 near(root.getObjectByName('探针 y').children[2].rotation.z,-2.22*t.y/24)
 const rays=root.children.filter(o=>['入射线','出射线'].includes(o.name))
 const dots=root.children.filter(o=>o.name==='光路位置')
 const initial=dots.map(o=>o.position.clone())
 assert.equal(rays.length,t.lambda?Math.max(1,2*centers.length):0)
 assert.equal(dots.length,2*rays.length)
 const paths=rays.map((ray,i)=>{
  const end=s=>ray.localToWorld(new T.Vector3(0,s*ray.geometry.parameters.height/2,0))
  const a=end(-1),b=end(1)
  if(ray.name==='出射线'){
   near(a.y-plate.position.y,centers[i-centers.length])
   near(b.y,probe?screen.position.y+probe.position.y:a.y)
   assert.ok(a.x>plate.position.x+.052&&b.x<screen.position.x-.082)
  }else near(b.y-plate.position.y,centers[i]||0)
  return new T.Line3(a,b)
 })
 const lower=root.getObjectByName('相位指针0'),upper=root.getObjectByName('相位指针1')
 assert.equal(Boolean(lower),Boolean(t.envelope))
 assert.equal(Boolean(upper),Boolean(t.envelope&&t.p))
 let surface=bounds(root.getObjectByName('条纹图')).max.z
 for(const part of [lower,upper].filter(Boolean)){
  const needle=bounds(part)
  near(needle.min.z,surface,1e-6)
  surface=needle.max.z
 }
 if(t.measurable)near(bounds(root.getObjectByName('表针轴帽')).min.z,surface,1e-6)
 for(const time of [0,.1,.7,1.114,5.3,3500,0]){
  update(time)
  if(lower){
   near(lower.rotation.z,2.3*time)
   near(lower.children[0].geometry.parameters.width,.476*Math.sqrt(t.envelope))
  }
  if(upper){
   near(upper.rotation.z-lower.rotation.z,t.phase*Math.PI)
   near(upper.children[0].geometry.parameters.width,lower.children[0].geometry.parameters.width*t.ratio)
  }
  for(const [i,dot] of dots.entries()){
   const path=paths[Math.floor(i/2)],r=dot.geometry.parameters.radius*dot.scale.x
   const u=path.closestPointToPointParameter(dot.position,false)
   near(path.at(u,new T.Vector3()).distanceTo(dot.position),0)
   if(time===0)near(dot.position.distanceTo(initial[i]),0)
   if(time===.1)assert.ok(dot.position.x>initial[i].x)
   assert.ok(dot.position.x-r>path.start.x&&dot.position.x+r<path.end.x)
   for(let j=0;j<i;j++)assert.ok(dot.position.distanceTo(dots[j].position)+1e-9>=r+dots[j].geometry.parameters.radius*dots[j].scale.x)
  }
 }
 dispose(root)
}
console.log('双缝干涉通过',count,'种搭配，其中',valid,'组可测光强，',scenes.length,'组三维装配与回放，',investigations.length,'项对照探究')
