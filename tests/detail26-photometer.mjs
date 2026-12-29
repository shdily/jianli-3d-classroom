// node tests/detail26-photometer.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {photometer} from '../src/apparatus-photometer.js'
import {makeKit,dispose} from '../src/primitives.js'
import {AssemblySheet} from '../src/bench-assembly.js'

const V=T.Vector3,near=(a,b)=>assert.ok(Math.abs(a-b)<2e-6,`${a} vs ${b}`)
const old=globalThis.document
globalThis.document={createElement:()=>{
 const ink=[]
 return {ink,getContext:()=>({fillText:(...args)=>ink.push(args)})}
}}
const points=(node,parent)=>{
 const m=parent.matrixWorld.clone().invert().multiply(node.matrixWorld)
 const p=node.geometry.attributes.position
 return Array.from({length:p.count},(_,i)=>new V().fromBufferAttribute(p,i).applyMatrix4(m))
}
const box=(o,parent)=>new T.Box3().setFromPoints(points(o,parent))
const packed=(o,color)=>o.children.find(c=>c.geometry?.type==='BufferGeometry'&&c.material.color.getHex()===color)
const part=o=>o.userData.assembly?.name??part(o.parent)
let scenes=0,frames=0,snapshots=0,draws=0,triangles=0,maxGap=0
function checkDisplay(parent){
 const back=parent.children.find(o=>o.isGroup&&o.position.z<-.2)
 const plate=box(back.children[0],parent)
 const casing=box(parent.children.find(o=>o.geometry?.type==='BoxGeometry'),parent)
 near(plate.max.z,casing.min.z)
 const displays=parent.children.filter(o=>o.isGroup&&o.position.z>.25)
 assert.equal(displays.length,parent.name==='photometer-comparison'?2:1)
 for(const d of displays)near(box(d.children[0],parent).min.z,casing.max.z)
}
function checkLamp(get,index){
 const head=get('lux-source-'+index),plate=get('lux-seat-plate-'+index)
 const body=plate.parent,post=get('lux-seat-post-'+index),foot=get('lux-seat-base-'+index)
 const plateBox=box(plate,body)
 near(plateBox.min.y,box(post,body).max.y)
 near(box(post,body).min.y,box(foot,body).max.y)
 const shell=points(packed(head,0x123758),body)
 const barrel=shell.filter(p=>Math.abs(Math.hypot(p.y,p.z)-.386)<1e-6)
 const rim=shell.filter(p=>p.x<-.60)
 const tail=points(packed(head,0xbdd3e4),body)
 near(Math.max(...rim.map(p=>p.x)),Math.min(...tail.map(p=>p.x)))
 const seats=body.children.filter(o=>o.geometry?.type==='ExtrudeGeometry')
 assert.equal(seats.length,2)
 for(const seat of seats){
  const b=box(seat,body)
  near(b.min.y,plateBox.max.y)
  assert.ok(b.min.x>plateBox.min.x&&b.max.x<plateBox.max.x)
  const lip=points(seat,body).filter(p=>p.y>-.40)
  assert.equal(new Set(lip.map(p=>p.z.toFixed(5))).size,5)
  for(const p of lip){
   const gap=Math.min(...barrel.map(q=>Math.hypot(p.y-q.y,p.z-q.z)))
   maxGap=Math.max(maxGap,gap)
  }
 }
 const fins=points(packed(head,0xebf5ff),body).filter(p=>p.x<-.15&&p.x>-.39&&Math.hypot(p.y,p.z)<.41)
 const bore=fins.filter(p=>Math.hypot(p.y,p.z)<.387)
 assert.equal(new Set(bore.map(p=>p.x.toFixed(5))).size,10)
 for(const p of bore)near(Math.min(...barrel.map(q=>Math.hypot(p.y-q.y,p.z-q.z))),0)
 const stays=tail.filter(p=>p.x>.10&&p.x<.14&&Math.hypot(p.y,p.z)<.37)
 const bezel=points(packed(head,0xebf5ff),body).filter(p=>p.x>.07&&Math.hypot(p.y,p.z)<.3)
 near(Math.min(...stays.map(p=>p.x)),Math.max(...bezel.map(p=>p.x)))
 checkDisplay(head)
}

