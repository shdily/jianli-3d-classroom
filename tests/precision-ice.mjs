import assert from 'node:assert/strict'
import * as T from 'three'
import {AssemblySheet} from '../src/bench-assembly.js'
import {makeKit,dispose} from '../src/primitives.js'
import {ice} from '../src/landscape-ice.js'
import {cistern} from '../src/landscape-cistern.js'

const eps=2e-6
const near=(a,b)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b)
const pos=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
const inside=(a,b)=>assert.ok(['x','z'].every(d=>a.min[d]>=b.min[d]-eps&&a.max[d]<=b.max[d]+eps))
const matrices=o=>Array.from({length:o.count},(_,i)=>{
 const m=new T.Matrix4()
 o.getMatrixAt(i,m)
 return m.premultiply(o.matrixWorld)
})
// Dynamic instanced meshes may retain their first bounding box. Use the
// current instance transforms for both the droplets and the fitted parts.
function instances(o){
 const geo=o.geometry
 if(!geo.boundingBox)geo.computeBoundingBox()
 return matrices(o).map(m=>geo.boundingBox.clone().applyMatrix4(m))
}
const boxes=(group,type='BoxGeometry')=>group.children.filter(o=>o.isInstancedMesh&&o.geometry.constructor.name===type).flatMap(instances)
let scenes=0,frames=0,particles=0
function scene(lab,values,test){
 const k=makeKit(),m=lab.build(k,values)
 const find=name=>k.root.getObjectByName(name)
 function tick(t,i){
  m.setView(i);m.update(t);k.root.updateMatrixWorld(true)
  const state=[]
  k.root.traverse(o=>{
   state.push(+o.visible,...o.matrixWorld.elements)
   if(o.isInstancedMesh)state.push(...o.instanceMatrix.array)
  })
  assert.ok(state.every(Number.isFinite))
  frames++
  return state
 }
 const initial=tick(0,0)
 const sample=test(find)
 for(const [t,i] of [[0,0],[.137,1],[Math.PI/6,2],[.9999999/1.046,3],[.9999999/.989,0],[2.2,2]]){
  tick(t,i);sample(t,i)
 }
 assert.deepEqual(tick(0,0),initial)
 dispose(k.root)
 scenes++
}

function checkReadouts(find,view){
 const meter=find('melt fraction'),floor=meter.parent,root=floor.parent
 const sheet=new AssemblySheet(root)
 try{
  const live=[]
  root.traverseVisible(o=>{if(o.isMesh)live.push(o)})
  const owners=new Map()
  for(const part of sheet.list){
   assert.notEqual(part.name,'其余结构')
   for(const copy of part.body.children){
    const i=live.findIndex(o=>o.geometry===copy.geometry&&o.material===copy.material&&o.matrixWorld.equals(copy.matrix))
    assert.ok(i>=0,'拆件多出或移位 '+part.name)
    const [original]=live.splice(i,1)
    if(original.isInstancedMesh)assert.deepEqual(copy.instanceMatrix.array,original.instanceMatrix.array)
    owners.set(original,part.name)
   }
  }
  assert.equal(live.length,0,'拆件漏掉可见网格')
  const screens=[[meter,'融化比例表'],[find('water change 0'),'浮冰池水位屏'],[find('water change 1'),'陆冰池水位屏']]
  for(const [screen,name] of screens){
   assert.equal(screen.visible,view===0||view===3)
   const pieces=[]
   screen.traverse(o=>{if(o.isMesh)pieces.push(o)})
   assert.ok(pieces.includes(find(screen.name+' face')))
   for(const type of ['BoxGeometry','CylinderGeometry']){
    assert.ok(pieces.some(o=>o.geometry.constructor.name===type&&o.count===2))
   }
   for(const o of pieces)assert.equal(owners.get(o),screen.visible?name:undefined)
  }
  const bar=floor.children.find(g=>g.children.some(o=>o.isInstancedMesh&&o.count===9))
  for(const piece of bar.children)assert.equal(owners.get(piece),'融化比例表')
 }finally{sheet.dispose()}
}

