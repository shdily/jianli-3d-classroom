import assert from 'node:assert/strict'
import * as T from 'three'
import {primaryModels} from '../src/foundations-primary.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'

const vec=(...p)=>new T.Vector3(...p)
const box=o=>new T.Box3().setFromObject(o,true)
const eps=1e-6,errors={}
let frames=0,scenes=0,ringGap=Infinity,wedgeGap=Infinity
function seat(key,delta){
 errors[key]=Math.max(errors[key]??0,Math.abs(delta))
 assert(Math.abs(delta)<eps,key+' '+delta)
}
function stack(key,...layers){
 for(let i=1;i<layers.length;i++)seat(key,box(layers[i]).min.z-box(layers[i-1]).max.z)
}
function points(o){
 const attr=o.geometry.attributes.position
 return Array.from({length:attr.count},(_,i)=>vec().fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld))
}
// Probe the actual flat faces, including batch sources on the picking layer.
function supported(key,o,base,sign=1){
 const pts=points(o),back=Math.min(...pts.map(p=>sign*p.z))
 const ray=new T.Raycaster()
 ray.layers.enableAll()
 for(const p of pts)if(sign*p.z-back<eps){
  ray.set(p.clone().setZ(p.z+sign*.2),vec(0,0,-sign))
  const [hit]=ray.intersectObject(base,false)
  assert(hit,key+' 缺少支承')
  seat(key,hit.distance-.2)
 }
}
function regroup(get,part,[a,b],step){
 const [upper]=part('上排十格板'),[lower]=part('下排十格板')
 const stand=upper.parent
 for(const board of [upper,lower]){
  const shell=stand.children[stand.children.indexOf(board)-1]
  stack('lampPanel',shell,board)
  for(const accent of part('五格色条'))if(accent.position.y*board.position.y>0)supported('trim',accent,board)
  const mount=stand.children[0]
  stack('post',mount,shell)
 }
 const bottom=box(stand.children[stand.children.indexOf(lower)-1]).min.y
 for(const foot of part('灯架底脚'))seat('foot',bottom-box(foot).max.y)
 const rings=part('待补空位圈')
 assert.equal(rings.length,10-a)
 for(const ring of rings)supported('halo',ring,ring.parent.children[0])
 const lit=10-a
 return ()=>{
  for(const [i,ring] of rings.entries()){
   const rim=ring.parent.children[0]
   stack('halo',rim,ring)
   if(step===3){
    const lamp=get('lamp-1-'+(b-lit+i))
    const gap=box(lamp.children[0]).min.z-box(ring).max.z
    ringGap=Math.min(gap,ringGap)
    assert(gap>0)
   }
  }
 }
}
function decimal(get,part){
 const face=get('hundred'),screen=get('decimal-value'),panel=screen.parent
 const [outer,inner,bed]=face.children
 const [base,trim,plate,display]=panel.children
 stack('board',outer,inner,bed)
 stack('panel',base,trim,plate,display)
 supported('screen',screen.children[0],display)
 for(const peg of part('半板定位点'))supported('pegs',peg,inner)
 const bridges=part('面板连接扣')
 assert.equal(bridges.length,6)
 for(const i of [0,3]){
  const chain=[outer,...bridges.slice(i,i+3),base].map(box)
  for(let j=1;j<chain.length;j++)seat('bridge',chain[j].min.x-chain[j-1].max.x)
 }
 for(const i of [0,1]){
  const [pad,ring,button,plus,arms,value]=get('button-'+i).children
  stack('button',plate,pad,ring,button,plus)
  supported('buttonDigit',value.children[0],pad)
  const m=new T.Matrix4()
  for(let j=0;j<arms.count;j++){
   arms.getMatrixAt(j,m)
   arms.geometry.computeBoundingBox()
   const bounds=arms.geometry.boundingBox.clone().applyMatrix4(m.premultiply(arms.matrixWorld))
   seat('plus',bounds.min.z-box(button).max.z)
   seat('plus',j?bounds.min.y-box(plus).max.y:bounds.max.y-box(plus).min.y)
  }
 }
 const [pins]=part('方格托柱')
 assert.equal(pins.count,100)
 pins.geometry.computeBoundingBox()
 const top=box(bed).max.z,m=new T.Matrix4()
 return ()=>{
  for(const i of [0,9,50,91,98,99]){
   const [cell,bar]=get('cell-'+i).children
   pins.getMatrixAt(i,m)
   const pin=pins.geometry.boundingBox.clone().applyMatrix4(m.premultiply(pins.matrixWorld))
   seat('pin',pin.min.z-top)
   seat('pin',pin.max.z-box(cell).min.z)
   if(bar)stack('inlay',cell,bar)
  }
 }
}
function area(get,part,[a,h],step){
 for(const [name,n] of [['底边刻度',a],['高度刻度',h]]){
  const ticks=part(name)
  assert.equal(ticks.length,2*(n+1))
  for(const tick of ticks){
   const rail=tick.parent.children[0]
   supported('scale',tick,rail,Math.sign(tick.position.z-rail.position.z))
  }
 }
 const handle=get('offset-handle'),[base,knob,...ridges]=handle.children.filter(o=>o.isMesh)
 stack('grip',base,knob)
 for(const ridge of ridges)supported('grip',ridge,knob)
 const body=get('trapezoid'),wedge=get('triangle'),[slide,foot]=part('手柄滑座')
 const top=box(body).max.z
 const marks=['保留的底边段','垂足直角标记',...(step===3?['平方厘米网格']:[])].flatMap(part)
 const overlays=[...marks,...part('沿高的剪切线')].map(box)
 for(const mark of marks)seat('stamp',box(mark).min.z-top)
 for(const [i,b] of overlays.entries())for(const c of overlays.slice(i+1)){
  const size=b.clone().intersect(c).getSize(vec())
  assert(Math.min(...size)<eps,'网格、直角或剪切线穿插')
 }
 return t=>{
  stack('slide',body,slide,base)
  seat('slide',box(foot).max.y-box(slide).min.y)
  if(step===2&&t>.12&&t<.873){
   const lifted=box(wedge)
   wedgeGap=Math.min(wedgeGap,lifted.min.z-box(slide).max.z)
   assert(!lifted.intersectsBox(box(handle)))
   assert(!lifted.intersectsBox(box(get('height-ruler'))))
  }
 }
}
for(const [id,inspect,values] of [
 ['regroup',regroup,[[6,5],[7,8],[9,9]]],
 ['decimal',decimal,[[0,0],[5,2],[9,9]]],
 ['area',area,[[4,5,3],[7,4,3],[8,2,1]]]
])for(const v of values)for(let step=0;step<4;step++){
 const k=makeKit()
 try{
  primaryModels[id](k,v,step)
  const groups=studyParts(k,{id})
  assert(groups.every(g=>g.note&&g.name.length<=9))
  const check=inspect(name=>k.root.getObjectByName(name),name=>groups.find(g=>g.name===name).nodes,v,step)
  for(const t of [...Array.from({length:33},(_,i)=>i/32),.12,.873,.58,0,1]){
   k.ticks.forEach(f=>f(t));k.flush?.();k.root.updateMatrixWorld(true)
   check(t)
   frames++
  }
  scenes++
 }finally{dispose(k.root)}
}
assert(wedgeGap>0&&Number.isFinite(wedgeGap+ringGap))
console.log({scenes,frames,errors,ringGap,wedgeGap})
