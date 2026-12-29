import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {middleModels} from '../src/foundations-middle.js'
import {makeKit,dispose} from '../src/primitives.js'

const bounds=o=>new Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new Vector3())
const down=new Vector3(0,0,-1)
const near=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' ≠ '+b)
const depth=(o,p)=>{
 // A slight offset avoids casting exactly down a longitude seam or pole.
 const hit=new Raycaster(p.clone().setZ(3).add(new Vector3(3e-8,1e-8,0)),down).intersectObject(o,true)[0]
 assert(hit,'missed '+o.name)
 return hit.point.z
}
let scenes=0,frames=0,labelError=0,jointError=0,tileGap=Infinity,lightGap=Infinity,arrowGap=Infinity
function joint(lower,upper){
 const gap=bounds(upper).min.z-bounds(lower).max.z
 jointError=Math.max(jointError,Math.abs(gap))
 near(gap,0)
}
function run(id,args,step,check){
 const k=makeKit(),nodes=[]
 try{
  middleModels[id](k,args,step)
  k.root.traverse(o=>nodes.push(o))
  const find=s=>k.root.getObjectByName(s)
  const parts=s=>nodes.filter(o=>o.userData.assembly?.name===s)
  const label=(text,o)=>{
   const p=world(k.labels.find(l=>l.text.startsWith(text)).anchor)
   const error=Math.abs(p.z-depth(o,p))
   labelError=Math.max(labelError,error)
   near(error,0)
  }
  function frame(t){
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   frames++
  }
  frame(0)
  check({k,find,parts,frame,nodes,label})
  scenes++
 }finally{dispose(k.root)}
}

// P and S rest on the actual torus plateau, including between mesh divisions.
for(const r of [2,3,4,5])for(const angle of [0,5,40,90,175,260,345])for(let step=0;step<4;step++){
 run('tangent',[r,angle],step,({find,parts,frame,label})=>{
  const rail=find('OP'),pin=find('contact'),rim=find('circle'),light=parts('作图光点')[0]
  const mount=(g,line)=>{
   const [foot,seat,dome]=g.children
   near(bounds(foot).min.z,depth(rim,world(foot)))
   joint(foot,line)
   joint(line,seat)
   joint(seat,dome)
   lightGap=Math.min(lightGap,bounds(light).min.z-bounds(dome).max.z)
  }
  mount(pin,rail)
  label('P',pin)
  for(const tick of parts('半径分度线'))joint(rail,tick)
  if(step){
   const [arm,leg,shim]=parts('切点直角标记')[0].children
   joint(rail,leg)
   joint(find('tangent'),shim)
   joint(shim,arm)
   if(step===3){
    const second=parts('第二交点')[0]
    mount(second,find('secant'))
    label('第二交点',second)
    assert(bounds(shim).min.z>bounds(find('secant')).max.z)
   }else{
    const q=parts('切线上一点 Q')[0]
    joint(find('tangent'),q.children[0])
    joint(q.children[0],q.children[1])
    label('Q',q)
   }
  }
  frame(step===1?.25:.5)
  if(step<3){
   const target=world(step===2?parts('切线上一点 Q')[0]:pin)
   near(target.setZ(light.position.z).distanceTo(light.position),0)
  }
 })
}

for(let a=2;a<=6;a++)for(let b=2;b<=5;b++)for(let n=1;n<=3;n++){
 run('similar',[a,b,n],3,({k,find,parts,nodes,frame})=>{
  const tiles=nodes.filter(o=>o.name==='tile'),[bed,,...hardware]=find('enlarged').children
  const boundary=Math.max(...hardware.map(o=>bounds(o).max.z))
  const mark=parts('直角标记')[1],pointer=k.labels[1].anchor
  for(const [i,tile] of tiles.entries()){
   joint(bed,tile.children[1])
   tileGap=Math.min(tileGap,bounds(tile.children[1]).min.z-boundary)
   for(const t of [.25,.5,.75,1]){
    frame((i+t)/tiles.length)
    const p=world(pointer)
    const hit=new Raycaster(p.clone().setZ(3),down).intersectObjects(tiles,true)[0]
    near(p.z,hit.point.z)
    labelError=Math.max(labelError,Math.abs(p.z-hit.point.z))
    near(bounds(mark).min.z,world(tiles[0]).z)
    if(t===.5)near(bounds(tile.children[1]).max.z,.139)
   }
  }
 })
}

for(let area=2;area<=12;area+=2)for(let x=1;x<=5;x++)for(const step of [0,3]){
 run('inverse',[area,x],step,({k,find,parts,label})=>{
  const legs=find('rectangle').children,axes=parts('坐标轴').map(g=>g.children[0])
  const tip=parts('坐标轴')[1].children[1]
  arrowGap=Math.min(arrowGap,bounds(tip).min.y-bounds(legs[6]).max.y)
  for(let i=0;i<4;i++){
   joint(i===2?find('plotter').children[2]:axes[i===3?1:0],legs[2*i])
   joint(legs[2*i],legs[2*i+1])
  }
  for(const edge of [...parts('矩形的底'),...parts('矩形的高')]){
   const span=bounds(edge),axis=span.max.x-span.min.x>span.max.y-span.min.y?'x':'y'
   const other=axis==='x'?'y':'x'
   const ends=legs.filter((o,j)=>j%2&&Math.abs(o.position[other]-edge.position[other])<1e-6)
    .sort((a,b)=>a.position[axis]-b.position[axis])
   near(bounds(ends[0]).max[axis],span.min[axis])
   near(bounds(ends[1]).min[axis],span.max[axis])
  }
  const corner=legs[3]
  assert.equal(k.controls.get(corner).project(...corner.position.toArray())[1],x)
  label('x',corner)
  label('y',find('point'))
 })
}
for(let sum=4;sum<=8;sum++)for(const diff of [-2,0,2]){
 run('system',[sum,diff],3,({find,parts,label})=>{
  const seat=find('dial-seat'),dial=find('intersection')
  joint(find('difference').children[0],seat)
  joint(seat,dial.children[1])
  for(const [i,key] of ['横坐标引线','纵坐标引线'].entries()){
   const guide=parts(key),post=guide.at(-2),cap=guide.at(-1),dash=guide.at(-3)
   joint(parts('坐标轴')[i].children[0],post)
   joint(post,cap)
   const axis=i?'x':'y'
   near(bounds(dash).min[axis],bounds(cap).max[axis])
  }
  label('x +',find('sum'))
  label('x −',find('difference'))
  label('(',dial)
 })
}
assert(tileGap>.003&&lightGap>.009&&arrowGap>.011)
console.log({scenes,frames,jointError,labelError,tileGap,lightGap,arrowGap})