for(const mass of [2,12])for(const pct of [0,30,90,100])for(const area of [.12,.48])for(const salt of [0,1]){
 scene(ice,[mass,pct,area,salt],find=>{
  const ledge=find('ice ledge'),lip=find('melt channel'),drops=find('meltwater')
  const deck=boxes(ledge).find(b=>b.max.x-b.min.x>3)
  const supports=boxes(ledge.parent).filter(b=>Math.abs(b.max.y-deck.min.y)<eps)
  assert.equal(supports.length,4)
  for(const foot of supports)inside(foot,deck)
  const channel=bounds(lip)
  near(channel.min.z,deck.max.z)
  const mouths=[]
  for(const o of lip.children)for(const m of matrices(o)){
   const p=o.geometry.attributes.position,points=[]
   for(let i=0;i<p.count;i++)points.push(new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(m))
   mouths.push(new T.Box3().setFromPoints(points.filter(v=>Math.abs(v.z-channel.min.z)<eps)))
   const top=z=>Math.max(...points.filter(v=>Math.abs(v.z-z)<eps).map(v=>v.y))
   near(top(channel.min.z)-top(channel.max.z),.61*.176)
  }
  const mid=pos(lip).x,center=mouths.filter(b=>b.min.x<mid&&b.max.x>mid).sort((a,b)=>a.min.y-b.min.y)
  near(center[0].max.y,deck.max.y)
  const film=ledge.children.find(o=>o.isInstancedMesh&&o.geometry.type==='PlaneGeometry')
  assert.equal(!!film,pct>0&&pct<100)
  assert.equal(center.length,film?2:1)
  if(film){
   const block=bounds(find('land ice')),rows=new Map()
   const p=film.geometry.attributes.position,[m]=matrices(film)
   for(let i=0;i<p.count;i++){
    const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(m)
    if(!rows.has(v.z))rows.set(v.z,new T.Box3())
    rows.get(v.z).expandByPoint(v)
   }
   const sections=[...rows.values()].sort((a,b)=>a.min.z-b.min.z)
   const inlet=sections[0],end=sections.at(-1)
   near(inlet.min.z,block.max.z)
   assert.ok(inlet.min.x>=block.min.x&&inlet.max.x<=block.max.x&&inlet.max.y<block.max.y)
   let previous=Infinity
   for(const b of sections){
    inside(b,deck)
    near(b.min.y,deck.max.y)
    assert.ok(b.max.y>deck.max.y&&b.max.y<previous)
    previous=b.max.y
   }
   for(const corner of ['min','max'])near(end[corner].distanceTo(center[1][corner]),0)
  }
  const side=Math.cbrt(mass*(1-pct/100)/917)
  const surfaces=[0,1].map(i=>{
   const plane=find('water surface '+i),block=find(i?'land ice':'floating ice')
   const water=bounds(plane),disc=pos(find('float '+i)),body=bounds(find('waterline '+i))
   const y=2.429+.007*mass*pct/(100*area)*(i?1:salt?1/41:0)
   near(water.max.y,y);near(water.min.y,y);near(body.max.y,y);near(body.min.y,.189)
   near(disc.y,y);near(pos(find('tank pointer '+i)).y,y)
   const wetAt=x=>new T.Raycaster(new T.Vector3(x,8,disc.z),new T.Vector3(0,-1,0)).intersectObject(plane).length>0
   assert.equal(wetAt(disc.x),false)
   assert.equal(wetAt(disc.x+.06),true)
   assert.equal(block.visible,pct!==100)
   if(side>0){
    const b=bounds(block)
    near(b.max.y-b.min.y,side*7)
    near(b.max.x-b.min.x,side*4.45/Math.sqrt(area))
    if(i){near(b.min.y,deck.max.y);inside(b,deck)}
    else{
     near(y-b.min.y,side*7*917/(salt?1025:1000))
     assert.ok(b.min.y>body.min.y)
     inside(b,water)
    }
   }
   return water
  })
  assert.ok(bounds(ledge).min.y>surfaces[1].max.y)
  assert.equal(Boolean(drops),pct>0&&pct<100)
  return (t,view)=>{
   checkReadouts(find,view)
   if(drops&&t===0){
    const first=new T.Vector3().setFromMatrixPosition(matrices(drops)[0])
    const ray=new T.Raycaster(new T.Vector3(first.x,5,channel.max.z-.00001),new T.Vector3(0,-1,0))
    const [surface,bed]=ray.intersectObject(lip)
    assert.ok(first.y<surface.point.y&&first.y>bed.point.y)
   }
   for(const i of [0,1]){
    const ripple=find('ripple '+i)
    near(ripple.scale.x,1+.046*(1+Math.sin(3*t)))
    inside(bounds(ripple),surfaces[i])
   }
   if(drops)for(const b of instances(drops)){
    inside(b,surfaces[1])
    assert.ok(b.min.z>=channel.max.z-eps&&b.min.y>surfaces[1].max.y&&b.max.y<deck.max.y)
    assert.ok(b.min.x>channel.min.x&&b.max.x<channel.max.x)
    particles++
   }
  }
 })
}

