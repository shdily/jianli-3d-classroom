import assert from 'node:assert/strict'
import {Box3,Line3,Matrix4,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {particles,firstIE} from '../src/element-data.js'
import {shells} from '../src/element-shells.js'
import {ionization} from '../src/element-ionization.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const matrix=(o,i)=>{
 const m=new Matrix4()
 if(o.isInstancedMesh)o.getMatrixAt(i,m)
 return m.premultiply(o.matrixWorld)
}
function box(o,i){
 const m=matrix(o,i),b=new Box3(),p=o.geometry.attributes.position,v=new Vector3()
 for(let j=0;j<p.count;j++)b.expandByPoint(v.fromBufferAttribute(p,j).applyMatrix4(m))
 return b
}
const center=b=>b.getCenter(new Vector3())
const containsXY=(a,b)=>['x','y'].every(d=>a.min[d]<b.min[d]&&a.max[d]>b.max[d])
let cases=0,frames=0,contacts=0,pulses=0
function inspect(exp,values,test){
 const k=makeKit(),m=exp.build(k,values)
 try{
  const tick=t=>{m.update(t);k.root.updateMatrixWorld(true);frames++}
  tick(0)
  test(k.root,tick)
  cases++
 }finally{dispose(k.root)}
}

function checkIndex(g,scanner,slot){
 const shoes=g.getObjectByName('index shoes'),track=g.getObjectByName('case trim')
 assert.equal(shoes.count,2)
 assert.equal(scanner.count,28)
 const {index,attributes:{position:p}}=shoes.geometry
 let ledge=Infinity,foot=Infinity,outer=0
 for(let i=0;i<p.count;i++){
  const r=Math.hypot(p.getX(i),p.getY(i))
  if(r<2.18)ledge=Math.min(ledge,p.getZ(i)+shoes.parent.position.z)
  outer=Math.max(outer,r)
 }
 // Check the chords of the moving foot against the fixed groove over a
 // full revolution. The closest point can be between two vertices.
 const floor=box(shoes,0).min.z
 const edge=new Line3(),origin=new Vector3(),closest=new Vector3()
 for(let i=0;i<index.count;i+=3)for(let j=0;j<3;j++){
  edge.start.fromBufferAttribute(p,index.getX(i+j))
  edge.end.fromBufferAttribute(p,index.getX(i+(j+1)%3))
  if(Math.max(edge.start.z,edge.end.z)+shoes.parent.position.z>floor+1e-6)continue
  edge.closestPointToPoint(origin,true,closest)
  foot=Math.min(foot,Math.hypot(closest.x,closest.y))
 }
 assert(Number.isFinite(foot)&&Number.isFinite(ledge))
 const {points,segments}=track.geometry.parameters
 const groove=points.filter(v=>Math.abs(v.y+track.position.z-floor)<1e-6).map(v=>v.x)
 assert.equal(groove.length,2)
 assert(foot-Math.min(...groove)>.003)
 assert(Math.max(...groove)*Math.cos(Math.PI/segments)-outer>.002)
 assert(ledge-slot.max.z>.004)
 const ray=new Raycaster()
 const down=new Vector3(0,0,-1),up=new Vector3(0,0,1)
 return ()=>{
  for(let j=0;j<scanner.count;j++){
   const centre=new Vector3(0,0,-.5).applyMatrix4(matrix(scanner,j))
   ray.set(centre.clone().addScaledVector(up,.002),down)
   const contact=ray.intersectObject(shoes)[0]
   assert.equal(contact.instanceId,Math.floor(j/14))
   near(contact.point.z,centre.z)
  }
  for(let i=0;i<2;i++)for(const a of [.012,.143,.282]){
   const point=new Vector3(2.196*Math.cos(a),2.196*Math.sin(a),0).applyMatrix4(matrix(shoes,i))
   ray.set(point,down)
   const land=ray.intersectObject(track)[0]
   ray.set(point.clone().setZ(floor-.02),up)
   const sole=ray.intersectObject(shoes)[0]
   assert.equal(sole.instanceId,i)
   near(sole.point.z,land.point.z)
  }
 }
}

