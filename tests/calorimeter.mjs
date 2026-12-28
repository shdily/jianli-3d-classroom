import assert from 'node:assert/strict'
import * as T from 'three'
import {experiments} from '../src/calorimeter.js'
import {defaults,validValues} from '../src/experiment-data.js'
import {makeKit,dispose} from '../src/primitives.js'
import {assemblies} from '../src/bench-assembly.js'

const [cal]=experiments
const near=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<tolerance,a+' ≠ '+b)
const range=({min,max,step})=>Array.from({length:1+(max-min)/step},(_,i)=>min+i*step)
const [hotMass,coldMass,starts,capacities]=cal.params.map(range)
const read=values=>cal.measure(values).map(m=>m.value)
assert.deepEqual(defaults(cal),[100,100,80,100])
assert.deepEqual(cal.measure(defaults(cal)).map(m=>m.unit),['℃','kJ','kJ','kJ'])
assert.deepEqual(cal.presets.map(p=>read(p.values)[0].toFixed(2)),['46.81','50.00','38.53'])
assert.equal(cal.views.length,4)
let states=0,models=0,frames=0
for(const h of hotMass)for(const c of coldMass)for(const start of starts){
 let previous=Infinity
 for(const cap of capacities){
  const [end,lost,gained,cup]=read([h,c,start,cap])
  assert.ok(end>20&&end<start&&end<previous)
  if(!cap)near(end,(h*start+c*20)/(h+c))
  if(h===c&&cap)assert.ok(end<(start+20)/2)
  near(lost,4.2*h*(start-end)/1000)
  near(gained,4.2*c*(end-20)/1000)
  near(cup,cap*(end-20)/1000)
  near(lost,gained+cup)
  previous=end
  states++
 }
}
assert.equal(states,5929)

// Inspect the marks actually drawn on the two instrument faces.
function canvas(){
 const text=new Map(),rects=[]
 const context={
  fillText:(s,x,y)=>text.set(String(s),{x,y}),
  fillRect:(x,y,w,h)=>rects.push({x,y,w,h}),
  beginPath(){},arc(){},stroke(){},translate(){},moveTo(){},lineTo(){}
 }
 return {text,rects,getContext:()=>context}
}
const bounds=node=>new T.Box3().setFromObject(node,true)
const position=node=>node.getWorldPosition(new T.Vector3())
function inspect(values){
 const k=makeKit()
 try{
  cal.build(k,values)
  const find=name=>{const part=k.root.getObjectByName(name);assert.ok(part,name);return part}
  const tick=t=>{k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true)}
  tick(0)
  const [end,lost,gained,cup]=read(values)
  const dial=find('temperature-dial'),disk=dial.children.find(o=>o.material?.map).material.map.image
  const angle=n=>Math.atan2(disk.text.get(n).x,-disk.text.get(n).y)
  const hand=dial.children.find(o=>o.isGroup)
  near(90*(-hand.rotation.z-angle('0'))/(angle('90')-angle('0')),end)
  const lcd=find('heat-balance').material.map.image
  const [,hot,cold,vessel]=lcd.rects
  near(hot.x,cold.x);near(cold.x+cold.w,vessel.x);near(hot.w,cold.w+vessel.w)
  near(cold.w/hot.w,gained/lost);near(vessel.w/hot.w,cup/lost)
  for(const q of [lost,gained,cup])assert.ok(lcd.text.has(q.toFixed(2)+' kJ'))
  let digital=false
  k.root.traverse(o=>{
   const labels=o.material?.map?.image.text
   if(labels?.has('℃')&&labels.has(end.toFixed(2)))digital=true
  })
  assert.ok(digital)
  const groups=assemblies(k.root)
  assert.equal(groups.length,10)
  assert.ok(groups.every(part=>part.note&&part.name!=='其余结构'&&Number.isFinite(part.diameter)))
  assert.deepEqual([...k.controls.values()].map(control=>control.index),[0,1,2,3])
  for(const {index,value} of k.controls.values()){
   const next=values.slice()
   next[index]=value
   assert.ok(validValues(cal,next)&&values[index]!==value)
  }
  const water=bounds(find('mixed-water')),liner=bounds(find('cup-liner')),tip=bounds(find('sensor-tip'))
  const lid=k.root.getObjectsByProperty('name','cup-lid')
  assert.equal(lid.length,3)
  near(water.max.y,position(find('meniscus')).y)
  near(water.max.y-water.min.y,(values[0]+values[1])*.0058,1e-6)
  assert.ok(water.min.y>liner.min.y&&water.max.y<liner.max.y&&water.containsBox(tip))
  // Sample around both shafts at their outer radius. Each ray has to clear
  // every layer of the lid, while the material around each bore must remain.
  const down=new T.Vector3(0,-1,0)
  for(const shaft of [find('sensor'),find('stir-shaft')]){
   const r=shaft.geometry.parameters.radiusTop
   for(let i=0;i<24;i++){
    const direction=new T.Vector3(Math.cos(Math.PI*i/12),0,Math.sin(Math.PI*i/12))
    const ray=d=>new T.Raycaster(position(shaft).setY(2).addScaledVector(direction,d),down)
    assert.equal(ray(r+.002).intersectObjects(lid,false).length,0)
    assert.equal(new Set(ray(r+.045).intersectObjects(lid,false).map(hit=>hit.object)).size,3)
   }
  }
  const blades=k.root.getObjectsByProperty('name','stir-blade')
  assert.equal(blades.length,2)
  const start=position(blades[0]),center=position(find('mixed-water'))
  const dialBounds=bounds(dial)
  for(let i=0;i<36;i++){
   tick(i*.063)
   for(const name of ['stir-wheel','stir-crank','stir-grip']){
    assert.ok(bounds(find(name)).max.x<dialBounds.min.x,name+' 与表盘间隙不足')
   }
   for(const blade of blades){
    const b=bounds(blade)
    assert.ok(b.min.y>water.min.y&&b.max.y<water.max.y&&b.max.x<tip.min.x)
    for(const x of [b.min.x,b.max.x])for(const z of [b.min.z,b.max.z]){
     assert.ok(Math.hypot(x-center.x,z-center.z)<find('mixed-water').geometry.parameters.radiusTop)
    }
   }
   frames++
  }
  assert.ok(position(blades[0]).distanceTo(start)>.01)
  tick(0);near(position(blades[0]).distanceTo(start),0)
  models++
 }finally{dispose(k.root)}
}

const original=globalThis.document
try{
 globalThis.document={createElement:canvas}
 for(const p of cal.presets)inspect(p.values)
 for(const h of [50,200])for(const c of [50,200])for(const start of [40,90])for(const cap of [0,200])inspect([h,c,start,cap])
 console.log('绝热量热器 · '+states+' 组热平衡 · '+models+' 次构建 · '+frames+' 帧搅拌间隙通过')
}finally{
 if(original===undefined)delete globalThis.document
 else globalThis.document=original
}
