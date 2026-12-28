import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/cuboids.js'
import {investigations} from '../src/free/cuboids-lessons.js'

const variable={seventh:0,halfway:2,button:3,treads:2,corner:3,notch:3,glue:2,enlarge:4,
 ceiling:2,rain:3,lift:1,twosides:2,water:2,label:2,turn:0,ribbon:3}
const seen=new Set(),results={}
const near=(a,b,label)=>assert(Math.abs(a-b)<1e-5,label+' · '+a+' ≠ '+b)
const clean=s=>s.normalize('NFKC').replace(/\d+(?:\.\d+)?/g,'□').replace(/[\s\p{P}]/gu,'')
const adjacent=([x,z,y])=>[[x-1,z,y],[x+1,z,y],[x,z-1,y],[x,z+1,y],[x,z,y-1],[x,z,y+1]]
let frames=0

// Fill a rectangular box with numbered positions, then take out the cells
// named in the pupil's controls. Number from one before reading scene coordinates.
function settings(values,label){
 assert.equal(values.length,lab.slots.length,label)
 const options=values.map((v,i)=>{
  assert(Number.isInteger(v)&&lab.slots[i].options[v],label)
  return lab.slots[i].options[v]
 })
 seen.add(values.join())
 const [cols,rows,levels,,edge]=options.map(v=>parseInt(v))
 const mode=options[3],cells=[]
 const mx=Math.ceil((cols+1)/2),mz=Math.ceil((rows+1)/2)
 for(let i=0;i<cols*rows*levels;i++){
  const x=1+i%cols,z=1+Math.floor(i/cols)%rows,y=1+Math.floor(i/(cols*rows))
  if(mode==='台阶'&&x<y)continue
  if(mode==='竖井'&&x===mx&&z===mz)continue
  if(y===levels){
   if(mode==='缺角'&&x===cols&&z===rows)continue
   if(mode==='缺边'&&x===mx&&z===rows)continue
   if(mode==='凹坑'&&x===mx&&z===mz)continue
  }
  cells.push([x-1,z-1,y-1])
 }
 return {label,values,cols,rows,levels,edge,cells,count:cells.length}
}

function inspect(config,shared){
 const {label,values,cells,count,cols,rows,edge}=config
 const {root,update,duration}=lab.create(values)
 try{
  near(duration,count/5,label)
  const part=name=>root.getObjectByName(name)
  const blocks=cells.map((_,i)=>part('方块'+(i+1)))
  assert.equal(part('方块'+(count+1)),undefined,label)
  update(duration)
  // Reconstruct the stack using the real meshes, their pitch and centres,
  // independently of userData.cell and of the model's surface formula.
  const first=blocks[0],origin=first.getWorldPosition(new Vector3())
  first.geometry.computeBoundingBox()
  const pitch=first.geometry.boundingBox.getSize(new Vector3()).x
  const coords=blocks.map((node,i)=>{
   const p=node.getWorldPosition(new Vector3()).sub(origin).divideScalar(pitch)
   const c=[p.x,p.z,p.y].map((v,j)=>{near(v,cells[i][j],label);return Math.round(v)||0})
   assert.deepEqual(node.userData.cell,c,label)
   return c
  })
  const occupied=new Set(coords.map(String))
  const has=cell=>occupied.has(String(cell))
  const exposed=coords.map(cell=>adjacent(cell).filter(c=>!has(c)).length)
  const faces=exposed.reduce((a,b)=>a+b,0)
  const pairs=coords.reduce((n,c)=>n+adjacent(c).filter(has).length,0)/2
  const area=faces*edge**2,volume=count*edge**3
  const solved=lab.solve(values)
  assert.deepEqual(solved.readings,[['方块数',count+' 块'],['体积',volume+' cm³'],['外表面积',area+' cm²'],['贴合处',pairs+' 对']],label)
  assert.deepEqual([solved.count,solved.volume,solved.area,solved.pairs],[count,volume,area,pairs],label)
  const totals=Array.from({length:5},(_,j)=>coords.filter(c=>c[2]===j).length)
  const bars=totals.map((n,j)=>{
   const band=part('层条'+(j+1))
   assert.equal(band.userData.total,n,label)
   return {band,fill:band.getObjectByName('已入库')}
  })
  const settled=blocks.map(b=>b.position.y)
  function sample(ticks){
   const n=Math.min(count,Math.floor(ticks)),falling=n<count&&ticks-n>.15
   update(ticks/5)
   frames++
   const shown=part('已放').userData.count
   assert.equal(shown,n,label)
   const tally=totals.map(()=>0)
   blocks.forEach((node,i)=>{
    assert.equal(node.visible,i<n||i===n&&falling,label)
    if(i<n){near(node.position.y,settled[i],label);tally[coords[i][2]]++}
    if(i===n&&falling)assert(node.position.y>settled[i],label)
   })
   bars.forEach(({band,fill},j)=>{
    assert.equal(band.userData.count,tally[j],label)
    assert.equal(fill.visible,tally[j]>0,label)
    near(fill.scale.x,1.29*tally[j]/(rows*cols),label)
   })
   return shown
  }
  for(let i=0;i<count;i++){sample(i);sample(i+.5)}
  sample(count)
  const halfway=sample(shared/2),later=sample(3*shared/4),last=sample(shared)
  sample(0)
  return {...config,coords,has,exposed,totals,pairs,area,volume,halfway,later,last}
 }finally{dispose(root)}
}

