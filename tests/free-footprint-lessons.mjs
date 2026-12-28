import assert from 'node:assert/strict'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/footprint.js'
import {investigations} from '../src/free/footprint-lessons.js'
import {tour} from '../src/free/tours/footprint.js'

const near=(a,b,label)=>assert(Math.abs(a-b)<1e-7,label+' · '+a+' ≠ '+b)
const round=(n,k=3)=>Number(n.toFixed(k))
const clean=s=>s.normalize('NFKC').replace(/[0-9.]+/g,'□').replace(/[\s\p{P}]/gu,'')
const unique=xs=>assert.equal(new Set(xs).size,xs.length,'重复 '+xs.join(' / '))
const changes=(a,b)=>a.flatMap((x,i)=>x===b[i]?[]:[i])
const axes={turn:1,support:3,level:0,density:0,strips:1,pads:2,shares:2,blind:2,gravity:5,scale:3,
 restore:5,counter:0,limit:4,steps:3,zero:3,impossible:3,hidden:2,print:1,split:3,rounding:3}
const setups=[],pairs=[],byKey={}
let frames=0

// Decode the labels, treating each footprint as a set of 1 cm² cells.
// Use SI units for all forces and pressures before formatting the result.
function calculate(v,label){
 assert.equal(v.length,6,label)
 const [size,face,feet,added,substrate,field]=v.map((i,j)=>{
  assert(Number.isInteger(i)&&lab.slots[j].options[i],label)
  return lab.slots[j].options[i]
 })
 const sides=size.match(/\d+/g).map(Number)
 const [w,d]=face.split('×').map(axis=>sides['长宽高'.indexOf(axis)])
 const V=sides.reduce((a,b)=>a*b),h=V/(w*d),m=V*1e-6*1000
 const extra=parseFloat(added),g=parseFloat(field),limit=parseFloat(substrate)
 const strips=feet.startsWith('双条'),count=feet==='整面'?1:strips?2:4
 const side=count===1?0:Number(feet.match(/\d+/)[0])
 let S=0
 for(let x=0;x<w;x++)for(let z=0;z<d;z++){
  const atEnd=(x<side||x>=w-side)&&(strips||z<side||z>=d-side)
  if(count===1||atEnd)S++
 }
 const F=(m+extra)*g,squareMetres=S*1e-4,p=F/squareMetres/1000
 const capacity=limit*1000*squareMetres,margin=capacity-F
 const {readings,headline}=lab.solve(v)
 assert.deepEqual(readings,[['压力',round(F)+' N'],['接触面积',S+' cm²'],
  ['平均压强',round(p)+' kPa'],['承重余量',round(margin)+' N']],label)
 assert.equal(headline,Math.abs(margin)<1e-7?'恰好达到限值':margin>0?'低于基底限值':'超过基底限值',label)
 return {label,v,w,d,h,V,m,extra,g,limit,count,S,F,p,capacity,margin,readings}
}

// Rewind after settling to check the placement, sweep and final readout.
function inspect({v,label,w,d,h,extra,F,p,S,count,limit}){
 const {root,duration,stops,update}=lab.create(v)
 try{
  assert(duration>0&&Number.isFinite(duration),label)
  assert.equal(stops.length,lab.slots[3].options.length,label)
  const find=name=>root.getObjectByName(name)
  const item=name=>{const x=find(name);assert(x,label+' '+name);return x}
  const body=item('方块').geometry.parameters
  near(body.width/.146,w,label);near(body.depth/.146,d,label);near(body.height/.146,h,label)
  const meter=item('压强表'),range=meter.userData.range
  const force=()=>(item('压力指针').position.y+1.263)/.057
  const gauge=name=>(210-item(name).rotation.z*180/Math.PI)*range/240
  near(gauge('限值红标'),limit,label)
  const table=item('载物台').position.y,assembly=item('压载组件')
  const at=q=>{update(q*duration);frames++}
  at(0)
  assert(assembly.position.y>table,label)
  at(.4)
  near(assembly.position.y,table,label)
  near(force(),0,label);near(gauge('压强表针'),0,label)
  at(1)
  assert(item('压强终值').visible&&item('接触面积终值').visible,label)
  near(force(),F,label);near(gauge('压强表针'),p,label)
  assert(range>=Math.max(p,limit)-1e-7,label)
  let cells=0
  for(let i=0;i<count;i++){
   const tile=item('接触区'+i),solid=count===1?item('方块'):item('支脚'+i)
   assert(tile.visible,label)
   const {width,height}=tile.geometry.parameters
   const dimensions=solid.geometry.parameters
   near(width*tile.scale.x/.103,dimensions.width/.146,label)
   near(height*tile.scale.y/.103,dimensions.depth/.146,label)
   near(tile.position.x/.103,solid.position.x/.146,label)
   near(-tile.position.y/.103,solid.position.z/.146,label)
   cells+=width*height/.103**2
  }
  near(cells,S,label)
  assert(!find('接触区'+count),label)
  for(let i=0;i<=6;i++)assert.equal(!!find('砝码'+i),i<Math.round(extra/.4),label)
  at(.65)
  assert(item('接触扫描线').visible&&!item('接触面积终值').visible,label)
  assert(force()>0&&force()<F&&gauge('压强表针')<p,label)
  at(1)
  near(force(),F,label);near(gauge('压强表针'),p,label)
 }finally{dispose(root)}
}

