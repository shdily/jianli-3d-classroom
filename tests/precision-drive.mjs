import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {buildDrive,parts} from '../src/drive-models.js'
import {enumerate} from '../src/parts.js'

const close=(a,b,tol=2e-6)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o,true)
function boxes(o){
 const matrix=new T.Matrix4()
 o.geometry.computeBoundingBox()
 return Array.from({length:o.count},(_,i)=>{
  o.getMatrixAt(i,matrix)
  return o.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(o.matrixWorld))
 })
}
function between(o,axis){
 const p=o.geometry.attributes.position,v=new T.Vector3()
 let low=Infinity,high=-Infinity
 for(let j=0;j<p.count;j++){
  const r=axis(v.fromBufferAttribute(p,j))
  low=Math.min(low,r);high=Math.max(high,r)
 }
 return [low,high]
}
const radii=o=>between(o,v=>Math.hypot(v.y,v.z))
const named=(o,n)=>o.getObjectByName(n)
const joints=(o,n)=>o.children.find(c=>c.userData.part===n)
const metrics={fin:Infinity,tip:Infinity,contact:0,wire:Infinity,rays:0}

// The closed hex head and shank have paired triangle edges. The only
// unpaired edges belong to the helical flanks. Their entire perimeter,
// including the two ends of the crest, must run inside the solid shank.
function threadSeats(root){
 let count=0
 root.traverse(bolt=>{
  if(!bolt.userData.joint||!/(螺钉|螺栓)$/.test(bolt.userData.part))return
  count+=bolt.count
  const {position}=bolt.geometry.attributes,sign=bolt.userData.outward[0]
  const points=new Map(),edges=new Map(),stations=new Map()
  for(let i=0;i<position.count;i+=3){
   const triangle=[]
   for(let j=i;j<i+3;j++){
    const v=new T.Vector3().fromBufferAttribute(position,j)
    v.x*=sign
    const key=v.toArray().join()
    if(!points.has(key)){
     points.set(key,v)
     if(v.x<-1e-6){
      const station=Math.round(v.x*1e7)
      if(!stations.has(station))stations.set(station,[])
      stations.get(station).push(v)
     }
    }
    triangle.push(key)
   }
   for(let i=0;i<3;i++){
    const edge=[triangle[i],triangle[(i+1)%3]].sort()
    const id=edge.join('|')
    if(!edges.delete(id))edges.set(id,edge)
   }
  }
  const rings=[...stations.values()].filter(row=>row.length>=12).sort((a,b)=>a[0].x-b[0].x)
  assert.equal(rings.length,2)
  const shoulder=rings[1].sort((a,b)=>Math.atan2(a.z,a.y)-Math.atan2(b.z,b.y))
  const planes=shoulder.map((p,i)=>{
   const n=p.clone().add(shoulder.at(i-1)).setX(0).normalize()
   return new T.Plane(n,-p.dot(n))
  })
  const depth=v=>Math.min(...planes.map(face=>-face.distanceToPoint(v)))
  for(const edge of edges.values())for(const key of edge){
   const p=points.get(key)
   assert(p.x>shoulder[0].x&&p.x<0,bolt.userData.part+' 首圈必须避开杆端倒角')
   assert(depth(p)>.00015,bolt.userData.part+' 牙根或收尾露出杆身')
  }
  const crests=[...points.values()].filter(p=>p.x<0&&depth(p)<-.003)
  assert(crests.length>=7*12-1,'全高螺纹应保留七圈，首尾收在杆身内')
 })
 assert.equal(count,87)
}