assert.equal(investigations.length,16)
for(const field of ['id','title','question','observe','expected','explain','limit']){
 for(const x of investigations)assert(x[field].trim(),x.id)
 assert.equal(new Set(investigations.map(x=>clean(x[field]))).size,16,field)
}
for(const x of investigations){
 assert.match(x.id,/^p-cuboids-[a-z]+$/)
 const key=x.id.slice('p-cuboids-'.length)
 assert.match(x.question,/猜/)
 assert(x.source[0].trim()&&new URL(x.source[1]).protocol==='https:',x.id)
 assert.deepEqual(x.a.flatMap((v,i)=>v===x.b[i]?[]:[i]),[variable[key]],x.id)
 const pair=[settings(x.a,key+' A'),settings(x.b,key+' B')]
 const shared=Math.max(...pair.map(s=>s.count))
 results[key]=pair.map(s=>inspect(s,shared))
}
assert.equal(seen.size,32)

// Recompute each numerical answer from its measured stacks, including the
// paper activities (lifting, sealing, turning and tracing the outline).
function answer(key,...tokens){
 const x=investigations.find(t=>t.id==='p-cuboids-'+key)
 assert.deepEqual(x.expected.match(/\d+(?:\.\d+)?/g),tokens.map(String),key)
}
const {seventh,halfway,button,treads,corner,notch,glue,enlarge,ceiling,rain,lift,twosides,water,label,turn,ribbon}=results
const targets=[[0,0,1],[2,1,0]]
assert.deepEqual(seventh.map(s=>s.coords[6]),targets)
answer('seventh',...seventh.flatMap((s,i)=>[s.totals[0],s.coords.findIndex(c=>String(c)===String(targets[i]))+1]),seventh[1].coords[6][0]+1)
assert.equal(halfway[0].halfway,halfway[1].halfway)
assert.equal(halfway[0].halfway,halfway[0].count)
assert.equal(halfway[1].halfway*2,halfway[1].count)
answer('halfway',halfway[0].halfway,75,...halfway.map(s=>s.later),...halfway.map(s=>s.last))

const height=(s,x,z)=>s.coords.filter(([i,j])=>i===x&&j===z).length
assert.deepEqual(button.map(s=>height(s,1,1)),[2,0])
answer('button',...button.map(s=>s.count),button[0].count-button[1].count)
const [low,high]=treads
assert.deepEqual(low.totals.slice(0,2),high.totals.slice(0,2))
assert.equal(high.count-low.count,high.totals[0])
answer('treads',low.count,...high.totals.slice(2,4).flatMap(n=>[n/high.rows,n]),high.count,high.count-low.count)

const [full,missing]=corner
assert.equal(full.area,missing.area)
assert.deepEqual(full.coords.filter(c=>!missing.has(c)),[[3,2,1]])
answer('corner',full.count,missing.count,full.pairs,missing.pairs,full.area)
function openings(s,y){
 const gaps=[]
 for(let x=0;x<s.cols;x++)for(let z=0;z<s.rows;z++)if(!s.has([x,z,y]))gaps.push([x,z,y])
 return gaps
}
function gap(s,y){
 const absent=openings(s,y)
 assert.equal(absent.length,1,s.label)
 return absent[0]
}
const walls=(s,y)=>adjacent(gap(s,y)).slice(0,4).filter(s.has).length
assert.equal(notch[0].volume,notch[1].volume)
answer('notch',notch[0].volume,...notch.flatMap(s=>[walls(s,s.levels-1),s.area]),notch[1].area-notch[0].area)

