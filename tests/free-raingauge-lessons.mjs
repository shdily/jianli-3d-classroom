import assert from 'node:assert/strict'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/raingauge.js'
import {investigations} from '../src/free/raingauge-lessons.js'
import {tour} from '../src/free/tours/raingauge.js'

const names=['流入主桶','主桶存水','剩余空位','溢流回收']
const near=(a,b,label)=>assert(Math.abs(a-b)<1e-7,label+' '+a+' ≠ '+b)
const changes=(a,b)=>a.flatMap((v,i)=>v===b[i]?[]:[i])
const clean=s=>s.normalize('NFKC').replace(/\d+(?:\.\d+)?/g,'#').replace(/[\s\p{P}]/gu,'')
const choices=new Set(),pairs=new Set(),cases={}
let frames=0

function checkSource(source){
 assert.equal(source.length,2)
 assert(source[0].trim())
 assert.equal(new URL(source[1]).protocol,'https:')
}

// Read the controls as a pupil does. Work in millilitres, filling only the
// unused part of the main tank and passing the rest to the second tank.
function measure(values,label){
 assert.equal(values.length,5,label)
 const [area,mm,pct,cap,before]=values.map((v,i)=>{
  assert(Number.isInteger(v)&&v>=0&&v<lab.slots[i].options.length,label)
  return parseFloat(lab.slots[i].options[v])
 })
 const rain=area*mm*1000,delivered=rain*pct/100
 assert(Number.isInteger(delivered)&&before<=cap&&delivered>0,label)
 function sample(t){
  const incoming=delivered*t
  const caught=Math.min(incoming,1000*(cap-before))
  const main=before+caught/1000,spare=cap-main,overflow=(incoming-caught)/1000
  near(main+overflow,before+incoming/1000,label)
  return {main,spare,overflow}
 }
 const {main,spare,overflow}=sample(1)
 const input=delivered/1000,miss=(rain-delivered)/1000
 const result=lab.solve(values)
 const amounts=[input,main,spare,overflow]
 assert.deepEqual(result.readings,names.map((k,i)=>[k,amounts[i]+' 升']),label)
 assert(result.detail.includes(area+' × '+mm+' = '+rain/1000+' 升'),label)
 assert(result.detail.includes('未收集 '+miss+' 升'),label)
 assert(result.detail.includes('最后两桶合计 '+(1000*before+delivered)/1000+' 升'),label)
 assert(overflow>=0&&overflow<=100&&spare>=0&&main<=cap,label)
 return {label,values,cap,area,mm,pct,before,miss,input,main,spare,overflow,amounts,sample}
}

function inspect(s){
 const {values,label,cap}=s
 const {root,update,duration}=lab.create(values)
 const node=name=>{
  const o=root.getObjectByName(name)
  assert(o,label+' '+name)
  return o
 }
 try{
  assert(duration>0&&Number.isFinite(duration),label)
  const scales=[['主桶',cap,1.82,5],['回收桶',100,1.45,10]]
  for(const [prefix,total,height,step] of scales){
   for(let j=0;j<=total/step;j++){
    near(node(prefix+'刻度'+j).position.y,-1.43+height*j*step/total,label+' '+prefix+'刻线')
   }
  }
  function at(progress){
   update(progress*duration)
   const {main,overflow}=s.sample(progress)
   for(const [prefix,total,height] of scales){
    const amount=prefix==='主桶'?main:overflow
    const surface=node(prefix+'水面'),digits=node(prefix+'读数')
    near(surface.userData.litres,amount,label+' '+prefix+'水量')
    near(surface.position.y,-1.43+height*amount/total,label+' '+prefix+'水位')
    assert.equal(surface.visible,amount>0,label)
    assert(Math.abs(Number(digits.userData.value)/100-amount)<=.00500001,label+' '+prefix+'读数')
   }
   assert.equal(node('雨滴').visible,progress<1,label)
   assert.equal(node('入桶水流').visible,progress<1,label)
   assert.equal(node('溢流水流').visible,progress<1&&overflow>0,label+' 侧管 '+progress)
   frames++
   return [node('主桶水面').position.y,node('回收桶水面').position.y,node('溢流水流').visible]
  }
  const first=at(0)
  at(.25)
  const half=at(.5)
  at(.75)
  at(.99)
  const end=at(1)
  assert.deepEqual(at(.5),half,label+' 回拖')
  assert.deepEqual(at(0),first,label+' 起点')
  assert.deepEqual(at(1),end,label+' 重播')
  if(s.overflow>0){
   const when=(cap-s.before)/s.input
   if(when>0)at(when-.001)
   at(when+.001)
  }
 }finally{dispose(root)}
}

