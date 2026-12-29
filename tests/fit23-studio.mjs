import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {studioModels} from '../src/studio-models.js'

const box=o=>new Box3().setFromObject(o,true)
const point=o=>o.getWorldPosition(new Vector3())
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const gap={countBall:Infinity,pip:Infinity,guide:Infinity,finder:Infinity}
const record=(key,x)=>{gap[key]=Math.min(gap[key],x)}
const parts=(group,key)=>group.children.filter(o=>o.userData.assembly?.name===key)
function instances(mesh,space=mesh.matrixWorld){
 mesh.geometry.computeBoundingBox()
 return Array.from({length:mesh.count},(_,i)=>{
  const m=new Matrix4()
  mesh.getMatrixAt(i,m)
  return mesh.geometry.boundingBox.clone().applyMatrix4(m.premultiply(space))
 })
}
let frames=0,pairs=0
function check(id,values,step,inspect){
 const k=makeKit()
 try{
  studioModels[id](k,values,step)
  const sample=t=>{
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   frames++
  }
  sample(0)
  inspect(k.root,sample,key=>k.root.getObjectByName(key))
 }finally{dispose(k.root)}
}

for(let n=2;n<=12;n++)for(const step of [0,3])check('chance',[n],step,(root,sample,get)=>{
 const arm=get('dice-arm'),shelf=get('dice-shelf'),plaque=arm.parent
 const rib=instances(get('result-back').parent.children.find(o=>o.isInstancedMesh)).at(-1)
 near(box(arm).max.z,rib.min.z)
 assert(box(arm).min.x<rib.min.x&&box(arm).max.x>rib.max.x)
 const supports=instances(plaque.children.find(o=>o.isInstancedMesh))
 for(const [i,support] of supports.entries()){
  if(i%2){
   near(support.min.y,box(arm).max.y)
   near(support.max.y,box(shelf).min.y)
  }else{
   near(support.min.z,box(arm).max.z)
   near(support.max.z,box(plaque.children[0]).min.z)
  }
 }
 const stands=plaque.getObjectsByProperty('name','dice-stand')
 const examples=root.getObjectsByProperty('name','example')
 assert.equal(stands.length,2)
 for(const [j,example] of examples.entries()){
  sample((j+.5)/examples.length)
  assert(example.visible)
  pairs++
  for(const [i,die] of example.children.entries()){
   const stand=stands[i],shell=die.children[0]
   near(box(stand).min.y,box(shelf).max.y)
   const ray=new Raycaster(point(stand),new Vector3(0,1,0))
   const bottom=ray.intersectObject(shell)[0].point
   const top=new Raycaster(bottom.clone().add(new Vector3(0,.1,0)),new Vector3(0,-1,0))
   near(top.intersectObject(stand)[0].point.distanceTo(bottom),0)
   // In die coordinates every vertex of the flange must stay below the
   // solid, and the whole contact ring must lie on the inclined flat face.
   const transform=die.matrixWorld.clone().invert().multiply(stand.matrixWorld)
   shell.geometry.computeBoundingBox()
   const y=shell.geometry.boundingBox.min.y
   const p=new Vector3(),q=die.worldToLocal(bottom.clone()),attr=stand.geometry.attributes.position
   let radius=0,touches=0
   for(let m=0;m<attr.count;m++){
    p.fromBufferAttribute(attr,m).applyMatrix4(transform)
    assert(p.y<y+1e-6)
    if(Math.abs(p.y-y)<1e-6)touches++
    if(p.y>y-.025)radius=Math.max(radius,p.distanceTo(q))
   }
   assert(touches>=32&&radius>.05)
   const dots=die.getObjectsByProperty('name','pips')[3]
   const local=die.matrixWorld.clone().invert().multiply(dots.matrixWorld)
   for(const pip of instances(dots,local))record('pip',pip.distanceToPoint(q)-radius)
  }
 }
})

for(const values of [[1,1,1],[1,9,3],[9,9,9]])for(const step of [0,1])check('mean',values,step,(root,sample)=>{
 const [base,deck]=parts(root,'共用底座').map(box)
 near(base.max.y,deck.min.y)
 const plates=parts(root,'原层数牌'),ball=parts(root,'数层小球')[0]
 for(const plate of plates){
  const [key,badge]=plate.children
  near(box(key).min.y,deck.max.y)
  near(box(badge).min.z,base.max.z)
  assert(box(badge).min.y>base.min.y)
 }
 const posts=parts(root,'标尺立杆').map(box)
 for(const i of [0,3]){
  near(posts[i].min.y,deck.max.y)
  near(posts[i].max.y,posts[i+1].min.y)
  near(posts[i+1].max.y,posts[i+2].min.y)
 }
 const obstacles=[deck,...plates.flatMap(plate=>plate.children.slice(0,2).map(box))]
 for(let i=0;i<=60;i++){
  sample(i/60)
  for(const b of obstacles)record('countBall',b.distanceToPoint(point(ball))-ball.geometry.parameters.radius)
 }
})

for(const values of [[1,1],[7,5],[4,2]])for(const step of [0,1,2,3])check('grid',values,step,(root,sample,get)=>{
 const board=get('board'),pod=get('probe'),[base,face]=board.children.slice(0,2).map(box)
 near(base.max.z,face.min.z)
 const seats=instances(board.children.find(o=>o.isInstancedMesh))
 for(const [i,key] of ['列号键','行号键'].entries()){
  near(seats[i].min.z,face.max.z)
  for(const tab of parts(board,key))near(seats[i].max.z,box(tab).min.z)
 }
 for(const station of root.getObjectsByProperty('name','station')){
  const [panel,halo,pin]=station.children.map(box)
  near(panel.max.z,halo.min.z)
  near(panel.max.z,pin.min.z)
 }
 const [body,rear,vents,window]=pod.children.map(box)
 near(body.min.z,rear.max.z)
 near(vents.max.z,rear.min.z)
 near(window.min.z,body.max.z)
 for(const i of [4,9]){
  const [link,wing,lens,engine,nozzle]=pod.children.slice(i,i+5).map(box)
  near(i===4?body.min.x:body.max.x,i===4?link.max.x:link.min.x)
  near(i===4?link.min.x:link.max.x,i===4?wing.max.x:wing.min.x)
  near(window.max.z,lens.min.z)
  near(body.min.y,engine.max.y)
  near(engine.min.y,nozzle.max.y)
 }
 const guide=box(get('row-guide')||get('column-guide'))
 for(let i=0;i<=24;i++){
  sample(i/24)
  const bounds=box(pod)
  record('guide',bounds.min.z-guide.max.z)
  record('finder',box(get('finder')).min.z-bounds.max.z)
 }
})

assert.equal(pairs,72)
for(const [key,d] of Object.entries(gap))assert(Number.isFinite(d)&&d>.005,key+' clearance '+d)
console.log('studio seats and supports',{frames,pairs,gap})
