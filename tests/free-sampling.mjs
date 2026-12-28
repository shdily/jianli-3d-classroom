// node tests/free-sampling.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,sampling} from '../src/free/sampling.js'
import {investigations} from '../src/free/sampling-lessons.js'
import {extra} from '../src/free/college-lab-inquiries.js'
import {dispose} from '../src/primitives.js'

const near=(actual,expected,tolerance=1e-10)=>{
 if(!(Math.abs(actual-expected)<=tolerance))assert.fail(actual+' ≠ '+expected)
}
const fmt=v=>Number(v.toFixed(4))+' V'
const cases=new Map()
function remember(values){
 assert.equal(values.length,lab.slots.length)
 values.forEach((v,i)=>assert.ok(lab.slots[i].options[v]))
 cases.set(values.join(),values)
}
function* combinations(v=[]){
 if(v.length===lab.slots.length)yield v
 else for(const i of lab.slots[v.length].options.keys())yield* combinations([...v,i])
}

// Derive references directly from the printed settings, using angles in
// turns modulo one cycle. Find ADC codes by locating the next upper edge.
function numeric(values){
 const [f,A,phase,fc,fs,B]=values.map((v,i)=>parseFloat(lab.slots[i].options[v])||0)
 const q=sampling(values),{headline,detail,readings}=lab.solve(values)
 assert.equal(readings.length,4)
 assert.doesNotMatch(headline+detail+JSON.stringify(readings),/NaN|Infinity|undefined/)
 if(!f){
  assert.equal(q,null);assert.ok(readings.every(([,v])=>v==='—'))
  return false
 }
 const pass=fc===0||f<=fc
 const r=f%fs,fold=Math.min(r,fs-r)
 const step=B?2/2**B:0
 assert.equal(q.fs,fs);assert.equal(q.f,f);assert.equal(q.step,step)
 assert.equal(q.blocked,!pass);assert.equal(q.fold,fold);assert.equal(q.boundary,2*fold===fs)
 assert.equal(q.points.length,fs)
 const samples=[],outputs=[]
 let overload=false,max=0
 for(let n=0;n<fs;n++){
  const t=n/fs,{n:index,t:time,v,out,error}=q.points[n]
  const raw=A*Math.sin(2*Math.PI*((n*f)%fs/fs+phase/360))
  const sample=pass&&Math.abs(raw)>1e-12?raw:0
  let output=sample
  if(B){
   let edge=-1+step
   while(edge<1&&edge<=sample+1e-12)edge+=step
   output=edge-step/2
   if(Math.abs(sample)>1)overload=true
   else assert.ok(Math.abs(output-sample)<=step/2+1e-12)
  }
  assert.equal(index,n);near(time,t);near(q.input(t),raw);near(q.equivalent(t),sample)
  near(v,sample);near(out,output);near(error,output-sample)
  if(sample===0)assert.equal(v,0)
  max=Math.max(max,Math.abs(output-sample))
  samples.push(sample);outputs.push(output)
 }
 assert.equal(q.overload,overload)
 const silent=samples.every(v=>v===0)
 assert.equal(q.silent,silent);assert.equal(q.alias,silent?null:fold)
 if(silent)assert.match(detail,/全零/)
 if(!pass)assert.match(headline,/低通/)
 else if(q.boundary)assert.match(headline,/奈奎斯特边界/)
 if(overload)assert.match(detail,/饱和/)
 const pp=a=>Math.max(...a)-Math.min(...a)
 near(q.samplePP,pp(samples));near(q.outputPP,pp(outputs));near(q.maxError,max)
 const expected=[silent?'—':fold+' Hz',fmt(pp(samples)),fmt(pp(outputs)),fmt(max)]
 assert.deepEqual(readings.map(([,v])=>v),expected)
 // Off the lattice, only the canonical band-limited representative is drawn.
 const t=.037
 const angle=(r>fs/2?r-fs:r)*t+phase/360
 const canonical=!pass?0:2*r===fs?samples[0]*Math.cos(Math.PI*fs*t):A*Math.sin(2*Math.PI*angle)
 near(q.equivalent(t),canonical)
 return true
}
let active=0,idle=0
for(const v of combinations()){
 if(numeric(v))active++
 else idle++
}
assert.equal(active,112320);assert.equal(idle,8640)

