import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {atwood} from '../src/apparatus-atwood.js'
import {makeKit,dispose} from '../src/primitives.js'
import {assemblies} from '../src/bench-assembly.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const restore=geometryCanvas(),v=(...p)=>new Vector3(...p)
const bounds=o=>new Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(v())
const close=(x,y)=>assert(Math.abs(x-y)<3e-7,x+' ≠ '+y)
const X=v(1,0,0),back=v(0,0,-1),front=v(0,0,1),down=v(0,-1,0)
const expected=['底座与支架','轮轴与轴座','轻质滑轮','轮缘转动标记','不可伸长的轻绳','绳端吊环',
 '左侧钩码','右侧钩码','位移指针','位移刻度尺','起点与末位标记','计时器']
const hit=(o,p,d)=>{
 const h=new Raycaster(p,d).intersectObject(o,true)[0]
 assert(h,'Missing surface of '+o.name+' at '+p.toArray())
 return h.point
}
let calls=0,faces=0,frames=0,seatGap=0,groups=0,tipClearance=Infinity
function partsAt(k){
 const parts=assemblies(k.root)
 assert.deepEqual(parts.map(p=>p.name).sort(),expected.slice().sort())
 for(const p of parts){
  assert(p.note?.length>15&&p.diameter>0&&p.body.children.length)
  for(const node of p.body.children)if(node.isInstancedMesh)node.dispose()
 }
 return parts.length
}
function supports(root,find,c){
 const bearing=find('bearing'),block=find('block'),ruler=find('ruler')
 // The collar's through bore fits the vertical post. Check both the
 // rear fastening and the actual gap to the turning thrust faces.
 const axis=c.clone().setZ(-.329)
 assert.equal(new Raycaster(axis,down).intersectObject(block).length,0)
 close(hit(block,axis,front).z,-.21)
 close(hit(block,axis,back).z,-.448)
 close(hit(bearing,v(.035,c.y,-.8),front).z,-.539)
 for(const sign of [-1,1]){
  const p=v(.085,c.y,sign*.13)
  const fixed=hit(bearing,p,sign>0?front:back)
  const moving=hit(find('wheel'),p,sign>0?back:front)
  close(sign*(fixed.z-moving.z),.004)
 }
 // At the two rear bridges, shoot beside the post and inside the bolts.
 for(const y of [-1.22,-.581]){
  const face=hit(ruler,v(1.44,y,-.3),front)
  close(hit(root,v(1.44,y,-.09),back).z,face.z)
  close(hit(root,v(1.44,y,-.3),front).z,-.1625)
 }
 for(const name of ['start','end']){
  const flag=bounds(find(name)),p=world(find(name)).setZ(.2)
  close(flag.min.z,hit(ruler,p,back).z)
 }
}
function eyeFit(find,i){
 const eye=find('eye-'+i),c=world(eye),cable=find('cable-'+i)
 assert.equal(new Raycaster(c.clone().add(front),back).intersectObject(eye,true).length,0)
 close(hit(eye,c.clone().add(v(.008,.16,0)),down).y,bounds(cable).min.y)
 const sleeve=c.clone().add(v(0,.1,0))
 close(hit(eye,sleeve,X).x,hit(cable,sleeve.clone().add(X),v(-1,0,0)).x)
 const shoe=hit(eye,c.clone().add(v(0,-.16,0)),v(0,1,0))
 close(shoe.y,hit(find('mass-'+i),c.clone().add(v(.06,-.08,0)),down).y)
}
function exercise(values){
 const [l,r,T]=values,k=makeKit(),sim=atwood.build(k,values)
 const find=name=>k.root.getObjectByName('atwood-'+name)
 const frame=t=>{sim.update(t);k.root.updateMatrixWorld(true);frames++}
 try{
  frame(0)
  let n=0,f=0
  k.root.traverseVisible(o=>{
   if(!o.isMesh)return
   n++
   f+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
  })
  calls=Math.max(calls,n);faces=Math.max(faces,f)
  groups=partsAt(k)
  const wheel=find('wheel'),wrap=find('wrap'),groove=find('groove')
  const centre=world(wheel)
  supports(k.root,find,centre)
  const pointer=find('pointer'),seats=find('seats-1')
  const marker=find('marker'),label=k.labels.find(o=>o.text==='轻质滑轮').anchor
  for(let j=0;j<=24;j++){
   frame(j*T/3)
   if(j===12||j===24)partsAt(k)
   const displacement=4.9*(r-l)/(l+r)*(j*T/24)**2*3.264
   const angle=-displacement/.681
   close(world(marker).x,-.637*Math.sin(angle))
   close(world(marker).y,centre.y+.637*Math.cos(angle))
   close(world(label).x,world(marker).x)
   close(world(label).y,world(marker).y)
   close(world(pointer).y,-.341-displacement)
   tipClearance=Math.min(tipClearance,bounds(pointer).min.z-bounds(find('start')).max.z)
   for(const i of [0,1])eyeFit(find,i)
   for(const h of [-.01,.01])for(const z of [-.019,.019]){
    const p=world(pointer).add(v(0,.006+h,.049+z))
    const cheek=hit(seats,p.clone().add(X),v(-1,0,0))
    close(cheek.x,hit(pointer,p,X).x)
   }
   for(const i of [.001,11.5,25.003,34.5,45.001,57.5,63.999]){
    const a=Math.PI*i/64,d=v(Math.cos(a),Math.sin(a),0)
    const seat=hit(groove,centre.clone().addScaledVector(d,.675),d.clone().negate())
    const cord=hit(wrap,centre,d)
    seatGap=Math.max(seatGap,seat.distanceTo(cord))
   }
  }
 }finally{dispose(k.root)}
}
try{
 for(const values of [[100,300,.3],[300,100,.3],[100,150,.25],[150,150,.2],[225,175,.1]])exercise(values)
 console.log({groups,frames,calls,faces,seatGap,tipClearance})
 assert.equal(groups,12)
 assert(seatGap<3e-7)
 assert(tipClearance>.019&&calls<=92&&faces<=39016)
}finally{restore()}
