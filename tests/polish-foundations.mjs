import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {primaryModels} from '../src/foundations-primary.js'
import {middleModels} from '../src/foundations-middle.js'

const vec=(...p)=>new T.Vector3(...p)
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const bounds=o=>new T.Box3().setFromObject(o)
const brief=o=>o.userData.assembly?.name
let scenes=0,frames=0,passes=0,railGap=1,liftGap=1
function check(id,values,step,inspect){
 const k=makeKit(),nodes=[]
 ;(primaryModels[id]??middleModels[id])(k,values,step)
 k.root.traverse(o=>nodes.push(o))
 const find=s=>k.root.getObjectByName(s)
 const light=nodes.find(o=>brief(o)?.endsWith('光点'))
 function update(t){
  for(const f of k.ticks)f(t)
  k.root.updateMatrixWorld(true)
  if(light.visible){
   const ray=new T.Raycaster(light.position.clone().setZ(3),vec(0,0,-1))
   const hit=ray.intersectObject(k.root,true).find(h=>h.object.isMesh&&h.object.visible)
   assert.equal(hit.object.uuid,light.uuid,id+' 光点被遮挡 '+values+' @ '+t)
   passes++
  }
  frames++
 }
 const pose=()=>nodes.map(x=>x.matrixWorld.toArray().concat(x.visible))
 try{
  update(0)
  const initial=pose()
  inspect({k,find,nodes,light,update})
  update(1)
  const final=pose()
  update(0);assert.deepEqual(pose(),initial)
  update(1);assert.deepEqual(pose(),final)
  scenes++
 }finally{dispose(k.root)}
}
for(const v of [[4,5,3],[8,2,1],[6,3,2],[4,2,1]])for(let s=0;s<4;s++){
 check('area',v,s,({k,find,light,update})=>{
  const [a,h,d]=v,wedge=find('triangle'),body=find('trapezoid')
  const base=find('base-ruler'),rule=find('height-ruler'),handle=find('offset-handle')
  const [p,q,r]=wedge.userData.vertices,u=(q[0]-p[0])/d
  const board=bounds(body)
  near((r[1]-q[1])/u,h)
  assert.equal(k.controls.get(handle).project(q[0])[2],d)
  for(let t=0;t<=80;t++){
   update(t/80)
   const part=bounds(wedge)
   if(s===1){
    near(wedge.position.z,body.position.z)
    near(light.position.x,q[0])
    if(t===80)near(light.position.y,p[1])
   }
   if(s===2&&t/80>.12&&t/80<.873){
    assert(wedge.position.x>0&&wedge.position.x<a*u)
    const gap=part.min.z-board.max.z
    assert(gap>.1)
    liftGap=Math.min(liftGap,gap)
    assert(!part.intersectsBox(bounds(rule)))
    assert(!part.intersectsBox(bounds(handle)))
   }
  }
  if(s>=2){
   near(bounds(wedge).min.z,board.min.z)
   near(base.position.x,d*u)
   near(p[0]+wedge.position.x,body.userData.vertices[1][0])
   near(r[0]+wedge.position.x,body.userData.vertices[2][0])
  }
 })
}
for(const v of [[30,35],[50,65],[80,80],[80,35],[30,80]])for(let s=0;s<4;s++){
 check('triangle',v,s,({nodes,light,update})=>{
  const parts=nodes.filter(o=>o.name==='sector')
  const [a,b,c]=parts
  near(parts.reduce((sum,o)=>sum+o.userData.span,0),Math.PI)
  for(const part of parts){
   const plate=part.children[0].geometry
   plate.computeBoundingBox()
   near(plate.boundingBox.max.z-plate.boundingBox.min.z,.026)
   const points=plate.attributes.position
   for(let j=0;j<points.count;j++)assert(Math.hypot(points.getX(j),points.getY(j))>.1)
  }
  for(const t of [...Array.from({length:51},(_,j)=>j/50),1/3,2/3]){
   update(t)
   if(s===2&&t>.14&&t<.7){
    assert(bounds(a).max.z<bounds(b).min.z)
    assert(bounds(c).max.z<bounds(a).min.z)
   }
   if(s===2&&t>=.84||s===3){
    near(a.position.distanceTo(c.position),0)
    near(b.position.distanceTo(c.position),0)
    near(Math.hypot(light.position.x-c.position.x,light.position.y-c.position.y),c.userData.radius)
   }
  }
  if(s>=2){
   update(1)
   near(a.rotation.z+a.userData.span,c.userData.start)
   near(c.userData.start+c.userData.span,2*Math.PI-b.userData.span)
  }
 })
}
for(let sum=4;sum<=8;sum++)for(const diff of [-2,0,2])for(let s=0;s<4;s++){
 check('system',[sum,diff],s,({k,find,light,update})=>{
  const {origin,s:scale}=find('plotter').userData
  const first=find('sum'),second=find('difference')
  if(s){
   const pin=find('intersection'),control=k.controls.get(pin)
   assert.deepEqual(control.project(...pin.position.toArray()),{0:sum,1:diff})
   const dial=bounds(pin)
   assert(dial.min.z>bounds(second.children[0]).max.z+.007)
   assert(dial.max.z<bounds(light).min.z-.007)
   for(const j of [0,1]){
    const [a,b]=[first,second].map(g=>g.children[j])
    const gap=Math.abs(a.position.z-b.position.z)-a.geometry.parameters.radiusTop-b.geometry.parameters.radiusTop
    assert(gap>.007)
    railGap=Math.min(railGap,gap)
   }
  }
  for(let j=0;j<=24;j++){
   update(j/24)
   const x=(light.position.x-origin[0])/scale,y=(light.position.y-origin[1])/scale
   if(s===0)near(x+y,sum)
   if(s===1)near(x-y,diff)
   if(s===2)near(x,(sum+diff)/2)
   if(s===3)near(y,(sum-diff)/2)
   if(s>=2&&j===0){near(x+y,sum);near(x-y,diff)}
   if(j===12&&s>=2)near(s===2?y:x,0)
  }
 })
}
console.log({scenes,frames,passes,railGap,liftGap})
