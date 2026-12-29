import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {experiments} from '../src/energy-campus.js'
import {assemblies} from '../src/bench-assembly.js'

const line=experiments.find(x=>x.id==='energy-line')
const {Vector3:V,Matrix4:M,Box3:B}=T
const near=(x,y,e=2e-6)=>assert(Math.abs(x-y)<e,x+' ≠ '+y)
const directions=[-1,1]
const samples=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const points=o=>samples(o.geo.attributes.position.count,i=>new V().fromBufferAttribute(o.geo.attributes.position,i).applyMatrix4(o.m))
const bounds=o=>new B().setFromPoints(points(o))
function pieces(root,type){
 const out=[]
 root.traverse(o=>{
  if(!o.isInstancedMesh||o.geometry.type!==type)return
  for(let i=0;i<o.count;i++){
   const m=new M()
   o.getMatrixAt(i,m)
   out.push({geo:o.geometry,parent:o.parent,m,p:new V().setFromMatrixPosition(m),scale:new V().setFromMatrixScale(m)})
  }
 })
 return out
}
const range=(list,fn)=>[Math.min(...list.map(fn)),Math.max(...list.map(fn))]
const radial=p=>Math.hypot(p.y,p.z)
const shaftRadius=p=>Math.hypot(p.x,p.z)
const clearance={}
function gap(name,d){
 assert(d>0,name+' '+d)
 clearance[name]=Math.min(clearance[name]??Infinity,d)
}
function corridor(part){
 const fittings=pieces(part('铁塔与绝缘子'),'LatheGeometry')
 assert.equal(fittings.length,18)
 for(const sign of directions){
  const wire=pieces(part(sign>0?'去线':'回线'),'TubeGeometry')[0]
  const path=wire.geo.parameters.path,vertices=points(wire)
  near(path.getPoint(0).x,-sign*3.938)
  near(path.getPoint(1).x,sign*3.938)
  for(const end of [0,1])near(path.getPoint(end).y,2.119)
  // Check bore clearance against the inscribed polygon, not its circumradius.
  const clamps=fittings.filter(f=>sign*f.p.z>0)
  assert.equal(clamps.length,9)
  for(const fit of clamps){
   const [x0,x1]=range(points(fit),p=>p.x)
   const local=samples(1201,i=>path.getPoint(i/1200)).filter(p=>p.x>=x0&&p.x<=x1)
   assert(local.length>2)
   for(const p of local){near(p.y,fit.p.y);near(p.z,fit.p.z)}
   const section=vertices.filter(p=>p.x>=x0-.04&&p.x<=x1+.04)
   assert(section.length>10)
   const radius=Math.max(...section.map(p=>Math.hypot(p.y-fit.p.y,p.z-fit.p.z)))
   const {points:shape,segments}=fit.geo.parameters
   gap('line',Math.min(...shape.map(p=>p.x))*Math.cos(Math.PI/segments)-radius)
  }
 }
}
function fan(part){
 const rotor=part('alternator rotor'),body=part('送端发电机')
 const blades=pieces(rotor,'BufferGeometry'),drums=pieces(rotor,'CylinderGeometry')
 const hub=drums.find(o=>o.p.y>.9&&o.p.y<1)
 const bore=pieces(body,'LatheGeometry')
 assert.equal(bore.length,2)
 const rotorBarrel=drums.find(o=>o.p.y===0&&o.scale.x>.2)
 const guard=pieces(body,'TorusGeometry')[0]
 const [bottom,top]=range(points(hub),p=>p.y)
 assert.equal(blades.length,16)
 for(const b of blades){
  const vs=points(b)
  const r=range(vs,shaftRadius)
  const roots=vs.filter(p=>shaftRadius(p)<=hub.scale.x)
  assert(roots.length>=8&&roots.every(p=>p.y>=bottom&&p.y<=top))
  gap('fan',guard.scale.x*(1-guard.geo.parameters.tube)-r[1])
 }
 for(const o of bore){
  const {points:shape,segments}=o.geo.parameters
  gap('bearing',shape[0].x*Math.cos(Math.PI/segments)-rotorBarrel.scale.x)
 }
 // Probe real end-shield and guard faces. The posts are fixed to the
 // generator, whereas the rear coupling bolts are in the rotating frame.
 const fittings=pieces(body,'CylinderGeometry').filter(o=>o.parent===body)
 const posts=fittings.filter(o=>Math.abs(o.scale.x-.018)<1e-6)
 const bolts=fittings.filter(o=>o.p.z>.86&&Math.abs(o.scale.x-.035)<1e-6)
 assert.equal(posts.length,6)
 assert.equal(bolts.length,18)
 const swept=Math.max(...blades.map(o=>range(points(o),shaftRadius)[1]))
 body.updateWorldMatrix(true,true)
 for(const post of posts){
  const {x,y}=post.p,r=Math.hypot(x,y),seat=bounds(post)
  near(r,guard.scale.x)
  gap('postBlade',r-post.scale.x-swept)
  for(const b of bolts)gap('postBolt',Math.hypot(x-b.p.x,y-b.p.y)-post.scale.x-b.scale.x)
  const probe=side=>new T.Raycaster(body.localToWorld(new V(x,y,.9)),new V(0,0,side)).intersectObject(body)
  const cap=probe(-1).find(h=>h.object.geometry.type==='RingGeometry')
  near(seat.min.z,body.worldToLocal(cap.point).z)
  const shell=probe(1).filter(h=>h.object.geometry.type==='TorusGeometry')
  assert(shell.length>=2)
  assert(body.worldToLocal(shell[0].point).z<seat.max.z&&body.worldToLocal(shell.at(-1).point).z>seat.max.z)
 }
 const deck=pieces(body,'BoxGeometry').find(o=>o.p.y<-.75)
 near(bounds(deck).min.y+body.position.y,.6185)
}
function valley(part){
 const main=part('transmission corridor'),town=part('受端山城'),station=part('两端换流站')
 const ground=pieces(main,'BoxGeometry').filter(o=>o.parent===main)
 const floor=bounds(ground.find(o=>Math.abs(o.scale.x-13.11)<1e-5))
 const river=bounds(ground.find(o=>Math.abs(o.scale.x-1.238)<1e-5))
 near(floor.min.y,bounds(ground.find(o=>Math.abs(o.scale.x-13.35)<1e-5)).max.y)
 const trunks=pieces(main,'CylinderGeometry').filter(o=>o.parent===main&&o.geo.parameters.radialSegments===7)
 assert.equal(trunks.length,50)
 const low=trunks.filter(o=>Math.abs(o.p.x)<2.8)
 assert.equal(low.length,18)
 for(const t of low){
  const tree=bounds(t)
  near(tree.min.y,floor.max.y)
  gap('riverbank',Math.max(river.min.x-tree.max.x,tree.min.x-river.max.x))
 }
 town.updateWorldMatrix(true,true)
 const street=pieces(town,'CylinderGeometry').filter(o=>Math.abs(o.p.x+1.27)<1e-6)
 assert.equal(street.length,16)
 const arch=pieces(station,'BoxGeometry').filter(o=>o.p.x>4.5)
 assert.equal(arch.length,3)
 const head=bounds(arch.find(o=>o.scale.z>1))
 for(const tree of street){
  const crown=bounds(tree).applyMatrix4(town.matrixWorld)
  gap('terminalHeight',head.min.y-crown.max.y)
  for(const post of arch)assert(!bounds(post).intersectsBox(crown))
 }
 for(const leg of arch.filter(o=>o.scale.z<1)){
  near(bounds(leg).max.y,head.min.y)
  // Every lower corner must reach the bevel, not just the inner edge.
  for(const p of points(leg).filter(v=>v.y<.75)){
   const hit=new T.Raycaster(new V(p.x,1,p.z),new V(0,-1,0)).intersectObject(town)[0]
   near(hit.point.y,p.y)
  }
 }
 const leads=pieces(station,'CylinderGeometry').filter(o=>o.p.x>4.4&&Math.abs(o.scale.x-.057)<1e-6)
 assert.equal(leads.length,3)
 for(const lead of leads){
  const b=bounds(lead)
  near(b.min.x,4.418);near(b.max.x,head.min.x)
  assert(b.min.y>head.min.y&&b.max.y<head.max.y&&b.min.z>head.min.z&&b.max.z<head.max.z)
 }
}
function strandCut(part){
 const metal=part('六根外股'),section=part('conductor detail')
 const coils=pieces(metal,'TubeGeometry'),ends=pieces(metal,'CircleGeometry')
 const collars=pieces(section,'LatheGeometry')
 assert.equal(coils.length,6)
 assert.equal(ends.length,6)
 assert.equal(collars.length,2)
 const core=pieces(part('中心股'),'CylinderGeometry')[0]
 const tracks=coils.map(w=>samples(241,i=>w.geo.parameters.path.getPoint(i/240).applyMatrix4(w.m)))
 for(const [j,wire] of coils.entries()){
  const strip=points(wire),cut=points(ends[j])
  for(const v of strip.slice(0,wire.geo.parameters.radialSegments)){
   near(v.x,-core.scale.y/2)
   assert(cut.some(p=>p.distanceTo(v)<1e-6))
  }
  const [lo,hi]=range(strip.filter(p=>p.x<.76),radial)
  gap('core',lo-core.scale.x)
  for(const fitting of collars){
   const {points:shape,segments}=fitting.geo.parameters
   gap('sleeve',shape[0].x*Math.cos(Math.PI/segments)-hi)
  }
  let d=Infinity
  for(const p of tracks[j])for(const q of tracks[(j+1)%6])d=Math.min(d,p.distanceTo(q))
  gap('strands',d-2*wire.geo.parameters.radius)
 }
 return [bounds(collars[0]).max.x,bounds(collars[1]).min.x]
}

