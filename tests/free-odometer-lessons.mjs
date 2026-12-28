import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/odometer.js'
import {investigations} from '../src/free/odometer-lessons.js'
import {tour} from '../src/free/tours/odometer.js'

const axis={reach:0,quarters:1,mirror:3,origin:2,extra:1,pace:1,patch:1,rest:1,
 first:4,common:4,single:1,double:4,clear:2,offset:2,close:1,meter:0,diameter:0,
 return:1,overlap:2,corners:0}
const diff=(a,b)=>a.flatMap((v,i)=>v===b[i]?[]:[i])
const clean=s=>s.normalize('NFKC').replace(/\d+(?:\.\d+)?/g,'□').replace(/[\s\p{P}]/gu,'')
const near=(x,y,why)=>assert(Math.abs(x-y)<1e-6,why+' · '+x+' ≠ '+y)
const round=n=>Number(n.toFixed(2))
const cm=n=>round(n)+' cm'
let frames=0

// Read the actual selector labels. A mixed number is the whole turns plus
// the final fraction. Enumerate the crossed integer marks in travel order.
function setup(v,label){
 assert.equal(v.length,lab.slots.length,label)
 const options=v.map((j,i)=>{
  assert(Number.isInteger(j)&&lab.slots[i].options[j],label)
  return lab.slots[i].options[j]
 })
 const [d,,x,,gap]=options.map(parseFloat)
 const n=options[1].replace('圈','').split('又').reduce((a,s)=>{
  const [u,w=1]=s.split('/').map(Number)
  return a+u/w
 },0)
 assert(d>0&&gap>0&&n>=0,label)
 const sign=options[3]==='向右'?1:-1
 const radius=d/2,c=2*Math.PI*radius,s=c*n,end=x+sign*s
 const marks=[]
 for(let j=1;j<=s;j++)if((x+j*sign)%gap===0)marks.push(x+j*sign)
 const {readings}=lab.solve(v)
 assert.deepEqual(readings,[['滚轮周长',cm(c)],['滚动路程',cm(s)],['终点刻度',cm(end)],['经过标线',marks.length+' 条']],label)
 return {v,label,d,n,x,gap,sign,radius,c,s,end,marks,readings}
}

// Decode both seven-segment displays without consulting solve or userData.
const codes=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
function display(get,name,width,color){
 const digits=Array.from({length:width},(_,i)=>get(name+'位'+i).children)
 return ()=>Number(digits.map(bars=>{
  const lit=bars.map((b,j)=>b.material.color.getHex()===color?'abcdefg'[j]:'').join('')
  if(!lit)return ' '
  assert(codes.includes(lit),name+' '+lit)
  return codes.indexOf(lit)
 }).join(''))
}

function run(v,label){
 const state=setup(v,label)
 const {n,x,gap,sign,radius,c,s,marks}=state
 const {root,duration,update}=lab.create(v)
 try{
  assert.equal(duration,n?8:0,label)
  const get=name=>root.getObjectByName(name)
  const world=o=>o.getWorldPosition(new Vector3())
  const pos=name=>world(get(name))
  const start=pos('尺刻'+x).x,pitch=(pos('尺刻'+(x+10)).x-start)/10
  assert(pitch>0,label)
  const road=name=>x+(pos(name).x-start)/pitch
  const meter=display(get,'里程计',5,0x47f6d5),counter=display(get,'计线器',2,0xffbf42)
  const lines=[]
  root.traverse(o=>{
   if(!/^标线\d+$/.test(o.name))return
   const value=Number(o.name.slice(2))
   assert.equal(value%gap,0,label)
   near(road(o.name),value,label)
   lines.push([value,o])
  })
  function sample(f){
   update(duration*f)
   frames++
   const turns=f*n,length=f*s,where=x+sign*length
   const passed=marks.filter(m=>Math.abs(m-x)<=length+1e-10)
   const yellow=[]
   for(const [value,o] of lines){
    const lit=o.children[0].material.color.getHex()===0xffbf42
    assert(o.children.every(m=>m.material.color.getHex()===(lit?0xffbf42:0x47f6d5)),label)
    if(lit)yellow.push(value)
   }
   assert.deepEqual(yellow.sort((a,b)=>sign*(a-b)),passed,label)
   assert.equal(counter(),passed.length,label)
   near(meter()/100,round(length),label)
   near(road('读尺针'),where,label)
   near(road('滚轮'),where,label)
   const phi=-sign*2*Math.PI*turns
   for(const [hub,point] of [['滚轮','轮上橙点'],['放大轮','放大橙点']]){
    const dir=pos(point).sub(pos(hub)).normalize()
    near(dir.x/Math.hypot(dir.x,dir.y),Math.sin(phi),label)
    near(dir.y/Math.hypot(dir.x,dir.y),-Math.cos(phi),label)
   }
   const tip=pos('车轮胎面点').sub(pos('滚轮'))
   near(tip.x/pitch,radius*Math.sin(phi),label)
   near(tip.y/pitch,-radius*Math.cos(phi),label)
   for(const j of [0,1]){
    const band=get('展开第'+(j+1)+'圈')
    near(band.scale.x/pitch,c*Math.min(1,Math.max(0,turns-j)),label)
    assert.equal(band.visible,turns>j,label)
   }
   return {length:meter()/100,where:road('读尺针'),marks:yellow,tip:road('车轮胎面点')}
  }
  const startFrame=sample(0)
  sample(.25)
  const mid=sample(.5)
  sample(.75)
  const last=sample(1)
  if(n>1)sample(1/n)
  for(const m of marks){
   const f=Math.abs(m-x)/s
   // A displayed distance may already round to the line just before contact.
   assert(!sample(f-.001/s).marks.includes(m),label)
   assert(sample(f).marks.includes(m),label)
  }
  assert.deepEqual(sample(0),startFrame,label)
  return {...state,mid,last}
 }finally{dispose(root)}
}

