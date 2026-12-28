import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {atlasModels} from '../src/atlas-models.js'
import {lessonSheet} from '../src/lesson-parts.js'

const near=(a,b,e=1e-6)=>assert(Math.abs(a-b)<e,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new T.Vector3())
const joined=(a,b)=>near(box(a).max.y,box(b).min.y)
const angle=Math.PI/180
let scenes=0,frames=0
function check(id,values,step,verify){
 const k=makeKit()
 k.glow=(p,c,r,g)=>k.group(p,g)
 atlasModels[id](k,values,step)
 const get=n=>k.root.getObjectByName(n)
 function run(t){
  k.ticks.forEach(f=>f(t))
  k.root.updateMatrixWorld(true)
  const state=[]
  k.root.traverse(o=>{
   state.push(...o.matrixWorld.elements)
   if(o.isInstancedMesh)state.push(...o.instanceMatrix.array)
   if(o.isMesh)state.push(...o.material.color.toArray(),o.material.opacity)
  })
  assert(state.every(Number.isFinite),id+' 非有限变换')
  frames++
  return state
 }
 const start=run(0)
 for(const t of [0,.07,.25,.44,.5,2/3,.83,.984,1]){
  if(t)run(t)
  verify(t,get,k)
 }
 assert.deepEqual(run(0),start,id+' 复位')
 dispose(k.root)
 scenes++
}

for(const h of [100,300,500])for(const step of [0,1,2,3]){
 check('contour',[h],step,(t,get)=>{
  const level=get('level-'+h/100).geometry.parameters
  near(box(get('terrain-base')).max.y,-1.24)
  near(get('tracer').position.y,-1.24+2.91*h/600)
  near(level.path.getPoint(.47).y,get('tracer').position.y)
  assert.equal(level.closed,step<2)
  if(step===3){
   const ruler=get('height-scale')
   near(ruler.position.y,get('tracer').position.y)
   near(box(ruler.children[0]).max.y,1.67)
   assert(box(get('tracer')).min.z>box(ruler).max.z)
  }
 })
}
for(const [lat,lon] of [[0,0],[60,-75],[-60,75]])for(const step of [0,1]){
 check('graticule',[lat,lon],step,(t,get,k)=>{
  const point=world(get('buoy')),R=get('globe').geometry.parameters.radius
  near(point.length(),R+.057)
  near(get('buoy').getWorldDirection(new T.Vector3()).dot(point.normalize()),1)
  const arc=get('meridian-'+lon),line=get('parallel-'+lat)
  near(arc.geometry.parameters.radius,R)
  near(Math.hypot(line.geometry.parameters.radius,line.position.y),R)
  const dot=world(get('grid-tracer')).normalize()
  near(Math.asin(dot.y)/angle,step?180*t-90:lat)
  if(!step||t>0&&t<1)near(Math.atan2(dot.x,dot.z)/angle,step?lon:180*t-90)
  assert(k.controls.has(get('buoy')))
 })
}
for(let i=1;i<=4;i++)check('seasons',[i],1,(t,get)=>{
 const p=world(get('orbit-tracer'))
 near(p.length(),2.7)
 for(let j=1;j<=4;j++){
  const earth=get('orbit-'+j)
  const distance=world(earth).distanceTo(p)
  assert(distance>.535+.071)
  if(!t&&j===i||t===1&&j===i%4+1)near(distance,.607)
  near(earth.getObjectByName('subsolar').position.clone().normalize().dot(earth.position.clone().normalize()),-1)
 }
})

for(const h of [1,3])for(const a of [30,45,75])check('shadow',[h,a],2,(t,get)=>{
 const tip=world(get('tip')),sun=world(get('sun'))
 joined(get('shadow-table'),get('rod'))
 joined(get('shadow-table'),get('shadow'))
 near(tip.x-world(get('rod')).x,.81*h/Math.tan(a*angle))
 near(box(get('shadow')).max.x,tip.x)
 near(world(get('sun-tracer')).distanceTo(sun.lerp(tip,t)),0)
})
for(const h of [5,25])for(let a=1;a<=4;a++)check('rainfall',[h,a],1,(t,get)=>{
 const drops=get('drops'),surface=world(get('water-surface')).y
 joined(get('tray-floor'),get('water'))
 near(box(get('water')).max.y,surface)
 near(surface-box(get('tray-floor')).max.y,h*.043)
 const matrix=new T.Matrix4()
 for(let i=0;i<drops.count;i++){
  drops.getMatrixAt(i,matrix)
  const {x,y,z}=new T.Vector3().setFromMatrixPosition(matrix)
  assert(y-.084>=surface-1e-7&&Math.abs(z)+.031<1.29/2)
  for(let j=0;j<=a;j++)assert(Math.abs(x-1.29*(j-a/2))>.031+.022)
 }
})
for(const d of [12,72])check('seismic',[d],3,(t,get)=>{
 joined(get('seismic-base'),get('seismic-rock'))
 joined(get('seismic-rock'),get('surface'))
 joined(get('surface'),get('station-foot'))
 joined(get('station-foot'),get('station-body'))
 for(const name of ['P','S']){
  const u=Math.min(1,t*(name==='P'?1.5:1))
  const pulse=get('front-'+name)
  near(world(pulse).x,-2.42+4.74*u)
  assert(box(pulse).min.z>box(get('station')).max.z)
  assert.equal(get('lamp-'+name).material.color.getHex()!==0x61777a,u===1)
 }
})
for(const mode of [1,2,3])for(const v of [1,5])check('plates',[mode,v],1,(t,get)=>{
 const boundary=box(get('boundary'))
 for(const i of [0,1]){
  const rock=get('rock-'+i),mark=get('marker-'+i)
  joined(get('rock-seat'),rock)
  for(let j=1;j<4;j++)joined(rock.children[j-1],rock.children[j])
  near(i?box(rock).min.x:box(rock).max.x,i?boundary.max.x:boundary.min.x)
  joined(rock,mark)
  assert(box(get('arrow-'+i)).min.y>box(rock).max.y)
  const dir=(i?1:-1)*(mode===2?-1:1)
  near(mode===3?mark.position.z:mark.position.x-rock.position.x,dir*(t-.5)*.25*v)
 }
})
console.log('atlas · 7 课',scenes,'个装配',frames,'帧含复位')

