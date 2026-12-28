// node tests/beats-clearance.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {spectrumModels} from '../src/spectrum-models.js'

const bounds=o=>new T.Box3().setFromObject(o,true)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)
let frames=0,peaks=0
for(let f=220;f<=223;f++)for(let g=224;g<=228;g++){
 const k=makeKit()
 spectrumModels.beats(k,[f,g],1)
 const hands=k.root.getObjectsByProperty('name','phasor')
 assert.equal(hands.length,2)
 const clock=hands[0].parent
 const [face,spindle]=clock.children.filter(o=>o.geometry?.type==='CylinderGeometry'&&o.position.x===0&&o.position.y===0)
 const cap=clock.children.find(o=>o.isGroup&&o.name!=='phasor')
 const tips=hands.map(hand=>hand.children.find(o=>o.geometry?.type==='SphereGeometry'))
 // Sample both coincident orientations, opposite directions and intermediate angles.
 for(let j=0;j<=8*(g-f);j++){
  const t=j/(8*(g-f))
  k.ticks.forEach(fn=>fn(t));k.root.updateMatrixWorld()
  const [low,high]=hands.map(bounds)
  const info=f+' / '+g+' Hz, t='+t
  assert.ok(low.max.z<high.min.z,info+' 两根指针的轴向间隙 '+(high.min.z-low.max.z))
  assert.ok(bounds(face).max.z<low.min.z,info+' 指针穿过表盘')
  if(j===0){
   near(bounds(spindle).min.z,bounds(face).max.z)
   near(bounds(spindle).max.z,bounds(cap).min.z)
   for(const hand of hands)near(bounds(hand).min.x-clock.position.x,spindle.geometry.parameters.radiusTop)
  }
  const [a,b]=tips.map(tip=>clock.worldToLocal(tip.getWorldPosition(new T.Vector3())))
  near(Math.hypot(a.x,a.y),Math.hypot(b.x,b.y))
  near(a.x,b.x);near(a.y,-b.y)
  if(j%8===0){
   near(a.y,b.y);near(Math.sign(a.x),j%16===0?1:-1)
   peaks++
  }
  frames++
 }
 dispose(k.root)
}
console.log('拍频表盘通过',frames,'帧转动检查，含',peaks,'次同向重合')