// Check the actual claims, including cases where all four summary readings
// match and the distinction is visible only on the moving sample display.
const answers={
 rate:[q=>q.alias,2,6],
 indistinguishable:[q=>q.points[1].v,.6928,.6928],
 direction:[q=>q.points[1].v,.8,-.8],
 nyquist:[q=>q.samplePP,0,2],
 dc:[q=>q.points[0].v,.4,-.8],
 prefilter:[q=>q.samplePP,1.6,0],
 extrema:[q=>q.samplePP,1.3856,1.6],
 resolution:[q=>q.maxError,.25,.0625],
 'zero-code':[q=>q.points[0].out,0,.25],
 overload:[q=>q.maxError,.0625,.2625]
}
assert.deepEqual(investigations.map(x=>x.id),Object.keys(answers).map(k=>'u-sampling-'+k))
const all=[...investigations,...extra.sampling]
for(const field of ['id','question'])assert.equal(new Set(all.map(x=>x[field])).size,all.length)
for(const lesson of all){
 const {id,a,b,expected,source}=lesson
 assert.equal(a.filter((v,i)=>v!==b[i]).length,1)
 assert.equal(new URL(source[1]).protocol,'https:')
 for(const field of ['title','question','observe','explain','expected','limit'])assert.ok(lesson[field].length)
 remember(a);remember(b)
 const reference=answers[id.slice('u-sampling-'.length)]
 if(!reference)continue
 const [measure,...results]=reference
 for(const [i,v] of [a,b].entries()){
  near(measure(sampling(v)),results[i],.00005)
  assert.ok(expected.includes(String(results[i]).replace('-','−')),id)
 }
}
const phases=investigations[1],mirror=investigations[2]
for(let n=0;n<8;n++){
 near(sampling(phases.a).points[n].v,sampling(phases.b).points[n].v)
 near(sampling(mirror.a).points[n].v,-sampling(mirror.b).points[n].v)
}
// Recover the quantities from the samples a student can read on the strip.
function compare(key,check){
 const {a,b,expected}=extra.sampling.find(x=>x.id==='u-sampling-'+key)
 return [a,b].map((values,i)=>check(sampling(values),i,expected,values))
}
compare('quadrature',({f,fs,points,samplePP},i,expected)=>{
 assert.equal(f,2);assert.equal(fs,8)
 const [{v:y},{v:x}]=points,angle=Math.atan2(y,x)*180/Math.PI
 near(y,.4);near(x,i?-.6928:.6928,.00005);near(samplePP,1.3856,.00005)
 near(Math.hypot(x,y),.8);near(angle,i?150:30)
 assert.ok(expected.includes(Math.round(angle)+'°'))
})
const candidates=compare('two-clocks',({f,fs,alias,points},i,expected)=>{
 assert.equal(f,14);assert.equal(fs,i?12:8);assert.equal(alias,2)
 const second=points[1].v
 near(points[0].v,0);near(second,i ? .6928 : -.8,.00005)
 const matches=[]
 for(let k=0;k*fs-alias<=16;k++){
  const hz=k*fs+Math.sign(second)*alias
  if(hz>0&&hz<=16)matches.push(hz)
 }
 assert.deepEqual(matches,i?[2,14]:[6,14])
 assert.ok(expected.includes('14 Hz'))
 return matches
})
assert.deepEqual(candidates[0].filter(f=>candidates[1].includes(f)),[14])
compare('window-mean',({f,fs,points},i,expected)=>{
 assert.equal(f,i?3:2);assert.equal(fs,16)
 const sum=xs=>xs.reduce((s,p)=>s+p.v,0)
 const first=sum(points.slice(0,8)),last=sum(points.slice(8))
 near(first,i?1.4966:0,.00005);near(first/8,i ? .1871 : 0,.00005)
 near(last,-first);near(sum(points)/16,0)
 for(let n=0;n<8;n++)near(points[n+8].v,i?-points[n].v:points[n].v)
 assert.ok(expected.includes('−0.1871 V'))
})
// Count codes from the animated LEDs in scene(), once per sample.
const histograms=new Map()
compare('code-histogram',({f,fs,bits,samplePP,outputPP},i,expected,values)=>{
 assert.equal(f,1);assert.equal(fs,i?32:8);assert.equal(bits,3)
 near(samplePP,2);near(outputPP,1.75)
 const counts=i?[7,4,2,2,4,2,4,7]:[1,2,0,0,2,0,2,1]
 assert.ok(expected.includes(counts.join('、')))
 histograms.set(values.join(),counts)
})
for(const {values} of lab.presets)remember(values)
remember([0,0,0,0,0,0])
// Exercise every pointer angle, including both ends of each control.
for(let i=0;i<lab.slots[0].options.length;i++)remember(lab.slots.map(s=>i%s.options.length))