const [lower,double]=glue
const across=double.coords.filter(([x,z,y])=>double.has([x,z,y+1])).length
const within=[0,1].map(k=>double.coords.filter(c=>c[2]===k)
 .reduce((n,c)=>n+adjacent(c).slice(0,4).filter(double.has).length,0)/2)
assert.equal(double.pairs,within[0]+within[1]+across)
answer('glue',lower.count,lower.pairs,double.count,...within,across,double.pairs,double.pairs/lower.pairs)
const [small,big]=enlarge
assert.deepEqual(small.coords,big.coords)
answer('enlarge',small.count,small.area,big.area,big.area/small.area,small.volume,big.volume,big.volume/small.volume)

assert.deepEqual(ceiling[0].coords,ceiling[1].coords)
const actual=ceiling[1].totals.filter(Boolean)
answer('ceiling',actual.length,...actual,ceiling[1].count)
const tops=s=>s.coords.filter(([x,z,y])=>!s.has([x,z,y+1])).length
for(const s of rain)assert.equal(tops(s),s.cols*s.rows)
assert.equal(tops(rain[0]),tops(rain[1]))
answer('rain',...rain.map(s=>s.count),tops(rain[0]),rain[0].edge**2,tops(rain[1])*rain[1].edge**2)

function connected(s){
 const queue=[[0,s.rows-1,0]],reached=new Set()
 while(queue.length){
  const c=queue.pop()
  if(!s.has(c)||reached.has(String(c)))continue
  reached.add(String(c))
  queue.push(...adjacent(c))
 }
 return reached.size
}
assert.equal(connected(lift[1]),lift[1].count)
answer('lift',lift[0].count,...lift.map(connected))
function two(s){
 return s.totals.slice(0,s.levels).map((_,k)=>s.coords.filter((c,i)=>c[2]===k&&s.exposed[i]===2).length)
}
const [short,tall]=twosides.map(two)
assert(short.every(n=>n===short[0])&&tall.every(n=>n===short[0]))
const sum=nums=>nums.reduce((n,v)=>n+v,0)
answer('twosides',short[0],short[1],sum(short),tall.length-short.length,tall[1],sum(tall))

const [cup]=investigations.find(x=>x.id==='p-cuboids-water').question.match(/\d+/g).map(Number)
const [shallow,deep]=water.map(s=>{
 for(let y=0;y<s.levels;y++)assert.equal(walls(s,y),4)
 return s.cols*s.rows*s.levels*s.edge**3-s.volume
})
assert(shallow<cup&&cup<deep)
answer('water',water[0].edge**3,shallow,cup-shallow,deep,deep-cup)
const [a,b]=label.map(s=>[tops(s),s.coords.filter(c=>c[1]===s.rows-1).length,s.coords.filter(c=>c[0]===s.cols-1).length])
assert.equal(a[0],b[0])
assert.deepEqual(b,investigations.find(x=>x.id==='p-cuboids-label').question.match(/\d+/g).map(Number))
answer('label',...a,b[1],b[2],label[1].volume)

const [odd,even]=turn.map(s=>{
 const [x,z]=gap(s,0)
 for(let y=1;y<s.levels;y++)assert.deepEqual(gap(s,y),[x,z,y])
 assert.equal(s.rows-1-z,z)
 return [x+1,s.cols-x]
})
assert.equal(odd[0],odd[1])
assert.notEqual(even[0],even[1])
answer('turn',odd[0],...even,Math.abs(even[0]-even[1]))
const paths=ribbon.map(s=>{
 const profile=Array.from({length:s.cols},(_,x)=>height(s,x,0))
 const up=sum(profile.map((h,i)=>Math.abs(h-(profile[i-1]||0))))
 const right=tops(s)
 return [up,right,s.edge,up*s.edge,right*s.edge,(up+right)*s.edge]
})
assert.deepEqual(paths[0],paths[1])
answer('ribbon',...paths[0])
console.log('立方块仓库通过 · 16 项单变量探究 · 32 组独立读数与答案复算 · '+frames+' 帧位置、已放数与层条检查')
