import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {spectrometer as lab} from '../src/instrument-spectrometer.js'
import {assemblies} from '../src/bench-assembly.js'

const restore=geometryCanvas()
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const from=(angle,r,y)=>new Vector3(Math.cos(angle)*r,y,Math.sin(angle)*r)
const partNames=['调平座与刻盘','三脚调平螺钉','入射狭缝','准直管','光栅夹座','透射光栅',
 '入射与衍射光路','望远镜转臂','望远镜物镜与镜筒','目镜','角度指针','级次选择键']
const partsInView=[partNames,[...partNames.slice(0,7),'角度指针'],partNames.slice(0,2).concat(partNames.slice(4,6)),[...partNames.slice(0,2),'角度指针']]
const H=.663,tau=2*Math.PI
let builds=0,frames=0,contacts=0,largestGap=0,tickGap=Infinity
function join(a,b,start,end){
 const dir=end.clone().sub(start).normalize()
 const u=new Raycaster(start,dir).intersectObjects([].concat(a))[0]
 const v=new Raycaster(end,dir.clone().negate()).intersectObjects([].concat(b))[0]
 assert(u&&v&&(u.object!==v.object||u.faceIndex!==v.faceIndex),'接合面缺失')
 const gap=u.point.distanceTo(v.point)
 largestGap=Math.max(largestGap,gap)
 near(gap,0)
 contacts++
}
function check(values){
 const k=makeKit(),scene=lab.build(k,values),get=name=>k.root.getObjectByName(name)
 try{
  const [nm,density,order]=values
  const theta=Math.asin(nm*density*[-2,-1,1,2][order]/1e6)
  const hub=k.root.children.filter(o=>o.userData.assembly?.name===partNames[0])
  const arm=get('telescope-arm'),feet=get('leveling-feet'),fixed=get('collimator')
  const sample=t=>{scene.update(t);k.root.updateMatrixWorld(true);frames++}
  scene.setView(0);sample(0)
  // Shoot from inside each member towards the other across every
  // contact chord. A tangent at the centre alone cannot pass this.
  for(let j=0;j<3;j++){
   const a=(j/3+.064)*tau
   for(let i=-4;i<4;i++){
    const s=a+(i+.5)*tau/120
    join(feet,hub,from(s,1.12,-1.29),from(s,1.31,-1.29))
   }
   const ray=new Raycaster(from(a,1.78,-2),new Vector3(0,1,0))
   near(ray.intersectObject(feet)[0].point.y,-1.752)
  }
  for(const [tube,sign] of [[get('telescope-tube'),1],[fixed,-1]]){
   const p=(x,y,z)=>tube.localToWorld(new Vector3(sign*x,H+y,z))
   for(const face of [-1,1])for(const dy of [-.119,-.074,-.015,.045,.108]){
    for(const x of [2.177,2.353]){
     join(tube,tube,p(x,dy,face*Math.sqrt(.202**2-dy**2)),p(x,dy,face*.224))
    }
   }
   if(sign>0)join(get('telescope-eyepiece'),tube,p(3.184,.158,.009),p(3.246,.158,.009))
   else join(get('entrance-slit'),tube,p(3.184,.158,.009),p(3.246,.158,.009))
  }
  const glass=get('ruled-plate'),frame=get('transmission-grating')
  assert.equal(glass.parent,frame)
  const cell=new Box3().setFromObject(glass,true)
  for(const side of [-1,1]){
   const y=side>0?cell.max.y:cell.min.y
   const sideRay=new Raycaster(new Vector3(0,H,.103),new Vector3(0,side,0))
   const hit=sideRay.intersectObject(frame).find(h=>h.object.parent!==glass)
   near(hit.point.y,y)
  }
  for(const view of [0,1,2,3,0]){
   scene.setView(view);sample(0)
   const list=assemblies(k.root)
   assert.deepEqual(new Set(list.map(p=>p.name)),new Set(partsInView[view]))
   for(const part of list){
    assert(part.note?.length>=30&&part.diameter>.01&&part.body.children.length>0)
    part.body.traverse(o=>{if(o.isInstancedMesh)o.dispose()})
   }
   if(view===0||view===3){
    const dial=hub.find(o=>o.isInstancedMesh&&o.count===360)
    const mat=new Matrix4(),corner=new Vector3()
    for(let i=0;i<dial.count;i++){
     dial.getMatrixAt(i,mat)
     corner.set(.5,0,.5).applyMatrix4(mat)
     const ray=new Raycaster(from(i*tau/360,1.834,-.456),from(i*tau/360,1,0))
     if(!builds){
      const ring=ray.intersectObjects(hub)[0]
      tickGap=Math.min(tickGap,Math.hypot(ring.point.x,ring.point.z)-Math.hypot(corner.x,corner.z))
     }
    }
   }
   for(const t of [.33,.91,1.82,8,0]){
    sample(t)
    near(-arm.rotation.y,theta)
    near(-get('spectrometer-index').rotation.y,theta)
    assert.equal(get('telescope-eyepiece').parent,arm)
    for(let j=0;j<3;j++){
     const p=get('light-packet-'+j).getWorldPosition(new Vector3())
     near(p.y,H)
     near(Math.atan2(p.z,p.x),theta)
     if(view===0)assert(Math.hypot(p.x,p.z)+.038<1.486)
    }
   }
  }
  builds++
 }finally{dispose(k.root)}
}
try{
 for(const nm of [450,650])for(const density of [300,450,600])for(let order=0;order<4;order++)check([nm,density,order])
 assert(tickGap>.002&&Number.isFinite(tickGap))
 console.log('spectrometer assemblies',{builds,frames,contacts,largestGap,tickGap})
}finally{restore()}