function run(v){
 const k=makeKit()
 try{
  const model=photometer.build(k,v)
  const get=name=>k.root.getObjectByName(name)
  const rule=get('lux-rule'),probe=get('photometer-probe'),keypad=get('lux-probe-controls')
  const zero=get('photometer-zero'),panel=get('photometer-comparison')
  k.root.updateMatrixWorld(true)
  checkDisplay(panel)
  for(const i of [0,1])checkLamp(get,i)
  const pad=keypad.children.find(o=>o.geometry?.type==='BoxGeometry')
  const top=get('lux-keypad-saddle')
  near(box(pad,probe).min.y,box(top,probe).max.y)
  const housing=probe.children.find(o=>o.geometry?.type==='BoxGeometry'&&box(o,probe).min.y>0)
  const surface=points(housing,probe)
  for(const p of points(top,probe).filter(p=>p.y<.82))
   near(Math.min(...surface.map(q=>Math.hypot(p.x-q.x,p.y-q.y))),0)
  const low=get('lux-source-0').position.x,high=get('lux-source-1').position.x
  const printed=[]
  for(const o of rule.children.filter(o=>o.material?.map)){
   const image=o.material.map.image
   for(const [text,x] of image.ink){
    if(text==='m')continue
    const mark=o.position.x+o.geometry.parameters.width*(x/image.width-.5)
    near(mark,low+(high-low)*Number(text)/2)
    printed.push(text)
   }
  }
  assert.deepEqual(printed,Array.from({length:11},(_,i)=>(i/5).toFixed(1)))
  assert.equal(part(get('lux-rail-1')),'床身与双导轨')
  assert.equal(part(get('lux-sleeve-1')),'滑座与读数针')
  assert.equal(part(zero),'归零标尺与指针')
  assert.equal(part(k.labels.at(-1).anchor),part(zero))
  const all=[]
  k.root.traverse(o=>{if(o.isMesh)all.push(o)})
  draws=Math.max(draws,all.length)
  triangles=Math.max(triangles,all.reduce((n,o)=>n+(o.geometry.index?.count??o.geometry.attributes.position.count)/3,0))
  const pulses=get('lux-paths').children.filter(o=>o.name==='lux-pulse')
  const first=[]
  for(const [j,t] of [0,.17,.39,.5,1/.65,2.61,9,0].entries()){
   model.setView(j%4);model.update(t)
   k.root.updateMatrixWorld(true)
   for(const [i,p] of pulses.entries()){
    const left=i<3,head=get('lux-source-'+(left?0:1))
    assert.equal(part(p),part(head))
    assert.equal(part(k.labels[left?0:1].anchor),part(head))
    near(p.position.y,head.position.y)
    near(p.position.z,head.position.z)
    assert.ok(left?p.position.x<probe.position.x:p.position.x>probe.position.x)
    if(!j)first.push(p.position.x)
    else if(!t)near(p.position.x,first[i])
   }
   const before=all.map(o=>o.matrixWorld.clone())
   const sheet=new AssemblySheet(k.root)
   try{
    assert.equal(sheet.list.length,12)
    for(const item of sheet.list){
     assert.ok(item.note.length>=24&&item.diameter>0,item.name)
     const sources=all.filter(o=>part(o)===item.name)
     assert.equal(item.body.children.length,sources.length)
     item.body.children.forEach((copy,i)=>assert.ok(copy.matrix.equals(sources[i].matrixWorld)))
     snapshots++
    }
    sheet.arrange(j%2?[360,260]:[920,510],j%2?Math.PI:0,.13,1)
   }finally{sheet.dispose()}
   k.root.updateMatrixWorld(true)
   all.forEach((o,i)=>assert.ok(o.matrixWorld.equals(before[i])))
   frames++
  }
  scenes++
 }finally{dispose(k.root)}
}
try{
 for(const v of [[4,64,.4],[64,4,1.6],[4,64,1.6],[64,4,.4],...photometer.presets.map(p=>p.values)])run(v)
 assert.ok(maxGap<2e-6&&draws<=120&&triangles<=45414)
 console.log({scenes,frames,snapshots,draws,triangles,maxGap})
}finally{globalThis.document=old}
