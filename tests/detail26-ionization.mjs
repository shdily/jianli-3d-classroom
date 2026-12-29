import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {AssemblySheet} from '../src/bench-assembly.js'
import {ionization} from '../src/element-ionization.js'
import {firstIE,countWithin} from '../src/element-data.js'

const ctx=new Proxy({},{get:()=>()=>{}})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const ray=new T.Raycaster(),back=new T.Vector3(0,0,-1)
let frames=0,seats=0,joinError=0,peakCalls=0,peakFaces=0
function touch(a,b){
 seats++
 joinError=Math.max(joinError,Math.abs(a-b))
 assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
}
function matrix(o,i){
 const m=new T.Matrix4()
 o.getMatrixAt(i,m)
 return m.premultiply(o.matrixWorld)
}
function bounds(o,i){
 return new T.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(matrix(o,i))
}
function contact(o,i,origin,d){
 ray.set(origin,d)
 const hit=ray.intersectObject(o,false).find(h=>h.instanceId===i)
 assert(hit,o.name+' '+i+' 接合面缺失')
 return hit.point
}
function graphics(get){
 const deck=new T.Box3().setFromObject(get('datum deck'),true).max.y
 const keys=get('element switches'),tags=get('element symbols').geometry.attributes.position
 const rulers=get('energy rulers'),labels=get('ruler numbers').geometry.attributes.position
 const ticks=get('rail bridges')
 for(const [tag,base,owner] of [[tags,keys,i=>i],[labels,rulers,i=>1+4*Math.floor(i/6)]]){
  for(let j=0;j<tag.count;j++){
   const p=new T.Vector3().fromBufferAttribute(tag,j)
   const h=contact(base,owner(Math.floor(j/4)),p.clone().setZ(1),back)
   touch(p.z-h.z,.001)
  }
 }
 for(const i of [ticks.count-52,ticks.count-26])touch(bounds(ticks,i).min.y,deck)
 const braces=get('grid supports'),bus=get('rear bus')
 for(let i=0;i<3;i++){
  const foot=bounds(braces,2*i),post=bounds(braces,2*i+1)
  const flange=bounds(braces,i+6)
  touch(flange.min.y,deck)
  touch(flange.max.z,foot.min.z)
  for(const j of [0,4])assert(!flange.intersectsBox(bounds(rulers,j)))
  touch(foot.min.y,deck)
  touch(foot.max.y,post.min.y)
  touch(post.max.y,bounds(bus,0).min.y)
  const spacer=2+i*2,plate=spacer+1
  for(const [a,j,b,l] of [[braces,2*i+1,bus,spacer],[bus,spacer,bus,plate],[bus,0,bus,plate]]){
   const joint=bounds(a,j).intersect(bounds(b,l).expandByScalar(1e-6))
   assert(!joint.isEmpty())
   const p=joint.getCenter(new T.Vector3())
   const first=contact(a,j,p.clone().setZ(-1),back.clone().negate())
   const second=contact(b,l,p.clone().setZ(1),back)
   touch(first.z,second.z)
  }
 }
}
const sections={
 '共用零点底座':['datum deck','isolation feet'],
 '电子伏特标尺':['energy rulers','ruler numbers','rail bridges'],
 '横向读数网格':['eV grid','grid supports'],
 '读数窗背架':['rear bus','readout links'],
 '对照读数窗':['channel A','channel B','cutoff readout','overhead displays','inlaid windows'],
 '元素选择键':['element switches','element symbols'],
 '第一电离能柱':['first ionization energy','comparison flags'],
 '透明护套与端座':['prismatic sleeves','vertical electrode lines','column end stops'],
 '五电子伏特刻环':['five eV bands'],
 '阈值指示灯':['threshold caps','threshold lamps'],
 '比较游标':['ruler shoes','threshold cursors']
}
for(const values of [...ionization.presets.map(p=>p.values),[1,1,4,0],[0,19,25,1],[6,6,14.5,0],[15,14,10.25,0]]){
 const k=makeKit(),model=ionization.build(k,values),get=name=>k.root.getObjectByName(name)
 const [a,b,energy]=values
 for(const [time,view] of [[0,0],[.27,1],[2.13,2],[6.24,3],[.27,3],[0,0]]){
  model.setView(view);model.update(time)
  k.root.updateMatrixWorld(true)
  let calls=0,faces=0
  k.root.traverseVisible(o=>{
   if(!o.geometry||!o.material.visible||!o.material.opacity)return
   const passes=o.material.transparent&&o.material.side===T.DoubleSide?2:1
   calls+=passes
   faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.count??1)*passes
  })
  peakCalls=Math.max(peakCalls,calls);peakFaces=Math.max(peakFaces,faces)
  const sheet=new AssemblySheet(k.root)
  try{
   if(!frames)console.log('初始分组与绘制',sheet.list.length,calls,faces)
   if(time===0&&view===0)graphics(get)
   assert.equal(sheet.list.length,Object.keys(sections).length)
   const group=name=>sheet.list.find(p=>p.name===name)
   for(const [name,parts] of Object.entries(sections)){
    const unit=group(name)
    assert(unit?.note.length>=26,name)
    for(const part of parts)assert(unit.body.getObjectByName(part),name+' 缺少 '+part)
   }
   const core=group('第一电离能柱').body
   assert.equal(!!core.getObjectByName('column top key'),view===3)
   const columns=get('first ionization energy'),flags=get('comparison flags')
   for(const [i,index] of [a,b].entries()){
    const p=new T.Vector3().setFromMatrixPosition(matrix(flags,i===0?(a<=b?0:1):(b<a?0:1)))
    const top=bounds(columns,index)
    touch(p.x,top.getCenter(new T.Vector3()).x+(i?.092:-.092))
    touch(p.y,top.max.y+.146)
   }
   const lights=group('阈值指示灯').body.getObjectByName('detector pulses')
   assert.equal(lights?.count??0,countWithin(energy))
   let j=0
   for(const [i,e] of firstIE.entries()){
    if(e>energy)continue
    const p=bounds(lights,j),tube=bounds(get('prismatic sleeves'),i)
    assert(p.min.y>tube.min.y&&p.max.y<tube.max.y&&p.min.z>tube.max.z)
    touch(p.getCenter(new T.Vector3()).x,tube.getCenter(new T.Vector3()).x)
    assert(matrix(lights,j).equals(matrix(get('detector pulses'),j)))
    j++
   }
   frames++
  }finally{sheet.dispose()}
 }
 dispose(k.root)
}
console.log({groups:Object.keys(sections).length,frames,seats,joinError,peakCalls,peakFaces})
assert(peakCalls<=37&&peakFaces<=32500)