let frames=0
const peaks=[[0,0],[0,0]]
for(const v of [...line.presets.map(p=>p.values),[10,200,1],[60,50,12]]){
 const k=makeKit(),scene=line.build(k,v),[power,voltage,resistance]=v
 const [heat,current,receive,eff]=line.measure(v).map(q=>q.value)
 near(current,power*1000/voltage);near(heat,current**2*resistance/1e6)
 near(receive,power-heat);near(eff,100*receive/power)
 const parts=new Map()
 k.root.traverse(o=>{
  if(o.name)parts.set(o.name,o)
  if(o.userData.assembly)parts.set(o.userData.assembly.name,o)
 })
 const part=name=>parts.get(name)
 corridor(part);fan(part)
 valley(part)
 const [left,right]=strandCut(part)
 for(const [i,index] of [0,3].entries()){
  scene.setView(index)
  const pieces=assemblies(k.root)
  assert.equal(pieces.length,i?5:12)
  for(const p of pieces){
   assert(p.note&&Number.isFinite(p.diameter)&&p.diameter>0)
   p.body.traverse(o=>{if(o.isInstancedMesh)o.dispose()})
  }
  let calls=0,triangles=0
  k.root.traverseVisible(o=>{
   if(!o.geometry)return
   calls++
   triangles+=(o.count??1)*(o.geometry.index?.count||o.geometry.attributes.position.count)/3
  })
  peaks[i][0]=Math.max(peaks[i][0],calls)
  peaks[i][1]=Math.max(peaks[i][1],triangles)
 }
 const loss=part('电流与发热指示')
 const plumes=loss.children.find(n=>n.geometry?.attributes.color)
 near(Math.max(...points(pieces(loss,'BufferGeometry')[0]).map(p=>p.y))-.756,1.42*(.11+.66*Math.sqrt(heat/17.28))*(.18+.82*Math.sin(Math.PI*(24*.618033989%1))))
 const initial=plumes.instanceMatrix.array.slice()
 const ringState=()=>pieces(loss,'TorusGeometry')
 const first=ringState().map(o=>o.p.x)
 const direction=name=>pieces(part(name),'TorusGeometry')[0].p.x
 const start=['去线','回线'].map(direction)
 for(const t of [0,.017,.311,1,2,3,4,5,5.676,7.5,0]){
  const view=frames%5
  scene.setView(view);scene.update(t)
  k.root.updateMatrixWorld(true)
  assert.equal(part('transmission corridor').visible,view!==3)
  assert.equal(part('conductor detail').visible,view===3)
  near(part('alternator rotor').rotation.y,1.74*t)
  if(t===.017)assert(direction('去线')>start[0]&&direction('回线')<start[1])
  const rings=ringState()
  assert.equal(rings.length,1+Math.round(8*current/1200))
  for(const [j,o] of rings.entries()){
   const extent=o.scale.z*o.geo.parameters.tube
   gap('indicator',Math.min(o.p.x-left-extent,right-o.p.x-extent))
   near(o.p.x,-2.107+2.436*((j/rings.length+t*.182)%1))
  }
  if(t===0){
   assert.deepEqual(rings.map(o=>o.p.x),first)
   assert.deepEqual(plumes.instanceMatrix.array,initial)
  }
  frames++
 }
 dispose(k.root)
}
assert(peaks[0][0]<91&&peaks[0][1]<87276)
assert(peaks[1][0]<34&&peaks[1][1]<40252)
console.log({frames,clearance,peaks})
