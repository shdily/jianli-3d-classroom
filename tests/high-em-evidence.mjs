import assert from 'node:assert/strict'
import {activities} from '../src/activities/high-em.js'
import {catalog,normalize} from '../src/courses.js'
import {bridgeworksModels} from '../src/bridgeworks-models.js'
import {advancedModels} from '../src/advanced-models.js'
import {cosmosModels} from '../src/cosmos-models.js'
import {makeKit,dispose} from '../src/primitives.js'

// The glow texture needs a canvas. Keep the actual model, ticks and label anchors.
const context={createRadialGradient:()=>({addColorStop(){}}),fillRect(){}}
globalThis.document={createElement:()=>({getContext:()=>context})}
const models={...bridgeworksModels,...advancedModels,...cosmosModels}
const rounded=(n,d=2)=>+n.toFixed(d)
const readings={
 flux:([B,angle])=>[1000*B*.2**2*Math.cos(angle*Math.PI/180),'mWb','Φ'],
 emf:([length,speed])=>[.5*length*speed,'V','ℰ'],
 gaswork:([p,dV])=>[p*1000*dV/1000,'J','W'],
 capacitor:([area,gap])=>[8.85*(area/10000)/(gap/1000),'pF','C'],
 dryparcel:([temp,h])=>[temp-9.8*h/1000,'°C','终点约']
}

// Match signed quantities with units, including typographic minus and trailing zeros.
function answer(q,n,unit){
 const numbers=[...q.expected.replaceAll('−','-').matchAll(/-?\d+(?:\.\d+)?\s*([A-Za-z°μ%/·]+)/g)]
 assert(numbers.some(([s,u])=>u===unit&&parseFloat(s)===n),q.id+' · 答案缺少 '+n+' '+unit)
}

function observe(q,v){
 const lesson=catalog.find(c=>c.id===q.course)
 assert.deepEqual(normalize(lesson,v),v,q.id)
 const [raw,unit,prefix]=readings[q.course](v)
 const n=rounded(raw),value=n+' '+unit
 const formula=lesson.build(v).steps[q.step].formula
 assert(formula.endsWith(' '+value),q.id+' · '+formula+' ≠ '+value)
 answer(q,n,unit)
 const k=makeKit(),arrows=[],draw=k.arrow
 k.arrow=(a,b,...args)=>{arrows.push([a,b]);return draw(a,b,...args)}
 const label=s=>k.labels.find(l=>l.text===s)
 const frame=t=>{k.ticks.forEach(f=>f(t));k.flush?.()}
 try{
  models[q.course](k,v,q.step)
  frame(0)
  if(q.course==='dryparcel')assert(label('0 m')&&label(v[0]+' °C'),q.id)
  frame(1)
  assert(k.labels.some(l=>l.text.startsWith(prefix+' ')&&l.text.endsWith(' '+value)),q.id+' · 缺少标签 '+value)
  if(q.course==='flux'){
   assert(label('法线 · '+v[1]+'°')&&label('B = '+v[0]+' T'),q.id)
   if(q.id==='h-flux-line-calibration'){
    // Exclude the central normal and separately count the front and back rows.
    const rows=[-1,1].map(side=>arrows.filter(([a,b])=>a[2]*side>0&&b[1]>a[1]).length)
    assert.deepEqual(rows,v[0]===.1?[3,3]:[7,7],q.id)
   }
  }else if(q.course==='emf'){
   assert(label('B 朝外')&&label('上端 −').anchor.position.y>label('下端 +').anchor.position.y,q.id)
  }else if(q.course==='gaswork'){
   assert(label('p = '+v[0]+' kPa')&&label('V₂ = '+(1+v[1])+' L'),q.id)
  }else if(q.course==='capacitor'){
   assert(label('正极板 +')&&label('负极板 −'),q.id)
   assert(arrows.length&&arrows.every(([a,b])=>a[1]>b[1]),q.id)
  }else if(q.course==='dryparcel'){
   assert(label(v[1]+' m')&&label(value),q.id)
  }
 }finally{dispose(k.root)}
 return n
}

