import assert from 'node:assert/strict'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/bending.js'
import {investigations} from '../src/free/bending-lessons.js'
import {tour} from '../src/free/tours/bending.js'

const rad=Math.PI/180,round=x=>Number(x.toFixed(2))
const close=(x,y,tol=1e-8)=>assert(Math.abs(x-y)<tol,x+' ≠ '+y)
const display=x=>x===null?'—':round(x)+'°'
const difference=(x,y)=>x.flatMap((v,i)=>y[i]===v?[]:[i])
const normalize=s=>s.normalize('NFKC').replace(/[0-9]+(?:\.[0-9]+)?/gu,'#').replace(/[\s\p{P}]/gu,'')
const seen=new Set()
function unique(s){
 const v=normalize(s)
 assert(v&&!seen.has(v),s)
 seen.add(v)
}
function source(s){
 assert(s.length===2&&s[0].trim())
 assert.equal(new URL(s[1]).protocol,'https:')
}
const names=['反射角','折射角','临界角','探测结果']
const answers={
 cutoff:[2,'40 74.62 41.81 红光命中','45 — 41.81 未命中'],
 'zero-line':[2,'20 14.86 — 绿光命中','70 44.81 — 绿光命中'],
 straight:[1,'0 0 48.59 绿光命中','— 0 — 未命中'],
 turn:[2,'30 19.47 — 红光命中','60 35.26 — 红光命中'],
 side:[1,'30 41.81 48.59 绿光命中','30 26.39 — 绿光命中'],
 double:[2,'30 19.47 — 红光命中','60 35.26 — 红光命中'],
 identify:[1,'30 19.47 — 未安装','30 11.92 — 未安装'],
 color:[3,'50 18.45 — 红光命中','50 18.45 — 绿光命中'],
 grazing:[4,'48.59 90 48.59 未命中','48.59 90 48.59 红光命中'],
 dark:[3,'— — 33.43 未命中','40 — 33.43 未命中'],
 sky:[1,'80 47.61 — 红光命中','80 41.04 — 红光命中'],
 wet:[1,'60 — 41.81 未命中','60 76.98 62.73 绿光命中'],
 prism:[0,'45 70.53 48.59 绿光命中','45 — 41.81 绿光命中'],
 guide:[2,'20 13.18 — 绿光命中','50 30.71 — 绿光命中'],
 reverse:[2,'41.81 36.34 — 绿光命中','48.59 41.81 — 绿光命中'],
 latch:[4,'45 32.03 — 未安装','45 32.03 — 红光命中'],
 shortcut:[2,'0 0 41.81 绿光命中','30 48.59 41.81 绿光命中'],
 fan:[2,'60 76.98 62.73 绿光命中','70 — 62.73 绿光命中'],
 escape:[2,'20 55.86 24.41 绿光命中','30 — 24.41 未命中'],
 steer:[2,'40 25.37 — 红光命中','45 28.13 — 红光命中']
}

