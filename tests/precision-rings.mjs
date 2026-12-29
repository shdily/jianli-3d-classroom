import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {rings} from '../src/apparatus-rings.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const restore=geometryCanvas(),stops=[]
Object.assign(document.createElement('canvas').getContext('2d'),{
 beginPath(){},arc(){},fill(){},
 createRadialGradient(){return {addColorStop:(r,c)=>stops.push([r,c])}}
})
const box=o=>new Box3().setFromObject(o,true)
const pos=o=>o.getWorldPosition(new Vector3())
const near=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<eps,a+' ≠ '+b)
let scenes=0,frames=0,clearance=Infinity
function lampSeat(get){
 const optics=get('rings-optics'),seat=get('rings-source-seat')
 const center=pos(seat),bounds=box(seat)
 // Compare the mating faces halfway across each barrel facet. A cooling
 // fin inside the saddle would be the first surface seen from below.
 for(const x of [-.082,-.01,.086])for(let j=-4;j<4;j++){
  const z=.27*Math.sin((j+.5)*Math.PI/24)
  const up=new Raycaster(new Vector3(center.x+x,0,z),new Vector3(0,1,0),0,.25)
  const down=new Raycaster(new Vector3(center.x+x,.25,z),new Vector3(0,-1,0))
  const barrel=up.intersectObject(optics,true).find(h=>h.object!==seat&&h.point.y>bounds.min.y+1e-5)
  const contact=down.intersectObject(seat)[0]
  assert(barrel&&contact)
  near(contact.point.y,barrel.point.y)
 }
 for(const dz of [-.064,.064]){
  const ray=new Raycaster(new Vector3(center.x+.007,.13,dz),new Vector3(0,-1,0))
  const cap=ray.intersectObject(optics,true).find(h=>h.object!==seat)
  near(cap.point.y,bounds.min.y)
 }
}
function fixture(k,get){
 lampSeat(get)
 const stage=k.root.children.filter(o=>o.geometry?.type==='CylinderGeometry').map(box).sort((a,b)=>a.min.y-b.min.y)
 assert.equal(stage.length,4)
 const deck=pos(get('machine-base')).y
 near(stage[0].min.y,deck)
 for(let i=1;i<stage.length;i++)near(stage[i-1].max.y,stage[i].min.y)
 const back=get('film-back'),clamp=get('film-clamps')
 const glass=box(back.children[0]),plate=box(back.children[1])
 near(stage.at(-1).max.y,plate.min.y);near(plate.max.y,glass.min.y)
 const feet=k.root.children.filter(o=>o.geometry?.type==='BoxGeometry').map(box)
 assert.equal(feet.length,2)
 for(const f of feet){
  near(f.min.y,deck);near(f.max.y,box(get('rings-monitor')).min.y)
 }
 // Probe the packed meshes from both sides along the screw and its toe.
 // Successive faces must touch all the way from lug to knob and from
 // the lens to the bridge without a floating jaw.
 const arms=clamp.children.filter(o=>o.isGroup)
 assert.equal(arms.length,2)
 for(const arm of arms)for(const [r,n] of [[.804,3],[1.002,5]]){
  function faces(sign){
   const from=arm.localToWorld(new Vector3(r+.001,sign,.002))
   return new Raycaster(from,new Vector3(0,-sign,0)).intersectObject(clamp,true).map(h=>h.point.y)
  }
  const bottoms=faces(-1),tops=faces(1).reverse()
  assert.equal(bottoms.length,n);assert.equal(tops.length,n)
  for(let i=1;i<n;i++)near(bottoms[i],tops[i-1])
  if(n===3)near(bottoms[0],glass.max.y)
  else assert(bottoms[0]>=stage.at(-1).min.y&&tops[0]<=stage.at(-1).max.y)
 }
 const parts=new Set()
 k.root.traverse(o=>{
  if(!o.isMesh)return
  let p=o
  while(p&&!p.userData.assembly)p=p.parent
  assert(p?.userData.assembly.note)
  parts.add(p.userData.assembly.name)
 })
 assert.equal(parts.size,12)
}

