import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {academyModels} from '../src/academy-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'

const restore=geometryCanvas(),v=(...p)=>new Vector3(...p)
const meshes=o=>{
 const result=[]
 o.traverse(n=>{if(n.isMesh)result.push(n)})
 return result
}
function vertices(o){
 const p=o.geometry.attributes.position
 return Array.from({length:p.count},(_,i)=>v().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld))
}
const bounds=o=>new Box3().setFromPoints(vertices(o))
const box=o=>meshes(o).reduce((result,node)=>result.union(bounds(node)),new Box3())
const centre=o=>o.getWorldPosition(v())
let scenes=0,frames=0,maxError=0,minLayer=Infinity,minFloor=Infinity
function near(a,b){
 const d=Math.abs(a-b)
 maxError=Math.max(maxError,d)
 assert(d<1e-6,a+' ≠ '+b)
}
function scene(id,values,step,inspect){
 const k=makeKit()
 try{
  academyModels[id](k,values,step)
  const tick=t=>{k.ticks.forEach(fn=>fn(t));k.root.updateMatrixWorld(true)}
  tick(.37)
  const parts=studyParts(k,{id})
  const group=name=>{
   const item=parts.find(o=>o.name===name)
   assert(item?.nodes.length&&item.note,name)
   return item.nodes
  }
  const check=inspect(group,k)
  for(const t of [0,.001,.125,.25,.501,.75,.999,1,.37,0]){
   tick(t);check(t);frames++
  }
  scenes++
 }finally{dispose(k.root)}
}
try{
 for(let i=-4;i<=4;i++)for(let lambda=0;lambda<=4;lambda++){
  const b=i/2,x=2+b,y=1+2*b
  const s=1.76/Math.max(2,Math.abs(x),Math.abs(y),Math.abs(lambda*b),lambda)
  scene('eigen',[b,lambda],(i+lambda+4)%4,(parts,k)=>{
   const handle=parts('原向量终点')[0].parent,ring=parts('候选终点环')[0]
   const layers=[bounds(parts('第一分量轴')[0]),box(handle),box(parts('变换结果 Av')[0].parent),bounds(ring)]
   if(x!==lambda||y!==lambda*b){
    const line=parts('两终点的偏差')[0],p=centre(line)
    near(p.x,s*(x+lambda)/2);near(p.y,s*(y+lambda*b)/2)
    layers.push(bounds(line))
   }
   if(lambda)layers.push(box(parts('候选向量 λv')[0].parent))
   const dot=parts('变换前后对照点')[0]
   layers.push(bounds(dot))
   for(let j=1;j<layers.length;j++){
    const clear=layers[j].min.z-layers[j-1].max.z
    minLayer=Math.min(minLayer,clear)
    assert(clear>0,'overlapping vector markers '+[b,lambda,j,clear])
   }
   near(centre(ring).x,lambda*s);near(centre(ring).y,lambda*b*s)
   const drag=k.controls.get(handle).project
   near(drag(s,b*s)[0],b);near(drag.planeZ,centre(handle).z)
   assert(new Raycaster(v(s,b*s,1),v(0,0,-1)).intersectObjects(meshes(handle),false).length)
   return t=>{
    const p=centre(dot)
    near(p.x,s*(1+t*(x-1)));near(p.y,s*(b+t*(y-b)))
   }
  })
 }
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
  scene('tangentplane',[i/2,j/2],(i+j+4)%4,parts=>{
   const [stem]=parts('竖直测量探针'),[grip,cap]=parts('探针握柄')
   const [rule,ticks]=parts('探针刻度尺'),[high]=parts('曲面取样点')
   const panel=bounds(rule),axis=bounds(stem)
   near(axis.max.y,bounds(grip).min.y)
   near(bounds(grip).max.y,bounds(cap).min.y)
   near(panel.max.x,axis.min.x)
   // Rays from opposite sides find both mating faces across the full width.
   for(const z of [-.008,0,.008]){
    const p=centre(rule);p.z+=z
    const left=new Raycaster(p,v(1,0,0)).intersectObject(stem)[0]
    const right=new Raycaster(centre(stem).add(v(0,.04,z)),v(-1,0,0)).intersectObject(rule)[0]
    near(left.point.x,right.point.x)
   }
   for(const p of vertices(ticks)){
    assert(p.x>panel.min.x&&p.x<panel.max.x&&p.y>panel.min.y&&p.y<panel.max.y)
    near(Math.abs(p.z-centre(rule).z),.0092)
   }
   return ()=>{
    near(bounds(stem).min.y,bounds(high).max.y)
    near(centre(stem).x,centre(high).x);near(centre(stem).z,centre(high).z)
   }
  })
 }
 for(let a=1;a<=5;a++)for(let b=1;b<=4;b++){
  scene('doubleint',[a,b],2,parts=>{
   const floor=bounds(parts('矩形底板')[0]).max.y
   const [base]=parts('移动截面框'),[bar]=parts('截面斜边')
   const [left]=parts('截面左立边'),[right]=parts('截面右立边')
   const rails=parts('屋顶边线').map(vertices),s=Math.min(4.33/a,3.46/b,1.37),h=3.14/(a+b)
   const roof=p=>floor+h*((a+b)/2+(p.x-p.z)/s)
   for(const name of ['起点三角形截面','终点梯形截面','左侧壁','右侧壁','底面单位网格'])parts(name)
   for(const [j,edge] of rails.entries()){
    const next=rails[(j+1)%4]
    const seam=[]
    for(const p of edge){
     minFloor=Math.min(minFloor,p.y-floor)
     const lift=p.y-roof(p)
     near(lift,lift>.025?.05:0)
     if(next.some(q=>p.distanceTo(q)<1e-6)&&!seam.some(q=>p.distanceTo(q)<1e-6))seam.push(p)
    }
    assert.equal(seam.length,4,'mitred roof corner')
   }
   for(const post of parts('角点高度线'))for(const p of vertices(post))near(p.y,p.y>floor+.001?roof(p):floor)
   return t=>{
    const bottom=bounds(base),top=bounds(bar)
    near(bottom.min.y,floor);near(centre(bar).z,s*b*(.5-t))
    assert(top.min.y>bottom.max.y)
    for(const p of vertices(bar)){
     const lift=p.y-roof(p)
     near(lift,lift>.066?.082:.05)
    }
    for(const post of [left,right]){
     const end=bounds(post)
     near(end.min.y,floor)
     near(post===left?end.max.x:end.min.x,post===left?top.min.x:top.max.x)
     // Each moving upright shares both upper corners with the crossbar.
     const points=vertices(post)
     for(const z of [end.min.z,end.max.z]){
      const x=post===left?end.max.x:end.min.x
      const p=v(x,0,z);p.y=roof(p)+.082
      for(const set of [points,vertices(bar)])near(Math.min(...set.map(q=>p.distanceTo(q))),0)
     }
    }
   }
  })
 }
 assert(minFloor>=-1e-6)
 console.log('eigen / tangentplane / doubleint',{scenes,frames,minLayer,minFloor,maxError})
}finally{restore()}