// The side ports stay still as the two pistons move. Test the actual
// ring of vertices as well as line of sight through the liquid and glass.
function portFit(pipe,wall,sign){
 const p=pipe.geometry.attributes.position,q=wall.geometry.attributes.position
 const v=new T.Vector3(),u=new T.Vector3(),matches=new Set()
 for(let j=0;j<p.count;j++){
  v.fromBufferAttribute(p,j).applyMatrix4(pipe.matrixWorld)
  if(Math.sign(v.x)!==sign)continue
  for(let i=0;i<q.count;i++){
   u.fromBufferAttribute(q,i).applyMatrix4(wall.matrixWorld)
   if(v.distanceToSquared(u)<1e-12){matches.add(i);break}
  }
 }
 assert.equal(matches.size,32,'接头整圈必须与管口吻合')
}
const firstPortFrame=frames
for(const ratio of [2,3,4,5])for(const force of [10,30]){
 check('hydraulics',[ratio,force],2,(t,get)=>{
  const pipe=get('pipe-water'),y=world(pipe).y
  for(const i of [0,1]){
   const sign=i?1:-1,water=get('water-'+i),sleeve=get('sleeve-'+i)
   portFit(pipe,water,sign)
   portFit(get('pipe-wall'),sleeve,sign)
   const x=world(water).x,ray=new T.Raycaster(new T.Vector3(x,y,0),new T.Vector3(-sign,0,0))
   const blocked=wall=>ray.intersectObject(wall).length>0
   for(const wall of [water,sleeve]){
    ray.ray.origin.set(x,y,0)
    assert(!blocked(wall),'液柱和缸壁不得封住管口')
    for(let n=0;n<8;n++){
     const a=(n+.5)*Math.PI/4
     for(const r of [.133,.15]){
      ray.ray.origin.set(x,y+r*Math.sin(a),r*Math.cos(a))
      assert.equal(blocked(wall),r>.14,'管口内畅通，外缘连续')
     }
    }
   }
   joined(water,get('piston-'+i).getObjectByName('piston-plate'))
  }
 })
}
console.log('hydraulics · 两侧管口',frames-firstPortFrame,'帧含复位')

// The fixed end of the bridge needs an actual hinge. Probe each eye
// halfway along every pin facet, where unequal tessellation would show.
const hingeStart=frames
let probes=0,worstGap=0
for(const x of [2,10])for(const load of [12,36])for(const step of [0,1,2,3]){
 check('bridge',[x,load],step,(t,get,k)=>{
  if(t!==0&&t!==.5&&t!==1)return
  const hinge=get('hinge-bearing'),lug=hinge.children.find(o=>o.isInstancedMesh)
  const pin=hinge.children.find(o=>o.geometry?.type==='LatheGeometry')
  const seat=hinge.children.find(o=>o.geometry?.type==='ExtrudeGeometry')
  assert.equal(lug?.count,3)
  const center=world(pin),ray=new T.Raycaster(),direction=new T.Vector3()
  near(center.x,-3);near(center.z,0)
  const faces=[]
  for(let i=0;i<3;i++){
   const matrix=new T.Matrix4()
   lug.getMatrixAt(i,matrix)
   const b=new T.Box3().setFromBufferAttribute(lug.geometry.attributes.position).applyMatrix4(matrix.premultiply(lug.matrixWorld))
   faces.push(b)
   if(i===1)near(b.max.y,box(get('bearing-beam--1')).min.y)
   else near(b.min.y,box(seat).max.y)
   const origin=b.getCenter(new T.Vector3())
   origin.y=center.y
   for(let j=0;j<64;j++){
    const a=(j+.5)*Math.PI/32
    direction.set(Math.cos(a),Math.sin(a),0)
    ray.set(origin,direction)
    const hole=ray.intersectObject(lug)[0]
    assert.equal(hole?.instanceId,i)
    ray.set(origin.clone().addScaledVector(direction,.12),direction.clone().negate())
    const shaft=ray.intersectObject(pin)[0]
    const gap=hole.point.distanceTo(shaft.point)
    near(gap,0);worstGap=Math.max(worstGap,gap);probes++
   }
  }
  for(const i of [0,1])near(faces[i+1].min.z-faces[i].max.z,.013)
  for(const sign of [-1,1]){
   const point=center.clone().add(new T.Vector3(.087,0,sign*.613))
   ray.set(point,direction.set(0,0,sign))
   const stop=ray.intersectObject(pin)[0]
   ray.set(point,direction.negate())
   near(stop.distance+ray.intersectObject(lug)[0].distance,.0035)
  }
  const sheet=lessonSheet(k,{id:'bridge'})
  try{
   const group=sheet.list.find(p=>p.name==='左端铰支座')
   assert.equal(group.body.children.length,hinge.children.length)
   const copy=group.body.children.find(o=>o.isInstancedMesh)
   assert.deepEqual(copy.instanceMatrix.array,lug.instanceMatrix.array)
  }finally{sheet.dispose()}
 })
}
console.log('bridge · 左端铰接',{frames:frames-hingeStart,probes,worstGap})