// Pin the one varying control and both end states for each written answer.
const endpoints={
 half:[1,[36,40,0,6],[18,28,12,0]],
 panel:[0,[16,16,44,0],[20,20,40,0]],
 effort:[2,[15,25,35,0],[24,34,26,0]],
 missing:[3,[18,20,0,3],[18,23,7,0]],
 edge:[4,[20,30,0,0],[20,30,0,5]],
 prior:[4,[24,29,1,0],[24,30,0,14]],
 fraction:[3,[30,20,0,10],[30,30,30,0]],
 fit:[0,[24,29,11,0],[36,40,0,1]],
 finder:[1,[8,23,37,0],[20,35,25,0]],
 quarter:[2,[11.25,16.25,3.75,0],[13.5,18.5,1.5,0]],
 start:[4,[40,30,0,10],[40,30,0,20]],
 pace:[3,[60,20,0,40],[60,40,0,20]],
 match:[1,[30,30,0,10],[60,30,0,40]],
 ticks:[0,[40,20,0,20],[50,20,0,30]],
 again:[4,[12,17,23,0],[12,32,8,0]],
 release:[1,[24,30,0,9],[32,30,0,17]],
 relative:[2,[20,20,40,0],[30,30,30,0]],
 garden:[0,[18,18,42,0],[27,27,33,0]],
 relay:[2,[20,20,20,0],[32,32,8,0]],
 bound:[4,[96,20,0,76],[96,20,0,96]]
}
assert.deepEqual(lab.slots.map(s=>s.name),['屋面投影','雨深','集水效率','主桶容量','起始水量'])
assert.equal(investigations.length,20)
assert.deepEqual(investigations[0].a,lab.presets[0].values)
assert.deepEqual(investigations[0].b,lab.presets[1].values)
for(const field of ['id','title','question','observe','explain','expected']){
 assert.equal(new Set(investigations.map(q=>clean(q[field]))).size,20,field)
}
for(const q of investigations){
 const {id,a,b,source}=q
 assert.match(id,/^p-raingauge-[a-z]+$/)
 const key=id.slice('p-raingauge-'.length)
 assert(Object.hasOwn(endpoints,key),id)
 assert.deepEqual(changes(a,b),[endpoints[key][0]],id)
 for(const field of ['title','question','observe','explain','expected','limit']){
  assert(q[field].trim()&&!/[：；:;]/.test(q[field]),id+' '+field)
 }
 checkSource(source)
 const pair=[a,b].map(v=>v.join()).sort().join('|')
 assert(!pairs.has(pair),id+' 重复搭配')
 pairs.add(pair)
 cases[key]=[a,b].map((values,i)=>{
  assert(!choices.has(values.join()),id+' 重复条件')
  choices.add(values.join())
  const s=measure(values,id+(i?' B':' A'))
  assert.deepEqual(s.amounts,endpoints[key][1+i],id)
  inspect(s)
  return s
 })
 assert.notDeepEqual(cases[key][0].amounts,cases[key][1].amounts,id)
}