function pipe(group){
 const tube=group.children.find(o=>o.geometry?.type==='TubeGeometry')
 const {path,radius}=tube.geometry.parameters,[matrix]=matrices(tube)
 const points=path.getSpacedPoints(100).map(p=>p.applyMatrix4(matrix))
 for(let i=1;i<points.length;i++)assert.ok(points[i].y<=points[i-1].y+eps)
 return {start:points[0],end:points.at(-1),radius}
}
for(const area of [60,100,120])for(const [depth,pct,capacity] of [[0,50,1000],[5,50,6000],[25,80,2000],[30,80,2000],[50,100,1000]]){
 scene(cistern,[depth,area,pct,capacity],find=>{
  const tank=pos(find('water cistern')),crest=find('overflow crest'),liquid=find('collected fraction')
  const input=area*depth*pct/100,marker=pos(find('tank fill marker'))
  near(marker.y,tank.y+.255+1.464*Math.min(input/capacity,1))
  near(bounds(crest).min.y,tank.y+1.719)
  assert.equal(!!liquid,input>0)
  if(input){
   const water=bounds(liquid)
   near(water.min.y,tank.y+.255);near(water.max.y,marker.y)
   if(input>=capacity)near(water.max.y,bounds(crest).min.y)
   else assert.ok(water.max.y<bounds(crest).min.y)
  }
  const gutter=find('eave gutter'),roof=find('roof pitch'),rain=find('falling rain')
  const inlet=pipe(find('inlet pipe')),outlet=pipe(find('overflow box').parent)
  const trough=boxes(gutter).find(b=>b.max.z-b.min.z>.25)
  near(inlet.start.x,trough.max.x);near(inlet.start.z,pos(gutter).z)
  near(inlet.start.y-inlet.radius,trough.max.y+.001)
  near(inlet.end.x,tank.x);near(inlet.end.z,tank.z);near(inlet.end.y,tank.y+1.859)
  near(outlet.start.x,bounds(find('overflow box')).max.x)
  near(outlet.start.z,tank.z)
  assert.ok(outlet.start.y+outlet.radius<pos(crest).y)
  const drops=find('overflow drops')
  assert.equal(!!drops,input>capacity)
  assert.equal(!!rain,depth>0)
  const bed=drops&&boxes(drops.parent,'RoundedBoxGeometry').sort((a,b)=>b.max.y-a.max.y)[0]
  const roofLocal=roof.matrixWorld.clone().invert()
  return (t,i)=>{
   assert.equal(find('rain streaks').visible,i!==1)
   if(rain)for(const [j,b] of instances(rain).entries()){
    const tip=b.getCenter(new T.Vector3())
    tip.y=b.min.y;tip.applyMatrix4(roofLocal)
    assert.ok(tip.y>=.0865-eps&&Math.abs(tip.x)<area*.02-.024)
    if(j===0&&Math.abs(t*1.046-1)<1e-6)near(tip.y,.0865)
    particles++
   }
   if(drops)for(const b of instances(drops)){
    const c=b.getCenter(new T.Vector3()),p=outlet.end
    assert.ok(Math.hypot(c.x-p.x,c.z-p.z)+.046<outlet.radius)
    assert.ok(b.max.y<=p.y+eps&&b.min.y>=bed.max.y-eps)
    inside(b,bed)
    particles++
   }
  }
 })
}
console.log('landscape-ice, landscape-cistern',{scenes,frames,particles})
