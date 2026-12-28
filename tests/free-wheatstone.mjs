import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,measure} from '../src/free/wheatstone.js'
import {Museum} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,tol=2e-7)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
const {slots}=lab,volts=[0,1,2,3,4,6],arms=[100,200,300,400,600]
const variable=[100,150,200,250,300,350,400,450,500,550,600],meter=[Infinity,100,200,500,1000]
assert.deepEqual(slots[0].options,volts.map(u=>u?u+' V':'断电'))
assert.deepEqual(slots.slice(1,5).map(r=>r.options.map(parseFloat)),[arms,arms,arms,variable])
assert.deepEqual(slots[5].options,['断开','100 Ω','200 Ω','500 Ω','1000 Ω'])
assert.equal(lab.clockScale,undefined)

// Solve the loaded circuit directly by KCL at A and B. Multiply each
// equation by the product of its incident resistances, then use Cramer's
// rule. Keep integer numerators for exact rounding at half a display step.
function reference([s,i,j,k,r,g]){
 const U=volts[s],a=arms[i],b=arms[j],c=arms[k],x=variable[r],G=meter[g]
 const open=[U*(b*c-a*x),(a+b)*(c+x)]
 if(!g)return [[U*b,a+b],[U*x,c+x],open,[0,1]]
 const l=G*(a+b)+a*b,h=G*(c+x)+c*x
 const det=l*h-a*b*c*x
 const na=U*G*(b*h+a*b*x),nb=U*G*(x*l+b*c*x)
 const current=((na-nb)/G)*1000
 return [[na,det],[nb,det],open,[current,det]]
}
function round([n,d]){
 assert(Number.isSafeInteger(n)&&Number.isSafeInteger(d))
 const scaled=2000n*BigInt(Math.abs(n))+BigInt(d)
 return Math.sign(n)*Number(scaled/(2n*BigInt(d)))/1000
}
const counts={off:0,open:0,null:0,left:0,right:0}
const layouts=new Map(),remember=v=>layouts.set(v.join(),v)
for(const row of lab.presets)remember(row.values)
let max=0
for(let s=0;s<6;s++)for(let a=0;a<5;a++)for(let b=0;b<5;b++)for(let c=0;c<5;c++){
 for(let x=0;x<11;x++)for(let g=0;g<5;g++){
  const v=[s,a,b,c,x,g],f=reference(v)
  const [Va,Vb,Voc,Ig]=f.map(([n,d])=>n/d)
  const m=measure(v),{headline,readings,detail}=lab.solve(v)
  assert.deepEqual([m.U,m.R1,m.R2,m.R3,m.Rx,m.Rg],[volts[s],arms[a],arms[b],arms[c],variable[x],meter[g]])
  for(const [key,target] of Object.entries({Va,Vb,Voc,Ig}))near(m[key],target,1e-11)
  assert.deepEqual(readings,[
   ['A 点电势',round(f[0])+' V'],['B 点电势',round(f[1])+' V'],
   ['开路电压',round(f[2])+' V'],['检流电流',round(f[3])+' mA']
  ],v.join())
  const state=!s?'off':!g?'open':!Ig?'null':Ig>0?'right':'left'
  counts[state]++
  assert.equal(m.closed,!!g)
  assert.equal(m.balanced,state==='null')
  assert.equal(m.duration,Ig?5:0)
  assert.equal(headline,{off:'电源已断开',open:'检流支路已断开',null:'电桥平衡',
   left:'B → A，指针左偏',right:'A → B，指针右偏'}[state])
  if(!s)near(m.Rth,1/(1/(m.R1+m.R3)+1/(m.R2+m.Rx)))
  else{
   near(m.Rth,1/(1/m.R1+1/m.R2)+1/(1/m.R3+1/m.Rx))
   near((m.U-Va)/m.R1+(m.U-Vb)/m.R3,Va/m.R2+Vb/m.Rx)
   if(g)near(Va-Vb,Ig*m.Rg/1000)
   if(Ig)assert.equal(detail.includes('无法精确调到'),!variable.includes(m.R2*m.R3/m.R1))
  }
  if(Math.abs(Ig)>max){max=Math.abs(Ig);if(max>15)remember(v)}
 }
}
assert.deepEqual(counts,{off:6875,open:6875,null:1500,left:14120,right:11880})
near(max,300/19)
remember([0,0,0,0,0,0]);remember([5,4,0,0,10,1]);remember([5,0,4,4,0,1])
for(let j=0;j<11;j++)remember([j%6,j%5,(j+1)%5,(j+2)%5,j,(j+3)%5])