const results={},seen=new Set()
assert.equal(investigations.length,20)
for(const key of ['id','title','question','observe','expected','explain','limit']){
 const field=investigations.map(q=>clean(q[key]))
 assert(field.every(Boolean)&&new Set(field).size===20,key)
}
for(const q of investigations){
 assert.match(q.id,/^p-odometer-[a-z]+$/)
 const key=q.id.slice('p-odometer-'.length)
 assert(q.source[0].trim()&&new URL(q.source[1]).protocol==='https:',q.id)
 assert.deepEqual(diff(q.a,q.b),[axis[key]],q.id)
 results[key]=[q.a,q.b].map((v,i)=>{
  seen.add(v.join())
  return run(v,key+' '+'AB'[i])
 })
 const [a,b]=results[key]
 assert.notDeepEqual(a.readings,b.readings,q.id)
}
assert.equal(seen.size,40)
assert.deepEqual(results.reach.map(z=>z.v),lab.presets.slice(0,2).map(p=>p.values))

// Check the printed numerical claims, even those inferred on paper.
const nums=s=>(s.match(/\d+(?:\.\d+)?/g)||[]).map(Number)
function answer(key,...claims){
 const printed=nums(investigations.find(q=>q.id==='p-odometer-'+key).expected)
 assert.deepEqual(printed,claims.map(round),key)
}
const {reach,quarters,mirror,origin,extra,pace,patch,rest,first,common,single,double,
 clear,offset,close,meter,diameter,return:relay,overlap,corners}=results
