import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,measure,sample} from '../src/free/mixing.js'
import {dispose} from '../src/primitives.js'
import {Museum} from '../src/museum.js'

const close=(a,b,epsilon=3e-7)=>assert(Math.abs(a-b)<epsilon,a+' ≠ '+b)
const names=['甲水量','甲水温','乙水量','乙水温','注水顺序']
assert.deepEqual(lab.slots.map(s=>s.name),names)
for(const i of [0,2]){
 assert.deepEqual(lab.slots[i].options,['空',...[50,100,150,200,250,300].map(n=>n+' mL')])
 assert.deepEqual(lab.slots[i+1].options,[10,20,30,40,50,60,70,80,90].map(n=>n+' ℃'))
}
assert.deepEqual(lab.slots[4].options,['同时注水','甲先乙后','乙先甲后'])
assert.deepEqual(lab.presets.at(-1),{name:'空台',values:[0,0,0,0,0]})
assert(!lab.clockScale)
const q=x=>String(Math.round(x*10)/10)
const frames=[0,.03,.04,.05,.08,.1,.25,.43,.45,.5,.53,.55,.64,.75,.86,.9,.93,.95,1]
let cases=0,checks=0,layouts=0,steps=0,picks=0
// Check energy relative to 0 ℃, tracking each parcel before it leaves,
// while it falls, and after arrival. Use SI kg and J/(kg·K) here.
for(let i=0;i<=6;i++)for(let k=0;k<=6;k++)for(let j=0;j<=8;j++)for(let l=0;l<=8;l++){
 const a=50*i,b=50*k,ta=(j+1)*10,tb=(l+1)*10
 const temp=a+b?ta+(tb-ta)*b/(a+b):null
 const heat=a?4200*(a/1000)*Math.abs(temp-ta):0
 const delta=a?Math.sign(tb-ta)*Math.abs(temp-ta):null
 for(let order=0;order<=2;order++){
  const v=[i,j,k,l,order],data=measure(v),{readings,headline,detail}=lab.solve(v)
  assert(headline&&detail&&!/undefined|NaN|Infinity/.test(headline+detail))
  assert.equal(data.duration,a+b?8:0)
  assert.equal(data.total,a+b)
  if(a+b)close(data.temp,temp)
  else assert.equal(data.temp,null)
  close(data.heat,heat)
  assert.deepEqual(readings,[
   ['总水量',a+b+' mL'],['混合温度',a+b?q(temp)+' ℃':'—'],
   ['甲水温变',a?(delta<0?'−':delta>0?'+':'')+q(Math.abs(delta))+' ℃':'—'],
   ['传递热量',q(heat)+' J']
  ],v.join())
  let prev=0
  for(const t of frames){
   const s=sample(v,t*8)
   for(const n of [s.leftA,s.leftB,s.flightA,s.flightB,s.inA,s.inB,s.volume,s.heat])assert(n>=0)
   close(s.leftA+s.flightA+s.inA,a);close(s.leftB+s.flightB+s.inB,b)
   close(s.inA+s.inB,s.volume)
   assert(s.volume>=prev)
   prev=s.volume
   if(!s.volume)assert.equal(s.temp,null)
   else {
    assert(s.temp>=Math.min(ta,tb)-1e-8&&s.temp<=Math.max(ta,tb)+1e-8)
    const stored=(s.leftA+s.flightA)*ta+(s.leftB+s.flightB)*tb
    close(4200*(stored+s.volume*s.temp)/1000,4200*(a*ta+b*tb)/1000)
    close(s.heat,4200*s.inA*Math.abs(ta-s.temp)/1000)
    close(s.heat,4200*s.inB*Math.abs(tb-s.temp)/1000)
    if(!order&&a&&b)close(s.temp,temp)
   }
   if(t===.5){
    if(!order||!a||!b){close(s.inA,a/2);close(s.inB,b/2)}
    else {close(s.inA,order===1?a:0);close(s.inB,order===2?b:0)}
   }
   if(t===1){
    close(s.volume,a+b);close(s.heat,heat)
    if(a+b)close(s.temp,temp)
   }
   checks++
  }
  cases++
 }
}
assert.equal(cases,11907)
const initial=lab.presets[0].values
assert.deepEqual(initial,[2,7,4,1,1])
assert.equal(sample(initial,4).temp,80)
assert.equal(sample(initial,6).temp,50)
assert.equal(sample(initial,8).temp,40)
assert.equal(sample(initial,8).heat,16800)
for(const t of [2,4,6]){
 const joined=sample([4,5,2,2,0],t)
 const part={2:3/16,4:1/2,6:13/16}[t]
 close(joined.inA,200*part);close(joined.inB,100*part)
 const separate=sample([4,5,2,2,2],t)
 close(separate.inA,t===6?100:0);close(separate.inB,t===2?50:100)
}

