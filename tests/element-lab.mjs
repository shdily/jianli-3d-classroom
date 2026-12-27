import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {experiments} from '../src/element-lab.js'
import {element,elements,particles,firstIE,occupation,countWithin} from '../src/element-data.js'
import {keyLocation} from '../src/element-atlas.js'

const [atlas,shells,ie]=experiments
const outputs=(exp,values)=>exp.measure(values).map(m=>m.value)
let cases=0,poses=0,picks=0
// Independent fixtures are keyed by physical periods, including both insets.
const periods=[
 'H He',
 'Li Be B C N O F Ne',
 'Na Mg Al Si P S Cl Ar',
 'K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr',
 'Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe',
 'Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn',
 'Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'
].map(p=>p.split(' '))
assert.equal(elements.length,118)
assert.equal(new Set(elements.map(a=>a.name)).size,118)
assert.equal(new Set(elements.map(a=>a.zh)).size,118)
assert.equal(new Set(elements.map(a=>keyLocation(a).join('/'))).size,118)
const familyCount=[7,6,2,4,4,4,4,4,4,4,4,4,6,6,6,6,6,7]
let z=0
for(const [row,period] of periods.entries())for(const [col,symbol] of period.entries()){
 const a=element(++z)
 assert.equal(a.symbol,symbol)
 const offset=period.length-18
 const expected=symbol==='He'?18:col<2?col+1:offset>0&&col<3+offset?null:col+1-offset
 assert.equal(a.group,expected)
 const samples=[period.length,expected?familyCount[expected-1]:15,z===1||z===118?2:3]
 for(const [mode,lit] of samples.entries()){
  assert.deepEqual(outputs(atlas,[z,mode]),[z,row+1,col+1,lit])
  cases++
 }
}
assert.equal(element(57).series,'镧系')
assert.equal(element(89).series,'锕系')
assert.equal(element(104).group,4)
assert.throws(()=>occupation(0),RangeError)
assert.throws(()=>occupation(21),RangeError)
const shellCounts='1 2 21 22 23 24 25 26 27 28 281 282 283 284 285 286 287 288 2881 2882'.split(' ')
const spin=[1,0,1,0,1,2,3,2,1,0,1,0,1,2,3,2,1,0,1,0]
assert.equal(particles.length,28)
assert.deepEqual(particles.slice(20).map(a=>a.notation),['F⁻','Na⁺','Mg²⁺','Al³⁺','Cl⁻','K⁺','Ca²⁺','Li⁺'])
for(const [j,a] of particles.entries()){
 assert.equal(a.n,a.z-a.charge)
 assert.equal(a.shells.filter(Boolean).join(''),shellCounts[a.n-1])
 assert.equal(a.unpaired,spin[a.n-1])
 for(const {slots,occupied} of a.orbitals){
  assert.equal(slots.reduce((a,b)=>a+b,0),occupied)
  assert.ok(!slots.includes(2)||!slots.includes(0))
 }
 for(const [i,b] of particles.entries())for(let depth=0;depth<=100;depth+=5){
  assert.deepEqual(outputs(shells,[j,i,depth]),[b.n-a.n,a.n,b.n,b.z-a.z])
  cases++
 }
}
const meV=[13598,24587,5392,9323,8298,11260,14534,13618,17423,21565,5139,7646,5986,8152,10487,10360,12968,15760,4341,6113]
assert.deepEqual(firstIE.map(v=>Math.round(1000*v)),meV)
for(const [i,ev] of firstIE.slice().sort((a,b)=>a-b).entries()){
 assert.equal(countWithin(ev-1e-8),i)
 assert.equal(countWithin(ev),i+1)
}
for(let e=4;e<=25;e+=.25){
 const n=meV.filter(t=>t<=1000*e).length
 for(let i=0;i<20;i++)for(let j=0;j<20;j++)for(let side=0;side<2;side++){
  const [delta,a,b,lit]=outputs(ie,[i,j,e,side])
  assert.equal(lit,n)
  assert.equal(a,firstIE[i]);assert.equal(b,firstIE[j])
  assert.equal(delta,b-a)
  cases++
 }
}
// A markup-only key is a failure. Test the ray through every key's actual
// world position as viewed by the first lesson camera, including detached rows.
function checkPicking(x,k){
 const {yaw,pitch,focus,height}=x.views[0],d=height/(2*Math.tan(Math.PI*16/180))
 const c=new T.PerspectiveCamera(32,1.6,.004,240),toward=new T.Vector3(...focus)
 c.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(d).add(toward)
 c.lookAt(toward);c.updateMatrixWorld()
 const ray=new T.Raycaster(),all=[...k.controls.keys()]
 for(const o of all){
  const {x:u,y:v}=o.getWorldPosition(new T.Vector3()).project(c)
  assert.ok(Math.abs(u)<1&&Math.abs(v)<1,o.name)
  ray.setFromCamera({x:u,y:v},c)
  const match=ray.intersectObjects(all,false)[0]
  assert.equal(match?.object?.id,o.id,o.name+' '+x.id)
  picks++
 }
}
for(const x of experiments){
 const inputs=[x.params.map(p=>p.value),...x.presets.map(p=>p.values),x.params.map(p=>p.min),x.params.map(p=>p.max)]
 if(x===shells)for(let i=0;i<14;i++)inputs.push([i,27-i,100])
 for(const [n,v] of inputs.entries()){
  const k=makeKit(),model=x.build(k,v)
  const named=name=>k.root.getObjectByName(name)
  const controls=name=>[...k.controls.keys()].filter(b=>b.name===name)
  for(let i=0;i<x.views.length;i++){
   model.setView?.(i);model.update?.(.332+i);k.root.updateMatrixWorld(true)
   if(x===ie)assert.equal(named('column top key').visible,i===3)
   k.root.traverse(o=>{
    assert.ok(o.matrixWorld.elements.every(Number.isFinite))
    if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite))
   })
   if(n===0&&i===0)checkPicking(x,k)
   poses++
  }
  for(const {value,index} of k.controls.values()){
   assert.ok(value>=x.params[index].min&&value<=x.params[index].max)
  }
  if(x===atlas){
   assert.equal(named('element caps').count,118)
   assert.equal(named('element inscriptions').geometry.index.count,118*6)
   const keys=controls('element-key')
   assert.equal(keys.length,118)
   assert.equal(keys.filter(k=>k.userData.active).length,outputs(x,v)[3])
   for(const key of keys)assert.equal(k.controls.get(key).value,key.userData.z)
  }else if(x===shells){
   for(const [i,name] of ['particle A','particle B'].entries()){
    const group=named(name),particle=particles[v[i]]
    const spin=group.getObjectByName('spin heads')
    assert.equal(group.getObjectByName('electron lamps').count,particle.n)
    assert.equal(spin.count,particle.n)
    const mat=new T.Matrix4()
    let net=0
    for(let j=0;j<spin.count;j++){
     spin.getMatrixAt(j,mat);net+=Math.sign(mat.elements[5])
    }
    assert.equal(net,particle.unpaired)
    for(const ctrl of controls('orbital transition')){
     const {subshell,slot,next,first}=ctrl.userData
     const pictured=particles[k.controls.get(ctrl).value].orbitals.find(o=>o.label===subshell)
     assert.equal(pictured.slots[slot],next===first?1:2)
    }
   }
  }else{
   const active=controls('energy column').filter(o=>o.userData.reached)
   const tower=named('first ionization energy'),m=new T.Matrix4()
   assert.equal(tower.count,20)
   assert.equal(active.length,outputs(x,v)[3])
   assert.equal(named('detector pulses')?.count||0,active.length)
   for(let i=0;i<20;i++){
    tower.getMatrixAt(i,m)
    assert.ok(Math.abs(m.elements[5]/.165-firstIE[i])<1e-5)
    assert.ok(Math.abs(m.elements[13]-m.elements[5]/2+1.777)<1e-6)
   }
  }
  dispose(k.root)
 }
}
console.log('元素实验 · '+cases+' 组参数，'+picks+' 个可拾取区，'+poses+' 组镜头与计数结构通过')
