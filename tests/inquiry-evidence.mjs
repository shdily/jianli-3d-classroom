// Cross-check the quantities students can actually read at the chosen step.
import assert from 'node:assert/strict'
import {catalog} from '../src/library.js'
import {activities} from '../src/activities.js'
import {models} from '../src/models.js'
import {makeKit,dispose} from '../src/primitives.js'

const context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>context})}
let checked=0
function observe(id,verify){
 const q=activities.find(x=>x.id===id)
 const c=catalog.find(x=>x.id===q.course)
 for(const v of [q.a,q.b]){
  const k=makeKit()
  try{
   models[q.course](k,v,q.step)
   k.ticks.forEach(f=>f(.5))
   k.flush?.()
   const formula=c.build(v).steps[q.step].formula
   verify(v,formula,k.labels.map(l=>l.text).join(' '),q.expected,k)
  }finally{dispose(k.root)}
 }
 checked++
}
observe('h-complementary-launches',([v,a],formula,labels,expected)=>{
 const rad=a*Math.PI/180
 const time=2*v*Math.sin(rad)/9.8
 const t=time.toFixed(2)+' s',r=(v*Math.cos(rad)*time).toFixed(2)+' m'
 assert(formula.includes(t)&&labels.includes(t)&&labels.includes(r))
 assert(expected.includes(t)&&expected.includes(r))
})
observe('h-incline-inertia',([a,m],formula,labels,expected)=>{
 const weight=(9.8*m).toFixed(1)+' N'
 const force=(9.8*m*Math.sin(a*Math.PI/180)).toFixed(1)+' N'
 assert(formula.includes(force)&&labels.includes(weight)&&labels.includes(force))
 assert(expected.includes(weight)&&expected.includes(force))
})
observe('h-pascal-last-step',([n,column],formula,labels,expected)=>{
 let row=[1]
 for(let i=1;i<n;i++)row=Array.from({length:i+1},(_,j)=>(row[j-1]||0)+(row[j]||0))
 const left=row[column-1],right=row[column]
 const sum=left+'+'+right+'='+(left+right)
 assert(formula.replaceAll(' ','').includes(sum)&&expected.replaceAll(' ','').includes(sum))
})
observe('h-hyperbola-range-fix',([a,c],formula,labels,expected)=>{
 const sum=2*a+2*2.5
 assert(formula.endsWith('= '+2*a))
 assert(expected.includes(sum<2*c?'没有符合记录的位置':'有两个位置'))
})
observe('h-survey-circumradius',([length,angle],formula,labels,expected)=>{
 const C=180-angle-60
 assert(formula.endsWith('= '+C+'°'))
 assert(expected.includes(String(+((length/2)/Math.sin(C*Math.PI/180)).toFixed(2))+' m'))
})
observe('m-oxygen-pairs',([neutrons],formula,labels,expected)=>{
 const symbol=String(8+neutrons).split('').map(n=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[n]).join('')+'O'
 assert(formula.startsWith(symbol)&&expected.includes(symbol))
})
observe('h-thylakoid-granum',([part],formula,labels,expected,k)=>{
 const name=part===2?'类囊体膜':'基粒'
 assert(labels.includes(name)&&expected.includes(name))
 const stacks=[]
 let count=0
 k.root.traverse(o=>{
  if(o.name==='thylakoid')count++
  if(o.name==='granum')stacks.push(o.children.filter(x=>x.name==='thylakoid').length)
 })
 // The uppermost disc of the second stack can lift independently.
 assert.equal(count,30)
 assert.equal(stacks[1]+1,7)
 assert.equal(stacks[3],5)
})
// A constant bond angle does not show which endpoints students see.
function endpoints(k,labels){
 const atoms=[]
 k.root.traverse(o=>{
  if(o.geometry?.type==='SphereGeometry'&&o.geometry.parameters.radius===.305)atoms.push(o.position.clone().normalize())
 })
 assert.equal(atoms.length,4)
 const chosen=atoms.filter((p,i)=>labels.includes('H'+(i+1)))
 assert.equal(chosen.length,2)
 return {atoms,chosen}
}
observe('u-methane-mirror-planes',([pair],formula,labels,expected,k)=>{
 const {atoms,chosen}=endpoints(k,labels)
 const normal=chosen[0].clone().cross(chosen[1]).normalize()
 const plane=pair===1?'y＝z':'x＝y'
 assert(expected.includes(plane))
 for(const v of chosen)assert.equal(v[plane[0]],v[plane[2]])
 for(const v of atoms){
  const reflected=v.clone().reflect(normal)
  const target=atoms.find(other=>other.distanceTo(reflected)<1e-6)
  assert(target)
  assert.equal(target===v,chosen.includes(v))
 }
})
observe('u-methane-axial-projection',([pair],formula,labels,expected,k)=>{
 const {atoms,chosen}=endpoints(k,labels)
 const projected=chosen[1].clone().sub(chosen[0]).projectOnPlane(atoms[0]).length()
 assert(Math.abs(projected-(pair===1?Math.sqrt(8)/3:Math.sqrt(8/3)))<1e-6)
 assert(expected.includes(projected.toFixed(3)))
})
observe('u-octa-face-colors',([site],formula,labels,expected,k)=>{
 const vertices=[],counts=[0,0,0]
 k.root.traverse(o=>{if(o.name.startsWith('ligand-'))vertices.push(o)})
 assert.equal(vertices.length,6)
 // Three mutually adjacent vertices identify exactly one triangular face.
 for(const [i,a] of vertices.entries())for(const [j,b] of vertices.entries()){
  if(i>=j)continue
  for(const c of vertices.slice(j+1)){
   if([[a,b],[b,c],[c,a]].every(([v,w])=>Math.abs(v.position.dot(w.position))<1e-6)){
    counts[[a,b,c].filter(o=>o.name==='ligand-B').length]++
   }
  }
 }
 assert.deepEqual(counts,site===5?[0,8,0]:[2,4,2])
 assert(expected.includes(counts.join('、')))
})
// Some steps have fixed text. Determine the eclipse from the actual
// apparent discs and check both the station label and its anchor.
for(const suffix of ['new-moon','rim-crossings','map-route','ray-pairs']){
 observe('p-eclipse-'+suffix,([station],formula,labels,expected,k)=>{
  const sun=k.root.getObjectByName('sun-image'),moon=k.root.getObjectByName('moon-image')
  const a=sun.geometry.parameters.radiusTop,b=moon.geometry.parameters.radiusTop
  const separation=Math.abs(moon.position.x-sun.position.x)
  const view=separation+a<b?'日全食':separation<a+b?'日偏食':'看不到日食'
  assert.equal(view,['日全食','日偏食','看不到日食'][station-1])
  const tag=k.labels.find(l=>l.text===station+' 号站 · '+view)
  assert(tag&&tag.anchor.parent===moon.parent)
  assert(tag.anchor.position.x>moon.position.x+b)
 })
}
for(const suffix of ['handoff-flash','call-button','filament-ends','state-cards']){
 observe('p-circuit-'+suffix,([a,b],formula,labels,expected,k)=>{
  const on=!!(a&&b)
  assert.equal(!!k.root.getObjectByName('pulse'),on)
  assert.equal(k.root.getObjectByName('bulb').material.emissive.getHex()>0,on)
  assert(labels.includes(on?'灯亮':'灯灭'))
 })
}
for(const suffix of ['angle-projection','second-shell','adjacent-vacancies','axis-order']){
 observe('h-carbon-'+suffix,([index],formula,labels,expected,k)=>{
  const center=k.root.getObjectByName('focus-carbon').position
  const first=[],outer=[]
  k.root.traverse(o=>{
   if(o.name==='near-carbon')first.push(o.position.clone().sub(center))
   if(o.name==='outer-carbon'&&!o.userData.layer)outer.push(o.position.clone().sub(center))
  })
  const n=index===1?4:3
  assert.equal(first.length,n)
  const length=first[0].length()
  const second=outer.filter(p=>first.some(f=>Math.abs(f.distanceTo(p)-length)<1e-6))
  assert.equal(second.length,n*(n-1))
  for(const v of first.slice(1)){
   const axis=first[0].clone().normalize()
   assert(Math.abs(v.dot(axis)/length+1/(n-1))<1e-6)
   const rotated=v.clone().applyAxisAngle(axis,2*Math.PI/(n-1))
   assert(first.some(p=>p!==v&&p.distanceTo(rotated)<1e-6))
  }
 })
}
console.log(checked+' 项探究的条件、读数与模型证据核对通过')
