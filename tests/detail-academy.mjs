import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {academyModels,coasterTrack} from '../src/academy-models.js'
import {academyCalc} from '../src/academy.js'

const {PI,hypot,abs,sin,cos}=Math
const vector=(...args)=>new T.Vector3(...args)
const near=(a,b,eps=1e-7)=>assert(abs(a-b)<eps,a+' ≠ '+b)
const position=node=>node.getWorldPosition(vector())
const counts={},clearance={end:Infinity,gate:Infinity,stop:Infinity,meshError:0,normalError:0}
let frames=0,models=0

function fixture(id,values,step){
 const k=makeKit(),parts=new Map(),materials=new Set(),geometries=new Set()
 academyModels[id](k,values,step)
 models++
 let calls=0,triangles=0
 k.root.traverse(node=>{
  const part=node.userData.assembly
  if(part){
   if(!parts.has(part.name))parts.set(part.name,[])
   parts.get(part.name).push(node)
   assert(part.note.length>8)
  }
  if(!node.geometry)return
  calls++
  if(node.isMesh)triangles+=(node.geometry.index?.count??node.geometry.attributes.position.count)*(node.count??1)/3
  geometries.add(node.geometry)
  materials.add(node.material)
 })
 for(const geo of geometries)for(const item of Object.values(geo.attributes))assert(item.array.every(Number.isFinite))
 const costs={calls,triangles,materials:materials.size,geometries:geometries.size}
 if(!counts[id]||triangles>counts[id].triangles)counts[id]=costs
 assert(calls<=(id==='coaster'?42:62))
 assert(triangles<=(id==='coaster'?14500:19000))
 assert.equal(k.labels.length,3)
 function frame(t){
  k.ticks.forEach(fn=>fn(t))
  k.root.updateMatrixWorld(true)
  frames++
 }
 frame(.437)
 const before=[]
 k.root.traverse(o=>before.push(...o.matrixWorld.elements))
 frame(1)
 frame(0)
 frame(.437)
 const after=[]
 k.root.traverse(o=>after.push(...o.matrixWorld.elements))
 assert(after.every(Number.isFinite))
 assert.deepEqual(after,before)
 const bounds=new T.Box3().setFromObject(k.root,true)
 assert(bounds.min.y> -2.35&&bounds.max.y<2.4&&bounds.min.x> -3.65&&bounds.max.x<3.65&&
  bounds.min.z> -3.2&&bounds.max.z<3.2)
 const control=(node,index,value)=>assert.deepEqual(k.controls.get(node),{index,value})
 return {parts,frame,control,close:()=>dispose(k.root)}
}

function coaster(H,h,step){
 const {parts,frame,control,close}=fixture('coaster',[H,h],step)
 const [cart]=parts.get('滑行小车'),[gate]=parts.get('检查门'),rails=parts.get('抛物线轨道')
 const [ties]=parts.get('轨道支架'),rigs=cart.children.filter(o=>o.isGroup)
 assert.equal(ties.count,25)
 assert.equal(rigs.length,2)
 assert.equal(rails.length,2)
 assert.equal(rails[0].geometry,rails[1].geometry)
 const slope=H/(81*.316),track=coasterTrack(H),scale=.316
 const {checkX,speed}=academyCalc.coaster(H,h)
 near(gate.position.y,-1.26+h*scale)
 near(gate.position.x,scale*checkX)
 near(speed**2,19.6*(H-h))
 control(gate,1,(h+1)%5)
 for(const part of [cart,...rails])control(part,0,H===8?5:H+1)
 const end=rails[0].geometry.parameters.path.getPointAt(1).x
 const header=gate.children.find(o=>o.position.y>.8)
 const gateTop=position(header)
 for(let j=0;j<ties.count;j++){
  const m=new T.Matrix4()
  ties.getMatrixAt(j,m)
  const p=vector().setFromMatrixPosition(m)
  near((slope*p.x*p.x-1.26-p.y)/hypot(1,2*slope*p.x),.058,1e-6)
 }
 const steps=step===0?360:8
 const previous=new Map()
 for(let i=0;i<=steps;i++){
  const t=i/steps
  frame(t)
  const [x,y]=track.position(t)
  near(cart.position.x,x*scale)
  near(cart.position.y,-1.26+y*scale)
  near(cart.rotation.z,Math.atan(2*H*x/81))
  const local=cart.worldToLocal(gateTop.clone())
  for(const [extent,top] of [[.275,.352],[.195,.423]]){
   const gap=hypot(Math.max(0,abs(local.x)-extent),Math.max(0,local.y-top))-.031
   clearance.gate=Math.min(clearance.gate,gap)
   assert(gap>.04)
  }
  for(const rig of rigs){
   const roller=rig.children.find(o=>o.isGroup),hub=position(roller)
   const treads=roller.children.filter(o=>o.geometry?.parameters?.segments===32)
   assert.equal(treads.length,2)
   assert(rig.position.y+.047>.16&&rig.position.y+.035<.17)
   // Project the axle back onto the unshifted parabola. Solve for the
   // perpendicular foot by bisection, independently of the chassis solver.
   let left=-end,right=end
   for(let j=0;j<44;j++){
    const u=(left+right)/2
    if((u-hub.x)+(slope*u*u-1.26-hub.y)*2*slope*u>0)right=u
    else left=u
   }
   const contact=(left+right)/2
   const distance=hypot(hub.x-contact,hub.y+1.26-slope*contact*contact)
   const radius=Math.max(...treads[0].geometry.parameters.points.map(p=>p.x))
   const err=abs(distance-radius-rails[0].geometry.parameters.radius)
   clearance.normalError=Math.max(clearance.normalError,err)
   clearance.end=Math.min(clearance.end,end-abs(contact))
   assert(err<1e-8&&end-abs(contact)>.025)
   const spin=cart.rotation.z+roller.rotation.z
   if(previous.has(rig)){
    const {u,a}=previous.get(rig)
    assert(spin<a)
    if(step===0){
     // Integrate the arc of the wheel centre rather than its shorter chord.
     const speedAt=x=>hypot(1,2*slope*x)-2*slope*distance/(1+(2*slope*x)**2)
     const arc=(contact-u)*(speedAt(u)+4*speedAt((u+contact)/2)+speedAt(contact))/6
     near(radius*(a-spin),arc,1e-9)
    }
   }
   previous.set(rig,{u:contact,a:spin})
   for(let j=0;j<2;j++){
    const centre=position(treads[j])
    near(centre.z,rails[j].position.z)
    near(centre.x,hub.x)
    near(centre.y,hub.y)
    if(step||h!==4||i%12)continue
    const ray=new T.Raycaster(centre,vector(2*slope*contact,-1,0).normalize())
    const [hit]=ray.intersectObject(rails[j],false)
    assert(hit)
    const residual=abs(hit.distance-radius)
    clearance.meshError=Math.max(clearance.meshError,residual)
    assert(residual<.00011)
   }
  }
 }
 close()
}

