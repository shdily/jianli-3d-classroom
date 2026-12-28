import assert from 'node:assert/strict'
import * as T from 'three'
import {barTone} from '../src/music.js'
import {xylophone} from '../src/xylophone-model.js'
import {makeKit,dispose} from '../src/primitives.js'

const close=(a,b,tolerance=1e-5)=>assert(Math.abs(a-b)<tolerance,a+' ≠ '+b)
const pt=new T.Vector3()
let frames=0
for(let bar=1;bar<=8;bar++)for(let force=1;force<=3;force++){
 const k=makeKit(),L=barTone(bar,force).length*12
 xylophone(k,[bar,force],(bar+force)%4)
 const controls=new Set([...k.controls.values()].filter(c=>c.index===0).map(c=>c.value))
 assert.deepEqual([...controls],[1,2,3,4,5,6,7,8])
 const mallet=k.root.getObjectByName('wood-mallet')
 const boards=Array.from({length:8},(_,i)=>k.root.getObjectByName('wood-bar-'+(i+1)))
 const body=boards[bar-1],base=body.parent.position
 const p=body.geometry.attributes.position
 const original=p.array.slice()
 k.root.updateMatrixWorld(true)
 let previous=-Infinity
 for(const [i,tile] of boards.entries()){
  const b=new T.Box3().setFromObject(tile)
  const size=b.getSize(pt)
  close(size.z,12*barTone(i+1,force).length)
  close(size.y,.182);close(size.x,.708)
  assert(b.min.x>previous+.1)
  previous=b.max.x
 }
 const nodes=[]
 k.root.traverse(o=>{
  if(o.isMesh)assert(o.parent.userData.assembly||o.parent.parent?.userData.assembly)
  if(o.name==='wood-support'&&Math.abs(o.getWorldPosition(pt).x-base.x)<1e-6)nodes.push(pt.clone())
 })
 assert.equal(nodes.length,2)
 for(const n of nodes)close(Math.abs(n.z)/L,.276,.0003)
 // Read actual mesh sections and interpolate across the same triangles as
 // the renderer. Check both cushions and the mallet through a whole blow.
 const centres=[]
 for(let i=0;i<p.count;i++){
  if(Math.abs(p.getX(i))<1e-6&&Math.abs(p.getY(i)-.091)<1e-6)centres.push(i)
 }
 centres.sort((a,b)=>p.getZ(a)-p.getZ(b))
 assert(centres.length>=70)
 const height=z=>{
  const i=centres.findIndex(v=>p.getZ(v)>=z)
  assert(i>0)
  const a=centres[i-1],b=centres[i]
  return base.y+T.MathUtils.lerp(p.getY(a),p.getY(b),(z-p.getZ(a))/(p.getZ(b)-p.getZ(a)))
 }
 let moved=false
 for(let f=0;f<=96;f++){
  k.ticks.forEach(tick=>tick(f/384))
  mallet.getWorldPosition(pt)
  close(pt.x,base.x)
  if(f===0||f===96)close(height(0),pt.y-.178)
  if(f>0&&f<96)assert(pt.y-.178>height(pt.z))
  if(height(0)<base.y+.086&&height(L*.45)>base.y+.091)moved=true
  for(const n of nodes){
   for(let j=-10;j<=10;j++){
    const dz=.0045*j
    assert(height(n.z+dz)-.182>=n.y+Math.sqrt(Math.max(0,.045**2-dz**2))-1e-6,'音条穿过支点')
   }
  }
  frames++
 }
 assert(moved)
 for(const t of [.25,.5,.75,1,0]){
  k.ticks.forEach(tick=>tick(t))
  close(mallet.getWorldPosition(pt).y-.178,height(0))
  assert.deepEqual(p.array,original)
 }
 dispose(k.root)
}
console.log('木琴 · 8 音条 × 3 档力度 · '+frames+' 帧敲击、弯振、支点间隙与复位通过')
