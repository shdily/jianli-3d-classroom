import assert from 'node:assert/strict'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/mixing.js'
import {investigations} from '../src/free/mixing-lessons.js'

const axis={
 absent:0,'direction-sign':1,balance:2,once:3,diminish:2,sensitivity:1,rounding:3,detent:2,
 transit:4,peak:4,plateau:4,stop:2,missing:3,reserve:2,replace:1,loss:0
}
const clean=s=>s.normalize('NFKC').toLowerCase().replace(/\d+(?:\.\d+)?/g,'□').replace(/[\s\p{P}]/gu,'')
const near=(a,b,label)=>assert(Math.abs(a-b)<1e-7,label+' · '+a+' ≠ '+b)
const rounded=n=>Number(n.toFixed(1))
const seen=new Set(),pairs=new Set(),results={},tasks={}
let frames=0

// Find the common temperature by balancing heat given up and taken in.
// Inputs come from the displayed choices, not measure() or sample().
function balance(a,b,ta,tb){
 const volume=a+b
 if(!volume)return {a,b,volume,temp:null,heat:0}
 const temp=ta+(tb-ta)*b/volume
 const fromA=4.2*a*(ta-temp),fromB=4.2*b*(tb-temp)
 near(fromA+fromB,0,'两份水热量平衡')
 return {a,b,volume,temp,heat:Math.abs(fromA)}
}
function volume(s){return s==='空'?0:parseInt(s)}
// Fractions that have reached the cup at the actual slider positions.
// Columns represent simultaneous delivery, the first pour and the second.
const stops=[
 [0,0,0,0],[8,0,.075,0],[15,1/16,.25,0],[25,3/16,.5,0],
 [50,.5,1,0],[75,13/16,1,.5],[100,1,1,1],[50,.5,1,0],[0,0,0,0]
]

// Decode the visible seven-segment bars and decimal point, including the
// unmeasured temperature state. Check the text readout against the actual mesh.
function display(panel,thermal){
 const masks=[63,6,91,79,102,109,125,7,127,111]
 const digits=[0,1,2].map(i=>{
  const bars=panel.getObjectByName('数位'+i).children
  const code=bars.reduce((m,part,j)=>m+(part.visible?1<<j:0),0)
  if(!code)return ''
  if(code===64)return '—'
  assert(masks.includes(code),panel.name)
  return String(masks.indexOf(code))
 })
 const decimal=panel.children[0].visible
 const blank=digits.join('')==='———'
 assert.equal(decimal,thermal&&!blank,panel.name)
 const s=blank?'—':digits.slice(0,2).join('')+(decimal?'.':'')+digits[2]
 assert.equal(panel.userData.value,s,panel.name)
 return blank?null:Number(s)
}

function inspect(label,values){
 assert.equal(values.length,lab.slots.length,label)
 const options=values.map((n,i)=>{
  assert(Number.isInteger(n)&&lab.slots[i].options[n],label)
  return lab.slots[i].options[n]
 })
 seen.add(values.join())
 const a=volume(options[0]),ta=parseInt(options[1]),b=volume(options[2]),tb=parseInt(options[3])
 const order=a&&b?options[4]:'同时注水'
 const end=balance(a,b,ta,tb),delta=end.temp-ta
 const change=!a?'—':(delta<0?'−':delta>0?'+':'')+rounded(Math.abs(delta))+' ℃'
 const {readings}=lab.solve(values)
 assert.deepEqual(readings,[['总水量',end.volume+' mL'],['混合温度',rounded(end.temp)+' ℃'],
  ['甲水温变',change],['传递热量',rounded(end.heat)+' J']],label)
 const {root,update,duration,stops:positions}=lab.create(values)
 const get=name=>root.getObjectByName(name)
 const at={}
 try{
  assert.equal(duration,8,label)
  near(get('顺序手柄').position.x,positions[values[4]].x,label)
  const zero=get('杯中液面').position.y
  for(const [p,sim,first,second] of stops){
   const [x,y]=order==='同时注水'?[sim,sim]:order==='甲先乙后'?[first,second]:[second,first]
   const actual=balance(a*x,b*y,ta,tb)
   update(duration*p/100)
   const tag=label+' @ '+p+'%',state=root.userData.state
   for(const [key,v] of Object.entries({inA:actual.a,inB:actual.b,volume:actual.volume,heat:actual.heat}))near(state[key],v,tag)
   if(actual.temp===null)assert.equal(state.temp,null,tag)
   else near(state.temp,actual.temp,tag)
   const cup=display(get('杯量数字'),false),temp=display(get('杯温数字'),true)
   assert(Math.abs(cup-actual.volume)<=.50000001,tag)
   assert.equal(temp,actual.temp===null?null:rounded(actual.temp),tag)
   const liquid=get('混合水')
   assert.equal(liquid.visible,actual.volume>0,tag)
   if(liquid.visible)near(get('杯中液面').position.y-zero,liquid.scale.y,tag)
   for(const [side,name,input,entered] of [['A','甲',a,actual.a],['B','乙',b,actual.b]]){
    const left=get(name+'余水'),jet=get(name+'水柱')
    const remaining=left.visible?300*left.scale.y/get(name+'刻线6').position.y:0
    const inFlight=state['flight'+side]
    near(remaining+entered+inFlight,input,tag+' '+name)
    assert.equal(jet.visible,inFlight>1e-7,tag)
   }
   const frame={...actual,cup,tempRead:temp,jets:['甲','乙'].map(name=>get(name+'水柱').visible)}
   if(at[p])assert.deepEqual(frame,at[p],tag+' 拖回')
   at[p]=frame
   frames++
  }
 }finally{dispose(root)}
 return {...end,values,ta,tb,at,delta,change}
}