const count=s=>s.last.marks.length
assert(!reach[0].marks.includes(230)&&reach[1].marks.includes(230))
answer('reach',230-reach[0].x,...reach.flatMap(z=>[z.c,z.end]))
const clock=z=>(6+12*z.sign*z.n%12+12)%12||12
answer('quarters',...quarters.flatMap(z=>[clock(z),z.s]),quarters[1].s/quarters[0].s)
assert.equal(clock(mirror[0]),clock(mirror[1]))
answer('mirror',mirror[0].s,...mirror.map(z=>z.end),mirror[0].end-mirror[1].end)
const [p,q]=origin
near(q.end-p.end,q.x-p.x,'origin')
answer('origin',p.s,p.end,p.end-p.s,q.end,q.end-q.s,q.end-p.end)
assert.deepEqual(extra.map(clock),[3,3])
near(extra[1].s-extra[0].s,extra[0].c,'extra')
answer('extra',...extra.map(z=>z.s),extra[1].s-extra[0].s)
assert.equal(pace[1].mid.length,pace[0].last.length)
answer('pace',...pace.map(z=>z.mid.length),...pace.map(z=>z.last.length))
assert.deepEqual(patch[0].marks,patch[1].mid.marks)
answer('patch',patch[0].end,...patch[1].marks,count(patch[1]),count(patch[1])-count(patch[0]))
answer('rest',rest[0].c,...rest.flatMap(z=>[z.s,z.end]))
assert(first.every(z=>z.x%z.gap===0&&!z.marks.includes(z.x)))
answer('first',0,first[0].end,...first.flatMap(z=>[...z.marks,count(z)]))
const shared=common[0].marks.filter(m=>common[1].marks.includes(m))
answer('common',common[0].end,...common.map(count),...shared,shared[1]-shared[0])
const [u]=single
assert(single.every(z=>count(z)===1&&z.s>=u.gap&&z.s<2*u.gap))
answer('single',...u.marks,u.x+2*u.gap,u.gap,2*u.gap,...single.map(z=>z.s))
assert(double[0].marks.every(m=>double[1].marks.includes(m)))
answer('double',double[0].end,count(double[0]),...double[1].marks,count(double[1]),count(double[1])-2*count(double[0]))
answer('clear',...clear.map(z=>180-z.x),clear[0].s,...clear.flatMap(z=>[z.end,count(z)]))
assert.deepEqual(offset.map(z=>z.mid.marks.includes(200)),[false,true])
assert(offset.every(z=>z.marks.includes(200)))
answer('offset',offset[0].s,offset[0].mid.length,...offset.map(z=>200-z.x))
assert.deepEqual(close.map(z=>z.marks.includes(250)),[true,false])
answer('close',100,close[0].x+100,...close.flatMap(z=>[z.s,Math.abs(100-z.s)]))
answer('meter',...meter.flatMap(z=>[z.s,count(z),z.s%z.gap,Math.ceil(z.s/z.gap)]))
const half=diameter[1].s/3
near(2*half,diameter[1].c,'diameter')
answer('diameter',half,2*half,...diameter.map(z=>z.c),diameter[1].d)
const [out,back]=relay
answer('return',out.s,back.s,out.n+back.n,out.s+back.s,out.s-back.s)
const [early,late]=overlap
assert(early.end>late.x&&late.end>early.end)
answer('overlap',early.end,late.end,late.x,early.end,early.end-late.x,late.end-early.x)
assert(corners.every(z=>z.last.tip>200))
assert.deepEqual(corners.map(z=>z.marks.includes(200)),[false,true])
answer('corners',corners[0].end,corners[0].radius,corners[0].last.tip,corners[1].end,corners[1].last.tip,200)

const {title,question,steps,source}=tour
assert(title.length>=4&&title.length<=12&&question.length>=24&&question.length<=55)
assert(source[0].trim()&&new URL(source[1]).protocol==='https:')
assert.equal(steps.length,6)
for(const j of [0,1])assert.equal(new Set(steps.map(step=>String(step[j]))).size,6)
assert.deepEqual(steps[0][1],lab.presets[0].values)
const route=steps.map(([name,v,index,ask,note,quiz],i)=>{
 assert(name.length>=2&&name.length<=4&&ask.length>=12&&ask.length<=45,name)
 assert(note.length>=50&&note.length<=100,name)
 if(i)assert.equal(diff(steps[i-1][1],v).length,1,name)
 const z=run(v,'tour '+name)
 assert.equal(index,[1,2,3,0,2,2][i],name)
 assert(nums(note).includes(parseFloat(z.readings[index][1])),name)
 if(i===1||i===4){
  assert(quiz[0]!==quiz[1]&&quiz.slice(0,2).every(s=>s&&s.length<=15),name)
  assert.equal(quiz[2],z.end>200&&z.end<201?0:1,name)
 }
 return z
})
assert.notEqual(steps[1][5][2],steps[4][5][2])
assert.deepEqual(route.map(z=>z.end>200&&z.end<201),[false,true,false,false,false,true])
assert.deepEqual(route[2].marks,[160,170])
const printed=[
 [route[0].d,route[0].s,route[0].x,200,200-route[0].x],
 [route[1].s,route[1].x,route[1].end],
 [...route[2].marks,route[2].x,count(route[2]),200,200-route[2].x,route[2].s],
 [route[3].c,route[3].s,route[3].x,200],
 [200,route[4].end,route[4].end-200],
 [route[5].s,route[5].x,route[5].end,200-route[1].x,200-route[5].x]
]
steps.forEach((step,i)=>assert.deepEqual(nums(step[4]),printed[i].map(round),step[0]))
console.log('滚轮测距车通过 · 20 项单变量探究和 6 步讲解 · 46 组独立复算 · '+frames+' 帧里程计、计线器、指针、橙点与标线检查')
