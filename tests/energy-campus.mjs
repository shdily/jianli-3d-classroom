// All production slider steps, independently derived power balances,
// and representative geometry states for each change in camera mode.
import assert from 'node:assert/strict'
import {experiments} from '../src/energy-campus.js'
import {makeKit,dispose} from '../src/primitives.js'

const [cycle,line,hydro]=experiments
const numbers=(x,v)=>x.measure(v).map(m=>m.value)
const approx=(x,y)=>assert.ok(Math.abs(x-y)<=1e-11*Math.max(1,Math.abs(y)), x+' ≠ '+y)
let cases=0
function each(x,fn,v=[]){
 if(v.length===x.params.length){
  const a=numbers(x,v)
  assert.equal(a.length,4)
  assert.ok(a.every(Number.isFinite))
  fn(v,a)
  cases++
  return
 }
 const {min,max,step}=x.params[v.length]
 for(let i=0;i<=Math.round((max-min)/step);i++)each(x,fn,[...v,+(min+i*step).toFixed(8)])
}
each(cycle,([steam,pct,cool],[net,eta,out,rise])=>{
 // CSUN ME370 unit 11, p.2. Per kg of steam: 10.25 kJ pump work,
 // 1224.9 kJ ideal turbine work and 3275.01 kJ of heat input.
 const input=3.27501*steam
 approx(net+out,input)
 approx(net*1000/steam+10.25,1224.9*pct/100)
 approx(out*1000,4.186*cool*rise)
 approx(eta,100*(1-out/input))
 assert.ok(eta>0 && eta<100 && rise>0)
})
each(line,([power,voltage,resistance],[loss,current,received,eff])=>{
 const sendV=voltage*1000,receiveV=sendV-current*resistance
 approx(current*sendV,power*1e6)
 approx(current*receiveV,received*1e6)
 approx(loss+received,power)
 approx(eff,100*receiveV/sendV)
 assert.ok(current>0 && receiveV>0 && eff<100)
})
each(hydro,([head,flow,pct,demand],[capacity,total,lit,delta])=>{
 const watts=1000*9.8*head*flow*pct/100
 approx(1000*capacity,watts)
 approx(1000*delta,watts-100*demand)
 // A fractional share cannot power a complete 100 W lamp.
 assert.equal(total,Math.floor(watts/100+1e-9))
 assert.equal(lit,Math.min(total,demand))
})
approx(numbers(cycle,[20,90,1000,0])[0],21.8432)
approx(numbers(cycle,[20,100,1000,0])[0],24.293)
approx(numbers(line,[40,100,8])[0]-numbers(line,[40,200,8])[0],.96)
assert.equal(numbers(hydro,[40,1,80,2000])[2]-numbers(hydro,[20,1,80,2000])[2],432)
assert.deepEqual(numbers(hydro,[20,0,80,3500]),[0,0,0,-350])

let snapshots=0
for(const x of experiments)for(const v of [...x.presets.map(p=>p.values),x.params.map(p=>p.min),x.params.map(p=>p.max)]){
 const k=makeKit(),scene=x.build(k,v),named=n=>{
  const o=k.root.getObjectByName(n)
  assert.ok(o,n)
  return o
 }
 assert.ok(k.controls.size>=2)
 for(const {index,value} of k.controls.values()){
  const p=x.params[index]
  assert.ok(value>=p.min && value<=p.max)
  approx((value-p.min)/p.step,Math.round((value-p.min)/p.step))
 }
 let count=0
 k.root.traverse(o=>{
  if(!o.geometry)return
  assert.ok(o.geometry.attributes.position.array.every(Number.isFinite),x.id)
  if(o.isInstancedMesh)count+=o.count
 })
 assert.ok(count>=1000)
 for(const index of [0,1,2,3,4,0]){
  scene.setView(index)
  assert.ok(k.labels.some(l=>l.anchor.visible))
  for(const t of [0,.311,5.676,0]){
   scene.update(t);k.root.updateMatrixWorld(true)
   k.root.traverse(o=>{
    assert.ok(o.matrixWorld.elements.every(Number.isFinite))
    if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite))
   })
   if(x===cycle){
    assert.equal(named('thermal covers').visible,v[3]===1)
    assert.equal(named('compound shaft').rotation.y!==0,t!==0)
    assert.notEqual(named('cooling water'),named('boiler'))
   }else if(x===line){
    assert.equal(named('transmission corridor').visible,index!==3)
    assert.equal(named('conductor detail').visible,index===3)
   }else{
    const wheel=named('runner'),rotor=named('generator rotor')
    assert.equal(rotor.parent,wheel)
    assert.equal(rotor.visible,index!==2)
    assert.equal(named('alternator').visible,index!==2)
    assert.equal(named('runner casing').visible,index!==2)
    assert.equal(named('upper casing').visible,index!==3)
    assert.equal(wheel.rotation.y!==0,v[1]!==0 && t!==0)
    assert.equal(k.labels.at(-1).text,'亮灯 '+numbers(x,v)[2]+' 盏')
   }
   snapshots++
  }
 }
 dispose(k.root)
}
console.log('能源工程 · '+cases+' 组稳态读数，'+snapshots+' 组镜头与运动状态通过')
