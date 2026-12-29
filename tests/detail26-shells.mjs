import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {shells} from '../src/element-shells.js'
import {particles} from '../src/element-data.js'
import {AssemblySheet} from '../src/bench-assembly.js'
import {inherited} from '../src/museum.js'

const V=(...p)=>new Vector3(...p),near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const names=['仪表底座与指示环','背板与固定架','背面电荷核算窗','扫光游标','层板支架','分层计数板',
 '分层读数窗','电子灯与灯座','核电荷数窗','轨道与自旋图','粒子选择与总计','粒子切换键']
const previous=globalThis.document
globalThis.document={createElement(){
 const text=[]
 const ctx={save(){},restore(){},translate(){},beginPath(){},rect(){},clip(){},fillRect(){},fillText(s){text.push(s)}}
 return {text,getContext:()=>ctx}
}}
const printed=o=>o.material.map.image.text
let scenes=0,frames=0,contacts=0,clearance=1,draws=0
function vertex(o,i,j){
 const matrix=new Matrix4()
 if(o.isInstancedMesh)o.getMatrixAt(i,matrix)
 return V().fromBufferAttribute(o.geometry.attributes.position,j).applyMatrix4(matrix).applyMatrix4(o.matrixWorld)
}
function box(o,i=0){
 const b=new Box3()
 for(let j=0;j<o.geometry.attributes.position.count;j++)b.expandByPoint(vertex(o,i,j))
 return b
}
function seated(arrow,i,support){
 const pts=[]
 for(let j=0;j<arrow.geometry.attributes.position.count;j++){
  const p=vertex(arrow,i,j)
  assert(p.z>=support.max.z-1e-6)
  if(Math.abs(p.z-support.max.z)<1e-6){
   assert(p.x>support.min.x&&p.x<support.max.x&&p.y>support.min.y&&p.y<support.max.y)
   if(!pts.some(q=>q.distanceTo(p)<1e-6))pts.push(p)
  }
 }
 assert(pts.length>=3,'arrow needs a flat contact face')
 contacts++
}
function panel(g,index,p){
 const get=name=>g.getObjectByName(name)
 const back=get('charge balance'),disk=get('charge backing'),plate=get('case back')
 const label=index?'乙':'甲',q=p.z-p.n
 assert.deepEqual(printed(back),[label+'  '+p.notation,'质子数 − 电子数',
  p.z+' − '+p.n+' = '+(q>0?'+':q<0?'−':'')+Math.abs(q)])
 assert.equal(inherited(back,'assembly').name,'背面电荷核算窗')
 assert.equal(inherited(get('configuration'),'assembly').name,'轨道与自旋图')
 // The rear screen must read left-to-right from behind the instrument.
 near(V(1,0,0).transformDirection(back.matrixWorld).x,-1)
 near(V(0,0,1).transformDirection(back.matrixWorld).z,-1)
 near(box(disk).max.z,box(plate).min.z)
 near(box(disk).min.z-box(back).max.z,.001)
 const origin=disk.getWorldPosition(V())
 const ray=new Raycaster(origin.clone().setZ(-2),V(0,0,1))
 assert.equal(ray.intersectObject(g,true)[0].object,back)
 for(let i=0;i<4;i++){
  const pt=vertex(back,0,i)
  clearance=Math.min(clearance,disk.geometry.parameters.radiusTop-Math.hypot(pt.x-origin.x,pt.y-origin.y))
 }
 const badges=get('level badges'),counts=get('level counts')
 assert.deepEqual(printed(counts),p.shells.map((n,i)=>'KLMN'[i]+' '+n))
 assert.deepEqual(printed(get('particle ledger')),[label+'   '+p.notation,p.n+' e⁻',p.shells.filter(Boolean).join(' · ')])
 for(let i=0;i<4;i++){
  const foot=box(get('badge feet'),i),badge=box(badges,i)
  const level=get('shell '+'KLMN'[i]),surface=box(level.getObjectByName('counting plate'))
  near(foot.min.z,surface.max.z)
  near(foot.max.z,badge.min.z)
  near(vertex(counts,0,i*4).z-badge.max.z,.001)
  for(const offset of [-.0875,0,.0875]){
   const start=foot.getCenter(V()).setZ(4)
   start.y+=offset
   const [lip]=new Raycaster(start,V(0,0,-1)).intersectObject(level.getObjectByName('register lips'),false)
   if(offset)near(lip.point.z,badge.min.z)
   else assert(!lip)
  }
  contacts+=2
 }
 for(let j=0;j<2;j++)seated(get('switch arrows'),j,box(get('particle selectors'),j))
 let slot=0,e=0
 for(const {slots} of p.orbitals)for(const n of slots){
  const well=box(get('orbital wells'),slot++)
  for(let i=0;i<n;i++,e++){
   const stem=box(get('spin stems'),e),head=box(get('spin heads'),e)
   seated(get('spin heads'),e,well)
   near(stem.min.z,well.max.z)
   near(stem.max.z,head.max.z)
   near(i?stem.min.y:stem.max.y,i?head.max.y:head.min.y)
  }
 }
 assert.equal(e,p.n)
 assert.equal(get('spin heads').count,e)
 assert.equal(get('electron lamps').count,e)
}
function inspect(values){
 const k=makeKit(),model=shells.build(k,values)
 try{
  const groups=['particle A','particle B'].map(name=>k.root.getObjectByName(name))
  assert.equal(k.controls.size,26)
  let calls=0
  k.root.traverseVisible(o=>{if(o.isMesh&&o.material.visible)calls++})
  draws=Math.max(draws,calls)
  for(const t of [0,1.27,12.9,28.95,0]){
   model.update(t)
   k.root.updateMatrixWorld(true)
   const sheet=new AssemblySheet(k.root)
   try{
    assert.deepEqual(new Set(sheet.list.map(v=>v.name)),new Set(names))
    for(const part of sheet.list)assert(part.note.length>12&&part.diameter>0)
    const copies=sheet.list.find(item=>item.name==='扫光游标').body.children.filter(o=>o.name==='scanner')
    assert.equal(copies.length,2)
    for(const [i,g] of groups.entries()){
     const scanner=g.getObjectByName('scanner')
     assert(copies[i].matrix.equals(scanner.matrixWorld))
     near(scanner.parent.rotation.z,(i?1:-1)*(.217*t+.32))
     if(t===1.27)panel(g,i,particles[values[i]])
    }
   }finally{sheet.dispose()}
   frames++
  }
  scenes++
 }finally{dispose(k.root)}
}
try{
 for(const {values} of shells.presets)inspect(values)
 for(let i=0;i<14;i++)inspect([i,27-i,(i%5)*25])
}finally{if(previous)globalThis.document=previous;else delete globalThis.document}
assert(clearance>.04&&draws<=108)
console.log('element-shells',{groups:names.length,scenes,frames,contacts,clearance,draws})
