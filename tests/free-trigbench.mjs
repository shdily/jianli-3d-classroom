import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,measure} from '../src/free/trigbench.js'
import {Museum} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const near=(x,y,tol=3e-7)=>assert(Math.abs(x-y)<tol,x+' ≠ '+y)
const pos=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
const pi=Math.PI,r=Math.sqrt(3)
const phases=[0,1,2,3,-2,-3],lengths=[3,6,12],levels=[-3,-2,-1.86,-r,-1,0,1,r,1.86,2,3]
const options=lab.slots.map(s=>s.options)
assert.deepEqual(options.map(a=>a.length),[4,3,6,3,5,11])
assert.deepEqual(options[2],['0','π/6','π/3','π/2','-π/3','-π/2'])
assert.deepEqual(options[3],['[0, π/2]','[0, π]','[0, 2π]'])
assert.deepEqual(options[5],['-3','-2','-1.86','-√3','-1','0','1','√3','1.86','2','3'])
assert.equal(lab.measure,measure)
assert(!lab.clockScale)
const label=v=>v< -1e-8?'-'+label(-v):Math.abs(v-r)<1e-8?'√3':
 Math.abs(v-r/2)<1e-8?'√3/2':Math.abs(v-r*1.5)<1e-8?'3√3/2':String(Math.round(v*2)/2)

// On this bench the phase starts at a multiple of π/6. Every subarc
// between successive multiples is monotone, so bisection recovers all
// the roots without inverse trigonometry or explicit critical angles.
function reference([A,j,k,l,mode,n]){
 const omega=j+1,phi=phases[k]*pi/6,end=lengths[l]*pi/6,m=levels[n]
 const f=x=>A*(mode===2?Math.cos:Math.sin)(omega*x+phi)
 const roots=[],values=[]
 const count=lengths[l]*omega
 for(let i=0;i<=count;i++){
  const x=end*i/count,y=f(x)
  values.push(y)
  if(Math.abs(y-m)<1e-9)roots.push(x)
  else if(i&&Math.abs(values[i-1]-m)>1e-9&&(values[i-1]-m)*(y-m)<0){
   let left=end*(i-1)/count,right=x
   for(let step=0;step<50;step++){
    const mid=(left+right)/2
    if((f(mid)-m)*(y-m)>0)right=mid
    else left=mid
   }
   roots.push((left+right)/2)
  }
 }
 return {A,omega,phi,end,mode,m,roots,f,min:Math.min(...values),max:Math.max(...values)}
}
let empty=0,cases=0,tangents=0,endpoints=0,picks=0,frames=0
const models=new Map()
const remember=v=>models.set(v.join(),v)
for(const {values} of lab.presets)remember(values)
for(let i=0;i<4;i++)for(let j=0;j<3;j++)for(let k=0;k<6;k++)for(let l=0;l<3;l++){
 for(let mode=0;mode<5;mode++)for(let n=0;n<11;n++){
  const v=[i,j,k,l,mode,n],s=measure(v),result=lab.solve(v)
  if(!i){
   assert.equal(s.duration,0)
   assert.deepEqual(result.readings.map(a=>a[1]),Array(4).fill('—'))
   assert.deepEqual(s.roots,[])
   empty++
   continue
  }
  cases++
  const ref=reference(v)
  for(const field of ['A','omega','phi','end','mode','m','min','max'])near(s[field],ref[field])
  assert.equal(s.duration,8)
  near(s.period,2*pi/ref.omega)
  assert.equal(s.cosine,mode===2)
  assert.equal(s.roots.length,ref.roots.length,v.join())
  for(const [index,x] of s.roots.entries()){
   near(x,ref.roots[index],1e-11)
   near(ref.f(x),ref.m,1e-11)
   if(index)assert(x>s.roots[index-1])
   if(x===0||x===s.end)endpoints++
   if(Math.abs(s.m)===i)tangents++
  }
  assert.deepEqual(result.readings,[['振幅',String(i)],['最小正周期',['2π','π','2π/3'][j]],
   ['值域','['+label(ref.min)+', '+label(ref.max)+']'],['交点个数',ref.roots.length+' 个']],v.join())
  assert(!/NaN|undefined|Infinity/.test(result.headline+result.detail))
  if(k===(i+j+l+mode)%6&&l===(i+j+mode)%3&&n===(i+2*j+3*mode)%11)remember(v)
 }
}
assert.deepEqual([empty,cases],[2970,8910])
assert(tangents&&endpoints)
for(const [n,m] of levels.entries()){
 const v=[2,1,2,0,4,n],s=measure(v)
 near(s.min,-r);near(s.max,2)
 assert.equal(s.roots.length===2,m>=r&&m<2)
 assert.equal(lab.solve(v).readings[2][1],'[-√3, 2]')
 if(m===r){assert.equal(s.roots[0],0);near(s.roots[1],pi/6)}
 if(m===2){assert.equal(s.roots.length,1);near(s.roots[0],pi/12)}
 if(m===-r)assert.equal(s.roots[0],s.end)
 if(!m)near(s.roots[0],pi/3)
 remember(v)
}
remember([3,2,5,2,3,10])
remember([3,2,3,2,2,0])
remember([2,2,1,2,1,8])
remember([1,2,0,2,1,5])

