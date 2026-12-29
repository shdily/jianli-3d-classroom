import assert from 'node:assert/strict'
import {BackSide,Box3,Color,Matrix4,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {proofsModels} from '../src/proofs-models.js'
import {studyParts} from '../src/lesson-parts.js'
import {catalog} from '../src/library.js'

const stats={builds:0,frames:0,probes:0,maxOffset:0}
const near=(a,b)=>{
 stats.maxOffset=Math.max(stats.maxOffset,Math.abs(a-b))
 assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
}
const bounds=o=>new Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new Vector3())
const instance=(o,i)=>{
 const m=new Matrix4()
 o.getMatrixAt(i,m)
 return new Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(m.premultiply(o.matrixWorld))
}
function probe(mesh,x,y){
 const ray=new Raycaster(new Vector3(x,y,-2),new Vector3(0,0,1))
 assert(ray.intersectObject(mesh,false).length,mesh.userData.assembly.name)
 ray.set(new Vector3(x,y,2),new Vector3(0,0,-1))
 assert(!ray.intersectObject(mesh,false).length,'背面印迹从正面可见')
 stats.probes++
}
function run(id,args,s,verify){
 const k=makeKit(),course=catalog.find(c=>c.id===id)
 try{
  proofsModels[id](k,args,s)
  stats.builds++
  const seek=t=>{
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   stats.frames++
  }
  seek(.4)
  const print=[]
  k.root.traverseVisible(o=>{
   if(o.name==='distance-rear'||o.isInstancedMesh&&o.material.side===BackSide)print.push(o)
  })
  const parts=()=>studyParts(k,course).map(p=>p.name).sort()
  const withPrint=parts()
  print.forEach(o=>o.visible=false)
  assert.deepEqual(parts(),withPrint,'背面印迹改变了可选部件')
  print.forEach(o=>o.visible=true)
  verify(k,seek,print)
 }finally{dispose(k.root)}
}
for(let x=1;x<=4;x++)for(let y=1;y<=3;y++)for(let s=0;s<4;s++)run('pointdistance',[x,y],s,(k,seek,[back])=>{
 const mark=name=>back.children.find(o=>o.userData.assembly.name===name)
 const original=name=>k.root.children.find(o=>o.userData.assembly?.name===name)
 const grid=mark('坐标格线'),v=grid.geometry.attributes.position
 assert(bounds(back).max.z<bounds(original('单位方格板')).min.z)
 for(let i=0;i<v.count;i++){
  const p=grid.localToWorld(new Vector3().fromBufferAttribute(v,i))
  const q=original('坐标格线').localToWorld(new Vector3().fromBufferAttribute(original('坐标格线').geometry.attributes.position,i))
  near(p.x,q.x);near(p.y,q.y)
 }
 for(const name of ['横坐标轴','纵坐标轴','横向路段','竖向路段','转角直角标记','固定起点','可移动终点']){
  const a=bounds(mark(name)),b=bounds(original(name)),p=a.getCenter(new Vector3())
  probe(mark(name),p.x,p.y)
  if(name.startsWith('横')){near(a.min.x,b.min.x);near(a.max.x,b.max.x)}
  else if(name.startsWith('竖')||name.startsWith('纵')){near(a.min.y,b.min.y);near(a.max.y,b.max.y)}
  else{near(p.x,world(original(name)).x);near(p.y,world(original(name)).y)}
 }
 near(world(mark('横向路段')).z,k.rearZ)
 assert.equal(k.controls.size,1)
 for(const t of [0,.19,.51,.96,1,.19]){
  seek(t)
  const line='两点间的直线段',a=mark(line),b=original(line)
  if(!s){assert(!a);continue}
  assert.equal(a.visible,b.visible)
  if(!a.visible)continue
  for(const end of [-.5,.5]){
   const p=a.localToWorld(new Vector3(0,end,0)),q=b.localToWorld(new Vector3(0,end,0))
   near(p.x,q.x);near(p.y,q.y)
  }
  probe(a,a.position.x,a.position.y)
 }
})
for(const q of [.25,.5,.75])for(let n=2;n<=7;n++)for(let s=0;s<4;s++)run('geosum',[q,n],s,(k,seek,print)=>{
 const front=k.root.children.find(o=>o.isInstancedMesh&&o.count===51)
 const ticks=print.find(o=>o.count===51),stops=print.find(o=>o.count===3)
 assert.equal(k.controls.size,2*n+4)
 for(let i=0;i<51;i++){
  const a=instance(ticks,i),b=instance(front,i)
  near(a.min.x,b.min.x);near(a.max.y,b.max.y)
 }
 const knob=k.root.getObjectByName('ratio'),selected=instance(stops,4*q-1).getCenter(new Vector3())
 near(selected.x,world(knob).x);near(selected.z,k.labels.at(-1).rearZ)
 probe(stops,selected.x,selected.y)
 for(const t of [0,.12,.49,.79,1,.12]){
  seek(t)
  for(let row=0;row<=(s?1:0);row++){
   const bands=print.filter(o=>o.name==='series-rear-'+row)
   const tray=bands[0].parent.children.find(o=>o.userData.assembly===bands[0].userData.assembly&&o.isGroup)
   const rail=bounds(tray.children[1]),deck=bounds(tray.children[0])
   let j=0
   for(const batch of bands)for(let i=0;i<batch.count;i+=2){
    const bar=k.root.getObjectByName('q-'+row+'-'+j++),span=bounds(bar)
    near(batch.material.opacity,bar.material.opacity)
    const color=new Color()
    batch.getColorAt(i,color)
    for(const axis of ['r','g','b'])near(color[axis],bar.material.color[axis])
    for(const idx of [i,i+1]){
     const band=instance(batch,idx),p=band.getCenter(new Vector3())
     near(band.min.x,span.min.x);near(band.max.x,span.max.x)
     near(p.z,k.rearZ)
     assert(p.z<deck.min.z&&!band.intersectsBox(rail))
     assert(band.min.y>=deck.min.y&&band.max.y<=deck.max.y)
     probe(batch,p.x,p.y)
    }
   }
   assert.equal(j,n)
  }
 }
})
console.log('pointdistance / geosum rear',stats)
