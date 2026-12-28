import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {lab} from '../src/free/fractionbar.js'
import {investigations} from '../src/free/fractionbar-lessons.js'
import {dispose} from '../src/primitives.js'

const variable={place:4,count:2,empty:1,trade:3,recipe:3,sides:1,scale:3,nearest:1,
 share:0,template:0,borrow:3,trains:3,banner:2,seam:0,glue:2,clues:3}
const near=(x,y,label)=>assert(Math.abs(x-y)<1e-5,label+' · '+x+' ≠ '+y)
const seen=new Set(),results={}
const raw=(n,d)=>n?n+'/'+d:'0'
function length(n,d){
 assert(Number.isInteger(n)&&n>=0&&Number.isInteger(d)&&d>0)
 const whole=Math.floor(n/d),part=n-whole*d
 if(!part)return String(whole)
 let group=part
 while(part%group||d%group)group--
 return (whole?whole+'又':'')+raw(part/group,d/group)
}
let frames=0,pieces=0

function measure(values,label){
 assert.equal(values.length,lab.slots.length,label)
 seen.add(values.join())
 const [a,b,c,d,mode]=values.map((v,i)=>{
  assert(Number.isInteger(v)&&lab.slots[i].options[v],label)
  return lab.slots[i].options[v]
 })
 const p=Number(a.split('/')[1]),n=parseInt(b),q=Number(c.split('/')[1]),m=parseInt(d)
 const join=mode==='拼合'
 // Find the first whole-strip size that accommodates both kinds of pieces.
 let cells=p
 while(cells%q)cells+=p
 const orange=n*cells/p,blue=m*cells/q,total=orange+blue,gap=Math.abs(orange-blue)
 const range=Math.ceil((join?total:Math.max(orange,blue))/cells)
 const [o,u,diff,sum]=[raw(n,p),raw(m,q),length(gap,cells),length(total,cells)]
 const {readings,detail}=lab.solve(values)
 assert.deepEqual(readings,[['橙条',o],['蓝条',u],['相差',diff],['合计',sum]],label)
 assert(detail.includes('分成 '+cells+' 个相等的小格'),label)
 assert(detail.includes('橙条占 '+orange+' 格，蓝条占 '+blue+' 格'),label)
 const {root,update,duration}=lab.create(values)
 try{
  assert.equal(duration,5,label)
  const get=name=>root.getObjectByName(name)
  const at=name=>get(name).getWorldPosition(new Vector3())
  const zero=at('整数0').x,unit=at('整数1').x-zero,step=unit/cells
  const index=x=>(x-zero)/step
  const mark=name=>index(at(name).x)
  assert(unit>0,label)
  for(let i=0;i<=range*cells;i++)near(mark('尺格'+i),i,label)
  assert(!get('尺格'+(range*cells+1)),label)
  function sample(t){
   update(t*duration)
   frames++
   assert.equal(get('结果标线').visible,t===1,label)
  }
  sample(0)
  if(n)assert(mark('橙条')>0,label)
  sample(.5)
  if(n)near(mark('橙条'),0,label)
  assert(mark('蓝条')>0,label)
  assert(at('蓝条').y<at('尺格0').y,label)
  sample(1)
  root.updateMatrixWorld(true)
  function row(color,count,width,left){
   assert.equal(!!get(color+'条'),count>0,label)
   if(count)near(mark(color+'条'),left,label)
   assert(!get(color+'块'+(count+1)),label)
   const ends=[]
   for(let i=1;i<=count;i++){
    const piece=get(color+'块'+i)
    const {min,max}=new Box3().setFromObject(piece.getObjectByName('块体'))
    near(index(min.x),left+(i-1)*width,label)
    near(index(max.x),left+i*width,label)
    ends.push(Math.round(index(max.x)))
    pieces++
   }
   return ends
  }
  const ends=row('橙',n,cells/p,0),blueEnds=row('蓝',m,cells/q,join?orange:0)
  if(n)assert(at('橙条').y>at('尺格0').y,label)
  assert.equal(at('蓝条').y>at('尺格0').y,join,label)
  const right=blueEnds.at(-1),left=Math.round(mark('蓝条'))
  near(mark('左标'),join?0:Math.min(orange,blue),label)
  if(join||gap)near(mark('右标'),join?total:Math.max(orange,blue),label)
  else assert(!get('右标'),label)
  sample(0)
  assert(mark('蓝条')>0,label)
  return {n,m,p,q,cells,orange,blue,total,gap,range,unit,o,u,diff,sum,ends,blueEnds,left,right}
 }finally{dispose(root)}
}

const clean=s=>s.normalize('NFKC').toLowerCase().replace(/\d+(?:\.\d+)?/g,'□').replace(/[\s\p{P}]/gu,'')
assert.equal(investigations.length,16)
for(const field of ['id','title','question']){
 assert.equal(new Set(investigations.map(x=>clean(x[field]))).size,16,field)
}
for(const x of investigations){
 assert.match(x.id,/^p-fractionbar-[a-z]+$/)
 const key=x.id.slice('p-fractionbar-'.length)
 for(const field of ['question','title','observe','expected','explain','limit'])assert(x[field].trim(),x.id)
 assert(x.source[0].trim()&&new URL(x.source[1]).protocol==='https:',x.id)
 assert.deepEqual(x.a.flatMap((v,i)=>v===x.b[i]?[]:[i]),[variable[key]],x.id)
 results[key]=[measure(x.a,key+' A'),measure(x.b,key+' B')]
}
assert.equal(seen.size,32)