const bounds=new T.Box3(new T.Vector3(-4,-2.45,-2.1),new T.Vector3(4,2.45,2.1))
function geometry(root,values){
 root.updateMatrixWorld(true)
 // The readout and legends must keep their calibrated front face, close
 // both side edges and reach the panel without a gap below the image.
 for(const name of ['波形','逐点读数','信号源','峰值','初相','低通','采样率','量化']){
  const tile=root.getObjectByName(name),{width,height}=tile.geometry.parameters
  const center=tile.getWorldPosition(new T.Vector3()),b=new T.Box3().setFromObject(tile,true)
  near(b.max.z,center.z,1e-7)
  const ray=new T.Raycaster(center.clone().setZ(.846),new T.Vector3(0,0,-1))
  const base=ray.intersectObject(root,true).find(h=>h.object!==tile&&h.point.z<center.z)
  near(b.min.z,base.point.z,1e-7)
  for(const s of [-1,1]){
   ray.set(center.clone().add(new T.Vector3(s*(width/2+.01),height*.13,-.002)),new T.Vector3(-s,0,0))
   near(ray.intersectObject(tile)[0].distance,.01,1e-6)
  }
  const {position,normal,uv}=tile.geometry.attributes
  for(let i=0;i<position.count;i++)if(normal.getZ(i)===1){
   near(uv.getX(i),.5+position.getX(i)/width,1e-7)
   near(uv.getY(i),.5+position.getY(i)/height,1e-7)
  }
 }
 const parts=[]
 root.traverse(o=>{
  if(!o.isMesh)return
  const a=new T.Box3().setFromObject(o,true)
  assert.ok(bounds.containsBox(a),o.name||o.parent.name)
  for(const [other,b] of parts){
   if(!a.intersectsBox(b))continue
   const size=a.clone().intersect(b).getSize(new T.Vector3())
   if(Math.min(size.x,size.y,size.z)<1e-6)continue
   // The square bounds of the round dial overlap those of some radial
   // marks. Check physical radii and reject all other solid penetrations.
   assert.equal(o.parent,other.parent)
   assert.match(o.parent.name,/旋钮$/)
   const d=Math.hypot(o.position.x-other.position.x,o.position.y-other.position.y)
   assert.ok(d>o.geometry.parameters.radiusTop+other.geometry.parameters.radiusTop)
  }
  parts.push([o,a])
 })
 const back=new T.Box3().setFromObject(root.getObjectByName('采样仪机身'),true).min.z
 const rear=new T.Vector3(0,0,-16)
 let previous=-Infinity
 for(let i=0;i<8;i++){
  const led=root.getObjectByName('量化码位'+i)
  const box=new T.Box3().setFromObject(led,true)
  near(box.max.z,back,1e-6)
  assert.ok(box.min.y>previous)
  previous=box.max.y
  // Aim inside a cap triangle, away from the fan's shared centre and seams.
  const target=led.localToWorld(new T.Vector3(.02,0,.01))
  const ray=new T.Raycaster(rear,target.sub(rear).normalize())
  assert.ok(ray.intersectObject(root)[0]?.object===led,led.name+' 被遮挡')
 }
 for(const [i,{name,options}] of lab.slots.entries()){
  const knob=root.getObjectByName(name+'旋钮')
  const pointer=knob.children.find(o=>o.geometry.type==='BoxGeometry')
  const ticks=knob.children.filter(o=>o.geometry.parameters.radiusTop===.017)
  assert.equal(ticks.length,options.length)
  const tick=ticks[values[i]]
  assert.ok(pointer.material===tick.material)
  near(Math.atan2(tick.position.x,tick.position.y),-pointer.rotation.z)
  const target=knob.localToWorld(new T.Vector3(0,0,.304))
  for(const [yaw,pitch] of [[.12,.17],[0,0]]){
   const from=new T.Vector3().setFromSphericalCoords(16,Math.PI/2-pitch,yaw)
   const ray=new T.Raycaster(from,target.clone().sub(from).normalize())
   let hit=ray.intersectObject(root)[0]?.object
   while(hit&&hit.userData.slot===undefined)hit=hit.parent
   assert.equal(hit?.userData.slot,i,name)
  }
 }
}

