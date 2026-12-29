import assert from 'node:assert/strict'
import {Box3,Vector3,Raycaster} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {proofsModels} from '../src/proofs-models.js'
import {studyParts} from '../src/lesson-parts.js'
import {catalog} from '../src/library.js'

const bounds=o=>new Box3().setFromObject(o,true)
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const stats={builds:0,frames:0,gridOpacity:0,pinOverlap:0,dividerOverlap:0,jointOverlap:0,minParts:{}}
function build(id,params,step,check){
 const k=makeKit()
 try{
  proofsModels[id](k,params,step)
  stats.builds++
  const seek=t=>{
   k.ticks.forEach(f=>f(t))
   k.root.updateMatrixWorld(true)
   stats.frames++
  }
  seek(.57)
  const sections=studyParts(k,catalog.find(c=>c.id===id))
  stats.minParts[id]=Math.min(stats.minParts[id]??Infinity,sections.length)
  assert(sections.every(p=>p.note&&/[一-龥]/.test(p.name)),id)
  const nodes=name=>sections.find(p=>p.name===name)?.nodes
  check(k,seek,nodes)
 }finally{dispose(k.root)}
}
function pin(o){
 const [base,rim,dome]=o.children
 near(bounds(base).max.z,bounds(rim).min.z)
 near(bounds(base).max.z,bounds(dome).min.z)
 stats.pinOverlap=Math.max(stats.pinOverlap,bounds(base).max.z-bounds(dome).min.z)
}
for(let x=1;x<=4;x++)for(let y=1;y<=3;y++)for(let s=0;s<4;s++)build('pointdistance',[x,y],s,(k,seek,nodes)=>{
 const end=k.root.getObjectByName('distance-point')
 pin(end)
 const [leg]=nodes('横向路段'),[upright]=nodes('竖向路段'),[p,q]=nodes('垂直符号')
 near(bounds(p).min.y,bounds(leg).max.y)
 near(bounds(q).max.x,bounds(upright).min.x)
 near(bounds(p).max.y,bounds(q).min.y)
 if(!s)return
 const [tile]=nodes('辅助直角三角形'),[route]=nodes('两点间的直线段')
 // Look straight through an interior grid line away from the axes and legs.
 const ray=new Raycaster(new Vector3(-1.49,-1.341,1),new Vector3(0,0,-1))
 ray.params.Line.threshold=1e-5
 assert(ray.intersectObject(tile,false).length)
 assert(ray.intersectObject(nodes('坐标格线')[0],false).length)
 assert(!tile.material.depthWrite)
 stats.gridOpacity=Math.max(stats.gridOpacity,tile.material.transparent?tile.material.opacity:1)
 for(const t of [0,.176,.5,1,.25]){
  seek(t)
  if(!route.visible)continue
  const [a,b]=[-.5,.5].map(y=>route.localToWorld(new Vector3(0,y,0)))
  near(a.x,-2.235);near(a.y,-1.49)
  const f=s===1?t*t*(3-2*t):1
  near(b.x,a.x+(end.position.x-a.x)*f);near(b.y,a.y+(end.position.y-a.y)*f)
 }
})
for(const q of [.25,.5,.75])for(let n=2;n<=7;n++)for(let s=0;s<4;s++)build('geosum',[q,n],s,(k,seek,nodes)=>{
 const get=name=>k.root.getObjectByName(name)
 pin(get('ratio'))
 const [ruler]=nodes('长度对照尺'),[ticks]=nodes('对照尺刻度')
 assert.equal(ticks.count,51)
 near(bounds(ruler).max.z,bounds(ticks).min.z)
 for(const stop of nodes('公比档位')){
  near(bounds(stop).min.z,bounds(nodes('公比调节尺')[0]).max.z)
  near(bounds(stop).max.z,bounds(get('ratio')).min.z)
 }
 for(const t of [0,.19,.66,1,.19]){
  seek(t)
  for(let row=0;row<=(s?1:0);row++)for(let j=0;j<n;j++){
   const box=bounds(get('q-'+row+'-'+j))
   if(j)near(box.min.x,bounds(get('q-'+row+'-'+(j-1))).max.x)
   if(row&&(s>=2||t===1)&&j<n-1){
    const other=bounds(get('q-0-'+(j+1)))
    near(box.min.x,other.min.x);near(box.max.x,other.max.x)
   }
  }
 }
 if(s>=2){
  const lines=nodes('同幂对齐线')
  assert.equal(lines.length,n)
  const parts=[...nodes('下排对应项'),...nodes('下排末项 qⁿ')]
  for(const [i,line] of lines.entries()){
   const bar=parts[2*i],divider=parts[2*i+1]
   near(bounds(bar).min.x,line.getWorldPosition(new Vector3()).x)
   near(bounds(divider).max.y,bounds(line).min.y)
   near(bounds(bar).max.z,bounds(divider).min.z)
   stats.dividerOverlap=Math.max(stats.dividerOverlap,bounds(divider).max.y-bounds(line).min.y)
  }
 }
})
function support(o,axis){
 const verts=o.geometry.attributes.position,p=new Vector3()
 let m=-Infinity
 for(let i=0;i<verts.count;i++)m=Math.max(m,p.fromBufferAttribute(verts,i).applyMatrix4(o.matrixWorld).dot(axis))
 return m
}
for(let a=15;a<=75;a+=15)for(let b=15;b<=75;b+=15)for(let s=0;s<4;s++)build('trigsum',[a,b],s,(k,seek,nodes)=>{
 pin(k.root.getObjectByName('rotate-alpha'))
 const behind=(back,front)=>assert(Math.max(...nodes(back).map(o=>bounds(o).max.z))<Math.min(...nodes(front).map(o=>bounds(o).min.z)))
 behind('原横坐标轴','原纵坐标轴');behind('原纵坐标轴','单位圆上半弧')
 if(!s)return
 const deg=Math.PI/180,u=new Vector3(Math.cos(a*deg),Math.sin(a*deg),0)
 const [first]=nodes('沿 u 的分量'),[second]=nodes('沿 v 的分量'),[arm]=nodes('合角终边')
 const [joint]=nodes('垂直分解点'),v=new Vector3(-u.y,u.x,0)
 const [vertical,horizontal]=nodes('分量直角标记')
 const contact=(left,right,axis)=>near(support(left,axis),-support(right,axis.clone().negate()))
 contact(first,joint,u);contact(joint,second,v)
 contact(first,vertical,v);contact(horizontal,second,u);contact(vertical,horizontal,v)
 if(s>=2){
  behind('追加转角 β','投影辅助线')
  behind('投影辅助线','单位向量 u')
  behind('单位向量 u','沿 u 的分量')
 }
 stats.jointOverlap=Math.max(stats.jointOverlap,support(first,u)+support(second,u.clone().negate()))
 for(const t of [0,.24,.47,.91,1,.47]){
  seek(t)
  behind('垂直分解点','合角终边')
  const p=arm.localToWorld(new Vector3(0,.5,0)).sub(arm.parent.getWorldPosition(new Vector3()))
  const angle=deg*(a+b*(s===1?t*t*(3-2*t):1))
  near(p.x,1.766*Math.cos(angle));near(p.y,1.766*Math.sin(angle))
 }
})
console.log('pointdistance / geosum / trigsum',stats)
assert(stats.minParts.pointdistance>=10&&stats.minParts.geosum>=10&&stats.minParts.trigsum>=9)
assert(stats.gridOpacity<.6)
for(const key of ['pinOverlap','dividerOverlap','jointOverlap'])near(stats[key],0)
