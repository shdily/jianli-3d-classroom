import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {guitar} from '../src/guitar-model.js'
import {stringTone} from '../src/music.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
let frames=0
for(let fret=0;fret<=12;fret++)for(const tension of [48,64,80]){
 const kit=makeKit()
 guitar(kit,[fret,tension],fret%4)
 assert.deepEqual([...new Set(Array.from(kit.controls.values(),c=>c.value))],Array.from({length:13},(_,i)=>i))
 kit.root.updateMatrixWorld()
 const board=kit.root.getObjectByName('soundboard')
 const ray=new T.Raycaster(board.localToWorld(new T.Vector3(-1.55,0,.25)),new T.Vector3(0,0,-1))
 assert.equal(ray.intersectObject(board,false).length,0,'音孔须敞开')
 ray.ray.origin.copy(board.localToWorld(new T.Vector3(-1.55,.55,.25)))
 assert(ray.intersectObject(board,false).length>0,'音孔外应有面板')
 const chord=kit.root.getObjectByName('vibrating-string')
 const mode=kit.root.getObjectByName('magnified-mode')
 assert.equal(chord.parent.name,'第五弦')
 const p=chord.geometry.attributes.position,q=mode.geometry.attributes.position
 const start=chord.position.x,end=start+4.56*2**(-fret/12)
 near(start,-2.43)
 near(end,fret?kit.root.getObjectByName('fret-'+fret).position.x:2.13)
 const tone=stringTone(fret,tension)
 near(tone.frequency*tone.length,.65*110*Math.sqrt(tension/64))
 const original=p.array.slice(),guide=q.array.slice()
 // A prime subdivision avoids sampling the octave at zero crossings only.
 let delta=0
 for(let n=0;n<=131;n++){
  const t=n/131
  kit.ticks.forEach(fn=>fn(t))
  for(let j=0;j<p.count;j++){
   const x=start+p.getX(j),dy=p.getY(j)-original[3*j+1]
   // Derive node positions from the vertex data, including both end caps.
   assert(x>=start-1e-6&&x<=end+1e-6,'弦段越过支点')
   if(Math.min(Math.abs(x-start),Math.abs(x-end))<1e-6)near(dy,0)
   near(dy/.046,(q.getY(j)-guide[3*j+1])/.252)
   const spacing=.113-.029*(x-start)/4.56
   assert(p.getY(j)+chord.position.y<2.5*spacing-.0095,'触及第六弦')
   assert(p.getY(j)+chord.position.y>.5*spacing+.0095,'触及第四弦')
   assert(p.getZ(j)+chord.position.z>=.439-1e-6,'穿过指板或品丝')
   delta=Math.max(delta,Math.abs(dy))
  }
  frames++
 }
 assert(delta>.015)
 assert.deepEqual(p.array,original)
 dispose(kit.root)
}
console.log('吉他 · 13 品位 × 3 档张力，'+frames+' 帧振动范围、弦间距、品丝接触与音孔通过')