const cameras=[new T.PerspectiveCamera(30,1.6,.04,98),new T.OrthographicCamera(-1,1,1,-1,.04,98),new T.PerspectiveCamera(30,1.6,.04,98)]
for(const [i,camera] of cameras.entries()){
 Museum.prototype.aim.call({camera,dimensions:[960,600],yaw:i?0:.28,pitch:[.16,0,1.56][i],lab:true,
  distance:16,focus:new T.Vector3(),scale:1,config:{width:9.3,height:5.7}})
}
const ray=new T.Raycaster()
function checkPick(root,point,slot,drag=false){
 for(const camera of drag?cameras:cameras.slice(0,2)){
  const p=point.clone().project(camera)
  assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1)
  ray.setFromCamera(p,camera)
  let node=ray.intersectObjects(root.children,true)[0]?.object
  while(node&&node.userData.slot===undefined)node=node.parent
  assert.equal(node?.userData.slot,slot,'选中 '+node?.name)
  if(drag)assert(node.userData.slide)
  picks++
 }
}
for(const values of models.values()){
 const {A,omega,phi,end,m,mode,roots}=reference(values)
 const {root,stops,update,duration}=lab.create(values)
 const get=name=>root.getObjectByName(name),at=name=>pos(get(name)),box=name=>bounds(get(name))
 root.updateMatrixWorld(true)
 assert.equal(duration,A?8:0)
 for(const [i,slot] of lab.slots.slice(0,5).entries())checkPick(root,at(slot.name),i)
 assert.equal(stops.length,levels.length)
 near(at('截面手柄').distanceTo(stops[values[5]]),0)
 checkPick(root,stops[values[5]],5,true)
 for(const [i,p] of stops.entries()){
  if(i)assert(p.x>stops[i-1].x)
  assert.equal(get('截面键'+i).userData.value,i)
 }
 // Sample the whole annular bearing face, not just the post centre.
 // The ferrules must sit flat on both beams, even at the rear corners.
 for(const name of ['左立柱','右立柱']){
  const post=at(name),r=get(name).geometry.parameters.radiusTop
  const screen=box('正视面')
  assert.ok(screen.distanceToPoint(post)>r+.001)
  for(const [id,sign] of [['底座',-1],['顶梁',1]]){
   const beam=get(id),surface=sign<0?bounds(beam).max.y:bounds(beam).min.y
   near(sign<0?box(name).min.y:box(name).max.y,surface)
   const dir=new T.Vector3(0,sign,0)
   for(let j=0;j<16;j++){
    const a=2*pi*j/16
    const p=new T.Vector3(post.x+(r+.006)*Math.sin(a),surface,post.z+(r+.006)*Math.cos(a))
    const face=new T.Raycaster(p.clone().addScaledVector(dir,-.2),dir).intersectObject(beam,false)[0]
    const lip=new T.Raycaster(p.clone().addScaledVector(dir,.04),dir.clone().negate()).intersectObject(get('台架'))[0]
    assert.ok(face&&lip&&lip.object!==beam)
    near(face.point.y,surface)
    near(lip.point.y,surface)
   }
  }
 }
 if(!A){assert(!get('动点'));dispose(root);continue}
 const origin=at('原点'),endX=at('终点').x,span=endX-origin.x
 const unit=at('正弦刻1').y-origin.y
 near(origin.z-at('余弦刻3').z,3*unit)
 near(at('正弦刻3').y-origin.y,3*unit)
 near(box('底座').max.y,box('俯视面').min.y)
 near(at('圆心').y,origin.y)
 assert.equal(!!get('正弦线'),mode!==0&&mode!==2)
 assert.equal(!!get('余弦线'),mode===2||mode===3)
 assert.equal(!!get('螺旋线'),mode!==4)
 assert.equal(!!get('截线'),mode!==0)
 if(get('正弦线'))assert(box('正弦线').min.z>box('正视面').max.z)
 if(get('余弦线'))assert(box('余弦线').min.y>box('俯视面').max.y)
 for(const [i,x] of roots.entries()){
  const hit=at('交点'+i)
  near((hit.x-origin.x)*end/span,x)
  near((mode===2?origin.z-hit.z:hit.y-origin.y)/unit,m)
 }
 assert(!get('交点'+roots.length))
 if(A===2&&omega===2&&values[2]===2&&get('正弦线')){
  near((at('M').x-origin.x)*end/span,pi/12)
  near((at('N').x-origin.x)*end/span,pi/3)
  near((at('M').y-origin.y)/unit,2)
  near(at('N').y,origin.y)
 }
 for(const u of [-1,0,1/12,.25,.5,2/3,.75,1,1.25,.351,0]){
  update(u*duration);root.updateMatrixWorld(true)
  const t=Math.min(1,Math.max(0,u)),theta=omega*t*end+phi
  const a=at('动点'),b=at('圆上点'),s=at('正弦点'),c=at('余弦点')
  near(a.x,origin.x+span*t)
  near((a.y-origin.y)/unit,A*Math.sin(theta))
  near((origin.z-a.z)/unit,A*Math.cos(theta))
  near(a.x,s.x);near(a.x,c.x);near(a.y,s.y);near(a.z,c.z)
  near(b.distanceTo(at('圆心')),A*unit);near(b.y,a.y);near(b.z,a.z)
  for(const [name,dot] of [['螺旋线',a],['正弦线',s],['余弦线',c]]){
   const trace=get(name)
   if(!trace)continue
   const {attributes,index,drawRange,parameters}=trace.geometry
   assert(drawRange.count<=index.count)
   near(drawRange.count/index.count,t,1/parameters.tubularSegments+1e-8)
   const radial=parameters.radialSegments
   const last=drawRange.count/(radial*6)*(radial+1)
   const center=new T.Vector3()
   for(let j=0;j<radial;j++)center.add(new T.Vector3().fromBufferAttribute(attributes.position,last+j))
   assert(center.divideScalar(radial).distanceTo(dot)<.048,'绘出的曲线没有跟上动点')
  }
  for(const [j,x] of roots.entries())assert.equal(get('交点'+j).children[0].visible,x<=t*end+1e-9)
  frames++
 }
 dispose(root)
}
console.log('螺旋与正弦通过',empty,'组空台、',cases,'组函数，含',tangents,'次相切、',endpoints,
 '次端点命中。',models.size,'套模型、',frames,'帧投影与曲线、',picks,'次点选。')
