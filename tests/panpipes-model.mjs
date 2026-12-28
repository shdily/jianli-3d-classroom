import assert from 'node:assert/strict'
import {Vector3,Raycaster} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {pipeTone} from '../src/music.js'
import {panpipes,pipeDisplacement} from '../src/panpipes-model.js'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' ≠ '+b)
let scenes=0
for(let pipe=1;pipe<=8;pipe++)for(let mode=1;mode<=3;mode++){
 const {frequency,base,harmonic,length}=pipeTone(pipe,mode)
 close(4*length*frequency/harmonic,343)
 close(frequency/base,2*mode-1)
 for(let j=0;j<mode;j++)close(pipeDisplacement(2*j/harmonic,harmonic),0)
 close(Math.abs(pipeDisplacement(1,harmonic)),1)
 for(let step=0;step<4;step++){
  const k=makeKit()
  panpipes(k,[pipe,mode],step)
  k.root.updateMatrixWorld(true)
  const named=name=>k.root.getObjectByName(name)
  let previous
  for(let i=1;i<=8;i++){
   const tube=named('pipe-'+i)
   assert.deepEqual(k.controls.get(tube),{index:0,value:i})
   assert.ok(tube.userData.assembly.note.includes(pipeTone(i,1).base.toFixed(2)))
   const v=tube.getWorldPosition(new Vector3())
   if(previous)assert.ok(v.x-previous.x>.54)
   previous=v
   // The first surface hit down the open bore must be the stop.
   const ray=new Raycaster(v.clone().add(new Vector3(.04,.4,0)),new Vector3(0,-1,0))
   const [first]=ray.intersectObject(tube,true)
   assert.equal(first.object.name,'closed-foot')
   close(first.distance-.4,3.56*pipeTone(i,1).length/pipeTone(1,1).length)
  }
  const air=Array.from({length:21},(_,j)=>named('air-'+j))
  const first=air.map(a=>a.position.y)
  let motion=0
  for(let i=0;i<=40;i++){
   k.ticks.forEach(fn=>fn(i/40))
   close(air[0].position.y,0)
   for(let j=1;j<air.length;j++){
    assert.ok(air[j].position.y-air[j-1].position.y>.064)
   }
   motion=Math.max(motion,Math.abs(air[20].position.y-first[20]))
  }
  assert.ok(motion>.03)
  k.ticks.forEach(fn=>fn(0))
  assert.deepEqual(air.map(a=>a.position.y),first)
  scenes++
  dispose(k.root)
 }
}
close(pipeTone(8,1).length*2,pipeTone(1,1).length)
console.log('排箫 '+scenes+' 个场景通过 · 管底射线、三种驻波、空气间隙、播放复位与点选')
