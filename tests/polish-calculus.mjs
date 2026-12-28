import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {proofsModels} from '../src/proofs-models.js'

const near=(p,q,e=2e-6)=>assert(Math.abs(p-q)<e,p+' ≠ '+q)
const pos=o=>o.getWorldPosition(new T.Vector3())
const box=o=>new T.Box3().setFromObject(o,true)
let scenes=0,frames=0,minGap=Infinity
function clear(upper,lower){
 const gap=box(upper).min.z-box(lower).max.z
 assert(gap>.002,String(gap))
 minGap=Math.min(minGap,gap)
}
function run(id,args,steps,check,extra=[]){
 for(const step of steps){
  const k=makeKit()
  proofsModels[id](k,args,step)
  const groups=new Map()
  k.root.traverse(o=>{
   const name=o.userData.assembly?.name
   if(!name)return
   if(!groups.has(name))groups.set(name,[])
   groups.get(name).push(o)
  })
  const item=(name,i=0)=>groups.get(name)?.[i]||k.root.getObjectByName(name)
  const at=t=>{
   for(const f of k.ticks)f(t)
   k.root.updateMatrixWorld(true)
   frames++
  }
  const snapshot=()=>{
   const values=[]
   k.root.traverse(o=>values.push(...o.position,...o.quaternion,...o.scale,o.visible,o.material?.opacity))
   return values
  }
  at(.347)
  const saved=snapshot()
  for(const t of [0,.11,.18,.5,.79,.88,.96,1,...extra]){
   at(t)
   check(item,step,t,k,groups)
  }
  at(.347)
  assert.deepEqual(snapshot(),saved,id)
  dispose(k.root)
  scenes++
 }
}

for(const q of [.25,.5,.75])for(let n=2;n<=7;n++){
 run('geosum',[q,n],[1,2],(item,s,t,k,groups)=>{
  const tail=item('q-1-'+(n-1))
  near(pos(k.labels.find(l=>l.text.startsWith('末段')).anchor).distanceTo(pos(tail)),.166-.0355)
  near(box(item('原数列底托')).max.z,box(item('q-0-0')).min.z)
  if(s===2||t===1)for(let j=1;j<n;j++){
   const top=item('q-0-'+j),bottom=item('q-1-'+(j-1))
   near(pos(top).x,pos(bottom).x)
   near(top.geometry.parameters.width,bottom.geometry.parameters.width)
  }
  if(s===2)for(const line of groups.get('同幂对齐线')){
   near(box(line).min.y,box(tail).max.y)
   near(box(line).max.y,box(item('q-0-0')).min.y)
  }
 })
}
for(let a=15;a<=75;a+=15)for(let b=15;b<=75;b+=15){
 run('trigsum',[a,b],[1,2],(item,s,t,k,groups)=>{
  const end=item('angle-end'),rod=item('合角终边'),collar=item('合成终点')
  const angle=(a+b*(s===1?t*t*(3-2*t):1))*Math.PI/180
  const tip=rod.localToWorld(new T.Vector3(0,.5,0)).sub(pos(rod.parent))
  near(tip.x,1.766*Math.cos(angle));near(tip.y,1.766*Math.sin(angle))
  near(end.position.x,1.766*Math.cos((a+b)*Math.PI/180))
  assert.equal(groups.get('角度刻度').reduce((n,o)=>n+o.count,0),37)
  near(box(item('rotate-beta').children[0]).min.z,box(collar).max.z)
  clear(collar,rod)
  for(const bar of groups.get('垂直分解点').slice(1))near(bar.geometry.parameters.height,.164)
 })
}
for(let p=1;p<=3;p++)for(let x=-4;x<=4;x++){
 run('focalparabola',[p,x],[1,3],(item,s,t,k,groups)=>{
  const a=item('to-focus'),b=item('to-line')
  near(a.geometry.parameters.height,b.geometry.parameters.height)
  const direct=box(item('准线'))
  for(const o of groups.get('垂足直角标记')){
   const mark=box(o)
   assert(mark.min.x>=direct.min.x&&mark.max.x<=direct.max.x)
  }
  if(s===3){
   const dot=item('轨迹演示点'),scale=(direct.max.x-direct.min.x)/8.26
   const q=8*t-4
   near(dot.position.x,q*scale)
   near(dot.position.y,b.userData.H[1]+scale*(p+q*q/(4*p)))
   clear(dot,item('parabola-point'))
  }
 },[(x+4)/8])
}
for(let L=1;L<=3;L++)for(let n=2;n<=16;n+=2){
 run('riemannpair',[L,n],[0,1],(item,s,t)=>{
  for(const j of [0,1]){
   const deck=item('上下和对照底座',j).children[0]
   const floor=pos(deck).y+.078
   for(let i=1-j;i<n;i++){
    const block=item('rectangle-'+j+'-'+i),stripe=block.children[0]
    const y=block.userData.y*block.scale.y
    near(pos(block).y-y/2,floor)
    near(pos(stripe).y+stripe.geometry.parameters.height*block.scale.y/2,floor+y)
    near(block.userData.height,((j+i)*L/n)**2)
    if(t===1)near(y,2.73*((j+i)/n)**2)
   }
   if(s===1){
    const dot=item('同步比较点',j)
    near(dot.position.x,2.867*t)
    near(dot.position.y,2.73*t*t)
    clear(dot,item(j?'右端采样点':'左端采样点'))
   }
  }
 })
}
for(let j=1;j<=5;j++)for(let i=1;i<=10;i++){
 const x=j/2,h=i/10
 run('arearate',[x,h],[2,3],(item,s,t,k,groups)=>{
  const piece=item('移补三角形'),z=piece.parent.position.z
  const edges=groups.get('等面积矩形边界').filter(o=>o.geometry.parameters.radialSegments===12)
  assert.equal(edges.length,4)
  near(edges[0].geometry.parameters.height,1.78*h)
  near(edges[2].geometry.parameters.height,1.78*h)
  const height=.423*(2*x+1+h)
  near(edges[1].geometry.parameters.height,height)
  near(edges[3].geometry.parameters.height,height)
  clear(piece,item('面积读数网格'))
  clear(item('upper-bound'),piece)
  if(s===2&&t>=.16&&t<=.84)clear(item('area-addition'),piece)
  if(s===3||t===0||t===1){
   near(z,0)
   const boxPiece=box(piece)
   near(boxPiece.max.x,-3.08+1.78*(x+(s===2&&t===0?h:h/2)))
   near(boxPiece.max.y,-1.58+height+(s===2&&t===0?.423*h:0))
  }
 })
}
for(const d of [2,4,6,8])for(let j=-8;j<=8;j++){
 const x=j/4
 run('taylorcos',[x,d],[0,3],(item,s,t)=>{
  const poly=u=>1-u*u/2+(d>=4?u**4/24:0)-(d>=6?u**6/720:0)+(d>=8?u**8/40320:0)
  const dot=item('近似曲线示踪点'),sample=item('cosine-sample')
  const z=4*t-2
  near(dot.position.x,z*1.505);near(dot.position.y,.259+1.336*poly(z))
  near(sample.position.y,.259+1.336*Math.cos(x))
  clear(dot,sample)
  clear(item('余弦近似多项式'),item('余弦曲线'))
  if(!s)clear(item('余弦曲线'),item('展开点切线'))
  const error=item('实际误差线段')
  near(error.visible?error.geometry.parameters.height:0,1.336*Math.abs(poly(x)-Math.cos(x)))
 },[(x+2)/4])
}
console.log({scenes,frames,minGap})
