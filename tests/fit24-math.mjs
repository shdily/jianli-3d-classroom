// node tests/fit24-math.mjs
import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {mathModels} from '../src/math-models.js'
import {studyParts} from '../src/lesson-parts.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const vertex=(o,i)=>new Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
const bounds=o=>new Box3().setFromObject(o,true)
const local=o=>{if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();return o.geometry.boundingBox}
const stats={fraction:0,line:0,parabola:0,strokes:0,mitres:0,trayGap:Infinity,axisGap:Infinity,cursorGap:Infinity}

function inspect(id,v,step,check){
 const k=makeKit()
 mathModels[id](k,v,step)
 const frame=t=>{k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true);stats[id]++}
 frame(0)
 const parts=studyParts(k,{id})
 assert(parts.every(p=>p.note?.length>8&&/[一-龥]/.test(p.name)))
 const get=name=>parts.find(p=>p.name===name)?.nodes??[]
 try{check(k,get,frame)}finally{dispose(k.root)}
}

for(let n=2;n<=12;n++)for(const count of new Set([1,Math.ceil(n/2),n]))for(let step=0;step<4;step++){
 inspect('fraction',[n,count],step,(k,get,frame)=>{
  const tray=bounds(get('等分圆托盘')[0]),rim=bounds(get('分母调节外圈')[0])
  near(tray.max.y,rim.max.y)
  near(tray.max.y,bounds(get('数份起点')[0]).min.y)
  assert.equal(get('已取份数标记').length,count)
  assert.equal(get('剩余份数标记').length,n-count)
  const contours=get('扇片分界线')
  assert.equal(contours.length,n)
  for(const t of [0,.25,.5,.875,.95,.99,.999,1,.5,0]){
   frame(t)
   for(const [i,outline] of contours.entries()){
    const [piece]=get('第 '+(i+1)+' 份'),g=piece.parent
    assert.equal(k.controls.get(g).value,i+1)
    const edge=local(outline).clone().applyMatrix4(outline.matrixWorld)
    const body=local(piece).clone().applyMatrix4(piece.matrixWorld)
    const dot=local(g.children[2]).clone().applyMatrix4(g.children[2].matrixWorld)
    near(body.max.y,dot.min.y)
    near(edge.max.y-body.max.y,.002)
    const gap=edge.min.y-tray.max.y
    stats.trayGap=Math.min(stats.trayGap,gap)
    assert(gap>=-1e-6)
    if(i<count&&(step===2||step===3&&t<1))assert(gap>0)
    else near(gap,0)
   }
  }
 })
}

function checkCorner(get,a,b){
 const [run]=get('横坐标变化量'),[rise]=get('纵坐标变化量'),[face]=get('斜率三角形')
 const seam=leg=>{
  const points=new Set()
  assert(bounds(leg).min.z>bounds(face).max.z)
  for(let i=0;i<leg.geometry.attributes.position.count;i++){
   const p=vertex(leg,i),side=p.x-.306+Math.sign(a)*(p.y-.306*b)
   assert((leg===run?side:-side)<1e-6,'overlapping legs')
   if(Math.abs(side)<1e-6)points.add(p.toArray().join(','))
  }
  return points
 }
 const ends=seam(run)
 assert.equal(ends.size,4)
 assert.deepEqual(ends,seam(rise));stats.mitres++
}

const ray=new Raycaster()
for(const id of ['line','parabola'])for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)for(let step=0;step<4;step++){
 if(id==='line'&&!a)continue
 inspect(id,[a,b],step,(k,get,frame)=>{
  if(id==='line'&&(step===1||step===3))checkCorner(get,a,b)
  const [cursor]=get('图像描点'),[board]=get('坐标方格板')
  const axes=[...get('横轴与刻度'),...get('纵轴与刻度')]
  const knobs=[],solid=[]
  k.root.traverse(o=>{
   if(!o.isMesh)return
   if(!o.material.transparent&&o!==board&&!axes.includes(o))solid.push(o)
   if(o.geometry.type!=='TorusGeometry')return
   const body=bounds(o.parent.children[0]),ring=bounds(o)
   near(ring.min.z,body.max.z)
   knobs.push({p:body.getCenter(new Vector3()),r:(body.max.x-body.min.x)/2,z:ring.max.z})
  })
  assert.equal(knobs.length,id==='line'?2:step===3?3:1)
  for(const o of axes.filter(o=>o.geometry.parameters?.radiusTop===0)){
   stats.axisGap=Math.min(stats.axisGap,bounds(o).min.z-bounds(board).max.z)
  }
  // From the lesson camera check each stroke against the actual meshes.
  // The cursor is at the endpoint closest to the numbered lower margin.
  frame(a<0?1:0)
  const [yaw,pitch]=k.pose,cam=new Vector3(Math.sin(yaw)*Math.cos(pitch),
   Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(14.7)
  for(const o of axes.filter(o=>o.isMesh&&o.geometry.type==='BufferGeometry'&&o.material.color.getHexString()==='fff4d6')){
   for(let i=0;i<o.geometry.attributes.position.count;i+=6){
    const mid=vertex(o,i).lerp(vertex(o,i+2),.5)
    ray.set(cam,mid.sub(cam).normalize())
    assert.equal(ray.intersectObjects(solid,false).length,0,'covered numeral')
    stats.strokes++
   }
  }
  // For each grip either its XY footprint or its actual Z extent must
  // be clear of the moving sphere, even while passing through a key point.
  for(let i=0;i<=100;i++){
   frame(i/100)
   assert(cursor.visible)
   const {x,y}=cursor.position,sphere=local(cursor).clone().applyMatrix4(cursor.matrixWorld)
   near(y/.306,id==='line'?a*x/.306+b:(x/.306-a)**2+b)
   for(const grip of knobs){
    const side=Math.hypot(x-grip.p.x,y-grip.p.y)-grip.r-(sphere.max.x-x)
    stats.cursorGap=Math.min(stats.cursorGap,Math.max(side,sphere.min.z-grip.z))
   }
  }
 })
}
assert(stats.axisGap>0&&stats.axisGap<.01)
assert(stats.cursorGap>.001&&stats.strokes>33000)
console.log('fraction line parabola',stats)