// Check the questions that need a second calculation or an intermediate frame.
const map=(key,f)=>cases[key].map(f)
assert.deepEqual(map('half',s=>s.main-s.before),[30,18])
assert.equal(cases.half[0].input,2*cases.half[1].input)
const [small,large]=cases.panel
assert.equal((large.input-small.input)/(large.area-small.area),4)
assert.equal(large.miss-small.miss,1)
assert.deepEqual(map('effort',s=>(s.main-s.before)*100/(s.area*s.mm)),[50,80])
assert.deepEqual(map('missing',s=>[s.miss,s.main+s.overflow]),[[6,23],[6,23]])
assert.deepEqual(map('edge',s=>s.sample(.99).overflow>0),[false,true])
assert.deepEqual(map('prior',s=>s.main+s.overflow-s.input),[5,20])
assert.deepEqual(map('fraction',s=>s.main/(s.main+s.spare)),[1,.5])
const bestArea=measure([3,5,4,2,1],'补试五平方米')
assert.deepEqual(bestArea.amounts,[30,35,5,0])
assert.equal(Math.floor((bestArea.cap-bestArea.before)/bestArea.mm),bestArea.area)
inspect(bestArea)
assert.deepEqual(map('finder',s=>s.input/(s.area*s.pct/100)),[2,5])
assert.deepEqual(map('quarter',s=>(s.main-15)*1000/250),[5,14])
assert.deepEqual(map('start',s=>(s.cap-s.before)/s.input),[.75,.5])
assert.deepEqual(map('start',s=>s.sample(.5).main),[20,30])
assert.deepEqual(map('start',s=>s.sample(.75).overflow),[0,10])
assert.deepEqual(map('pace',s=>s.sample(.5).overflow),[10,0])
assert.deepEqual(map('pace',s=>s.sample(.75).overflow),[25,5])
assert.deepEqual(map('pace',s=>s.overflow-s.sample(.75).overflow),[15,15])
assert.deepEqual(map('match',s=>s.sample(5/s.mm)),[
 {main:30,spare:0,overflow:10},{main:30,spare:0,overflow:10}
])
assert.deepEqual(map('ticks',s=>[s.main/5,s.overflow/10]),[[4,2],[4,3]])
assert.deepEqual(map('again',s=>[Math.min(s.cap,s.main+s.input),Math.max(0,s.input-s.spare)]),[[29,0],[40,4]])
assert.deepEqual(map('release',s=>[s.before+s.input-s.cap,Math.max(0,s.input-s.cap)]),[[9,0],[17,2]])
const [original,improved]=cases.relative
assert.equal((improved.input-original.input)/original.input,.5)
assert.equal((improved.input-original.input)/(original.area*original.mm),.25)
assert.deepEqual(map('garden',s=>[s.main/9,3*9-s.main]),[[2,9],[3,0]])
assert.deepEqual(map('relay',s=>[s.main/4,s.main*.75,75*s.main/(s.area*s.mm)]),[[5,15,37.5],[8,24,60]])
assert.deepEqual(map('bound',s=>100-s.overflow),[24,4])
let largest=0
const options=lab.slots.map(s=>s.options.map(value=>parseFloat(value)))
for(const area of options[0])for(const mm of options[1])for(const percent of options[2]){
 for(const cap of options[3])for(const before of options[4]){
  assert(before<=cap)
  largest=Math.max(largest,before+area*mm*percent/100-cap)
 }
}
assert.equal(largest,96)

checkSource(tour.source)
assert(tour.title.length>=4&&tour.title.length<=12)
assert(tour.question.length>=24&&tour.question.length<=55)
assert.equal(tour.steps.length,6)
assert.equal(new Set(tour.steps.map(([name])=>name)).size,6)
assert.equal(new Set(tour.steps.map(([,values])=>values.join())).size,6)
assert.deepEqual(tour.steps[0][1],lab.presets[0].values)
const answers=[[3,6],[1,28],[0,24],[2,1],[3,9],[2,1]]
const axes=[null,1,2,4,3,4]
const quiz=[]
for(const [i,[title,values,index,question,explain,predict]] of tour.steps.entries()){
 assert(title.length>=2&&title.length<=4,title)
 assert(question.length>=12&&question.length<=45,title)
 assert(explain.length>=50&&explain.length<=100,title)
 assert(!/[：；:;]/.test(title+question+explain),title)
 if(i)assert.deepEqual(changes(tour.steps[i-1][1],values),[axes[i]],title)
 const s=measure(values,title)
 assert.deepEqual([index,s.amounts[index]],answers[i],title)
 assert(explain.includes(s.amounts[index]+' 升'),title)
 inspect(s)
 if(i===1||i===4){
  assert.equal(predict.length,3)
  const [a,b,right]=predict
  assert(a.length<=15&&b.length<=15&&a!==b&&[0,1].includes(right),title)
  assert.equal(predict[right],s.amounts[index]+' 升',title)
  quiz.push(right)
 }else assert.equal(predict,undefined)
}
assert.deepEqual(quiz,[1,0])
console.log('雨量与集水通过 '+pairs.size+' 项探究、'+choices.size+' 组条件、1 组补试、6 步讲解和 '+frames+' 帧复算')
