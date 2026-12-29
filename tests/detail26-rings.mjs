import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {rings} from '../src/apparatus-rings.js'
import {AssemblySheet} from '../src/bench-assembly.js'
import {inherited} from '../src/museum.js'
import {dispose,makeKit} from '../src/primitives.js'

const V=(...args)=>new Vector3(...args)
const world=o=>o.getWorldPosition(V())
const box=o=>new Box3().setFromObject(o,true)
const stats={}
let frames=0,scenes=0,draws=0,triangles=0
function check(name,a,b){
 const row=stats[name]??={count:0,maxError:0}
 row.count++
 row.maxError=Math.max(row.maxError,Math.abs(a-b))
 assert(Math.abs(a-b)<1e-6,name+' '+a+' ≠ '+b)
}
function hit(target,loc,point,axis,filter=()=>true){
 const ray=new Raycaster(loc.localToWorld(V(...point)),V(...axis).transformDirection(loc.matrixWorld))
 const result=ray.intersectObject(target,true).find(h=>filter(h.object))
 assert(result,target.name+' 缺接触面')
 return result.point
}
function hardware(k,get){
 const lamp=get('rings-source'),seat=get('rings-receiver-seat'),receiver=get('rings-objective')
 const pane=get('rings-coated-plate'),divider=get('rings-divider')
 const barrelFace=hit(lamp,lamp,[.6,.015,.012],[-1,0,0])
 check('emitter',barrelFace.x,box(get('rings-light')).min.x)
 // Probe through the clear bands between the five rear vents.
 for(const y of [-.07,-.02,.02,.07]){
  const fromLeft=hit(lamp,lamp,[-.35,y,.035],[1,0,0])
  check('lamp cap',fromLeft.x,world(lamp).x-.257)
 }
 for(const dx of [-.089,-.052,-.017,.017,.052,.089])for(const dy of [-.06,.012,.058]){
  const jaw=hit(seat,seat.parent,[world(receiver).x+dx,1.227+dy,-.18],[0,0,-1])
  const barrel=hit(receiver,receiver,[dx,1.227+dy,-.38],[0,0,1])
  check('receiver saddle',jaw.z,barrel.z)
 }
 for(const dir of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]]){
  const start=[.001,.003,.002],end=start.map((q,i)=>q+.5*dir[i])
  const border=hit(divider,divider,start,dir,o=>o!==pane)
  const glass=hit(pane,divider,end,dir.map(q=>-q))
  check('divider rim',border.distanceTo(glass),0)
 }
 const stage=k.root.children.find(o=>o.geometry?.parameters.radiusTop===.966)
 const lugs=k.root.getObjectsByProperty('name','rings-clamp-lug')
 assert.equal(lugs.length,2)
 for(const lug of lugs)for(const z of [-.079,-.042,.003,.041,.079]){
  const a=hit(lug,lug.parent,[.85,-.19,z],[1,0,0])
  const b=hit(stage,lug.parent,[1.2,-.19,z],[-1,0,0])
  check('clamp lug',a.distanceTo(b),0)
 }
 const board=get('rings-monitor'),shell=box(board.children[0])
 const front=box(board.children.find(o=>o.position.z===.189))
 check('back plate',box(get('rings-monitor-back')).max.z,shell.min.z)
 check('front plate',shell.max.z,front.min.z)
 check('bezel',front.max.z,box(get('rings-bezel')).min.z)
 check('dial',box(get('rings-bezel')).max.z,box(get('rings-screen')).min.z)
 const controls=board.children.filter(o=>o.isGroup&&o.position.y<-.9&&o.children.some(c=>c.isMesh))
 assert.equal(controls.length,3)
 for(const part of controls)check('readout',box(part).min.z,front.max.z)
}
function inspect(values){
 const k=makeKit(),get=name=>k.root.getObjectByName(name)
 try{
  const m=rings.build(k,values),[wave,R,order]=values
  m.setView(0)
  m.update(0)
  k.root.updateMatrixWorld(true)
  hardware(k,get)
  const select=order===9?1:order+1
  assert.deepEqual(k.controls.get(get('rings-monitor')),{index:0,value:wave===650?450:wave+20})
  assert.deepEqual(k.controls.get(get('select-2-'+select)),{index:2,value:select})
  for(const view of [0,1,2,3,0]){
   m.setView(view)
   const dark=Math.sqrt(wave*R*order*.001)*.904/3.2
   for(const t of [0,.302/.358,.588/.358,Math.PI/3.4,3*Math.PI/3.4,0]){
    m.update(t)
    k.root.updateMatrixWorld(true)
    const names=new Set(),dial=inherited(get('rings-screen'),'assembly').name
    let count=0,faces=0
    k.root.traverseVisible(o=>{
     if(!o.isMesh)return
     const part=inherited(o,'assembly')
     assert(part.note.length>20)
     names.add(part.name)
     const passes=o.material.transparent&&o.material.side===2&&!o.material.forceSinglePass?2:1
     count+=passes
     faces+=passes*(o.geometry.index?.count??o.geometry.attributes.position.count)/3
    })
    draws=Math.max(draws,count);triangles=Math.max(triangles,faces)
    assert.equal(names.size,view===1?7:11)
    assert.equal(names.has('空气膜截面'),view===1)
    assert.equal(inherited(get('rings-light'),'assembly').name,inherited(get('rings-divider'),'assembly').name)
    for(const name of ['rings-dot','rings-edge-1','rings-edge--1'])assert.equal(inherited(get(name),'assembly').name,dial)
    check('tracking',get('rings-dot').position.x,dark*Math.sin(1.7*t))
    frames++
   }
   const sheet=new AssemblySheet(k.root)
   assert.equal(sheet.list.length,view===1?7:11)
   sheet.arrange([760,480],.43,-.29,1)
   sheet.layer.updateMatrixWorld(true)
   for(const part of sheet.list)assert(!box(part.pivot).isEmpty()&&part.note.length>20)
   sheet.dispose()
  }
  scenes++
 }finally{dispose(k.root)}
}
const restore=geometryCanvas()
Object.assign(document.createElement('canvas').getContext('2d'),{beginPath(){},arc(){},fill(){}})
try{
 for(const v of [[450,.6,1],[550,.8,4],[570,1.1,6],[650,1.4,9],[450,1.4,9],[650,.6,1]])inspect(v)
}finally{restore()}
console.table(stats)
console.log({scenes,frames,draws,triangles})