function feet(root,u){
 const shell=named(root,'motor-shell'),barrel=named(shell,'电机壳筒壁')
 const fins=named(shell,'环形散热筋'),edges=named(shell,'散热筋顶缘')
 close(radii(barrel)[1],radii(fins)[0])
 close(radii(fins)[1],radii(edges)[0])
 const bands=boxes(fins)
 assert.equal(bands.length,17)
 const lower=shell.getObjectsByProperty('name','机壳支座弧筋')
 const upper=named(root,'接线座弧脚')
 assert.deepEqual([...lower,upper].map(r=>r.count),[3,2,2])
 for(const row of [...lower,upper]){
  const side=row===upper?1:-1
  const plate=box(named(row.parent,side>0?'接线座底壳':'机壳安装凸台'))
  for(const shape of boxes(row)){
   const center=shape.getCenter(new T.Vector3())
   for(const band of bands){
    const gap=Math.max(shape.min.x-band.max.x,band.min.x-shape.max.x)
    metrics.fin=Math.min(metrics.fin,gap)
    assert(gap>(side>0?.0079:.0114),'弧脚必须装在相邻散热筋之间')
   }
   assert(shape.min.x>plate.min.x&&shape.max.x<plate.max.x)
   close(side>0?shape.max.y:shape.min.y,side>0?plate.min.y:plate.max.y)
   // Probe both seams at equal x and z. The upper assembly lifts off,
   // the lower pads must remain seated on every facet while sliding.
   for(let i=0;i<11;i++){
    const z=T.MathUtils.lerp(shape.min.z,shape.max.z,(i+.5)/11)
    const ray=new T.Raycaster(new T.Vector3(center.x,shell.position.y,z),new T.Vector3(0,side,0))
    const outer=ray.intersectObject(barrel,false).at(-1)
    const inner=ray.intersectObject(row,false)[0]
    assert(outer&&inner)
    const err=Math.abs(inner.distance-outer.distance-(side>0?.43*u:0))
    metrics.rays++
    metrics.contact=Math.max(metrics.contact,err)
    assert(err<1e-6,'弧脚和筒壁之间存在穿插或缝隙')
   }
  }
 }
 for(const row of lower){
  const p=row.parent
  const [seat,pad,web,plate,rubber,runners,center]=['机壳安装凸台','支座孔板','支座腹板','支座底板','支座隔垫','支座踏条','支座中条'].map(n=>box(named(p,n)))
  close(seat.min.y,pad.max.y)
  close(pad.min.y,web.max.y)
  close(web.min.y,plate.max.y)
  close(plate.min.y,rubber.max.y)
  close(rubber.min.y,runners.max.y)
  close(rubber.min.y,center.max.y)
  close(center.min.y,runners.min.y)
  const bolts=boxes(joints(p,'支座连接螺栓')),washers=boxes(joints(p,'支座连接平垫圈'))
  assert.equal(bolts.length,4)
  for(const [i,bolt] of bolts.entries()){
   close(washers[i].max.y,pad.min.y)
   assert(!washers[i].intersectsBox(web)&&!bolt.intersectsBox(web))
   assert(bolt.max.y-seat.min.y>.04)
   const margin=seat.max.y-bolt.max.y
   assert(margin>.0118,'螺栓末端不得穿出支座')
   metrics.tip=Math.min(metrics.tip,margin)
  }
 }
}
function leads(root){
 const terminal=named(root,'高压接线座'),base=box(named(terminal,'接线座底壳')),lid=box(named(terminal,'接线座盖板'))
 close(base.max.y,lid.min.y)
 const washers=boxes(terminal.children.flatMap(g=>g.children).find(o=>o.userData.part==='接线盒盖平垫圈'))
 assert.equal(washers.length,4)
 for(const rib of boxes(named(terminal,'接线座上盖加强筋'))){
  close(rib.min.y,lid.max.y)
  for(const washer of washers)assert(!rib.intersectsBox(washer),'加强筋不能侵入上盖垫圈')
 }
 const paths=[]
 for(const lead of terminal.children.filter(o=>o.userData.part==='电机相线组件')){
  const [plug,coupler,boot,wire,cuff,ring,pin]=['相线插座','相线接头','相线护圈','相线护套','尾端绝缘套','尾端压环','尾端接触芯'].map(n=>named(lead,n))
  close(box(plug).min.z,lid.max.z)
  close(box(plug).min.z,base.max.z)
  close(box(plug).max.z,box(coupler).min.z)
  close(box(coupler).max.z,box(boot).min.z)
  const {path,radius}=wire.geometry.parameters
  const start=path.getPointAt(0).applyMatrix4(wire.matrixWorld)
  const end=path.getPointAt(1).applyMatrix4(wire.matrixWorld)
  const direction=path.getTangentAt(1).transformDirection(wire.matrixWorld)
  close(start.z,box(boot).max.z)
  close(start.x,box(boot).getCenter(new T.Vector3()).x)
  close(start.y,box(boot).getCenter(new T.Vector3()).y)
  assert(path.getTangentAt(0).z>.9999999)
  for(const piece of [cuff,ring,pin]){
   close(piece.getWorldPosition(new T.Vector3()).distanceTo(end),0)
   close(new T.Vector3(1,0,0).transformDirection(piece.matrixWorld).dot(direction),1)
  }
  close(radii(cuff)[0],radii(pin)[1])
  close(radii(cuff)[1],radii(ring)[0])
  assert(radii(cuff)[1]>radius)
  close(between(cuff,v=>v.x)[0],0)
  assert(between(cuff,v=>v.x)[1]>between(pin,v=>v.x)[1])
  const pts=path.getSpacedPoints(180)
  for(const prior of paths)for(const a of prior)for(const b of pts)metrics.wire=Math.min(metrics.wire,a.distanceTo(b)-2*radius)
  paths.push(pts)
 }
 assert.equal(paths.length,3)
 assert(metrics.wire>.04)
}
// A radial probe from inside the sleeve crosses its outside face and the
// tooth's underside. Sample the flat root right up to both rounded ends.
let rootProbes=0,worstFit=0
function wheelEnds(root){
 const rows=root.getObjectsByProperty('name','轮端花键')
 assert.equal(rows.length,2)
 const ray=new T.Raycaster(),frame=new T.Matrix4(),origin=new T.Vector3(),normal=new T.Vector3()
 for(const teeth of rows){
  const sleeve=named(teeth.parent,'轮端花键轴套')
  assert.equal(teeth.count,36)
  for(let i=0;i<teeth.count;i++){
   teeth.getMatrixAt(i,frame)
   frame.premultiply(teeth.matrixWorld)
   normal.set(0,1,0).transformDirection(frame)
   for(const x of [-.0548,0,.0548])for(const z of [-.003,0,.003]){
    ray.set(origin.set(x,-.1,z).applyMatrix4(frame),normal)
    const underside=ray.intersectObject(teeth,false)[0]
    const support=ray.intersectObject(sleeve,false).at(-1)
    assert.equal(underside?.instanceId,i)
    assert(support,'花键齿根下方应有轴套')
    const gap=underside.distance-support.distance
    assert(Math.abs(gap)<2e-7,'轮端花键与轴套接触偏差 '+gap)
    worstFit=Math.max(worstFit,Math.abs(gap))
    rootProbes++
   }
  }
 }
}
for(const [rpm,ratio] of [[1200,2],[3000,3],[6000,4]]){
 const k=makeKit(),{root}=k,model=buildDrive(k,[rpm,ratio],0,true)
 const apply=(mode,u,t)=>{
  model.setMode(mode);model.split(u);model.advanceAt(t);root.updateMatrixWorld(true)
 }
 apply('flow',0,0)
 const {list}=enumerate(root,parts)
 assert.equal(list.length,252)
 const snapshot=()=>list.map(p=>p.node.matrixWorld.toArray())
 const initial=snapshot()
 leads(root)
 threadSeats(root)
 for(const [u,t] of [[0,0],[.05,.113],[.42,1.09],[.96,1.31],[1,2.75],[.57,.4],[0,0]]){
  apply('shell',u,t)
  feet(root,u)
  wheelEnds(root)
  close(named(root,'rotor').rotation.x,2*Math.PI*rpm*t/6000)
  close(named(root,'differential').rotation.x,-2*Math.PI*rpm*t/(6000*ratio))
 }
 for(const [mode,maxMeshes,maxFaces] of [['cut',202,276000],['shell',161,184100],['flow',212,286100]]){
  apply(mode,0,0)
  let meshes=0,faces=0
  root.traverseVisible(o=>{
   if(!o.isMesh)return
   meshes++
   faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count??1)/3
  })
  assert(meshes<=maxMeshes&&faces<=maxFaces,mode+' '+meshes+' / '+faces)
 }
 assert.deepEqual(snapshot(),initial)
 dispose(root)
}
console.log('edrive',metrics.rays,'次贴合检查，最大偏差',metrics.contact.toExponential(2),'最小筋间余量',metrics.fin.toFixed(5),'螺栓端余量',metrics.tip.toFixed(5),'相线净距',metrics.wire.toFixed(5))
console.log('edrive',rootProbes,'次轮端花键接合检查，最大偏差',worstFit.toExponential(2))