assert.deepEqual(lab.slots.map(x=>x.name),['甲水量','甲水温','乙水量','乙水温','注水顺序'])
assert.equal(investigations.length,16)
for(const field of ['id','title','question']){
 assert.equal(new Set(investigations.map(x=>clean(x[field]))).size,16,field)
}
for(const item of investigations){
 const {id,a,b,source}=item,key=id.slice('m-mixing-'.length)
 assert.match(id,/^m-mixing-[a-z][a-z-]*$/)
 assert(Object.hasOwn(axis,key),id)
 for(const field of ['title','question','observe','expected','explain','limit'])assert(item[field].trim(),id)
 assert(source[0].trim()&&new URL(source[1]).protocol==='https:',id)
 assert.deepEqual(a.flatMap((n,i)=>n===b[i]?[]:[i]),[axis[key]],id)
 pairs.add([a.join(),b.join()].sort().join('|'))
 tasks[key]=item
 results[key]=[inspect(id+' A',a),inspect(id+' B',b)]
}
assert.equal(pairs.size,16)
assert.equal(seen.size,32)

function answer(key,...values){
 const printed=tasks[key].expected.match(/\d+(?:\.\d+)?/g).map(Number)
 assert.deepEqual(printed,values.map(n=>Number(n.toFixed(7))),key)
}

// Reproduce every number in the printed answers, including the extra settings
// selected in the comparison table and the notebook calculations.
const {absent,balance:arms,once,diminish,sensitivity,rounding,detent,transit,peak,plateau,stop,missing,reserve,replace,loss}=results
assert.deepEqual(absent.map(s=>s.change),['—','0 ℃'])
const [empty,filled]=absent
assert.equal(empty.temp,filled.temp)
answer('absent',empty.volume,filled.volume,empty.temp,empty.heat,filled.delta)

const signs=results['direction-sign']
assert(signs[0].delta>0&&signs[1].delta<0)
near(signs[0].heat,signs[1].heat,'相反方向')
answer('direction-sign',...signs.flatMap(s=>[s.at[50].temp,s.temp,Math.abs(s.delta)]),signs[0].heat)
const unequal=arms[1]
answer('balance',...arms.flatMap(s=>[s.temp,-s.delta,s.temp-s.tb]),unequal.a,-unequal.delta,unequal.b,unequal.temp-unequal.tb)
const [mild,cold]=once
const gain=s=>4.2*s.b*(s.temp-s.tb)
const drop=s=>-4.2*s.a*s.delta
answer('once',mild.temp,drop(mild),gain(mild),mild.heat,cold.temp,drop(cold),cold.heat,...once.map(s=>drop(s)+gain(s)))

// Exercise every visible choice for the variable in the two series tables.
function amounts(s){
 return lab.slots[2].options.map((option,i)=>{
  const values=s.values.slice()
  values[2]=i
  const temp=balance(s.a,volume(option),s.ta,s.tb).temp
  assert.equal(lab.solve(values).readings[1][1],rounded(temp)+' ℃')
  return {b:volume(option),temp}
 })
}
const [start,end]=diminish,middle=amounts(start).find(s=>s.b===(start.b+end.b)/2)
assert(start.temp-middle.temp>middle.temp-end.temp)
answer('diminish',start.temp,end.temp,(start.temp+end.temp)/2,middle.b,middle.temp,middle.b-start.b,start.temp-middle.temp,end.b-middle.b,middle.temp-end.temp)
const [low,high]=sensitivity,step=high.ta-low.ta,rise=high.temp-low.temp
near(rise/step,high.a/high.volume,'占比')
answer('sensitivity',low.ta,high.ta,step,low.temp,high.temp,rise,rise,step,1,step/rise,low.a,low.volume)