// Include the pupil's deliberately incorrect sums in the recipe comparison.
function answer(key,...numbers){
 const x=investigations.find(x=>x.id==='p-fractionbar-'+key)
 const printed=x.expected.match(/(?:\d+又)?\d+(?:\/\d+)?/g)
 assert.deepEqual(printed,numbers.map(String),key)
}
const {place,count,empty,trade,recipe,sides,scale,nearest,share,template,borrow,trains,banner,seam,glue,clues}=results
const [aligned,joined]=place
assert.equal(aligned.diff,joined.diff)
assert.equal(aligned.sum,joined.sum)
answer('place',aligned.left,aligned.gap,aligned.diff,length(joined.left,joined.cells),joined.right,joined.sum)
assert(count[0].orange>count[0].blue&&count[1].orange<count[1].blue)
answer('count',...count.flatMap(s=>[s.o,s.u,s.diff]))
const [none,one]=empty
assert.equal(none.ends.length,0)
assert.equal(one.left-none.left,one.right-none.right)
answer('empty',none.o,none.left,none.sum,one.o,one.right-none.right,one.sum)
const [short,even]=trade
assert.deepEqual(even.ends,even.blueEnds.filter((_,i)=>i%2))
answer('trade',short.o,short.u,short.diff,even.u,even.diff,length(even.orange,even.cells))
answer('recipe',...recipe.flatMap(s=>{
 assert((s.n+s.m)*s.cells<s.total*(s.p+s.q))
 return [raw(s.n+s.m,s.p+s.q),s.sum]
}))
assert.deepEqual(sides.map(s=>s.orange-s.blue),[-1,1])
answer('sides',...sides.flatMap(s=>[s.o,s.diff]),sides[1].diff)
const [small,large]=scale
assert(small.unit>large.unit)
assert.deepEqual(small.ends,large.ends)
answer('scale',small.range,small.sum,large.range,large.sum,0,1,small.cells,small.orange,large.o)
const target=nearest[0]
const errors=Array.from({length:7},(_,i)=>Math.abs(i*target.cells/target.p-target.blue))
assert(Math.min(...errors)>0)
const best=errors.indexOf(Math.min(...errors))
assert.equal(best,target.n)
answer('nearest',...nearest.flatMap(s=>[s.o,s.diff]),best)

const halves=share.map(s=>length(s.orange,2*s.cells))
assert.equal(halves[0],raw(1,share[0].q))
const split=share[1]
answer('share',share[0].o,halves[0],split.o,halves[1],length(split.orange-split.blue,2*split.cells))
const maxBlocks=lab.slots[1].options.length-1
const smallPiece=template[1]
answer('template',...template.flatMap(s=>[s.o,s.blue/s.orange]),maxBlocks,
 length(smallPiece.blue-maxBlocks*smallPiece.orange,smallPiece.cells))
assert(borrow[0].gap>borrow[0].cells&&borrow[1].gap<borrow[1].cells)
answer('borrow',...borrow.flatMap(s=>[s.u,length(s.orange-s.blue,s.cells)]))

// Every car must be used. Enumerate all possible first trains containing
// an orange car, then verify the successful three-train allocation.
const [blocked,possible]=trains
const perTrain=s=>s.total/3
for(let i=1;i<=blocked.n;i++)for(let j=0;j<=blocked.m;j++){
 assert.notEqual(i*blocked.cells/blocked.p+j*blocked.cells/blocked.q,perTrain(blocked))
}
assert.equal(possible.orange,perTrain(possible))
assert.equal(possible.blue/2,perTrain(possible))
answer('trains',...trains.flatMap(s=>[s.sum,perTrain(s)]),possible.n,possible.m/2)
answer('banner',...banner.flatMap(s=>[s.sum,length(s.orange,s.total)]))
const [edge,middle]=seam
const joint=edge.blueEnds.indexOf(edge.cells)+1
assert(joint>0&&joint<edge.m)
const cut=middle.blueEnds.findIndex(x=>x>middle.cells)
assert.equal(middle.blueEnds[cut-1]+middle.blueEnds[cut],2*middle.cells)
answer('seam',edge.sum,joint,joint+1,middle.sum,cut+1)
const bridge=s=>s.total-s.cells/4
assert.equal(bridge(glue[1]),glue[1].cells)
answer('glue',glue[0].sum,length(bridge(glue[0]),glue[0].cells),length(glue[0].cells-bridge(glue[0]),glue[0].cells),
 glue[1].sum,length(bridge(glue[1]),glue[1].cells))
answer('clues',...clues.flatMap(s=>{
 const blue=(s.total-s.gap)/2
 assert.equal(blue,s.blue)
 assert.equal(blue+s.gap,s.orange)
 assert.equal(s.o,clues[0].o)
 return [s.sum,s.diff,length(blue,s.cells)]
}),clues[0].o)
console.log('分数拼条通过 · 16 项单变量探究 · 32 组读数和答案复算 · '+frames+' 次定位 · '+pieces+' 块边缘核验')
