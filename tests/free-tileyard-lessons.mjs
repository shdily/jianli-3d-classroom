import assert from 'node:assert/strict'
import {lab} from '../src/free/tileyard.js'
import {investigations} from '../src/free/tileyard-lessons.js'
import {tour} from '../src/free/tours/tileyard.js'
import {dispose} from '../src/primitives.js'

const different=(a,b)=>a.flatMap((x,i)=>x===b[i]?[]:[i])
const numbers=s=>s.match(/\d+(?:\.\d+)?/g).map(Number)
const change={
 walkway:0,'open-mouth':0,unbuilt:4,'cross-tips':0,'short-ends':1,elbows:0,fold:1,counter:3,
 'square-metre':3,spare:0,'cut-list':1,bill:0,'two-rails':0,domino:1,detour:1,ninth:0,
 'ribbon-gap':1,lights:1,mat:0,'hidden-plan':0
}
const range=n=>Array.from({length:n},(_,i)=>i)
const steps=[[0,-1],[1,0],[0,1],[-1,0]]
const key=(x,y)=>x+','+y
const segment=ends=>ends.map(p=>p.join(',')).sort().join('/')
let scenes=0,frames=0

// Build rows from the slot captions. Flood the blank squares from a padded
// exterior instead of inferring inside/outside from the model's loop winding.
function check(v,label){
 assert.equal(v.length,lab.slots.length,label)
 const [kind,cols,rows,unit,choice]=v.map((n,i)=>{
  const caption=lab.slots[i].options[n]
  assert(Number.isInteger(n)&&caption,label)
  return caption
 })
 const w=parseInt(cols),h=parseInt(rows),s=parseInt(unit)
 const middle=Math.ceil((w-1)/2),midrow=Math.ceil((h-1)/2)
 const full=range(w),ends=[0,w-1]
 const lines=range(h).map(y=>{
  if(kind==='回廊'&&y>0&&y<h-1)return ends
  if(kind==='长条'&&y!==midrow)return []
  if(kind==='十字'&&y!==midrow)return [middle]
  if(kind==='缺角'&&y===h-1)return full.slice(0,-1)
  if((kind==='凹口'&&y===h-1)||(kind==='内院'&&y===midrow))return full.filter(x=>x!==middle)
  assert.notEqual(kind,'空台',label)
  return full
 })
 const cells=lines.flatMap((line,y)=>line.map(x=>[x,y]))
 const hit=(x,y)=>!!lines[y]?.includes(x)
 const air=new Set(),queue=[[-1,-1]]
 for(const [x,y] of queue){
  if(x< -1||y< -1||x>w||y>h||hit(x,y)||air.has(key(x,y)))continue
  air.add(key(x,y))
  for(const [dx,dy] of steps)queue.push([x+dx,y+dy])
 }
 const outside=[],inside=[],touches=[],vertices=new Map()
 let horizontal=0
 for(const [x,y] of cells){
  const contacts=new Set()
  for(const [dx,dy] of steps){
   const a=x+dx,b=y+dy
   if(hit(a,b))continue
   const outer=air.has(key(a,b))
   contacts.add(outer)
   const i=Math.max(x,a),j=Math.max(y,b)
   const points=[[i,j],[i+Math.abs(dy),j+Math.abs(dx)]]
   if(outer)for(const p of points){
    const id=p.join(',')
    if(!vertices.has(id))vertices.set(id,new Set())
    vertices.get(id).add(dx===0)
   }
   if(outer&&dx===0)horizontal++
   const list=outer?outside:inside
   list.push(segment(points))
  }
  if(contacts.size===2)touches.push([x,y])
 }
 const corners=[...vertices.values()].filter(d=>d.size===2).length
 const n=cells.length,area=n*s*s,o=outside.length*s,i=inside.length*s
 const out=choice==='不围'?[]:outside,inn=choice==='内外都围'?inside:[]
 const parts=out.length+inn.length,l=parts*s
 const result=lab.solve(v)
 assert.deepEqual(result.readings,[['地砖',n+' 块'],['铺面面积',area+' dm²'],['外圈长度',o+' dm'],
  ['内圈长度',i+' dm'],['围栏用料',l+' dm']],label)
 assert.deepEqual([result.count,result.area,result.outer,result.inner,result.length],[n,area,o,i,l],label)

 const {root,duration,update}=lab.create(v)
 assert(Number.isFinite(duration)&&duration>0,label)
 const byName=new Map()
 root.traverse(node=>{if(node.name)byName.set(node.name,node)})
 const tiles=range(n).map(j=>byName.get('地砖'+(j+1)))
 assert.deepEqual(tiles.map(t=>t.userData.cell),cells,label)
 const rails=prefix=>[...byName].filter(([name])=>name.startsWith(prefix)&&/栏\d+$/.test(name)).map(([,node])=>node)
 const outerRails=rails('外圈'),innerRails=rails('内圈')
 for(const [objects,edges] of [[outerRails,out],[innerRails,inn]]){
  assert.deepEqual(objects.map(node=>segment(node.userData.edge)).sort(),edges.slice().sort(),label)
 }
 function replay(time,paved,fenced){
  update(time)
  assert.equal(byName.get('已铺').userData.count,paved,label)
  assert.equal(byName.get('已围').userData.count,fenced,label)
  const seen=list=>list.filter(node=>node.visible).length
  assert.equal(seen(tiles),Math.min(n,Math.max(0,Math.ceil(time/.19-1e-7))),label)
  if(fenced===parts&&time===duration){
   assert.equal(seen(outerRails),out.length,label)
   assert.equal(seen(innerRails),inn.length,label)
  }
  if(fenced<out.length)assert.equal(seen(innerRails),0,label)
  frames++
 }
 replay(0,0,0)
 replay(duration,n,parts)
 if(n>9)replay(.19*9.25,9,0)
 if(parts)replay(.19*n+.36+.16*(out.length-.5),n,out.length-1)
 replay(duration,n,parts)
 dispose(root)
 scenes++
 return {w,h,s,n,area,o,i,l,parts,corners,horizontal,lines,cells,hit,touches}
}