function registers(values){
 inspect(shells,values,(root,tick)=>{
  const motors=[]
  for(const [i,name] of ['particle A','particle B'].entries()){
   const p=particles[values[i]],g=root.getObjectByName(name),get=n=>g.getObjectByName(n)
   const lamps=get('electron lamps'),posts=get('standoffs')
   assert.equal(lamps.count,p.n)
   assert.equal(posts.count,48)
   let lamp=0
   for(const [s,n] of p.shells.entries()){
    const level=get('shell '+'KLMN'[s]),plate=box(level.getObjectByName('counting plate'))
    near(plate.max.z,.125+.304*values[2]/100*(3-s))
    for(let j=0;j<4;j++){
     const f=3*(s*4+j),shaft=box(posts,f),foot=box(posts,f+1),cap=box(posts,f+2)
     const spoke=box(get('spokes'),j*2+1)
     assert(containsXY(spoke,foot))
     near(spoke.max.z,foot.min.z)
     near(foot.max.z,shaft.min.z)
     near(shaft.max.z,cap.min.z)
     near(cap.max.z,plate.min.z)
     const radial=center(cap).sub(g.getWorldPosition(new Vector3())).setZ(0).length()
     near(radial,.782+.357*s)
     contacts++
    }
    for(let j=0;j<n;j++,lamp++){
     const b=box(lamps,lamp),socket=get('electron sockets')
     const pad=box(socket,3*lamp),rim=box(socket,3*lamp+2)
     near(pad.min.z,plate.max.z)
     near(b.min.z,rim.max.z)
     assert(containsXY(rim,b))
     assert(!box(get('level badges'),s).intersectsBox(rim))
    }
   }
   const tray=get('orbital ledger').children[0],screen=get('particle ledger').parent.children[0]
   for(const q of [0,4])for(const j of [1,3]){
    const link=box(get('display brackets'),q+j)
    near(link.min.z,box(get('display brackets'),q+j-1).max.z)
    near(link.max.z,box(j===1?screen:tray).min.z)
   }
   const motor=get('optical index'),scanner=get('scanner')
   const screws=g.getObjectsByProperty('name','screw slots').find(o=>o.count===8)
   const check=checkIndex(g,scanner,box(screws,0))
   check()
   motors.push({motor,scanner,slot:box(screws,0),angle:motor.rotation.z,check})
  }
  for(const t of [.73,6.88,16.2,29.2,0]){
   tick(t)
   for(const [i,{motor,scanner,slot,angle}] of motors.entries()){
    near(motor.rotation.z,angle+(i?1:-1)*.217*t)
    assert(box(scanner,0).min.z-slot.max.z>.009)
    motors[i].check()
   }
  }
 })
}

function columns(energy){
 inspect(ionization,[1,1,energy,1],(root,tick)=>{
  const get=n=>root.getObjectByName(n)
  const deck=box(get('datum deck')),panel=box(get('overhead displays'),0)
  const ruler=box(get('energy rulers'),0),cap=get('threshold caps'),core=get('first ionization energy')
  const hats=get('column end stops'),sleeves=get('prismatic sleeves')
  near(deck.max.y,ruler.min.y)
  near(ruler.max.y,panel.min.y)
  assert(box(get('column top key')).max.y+.02<panel.min.y)
  const shoe=box(get('ruler shoes'),0),arrow=box(get('threshold cursors'),0)
  near(shoe.min.x,ruler.max.x)
  near(shoe.max.x,arrow.min.x)
  near(center(arrow).y,deck.max.y+energy*.165)
  const active=[]
  for(const [i,e] of firstIE.entries()){
   const prism=box(core,i),top=box(cap,i),tube=box(sleeves,i)
   const base=box(hats,i*3),lower=box(hats,i*3+1),upper=box(hats,i*3+2)
   near(prism.min.y,deck.max.y)
   near(prism.max.y,deck.max.y+e*.165)
   near(base.min.y,deck.max.y)
   near(base.max.y,lower.min.y)
   near(lower.max.y,tube.min.y)
   near(tube.max.y,upper.min.y)
   near(upper.max.y,top.min.y)
   near(top.max.y,prism.max.y)
   // Prism and collar share the same twelve radial stations.
   const hole=hats.geometry.parameters.points[0].x*(upper.max.x-upper.min.x)/2
   assert(hole-(prism.max.x-prism.min.x)/2>.001)
   assert(arrow.min.z>top.max.z)
   if(e<=energy)active.push(tube)
  }
  const glow=get('detector pulses'),cursor=get('comparison energy').children[0]
  const initial=glow?.instanceMatrix.array.slice(),opacity=cursor.material.opacity
  assert.equal(glow?.count??0,active.length)
  for(const t of [.014,.57,1.28,2.55,4.7,0]){
   tick(t)
   for(const [j,tube] of active.entries()){
    const p=box(glow,j)
    near(center(p).x,center(tube).x)
    assert(p.min.y>tube.min.y&&p.max.y<tube.max.y)
    assert(p.min.z>tube.max.z)
    pulses++
   }
  }
  near(cursor.material.opacity,opacity)
  assert.deepEqual(glow?.instanceMatrix.array,initial)
 })
}
for(let i=0;i<21;i++)registers([i,27-i,i*5])
for(const threshold of [4,4.5,8.5,14,24.5,25])columns(threshold)
console.log('element-shells element-ionization',cases,'assemblies,',frames,'frames,',contacts,'support fits,',pulses,'pulse clearances')