assert.equal(investigations.length,20)
for(const field of ['id','title','question','observe','expected','explain','limit'])
 unique(investigations.map(task=>clean(task[field])))
for(const task of investigations){
 const {a,b,id,source}=task,key=id.replace(/^m-footprint-/,'')
 assert.match(id,/^m-footprint-[a-z]+$/)
 assert.equal(new URL(source[1]).protocol,'https:')
 assert(source[0]&&Object.hasOwn(axes,key),id)
 assert.deepEqual(changes(a,b),[axes[key]],id)
 setups.push(a.join(),b.join())
 pairs.push([a.join(),b.join()].sort().join('|'))
 const results=[a,b].map((v,i)=>calculate(v,id+(i?' B':' A')))
 assert.notDeepEqual(results[0].readings,results[1].readings,id)
 results.forEach(inspect)
 byKey[key]=results
}
unique(setups);unique(pairs)
assert.deepEqual(byKey.turn.map(s=>s.v),lab.presets.slice(0,2).map(p=>p.values))

// Include the paper calculations in the numeric checks of each answer.
function answer(key,...values){
 const {expected}=investigations.find(t=>t.id==='m-footprint-'+key)
 const numbers=expected.replaceAll('−','-').match(/-?\d+(?:\.\d+)?/g).map(Number)
 assert.deepEqual(numbers,values.map(n=>round(n,4)),key)
}
const {turn,support,level,density,strips,pads,shares,blind,gravity,scale,restore,counter,
 limit,steps,zero,impossible,hidden,print,split,rounding}=byKey
