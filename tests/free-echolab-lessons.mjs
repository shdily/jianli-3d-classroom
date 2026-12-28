import assert from 'node:assert/strict'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/echolab.js'
import {investigations} from '../src/free/echolab-lessons.js'
import {tour} from '../src/free/tours/echolab.js'

const almost=(x,y,label)=>assert(Math.abs(x-y)<1e-7,label+' '+x+' ≠ '+y)
const round=x=>Math.round(x*1000)/1000
const clean=s=>s.normalize('NFKC').replace(/[\d.]+/g,'#').replace(/[\s\p{P}]/gu,'')
const difference=(a,b)=>a.flatMap((v,i)=>v===b[i]?[]:[i])
const source=([name,url])=>assert(name.length>8&&new URL(url).protocol==='https:')
let frames=0

// Derive times from the learner-visible labels, in metres and milliseconds.
// Compare the two time intervals before rounding anything for display.
function calculate(values,label){
 assert.equal(values.length,5,label)
 const [speed,x,width,delay,gap]=values.map((v,i)=>{
  const choice=lab.slots[i].options[v]
  assert(Number.isInteger(v)&&choice,label)
  return choice==='仅一靶'?0:Number(choice.match(/[\d.]+/)[0])
 })
 assert(speed>0&&x>0&&width>0&&delay>=0&&gap>=0,label)
 const c=speed/1000,open=width+delay,blind=open*c/2,minimum=width*c/2
 const targets=gap?[x,x+gap]:[x],arrivals=targets.map(d=>2*d/c)
 const [first,second]=arrivals,spacing=second-first
 const split=gap>0&&spacing+1e-9>=width
 const hits=targets.filter((d,i)=>arrivals[i]+1e-9>=open&&(i===0||split))
 const measured=hits.map(d=>round(d)+' m').join('、')||'未测得'
 const result=lab.solve(values)
 assert.deepEqual(result.readings,[
  ['近靶往返',round(first)+' ms'],['远靶往返',gap?round(second)+' ms':'—'],
  ['盲区边界',round(blind)+' m'],['测得距离',measured]
 ],label)
 for(const detail of [open+' ms',round(c*width)+' m',round(minimum)+' m',
  gap?round(spacing)+' ms':'只装了近靶'])assert(result.detail.includes(detail),label+' '+detail)
 return {values,x,c,width,delay,gap,open,blind,minimum,targets,arrivals,first,second,spacing,hits,readings:result.readings}
}

function replay({values,c,width,open,blind,targets,arrivals,hits},label){
 const model=lab.create(values),{root,duration,span}=model
 try{
  const part=name=>root.getObjectByName(name)
  assert(duration>0&&span>=open&&span+1e-9>=arrivals.at(-1)+width,label)
  const names=['近靶','远靶'].slice(0,targets.length)
  const origin=part('收发探头').position.x,scale=(part('近靶').position.x-origin)/targets[0]
  assert(scale>0,label)
  for(const [i,name] of names.entries())almost(part(name).position.x,origin+targets[i]*scale,label)
  almost(part('盲区标带').position.x,origin+blind*scale/2,label)
  almost(part('屏蔽时间窗').userData.until,open,label)
  const instants=[0,open/2,open,...arrivals.flatMap(t=>[t/2,t,t+width/2,t+width]),span,0]
  for(const time of instants){
   model.update(duration*time/span)
   frames++
   almost(part('示波屏').userData.time,time,label)
   assert.equal(part('接收灯').visible,time+1e-9>=open,label)
   for(const [i,name] of names.entries()){
    const detected=hits.includes(targets[i])&&time+1e-9>=arrivals[i]
    assert.equal(part(name+'前沿标记').visible,detected,label)
    assert.equal(part(name+'包络').geometry.drawRange.count>0,time>arrivals[i]+1e-9,label)
   }
   // Follow each packet's leading and trailing edges, including clipped paths.
   for(const [i,name] of ['发射脉冲',...names.map(n=>n+'回波')].entries()){
    const d=targets[i-1]??targets.at(-1)
    const position=t=>Math.max(0,Math.min(d,i?c*(arrivals[i-1]-t):c*t))
    const a=position(time),b=position(time-width),packet=part(name)
    almost(packet.userData.start,Math.min(a,b),label)
    almost(packet.userData.end,Math.max(a,b),label)
    assert.equal(packet.visible,Math.abs(a-b)>1e-9,label)
   }
  }
 }finally{
  dispose(root)
 }
}

const changed={return:1,calibration:0,outbound:2,center:2,offset:1,boundary:3,tail:3,jump:1,
 spacing:3,touch:4,union:4,hidden:4,multiple:1,walls:4,approach:1,merge:0,budget:2,repeat:1,coarse:1,layers:0}
