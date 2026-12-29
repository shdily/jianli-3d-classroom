import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {lab as optics} from '../src/free/high.js'
import {lab as vernier,measure} from '../src/free/vernier.js'
import {dispose} from '../src/primitives.js'

// Record the legends and magnified ticks on the same canvas that is mapped
// to the moving scale. This also checks the atlas in its final world frame.
globalThis.document={createElement(){
 const labels=[],bars=[]
 return {labels,bars,getContext:()=>({
  scale(){},fillText:(...p)=>labels.push(p),fillRect:(...p)=>bars.push(p)
 })}
}}
const bounds=o=>new Box3().setFromObject(o,true)
const near=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' ≠ '+b)
const ray=new Raycaster()
ray.layers.enable(1)
function hits(o,p,d){
 ray.set(new Vector3(...p),new Vector3(...d))
 return ray.intersectObject(o,true)
}
let frames=0,joints=0,dots=0,overlays=0,labels=0,error=0,pulseError=0
function seated(a,b){
 near(a,b)
 joints++
 error=Math.max(error,Math.abs(a-b))
}
function run(lab,v,check){
 const {root,update,flush,duration}=lab.create(v)
 const frame=t=>{update(t);flush?.();root.updateMatrixWorld(true);frames++}
 const get=name=>root.getObjectByName(name)
 try{frame(0);check({root,frame,get,duration})}finally{dispose(root)}
}

for(const v of [[1,3,4,5,6,2,6],[2,0,0,5,0,6,0],[1,0,0,4,0,0,6],[2,1,2,1,2,1,2]]){
 run(optics,v,({root,get,frame})=>{
  for(const [i,p] of v.entries()){
   const station=get('station-'+i),x=station.position.x
   if(!(p>=3))continue
   const frameColor=p===6?'14283d':'285069'
   const rims=p===6?[[.893,'f5b858']]:[[.634,'b7d2df'],[.676,p===5?'a482ea':'2bbdb8']]
   // From inside, sample the underside of the wire. From outside, find
   // the actual flat of the bezel, not its outer bounding cylinder.
   for(const side of [-1,1])for(const [r,color] of rims)for(const q of [.13,.71,2.05,4.38]){
    const y=.48+r*Math.sin(q),z=r*Math.cos(q)
    const hit=(from,d,c)=>hits(station,[from,y,z],[d,0,0]).find(h=>h.object.material.color.getHexString()===c)
    const crest=hit(x,side,color),bezel=hit(x+side*.24,-side,frameColor)
    assert(crest&&bezel,'missing rim at station '+i)
    seated(crest.point.x,bezel.point.x)
   }
  }
  const pulses=[],batches=[]
  root.traverse(o=>{
   if(o.name==='pulse')pulses.push(o)
   if(o.isInstancedMesh&&o.material.color.getHexString()==='fff4c6')batches.push(o)
  })
  assert.equal(batches.length,1)
  const [batch]=batches,m=new Matrix4(),p=new Vector3()
  assert.equal(batch.count,pulses.length)
  for(const time of [0,.11,.93,2.4,9.5,10000,0]){
   frame(time)
   for(const [i,dot] of pulses.entries()){
    assert(!dot.layers.isEnabled(0))
    batch.getMatrixAt(i,m)
    const gap=p.setFromMatrixPosition(m.premultiply(batch.matrixWorld)).distanceTo(dot.getWorldPosition(new Vector3()))
    near(gap,0)
    pulseError=Math.max(pulseError,gap)
    dots++
   }
  }
 })
}

const layouts=[...vernier.presets.map(p=>p.values),[0,0,0,4,0],[1,8,5,2,3],[0,5,0,0,0],[1,1,3,2,0]]
for(const v of layouts){
 run(vernier,v,({root,frame,get,duration})=>{
  const {n,step,whole,near:indices,zero,indication}=measure(v)
  const main=get('主尺梁').parent,slide=get('游标'),marks=get('终态指示')
  const planes=[]
  root.traverse(o=>{if(o.material?.map)planes.push(o)})
  const fixed=planes.find(o=>o.material.map.image.labels.some(a=>a[0]==='mm'))
  const moving=planes.find(o=>o.parent===slide&&o.material.map.image.labels.some(a=>a[0]==='0'))
  const keys=planes.find(o=>o.material.map.image.labels.some(a=>a[0]==='游标分度'))
  const screen=planes.find(o=>o.material.map.image.bars.length)
  const origin=bounds(get('固定测量面')).max.x
  for(const t of [0,.125,.5,.99,1,0,1]){
   frame(t*duration)
   assert.equal(marks.visible,t===1)
   const jaw=bounds(get('活动测量面')).min.x
   for(const plane of [fixed,moving,keys]){
    const {width,labels:entries}=plane.material.map.image
    for(const [name,x] of entries){
     const u=plane.localToWorld(new Vector3((x/width-.5)*plane.geometry.parameters.width,0,0)).x
     if(plane===keys){
      const i=vernier.slots.findIndex(s=>s.name===name)
      near(u,get(name).position.x)
      assert.equal(get(name).userData.slot,i)
     }else if(/^\d+$/.test(name)){
      const datum=plane===fixed?origin:jaw+zero*.0075
      near(u,datum+.15+(plane===fixed?.15:.15*(1-1/n))*Number(name))
     }
     labels++
    }
   }
  }
  for(const i of indices){
   const upper=bounds(get('主尺线'+i)),lower=bounds(get('游标线'+i))
   const dx=(lower.max.x+lower.min.x-upper.max.x-upper.min.x)/2
   near(dx,(indication-20*whole-i*step)*.0075)
   const {labels:display,bars}=screen.material.map.image
   const j=display.findIndex(([label])=>label===String(i))-1
   assert(j>=0)
   const [top,bottom]=bars.slice(2*j,2*j+2)
   near(bottom[0]+bottom[2]/2-top[0]-top[2]/2,dx*9/.0075)
   near(lower.max.y,.575);near(upper.min.y,.623)
   for(const [body,b] of [[main,upper],[slide,lower]]){
    const x=(b.min.x+b.max.x)/2
    const level=y=>hits(body,[x,y,.3],[0,0,-1])[0].point.z
    for(const y of [b.min.y+.0001,b.max.y-.0001])seated(level(y),b.min.z)
    for(const y of [b.min.y-.0001,b.max.y+.0001])assert(level(y)<b.min.z-.001)
    overlays++
   }
  }
 })
}
console.log({frames,joints,error,dots,pulseError,overlays,labels})
