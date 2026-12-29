import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'
import {cosmosModels} from '../src/cosmos-models.js'

const box=o=>new T.Box3().setFromObject(o,true)
const ray=new T.Raycaster(),up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0)
const hit=(meshes,start,dir)=>{
 ray.set(start,dir)
 const [contact]=ray.intersectObjects(meshes,false)
 assert(contact,'缺少接触面')
 return contact.point
}
function instances(mesh){
 const pos=mesh.geometry.attributes.position
 return Array.from({length:mesh.count},(_,j)=>{
  const m=new T.Matrix4()
  mesh.getMatrixAt(j,m)
  m.premultiply(mesh.matrixWorld)
  return new T.Box3().setFromPoints(Array.from({length:pos.count},(_,i)=>
   new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(m)))
 })
}
let scenes=0,fit=0,bore=Infinity,scaleError=0,bankError=0,endError=0
const contact=(a,b)=>{fit=Math.max(fit,Math.abs(a-b))}
function run(id,values,step,check){
 const k=makeKit()
 cosmosModels[id](k,values,step)
 k.root.updateMatrixWorld(true)
 const groups=studyParts(k,{id})
 assert(groups.length>=10&&groups.every(g=>g.note&&g.nodes.length))
 const part=name=>{
  const group=groups.find(g=>g.name===name)
  assert(group,name)
  return group.nodes
 }
 check(part,n=>k.root.getObjectByName(n),step)
 dispose(k.root)
 scenes++
}
function magnitude(part,find){
 const [body,deck,bar]=part('测光台底座')
 contact(box(body).max.y,box(deck).min.y)
 contact(box(body).max.z,box(bar).min.z)
 const detectors=part('星光接收器'),collars=part('接收器外圈')
 const supports=part('标尺支架'),marks=part('相对亮度标尺')
 for(const i of [0,1]){
  const [foot,cell]=detectors.slice(2*i),[sleeve,rim]=collars.slice(2*i)
  contact(box(foot).min.y,box(deck).max.y)
  for(const m of [sleeve,cell])contact(box(m).min.y,box(foot).max.y)
  contact(box(rim).min.y,box(sleeve).max.y)
  contact(box(cell).max.y,box(rim).max.y)
  // Probe the inside of both parts of the retaining collar, including
  // the midpoints of facets, and the cell wall from the opposite side.
  for(const m of [sleeve,rim])for(let j=0;j<16;j++){
   const angle=j*Math.PI/8+Math.PI/64,d=new T.Vector3(Math.sin(angle),0,Math.cos(angle))
   const c=box(m).getCenter(new T.Vector3())
   const inner=hit([m],c,d),outer=hit([cell],c.clone().addScaledVector(d,.5),d.clone().negate())
   const gap=inner.sub(outer).dot(d)
   assert(gap<.0051)
   bore=Math.min(bore,gap)
  }
  const [post,wing,back]=supports.slice(i*3),pillar=find('column-'+i)
  contact(box(back).max.z,box(post).min.z)
  contact(box(wing).min.z,box(post).max.z)
  contact(box(wing).min.y,box(deck).max.y)
  const ticks=marks.slice(i*5,i*5+5).flatMap(m=>m.isInstancedMesh?instances(m):[box(m)])
  assert.equal(ticks.length,12)
  for(const tick of ticks){
   contact(tick.min.z,box(wing).max.z)
   scaleError=Math.max(scaleError,Math.abs(tick.max.z-pillar.position.z))
   assert(tick.min.y>=box(deck).max.y-1e-6)
  }
 }
}
function wind(part){
 const [base,frame]=part('等高面图板'),field=box(part('气压分布色带')[0])
 const [left,right]=part('图板侧边框').map(box)
 contact(box(base).max.y,box(frame).min.y)
 for(const b of [field,left,right])contact(box(frame).max.y,b.min.y)
 contact(left.max.x,field.min.x)
 contact(right.min.x,field.max.x)
 const [pads,studs]=part('等压线端标').map(instances),lines=part('等压线')
 assert.equal(pads.length,lines.length*2)
 for(const [i,pad] of pads.entries()){
  const line=box(lines[Math.floor(i/2)])
  contact(pad.min.y,field.max.y)
  contact(pad.max.y,studs[i].min.y)
  contact(pad.getCenter(new T.Vector3()).z,line.getCenter(new T.Vector3()).z)
  if(i%2)contact(pad.min.x,line.max.x)
  else contact(pad.max.x,line.min.x)
  assert(line.max.y<pad.max.y&&studs[i].min.x>pad.min.x&&studs[i].max.x<pad.max.x)
 }
}
function river(part,find,step){
 const land=part('河岸地表')
 const bases=part('高程标基座')
 assert.equal(bases.length,2)
 for(const [i,base] of bases.entries()){
  const pole=part(i?'下游高程标':'上游高程标')[0],b=box(base)
  contact(b.max.y,box(pole).min.y)
  // Cast at both sides of the footprint and between the section breaks.
  for(let j=0;j<25;j++)for(const f of [.02,.98]){
   const p=b.min.clone().lerp(b.max,(j+.5)/25)
   p.z=b.min.z+(b.max.z-b.min.z)*f
   const ground=hit(land,p.clone().setY(4),down)
   const seat=hit([base],p.clone().setY(-4),up)
   bankError=Math.max(bankError,Math.abs(seat.y-ground.y))
  }
 }
 if(step!==1&&step!==2)return
 const [track]=part('端点直线对照'),pos=track.geometry.attributes.position
 const river=find('river').geometry.attributes.position
 for(const end of [0,1]){
  const m=new T.Matrix4(),j=end?river.count-2:0
  track.getMatrixAt(end?track.count-1:0,m)
  m.premultiply(track.matrixWorld)
  const target=new T.Vector3(river.getX(j),river.getY(j)+.26,(river.getZ(j)+river.getZ(j+1))/2)
  let error=Infinity
  for(let i=0;i<pos.count;i++){
   const p=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(m)
   error=Math.min(error,p.distanceTo(target))
  }
  endError=Math.max(endError,error)
 }
}
for(let step=0;step<4;step++){
 for(let a=0;a<=2;a++)for(let b=3;b<=5;b++)run('magnitude',[a,b],step,magnitude)
 for(let dp=2;dp<=10;dp+=2)for(let lat=30;lat<=60;lat+=15)run('geowind',[dp,lat],step,wind)
 for(let h=40;h<=200;h+=40)for(let l=20;l<=100;l+=20)run('rivergrade',[h,l],step,river)
}
assert(bore>.0049)
for(const err of [fit,scaleError,bankError,endError])assert(err<1e-6,String(err))
console.log({scenes,fit,bore,scaleError,bankError,endError})