// Record the same canvas drawing operations as the browser. Verify dot
// positions, the numerical strip, the physical LED bank and replay timing.
function canvas(){
 const g={
  arcs:[],texts:[],fillRect(){this.texts=[]},fillText(s){this.texts.push(s)},
  arc(x,y){this.arcs.push([x,y])},moveTo(){},lineTo(){},setLineDash(){},
  beginPath(){},stroke(){},fill(){}
 }
 return {getContext:()=>g}
}
function scene(values){
 const q=sampling(values),{root,duration,update}=lab.create(values)
 geometry(root,values)
 const graph=root.getObjectByName('波形'),strip=root.getObjectByName('逐点读数')
 const dots=graph.material.map.image.getContext('2d').arcs
 const marker=root.getObjectByName('输出光圈'),guide=root.getObjectByName('采样时刻')
 if(!q){
  assert.equal(duration,0);assert.equal(marker,undefined);assert.equal(dots.length,0)
  update(500);dispose(root);return
 }
 assert.equal(duration,Infinity);assert.equal(dots.length,q.fs)
 const {width,height}=graph.geometry.parameters
 const expected=histograms.get(values.join()),counts=Array(8).fill(0)
 const from=new T.Vector3().setFromSphericalCoords(16,Math.PI/2-.17,.12)
 for(let k=0;k<=q.fs;k++){
  const n=k%q.fs,p=q.points[n]
  for(const offset of [0,.3999]){
   update(k*.4+offset)
   const [x,y]=dots[n]
   near(x,94+1248*p.t);near(y,248-144*p.out)
   near(marker.position.x,width*(x/1400-.5));near(marker.position.y,height*(.5-y/482))
   near(guide.position.x,marker.position.x)
   if(!offset){
    root.updateMatrixWorld()
    const target=marker.localToWorld(new T.Vector3(.071,.003,0))
    const ray=new T.Raycaster(from,target.sub(from).normalize())
    assert.ok(ray.intersectObject(root)[0]?.object===marker,'光圈被遮挡 n='+n)
   }
   assert.deepEqual(strip.material.map.image.getContext('2d').texts,[
    'n = '+n,Number((p.t*1000).toFixed(2))+' ms','样本  '+fmt(p.v),'输出  '+fmt(p.out)
   ])
   let code=0
   for(let b=0;b<8;b++)if(root.getObjectByName('量化码位'+b).material.isMeshBasicMaterial)code+=2**b
   if(q.bits)near((code+.5)*q.step-1,p.out)
   else assert.equal(code,0)
   if(expected&&k<q.fs&&!offset)counts[code]++
  }
 }
 if(expected)assert.deepEqual(counts,expected)
 dispose(root)
}
const headless=lab.create(lab.presets[0].values)
headless.update(1.2);geometry(headless.root,lab.presets[0].values);dispose(headless.root)
globalThis.document={createElement:canvas}
try{for(const values of cases.values())scene(values)}
finally{delete globalThis.document}
console.log(lab.title,active+idle,'组参数，',all.length,'项探究，',cases.size,'个场景的几何、点选与逐点演示通过')
