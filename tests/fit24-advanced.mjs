import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {advancedModels} from '../src/advanced-models.js'
import {studyParts} from '../src/lesson-parts.js'

const stats={},groups={}
const bounds=o=>new Box3().setFromObject(o,true)
const vertex=(o,i)=>new Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
function record(name,value){
 const row=stats[name]??={samples:0,min:Infinity,max:-Infinity}
 row.samples++
 row.min=Math.min(row.min,value)
 row.max=Math.max(row.max,value)
}
function scene(id,values,step,inspect){
 const k=makeKit(),nodes=[]
 k.glow=()=>{}
 try{
  advancedModels[id](k,values,step)
  k.root.traverse(o=>nodes.push(o))
  const parts=name=>nodes.filter(o=>o.userData.assembly?.name===name)
  const frame=t=>{
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
  }
  frame(0)
  const names=groups[id]??=new Set()
  for(const {name,note} of studyParts(k,{id})){
   assert(name&&note)
   names.add(name)
  }
  inspect(parts,frame,nodes)
 }finally{dispose(k.root)}
}

for(let step=0;step<4;step++){
 for(const a of [3,6])for(const angle of [30,50,90,120,150])scene('cosine',[a,angle],step,(parts,frame)=>{
  const [route,endpoint]=parts('可调航线')
  const [arc]=parts('夹角圆弧')
  const top=bounds(route).max.z
  record('angle arc',bounds(arc).min.z-top)
  record('route endpoint',bounds(endpoint).min.z-top)
  record('port',bounds(parts('出发港口')[0]).min.z-top)
  const overlay=step?bounds(parts('垂线与直角标')[0]):bounds(endpoint)
  if(step)record('perpendicular',overlay.min.z-bounds(endpoint).max.z)
  for(const t of [0,.12,.5,1,.12,0]){
   frame(t)
   record('route cursor',bounds(parts('描线光点')[0]).min.z-overlay.max.z)
  }
 })
 for(let b=-2;b<=2;b++)for(const d of [-1,1])scene('determinant',[b,d],step,(parts,frame)=>{
  const [board]=parts('向量坐标板')
  const slabs=board.children.filter(o=>o.geometry?.type==='BoxGeometry')
  const [base,panel,...rails]=slabs
  const feet=board.children.filter(o=>o.geometry?.parameters?.radiusTop===.101)
  assert.equal(rails.length,2)
  assert.equal(feet.length,4)
  record('coordinate panel',bounds(panel).min.y-bounds(base).max.y)
  for(const rail of rails){
   record('support rail',bounds(base).min.y-bounds(rail).max.y)
   for(const pad of feet.filter(o=>o.position.x===rail.position.x))record('foot',bounds(rail).min.y-bounds(pad).max.y)
  }
  const dot=bounds(parts('第二列向量端点')[0])
  const u=bounds(parts('第一列平移边')[0]),v=bounds(parts('第二列平移边')[0])
  const arrow=bounds(parts('第二列向量')[0])
  record('translated edges',u.min.y-v.max.y)
  record('vector body',arrow.min.y-u.max.y)
  record('vector marker',dot.min.y-bounds(parts('第一列向量')[0]).max.y)
  for(const t of [0,.25,.5,.75,1,.5,0]){
   frame(t)
   record('area cursor',bounds(parts('定向描边点')[0]).min.y-dot.max.y)
  }
 })
 for(const x of [-1.5,0,1])for(const y of [-1,0,1.5])scene('saddle',[x,y],step,parts=>{
  // Test every wire segment. The two white origin sections replace
  // ordinary grid lines, including when the selected point is off-axis.
  const lines=['等横坐标网线','等纵坐标网线'].map(name=>parts(name)[0])
  for(const [i,fixed] of [x,y].entries()){
   assert.equal(lines[i].geometry.attributes.position.count,96*(step===3&&fixed!==0?11:12))
  }
  let duplicates=0
  for(const line of lines)for(let i=0;i<line.geometry.attributes.position.count;i+=2){
   const a=vertex(line,i),b=vertex(line,i+1)
   for(const [axis,fixed] of [['x',x*1.28],['z',-y*1.28]]){
    if(a[axis]!==b[axis])continue
    if(Math.abs(a[axis]-fixed)<1e-6||step===3&&Math.abs(a[axis])<1e-6)duplicates++
   }
  }
  record('overdrawn sections',duplicates)
 })
 for(const n of [1,2,3])scene('crystal',[n],step,(parts,frame,nodes)=>{
  const atoms=parts('顶点原子')
  const edges=nodes.filter(o=>o.geometry?.type==='CylinderGeometry')
  const cells=[...new Set(edges.map(o=>o.parent))]
  assert.equal(edges.length,12*n)
  for(const t of [0,.002,.04,.25,.5,.75,.97,1,.002,0]){
   frame(t)
   // At a joined face one copy is hidden. During the first and last
   // millimetres of travel the two edge profiles must clear each other.
   for(let i=1;i<cells.length;i++){
    const facing=(parent,d)=>edges.filter(o=>o.parent===parent&&o.visible&&d*o.position.x>0)
    const left=facing(cells[i-1],1),right=facing(cells[i],-1)
    assert.equal(right.length,4)
    if(!step||!t||t===1){assert.equal(left.length,0);continue}
    assert.equal(left.length,4)
    for(const edge of left){
     const mate=right.find(o=>o.position.y===edge.position.y&&o.position.z===edge.position.z)
     record('opening seam',bounds(mate).min.x-bounds(edge).max.x)
    }
   }
   if(step===2)continue
   for(const edge of edges.filter(o=>o.visible)){
    const {height}=edge.geometry.parameters
    for(const d of [-1,1]){
     const end=new Vector3(0,d*height/2,0).applyMatrix4(edge.matrixWorld)
     const candidates=atoms.filter(o=>!step||o.parent===edge.parent)
     const nearest=candidates.reduce((a,b)=>a.getWorldPosition(new Vector3()).distanceTo(end)<
      b.getWorldPosition(new Vector3()).distanceTo(end)?a:b)
     const shell=nearest.children[0],normal=new Vector3(0,-d,0).transformDirection(edge.matrixWorld)
     // Compare the end cap to the nearest vertex of the actual sphere or
     // octant along the edge direction, including the shared whole atoms.
     let gap=-Infinity
     for(let i=0;i<shell.geometry.attributes.position.count;i++)
      gap=Math.max(gap,vertex(shell,i).sub(end).dot(normal))
     record('crystal edge',gap)
    }
   }
  }
 })
}
console.table(stats)
console.log(Object.fromEntries(Object.entries(groups).map(([id,set])=>[id,set.size])))
for(const name of ['coordinate panel','support rail','foot','overdrawn sections','crystal edge']){
 const {min,max}=stats[name]
 assert(Math.max(Math.abs(min),Math.abs(max))<1e-6,name)
}
for(const name of ['angle arc','port','route endpoint','perpendicular','route cursor','vector marker','area cursor'])
 assert(stats[name].min>.002,name)
for(const name of ['translated edges','vector body'])assert(stats[name].min>.001,name)
assert(stats['opening seam'].min>=-1e-6&&stats['opening seam'].max>.39)
for(const [id,name] of Object.entries({cosine:'终点标记环',determinant:'坐标板托梁',saddle:'截线跟踪环',crystal:'晶胞端面棱线'}))
 assert(groups[id].has(name),name)