// Reconstruct the ray from its horizontal component on a unit circle.
// In the lower medium a real vertical component must exist. A zero
// component is the grazing case, distinct from an absent ray.
let frames=0
function measure(v,label){
 assert.equal(v.length,lab.slots.length)
 const [top,bottom,angle,lamp,probe]=v.map((n,j)=>{
  const s=lab.slots[j].options[n]
  assert(Number.isInteger(n)&&s,label)
  return s
 })
 const index=s=>s.endsWith('4/3')?4/3:Number(s.split(' ').at(-1))
 const n=index(top),m=index(bottom),on=lamp!=='关闭'
 const sine=angle==='41.81°'?2/3:angle==='48.59°'?3/4:Math.sin(parseFloat(angle)*rad)
 const theta=x=>Math.atan2(x,Math.sqrt(1-x*x))/rad
 const i=theta(sine),h=sine*n/m,grazing=on&&Math.abs(h-1)<1e-10
 const r=!on||h>1+1e-10?null:grazing?90:theta(h)
 const c=n>m?Math.atan2(m,Math.sqrt(n*n-m*m))/rad:null
 const bounce=on&&n!==m?i:null
 const hit={'移走':false,'反射侧':bounce!==null,'透射侧':r!==null&&!grazing,'沿界面':grazing}[probe]
 assert.equal(typeof hit,'boolean')
 const readings=[display(bounce),display(r),display(c),probe==='移走'?'未安装':hit?lamp+'命中':'未命中']
 const actual=lab.solve(v)
 assert.deepEqual(actual.readings,names.map((s,j)=>[s,readings[j]]),label)
 if(on&&r===null)assert.match(actual.headline,/全反射/)
 if(grazing)assert.match(actual.headline,/临界角/)
 const {root,update,duration}=lab.create(v)
 const node=name=>root.getObjectByName(name)
 try{
  assert.equal(duration,on?7.5:0,label)
  const expected={'入射线':on?90+i:null,'反射线':bounce===null?null:90-i,'折射线':r===null?null:r-90}
  for(const [key,deg] of Object.entries(expected)){
   assert.equal(!!node(key),deg!==null,label+' '+key)
   if(deg!==null)close(node(key).rotation.z,deg*rad)
  }
  const marker=node('探测亮点')
  assert.equal(!!marker,hit,label)
  if(hit){
   const pos=marker.position
   close(Math.atan2(pos.y,pos.x)/rad,probe==='反射侧'?90-i:r-90)
  }
  assert.equal(!!node('方向探测器'),probe!=='移走',label)
  const panel=node('探测信号灯')
  const materials=()=>panel.children.map(c=>c.material?.uuid)
  const off=materials()
  const samples=[0,.1,.25,.4,1,.1]
  const distances=[]
  for(const t of samples){
   update(t*duration)
   root.updateMatrixWorld(true)
   const earned=hit&&t>=1/3
   assert.equal(!!marker?.visible,earned,label+' 盘边')
   assert.equal(materials().some((s,index)=>s!==off[index]),earned,label+' 信号灯')
   if(on){
    const entering=t===0||t===.1||t===.4
    const dot=node('入射线光点')
    assert.equal(dot.visible,entering,label)
    distances.push(dot.position.x)
    for(const key of ['反射线光点','折射线光点'])if(node(key)){
     const point=node(key)
     assert.equal(point.visible,!entering,label)
     assert(point.matrixWorld.elements.every(Number.isFinite))
     if(!entering)assert(point.position.x>0)
    }
   }
   frames++
  }
  if(on){
   assert(distances[0]>distances[1]&&distances[1]>distances[2],label)
   close(distances[1],distances.at(-1))
  }
 }finally{dispose(root)}
 return {i,r,c,n,m,hit,readings}
}

assert.equal(investigations.length,20)
const results={},pairs=new Set()
for(const item of investigations){
 const {id,a,b}=item
 assert.match(id,/^m-bending-[a-z-]+$/)
 const key=id.slice('m-bending-'.length)
 assert(!results[key]&&answers[key],key)
 const [slot,first,second]=answers[key]
 assert.deepEqual(difference(a,b),[slot],id)
 const signature=[a.join(','),b.join(',')].sort().join('|')
 assert(!pairs.has(signature),id)
 pairs.add(signature)
 for(const name of ['title','question','observe','expected','explain','limit'])unique(item[name])
 source(item.source)
 const data=[measure(a,id),measure(b,id)]
 assert.notDeepEqual(data[0].readings,data[1].readings)
 assert.deepEqual(data.map(x=>x.readings.join(' ').replaceAll('°','')),[first,second],id)
 results[key]=data
}
assert.deepEqual([investigations[0].a,investigations[0].b],lab.presets.slice(0,2).map(p=>p.values))