function inertia(r,m,step){
 const {parts,frame,control,close}=fixture('inertia',[r,m],step)
 const [base]=parts.get('固定轴座'),[shaft]=parts.get('竖直转轴'),[bar]=parts.get('配重轻杆')
 const weights=parts.get('对称配重'),arrows=parts.get('配重线速度'),pitch=r*1.14
 const races=parts.get('轴承与滚珠'),balls=races.find(n=>n.isInstancedMesh)
 const outer=races.find(n=>n.isMesh&&!n.isInstancedMesh&&n.parent===base)
 const inner=races.find(n=>n.parent===shaft.parent)
 assert.equal(balls.count,12)
 const marks=parts.get('质量标纹')
 assert.equal(marks.length,2*m)
 assert.equal(weights.length,2)
 assert.equal(arrows.length,2)
 for(const w of weights){
  control(w.parent,1,m===4?1:m+1)
  const bands=marks.filter(mark=>mark.parent===w)
  assert.equal(bands.length,m)
  for(const band of bands){
   assert.equal(band.children.length,2)
   assert.equal(band.children[0].geometry,band.children[1].geometry)
  }
 }
 for(const item of [base,bar])control(item,0,r===2?.5:r+.5)
 const [circle]=parts.get('配重轨迹')
 near(circle.geometry.parameters.radius,pitch)
 assert(circle.position.y+circle.geometry.parameters.tube<-.221)
 const stops=bar.children.filter(o=>abs(o.position.x)>2.6&&o.position.y===0)
 assert.equal(stops.length,2)
 for(const stop of stops){
  const gap=abs(stop.position.x)-stop.geometry.parameters.width/2-pitch-.269
  clearance.stop=Math.min(clearance.stop,gap)
  assert(gap>.016)
 }
 // Verify the through-channel at the lower face, graduation height and
 // centre-line height. Probe the metal side walls in the transverse direction.
 frame(0)
 for(const group of [shaft,...weights]){
  const sleeve=group.children.find(c=>c.geometry.type==='BufferGeometry')
  const p=position(sleeve)
  for(const y of [-.062,0,.066,.091]){
   for(const z of [-.1,0,.1]){
    const ray=new T.Raycaster(vector(p.x-.35,y,z),vector(1,0,0))
    assert.equal(ray.intersectObject(sleeve,false).length,0)
   }
   for(const d of [-1,1]){
    const ray=new T.Raycaster(vector(p.x,y,0),vector(0,0,d))
    near(ray.intersectObject(sleeve,false)[0].distance,.108)
   }
  }
 }
 const pitchCircle=.288,rad=balls.geometry.parameters.radius
 const profile=n=>n.geometry.parameters.points.map(p=>p.x)
 near(Math.max(...profile(inner)),pitchCircle-rad)
 near(Math.min(...profile(outer)),pitchCircle+rad)
 assert(2*rad<2*pitchCircle*sin(PI/12))
 const steps=step===0?180:8
 for(let j=0;j<=steps;j++){
  const t=j/steps,a=t*2*PI
  frame(t)
  near(shaft.parent.rotation.y,a)
  near(base.rotation.y,0)
  near(balls.rotation.y*2*pitchCircle,a*(pitchCircle-rad))
  for(let n=0;n<balls.count;n++){
   const matrix=new T.Matrix4()
   balls.getMatrixAt(n,matrix)
   const p=vector().setFromMatrixPosition(matrix).applyMatrix4(balls.matrixWorld)
   near(hypot(p.x,p.z),pitchCircle)
   assert(p.y-rad>base.position.y+.3265)
   assert(p.y+rad<circle.position.y-.2)
  }
  for(const [i,w] of weights.entries()){
   const dir=i?1:-1,p=position(w)
   near(p.x,dir*pitch*cos(a))
   near(p.z,-dir*pitch*sin(a))
   const tip=position(arrows[i].children[1])
   near(tip.dot(p)-p.lengthSq(),0)
   assert(p.x*tip.z-p.z*tip.x<0)
  }
  near(position(weights[0]).distanceTo(position(weights[1])),2*pitch)
 }
 near((balls.rotation.y/(2*PI))*balls.count,5)
 close()
}

for(let step=0;step<4;step++){
 for(let H=5;H<=8;H++)for(let h=0;h<=4;h++)coaster(H,h,step)
 for(const r of [.5,1,1.5,2])for(let m=1;m<=4;m++)inertia(r,m,step)
}
console.log('academy geometry',{models,frames,counts,clearance})
