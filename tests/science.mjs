// Run from classroom with node tests/science.mjs. No network, GPU or DOM needed.
import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,sources} from '../src/courses.js'
import {bend,daylight,phases} from '../src/science.js'
import {scienceModels} from '../src/science-models.js'
import {makeKit,dispose} from '../src/primitives.js'

const lessons=Object.keys(scienceModels).map(id=>catalog.find(c=>c.id===id))
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`)
let cases=0,scenes=0
const mul=(pairs,f)=>pairs.length?pairs[0].forEach(x=>mul(pairs.slice(1),xs=>f([x,...xs]))):f([])
function finalNumber(step,expected,unit){
 const m=step.formula.match(new RegExp('([≈=]) ([0-9.]+) '+unit+'$'))
 assert.ok(m,step.formula)
 assert.equal(m[1],Math.abs(expected*100-Math.round(expected*100))<1e-8?'=':'≈')
 near(+m[2],expected,.00500001)
}
assert.equal(lessons.length,16)
for(const l of lessons){
 assert.ok(l&&l.limit&&sources[l.ref]&&l.quiz[1][l.quiz[2]])
 const {id}=l
 const inputs=l.params.map(x=>Array.from({length:Math.floor((x.max-x.min)/x.step)+1},(_,j)=>x.min+j*x.step))
 mul(inputs,v=>{
  const [a,b]=v
  const {question,steps}=l.build(v)
  assert.ok(question.length>10&&steps.length===4)
  for(const st of steps)for(const field of ['title','body','formula'])assert.ok(st[field]&&!/NaN|Infinity|undefined/.test(st[field]))
  const formula=i=>steps[i].formula
  switch(id){
   case 'earth':
    assert.equal(daylight(a),a<6||a>18?'夜晚':a===6?'日出':a===18?'日落':'白昼')
    assert.ok(formula(3).includes(daylight(a)));break
   case 'moon':
    assert.ok(formula(3).includes(phases[a-1]))
    assert.equal(phases[2],'上弦月');assert.equal(phases[4],'满月');break
   case 'speed':assert.ok(formula(3).startsWith('s = '+a*b+' m'));break
   case 'reflection':
    assert.ok(formula(2).endsWith(a+'°'))
    assert.ok(formula(3).endsWith(2*a+'°'));break
   case 'refraction':
    assert.ok(bend(a)>0&&bend(a)<a)
    near(Math.sin(a*Math.PI/180),1.333*Math.sin(bend(a)*Math.PI/180))
    near(+formula(3).match(/≈ ([0-9.]+)°/)[1],bend(a),.005001);break
   case 'lever':finalNumber(steps[3],2*a/b,'N');break
   case 'buoyancy':near(+formula(3).match(/= (\d+)%$/)[1]/100,a/1000);break
   case 'ohm':finalNumber(steps[2],a/b,'A');break
   case 'series':
    finalNumber(steps[2],6/(a+b),'A')
    finalNumber(steps[3],6-6*b/(a+b),'V');break
   case 'parallel':
    finalNumber(steps[1],6/a,'A');finalNumber(steps[2],6/b,'A')
    finalNumber(steps[3],6*(a+b)/(a*b),'A');break
   case 'water':case 'co2':assert.ok(formula(id==='water'?2:3).includes(3*a+' 个'));break
   case 'conserve':
    for(const i of [0,2])assert.ok(formula(i).includes('氢 '+4*a+' 个　氧 '+2*a+' 个'))
    assert.equal(formula(1),'氢分子 '+2*a+' 个　氧分子 '+a+' 个');break
   case 'plant':case 'animal':case 'lungs':assert.ok(question.includes(a+'%'));break
  }
  cases++
 })
 const samples=new Set(['min','value','max'].map(key=>JSON.stringify(l.params.map(p=>p[key]))))
 for(const input of samples)for(let step=0;step<4;step++){
  const v=JSON.parse(input)
  const k=makeKit()
  // Canvas sprite haloes don't affect physical geometry.
  k.glow=(p,c,s,parent)=>k.group(p,parent)
  scienceModels[id](k,v,step)
  assert.ok(k.labels.length>=2&&k.labels.length<=4,id+' label count')
  assert.ok(k.ticks.length>0,id+' missing animation')
  for(const t of [0,.125,.5,.999,1]){
   for(const f of k.ticks)f(t)
   k.root.updateMatrixWorld(true)
   k.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),id+' invalid transform'))
   const bounds=new T.Box3().setFromObject(k.root)
   assert.ok(bounds.min.y> -2.45&&bounds.max.y<2.48&&bounds.min.x> -3.92&&bounds.max.x<3.92,id+' bounds '+JSON.stringify(bounds))
  }
  // Independently measure geometry instead of trusting captions.
  if(id==='reflection'||id==='refraction'){
   const ray=r=>k.root.children.find(o=>o.geometry?.parameters.radiusTop===r)
   const angle=o=>Math.acos(Math.abs(new T.Vector3(0,1,0).applyQuaternion(o.quaternion).y))*180/Math.PI
   near(angle(ray(.024)),v[0])
   near(angle(ray(.025)),id==='reflection'?v[0]:bend(v[0]))
  }
  if(id==='buoyancy'){
   const halves=k.root.children.filter(o=>o.geometry?.parameters.width===2.6)
   assert.equal(halves.length,2)
   const heights=halves.map(o=>o.geometry.parameters.height)
   near(heights[0]/(heights[0]+heights[1]),v[0]/1000)
   for(const o of halves)near(Math.abs(o.position.y),o.geometry.parameters.height/2)
  }
  if(id==='moon'){
   const sun=k.root.children.find(o=>o.material?.uniforms?.sun).material.uniforms.sun.value
   near((1+sun.z)/2,(1-Math.cos((v[0]-1)*Math.PI/4))/2)
   near(sun.length(),1)
  }
  if(id==='earth'){
   const dot=k.labels.find(l=>l.text.includes('时 · ')).anchor
   const angle=(v[0]-12)*Math.PI/12
   near(dot.position.clone().normalize().x,Math.cos(angle))
   near(dot.position.clone().normalize().z,-Math.sin(angle))
  }
  const atoms={f04638:[],fff7dd:[],'293440':[]}
  k.root.traverse(o=>{
   if(o.geometry?.type==='SphereGeometry')atoms[o.material.color?.getHexString()]?.push(o.getWorldPosition(new T.Vector3()))
  })
  if(id==='conserve'){
   for(const sign of [-1,1]){
    assert.equal(atoms.f04638.filter(p=>p.y*sign>0).length,2*v[0])
    assert.equal(atoms.fff7dd.filter(p=>p.y*sign>0).length,4*v[0])
   }
  }
  if(id==='water'||id==='co2'){
   const water=id==='water'
   const center=water?atoms.f04638:atoms['293440'],outside=water?atoms.fff7dd:atoms.f04638
   assert.equal(center.length,v[0]);assert.equal(outside.length,2*v[0])
   for(const [i,o] of center.entries()){
    const [u,w]=outside.slice(i*2,i*2+2).map(p=>p.clone().sub(o))
    near(u.angleTo(w)*180/Math.PI,water?104.5:180,2e-5)
   }
  }
  dispose(k.root)
  scenes++
 }
}
console.log('理科校验通过，共 '+lessons.length+' 课、'+cases+' 组全域输入、'+scenes+' 个三维场景，含 5 个动画采样点。')