const bounds=o=>new T.Box3().setFromObject(o,true)
const pos=o=>o.getWorldPosition(new T.Vector3())
const ray=new T.Raycaster()
function visible(o){
 for(;o;o=o.parent)if(!o.visible)return false
 return true
}
const cameras=[new T.OrthographicCamera(-1,1,1,-1,.04,98),new T.PerspectiveCamera(30,1.6,.04,98)]
for(const [i,camera] of cameras.entries())Museum.prototype.aim.call({
 camera,dimensions:[960,600],yaw:i*.13,pitch:i*.11,lab:true,distance:16,
 focus:new T.Vector3(),scale:1,config:{width:9.3,height:5.7}
})
function pick(root,point,slot,value,slide=false){
 for(const camera of cameras){
  const p=point.clone().project(camera)
  assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1)
  ray.setFromCamera(p,camera)
  let o=ray.intersectObjects(root.children,true).find(i=>visible(i.object))?.object
  while(o&&o.userData.slot===undefined)o=o.parent
  assert.equal(o?.userData.slot,slot,o?.name+' · '+point.toArray())
  if(value!==undefined)assert.equal(o.userData.value,value)
  assert.equal(!!o.userData.slide,slide)
  picks++
 }
}
// Decode the actual seven-segment meshes, including the decimal point and
// empty vessel dashes, independently of the cached display string.
function read(panel){
 const codes=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
 const dot=panel.children.find(o=>o.isMesh)
 const digits=panel.children.filter(o=>o.isGroup).map(o=>{
  const parts=[]
  for(const bar of o.children){
   if(!bar.visible)continue
   const {x,y}=bar.position
   parts.push(x>0?y>0?'b':'c':x<0?y>0?'f':'e':y>0?'a':y<0?'d':'g')
  }
  const on=parts.sort().join('')
  if(!on)return ''
  if(on==='g')return '-'
  const number=codes.indexOf(on)
  assert(number>=0,on)
  return String(number)
 })
 if(dot.visible)digits.splice(2,0,'.')
 const s=digits.join('')
 return s==='---'?'—':s
}
function checkStatic(root,get,v,stops){
 const deck=bounds(get('底座外壳')),base=bounds(get('杯底'))
 close(deck.max.y,base.min.y);close(base.max.y,bounds(get('感温片')).max.y)
 const lip=bounds(get('杯前壁'))
 close(base.max.y,lip.min.y)
 for(const [index,id] of ['甲','乙'].entries()){
  const seat=bounds(get(id+'环形底座')),stand=bounds(get(id+'柜身'))
  const glass=bounds(get(id+'玻璃壁')),valve=bounds(get(id+'阀座'))
  const nozzle=bounds(get(id+'出水嘴'))
  close(index?seat.max.x:seat.min.x,index?stand.min.x:stand.max.x)
  close(deck.max.y,stand.min.y);close(glass.min.y,seat.max.y)
  close(glass.max.y,bounds(get(id+'瓶盖')).min.y)
  close(seat.min.y,valve.max.y);close(valve.min.y,nozzle.max.y)
  assert(nozzle.min.y>lip.max.y)
  assert(nozzle.min.x>bounds(get('杯左壁')).max.x&&nozzle.max.x<bounds(get('杯右壁')).min.x)
  assert(nozzle.min.z>bounds(get('杯后壁')).max.z&&nozzle.max.z<lip.min.z)
  // The outlet must have a continuous open channel through all three
  // fittings. A solid cylinder would conceal the flow at oblique angles.
  const x=pos(get(id+'余水')).x
  const plate=get(id+'水量尺').children.find(o=>o.isMesh)
  const ends=bounds(plate)
  close(ends.min.y,seat.max.y+.057)
  close(ends.max.y,glass.max.y)
  // Sample both margins and the middle of the saddle, where a flat
  // backing would either float clear of the glass or enter the bottle.
  for(const dx of [-.25,-.14,0,.14,.25]){
   const y=seat.max.y+.63
   ray.set(new T.Vector3(x+dx,y,1.2),new T.Vector3(0,0,-1))
   const wallZ=ray.intersectObject(get(id+'玻璃壁'))[0].point.z
   close(ray.intersectObject(plate)[0].point.z,.846)
   ray.set(new T.Vector3(x+dx,y,0),new T.Vector3(0,0,1))
   close(ray.intersectObject(plate)[0].point.z-wallZ,.001)
  }
  for(const part of ['环形底座','阀座','出水嘴']){
   for(let j=0;j<8;j++){
    const a=j*Math.PI/4
    ray.set(new T.Vector3(x+.23*Math.cos(a),1,.23*Math.sin(a)),new T.Vector3(0,-1,0))
    assert.equal(ray.intersectObject(get(id+part)).length,0)
   }
   ray.set(new T.Vector3(x+.29,1,0),new T.Vector3(0,-1,0))
   assert(ray.intersectObject(get(id+part)).length>0)
  }
  for(let i=1;i<=6;i++)pick(root,pos(get(id+'刻线'+i)).add(new T.Vector3(-.202,0,.017)),2*index,i)
  pick(root,new T.Vector3(x+.439,1.55,.64),2*index)
  pick(root,new T.Vector3(x,2.395,.86),2*index+1)
 }
 assert(bounds(get('甲玻璃壁')).max.x<bounds(get('乙玻璃壁')).min.x)
 for(const [j,name] of names.slice(0,4).entries())pick(root,pos(get(name)),j)
 const knob=get('顺序手柄')
 assert.equal(stops.length,3)
 close(bounds(knob).min.z,bounds(get('顺序导轨')).max.z)
 close(pos(knob).distanceTo(stops[v[4]]),0)
 pick(root,stops[v[4]],4,undefined,true)
 for(const [i,s] of lab.slots[4].options.entries()){
  close(stops[i].x,pos(get(s)).x)
  if(i)assert(stops[i].x-stops[i-1].x>1)
  pick(root,pos(get(s)),4,i)
 }
}

