import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {atlasModels} from '../src/atlas-models.js'

const v=(...args)=>new T.Vector3(...args),up=v(0,1,0),down=v(0,-1,0)
const box=o=>new T.Box3().setFromObject(o,true)
const ray=new T.Raycaster()
function hit(o,p,d){
 ray.set(p,d)
 const h=ray.intersectObject(o,false)[0]
 assert(h,'未接触 '+o.name+' @ '+p.toArray())
 return h.point
}
function end(o,side){
 const y=box(o)[side].y,p=o.geometry.attributes.position,points=new Map()
 for(let i=0;i<p.count;i++){
  const q=v().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
  if(Math.abs(q.y-y)<1e-6)points.set([q.x.toFixed(6),q.z.toFixed(6)].join(),q)
 }
 return [...points.values()]
}
let frames=0,seatGap=0,sealGap=0,headroom=Infinity,platformGap=Infinity,guideGap=Infinity
for(const ratio of [2,3,4,5]){
 const k=makeKit(),get=n=>k.root.getObjectByName(n)
 k.glow=(p,c,r,parent)=>k.group(p,parent)
 try{
  atlasModels.hydraulics(k,[ratio,30],ratio-2)
  for(const t of [0,.125,.25,.5,.75,.875,1,.37,0]){
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   for(const i of [0,1]){
    const [foot,head]=k.root.getObjectsByProperty('name','collar-'+i)
    const piston=get('piston-'+i),seal=piston.getObjectByName('seal'),ram=piston.getObjectByName('ram')
    const [bottom,top]=piston.getObjectsByProperty('name','piston-plate')
    const liner=get('liner-'+i),center=seal.getWorldPosition(v())
    if(t===0){
     // The enlarged foot must land on the flat, including the front and back edges.
     for(const p of end(foot,'min')){
      const deck=hit(get('hydraulic-deck'),p.clone().addScaledVector(up,.1),down)
      seatGap=Math.max(seatGap,Math.abs(deck.y-p.y))
     }
     assert(box(liner).min.y>box(get('pipe-wall')).max.y)
     assert(Math.abs(box(liner).max.y-box(head).min.y)<1e-6)
    }
    // Check the liquid outline, which has a different tessellation from the piston.
    for(const p of end(get('water-'+i),'max')){
     const face=hit(bottom,p.clone().addScaledVector(down,.01),up)
     assert(Math.abs(face.y-p.y)<1e-6)
    }
    const ceiling=hit(head,v(center.x+.25,box(top).max.y,0),up)
    headroom=Math.min(headroom,ceiling.y-box(top).max.y)
    const headTop=box(head).max.y,axis=v(center.x,headTop-.01,0)
    platformGap=Math.min(platformGap,box(piston.getObjectByName('platform')).min.y-headTop)
    assert(box(seal).min.y>box(liner).min.y&&box(seal).max.y<box(liner).max.y)
    // Probe both sides of each contact, halfway along each real polygon edge.
    for(let j=0;j<64;j++){
     const a=(j+.5)*Math.PI/32,d=v(Math.cos(a),0,Math.sin(a)),back=d.clone().negate()
     const inner=hit(liner,center,d),outer=hit(seal,center.clone().addScaledVector(d,1.5),back)
     sealGap=Math.max(sealGap,inner.distanceTo(outer))
     const bore=hit(head,axis,d),shaft=hit(ram,axis.clone().addScaledVector(d,.16),back)
     guideGap=Math.min(guideGap,bore.distanceTo(axis)-shaft.distanceTo(axis))
    }
   }
   frames++
  }
 }finally{dispose(k.root)}
}
assert(seatGap<1e-6&&sealGap<1e-6)
assert(headroom>.0179&&platformGap>.0419&&guideGap>.0049)
console.log('hydraulics',{frames,seatGap,sealGap,headroom,platformGap,guideGap})