const pairs=new Map()
for(const course of Object.keys(readings))assert.equal(activities.filter(q=>q.course===course).length,4,course)
for(const q of activities){
 assert(!pairs.has(q.id),q.id)
 assert.equal(q.a.filter((n,i)=>n!==q.b[i]).length,1,q.id)
 assert.equal(new URL(q.source[1]).protocol,'https:',q.id)
 const a=observe(q,q.a),b=observe(q,q.b)
 assert.notEqual(a,b,q.id)
 pairs.set(q.id,{q,a,b})
}
assert.equal(pairs.size,20)

// Recompute the paper extensions from the two validated readings. The extra
// conditions (e.g. resistance, time or water vapour pressure) come from the question.
let checked=0
function check(id,verify){
 const {q,a,b}=pairs.get('h-'+id)
 verify(a,b,(n,u,d=2)=>answer(q,rounded(n,d),u),q)
 checked++
}
check('gaswork-spring-load',(a,b,expect)=>{
 expect((a+b)/2,'J')
 expect((b-a)/2,'J')
})
check('gaswork-mole-normalization',(a,b,expect,q)=>{
 for(const [work,[p]] of [[a,q.a],[b,q.b]]){
  const rise=300*work/p // V₁ = 1 L, 1 kPa·L = 1 J
  expect(rise,'K')
  expect(300+rise,'K')
 }
})
check('gaswork-steady-rate',(a,b,expect,q)=>{
 for(const [work,[,dV]] of [[a,q.a],[b,q.b]]){
  const seconds=dV/.1
  expect(seconds,'s')
  expect(work/seconds,'W')
 }
})
check('gaswork-reverse-segment',(a,b,expect)=>{
 expect(a-b,'J')
 expect(b-a,'J')
})
check('capacitor-scale-midpoint',(a,b,expect,q)=>{
 const middle=(a+b)/2,cd=a*q.a[1],gap=cd/middle
 expect(middle,'pF')
 expect(gap,'mm')
 expect(2-gap,'mm')
 expect(cd/2,'pF')
})
check('capacitor-partial-fill',(a,b,expect)=>{
 assert.equal(2*a,b)
 expect(3*a,'pF')
 expect(3*a+(b-a),'pF')
})
check('capacitor-charging-delay',(a,b,expect)=>{
 const R=1e6
 expect(5/R*1e6,'μA')
 expect(5*(1-Math.exp(-1)),'V')
 for(const c of [a,b])expect(R*c*1e-12*1e6,'μs')
})
check('capacitor-lc-reversal',(a,b,expect)=>{
 for(const c of [a,b])expect(Math.PI*Math.sqrt(.01*c*1e-12)*1e6,'μs')
})
check('dryparcel-ascent-rate',(a,b,expect,q)=>{
 const rise=(a-b)/9.8*1000
 assert.equal(rounded(rise),q.b[1]-q.a[1])
 expect(rise/1000,'km')
 expect(rise/((35-10)*60),'m/s')
})
check('dryparcel-mixing-ratio',(a,b,expect,q)=>{
 const cold=(b-13.1)/(b-a)
 assert.equal(rounded(cold,6),rounded(2/3,6))
 assert(q.expected.includes('2/3')&&q.expected.includes('1/3'))
 expect((a+b)/2,'°C')
})
check('dryparcel-relative-humidity',(a,b,expect)=>{
 const saturation=new Map([[4.4,8.4],[14.2,16.2]])
 expect(7.12/saturation.get(a)*100,'%',0)
 expect(6.32/saturation.get(b)*100,'%',0)
})
check('dryparcel-inversion-profile',(a,b,expect,q)=>{
 const low=10,high=12.5
 assert(a>b&&low<high)
 expect(a-b,'°C')
 expect(low,'°C')
 expect(high,'°C')
 assert(q.question.includes((high-low)+' °C'))
})
assert.equal(checked,12)
console.log('高中 5 门课、20 项探究、40 组公式与场景读数、12 项延伸计算核对通过')