const pos=o=>o.getWorldPosition(new T.Vector3()),bounds=o=>new T.Box3().setFromObject(o,true)
function touch(first,second,axis){
 const a=bounds(first),b=bounds(second)
 near(a.max[axis],b.min[axis])
 for(const k of ['x','y','z'])if(k!==axis){
  assert(Math.min(a.max[k],b.max[k])>Math.max(a.min[k],b.min[k]),first.name+' 未接到 '+second.name)
 }
}
const cameras=[new T.OrthographicCamera(-1,1,1,-1,.04,98),new T.PerspectiveCamera(30,1.6,.04,98)]
for(const [i,camera] of cameras.entries()){
 Museum.prototype.aim.call({camera,yaw:.09*i,pitch:.1*i,lab:true,distance:16,
  focus:new T.Vector3(),scale:1,dimensions:[960,600],config:{width:9.3,height:5.7}})
}
const ray=new T.Raycaster()
let frames=0,picks=0
function check(root,point,test){
 for(const camera of cameras){
  const p=point.clone().project(camera)
  assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1)
  ray.setFromCamera(p,camera)
  const hit=ray.intersectObjects(root.children,true)[0]
  assert(hit)
  test(hit.object)
  picks++
 }
}
for(const values of layouts.values()){
 const m=measure(values),{root,stops,duration,update}=lab.create(values)
 const get=(name,child)=>child?root.getObjectByName(name).getObjectByName(child):root.getObjectByName(name)
 root.updateMatrixWorld(true)
 near(duration,m.duration)
 function pick(obj,slot,value,slide=false){
  check(root,pos(obj),o=>{
   while(o&&o.userData.slot===undefined)o=o.parent
   assert.equal(o?.userData.slot,slot,obj.name+' 槽位')
   if(value!==undefined)assert.equal(o.userData.value,value,obj.name+' 档位')
   if(slide)assert(o.userData.slide)
  })
 }
 for(const [i,slot] of slots.entries())pick(get(slot.name),i)
 for(let i=0;i<6;i++)pick(get('电源键'+i),0,i)
 for(let i=0;i<5;i++)pick(get('内阻键'+i),5,i)
 for(let i=1;i<=4;i++)pick(get(slots[i].name,'标牌'),i)
 pick(get('调零手柄'),4,undefined,true)
 assert.equal(stops.length,11)
 near(stops[values[4]].distanceTo(pos(get('调零手柄'))),0)
 touch(get('轨道'),get('调零手柄'),'z')
 // The centre of the carriage bears on the key, the two lips on the
 // shoulders. A single flat block would touch the rail but have no guide.
 const guide=get('调零滑轨'),rail=bounds(get('轨道')),handle=get('调零手柄')
 const at=pos(handle)
 for(const dy of [-.036,0,.036]){
  const p=new T.Vector3(at.x+.031,at.y+dy,0)
  ray.set(p.clone().setZ(.48),new T.Vector3(0,0,-1))
  const support=ray.intersectObject(guide,true)[0].point.z
  near(support,rail.max.z+(dy?0:.043))
  ray.set(p.clone().setZ(.31),new T.Vector3(0,0,1))
  near(ray.intersectObject(handle,true)[0].point.z,support)
 }
 // On the right the panel curves away before the outer screw head.
 // Test the entire flat foot, including the corners of its actual mesh.
 for(const side of [-1,1]){
  const edge=side>0?rail.max.x:rail.min.x
  ray.set(new T.Vector3(edge+side*.019,at.y,rail.min.z-.01),new T.Vector3(0,0,1))
  const stop=ray.intersectObject(guide,true)[0].object
  const vertices=stop.geometry.attributes.position
  let footprint=0
  for(let j=0;j<vertices.count;j++){
   const p=stop.localToWorld(new T.Vector3().fromBufferAttribute(vertices,j))
   if(Math.abs(p.z-rail.min.z)>1e-6)continue
   ray.set(p.clone().setZ(.45),new T.Vector3(0,0,-1))
   const panel=ray.intersectObject(guide,true).find(h=>h.object!==stop&&h.point.z<=rail.min.z+1e-6)
   near(panel.point.z,p.z)
   footprint++
  }
  assert(footprint>=4)
  assert(side>0?bounds(handle).max.x<edge:bounds(handle).min.x>edge)
 }
 for(const [i,v] of stops.entries()){
  near(pos(get('阻值刻线'+i)).x,v.x)
  near((v.x-stops[0].x)/(stops[10].x-stops[0].x),(variable[i]-100)/500)
 }

 // Check every piece along each conducting path, from the supply to
 // the two dividers, including all four arm pins and both knife contacts.
 const lug=name=>get(name,'接线块')
 const chain=(axis,items)=>{
  const objects=items.map(n=>typeof n==='string'?get(n):n)
  for(let i=1;i<objects.length;i++)touch(objects[i-1],objects[i],axis)
 }
 const power=slots[0].name
 chain('y',[lug('负端'),'负短线',get('负极','插座'),power,get('正极','插座'),'正短线',lug('正端')])
 chain('x',[lug('正端'),'正引线',lug('电源开关座0')])
 chain('x',[lug('电源开关座1'),'正接线',lug('正左'),'正母线',lug('正右')])
 chain('x',[lug('负端'),'负引线',lug('负左'),'负母线',lug('负右')])
 chain('x',[lug('A'),'检流正线','检流计壳','检流负线',lug('检流开关座0')])
 chain('x',[lug('检流开关座1'),'检流回线',lug('B')])
 for(const [i,low,high] of [[1,'A','正左'],[2,'负左','A'],[3,'B','正右'],[4,'负右','B']]){
  const name=slots[i].name
  chain('y',[lug(low),get(name,'下引脚'),get(name,'下端帽')])
  chain('y',[get(name,'上端帽'),get(name,'上引脚'),lug(high)])
  if(i<3)assert(bounds(get(name)).max.x<bounds(get('检流计壳')).min.x)
  else assert(bounds(get(name)).min.x>bounds(get('检流计壳')).max.x)
 }
 for(const [name,slot,on] of [['检流开关',5,m.closed],['电源开关',0,!!m.U]]){
  const blade=get(name,'刀片'),tip=get(name,'手钮'),end=get(name+'座1','触点')
  touch(get(name+'座0','触点'),blade,'z')
  pick(tip,slot,on?0:undefined)
  const contact=get(name).worldToLocal(pos(end))
  if(on){
   near(contact.y,0)
   near(pos(tip).x,pos(end).x)
   touch(end,blade,'z')
  }else assert(Math.abs(contact.y)>.091+.07)
 }
 const pin=get('检流指针'),hand=get('指针本体'),hub=pos(pin)
 const shell=bounds(get('表盘')),seat=bounds(get('轴座')),cap=bounds(get('轴帽'))
 near(shell.max.z,seat.min.z)
 for(let j=-20;j<=20;j++){
  const delta=pos(get('检流刻度'+j)).sub(hub)
  near(Math.atan2(delta.x,delta.y)*60/Math.PI,j)
 }
 let previous
 for(const u of [-1,0,.132,.26,.5,.8,1,1.22,.132,0]){
  update(duration*u);root.updateMatrixWorld(true)
  const reading=-pin.rotation.z*60/Math.PI
  if(u<=0||!duration)near(reading,0)
  else if(u>=1)near(reading,m.Ig)
  else{
   assert.equal(Math.sign(reading),Math.sign(m.Ig))
   if(u===.26)assert(Math.abs(reading)>Math.abs(m.Ig))
  }
  if(u===.132){
   if(previous!==undefined)near(reading,previous)
   previous=reading
  }
  assert(Math.abs(reading)<=20)
  const b=bounds(hand)
  assert(b.min.z>seat.max.z&&b.max.z<cap.min.z)
  assert(b.min.x>shell.min.x&&b.max.x<shell.max.x&&b.min.y>shell.min.y&&b.max.y<shell.max.y)
  check(root,hand.localToWorld(new T.Vector3(0,1.089,0)),o=>assert.equal(o.name,'指针本体'))
  frames++
 }
 dispose(root)
}
console.log('惠斯通电桥通过',counts,layouts.size,'套接线、',frames,'帧指针、',picks,'次射线检查。')
