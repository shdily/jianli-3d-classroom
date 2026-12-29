import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {lab as string,stringMode} from '../src/free/string.js'
import {lab as wavebench,trace} from '../src/free/wavebench.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,e=1e-6)=>assert(Math.abs(a-b)<e,a+' ≠ '+b)
const box=o=>new Box3().setFromObject(o,true)
const front=new Vector3(0,0,-1)
const peak={string:0,wavebench:0}
let frames=0,contactError=0,contactTests=0,labels=0
function canvas(){
 const words=[]
 const ctx=new Proxy({words,fillText:t=>words.push(t)},{get:(o,key)=>o[key]??(()=>{})})
 return {getContext:()=>ctx}
}
globalThis.document={createElement:canvas}

function run(lab,values,fn){
 const {root,update,duration}=lab.create(values)
 const key=lab===string?'string':'wavebench'
 try{
  const get=n=>root.getObjectByName(n)
  const tick=f=>{
   update(f*(lab===string?2.4:duration))
   root.updateMatrixWorld(true)
   let draws=0
   root.traverseVisible(o=>{
    if(o.isMesh&&o.layers.isEnabled(0)&&o.geometry.drawRange.count)draws++
   })
   peak[key]=Math.max(peak[key],draws)
   frames++
  }
  tick(0)
  fn({get,tick,root})
 }finally{dispose(root)}
}

// The metallic link has different saddle cuts at its two ends. Shoot from
// inside the bar through the centroid of every end triangle to the actual
// sleeve or stud. Checking the bounding boxes would miss a flat cut.
function supports(joint){
 const link=joint.getObjectByName('滑环连杆'),g=link.geometry
 const other=joint.children.filter(o=>o!==link)
 const centre=joint.getWorldPosition(new Vector3()).x+.08
 const endCounts=[0,0]
 for(let i=0;i<g.index.count;i+=3){
  const vertices=[0,1,2].map(j=>new Vector3().fromBufferAttribute(g.attributes.position,g.index.getX(i+j)))
  const left=vertices.every(p=>p.x<.08)
  if(!left&&!vertices.every(p=>p.x>.08))continue
  const p=link.localToWorld(vertices[0].add(vertices[1]).add(vertices[2]).multiplyScalar(1/3))
  const origin=new Vector3(centre,p.y,p.z)
  const ray=new Raycaster(origin,new Vector3(left?-1:1,0,0))
  const hit=ray.intersectObjects(other)[0]
  assert(hit)
  const error=hit.point.distanceTo(p)
  contactError=Math.max(contactError,error)
  near(error,0,2e-7)
  endCounts[+left]++;contactTests++
 }
 assert(endCounts.every(n=>n>=16))
}

for(const end of [1,2,3])for(const speed of [0,5])for(const width of [0,3]){
 const values=[end,speed,width,4,8]
 run(wavebench,values,({get,tick,root})=>{
  const joint=get('右端标记'),probe=get('测点'),pen=get('记录点')
  const cord=get('绳形').geometry.attributes.position
  const history=get('位移记录').geometry
  const sheets=[]
  root.traverseVisible(o=>{if(o.layers.isEnabled(0)&&o.material?.map)sheets.push(o)})
  assert.equal(sheets.length,1)
  const sheet=sheets[0],uv=sheet.geometry.attributes.uv
  const words=sheet.material.map.image.getContext('2d').words
  assert.equal(words.length,58);assert.equal(uv.count,4*words.length)
  const rectangles=[]
  for(let i=0;i<uv.count;i+=4){
   const r=new Box3().setFromPoints([0,1,2,3].map(j=>new Vector3(uv.getX(i+j),uv.getY(i+j),0)))
   assert(r.min.x>0&&r.min.y>0&&r.max.x<1&&r.max.y<1)
   assert(rectangles.every(o=>!o.intersectsBox(r)))
   rectangles.push(r);labels++
  }
  for(const f of [0,.13,.47,.485,.49375,.5,.51,.54,1,.49375,0]){
   tick(f)
   const t=trace(values,f),jointPoint=joint.getWorldPosition(new Vector3())
   const endY=1.14+.072*t.y,top=cord.count-8
   near(jointPoint.y,endY)
   near((cord.getY(top)+cord.getY(top+4))/2,endY)
   near(cord.getX(top),jointPoint.x)
   near(probe.position.y,endY)
   const ray=new Raycaster(new Vector3(1.52,endY,1),front)
   assert(!ray.intersectObject(probe).length,'测点遮住右端')
   if(end!==3){
    assert(ray.intersectObject(joint).length)
    const seat=box(get('绳端承面'))
    near(seat.min.x,jointPoint.x)
    for(let i=top;i<cord.count;i++){
     assert(cord.getY(i)>seat.min.y&&cord.getY(i)<seat.max.y)
     assert(cord.getZ(i)>seat.min.z&&cord.getZ(i)<seat.max.z)
    }
   }
   if(end===2){
    near(cord.getY(top)-endY,.026)
    if(f===0||f===.5||f===.51)supports(joint)
   }
   const last=history.drawRange.count/48*8,ink=history.attributes.position
   near(ink.getX(last),pen.position.x)
   near((ink.getY(last)+ink.getY(last+4))/2,pen.position.y)
   near((pen.position.y+.78)/.06,(probe.position.y-1.14)/.072)
  }
 })
}

for(const length of [0,4])for(const mode of [0,2,5])for(const phase of [0,4,6]){
 const values=[length,3,5,mode,4,0,phase],q=stringMode(values)
 run(string,values,({get,tick,root})=>{
  const wire=get('振弦').geometry.attributes.position
  const ring=get('测点光圈')
  const caps=['左弦枕','张紧器'].map(get)
  for(const [i,jaw] of caps.entries()){
   const sign=i?1:-1,x=sign*q.L*2.6
   const indexRay=dx=>new Raycaster(new Vector3(x+sign*dx,-.537,1),front)
   near(indexRay(.002).intersectObject(jaw)[0].point.z,.352)
   assert(!indexRay(-.002).intersectObject(jaw).length)
   // Match all sixteen sleeve vertices to the moving string end ring.
   const shoulder=[]
   jaw.traverse(o=>{
    if(!o.isMesh||o.name==='夹弦套')return
    const p=o.geometry.attributes.position
    for(let j=0;j<p.count;j++){
     const v=o.localToWorld(new Vector3().fromBufferAttribute(p,j))
     if(Math.abs(v.x-x)<1e-6&&Math.abs(Math.hypot(v.y-.49,v.z)-.028)<1e-6)shoulder.push(v)
    }
   })
   assert(shoulder.length>=16)
   for(let j=0;j<16;j++){
    const v=new Vector3().fromBufferAttribute(wire,i*480*16+j)
    v.y+=.49
    near(Math.min(...shoulder.map(p=>p.distanceTo(v))),0)
   }
  }
  const batches=root.children.filter(o=>o.isInstancedMesh)
  assert(batches.some(o=>o.count===7))
  for(const f of [0,.125,.25,.5,.67,.75,1,2.125,0]){
   tick(f)
   const centre=new Vector3()
   for(let i=0;i<16;i++)centre.add(new Vector3().fromBufferAttribute(wire,40*16+i))
   centre.multiplyScalar(1/16)
   near(centre.x,ring.position.x)
   near(centre.y+.49,ring.position.y)
   near(centre.y,q.sample((f%1)/q.f).y*280)
   assert(box(ring).min.z>box(get('振弦')).max.z)
  }
 })
}
delete globalThis.document
assert(peak.wavebench<=45&&peak.string<=67)
console.log({frames,labels,peak,contactTests,contactError})
