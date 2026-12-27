// Independent geometry checks for the natural science scenes, without a DOM or GPU.
import assert from 'node:assert/strict'
import {Raycaster,Vector3,Plane,Ray} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {scienceModels} from '../src/science-models.js'
import {biosphereModels} from '../src/biosphere-models.js'
import {changesModels} from '../src/changes-models.js'
import {lifeModels} from '../src/life-models.js'
import {daylight,phases} from '../src/science.js'

const xyz=(...args)=>new Vector3(...args)
const pos=mesh=>mesh.getWorldPosition(xyz())
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} vs ${b}`)
const kit=(model,params,step)=>{
 const k=makeKit()
 k.glow=(position,color,size,parent)=>k.group(position,parent)
 model(k,params,step)
 for(const tick of k.ticks)tick(.33)
 k.root.updateMatrixWorld(true)
 return k
}
const pick=(k,target,offset=0)=>{
 const start=pos(target).add(xyz(offset,8,0))
 const ray=new Raycaster(start,xyz(0,-1,0))
 let mesh=ray.intersectObjects([...k.controls.keys()],true)[0]?.object
 while(mesh&&!k.controls.has(mesh))mesh=mesh.parent
 return k.controls.get(mesh)
}

// Cast a ray through a known physical point after turning the scene.
// A click at the displayed value must leave it unchanged even off-axis.
const oblique=(k,node,point=pos(node))=>{
 const {project}=k.controls.get(node)
 const plane=new Plane(xyz(0,0,1),-(project.planeZ??0))
 const origin=xyz(7,5,8)
 const ray=new Ray(origin,point.clone().sub(origin).normalize())
 const {x,y}=ray.intersectPlane(plane,xyz())
 return project(x,y)
}

for(let step=0;step<4;step++){
 for(let hour=0;hour<24;hour++){
  const k=kit(scienceModels.earth,[hour],step)
  const earth=k.root.getObjectByName('earth-surface')
  const marker=k.root.getObjectByName('earth-marker')
  const border=k.root.getObjectByName('earth-terminator')
  const sun=earth.material.uniforms.lightDir.value.clone().transformDirection(earth.matrixWorld)
  const angle=(hour-12)*Math.PI/12
  const direction=pos(marker).sub(pos(earth)).normalize()
  const label=k.labels.find(l=>l.text===hour+' 时 · '+daylight(hour))
  assert.equal(marker.parent,earth)
  close(sun.distanceTo(xyz(1,0,0)),0)
  close(xyz(0,0,1).transformDirection(border.matrixWorld).dot(sun),1)
  close(direction.distanceTo(xyz(Math.cos(angle),0,-Math.sin(angle))),0)
  close(pos(label.anchor).sub(pos(earth)).normalize().distanceTo(direction),0)
  const light=direction.dot(sun)
  assert.equal(Math.abs(light)<1e-8?direction.z>0?'日出':'日落':light>0?'白昼':'夜晚',daylight(hour))
  assert.deepEqual(pick(k,earth),{index:0,value:(hour+1)%24})
  dispose(k.root)
 }
 for(let i=1;i<=8;i++){
  const k=kit(scienceModels.moon,[i],step)
  assert.equal(k.controls.size,8)
  const station=k.labels.find(l=>l.text==='地球').anchor
  const moon=k.labels.find(l=>l.text==='月球').anchor
  const lineOfSight=pos(moon).sub(pos(station)).normalize()
  const light=k.root.children.find(m=>m.material?.uniforms?.sun).material.uniforms.sun.value
  close(light.z,-lineOfSight.x)
  close(light.x,-lineOfSight.z)
  close((1+light.z)/2,(1-Math.cos((i-1)*Math.PI/4))/2)
  assert.ok(k.labels.some(l=>l.text==='地球视角 · '+phases[i-1]))
  for(const target of k.controls.keys()){
   const d=pos(target).sub(pos(station))
   const slot=(Math.round(Math.atan2(-d.z,d.x)*4/Math.PI)+8)%8+1
   const current=slot===i
   // The invisible touch area is wider than the small station sphere.
   assert.deepEqual(pick(k,target,current?0:.1),{index:0,value:current?i%8+1:slot})
  }
  dispose(k.root)
 }
 for(let progress=0;progress<=100;progress+=5){
  const k=kit(scienceModels.lungs,[progress],step)
  const dots=[...k.controls].filter(([node])=>node.children.some(child=>child.geometry?.type==='TorusGeometry'))
  assert.equal(dots.length,2)
  for(const [node,{project}] of dots){
   const {x,y}=pos(node)
   // Oxygen travels from alveolus to capillary, carbon dioxide travels back.
   assert.equal(project(x)[0],progress)
   assert.equal(oblique(k,node)[0],progress)
   assert.equal(project(x+1)[0]>project(x-1)[0],y>0)
   if(progress===0||progress===100)assert.equal(x>1,(y>0)===(progress===100))
  }
  dispose(k.root)
 }
 for(let angle=0;angle<=120;angle+=10){
  const k=kit(biosphereModels.ethane,[angle],step)
  const [front,back]=k.root.getObjectsByProperty('name','carbon').map(pos)
  const axis=front.clone().sub(back).normalize()
  const bonds=[]
  for(const [side,text,carbon] of [['front','前端 H',front],['rear','后端 H',back]]){
   const get=name=>k.root.getObjectsByProperty('name',side+'-'+name).find(o=>o.userData.index===0)
   const anchor=k.labels.find(l=>l.text.startsWith(text)).anchor
   close(pos(anchor).distanceTo(pos(get('H'))),0)
   const bond=pos(anchor).sub(carbon).projectOnPlane(axis).normalize()
   bonds.push(bond)
   const end=get('end')
   const ring=end.parent.children.find(o=>o.geometry?.type==='TorusGeometry')
   const tip=pos(end)
   close(tip.x,pos(ring).x)
   close(tip.y,pos(ring).y)
   if(side==='rear')assert.deepEqual(oblique(k,end),{0:angle})
  }
  close(bonds[0].dot(bonds[1]),Math.cos(angle*Math.PI/180))
  dispose(k.root)
 }
 for(let i=0;i<12;i++){
  const a=i%6+1,b=i+1
  const k=kit(changesModels.dynamicbalance,[a,b],step)
  for(const [index,name] of ['A','B'].entries()){
   const pointer=k.root.getObjectByName('浓度指针 '+name)
   const disks=k.root.getObjectsByProperty('name','浓度片 '+name)
   close(pos(pointer).y,pos(disks.at(-1)).y)
   assert.deepEqual(oblique(k,pointer),{[index]:[a,b][index]})
   for(const disk of disks){
    const mark=pos(pointer)
    mark.y=pos(disk).y
    assert.equal(oblique(k,pointer,mark)[index],k.controls.get(disk).value)
   }
  }
  dispose(k.root)
 }
 for(let i=3;i<=11;i++){
  const k=kit(changesModels.phscale,[i,14-i],step)
  const fingers=k.root.getObjectsByProperty('name','刻度指针')
  assert.equal(fingers.length,2)
  for(const [j,finger] of fingers.entries()){
   const bead=finger.children.find(o=>o.geometry?.type==='SphereGeometry')
   assert.deepEqual(oblique(k,finger,pos(bead)),{[j]:j===0?i:14-i})
  }
  dispose(k.root)
 }
 for(let i=0;i<7;i++){
  const params=[5*(i%6+1),40+10*i]
  const k=kit(lifeModels.solute,params,step)
  for(const [j,node] of [...k.controls.keys()].entries()){
   const line=pos(node)
   line.z=.473
   assert.deepEqual(oblique(k,node,line),{[j]:params[j]})
  }
  dispose(k.root)
 }
 for(let v=1;v<=6;v+=.5){
  const k=kit(lifeModels.boyle,[v],step)
  assert.equal(oblique(k,k.root.getObjectByName('plot'))[0],v)
  dispose(k.root)
 }
 for(const [model,lo,hi,inc] of [[lifeModels.ecosystem,5,20,5],[lifeModels.diversity,1,7,1]]){
  for(let i=lo;i<=hi;i+=inc){
   const params=[i,lo+hi-i]
   const k=kit(model,params,step)
   const knobs=[...k.controls].filter(([o,c])=>c.project&&o.geometry?.type==='CylinderGeometry')
   assert.equal(knobs.length,2)
   for(const [j,[node]] of knobs.entries())assert.deepEqual(oblique(k,node),{[j]:params[j]})
   dispose(k.root)
  }
 }
}
console.log('Verified solar hours, lunar phases, gas exchange, ethane, equilibrium, pH, mass fractions, isotherms and ecological selectors across 4 views.')
