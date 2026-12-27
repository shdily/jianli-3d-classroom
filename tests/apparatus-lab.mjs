// Independent physics and mechanical checks. Each variable combination is
// exercised numerically, with selected extremes built as actual Three scenes.
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {experiments} from '../src/apparatus-lab.js'
const near=(a,b,tol=1e-8)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tol,a+' ≠ '+b)
const lab=id=>experiments.find(x=>x.id==='apparatus-'+id)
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
visit(lab('spring'),v=>{
 const [m,j,g]=v,k=[50,100][j]
 const [extension,force,stored]=lab('spring').measure(v).map(n=>n.value)
 near(force,g*m/1000)
 near(extension,k===100?.01*m*g:.02*m*g)
 near(stored,.5*k*(extension/1000)**2*1000)
 if([0,300,500].includes(m)&&[2,9.8,10].includes(g))scene(lab('spring'),v,(find,i)=>{
  near(find('spring-slider').position.y,.967-.01571*extension)
  near(find('dial-hand').rotation.z,-1.35*Math.PI*(force/5-.5))
  assert.equal(find('spring-shield').visible,i!==2)
  if(m>0){
   const stack=find('spring-weights')
   assert.ok(stack.getWorldPosition(new T.Vector3()).y-.21-.028*m/25>-2.123)
  }
 })
})
visit(lab('atwood'),v=>{
 const [ml,mr,secs]=v
 const [a,tension,drop,speed]=lab('atwood').measure(v).map(n=>n.value)
 near(ml*.001*(9.8+a),tension);near(mr*.001*(9.8-a),tension)
 near(speed,secs*a);near(drop,50*secs*speed)
 if([100,150,300].includes(ml)&&[100,150,300].includes(mr)&&[.1,.2,.3].some(x=>Math.abs(x-secs)<1e-9))scene(lab('atwood'),v,(find,i,t)=>{
  const sec=i===1?secs:Math.min(secs,(t%(8*secs+1.22))/8),d=.5*a*sec**2*3.264
  near(find('atwood-mass-0').position.y,-.341+d)
  near(find('atwood-mass-1').position.y,-.341-d)
  near(find('atwood-wheel').rotation.z,-d/.681)
  near(find('atwood-end').position.y,-.341-.03264*drop)
  near(find('atwood-cable-0').scale.y+find('atwood-cable-1').scale.y,2*(1.224+.341-.365))
 })
})
visit(lab('photometer'),v=>{
 const [I,J,d]=v
 const [delta,left,right,x]=lab('photometer').measure(v).map(n=>n.value)
 near(delta,left-right);near(left*d*d,I);near(right*(2-d)**2,J)
 near(I*(2-x)**2,J*x*x)
 if([4,16,64].includes(I)&&[4,36,64].includes(J)&&[.4,1,1.6].some(a=>Math.abs(a-d)<1e-9))scene(lab('photometer'),v,(find)=>{
  near(find('photometer-probe').position.x,(d-1)*2.423)
  near(find('photometer-zero').position.x,.95*delta/(left+right))
 })
})
visit(lab('rings'),v=>{
 const [w,R,m]=v
 const [r,d,r2,thickness]=lab('rings').measure(v).map(n=>n.value)
 near(d,2*r);near(r*r,r2);near(2*thickness,w*m)
 near((r/1000)**2,2*R*thickness*1e-9,1e-16)
 assert.ok(r<3.2)
 if([450,550,650].includes(w)&&[.6,.8,1.4].some(a=>Math.abs(a-R)<1e-9)&&[1,4,9].includes(m))scene(lab('rings'),v,(find,i)=>{
  assert.equal(find('film-front').visible,i!==1)
  assert.equal(find('film-section').visible,i===1)
  const right=find('rings-edge-1').position.x,left=find('rings-edge--1').position.x
  near(right-left,.904*d/3.2)
  for(const s of [-1,1])near(find('film-gap-'+s).userData.nm,thickness)
  assert.ok(Math.abs(find('rings-dot').position.x)<=right+1e-8)
 })
})
console.log('经典物理通过',cases,'组合法读数',sceneCount,'次构建',frameCount,'个镜头时刻')

