import assert from 'node:assert/strict'
import * as T from 'three'
import {middleModels} from '../src/foundations-middle.js'
import {makeKit,dispose} from '../src/primitives.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-5,a+' ≠ '+b)
const vector=(...data)=>new T.Vector3(...data)
const down=vector(0,0,-1)
let models=0,frames=0,lifts=0
function run(id,args,step,check){
 const k=makeKit()
 try{
  middleModels[id](k,args,step)
  const nodes=[]
  k.root.traverse(o=>nodes.push(o))
  const named=s=>nodes.find(o=>o.name===s)
  const lights=nodes.filter(o=>o.userData.assembly?.name.endsWith('光点'))
  function frame(t){
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   for(const dot of lights){
    assert(dot.position.toArray().every(Number.isFinite))
    // The tracker must remain visible in front of every knob and moving tile.
    const ray=new T.Raycaster(dot.position.clone().setZ(3),down)
    assert.equal(ray.intersectObject(k.root,true)[0].object.uuid,dot.uuid,id+' '+args+' @ '+t)
   }
   frames++
  }
  frame(0)
  check({k,nodes,named,lights,frame})
  frame(1)
  models++
 }finally{dispose(k.root)}
}
function handle(k,object,index,expected){
 const ray=new T.Raycaster(object.position.clone().setZ(3),down)
 let hit=ray.intersectObjects([...k.controls.keys()],true)[0].object
 while(!k.controls.has(hit))hit=hit.parent
 assert.equal(hit.uuid,object.uuid)
 near(k.controls.get(hit).project(object.position.x,object.position.y)[index],expected)
}

for(const a of [2,4,6])for(const b of [2,3,5])for(const n of [1,2,3]){
 run('similar',[a,b,n],3,({k,frame,nodes,lights})=>{
  const tiles=nodes.filter(o=>o.name==='tile'),edges=new Set()
  assert.equal(tiles.length,n*n)
  assert(new Set(tiles.map(o=>o.children[0].geometry)).size<=2)
  for(const tile of tiles){
   const skin=tile.children[1].geometry
   skin.computeBoundingBox()
   near(skin.boundingBox.max.z-skin.boundingBox.min.z,.031)
   for(const rod of tile.children.slice(2)){
    const point=rod.getWorldPosition(vector()).toArray().map(v=>Math.round(v*10000)).join()
    assert(!edges.has(point),'重叠拼片边')
    edges.add(point)
   }
  }
  const start=lights.map(o=>o.position.clone())
  for(const [j,tile] of tiles.entries()){
   frame((j+.5)/tiles.length)
   near(tile.position.z,.139)
   near(lights[1].position.distanceTo(start[1]),n*lights[0].position.distanceTo(start[0]))
   lifts++
  }
 })
}
for(const area of [2,6,12])for(let x=1;x<=5;x++)for(const step of [0,1,2,3]){
 run('inverse',[area,x],step,({k,frame,named,lights})=>{
  const {origin,s}=named('plotter').userData
  handle(k,named('point'),1,x)
  const corner=named('rectangle')
  assert.equal(corner.children.length,8)
  assert(new T.Box3().setFromObject(named('plotter')).min.z<-.44)
  for(const t of [.25,.5,.75,Math.acos(1-(x-1)/2)/(Math.PI*2)]){
   frame(t)
   if(step>=2)for(const {position:p} of lights)near((p.x-origin[0])*(p.y-origin[1])/s**2,area)
   if(step===3){
    const mid=lights[0].position.clone().lerp(lights[1].position,.5)
    near(mid.x,origin[0]);near(mid.y,origin[1]);near(mid.z,.231)
   }
  }
 })
}
for(const r of [2,3,5])for(const angle of [0,40,90,175,260,345])for(let step=0;step<4;step++){
 run('tangent',[r,angle],step,({k,named,frame,lights})=>{
  const {P,Q,R,s}=named('disk').userData
  handle(k,named('contact'),1,angle)
  const rod=named('OP'),rim=named('circle')
  assert(rod.position.z-rod.geometry.parameters.radiusTop>rim.geometry.parameters.tube)
  const tip=rod.localToWorld(vector(0,rod.geometry.parameters.height/2,0))
  near(tip.x,P[0]);near(tip.y,P[1])
  if(step){
   const line=named('tangent'),along=vector(0,1,0).applyQuaternion(line.quaternion)
   near(along.dot(vector(...P)),0)
   near(tip.z,line.position.z)
  }
  for(const t of [.125,.25,.375,.5,.75]){
   frame(t)
   const p=lights[0].position
   if(step===1&&t===.25)near(Math.hypot(p.x,p.y),R)
   if(step===2&&t===.5)near(Math.hypot(p.x-Q[0],p.y-Q[1]),0)
   if(step===3&&t===.25)assert(Math.hypot(p.x,p.y)<R)
  }
  near(Math.hypot(Q[0]-P[0],Q[1]-P[1]),2*s)
 })
}
console.log('similar inverse tangent',{models,frames,lifts})