const [exact,approx]=rounding,reported=approx.at[100].tempRead
const hot=4.2*approx.a*(approx.ta-reported),cool=4.2*approx.b*(reported-approx.tb)
near(approx.temp,(approx.ta+2*approx.tb)/3,'未舍入温度')
answer('rounding',exact.temp,exact.heat,reported,hot,cool,approx.ta+2*approx.tb,3,approx.heat,approx.heat-hot,cool-approx.heat)
const target=45,[left,right]=detent,d1=left.ta-target,d2=target-left.tb
const series=amounts(left),distance=s=>Math.abs(s.temp-target)
assert(series.every(s=>distance(s)>0))
assert.equal(series.sort((a,b)=>distance(a)-distance(b))[0].b,right.b)
answer('detent',d1,d2,left.a,d1,d2,left.a*d1/d2,left.b,left.temp,distance(left),right.b,right.temp,distance(right))

const [sim,first]=transit.map(s=>s.at)
assert.deepEqual(sim[8].jets,[true,true])
assert.deepEqual(first[8].jets,[true,false])
assert.equal(sim[8].tempRead,null)
assert(first[8].cup>0)
answer('transit',8,sim[8].cup,first[8].tempRead,15,sim[15].tempRead,first[15].tempRead)
const [hotFirst,coldFirst]=peak
near(hotFirst.temp,coldFirst.temp,'同一终温')
near(hotFirst.heat,coldFirst.heat,'同一传递热量')
const maximum=s=>Math.max(...Object.values(s.at).map(f=>f.tempRead))
assert(maximum(hotFirst)>50&&maximum(coldFirst)<=50)
answer('peak',hotFirst.at[50].tempRead,coldFirst.at[50].tempRead,hotFirst.temp,hotFirst.heat,...peak.map(maximum))
const [parallel,sequential]=plateau,[early,late]=plateau.map(s=>s.at[50])
assert.equal(early.volume,late.volume)
assert.equal(early.a,early.b)
assert.equal(parallel.temp,sequential.temp)
assert.equal(parallel.heat,sequential.heat)
for(const f of Object.values(parallel.at))if(f.volume)near(f.temp,parallel.temp,'同时注水时杯温')
answer('plateau',early.volume,early.a,early.tempRead,early.heat,late.tempRead,late.heat,parallel.temp,parallel.heat,parallel.heat-early.heat)
const [large,small]=stop,goal=60,needed=large.a*(large.ta-goal)/(goal-large.tb)
near(large.at[75].b,needed,'目标水量')
near(large.at[75].temp,small.temp,'同温停点')
answer('stop',needed,large.a+needed,75,...stop.flatMap(s=>[s.at[75].cup,s.at[75].tempRead]),small.volume,small.temp,large.at[100].tempRead)

const recover=(s,T)=>T+s.a*(T-s.ta)/s.b
for(const s of missing)near(recover(s,s.temp),s.tb,'反推乙初温')
const trial=missing[0]
answer('missing',...missing.flatMap(s=>[s.temp,s.delta,s.tb-s.temp,recover(s,s.temp)]),1,recover(trial,trial.temp+1)-trial.tb)
const available=s=>4.2*s.volume*(s.temp-30)
assert(reserve[0].temp>reserve[1].temp&&available(reserve[0])<available(reserve[1]))
answer('reserve',...reserve.flatMap(s=>[s.volume,s.temp,s.temp-30,available(s)]),available(reserve[1])-available(reserve[0]))
const [initial,next]=replace
near(initial.temp,next.ta,'连续换水')
assert.equal(initial.tb,next.tb)
const remaining=initial.a*next.a/initial.volume
near(remaining/next.volume,(next.temp-next.tb)/(initial.ta-initial.tb),'留存量和温差')
answer('replace',initial.temp,initial.a,initial.a-remaining,remaining,1,next.volume/remaining,next.temp,next.temp-next.tb,1,(initial.ta-initial.tb)/(next.temp-next.tb))
const gaps=loss.map((s,i)=>s.temp-[28,59][i]),heatLoss=loss.map((s,i)=>4.2*s.volume*gaps[i])
assert.notEqual(gaps[0],gaps[1])
near(...heatLoss,'反算损失')
answer('loss',...loss.flatMap((s,i)=>[s.volume,s.temp,gaps[i],heatLoss[i]]))
console.log('双液混温台通过 · 16 项单变量探究 · 32 组配置与答案独立复算 · '+frames+' 帧杯温、入杯量及水柱检查')