const results={},seen=new Set()
function unique(k){assert(!seen.has(k),k);seen.add(k)}
function source([description,url]){
 assert(description.trim()&&new URL(url).protocol==='https:')
}
const clean=s=>s.normalize('NFKC').replace(/\d+(?:\.\d+)?/g,'#').replace(/[\s\p{P}]/gu,'')
assert.equal(investigations.length,20)
for(const {id,title,question,a,b,observe,explain,expected,limit,source:ref} of investigations){
 assert.match(id,/^p-tileyard-[a-z-]+$/)
 const name=id.slice('p-tileyard-'.length)
 source(ref)
 for(const t of [title,question,observe,explain,expected,limit]){
  assert(t?.trim()&&!/[;；:：]|undefined|NaN/.test(t),id)
  unique(clean(t))
 }
 unique(id)
 unique([a.join(),b.join()].sort().join('/'))
 assert.deepEqual(different(a,b),[change[name]],id)
 const pair=[a,b].map(v=>check(v,id))
 assert.notDeepEqual(...pair.map(x=>[x.n,x.area,x.o,x.i,x.l]),id)
 results[name]=pair
}
const first=investigations[0]
assert.deepEqual([first.a,first.b],lab.presets.slice(0,2).map(p=>p.values))

function answer(id,...computed){
 assert.deepEqual(numbers(investigations.find(t=>t.id==='p-tileyard-'+id).expected),computed.flat(),id)
}
{
 const [a,b]=results.walkway
 answer('walkway',a.n,a.area,a.o,b.n,b.area,a.area-b.area,b.o,b.i,b.l)
}
{
 const [a,b]=results['open-mouth']
 assert.equal(a.area,b.area)
 answer('open-mouth',a.n,a.area,a.o/a.s,a.s,a.o,a.i,b.o,b.i,b.l,b.l-a.l)
}
{
 const [a,b]=results.unbuilt
 answer('unbuilt',a.o,a.i,a.l,a.o+a.i-a.l,b.l,b.o+b.i,b.l,b.o+b.i-b.l)
}
{
 const [a,b]=results['cross-tips']
 answer('cross-tips',a.area,a.o,b.w,b.h,b.area,b.s,b.horizontal,b.o-b.horizontal,b.o)
}
answer('short-ends',...results['short-ends'].map(a=>[a.o,a.o,2*a.s,2,a.w*a.s,a.n]))
{
 const [a,b]=results.elbows
 assert.equal(a.o,b.o)
 answer('elbows',a.o,3,3,a.corners,4,2,4,b.corners,b.corners-a.corners)
}
{
 const [a,b]=results.fold
 const folds=t=>[t.cells.every(([x,y])=>t.hit(t.w-1-x,y)),t.cells.every(([x,y])=>t.hit(x,t.h-1-y))]
 assert.deepEqual(folds(b),[false,true])
 answer('fold',a.n,b.n,folds(a).filter(Boolean).length,folds(b).filter(Boolean).length)
}
{
 const [a,b]=results.counter
 answer('counter',...[a,b].map(t=>[t.parts,t.l,t.l,t.parts,t.l/t.parts]),b.s-a.s)
}
{
 const [a,b]=results['square-metre']
 answer('square-metre',a.n,a.n,a.s,a.s,a.area,Math.ceil(a.area/100),100-a.area,b.n,b.s,b.s,b.area,b.area/100)
}
{
 const [a,b]=results.spare
 const boxes=t=>Math.ceil((t.n+1)/6)
 answer('spare',a.n,a.n+1,boxes(a),boxes(a)*6,boxes(a)*6-a.n,b.n,b.n+1,boxes(b),boxes(b)*6-b.n,a.n-b.n,boxes(a)-boxes(b))
}

