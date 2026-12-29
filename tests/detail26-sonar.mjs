import assert from 'node:assert/strict'
import * as T from 'three'
import {sonar} from '../src/landscape-sonar.js'
import {makeKit,dispose} from '../src/primitives.js'
import {assemblies} from '../src/bench-assembly.js'
import {inherited} from '../src/museum.js'

const names=['模型底座','测深船','驾驶舱与雷达','声学探头','探头安装架','海水与海面',
 '海底与反射点','水下生物','下行声程','返回声程','水深标尺','回波计时屏'].sort()
const metrics={scenes:0,frames:0,groups:names.length,calls:0,fit:0,pulseMargin:Infinity}
const near=(a,b)=>{metrics.fit=Math.max(metrics.fit,Math.abs(a-b))}
const position=o=>o.getWorldPosition(new T.Vector3())
const sorted=rows=>rows.sort((a,b)=>a.min.y-b.min.y)

// Use the actual vertices in a common frame. Rotating the bounding
// box of a horizontal cylinder would overestimate its radial extent.
function pieces(parent,type,frame){
 const result=[],p=new T.Vector3(),matrix=new T.Matrix4()
 const space=frame?frame.matrixWorld.clone().invert():new T.Matrix4()
 for(const mesh of parent.children){
  if(!mesh.isInstancedMesh||mesh.geometry.type!==type+'Geometry')continue
  const v=mesh.geometry.attributes.position
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,matrix)
   matrix.premultiply(mesh.matrixWorld).premultiply(space)
   const box=new T.Box3()
   for(let j=0;j<v.count;j++)box.expandByPoint(p.fromBufferAttribute(v,j).applyMatrix4(matrix))
   result.push(box)
  }
 }
 return result
}

function checkHull(get){
 const ship=get('survey boat'),cabin=get('wheelhouse'),mount=get('sounder mount'),probe=get('acoustic centre')
 const [keel,side,deck]=sorted(pieces(ship,'Extrude'))
 near(keel.max.y,side.min.y)
 near(side.max.y,deck.min.y)
 for(const fender of pieces(ship,'Torus')){
  if(fender.min.z>position(ship).z)near(fender.min.z,side.max.z)
  else near(fender.max.z,side.min.z)
 }
 const [wall,window,...trim]=pieces(cabin,'Box')
 near(wall.min.y,deck.max.y)
 near(wall.max.y,window.min.y)
 near(window.max.y,trim.at(-1).min.y)
 const width=b=>b.max.x-b.min.x
 const [flange,stem,...bolts]=pieces(mount,'Cylinder').sort((a,b)=>width(b)-width(a))
 const [surface,...casework]=sorted(pieces(probe,'Cylinder'))
 const housing=casework.pop()
 near(stem.min.y,housing.max.y)
 near(stem.max.y,flange.min.y)
 near(flange.max.y,keel.min.y)
 near(surface.min.y,position(probe).y)
 near(surface.max.y,housing.min.y)
 for(const screw of casework)near(screw.max.y,housing.min.y)
 assert.equal(bolts.length,6)
 for(const bolt of bolts){
  near(bolt.max.y,flange.min.y)
  assert(bolt.min.y>housing.max.y)
 }
}

function checkScreen(screen){
 const rear=pieces(screen,'Cylinder',screen).filter(p=>p.max.z<-.15)
 const box=pieces(screen,'Box',screen)
 const housing=box.find(p=>p.min.z<-.15&&p.max.z>.15)
 const washers=rear.filter(p=>p.max.z>-.16)
 assert.equal(washers.length,4)
 for(const seat of washers){
  near(seat.max.z,housing.min.z)
  const centre=seat.getCenter(new T.Vector3())
  const tip=rear.find(b=>b.max.z<-.16&&b.containsPoint(centre.clone().setZ(b.max.z)))
  near(tip.max.z,seat.min.z)
 }
 const vents=box.filter(p=>p.max.z<-.15)
 assert.equal(vents.length,10)
 for(const vent of vents)near(vent.max.z,housing.min.z)
 const front=screen.getObjectByName('time reference').position.z
 near(front-Math.max(...box.map(b=>b.max.z)),.0005)
}

