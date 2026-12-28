// Shared visual primitives for the two original engineering exhibits.
// These unitless meshes illustrate relationships, not manufacturing geometry.
import * as T from 'three'

const {PI,cos,sin}=Math,turn=2*PI
const v=p=>new T.Vector3(...p),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1)
const clamp=q=>Math.min(1,Math.max(0,q))
const circle=(a,r,z=0)=>[r*cos(a),r*sin(a),z]
const arc=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
const front=[0,0,1],rear=[0,0,-1],up=[0,1,0],down=[0,-1,0]
function part(node,part,outward,assemblyNote,kind='piece'){
 Object.assign(node.userData,{part,outward:v(outward).normalize().toArray(),assemblyNote,kind})
 return node
}

// Static meshes with a common material and parent become one indexed draw.
// Each pickable assembly, independently moving assembly and rotor stays separate.
function weld(group){
 const bins=new Map()
 for(const o of group.children.slice()){
  if(o.isGroup){weld(o);continue}
  if(!o.isMesh||o.isInstancedMesh||o.userData.part||o.material.transparent)continue
  if(!bins.has(o.material))bins.set(o.material,[])
  bins.get(o.material).push(o)
 }
 for(const [m,items] of bins){
  if(items.length<2)continue
  let count=0,total=0
  for(const o of items){
   count+=o.geometry.attributes.position.count
   total+=o.geometry.index?.count??o.geometry.attributes.position.count
  }
  const positions=new Float32Array(count*3),normals=new Float32Array(count*3)
  const index=count<65535?new Uint16Array(total):new Uint32Array(total)
  let n=0,p=0
  for(const o of items){
   o.updateMatrix()
   const source=o.geometry
   const {position,normal}=source.attributes,idx=source.index
   // Kits share identical solids. Bake only the new vertex range, or every
   // subsequent motor coil / gripper pad inherits the previous transform.
   const start=3*n,end=start+3*position.count
   positions.set(position.array,start);normals.set(normal.array,start)
   new T.BufferAttribute(positions.subarray(start,end),3).applyMatrix4(o.matrix)
   new T.BufferAttribute(normals.subarray(start,end),3).applyNormalMatrix(new T.Matrix3().getNormalMatrix(o.matrix))
   const span=idx?.count??position.count
   for(let i=0;i<span;i++)index[p++]=n+(idx?idx.getX(i):i)
   n+=position.count;group.remove(o)
  }
  const merged=new T.BufferGeometry()
  merged.setAttribute('position',new T.BufferAttribute(positions,3))
  merged.setAttribute('normal',new T.BufferAttribute(normals,3))
  merged.setIndex(new T.BufferAttribute(index,1))
  group.add(new T.Mesh(merged,m))
 }
}

// Each fastener uses the same local coordinate system as its flange.
// The helix and chamfers are visual cues only, without a serviceable thread
// standard, fit, load rating, torque value, or real disassembly order.
function annulus(inner,outer,thick,holes=[],bore=0,hex=false){
 const shape=new T.Shape()
 if(hex){
  for(let j=0;j<6;j++){
   const a=turn*j/6
   if(j===0)shape.moveTo(outer,0);else shape.lineTo(outer*cos(a),outer*sin(a))
  }
  shape.closePath()
 }else shape.absarc(0,0,outer,0,turn,false)
 const addHole=(x,y,r)=>{
  const path=new T.Path()
  path.absarc(x,y,r,0,turn,true)
  shape.holes.push(path)
 }
 if(inner>0)addHole(0,0,inner)
 for(const [x,y] of holes)addHole(x,y,bore)
 const step=holes.length?32:8
 const geometry=new T.ExtrudeGeometry(shape,{depth:thick,curveSegments:step,bevelEnabled:false})
 geometry.translate(0,0,-thick*.5)
 return geometry
}
function pattern(radius,n,phase=0){
 return Array.from({length:n},(_,i)=>circle(phase+turn*i/n,radius))
}
function fasteners(ctx,parent,positions,z,head,length,name,through=0){
 const {axle,cable,steel,silver,night}=ctx
 const shaft=.487*head,washer=head*.211
 const item=(geometry,m,z0,label,note,dir=front)=>{
  const node=new T.InstancedMesh(geometry,m,positions.length)
  const matrix=new T.Matrix4()
  positions.forEach(([x,y],i)=>node.setMatrixAt(i,matrix.makeTranslation(x,y,z0)))
  parent.add(node)
  const kind=label.includes('垫圈')?'washer':label.includes('螺母')?'nut':'bolt'
  return part(node,name+label,dir,note,kind)
 }
 const dummy=new T.Group()
 axle(dummy,[0,0,head*.333],head,.662*head,night,6)
 axle(dummy,[0,0,head*.682],head*.76,.047*head,night,6,Z,head*.71)
 axle(dummy,[0,0,-length*.5],shaft,length,night,12)
 const threadStart=through?through*.8:length*.3
 const threadEnd=length-head*.056
 const thread=arc(48,t=>circle(t*turn*4.5,shaft*.997,-threadEnd+t*(threadEnd-threadStart)))
 cable(dummy,thread,head*.058,night,48)
 weld(dummy)
 const bolt=item(dummy.children[0].geometry,steel,z+washer,through?'六角头螺栓':'六角头螺钉',
  through?'带螺纹的杆部沿同轴孔贯穿两块法兰，另一侧的独立螺母与之配合产生夹持作用。':'头部通过垫圈压住外侧零件，杆部与后方座体的内螺纹配合。此处简化了螺纹牙形。')
 bolt.userData.fastener=true
 const disc=annulus(head*.559,head*1.183,washer)
 item(disc,silver,z+washer*.5,'头下平垫圈','位于六角头与被夹件之间，扩大支承接触面并分散局部载荷。')
 if(through){
  item(disc,silver,z-through-washer*.5,'背面平垫圈','位于背面法兰与螺母之间，承接螺母对法兰的夹紧作用。',rear)
  item(annulus(head*.559,head,head*.774,[],0,true),steel,z-through-washer-head*.387,'六角螺母','中央孔与螺栓同轴。螺母内螺纹与螺栓外螺纹共同维持连接，孔内牙形从略。',rear).userData.fastener=true
 }
}
function flange(ctx,parent,z,depth,inner,outer,holes,bore,material,label,note){
 return part(ctx.mesh(parent,annulus(inner,outer,depth,holes,bore),material,[0,0,z]),label,front,note)
}