answer('turn',turn[0].F,...turn.flatMap(s=>[s.S,s.p]),turn[1].p/turn[0].p)
answer('support',...support.map(s=>s.F),...support.map(s=>(s.m+s.extra)*s.g),support[1].F-(support[1].m+support[1].extra)*support[1].g)
near(level[0].p,level[1].p,'等厚整面')
answer('level',...level.flatMap(s=>[s.S,s.F]),level[0].F/level[0].S,level[1].p)
const volume=density[1].V-density[0].V,grams=1000*(density[1].F-density[0].F)/density[0].g
answer('density',...density.map(s=>s.h),volume,...density.map(s=>s.F),grams,grams/volume)
for(const s of strips)near(s.S/(s.d*s.count),1,'条脚宽')
answer('strips',...strips.flatMap(s=>[s.w,s.d,s.S]),strips[0].S/(2*strips[0].d))
answer('pads',pads[0].F,pads[0].F/4,...pads.map(s=>s.S/4),...pads.map(s=>s.p))
answer('shares',...shares.flatMap(s=>[s.F/s.count,s.S/s.count,s.p]))
for(const pair of [pads,shares,blind])assert(pair[0].margin*pair[1].margin<0)
const variant=(s,slot,index)=>calculate(s.v.map((x,i)=>i===slot?index:x),s.label+' 辅助复算')
for(const [i,s] of blind.entries()){
 const possible=[0,1,2,3].filter(j=>variant(s,2,j).S===s.S)
 assert.deepEqual(possible,i?[2]:[1,3])
}
answer('blind',blind[0].F,...blind.flatMap(s=>[s.p,10*s.F/s.p]))
answer('gravity',...gravity.map(s=>s.F),gravity[1].F/gravity[1].g,...gravity.map(s=>s.p))
const dx=scale[1].extra-scale[0].extra,dF=scale[1].F-scale[0].F
answer('scale',...scale.map(s=>s.F),dx,dF,dF/dx,scale[0].F*dx/dF-scale[0].extra)
const twice=variant(restore[1],3,2),back=variant(restore[1],3,4)
near(back.p,restore[0].p,'恢复压强')
answer('restore',...restore.map(s=>s.p),twice.extra,twice.p,back.extra,back.p)
answer('counter',...counter.flatMap(s=>[s.F,s.p]),...counter.map(s=>s.extra*s.g*10/s.S))
answer('limit',limit[0].F,limit[0].S,limit[0].p,...limit.map(s=>s.margin),limit[1].capacity-limit[0].capacity)
const [low,high]=steps,cap=low.capacity/low.g-low.m
const fitting=s=>lab.slots[3].options.map((_,j)=>variant(s,3,j)).filter(x=>x.margin>=-1e-7)
answer('steps',low.extra,low.margin,cap,fitting(low).at(-1).extra,cap-low.extra,high.extra,-high.margin)
answer('zero',...zero.flatMap(s=>[s.F,s.p,s.margin]))
assert(Math.abs(zero[0].margin)<1e-7&&zero[1].margin<0)
const min=impossible[0],required=10*min.F/min.limit
assert.equal(fitting(min).length,0)
answer('impossible',min.F,...impossible.map(s=>-s.margin),required,required/min.count)
const [a,b]=hidden,area=a.S-b.S,margin=a.margin-b.margin
answer('hidden',a.S,a.margin,b.S,b.margin,area,margin,10*margin/area,a.S*margin/area-a.margin)
const mid=variant(print[0],1,1)
assert.deepEqual([print[0],mid,print[1]].map(s=>s.p>=2.5&&s.p<=3),[false,true,false])
answer('print',mid.F,...print.map(s=>s.p),mid.S,mid.p)
const unit=split[0].S/2,left=unit*5/10,right=unit*15/10
answer('split',unit,left,right,left+right,split[0].F/2,split[1].F,split[1].F/2,split[1].F/2-left)
const inferred=rounding.map(s=>parseFloat(s.readings[2][1])*s.S/10)
near(inferred[0]-rounding[0].F,rounding[1].F-inferred[1],'舍入误差')
answer('rounding',...rounding.flatMap((s,i)=>[round(s.p),inferred[i],s.F]),inferred[0]-rounding[0].F)

assert.equal(tour.steps.length,6)
unique(tour.steps.map(s=>s[0]));unique(tour.steps.map(s=>s[1].join()))
assert.equal(new URL(tour.source[1]).protocol,'https:')
const journey=tour.steps.map(([name,v,n,q,why,choice],i)=>{
 assert(name.length>=2&&name.length<=4&&q.length>=12&&q.length<=45&&why.length>=50&&why.length<=100,name)
 if(i)assert.equal(changes(tour.steps[i-1][1],v).length,1,name)
 else assert.deepEqual(v,lab.presets[0].values)
 const s=calculate(v,name)
 inspect(s)
 const [field,result]=s.readings[n]
 assert(why.replaceAll('−','-').includes(result),name+' '+field+' '+result)
 if(i===1||i===4)assert(choice&&choice[0]!==choice[1]&&choice.slice(0,2).every(text=>text.length<=15),name)
 return s
})
const [flat,small,large,base,four,three]=journey
near(small.p/flat.p,50,'小脚压强倍数')
near(large.S-small.S,12,'增加的亮格')
near(base.margin,6,'换基底后余量')
near(four.margin,-2,'添两枚超限')
assert.equal(tour.steps[1][5][tour.steps[1][5][2]],'增至原来的 50 倍')
assert.equal(tour.steps[4][5][tour.steps[4][5][2]],'不能，超出 2 N')
assert.notEqual(tour.steps[1][5][2],tour.steps[4][5][2])
assert.equal(fitting(three).at(-1).v[3],3)
assert.equal(fitting(variant(three,2,2)).length,0)
console.log('压强与承重通过 · 20 项单变量探究 · 40 组条件和答案 · 6 步讲解 · '+frames+' 帧读数及接触图校验')
