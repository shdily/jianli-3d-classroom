// Independent physics and mechanical checks. Each variable combination is
// exercised numerically, with selected extremes built as actual Three scenes.
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {experiments} from '../src/instrument-lab.js'
const near=(a,b,tol=1e-8)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tol,a+' ≠ '+b)
const lab=id=>experiments.find(x=>x.id==='instrument-'+id)
const tau=2*Math.PI
function visit(x,f){
 const p=x.params,values=[]
 const cross=i=>{
  if(i===p.length){f(values.slice());cases++;return}
  const v=p[i]
  for(let j=0;j<=Math.round((v.max-v.min)/v.step);j++){values[i]=v.min+j*v.step;cross(i+1)}
 }
 cross(0)
}
let cases=0,sceneCount=0,frameCount=0
function scene(x,nums,check){
 const k=makeKit(),object=x.build(k,nums),find=name=>{
  const obj=k.root.getObjectByName(name)
  assert.ok(obj,'未找到 '+name)
  return obj
 }
 assert.ok(k.controls.size>0)
 for(const [o,{index,value}] of k.controls){
  assert.ok(o.parent&&x.params[index])
  const p=x.params[index]
  assert.ok(value>=p.min&&value<=p.max)
  near((value-p.min)/p.step,Math.round((value-p.min)/p.step))
 }
 for(let i=0;i<x.views.length;i++){
  object.setView?.(i)
  for(const t of [0,.26,.806,1.12,2.45,12]){
   object.update?.(t)
   k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld()
   k.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
   check(find,i,t,k)
   frameCount++
  }
 }
 dispose(k.root);sceneCount++
}
visit(lab('microscope'),([o,p,s])=>{
 const x=lab('microscope'),[fov,mag,q]=x.measure([o,p,s]).map(m=>m.value)
 near(fov*mag,180)
 near(mag,[40,100,400][o])
 near(q*p,1000*fov)
 if(p===50&&[-100,0,100].includes(s))scene(x,[o,p,s],(find,i)=>{
  const objective=find('objective-'+mag/10),pos=objective.getWorldPosition(new T.Vector3())
  near(pos.x,-1.33);near(pos.z,0)
  assert.equal(objective.visible,i!==3)
  assert.equal(find('transmission').visible,i===3)
  assert.equal(find('microscope-shell').visible,i!==3)
  near(find('specimen').position.x+1.33,s*.00024)
  near(find('field-probe').position.x/(2*1.115),-s/(1000*fov))
 })
})
visit(lab('balance'),([m,n,s])=>{
 const x=lab('balance'),[delta,right,left]=x.measure([m,n,s]).map(m=>m.value)
 near(right,10*n+5*s);near(left,m);near(left-right,delta)
 if([10,65,100].includes(m)&&[0,1,6,10].includes(n))scene(x,[m,n,s],(find,i,t,k)=>{
  const beam=find('balance-beam'),a=find('balance-left'),b=find('balance-right')
  for(const pan of [a,b]){
   const normal=pan.getWorldQuaternion(new T.Quaternion())
   near(Math.abs(normal.w),1)
   const world=pan.getWorldPosition(new T.Vector3())
   near(world.distanceTo(beam.position),2.025)
   assert.ok(world.y-2.095-.086>-1.49,'秤盘撞底')
  }
  near(a.position.x+b.position.x,0)
  assert.equal(Math.sign(beam.rotation.z),Math.sign(delta))
  assert.equal(b.children.filter(o=>o.name.startsWith('weight-')).length,n)
  assert.equal(Boolean(k.root.getObjectByName('fine-weight')),!!s)
  if(t>=12)near(500*Math.tan(beam.rotation.z),delta,.0001)
 })
})
visit(lab('scope'),([f,a,i,j])=>{
 const x=lab('scope'),v=[f,a,i,j],sx=[.2,.5,1][i],sy=1+j
 const [period,pp,xdiv,ydiv]=x.measure(v).map(m=>m.value)
 near(period*f,1);near(period,xdiv*sx);near(pp,2*a);near(pp,ydiv*sy)
 assert.ok(xdiv<=10&&ydiv<=8)
 if([.5,2].includes(f)&&[1,3].includes(a))scene(x,v,(find,h,t)=>{
  assert.equal(find('scope-housing').visible,h!==3)
  assert.equal(find('scope-crt').visible,h===3)
  const p=find('scope-spot').position,step=.338
  near(p.y/step*sy,a*Math.sin(tau*f*sx*(p.x/step+5)))
  const end=new T.Vector3(0,.5,0).applyMatrix4(find('beam-link-2').matrix)
  near(end.x,p.x);near(end.y,p.y)
  if(h===1&&t===0){
   const arr=find('scope-curve').geometry.attributes.position
   for(let k=0;k<arr.count;k+=2){
    const u=(arr.getX(k)+arr.getX(k+1))/(2*step)+5
    near((arr.getY(k)+arr.getY(k+1))*sy/(2*step),a*Math.sin(tau*f*sx*u),1e-5)
   }
  }
 })
})
visit(lab('spectrometer'),([nm,n,m])=>{
 const x=lab('spectrometer'),v=[nm,n,m],order=[-2,-1,1,2][m]
 const [deg,d,span]=x.measure(v).map(m=>m.value)
 const rad=deg*Math.PI/180
 near(1000*d*Math.sin(rad),order*nm)
 near(d*n,1000);near(span,2*Math.abs(deg))
 if([450,650].includes(nm))scene(x,v,(find,i)=>{
  near(find('spectrometer-index').rotation.y,-rad)
  near(find('telescope-arm').rotation.y,-rad)
  assert.equal(find('wavelength-fan').visible,i===1)
  assert.equal(find('spectrometer-angle').visible,i===3)
  for(let j=0;j<3;j++){
   const p=find('light-packet-'+j).position
   near(p.z,p.x*Math.tan(rad))
   assert.ok(Math.hypot(p.x,p.z)<=(i===1?3.18:1.5))
  }
 })
})
visit(lab('micrometer'),([turn,index])=>{
 const x=lab('micrometer'),v=[turn,index],[gap,sleeve,fine]=x.measure(v).map(m=>m.value)
 near(gap*100,50*turn+index);near(gap,sleeve+fine)
 near(sleeve,turn/2);near(fine,index/100)
 if([0,1,25,49].includes(index)&&[0,5,8].includes(turn))scene(x,v,(find,j)=>{
  const spindle=find('spindle'),drum=find('micrometer-thimble')
  near(spindle.position.x+2.387,.334*gap)
  near(drum.position.x+.073,.334*gap)
  near(spindle.rotation.x,tau*gap/.5)
  near(Math.abs(find('aligned-division').getWorldQuaternion(new T.Quaternion()).w),1)
  assert.equal(find('micrometer-thread').visible,j===3)
  assert.equal(find('fixed-nut').visible,j===3)
  assert.equal(find('micrometer-sleeve').visible,j!==3)
  assert.equal(find('gauge-block').visible,gap!==0)
 })
})
assert.equal(experiments.length,5)
console.log('精密仪器 · 5 台 · '+cases+' 组参数 · '+sceneCount+' 次三维构建 · '+frameCount+' 个视角/时刻组合通过')