// Try every way of packing full straight sides onto 10 dm lengths, skipping
// interchangeable offcuts. The total perimeter alone gives only a lower bound.
function rods(t){
 const cuts=[t.w,t.h,t.w-2,t.h-2].flatMap(v=>[v*t.s,v*t.s]).sort((a,b)=>b-a)
 assert.equal(cuts.reduce((a,b)=>a+b),t.l)
 function pack(j,space){
  if(j===cuts.length)return true
  return space.some((left,i)=>left>=cuts[j]&&space.indexOf(left)===i&&pack(j+1,space.map((x,k)=>k===i?x-cuts[j]:x)))
 }
 return range(cuts.length+1).find(n=>pack(0,Array(n).fill(10)))
}
{
 const [a,b]=results['cut-list']
 answer('cut-list',a.l,4,rods(a)-4,rods(a),b.l,Math.floor(b.l/10),b.w*b.s,b.h*b.s,(b.w-2)*b.s,(b.h-2)*b.s,rods(b))
}
{
 const price=t=>2*t.n+t.l
 const [a,b]=results.bill
 assert(price(a)<83&&price(b)>83)
 answer('bill',...[a,b].map(t=>[t.n,t.o,t.i,t.l,t.n,2,t.l,price(t),Math.abs(83-price(t))]),b.i-a.i,price(b)-price(a))
}
{
 const [a,b]=results['two-rails']
 answer('two-rails',a.n,a.i,a.touches.length,b.n,b.n-b.touches.length,b.touches.length,b.i,b.s,b.i/b.s)
}

