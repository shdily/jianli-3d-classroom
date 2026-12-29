import assert from 'node:assert/strict'
import * as T from 'three'
import {AssemblySheet} from '../src/bench-assembly.js'
import {makeKit,dispose} from '../src/primitives.js'
import {ice} from '../src/landscape-ice.js'

const V=T.Vector3,pos=o=>o.getWorldPosition(new V())
const stats={scenes:0,frames:0,braces:0,seam:0,guide:Infinity,wave:Infinity,calls:0,triangles:0}
function meet(a,b){
 stats.seam=Math.max(stats.seam,Math.abs(a-b))
 assert(Math.abs(a-b)<2e-6,`${a} vs ${b}`)
}
function owner(o){
 while(o&&!o.userData.assembly)o=o.parent
 return o?.userData.assembly?.name
}
function pieces(parent,type,local){
 const inverse=local?local.matrixWorld.clone().invert():new T.Matrix4()
 return parent.children.filter(o=>o.isInstancedMesh&&o.geometry.constructor.name===type)
  .flatMap(o=>Array.from({length:o.count},(_,i)=>{
   const a=o.geometry.attributes.position,m=new T.Matrix4()
   o.getMatrixAt(i,m);m.premultiply(o.matrixWorld).premultiply(inverse)
   const points=Array.from({length:a.count},(_,j)=>new V().fromBufferAttribute(a,j).applyMatrix4(m))
   const box=new T.Box3().setFromPoints(points)
   return {points,box,center:box.getCenter(new V()),size:box.getSize(new V())}
  }))
}
const radii=rows=>rows.flatMap(row=>row.points.map(p=>Math.hypot(p.x,p.z)))
function rear(panel){
 const support=panel.children.find(o=>o.isGroup)
 const feet=pieces(support,'BoxGeometry')
 const casing=pieces(panel,'RoundedBoxGeometry',panel)
 const vents=pieces(panel,'BoxGeometry',panel).sort((a,b)=>b.size.y-a.size.y)
 const face=Math.min(...casing.map(q=>q.box.min.z))
 meet(vents[0].box.max.z,face)
 for(const slit of vents.slice(1))meet(slit.box.max.z,vents[0].box.min.z)
 for(const [i,rod] of pieces(support,'CylinderGeometry').entries()){
  const foot=feet[i].box
  const top=rod.points.filter(p=>p.y>foot.max.y+.01)
  const bottom=rod.points.filter(p=>p.y<=foot.max.y+.01)
  assert(top.length>=12&&bottom.length>=12)
  for(const p of bottom){
   meet(p.y,foot.max.y)
   assert(p.x>foot.min.x&&p.x<foot.max.x&&p.z>foot.min.z&&p.z<foot.max.z)
  }
  for(const p of top){
   panel.worldToLocal(p)
   meet(p.z,face)
   assert(Math.abs(p.x)>vents[0].box.max.x)
  }
  stats.braces++
 }
}
function tank(get,index){
 const water=get('water surface '+index),y=pos(water).y
 const pool=water.parent.parent,parts=pieces(pool,'BoxGeometry',pool)
 const floor=pieces(pool,'RoundedBoxGeometry',pool)[0].box
 const collars=parts.filter(o=>o.size.x<.16&&o.size.z<.16)
 const posts=pieces(pool,'CylinderGeometry',pool)
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const stack=[...posts,...collars].filter(q=>q.center.x*sx>2&&q.center.z*sz>2)
   .sort((a,b)=>a.center.y-b.center.y)
  assert(stack.length>=6)
  meet(stack[0].box.min.y,floor.max.y)
  for(const [i,o] of stack.entries()){
   assert(o.box.min.x>floor.min.x&&o.box.max.x<floor.max.x&&o.box.min.z>floor.min.z&&o.box.max.z<floor.max.z)
   if(i)meet(o.box.min.y,stack[i-1].box.max.y)
  }
  for(const bar of parts.filter(o=>o.size.x>4&&o.size.y>.025&&o.center.z*sz>2)){
   const seat=stack.find(q=>q.box.min.y<bar.center.y&&q.box.max.y>bar.center.y)
   meet(sx>0?bar.box.max.x:bar.box.min.x,sx>0?seat.box.min.x:seat.box.max.x)
  }
 }
 const ruler=get('tank ruler '+index),marker=get('tank pointer '+index)
 const rows=pieces(ruler,'BoxGeometry'),ticks=rows.filter(o=>o.size.y<.02)
 const [back,runner]=rows.filter(o=>o.size.y>.8).sort((a,b)=>a.center.x-b.center.x)
 assert.equal(ticks.length,21)
 meet(back.box.max.x,runner.box.min.x)
 const slider=pieces(marker,'BoxGeometry')[0]
 meet(slider.center.y,y);meet(slider.box.min.z,runner.box.max.z)
 for(const [j,tick] of ticks.entries()){
  meet(tick.box.min.z,back.box.max.z)
  meet(tick.center.y,ticks[0].center.y+j*.035)
  assert(slider.box.min.z>tick.box.max.z+.004)
 }
 const guide=get('float guide '+index),disc=get('float '+index)
 const shell=disc.children[0],skins=pieces(shell,'CylinderGeometry',disc)
 const shaft=pieces(guide,'CylinderGeometry',disc).find(o=>o.size.y>3)
 stats.guide=Math.min(stats.guide,Math.min(...radii(skins))-Math.max(...radii([shaft])))
 meet(Math.min(...skins.map(o=>o.box.min.y))+pos(disc).y,y)
 const band=radii(pieces(disc,'LatheGeometry',disc))
 meet(Math.min(...band),Math.max(...radii(skins)))
 return Math.max(...band)
}

