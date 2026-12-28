import assert from 'node:assert/strict'
import * as T from 'three'
import {proofsModels} from '../src/proofs-models.js'
import {makeKit,dispose} from '../src/primitives.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const world=o=>o.getWorldPosition(new T.Vector3())
const box=o=>new T.Box3().setFromObject(o,true)
const local=o=>new T.Box3().setFromBufferAttribute(o.geometry.attributes.position)
let builds=0,frames=0,minBall=Infinity,minRuler=Infinity,minTip=Infinity
function test(id,v,s,check){
 const k=makeKit()
 proofsModels[id](k,v,s)
 const get=name=>k.root.getObjectByName(name)
 builds++
 let key
 for(const t of [0,.029,.091,.135,.21,.29,.4,.5,.604,.69,.78,.87,.932,1,.21]){
  k.ticks.forEach(f=>f(t))
  k.root.updateMatrixWorld(true)
  check(k,get,t)
  if(t===.21){
   const state=[]
   k.root.traverse(o=>state.push(o.visible,...o.matrixWorld.elements))
   if(key)assert.deepEqual(state,key)
   key=state
  }
  frames++
 }
 dispose(k.root)
}
for(let s=0;s<4;s++){
 for(let a=2;a<=5;a++)for(let b=1;b<=3;b++){
  test('binocube',[a,b],s,(k,get,t)=>{
   const blocks=Array.from({length:8},(_,i)=>get('cuboid-'+i))
   const solids=blocks.map(o=>box(o.children[0]))
   let total=0
   for(const [i,o] of blocks.entries()){
    const dims=solids[i].getSize(new T.Vector3()).toArray()
    const unit=2.947/(a+b)
    dims.forEach((d,j)=>near(d,unit*(i&(1<<j)?b:a)))
    total+=o.userData.volume
    for(let axis=0;axis<3;axis++){
     if(i&(1<<axis))continue
     const gap=solids[i|(1<<axis)].min.getComponent(axis)-solids[i].max.getComponent(axis)
     assert(gap>=-1e-6)
     if(!s&&!t||s===3&&t===1)near(gap,0)
    }
   }
   near(total,(a+b)**3)
   assert(box(blocks[0]).max.z<=solids[4].min.z+1e-6,'标记伸进相邻拼块')
   if(!s){
    const ruler=k.root.children.find(o=>o.children[0]?.userData.assembly?.name==='边长 a 段')
    const gap=solids[0].min.y-box(ruler).max.y
    assert(gap>.04)
    minRuler=Math.min(gap,minRuler)
    near(box(ruler).getSize(new T.Vector3()).x,2.947)
   }
  })
 }
 for(let n=4;n<=10;n++)test('polygonangles',[n],s,(k,get)=>{
  const sectors=Array.from({length:n-2},(_,i)=>get('sector-'+i))
  const frame=sectors[0].parent.children.find(o=>o.children[0]?.userData.assembly?.name==='扇面公共顶点')
  const z=box(frame).min.z
  for(const [i,o] of sectors.entries()){
   const [plate,l,r,stud]=o.children,top=box(plate).max.z
   assert(k.controls.has(stud))
   near(box(l).min.z,top)
   near(box(r).min.z,top)
   assert(box(stud).max.z<z)
   const pos=stud.geometry.attributes.position
   let distance=Infinity
   for(let p=0;p<pos.count;p++)distance=Math.min(distance,Math.abs(pos.getZ(p)))
   near(distance,top-o.position.z)
   if(!i)continue
   const [v,w]=o.userData.vertices
   const delta=o.position.clone().sub(sectors[i-1].position)
   const x=w[0]-v[0],y=w[1]-v[1]
   const gap=(x*delta.y-y*delta.x)/Math.hypot(x,y)
   assert(gap>=-1e-8,'三角形穿越分割边')
   minTip=Math.min(gap,minTip)
  }
 })
 for(let n=4;n<=8;n++)for(let r=1;r<=3;r++)test('pascalpath',[n,r],s,(k,get,t)=>{
  const links=k.root.children.filter(o=>o.isInstancedMesh)
  assert.equal(links.reduce((sum,o)=>sum+o.count,0),n*(n+1))
  const hub=get('pascal-0-0').children[0]
  for(const group of links){
   const m=new T.Matrix4()
   group.getMatrixAt(0,m)
   near(local(group).max.z+m.elements[14],box(hub).min.z)
  }
  const ball=k.root.children.find(o=>o.userData.assembly?.name==='选取顺序示例')
  const target=get('pascal-'+n+'-'+r)
  const [body,face,text]=target.children
  near(box(body).max.z,box(face).min.z)
  near(box(text).min.z-box(face).max.z,.001)
  near(target.userData.count,get('pascal-'+(n-1)+'-'+r).userData.count+get('pascal-'+(n-1)+'-'+(r-1)).userData.count)
  if(ball){
   const gap=box(ball).min.z-box(text).max.z
   assert(gap>.015)
   minBall=Math.min(minBall,gap)
   if(t===1)near(world(ball).setZ(0).distanceTo(world(target).setZ(0)),0)
  }
 })
}
console.log({builds,frames,minRuler,minTip,minBall})
