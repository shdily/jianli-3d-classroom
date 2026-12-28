import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {computingModels} from '../src/computing-models.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o)
const seat=(o,i=0)=>{
 const m=new T.Matrix4()
 o.getMatrixAt(i,m)
 o.geometry.computeBoundingBox()
 return o.geometry.boundingBox.clone().applyMatrix4(m.premultiply(o.matrixWorld))
}
const bridge=(lower,joint,upper)=>{
 near(lower.max.y,joint.min.y)
 near(joint.max.y,upper.min.y)
}
let frames=0,wire=Infinity,pointer=Infinity,travel=Infinity
function check(id,v,inspect){
 const k=makeKit()
 k.glow=()=>{}
 try{
  computingModels[id](k,v,v[0]%4)
  const {root}=k
  root.updateMatrixWorld(true)
  const name=s=>root.getObjectByName(s)
  const part=s=>root.children.find(o=>o.userData.assembly?.name===s)
  root.traverse(o=>{
   if(!o.isMesh)return
   let p=o
   while(p&&!p.userData.assembly)p=p.parent
   assert(p?.userData.assembly.note,id+' '+o.name)
  })
  const tick=inspect({k,root,name,part})
  for(let f=0;f<=32;f++){
   k.ticks.forEach(fn=>fn(f/32))
   root.updateMatrixWorld(true)
   tick(f/32)
   frames++
  }
 }finally{dispose(k.root)}
}

for(let code=0;code<64;code++){
 const v=[code>>4,(code>>2)&3,code&3]
 check('pixel',v,({k,name,part})=>{
  const panel=name('rgb-pixel'),rim=name('pixel-bezel'),slide=name('pixel-slide')
  const swatch=part('颜色对照台').children[2]
  assert.equal(panel.material.color.getHex(),v.reduce((n,b)=>n*256+b*85,0))
  assert(panel.material.color.equals(swatch.material.color)&&!swatch.material.toneMapped)
  const lines=[]
  for(const i of [0,1,2]){
   const col=name('channel-'+i),joints=col.getObjectByName('channel-seats')
   assert.equal(k.controls.get(col).value,(v[i]+1)%4)
   const items=col.children.filter(o=>o.isMesh&&!o.isInstancedMesh).map(box)
   const layers=[box(part('三色调节台').children[1]),...items]
   for(let j=0;j<5;j++)bridge(layers[j],seat(joints,j),layers[j+1])
   const path=part('红绿蓝'[i]+'色通道线').geometry.parameters.path
   near(path.getPoint(0).y,items.at(-1).max.y)
   near(path.getPoint(1).z,box(name('channel-port-'+i)).min.z)
   if(code===63)lines.push(path.getSpacedPoints(250))
  }
  for(const [i,line] of lines.entries())for(const other of lines.slice(i+1)){
   for(const a of line)for(const b of other)wire=Math.min(wire,a.distanceTo(b)-.088)
  }
  const front=x=>new T.Raycaster(new T.Vector3(1.82+x,0,2),new T.Vector3(0,0,-1)).intersectObject(rim,false)
  assert.equal(front(1.165).length,0)
  assert(front(1.2).length)
  return t=>{
   near(panel.position.z,.55+.022*Math.sin(t*2*Math.PI))
   near(box(slide).max.z,box(panel).min.z)
   near(box(slide).min.z,.415)
   travel=Math.min(travel,slide.scale.y)
  }
 })
}
for(let n=0;n<=5;n++)check('stack',[n],({name,part})=>{
 const left=box(part('栈底托台').children[1]),right=box(part('出栈记录台').children[1])
 let prev=left
 for(let i=1;i<=5-n;i++){
  const block=name('inside-'+i),body=box(block.children[0])
  if(i===1)bridge(left,seat(name('stack-seat')),body)
  else for(const j of [0,1])bridge(prev,seat(block.getObjectByName('stack-feet'),j),body)
  prev=body
 }
 for(let j=0;j<n;j++)bridge(right,seat(name('record-seats'),j),box(name('removed-'+(5-j)).children[0]))
 const ring=name('inside-'+(5-n))?.children.find(o=>o.userData.assembly?.name==='栈顶提示环')
 return ()=>{
  if(ring){
   near(ring.scale.y/ ring.scale.x,.73)
   assert(box(ring).min.y>prev.max.y&&box(ring).max.x<-2.1+.969-.064)
  }
  assert(box(part('记录引导点')).min.z>box(part('记录次序箭头')).max.z)
 }
})
for(let n=0;n<=10;n++)check('bubble',[n],({name,part})=>{
 const deck=box(part('排序队列台').children[1])
 let peak=-Infinity
 for(let h=1;h<=5;h++){
  const tower=name('tower-'+h),joints=tower.getObjectByName('tower-seats')
  const layers=[deck,box(tower.children[0]),...tower.children.filter(o=>o.name==='unit').map(box)]
  assert.equal(layers.length,h+2)
  for(let j=0;j<=h;j++)bridge(layers[j],seat(joints,j),layers[j+1])
  peak=Math.max(peak,layers.at(-1).max.y)
 }
 return ()=>{pointer=Math.min(pointer,box(part(n===10?'排序完成灯':'相邻比较指针')).min.y-peak)}
})
assert(wire>.18&&pointer>.09&&travel>.0079)
console.log('pixel stack bubble',{frames,wire,pointer,travel})