const fixtures=new Map()
const remember=v=>fixtures.set(v.join(),v)
for(const {values} of lab.presets)remember(values)
for(const order of [0,1,2]){
 for(const [i,j] of [[0,6],[6,0],[1,6],[6,1],[6,6],[1,1],[3,2]])remember([i,0,j,8,order])
}
remember([1,7,2,2,1])
remember([4,5,2,2,0])
const timeline=[-1,0,.031,.039,.04,.049,.05,.06,.07,.08,.099,.1,.125,.25,.43,.445,.45,.5,.54,.55,.75,.86,.87,.899,.9,.949,.95,1,2,.5,.125,0]
for(const v of fixtures.values()){
 const {root,duration,update,stops}=lab.create(v)
 const get=name=>root.getObjectByName(name)
 root.updateMatrixWorld(true)
 close(duration,v[0]+v[2]?8:0)
 checkStatic(root,get,v,stops)
 const base=bounds(get('杯底')),lip=bounds(get('杯前壁'))
 const width=bounds(get('杯右壁')).min.x-bounds(get('杯左壁')).max.x
 const depth=lip.min.z-bounds(get('杯后壁')).max.z
 const scale=Math.PI*get('甲余水').geometry.parameters.radiusTop**2*1.56/300
 const mid=get('混合水'),amount=get('杯量数字'),temp=get('杯温数字')
 const seen=new Map()
 for(const t of timeline){
  update(duration*t)
  root.updateMatrixWorld(true)
  const s=root.userData.state
  assert.deepEqual(s,sample(v,duration*t))
  assert.equal(read(amount),s.volume.toFixed(0))
  assert.equal(read(temp),s.temp===null?'—':s.temp.toFixed(1))
  assert.equal(read(temp),temp.userData.value)
  assert.equal(read(amount),amount.userData.value)
  assert.equal(mid.visible,s.volume>0)
  const surface=pos(get('杯中液面')).y
  assert(surface<lip.max.y)
  close((surface-base.max.y)*width*depth/scale,s.volume,.0002)
  if(mid.visible){
   close(bounds(mid).min.y,base.max.y)
   close(bounds(mid).max.y,surface)
   close(get('温度计液柱').scale.y,1.54*s.temp/100)
   close(get('水量指示柱').scale.y,1.54*s.volume/600)
  }
  assert.equal(get('温度计液柱').visible,s.temp!==null)
  for(const [id,left,flight] of [['甲',s.leftA,s.flightA],['乙',s.leftB,s.flightB]]){
   const water=get(id+'余水'),jet=get(id+'水柱'),seal=get(id+'阀片')
   const seat=bounds(get(id+'环形底座'))
   assert.equal(water.visible,left>1e-7)
   assert.equal(jet.visible,flight>1e-7)
   if(water.visible){
    const w=bounds(water)
    close(w.min.y,seat.max.y)
    close(w.max.y,pos(get(id+'液面')).y)
    assert(w.max.y<bounds(get(id+'瓶盖')).min.y)
    close(water.scale.y/1.56*300,left)
   }
   if(jet.visible){
    const b=bounds(jet)
    assert(jet.scale.x<.23&&jet.scale.z===jet.scale.x)
    close(pos(jet).x,pos(water).x)
    close(Math.PI*jet.scale.x**2*jet.scale.y/scale,flight)
    assert(b.min.y>=surface-1e-7&&b.max.y<=seat.max.y+1e-7)
    if(left>0){close(b.max.y,seat.max.y);assert(!seal.visible)}
    if(get('水纹'+id).visible){
     close(b.min.y,surface)
     const rim=bounds(get('水纹'+id))
     assert(rim.max.z<lip.min.z&&rim.min.z>bounds(get('杯后壁')).max.z)
    }
   }
  }
  const summary=JSON.stringify([s,mid.material.color.getHex(),read(temp),read(amount)])
  if(seen.has(t))assert.equal(summary,seen.get(t))
  seen.set(t,summary)
  steps++
 }
 layouts++
 dispose(root)
}
console.log('双液混温台通过',cases,'组搭配、',checks,'次质量与能量核算、',layouts,'套流路装配、',steps,'帧液面与读表、',picks,'次正面和斜视点选。')