// Verify quantities inferred on paper, separately from the instrument.
const R=results,sin=x=>Math.sin(rad*x)
assert.deepEqual(R.cutoff.map(x=>round(x.i-x.c)),[-1.81,3.19])
assert.deepEqual(R['zero-line'].map(x=>round(90-x.i)),[70,20])
assert.deepEqual(R.straight.map(x=>x.hit),[true,false])
assert.deepEqual(R.turn.map(x=>[round(2*x.i),round(180-2*x.i)]),[[60,120],[120,60]])
assert.deepEqual(R.side.map(x=>round(x.r-x.i)),[11.81,-3.61])
close(2*round(R.double[0].r)-round(R.double[1].r),3.68)
assert.deepEqual(R.double.map(x=>[round(sin(x.i)),round(sin(x.r))]),[[.5,.33],[.87,.58]])
assert.deepEqual(R.identify.map(x=>[round(10*sin(x.i)),round(10*sin(x.r))]),[[5,3.33],[5,2.07]])
for(const x of R.identify)close(sin(x.i)/sin(x.r),x.m)
close(R.color[0].r,R.color[1].r)
assert.deepEqual(R.grazing.map(x=>[x.r,x.hit]),[[90,false],[90,true]])
close(round(R.dark[1].i-R.dark[1].c),6.57)
assert.deepEqual(R.sky.map(x=>round(2*round(x.r))),[95.22,82.08])
assert(R.wet[0].c<60&&60<R.wet[1].c)
for(const x of R.prism)close(180-2*x.i,90)
const sideAngles=R.guide.map(x=>round(90-x.r))
assert.deepEqual(sideAngles,[76.82,59.29])
assert(sideAngles[0]>R.wet[1].c&&R.wet[1].c>sideAngles[1])
const rev=R.reverse[1]
close(sin(rev.i),.75)
close(sin(rev.r),2/3)
close(rev.m*sin(rev.r)/rev.n,.75)
assert.deepEqual(R.latch.map(x=>x.hit),[false,true])
const ways=R.shortcut.map(x=>{
 const first=Math.sqrt(104+40*sin(x.i)),last=Math.sqrt(104-40*sin(x.r))
 close(x.n*10+x.m*10,25)
 return [round(first+last),round(x.n*first+x.m*last)]
})
assert.deepEqual(ways,[[20.4,25.5],[19.74,25.31]])
const angles=Array.from({length:11},(_,i)=>60+i)
assert.equal(angles.filter(i=>i<R.fan[0].c).length,3)
assert.equal(angles.filter(i=>i>R.fan[1].c).length,8)
assert.deepEqual(R.escape.map(x=>round(10*Math.tan(x.i*rad))),[3.64,5.77])
close(round(10*Math.tan(R.escape[0].c*rad)),4.54)
close(2*(R.steer[1].i-R.steer[0].i),10)
close(round(10*10*rad),1.75)
close(round(100*10*rad),17.45)

source(tour.source)
assert(tour.title.length>=4&&tour.title.length<=12)
assert(tour.question.length>=24&&tour.question.length<=55)
assert.equal(tour.steps.length,6)
assert.equal(new Set(tour.steps.map(s=>s[1].join())).size,6)
assert.deepEqual(tour.steps[0][1],lab.presets[0].values)
const tourReadings=['74.62°','90°','红光命中','45°','62.73°','红光命中']
for(const [j,[name,v,index,q,explain,quiz]] of tour.steps.entries()){
 unique(name)
 assert(name.length>=2&&name.length<=4)
 assert(q.length>=12&&q.length<=45)
 assert(explain.length>=50&&explain.length<=100)
 if(j)assert.equal(difference(tour.steps[j-1][1],v).length,1)
 const s=measure(v,name)
 assert.equal(s.readings[index],tourReadings[j],name)
 assert(explain.includes(tourReadings[j]))
 if(j===1||j===4){
  assert.equal(quiz.length,3)
  assert(quiz.slice(0,2).every(s=>s.length>0&&s.length<=15))
  assert.equal(quiz[2],j===1?1:0)
  if(j===1){assert.equal(s.r,90);assert.match(quiz[1],/沿界面/)}
  else{close(round(s.r),52.7);assert(s.i<s.c);assert.match(quiz[0],/进入水/)}
 }else assert.equal(quiz,undefined)
}
console.log('bending · 20 对独立探究、6 步讲解、46 组光路和读数、'+frames+' 个时点均通过')
