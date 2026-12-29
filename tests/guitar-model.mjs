import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {guitar} from '../src/guitar-model.js'
import {stringTone} from '../src/music.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const bounds=o=>new T.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(o.matrix)
function rings(o){
 const p=o.geometry.attributes.position
 const count=p.count/8-(o.geometry.groups.length>1?1:0)
 return Array.from({length:count},(_,j)=>Array.from({length:8},(_,k)=>
  new T.Vector3().fromBufferAttribute(p,8*j+k).applyMatrix4(o.matrix)))
}
const center=ring=>ring[0].clone().lerp(ring[4],.5)
const join=(a,b)=>a.forEach((v,j)=>near(v.distanceTo(b[j]),0))
const bottom=ring=>Math.min(...ring.map(v=>v.z))
function separation(a,b){
 const closest=new T.Vector3()
 const ray=new T.Ray(a.start,a.delta(new T.Vector3()).normalize())
 const d2=ray.distanceSqToSegment(b.start,b.end,closest)
 if(closest.distanceToSquared(a.start)<=a.distanceSq())return Math.sqrt(d2)
 return b.closestPointToPoint(a.end,true,closest).distanceTo(a.end)
}
function surface(part,x,y){
 const local=part.parent
 const ray=new T.Raycaster(local.localToWorld(new T.Vector3(x,y,1)),new T.Vector3(0,0,-1))
 const hits=ray.intersectObject(part,false)
 assert(hits.length,'支承面缺失 '+part.name)
 return local.worldToLocal(hits[0].point).z
}
function checkSaddle(part,span){
 const saddle=bounds(part),a=center(span[0]),b=center(span[1])
 near(bottom(span[0]),saddle.max.z)
 assert(b.x>saddle.max.x)
 for(let j=1;j<16;j++){
  const x=T.MathUtils.lerp(a.x,saddle.max.x,j/16)
  const height=T.MathUtils.lerp(bottom(span[0]),bottom(span[1]),(x-a.x)/(b.x-a.x))
  assert(surface(part,x,a.y)<height,'下弦枕遮住发声弦段')
 }
}
function checkHardware(root){
 const by=name=>root.getObjectByName(name)
 const nut=bounds(by('nut')),saddle=bounds(by('saddle'))
 near(nut.min.z,bounds(by('headstock-face')).max.z)
 near(nut.min.x,bounds(by('fingerboard')).max.x)
 near(saddle.min.z,bounds(by('bridge')).max.z)
 const leads=Array.from({length:6},(_,i)=>{
  const [start,end]=rings(by('lead-'+i))
  const line=new T.Line3(center(start),center(end))
  return {start,end,line,r:line.start.distanceTo(start[0])}
 })
 for(const [i,{r,line,start,end}] of leads.entries()){
  const pin=by('pin-'+i),tie=by('tie-'+i),post=by('post-'+i),coil=by('coil-'+i)
  const span=rings(by(i===1?'vibrating-string':'string-'+i))
  join(rings(tie).at(-1),span[0]);join(span.at(-1),start)
  checkSaddle(by('saddle'),span)
  near(bottom(start),nut.max.z)
  for(const v of start)near(v.x,nut.min.x)
  near(bounds(pin).max.x,bounds(tie).min.x)
  near(bounds(tie).max.x,-2.43)
  near(bounds(tie).max.z-2*r,saddle.max.z)
  // Probe the actual sloped faces, not just the two bounding boxes.
  for(let j=1;j<16;j++){
   const x=T.MathUtils.lerp(saddle.min.x,-2.43,j/16)
   const underside=T.MathUtils.lerp(bounds(tie).min.z,saddle.max.z,(x-tie.position.x)/(-2.43-tie.position.x))
   assert(surface(by('saddle'),x,tie.position.y)<underside,'弦钉到下弦枕之间穿模')
   const a=line.at((nut.max.x-nut.min.x)*j/16/(line.end.x-line.start.x),new T.Vector3())
   assert(surface(by('nut'),a.x,a.y)<a.z-r,'上弦枕遮住琴头引弦')
  }
  const normal=line.end.clone().sub(post.position).setZ(0)
  const tangent=line.delta(new T.Vector3()).setZ(0)
  near(normal.dot(tangent),0)
  const shaft=post.geometry.parameters.radiusTop
  near(normal.length()-r,shaft)
  const axial=bounds(post),p=post.geometry.attributes.position
  const axis=new T.Line3(post.position.clone().setZ(axial.min.z),post.position.clone().setZ(axial.max.z))
  for(const [other,lead] of leads.entries())if(other!==i){
   assert(separation(line,lead.line)>r+lead.r,'琴头引弦互相挤压')
   assert(separation(axis,lead.line)>shaft+lead.r,'引弦穿过邻近弦柱')
  }
  const turns=rings(coil),steps=post.geometry.parameters.radialSegments
  join(end,turns[0]);assert.equal(turns.length,2*steps+1)
  const shaftRing=Array.from({length:steps},(_,j)=>new T.Vector3().fromBufferAttribute(p,j).applyMatrix4(post.matrix))
  const segments=turns.slice(1).map((ring,j)=>new T.Line3(center(turns[j]),center(ring)))
  for(const [j,segment] of segments.entries()){
   // The entire strip is outside one face plane. Its inner edge must
   // contact the shaft at both ends, with no floating or buried sections.
   const n=segment.getCenter(new T.Vector3()).sub(post.position).setZ(0).normalize()
   const face=Math.max(...shaftRing.map(v=>v.dot(n)))
   for(const ring of [turns[j],turns[j+1]]){
    near(Math.min(...ring.map(v=>v.dot(n))),face)
    for(const v of ring)assert(v.z>axial.min.z&&v.z<axial.max.z)
   }
   for(const [other,lead] of leads.entries())if(other!==i||j>=steps/2)
    assert(separation(segment,lead.line)>r+lead.r,'卷弦碰到琴头引弦')
   for(let l=0;l<=j-steps/2;l++)
    assert(separation(segment,segments[l])>2*r,'相邻圈互相挤压')
  }
 }
}
let frames=0
for(let fret=0;fret<=12;fret++)for(let tension=48;tension<=80;tension+=4){
 const kit=makeKit()
 guitar(kit,[fret,tension],fret%4)
 assert.deepEqual([...new Set(Array.from(kit.controls.values(),c=>c.value))],Array.from({length:13},(_,i)=>i))
 kit.root.updateMatrixWorld()
 if(!fret&&tension===64)checkHardware(kit.root)
 const board=kit.root.getObjectByName('soundboard')
 const ray=new T.Raycaster(board.localToWorld(new T.Vector3(-1.55,0,.25)),new T.Vector3(0,0,-1))
 assert.equal(ray.intersectObject(board,false).length,0,'音孔须敞开')
 ray.ray.origin.copy(board.localToWorld(new T.Vector3(-1.55,.55,.25)))
 assert(ray.intersectObject(board,false).length>0,'音孔外应有面板')
 const chord=kit.root.getObjectByName('vibrating-string')
 const mode=kit.root.getObjectByName('magnified-mode')
 for(const wire of [chord,mode]){
  assert.equal(kit.controls.get(wire)?.value,fret,'实弦和示意弦都可重播当前音')
 }
 assert.equal(chord.parent.name,'第五弦')
 const p=chord.geometry.attributes.position,q=mode.geometry.attributes.position
 const start=chord.position.x,end=start+4.56*2**(-fret/12)
 near(start,-2.43)
 near(end,fret?kit.root.getObjectByName('fret-'+fret).position.x:2.13)
 const span=rings(chord),by=name=>kit.root.getObjectByName(name)
 join(rings(by('tie-1')).at(-1),span[0])
 checkSaddle(by('saddle'),span)
 near(bottom(span.at(-1)),bounds(by(fret?'fret-'+fret:'nut')).max.z)
 const stopped=fret?rings(by('stopped-string')):span
 if(fret)join(span.at(-1),stopped[0])
 join(stopped.at(-1),rings(by('lead-1'))[0])
 const tone=stringTone(fret,tension)
 near(tone.frequency*tone.length,.65*110*Math.sqrt(tension/64))
 const original=p.array.slice(),guide=q.array.slice()
 // A prime subdivision avoids sampling the octave at zero crossings only.
 let delta=0
 for(let n=0;n<=131;n++){
  const t=n/131
  kit.ticks.forEach(fn=>fn(t))
  if(n%17===0)for(const wire of [chord,mode]){
   const mid=new T.Vector3().fromBufferAttribute(wire.geometry.attributes.position,32*8)
   ray.ray.origin.copy(wire.localToWorld(mid.add(new T.Vector3(0,.08,1))))
   assert.equal(ray.intersectObject(wire,false).length,1,'触点应随琴弦振动')
   ray.ray.origin.y+=.32
   assert.equal(ray.intersectObject(wire,false).length,0,'弦外拖动不应拨弦')
  }
  for(let j=0;j<p.count;j++){
   const x=start+p.getX(j),dy=p.getY(j)-original[3*j+1]
   // The whole cross section stays fixed at each bearing, including in Z.
   assert(x>=start-1e-6&&x<=end+1e-6,'弦段越过支点')
   assert.equal(p.getX(j),original[3*j])
   assert.equal(p.getZ(j),original[3*j+2])
   if(Math.min(Math.abs(x-start),Math.abs(x-end))<1e-6)near(dy,0)
   near(dy/.046,(q.getY(j)-guide[3*j+1])/.252)
   const spacing=.113-.029*(x-start)/4.56
   assert(p.getY(j)+chord.position.y<2.5*spacing-.0095,'触及第六弦')
   assert(p.getY(j)+chord.position.y>.5*spacing+.0095,'触及第四弦')
   assert(p.getZ(j)+chord.position.z>=.439-1e-6,'穿过指板或品丝')
   delta=Math.max(delta,Math.abs(dy))
  }
  frames++
 }
 assert(delta>.015)
 assert.deepEqual(p.array,original)
 dispose(kit.root)
}
console.log('吉他 · 13 品位 × 9 档张力，'+frames+' 帧振动、间距和音孔通过，六根弦的弦枕、卷弦柱及绕弦间隙通过')
