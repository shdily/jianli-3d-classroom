import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,sources} from '../src/courses.js'
import {heatBudget,phaseBudget,entityCount,entities,instantaneousRates,phRatio,powerOfTen,respirationCounts,plantBudget,lastCount,lightBudget} from '../src/changes.js'
import {changesModels} from '../src/changes-models.js'
import {changesMissions} from '../src/changes-missions.js'
import {guides} from '../src/guides/changes.js'
import {makeKit,dispose} from '../src/primitives.js'

const targets={heatcap:[3,126],melting:[4,668],mole:[4,3],molarity:[6,4],dynamicbalance:[3,6],phscale:[4,7],respiration:[3,3],productivity:[200,30],population:[4,12],canopy:[60,30]}
const keys=Object.keys(targets)
const quiz={heatcap:1,melting:2,mole:0,molarity:2,dynamicbalance:1,phscale:0,respiration:1,productivity:2,population:0,canopy:1}
const grades=[8,8,10,10,11,11,10,11,11,11]
for(const table of [changesModels,changesMissions,guides])assert.deepEqual(Object.keys(table).sort(),keys.slice().sort())
assert.equal(Object.values(guides).filter(g=>g.check[1]).length,5)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
const range=p=>Array.from({length:(p.max-p.min)/p.step+1},(_,i)=>p.min+i*p.step)
const valid=(x,p)=>Number.isFinite(x)&&x>=p.min&&x<=p.max&&(x-p.min)%p.step===0
function checkNumbers(id,x,y,steps){
 const [first,second,third,last]=steps.map(s=>s.formula)
 if(id==='heatcap'){
  const {capacity,rise,final}=heatBudget(x,y)
  near(capacity,4.2*x);near(capacity*rise,y);near(final,20+rise)
  assert.ok(final<=70&&final>20)
  assert.ok(last.endsWith(Number(final.toFixed(2))+' ℃'))
 }else if(id==='melting'){
  const {ice,water}=phaseBudget(x,y)
  assert.equal(ice+water,x);assert.equal(water*334,y)
  assert.ok(ice>=0&&water>=0)
  assert.ok(last.includes('= '+ice+' kg'))
 }else if(id==='mole'){
  const [name,symbol,atoms]=entities[y-1]
  assert.ok(first.includes(name)&&first.includes(symbol))
  assert.ok(third.includes(entityCount(x)))
  assert.ok(last.includes(entityCount(x*atoms)))
 }else if(id==='molarity'){
  assert.ok(third.endsWith(Number((x/y).toFixed(2))+' mmol/L'))
  assert.equal(third.includes('≈'),x*100%y!==0)
  assert.ok(last.includes(x+'/'+(1000*y)+' mol/L'))
 }else if(id==='dynamicbalance'){
  const {forward,backward,net}=instantaneousRates(x,y)
  assert.equal(forward,2*x);assert.equal(backward,y)
  assert.equal(net,2*x-y)
  assert.equal(steps[3].body.includes('正逆速率相等'),net===0)
  assert.ok(last.includes(net+' mmol/(L·s)'))
 }else if(id==='phscale'){
  near(Math.log10(phRatio(x,y)),y-x)
  assert.ok(second.includes(powerOfTen(-x))&&second.includes(powerOfTen(-y)))
  assert.equal(last,'a甲/a乙 = '+(x>y?'1/'+10**(x-y):10**(y-x)))
 }else if(id==='respiration'){
  const {glucose,oxygen,co2,water,total}=respirationCounts(x,y)
  assert.equal(glucose+oxygen,co2+water)
  assert.equal(total,[6,12,18][y-1]*x)
  assert.ok(second.includes('= '+total+' 个')&&third.includes('= '+total+' 个'))
 }else if(id==='productivity'){
  const {net,respired}=plantBudget(x,y)
  assert.equal(net+respired,x);near(respired/x,y/100)
  assert.ok(last.endsWith(net+' kJ/(m²·d)'))
 }else if(id==='population'){
  assert.equal(lastCount(x,y),40+x+y)
  assert.ok(last.endsWith('= '+(40+x+y)+' 只'))
 }else if(id==='canopy'){
  const {middle,floor}=lightBudget(x,y)
  assert.equal(middle,x);near(floor/middle,y/100)
  assert.ok(floor<=middle&&last.endsWith(floor+'%'))
 }
}
// Compare the exact SI conversion to independently computed integer counts.
for(let n=1;n<=18;n++){
 const [mantissa,power]=entityCount(n).split(' × 10')
 const exp=Number(power.split('').map(x=>'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(x)).join(''))
 const digits=mantissa.replace('.','')
 const integer=BigInt(digits)*10n**BigInt(exp+1-digits.length)
 assert.equal(integer,BigInt(n)*602214076000000000000000n)
}
function checkScene(course,values,step){
 const k=makeKit(),{id,params}=course,[x,y]=values
 changesModels[id](k,values,step)
 const all=n=>k.root.getObjectsByProperty('name',n)
 const find=n=>k.root.getObjectByName(n)
 assert.ok(k.pose.every(Number.isFinite))
 assert.ok(k.labels.length>=2&&k.labels.length<=4,id)
 assert.ok(k.ticks.length>0&&k.controls.size>0,id)
 for(const c of k.controls.values()){
  if(c.project){
   for(const y of [-4,0,4]){
    const updates=c.project(y,y)
    for(const [key,val] of Object.entries(updates))assert.ok(valid(val,params[key]),id)
   }
  }else assert.ok(valid(c.value,params[c.index]),id+' '+JSON.stringify(c))
 }
 const advance=t=>{k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true)}
 advance(0)
 const originals=[]
 k.root.traverse(o=>{
  originals.push(o.matrixWorld.clone())
  if(o.isMesh){
   for(const attr of ['position','normal'])assert.ok(o.geometry.attributes[attr].array.every(Number.isFinite),id)
  }
 })
 advance(.287)
 let j=0,motion=0
 k.root.traverse(o=>{
  assert.ok(o.matrixWorld.elements.every(Number.isFinite),id)
  if(!o.matrixWorld.equals(originals[j++]))motion++
 })
 assert.ok(motion>0,id+' has no time response')
 const bb=new T.Box3().setFromObject(k.root,true)
 assert.ok(bb.min.x>=-3.8&&bb.max.x<=3.8&&bb.min.y>=-2.33&&bb.max.y<=2.3,id+' outside classroom')
 if(id==='heatcap'){
  near(find('末温柱').userData.temperature,heatBudget(x,y).final)
  assert.equal(all('热量标记').length,y/21)
 }else if(id==='melting'){
  assert.equal(all('冰块').length,2*(x-y/334))
  assert.equal(all('水滴').length,y/167)
 }else if(id==='mole'){
  assert.equal(all('摩尔圆牌').length,x)
  assert.equal(all('实体观察台').length,1)
  const model=find('实体观察台').getObjectByName('单个实体')
  assert.equal(model.children.filter(o=>o.geometry.type==='SphereGeometry').length,entities[y-1][2])
 }else if(id==='molarity'){
  assert.equal(all('溶质计数珠').length,x)
  near(find('每升浓度').children.find(o=>o.userData.concentration).userData.concentration,x/y)
  near(find('液面').position.y,2.667*y/5)
 }else if(id==='dynamicbalance'){
  assert.equal(all('浓度片 A').length,x)
  assert.equal(all('浓度片 B').length,y)
  for(const [name,rate] of [['正反应',2*x],['逆反应',y]])assert.equal(find(name).children.filter(o=>o.geometry?.type==='SphereGeometry').length,rate)
 }else if(id==='phscale'){
  assert.deepEqual(all('读数标记').map(o=>o.userData.ph),[x,y])
  for(let n=3;n<=11;n++)for(const block of all('pH '+n))assert.equal(block.children.filter(o=>o.geometry?.type==='SphereGeometry').length,n)
 }else if(id==='respiration'){
  const {glucose,oxygen,co2,water}=respirationCounts(x,y)
  assert.deepEqual(all('反应物计数板').map(o=>o.userData.atoms),[glucose,oxygen])
  assert.deepEqual(all('产物计数板').map(o=>o.userData.atoms),[co2,water])
 }else if(id==='productivity'){
  assert.equal(all('呼吸份额').length,y/10)
  assert.equal(all('净生产份额').reduce((s,o)=>s+o.userData.energy,0),plantBudget(x,y).net)
 }else if(id==='population'){
  assert.equal(find('身体').count,40+x+y)
  assert.equal(find('头部').count,40+x+y)
 }else if(id==='canopy'){
  assert.equal(find('光量 上方').count,100);assert.equal(find('光量 层间').count,x);assert.equal(find('光量 林下').count,x*y/100)
 }
 advance(1);advance(0)
 let i=0
 k.root.traverse(o=>assert.ok(o.matrixWorld.equals(originals[i++]),id+' animation drift'))
 dispose(k.root)
}
let cases=0,scenes=0
for(const [index,id] of keys.entries()){
 const course=catalog.find(c=>c.id===id),{params}=course,mission=changesMissions[id],guide=guides[id]
 const defaults=params.map(p=>p.value)
 assert.equal(course.grade,grades[index])
 assert.equal(course.quiz[2],quiz[id])
 assert.equal(new Set(course.quiz[1]).size,3)
 assert.ok(course.limit.length>=50)
 assert.ok(new URL(sources[course.ref][1]).protocol==='https:')
 assert.equal(mission.test(defaults),false)
 const hits=[]
 for(const x of range(params[0]))for(const y of range(params[1])){
  const {question,steps}=course.build([x,y])
  assert.ok(question.length>=10)
  assert.equal(steps.length,4)
  for(const s of steps)assert.ok(s.title&&s.body&&s.formula&&!/NaN|undefined|Infinity/.test(JSON.stringify(s)))
  checkNumbers(id,x,y,steps)
  if(mission.test([x,y]))hits.push([x,y])
  cases++
 }
 assert.deepEqual(hits,[targets[id]],id+' challenge has an unexpected solution')
 const [a,b,why]=guide.compare
 for(const row of [a,b])row.forEach((v,i)=>assert.ok(valid(v,params[i])))
 assert.equal(a.filter((q,i)=>q!==b[i]).length,1)
 assert.ok(why.length>=20&&guide.why.length>=60&&guide.why.length<=140,id+' guide length')
 assert.ok(guide.terms.length>=3)
 for(const [term,description,step] of guide.terms)assert.ok(term&&description.length>10&&[0,1,2,3].includes(step))
 const values=[defaults,targets[id],params.map(p=>p.min),params.map(p=>p.max),[params[0].min,params[1].max],[params[0].max,params[1].min]]
 for(const sample of values)for(let step=0;step<4;step++){
  checkScene(course,sample,step);scenes++
 }
}
console.log('changes passed',{lessons:keys.length,cases,scenes})