const seen=new Set(),results={},pairs=new Set(),setups=new Set()
assert.equal(investigations.length,20)
for(const [i,lesson] of investigations.entries()){
 const {id,a,b}=lesson,key=id.replace(/^m-echolab-/,'')
 assert.equal(id,'m-echolab-'+key)
 assert(!results[key]&&Object.hasOwn(changed,key),id)
 assert.deepEqual(difference(a,b),[changed[key]],id)
 if(i===0)assert.deepEqual([a,b],lab.presets.slice(0,2).map(p=>p.values))
 const pair=[a.join(),b.join()].sort().join('|')
 assert(!pairs.has(pair),id)
 pairs.add(pair)
 for(const [field,min] of Object.entries({title:8,question:35,observe:45,expected:40,explain:60,limit:25})){
  const body=lesson[field],value=clean(body)
  assert(body.length>=min&&!seen.has(value),id+' '+field)
  seen.add(value)
 }
 source(lesson.source)
 const row=[a,b].map(values=>{
  assert(!setups.has(values.join()),id)
  setups.add(values.join())
  const result=calculate(values,id)
  replay(result,id)
  return result
 })
 assert.notDeepEqual(row[0].readings,row[1].readings,id)
 results[key]=row
}
assert.equal(setups.size,40)

// Verify the numerical predictions, including the paper-only extensions.
function check(key,derive,expected){
 const actual=results[key].flatMap(derive)
 assert.equal(actual.length,expected.length,key)
 actual.forEach((x,i)=>almost(x,expected[i],key))
}
check('return',v=>[v.first,v.c*v.first,v.x],[20,6.8,3.4,40,13.6,6.8])
check('calibration',v=>[v.first*.34/2,v.x-v.first*.34/2],[4.25,0,1.445,2.805])
check('outbound',v=>[v.x/v.c,v.c*v.width,v.width-v.x/v.c],[5,.68,-3,5,3.4,5])
check('center',v=>[v.first+v.width/2,v.x+v.c*v.width/4],[31,5.27,40,6.8])
const [early,late]=results.offset
check('offset',v=>[v.first+2],[5.4,12.2])
almost(2000*(late.x-early.x)/((late.first+2)-(early.first+2)),1000,'offset')
check('boundary',v=>[v.open,v.blind,v.hits.length],[5,.85,1,7,1.19,0])
check('tail',v=>[v.first+v.width-v.open,v.blind,v.hits.length],[9,1.87,0,0,3.4,0])
check('jump',v=>[v.x,v.hits[0],v.hits.length],[1.7,1.7,2,.85,2.55,1])
check('spacing',v=>[v.blind,v.minimum,v.hits.length],[1.5,1.5,2,3.75,1.5,2])
check('touch',v=>[v.spacing,v.second,v.hits.length],[2,22,1,5,25,2])
check('union',v=>[v.width-v.spacing,v.width+v.spacing,v.spacing*v.c/2],[8,12,.34,5,15,.85])
check('hidden',v=>[v.open,v.second,v.hits.length,...v.hits],[13,15,0,13,20,1,3.4])
check('multiple',v=>[2*v.first,v.second],[30,30,40,35])
check('walls',v=>[(v.first+v.second)*v.c/2,v.gap],[7.65,.85,9.35,2.55])
const [from,to]=results.approach
almost((to.first-from.first)*from.c/2/1.5,-1.7,'approach')
check('merge',v=>[v.spacing,v.hits.length],[2,2,.68,1])
check('budget',v=>[Math.min(v.first-v.delay,v.spacing),v.open,v.hits.length],[10,15,2,10,20,1])
check('repeat',v=>[v.first%25,(v.first%25)*v.c/2,v.first+v.width],[10,1.7,11,10,1.7,36])
check('coarse',v=>[round(v.first),Math.round(v.first/4)*4*v.c/2,v.c*2/2],[4.533,3,1.5,5.667,3,1.5])
const [air,water]=results.layers
almost(air.first+water.first,36.8,'layers')
almost(Math.round(200000*(air.x+water.x)/(air.first+water.first))/100,554.35,'layers')
almost((air.c+water.c)*500,920,'layers')

source(tour.source)
assert(tour.title.length>=4&&tour.title.length<=12&&tour.question.length>=24&&tour.question.length<=55)
assert.equal(tour.steps.length,6)
assert.deepEqual(tour.steps[0][1],lab.presets[0].values)
const selected=['20 ms','3.4 m','22 ms','0.51 m','1.19 m','0.85 m、1.19 m']
const labels=new Set(),steps=new Set()
for(const [i,[name,values,index,question,explanation,choice]] of tour.steps.entries()){
 assert(name.length>=2&&name.length<=4&&!labels.has(name)&&!steps.has(values.join()),name)
 assert(question.length>=12&&question.length<=45&&explanation.length>=50&&explanation.length<=100,name)
 labels.add(name)
 steps.add(values.join())
 if(i)assert.equal(difference(values,tour.steps[i-1][1]).length,1,name)
 const result=calculate(values,name)
 replay(result,name)
 assert.equal(result.readings[index][1],selected[i],name)
 if(i===1||i===4){
  assert(choice.length===3&&choice[0]!==choice[1]&&choice.slice(0,2).every(s=>s.length>0&&s.length<=15),name)
  assert.equal(choice[2],i===1?0:1,name)
  assert.equal(result.hits.length,1,name)
  const nearOnly=result.hits[0]===result.targets[0]
  const answer=i===1?(nearOnly?'漏掉远靶':'漏掉近靶'):(nearOnly?'只有近靶':'只有远靶')
  assert.equal(choice[choice[2]],answer,name)
 }else assert.equal(choice,undefined,name)
}
console.log('echolab lessons OK · 20 pairs · 40 distinct setups · 6 steps · '+frames+' frames')