function checkSheet(root){
 const sheet=assemblies(root)
 try{
  assert.deepEqual(sheet.map(o=>o.name).sort(),names)
  for(const o of sheet)assert(o.note.length>20&&o.body.children.length&&o.diameter>0,o.name)
  let count=0,calls=0
  root.traverseVisible(o=>{
   if(!o.isMesh)return
   assert(names.includes(inherited(o,'assembly')?.name))
   calls+=o.material.transparent&&o.material.side===T.DoubleSide?2:1
   count++
  })
  assert.equal(sheet.reduce((n,o)=>n+o.body.children.length,0),count)
  metrics.calls=Math.max(metrics.calls,calls)
 }finally{
  for(const {body} of sheet)for(const o of body.children)if(o.isInstancedMesh)o.dispose()
 }
}

const setups=sonar.presets.map(p=>p.values)
for(const ms of [60,210])for(const c of [1450,1550])for(const draft of [6,12])setups.push([ms,c,draft])
for(const values of setups){
 const [ms,c,draft]=values,k=makeKit(),model=sonar.build(k,values),get=n=>k.root.getObjectByName(n)
 const radar=get('radar antenna'),probe=get('acoustic centre'),bed=get('reflection point')
 const gauge=get('depth gauge'),screen=get('echo display')
 const tick=(time,view=0)=>{
  model.setView(view);model.update(time);k.root.updateMatrixWorld(true);metrics.frames++
 }
 try{
  metrics.scenes++
  tick(0)
  checkHull(get)
  checkScreen(screen)
  assert.equal(k.controls.get(get('survey boat')).index,2)
  assert.equal(k.controls.get(screen).index,0)
  assert.deepEqual(k.labels.map(l=>l.anchor.parent),[probe,bed,gauge,gauge])
  near(position(gauge).y-position(probe).y,draft*.0255)
  near(position(probe).y-position(bed).y,ms*c/2000*.0255)
  const [lower,upper]=sorted(pieces(radar.parent,'Cylinder'))
  const lanes=k.root.children.filter(o=>o.children.some(m=>m.geometry?.type==='LatheGeometry'))
  assert.equal(lanes.length,2)
  const low=position(bed).y,high=position(probe).y
  for(const lane of lanes){
   const [shaft]=pieces(lane,'Lathe')
   near(shaft.min.y,low)
   near(shaft.max.y,high)
  }
  for(const f of [0,.003,.173,.4999,.5,.625,.97,.9999,1,1.02,.173]){
   tick(ms*f/46)
   checkSheet(k.root)
   const [blade]=pieces(radar,'Box')
   near(lower.max.y,blade.min.y)
   near(upper.min.y,blade.max.y)
   near(radar.rotation.y,ms*f/46*2.185)
   for(const [i,name] of ['downward pulse','upward pulse'].entries()){
    const signal=get(name)
    assert.equal(signal.visible,f>=i/2&&f<(i+1)/2)
    assert.equal(signal.userData.assembly.name,lanes[i].userData.assembly.name)
    if(!signal.visible)continue
    const pos=position(signal)
    near(pos.x,position(probe).x)
    near(pos.z,position(probe).z)
    near(pos.y,low+(high-low)*Math.abs(1-2*f))
    const mark=signal.children[0]
    for(const b of [...pieces(mark,'Sphere'),...pieces(mark,'Torus')]){
     metrics.pulseMargin=Math.min(metrics.pulseMargin,b.min.y-low,high-b.max.y)
    }
   }
  }
  for(let i=0;i<4;i++){
   tick(.2,i)
   assert.equal(screen.visible,i!==1)
   assert.equal(gauge.visible,i!==2)
   assert.deepEqual(k.labels.map(l=>l.anchor.visible),[[0,2],[0,1],[1],[1]].map(v=>v.includes(i)))
  }
 }finally{dispose(k.root)}
}
console.log('landscape-sonar',metrics)
assert(metrics.fit<2e-7&&metrics.pulseMargin>.0009&&metrics.calls<=77)