function studio(k){
 const paint=(color,metalness=.334,roughness=.288)=>k.mat(color,1,metalness,roughness)
 const yellow=paint('#ffb111',.314,.258),orange=paint('#f5540c',.215,.227),red=paint('#ea350f')
 const steel=paint('#608396',.681,.237),silver=paint('#c4d5d9',.728,.22),brass=paint('#df9a3c',.61,.217)
 const night=paint('#0a1b27',.579,.26),blue=paint('#174563',.521,.236),body=paint('#e4ecea',.333,.287)
 const rubber=paint('#10181f',.129,.462),slate=paint('#243f4e',.478,.295),aqua=paint('#00abbb',.287,.194)
 const glass=paint('#004467',.327,.074),outer=paint('#07182e',.503,.096)
 const lamp=k.basic('#fff8bf'),led=k.basic('#26eeff'),redLed=k.basic('#ff5142')
 const green=k.basic('#73ffbe'),light=k.basic('#aefcff')
 const materials={yellow,orange,red,steel,silver,brass,night,blue,body,rubber,slate,aqua,glass,outer,lamp,led,redLed,green,light}
 const mesh=(g,geo,m,pos)=>k.mesh(geo,m,pos,g)
 const box=(g,pos,d,m,r=.027)=>r?k.soft(d,m,pos,g,r):k.box(d,m,pos,g)
 const orb=(g,pos,d,m,n=22)=>{
  const o=mesh(g,new T.SphereGeometry(1,n,Math.ceil(n*.617)),m,pos)
  if(typeof d==='number')o.scale.setScalar(d);else o.scale.set(...d)
  return o
 }
 const axle=(g,pos,r,h,m,n=24,axis=Z,top=r)=>{
  const o=mesh(g,new T.CylinderGeometry(top,r,h,n),m,pos)
  o.quaternion.setFromUnitVectors(Y,axis)
  return o
 }
 const band=(g,pos,r,w,m,n=54,axis=Z)=>{
  const o=mesh(g,new T.TorusGeometry(r,w,10,n),m,pos)
  o.quaternion.setFromUnitVectors(Z,axis)
  return o
 }
 const rod=(g,from,to,r,m,n=12)=>{
  const a=v(from),b=v(to),dist=a.distanceTo(b)
  const mid=a.clone().lerp(b,.5).toArray()
  return axle(g,mid,r,dist,m,n,b.sub(a).normalize())
 }
 const cable=(g,pts,r,m,n=20)=>{
  const path=new T.CatmullRomCurve3(pts.map(v))
  return mesh(g,new T.TubeGeometry(path,n,r,8),m,[0,0,0])
 }
 const profile=(g,pos,coords,m,n=64,axis=Z)=>{
  const o=mesh(g,new T.LatheGeometry(coords.map(p=>new T.Vector2(...p)),n),m,pos)
  o.quaternion.setFromUnitVectors(Y,axis)
  return o
 }
 const plate=(g,points,depth,z,m,bevel=.016)=>{
  const shape=new T.Shape(points.map(p=>new T.Vector2(...p)))
  return mesh(g,new T.ExtrudeGeometry(shape,{depth,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel}),m,[0,0,z-depth/2])
 }
 const visor=(g,pos,r)=>{
  const [x,y,z]=pos
  axle(g,pos,r,.267*r,night,48)
  band(g,[x,y,z+.114*r],.882*r,.123*r,silver)
  band(g,[x,y,z+.201*r],.705*r,.061*r,brass)
  orb(g,[x,y,z+.121*r],[r*.699,r*.699,r*.41],glass,32)
  orb(g,[x,y,z+.296*r],[r*.483,r*.483,r*.266],outer,32)
  orb(g,[x-r*.19,y+r*.24,z+.527*r],[r*.126,r*.083,r*.027],light,14)
 }
 return {k,...materials,mesh,box,orb,axle,band,rod,cable,profile,plate,visor}
}

export {turn,v,Y,Z,clamp,circle,arc,front,rear,up,down,part,weld,pattern,fasteners,flange,studio}
