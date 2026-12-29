import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {proofsModels} from '../src/proofs-models.js'

const box=o=>new Box3().setFromObject(o,true)
const error={cavsphere:0,binocube:0,focalparabola:0}
let builds=0,frames=0,tickReveal=Infinity,footGap=Infinity,trailGap=Infinity
function run(id,args,s,check){
 const k=makeKit()
 try{
  proofsModels[id](k,args,s)
  builds++
  const parts=new Map()
  k.root.traverse(o=>{
   const name=o.userData.assembly?.name
   if(!name)return
   if(!parts.has(name))parts.set(name,[])
   parts.get(name).push(o)
  })
  const get=(name,i=0)=>parts.get(name)?.[i]??k.root.getObjectByName(name)
  const seek=t=>{
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   frames++
  }
  const near=(a,b)=>{error[id]=Math.max(error[id],Math.abs(a-b))}
  seek(0)
  check({get,near,seek})
 }finally{dispose(k.root)}
}

for(let r=2;r<=5;r++)for(let f=0;f<=100;f+=10)for(let s=0;s<4;s++){
 run('cavsphere',[r,f],s,({get,near})=>{
  const marks=get('高度等分刻度'),rail=get('截面高度尺'),mast=box(rail)
  const handle=get('section-height'),back=box(handle.children[0])
  const pin=box(handle.children.find(o=>o.geometry?.type==='CylinderGeometry'&&o.position.z<-.05))
  const support=get('等高对照底座').children.find(o=>o.geometry?.type==='CylinderGeometry'&&o.position.x===0)
  assert.equal(marks.count,11)
  near(box(support).max.y,mast.min.y)
  for(let i=0;i<marks.count;i++){
   const m=new Matrix4()
   marks.getMatrixAt(i,m)
   const bounds=new Box3().setFromBufferAttribute(marks.geometry.attributes.position).applyMatrix4(m.premultiply(marks.matrixWorld))
   const y=bounds.getCenter(new Vector3()).y
   near(y,mast.min.y+(mast.max.y-mast.min.y)*i/10)
   near(bounds.min.z,mast.max.z)
   if(!i){
    // Probe the widest part of the tapered foot behind the zero mark.
    const ray=new Raycaster(new Vector3(0,bounds.min.y,1),new Vector3(0,0,-1))
    footGap=Math.min(footGap,bounds.min.z-ray.intersectObject(support)[0].point.z)
   }
   if(i!==f/10)continue
   near(y,box(get('hemisphere-slice')).min.y)
   near(y,box(get('cylinder-slice')).min.y)
   near(y,pin.getCenter(new Vector3()).y)
   assert(pin.min.y>bounds.min.y&&pin.max.y<bounds.max.y)
   near(pin.min.z,bounds.max.z)
   near(pin.max.z,back.min.z)
   tickReveal=Math.min(tickReveal,back.min.x-bounds.min.x,bounds.max.x-back.max.x)
  }
 })
}

for(let a=2;a<=5;a++)for(let b=1;b<=3;b++){
 let previous
 for(let s=0;s<4;s++)run('binocube',[a,b],s,({get,near,seek})=>{
  const blocks=Array.from({length:8},(_,i)=>get('cuboid-'+i).children[0])
  const centres=()=>blocks.map(o=>o.getWorldPosition(new Vector3()))
  if(previous)centres().forEach((c,i)=>near(c.distanceTo(previous[i]),0))
  if(!s)for(const t of [0,.08,.36,.5,.94,1,.18]){
   seek(t)
   for(const [i,name] of ['边长 a 段','边长 b 段'].entries()){
    const bar=box(get(name).children[0]),block=box(blocks[4+i])
    near(bar.min.x,block.min.x)
    near(bar.max.x,block.max.x)
    near(bar.getCenter(new Vector3()).z,block.max.z)
    assert(block.min.y-box(get(name)).max.y>.04)
   }
  }
  seek(1)
  previous=centres()
 })
}

for(let p=1;p<=3;p++)for(let x=-4;x<=4;x++)for(let s=0;s<4;s++){
 run('focalparabola',[p,x],s,({get,near,seek})=>{
  const a=box(get('to-focus')),b=box(get('to-line')),point=get('parabola-point')
  near(box(get('焦点 F').children[0]).min.z,a.max.z)
  near(box(point.children[0]).min.z,b.max.z)
  near(a.max.z,b.max.z)
  const [base,top,elbow,post]=[0,1,2,3].map(i=>box(get('垂足直角标记',i)))
  near(base.min.z,b.max.z)
  near(base.max.z,top.min.z)
  near(elbow.min.z,b.max.z)
  near(post.min.z,box(get('准线')).max.z)
  near(post.max.z,elbow.min.z)
  if(s===3){
   // The moving stud and the control share XY once per sweep.
   seek((x+4)/8)
   const dot=get('轨迹演示点')
   near(dot.position.x,point.position.x)
   near(dot.position.y,point.position.y)
   trailGap=Math.min(trailGap,box(dot).min.z-box(point).max.z)
  }
 })
}
console.log({builds,frames,error,tickReveal,footGap,trailGap})
for(const [id,value] of Object.entries(error))assert(value<2e-7,id+' mating surfaces')
assert(tickReveal>.03&&footGap>.001&&trailGap>.015)