for(const mass of [2,12])for(const pct of [0,40,90,100])for(const area of [.12,.48])for(const salt of [0,1]){
 const k=makeKit(),model=ice.build(k,[mass,pct,area,salt])
 const get=name=>k.root.getObjectByName(name)
 try{
  k.root.updateMatrixWorld(true)
  const radiiBand=[0,1].map(i=>tank(get,i))
  for(const name of ['water change 0','water change 1','melt fraction'])rear(get(name))
  for(const [view,t] of [[0,0],[1,Math.PI/6],[2,Math.PI/2],[3,.999999/.989],[0,0]]){
   model.setView(view);model.update(t);k.root.updateMatrixWorld(true)
   const sheet=new AssemblySheet(k.root)
   try{
    const names=sheet.list.map(o=>o.name)
    assert.equal(names.length,13-(pct===100?2:0)-(view===1||view===2?2:0))
    for(const name of ['浮标导杆','水面浮标','陆冰托架与导流槽','浮冰池与标尺','陆冰池与标尺'])assert(names.includes(name))
    assert(!names.includes('其余结构'))
    assert.equal(owner(get('melt channel')),'陆冰托架与导流槽')
    if(pct>0&&pct<100)assert.equal(owner(get('meltwater')),'陆冰托架与导流槽')
    for(const i of [0,1]){
     const ripple=get('ripple '+i),disc=get('float '+i)
     assert.equal(owner(ripple),'水面浮标')
     assert.equal(owner(disc.parent),'浮标导杆')
     const r=Math.min(...radii(pieces(ripple,'TorusGeometry',disc)))
     stats.wave=Math.min(stats.wave,r-radiiBand[i])
     const label=k.labels.find(o=>o.text.startsWith(i?'陆冰':'浮冰'))
     if(pct<100)assert.equal(label.anchor.parent,get(i?'land ice':'floating ice'))
    }
    let calls=0,triangles=0
    k.root.traverseVisible(o=>{
     if(!o.isMesh)return
     calls++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.isInstancedMesh?o.count:1)/3
    })
    stats.calls=Math.max(stats.calls,calls)
    stats.triangles=Math.max(stats.triangles,triangles)
    stats.frames++
   }finally{sheet.dispose()}
  }
  stats.scenes++
 }finally{dispose(k.root)}
}
assert(stats.guide>.0119&&stats.wave>.006)
console.log('landscape-ice',stats)