// Exhaust all edge-sharing pairs. The count is even in both trials.
function tile(cells){
 if(!cells.length)return true
 const [[x,y],...tail]=cells
 return tail.some(([a,b],j)=>Math.abs(x-a)+Math.abs(y-b)===1&&tile(tail.filter((_,k)=>k!==j)))
}
{
 const [a,b]=results.domino
 assert.deepEqual([a,b].map(t=>tile(t.cells)),[false,true])
 answer('domino',a.n,(a.w-1)/2,a.h-2,b.n,(b.w-1)/2,1,b.n/2)
}
function path(t){
 const todo=[[1,0,0]],visited=new Set()
 for(const [x,y,d] of todo){
  if(!t.hit(x,y)||visited.has(key(x,y)))continue
  if(x===1&&y===t.h-1)return d
  visited.add(key(x,y))
  for(const [dx,dy] of steps)todo.push([x+dx,y+dy,d+1])
 }
 assert.fail('前后两端未连通')
}
{
 const [a,b]=results.detour
 answer('detour',a.n,a.h-1,path(a)-a.h+1,path(a),a.s,path(a)*a.s,b.n,path(b),path(b)*b.s,b.n-a.n,path(a)*a.s-path(b)*b.s)
}
{
 const [a,b]=results.ninth
 const pos=(t,k)=>[t.cells[k-1][1]+1,t.cells[k-1][0]+1]
 const [first,second]=b.lines
 answer('ninth',a.n,pos(a,9),b.n,first.length,second.length,first.length+second.length,pos(b,8),pos(b,9))
}
{
 const [a,b]=results['ribbon-gap']
 answer('ribbon-gap',a.o,a.i,a.o-a.i,b.o,b.i,b.o-b.i,(a.o-a.i)/a.s,b.s,8*b.s)
}
{
 const [a,b]=results.lights
 assert.equal(a.parts%4,0)
 assert.deepEqual([a.o,a.i,b.o,b.i].map((x,j)=>x/(j<2?a:b).s%4),[2,2,0,0])
 answer('lights',a.parts,a.o,a.o/a.s,a.i,a.i/a.s,a.i/a.s%4,b.parts,b.o,b.o/b.s,b.o/b.s/4,b.i,b.i/b.s,b.i/b.s/4,b.parts/4)
}
{
 const [a,b]=results.mat
 const fits=t=>t.cells.filter(([x,y])=>t.hit(x+1,y)&&t.hit(x,y+1)&&t.hit(x+1,y+1)).length
 const all=(a.w-1)*(a.h-1)
 answer('mat',a.n,a.area,all-fits(a),fits(a),all-fits(b),fits(b),b.s,b.s*2)
}
{
 const [a,b]=results['hidden-plan']
 const visible=t=>[t.n,t.area,t.o,t.l]
 assert.deepEqual(visible(a),visible(b))
 answer('hidden-plan',a.n,a.area,a.o,a.i,b.i)
}

source(tour.source)
assert(tour.title.length>=4&&tour.title.length<=12&&tour.question.length>=24&&tour.question.length<=55)
assert.equal(tour.steps.length,6)
assert.deepEqual(tour.steps[0][1],lab.presets[0].values)
const answers=[],readouts=[1,2,4,3,4,3]
const states=tour.steps.map(([name,v,index,prompt,reason,prediction],j)=>{
 assert(name.length>=2&&name.length<=4&&prompt.length>=12&&prompt.length<=45&&reason.length>=50&&reason.length<=100,name)
 unique(name)
 unique('tour'+v.join())
 if(j)assert.equal(different(v,tour.steps[j-1][1]).length,1)
 assert.equal(index,readouts[j])
 const s=check(v,name)
 const target=[s.n,s.area,s.o,s.i,s.l][index]
 assert(numbers(reason).includes(target))
 if(prediction){
  const [left,right,correct]=prediction
  assert(left.length<=15&&right.length<=15)
  assert.deepEqual(numbers(prediction[correct]),[target])
  assert.notEqual(numbers(prediction[1-correct])[0],target)
  answers.push([j+1,correct])
 }
 return s
})
assert.deepEqual(answers,[[2,0],[5,1]])
const [f,c,n,p,u,g]=states
const derive=[
 [f.s,f.s,f.s*f.s,f.n,f.area,f.w,f.s,f.w*f.s,f.l],
 [c.o,c.area],[n.l-f.l,n.l],[p.s,p.i,p.o,p.l],
 [u.s*u.w,u.l,u.i],[(g.w-2),g.s,(g.w-2)*g.s,g.i,g.l,g.o+g.i]
]
assert.deepEqual(tour.steps.map(t=>numbers(t[4])),derive)
assert.equal(scenes,46)
console.log('地砖与围边通过 · 20 项独立复算 · 6 步讲解 · '+scenes+' 组参数 · '+frames+' 次播放与回拖检查')
