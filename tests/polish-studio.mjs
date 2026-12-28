import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {studioModels} from '../src/studio-models.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const pos=o=>o.getWorldPosition(new Vector3())
const box=o=>new Box3().setFromObject(o,true)
const totals={split:0,mirror:0,signed:0}
let frames=0
function run(id,v,step,setup){
 const k=makeKit()
 studioModels[id](k,v,step)
 const tick=t=>{
  k.ticks.forEach(fn=>fn(t))
  k.root.updateMatrixWorld(true)
  frames++
 }
 tick(0)
 const check=setup(k,key=>k.root.getObjectByName(key),key=>k.root.getObjectsByProperty('name',key))
 const state=()=>{
  const rows=[]
  k.root.traverse(o=>rows.push([o.visible,o.material?.opacity,...o.matrixWorld.elements]))
  return rows
 }
 const initial=state()
 check(0)
 for(let j=1;j<=32;j++){tick(j/32);check(j/32)}
 tick(0)
 assert.deepEqual(state(),initial)
 totals[id]++
 dispose(k.root)
}

for(let n=0;n<=10;n++)for(const step of [0,1,2,3])run('split',[n],step,(k,get,all)=>{
 const stars=all('star'),rim=get('seat-lip').geometry.parameters
 assert.equal(stars.length,10)
 assert.equal(new Set(stars.map(o=>o.children[0].geometry)).size,1)
 const shell=stars[0].children[0].geometry.attributes.position
 for(let i=0;i<shell.count;i++)assert(Math.hypot(shell.getX(i),shell.getY(i))<rim.radius-rim.tube)
 const seats=stars.map(o=>{
  const {dir,index}=o.userData,find=name=>o.parent.children.filter(c=>c.name===name)[index]
  assert.equal(k.controls.get(o).value,n+dir)
  return {o,stem:find('star-stem'),base:box(find('star-seat')).max.z,lip:box(find('seat-lip')).max.z}
 })
 return t=>{
  for(const {o,stem,base,lip} of seats){
   const p=pos(o),s=pos(stem),shaft=box(stem)
   near(p.x,s.x);near(p.y,s.y)
   near(shaft.min.z,base);near(shaft.max.z,p.z)
   assert(box(o).min.z>lip)
   const active=step===0||step===3||(step===1?o.userData.dir<0:o.userData.dir>0)
   if(!active)near(p.z,.063)
   if(t===.5&&active&&[0,3].includes(step)&&o===stars[4])assert(p.z>.2)
  }
 }
})

for(let a=1;a<=4;a++)for(let b=1;b<=4;b++)for(const step of [1,3])run('mirror',[a,b],step,(k,get,all)=>{
 const [left,right]=all('wing'),[fixed,folding]=all('wing-sheet'),[l,r]=all('spot')
 assert.equal(fixed.geometry,folding.geometry)
 assert.equal(all('wing-print').length,8)
 assert(box(left).max.z<0&&box(left).max.x<1e-6)
 for(const wing of [left,right]){
  const paper=box(wing.getObjectByName('wing-sheet'))
  for(const print of wing.getObjectsByProperty('name','wing-print'))assert(box(print).max.z<paper.min.z)
 }
 if(step===1)for(const mark of [l,r]){
  const {sign,value}=mark.userData
  assert.deepEqual(k.controls.get(mark).project(pos(mark).x),{[sign<0?0:1]:value})
 }
 const vertex=new Vector3()
 return t=>{
  const p=pos(r)
  near(Math.hypot(p.x,p.z),b*.549)
  if(step===1){near(p.x,b*.549);return}
  // No point on the turning wing may enter the half of the space
  // occupied by the fixed wing, even during the edge-on transition.
  right.traverseVisible(o=>{
   if(!o.isMesh)return
   const attr=o.geometry.attributes.position
   for(let i=0;i<attr.count;i++){
    vertex.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld)
    assert(vertex.x>=-1e-6||vertex.z>=-1e-6)
   }
  })
  if(t===.5)assert(p.z>0)
  if(t===1){
   near(pos(l).distanceTo(p),Math.abs(a-b)*.549)
   near(box(fixed).min.x,box(folding).min.x)
   assert(box(right).min.z-box(left).max.z>.013)
  }
 }
})

for(let a=-4;a<=4;a++)for(let b=-5;b<=5;b++)for(const step of [2,3])run('signed',[a,b],step,(k,get,all)=>{
 const cursor=get('cursor'),sleeve=get('cursor-sleeve'),rod=get('slider-rod')
 const start=get('start'),dest=get('end'),arrow=get('displacement')
 assert(k.grounded);near(box(k.root).min.y,-1.3005)
 const bore=sleeve.geometry.parameters.points
 assert(Math.min(...bore.map(p=>p.x))>rod.geometry.parameters.radiusTop)
 const dashes=all('alignment-dash').map(box)
 assert.equal(dashes.length,b===0?5:10)
 assert.deepEqual(k.controls.get(cursor).project(dest.position.x),{1:b})
 return t=>{
  const p=pos(sleeve),travel=step===2?t*t*(3-2*t):1
  near(p.x,.39*(a+b*travel));near(p.y,pos(rod).y);near(p.z,pos(rod).z)
  const range=box(sleeve),body=box(cursor)
  assert(range.min.x> -3.6385&&range.max.x<3.6385)
  assert(body.min.y>box(start).max.y)
  for(const dash of dashes)assert(dash.max.z<body.min.z)
  if(!b){assert(!arrow);return}
  const [shaft,tip]=arrow.children
  const end=o=>o.geometry.parameters.height/2
  near(shaft.localToWorld(new Vector3(0,-end(shaft),0)).x,pos(start).x)
  const edge=tip.localToWorld(new Vector3(0,end(tip),0))
  near(edge.x,b>0?box(dest).min.x:box(dest).max.x)
  near(edge.y,pos(dest).y);near(edge.z,pos(dest).z)
 }
})
console.log('studio geometry passed',{totals,frames})