function inspect(w,R,m){
 const k=makeKit(),get=name=>k.root.getObjectByName(name)
 stops.length=0
 const demo=rings.build(k,[w,R,m])
 function tick(t){demo.update(t);k.root.updateMatrixWorld(true);frames++}
 demo.setView(0);tick(0)
 fixture(k,get)
 const back=get('film-back'),section=get('film-section'),y=pos(back).y
 const mm=Math.sqrt(w*R*m/1000),fraction=mm/3.2
 const monitor=get('rings-monitor'),dot=get('rings-dot')
 const display=monitor.children.find(o=>o.geometry?.type==='PlaneGeometry'&&o.geometry.parameters.width>1.8)
 const bezel=monitor.children.find(o=>o.geometry?.parameters.radiusTop>1)
 const windows=monitor.children.filter(o=>o.isGroup&&o.position.y<-.9&&!o.name&&o.children.some(c=>c.geometry?.type==='PlaneGeometry'))
 assert.equal(windows.length,2)
 const rim=box(bezel)
 for(const panel of windows)assert(rim.min.y-box(panel).max.y>.0049)
 assert(rim.max.y<box(monitor.children[0]).max.y)
 near(pos(bezel).y,pos(display).y);near(pos(dot).y,pos(display).y)
 const radius=display.geometry.parameters.width/2
 const [center,colour]=stops[0]
 near(center,0);near(stops.at(-1)[0],1)
 assert(stops.some(([f,c])=>Math.abs(f-fraction)<1e-10&&c===colour))
 const lens=back.children[0],plate=back.children[1],cut=section.children.find(o=>o.geometry?.type==='ExtrudeGeometry')
 const scale=(box(lens).max.x-box(lens).min.x)/2
 near(box(cut).min.y,box(plate).max.y)
 for(const sign of [-1,1]){
  const mark=get('rings-edge-'+sign),gap=get('film-gap-'+sign),bounds=box(gap)
  near(pos(mark).y,pos(display).y)
  near((pos(mark).x-pos(display).x)/radius,sign*fraction)
  near(box(mark).min.z,pos(display).z)
  near((pos(gap).x-pos(back).x)/scale,sign*fraction)
  near(bounds.min.y,y);near(bounds.max.y-y,.267*.8*m*w/10240)
  // Check actual vertices on both cut faces, not just the numeric label.
  const tip=new Vector3(pos(gap).x,bounds.max.y,0)
  for(const surface of [lens,cut]){
   let d=Infinity
   const pts=surface.geometry.attributes.position,p=new Vector3()
   for(let i=0;i<pts.count;i++)d=Math.min(d,p.fromBufferAttribute(pts,i).applyMatrix4(surface.matrixWorld).distanceTo(tip))
   near(d,0)
  }
 }
 const light=get('rings-light'),initial=pos(light),start=pos(dot)
 const beams=get('rings-optics').children.filter(o=>o.geometry?.type==='CylinderGeometry'&&o.material.transparent)
 assert.equal(beams.length,4)
 const [source,down,exit,up]=beams.map(box)
 near(source.max.x,pos(back).x);near(down.min.y,y)
 near(exit.min.y,y);near(exit.max.y,up.min.y)
 const pupil=get('rings-optics').children.find(o=>o.geometry?.parameters.radiusTop===.109)
 near(up.max.y,box(pupil).min.y)
 assert(up.max.x<box(pupil).max.x&&up.min.x>box(pupil).min.x)
 const lift=exit.max.y-y,drift=up.getCenter(new Vector3()).x-pos(back).x
 const length=Math.hypot(lift,drift)
 const turn=.588+.412*length/(length+up.max.y-light.geometry.parameters.radius-up.min.y)
 for(const i of [0,1,2,3,0]){
  demo.setView(i)
  assert.equal(get('film-clamps').visible,i!==1)
  assert.equal(section.visible,i===1)
  for(const phase of [.302,.588,turn]){
   tick((phase-1e-8)/.358)
   const before=pos(light)
   tick(phase/.358)
   const p=pos(light)
   if(phase===.302)near(p.distanceTo(get('rings-optics').children[0].position),0)
   else if(phase===.588)near(p.distanceTo(pos(back)),0)
   else {near(p.y,box(lens).max.y);near(p.x,up.getCenter(new Vector3()).x)}
   tick((phase+1e-8)/.358)
   near(pos(light).distanceTo(before),0)
  }
  for(const sign of [-1,1]){
   tick((sign<0?3:1)*Math.PI/3.4)
   const mark=get('rings-edge-'+sign)
   near(pos(dot).x,pos(mark).x);near(pos(dot).y,pos(mark).y)
   clearance=Math.min(clearance,box(dot).min.z-box(mark).max.z)
   assert(clearance>.0049)
  }
  tick((1-1e-8)/.358);near(box(light).max.y,up.max.y)
  tick(0);near(pos(light).distanceTo(initial),0);near(pos(dot).distanceTo(start),0)
 }
 dispose(k.root);scenes++
}
try{
 for(const w of [450,550,650])for(const R of [.6,.8,1.4])for(let m=1;m<=9;m++)inspect(w,R,m)
 console.log('apparatus-rings passed',{scenes,frames,clearance})
}finally{restore()}
