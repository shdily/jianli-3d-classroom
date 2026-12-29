import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'
import {bridgeworksModels} from '../src/bridgeworks-models.js'

const v=(...p)=>new T.Vector3(...p),world=o=>o.getWorldPosition(v())
const box=o=>new T.Box3().setFromObject(o,true)
const ray=new T.Raycaster(),error={},groups={}
ray.layers.enableAll()
let scenes=0,frames=0,propGap=Infinity
function hit(mesh,p,d){
 ray.set(p,d)
 const point=ray.intersectObject(mesh,false)[0]?.point
 assert(point,'未命中接合面 '+(mesh.userData.assembly?.name??mesh.geometry.type))
 return point
}
function near(key,delta){
 error[key]=Math.max(error[key]??0,Math.abs(delta))
 assert(Math.abs(delta)<5e-7,key+' '+delta)
}
function join(name,left,right,p,d,length){
 const q=p.clone().addScaledVector(d,length)
 near(name,hit(left,p,d).distanceTo(hit(right,q,d.clone().negate())))
}
function scene(id,params,run){
 const k=makeKit()
 k.glow=()=>{}
 bridgeworksModels[id](k,params,scenes++%4)
 const parts=studyParts(k,{id})
 assert(parts.every(p=>p.note?.length>10&&p.nodes.length))
 groups[id]=Math.max(groups[id]??0,parts.length)
 const tick=t=>{
  k.ticks.forEach(f=>f(t))
  k.flush?.()
  k.root.updateMatrixWorld(true)
  frames++
 }
 tick(0)
 run(Object.fromEntries(parts.map(p=>[p.name,p.nodes])),tick)
 dispose(k.root)
}

for(const r of [2,3,4])for(let angle=30;angle<=150;angle+=15)scene('dihedral',[r,angle],(p,tick)=>{
 const hinges=p.公共棱与铰链.filter(m=>m.geometry.type==='LatheGeometry')
 for(const [page,a,count] of [['固定页',0,3],['活动页',angle*Math.PI/180,4]]){
  const ears=p[page+'铰耳'],spine=p[page][3],d=v(Math.cos(a),Math.sin(a),0)
  assert.equal(ears.length,count)
  for(const ear of ears){
   const barrel=hinges.find(m=>world(m).z===world(ear).z)
   assert(barrel)
   for(const lateral of [-.011,-.005,.003,.011])for(const z of [-.122,.12]){
    const center=world(ear).add(v(-d.y*lateral,d.x*lateral,z))
    join('铰耳与轴套',ear,barrel,center,d,.18)
    join('铰耳与页框',spine,ear,center,d,.18)
   }
  }
 }
 const a=world(p['固定页端点 A'][0]),b=world(p['活动端点 B'][0])
 for(const t of [.35,.97,1,0]){
  tick(t)
  near('间距示踪',world(p['外缘间距 AB'][1]).distanceTo(a.clone().lerp(b,t)))
 }
})

for(let d=2;d<=6;d++)for(let h=1;h<=4;h++)scene('lineplane',[d,h],(p,tick)=>{
 const [base,,...feet]=p.水平地面
 for(const foot of feet.slice(0,4))near('地台底脚',box(foot).max.y-box(base).min.y)
 const body=p.无人机机身[0],guardSet=p.机臂与旋翼.filter(o=>o.geometry.type==='TorusGeometry')
 assert.equal(guardSet.length,4)
 const rigs=guardSet.map(guard=>{
  const rotor=guard.parent,[arm,motor,shaft,,hub]=rotor.children
  const i=Math.sign(rotor.position.x),j=Math.sign(rotor.position.z)
  const wings=p.旋翼桨叶.filter(w=>w.parent===rotor&&w!==hub)
  const struts=p.护圈支架.filter(s=>s.parent===rotor)
  assert.equal(wings.length,2)
  near('旋翼轴肩',box(shaft).max.y-box(hub).min.y)
  for(const x of [.122,.15,.178]){
   const start=world(body).add(v(i*x,.007,.1*j))
   join('机臂与机身',arm,body,start,v(0,0,j),.2)
  }
  for(const a of [.61,.77,.96]){
   const start=world(motor).setY(world(arm).y-.01)
   join('机臂与电机',arm,motor,start,v(-i*Math.sin(a),0,-j*Math.cos(a)),.1)
  }
  for(const post of struts){
   const side=post.rotation.y?-1:1
   for(const x of [-.009,.009])for(const z of [.2,.208]){
    const top=world(rotor).add(v(x,.07,side*z))
    join('护圈托点',post,guard,top,v(0,-1,0),.05)
   }
  }
  return {rotor,hub,wings,struts,i,j}
 })
 for(const t of [0,1/24,1/12,.17,.264,.8,1,0]){
  tick(t)
  for(const {rotor,hub,wings,struts,i,j} of rigs){
   const axis=world(hub),angle=6*Math.PI*t*i*j
   for(const [n,wing] of wings.entries()){
    const radial=world(wing).sub(axis)
    near('旋翼相位',radial.distanceTo(v(Math.cos(angle),0,-Math.sin(angle)).multiplyScalar(n?.097:-.097)))
    join('桨根与桨毂',wing,hub,axis,radial.normalize(),.08)
    if(t===1/12){
     // Both blades pass directly over a support at this instant.
     const z=Math.sign(radial.z),x=world(rotor).x
     const post=struts.find(s=>Math.sign(box(s).getCenter(v()).z-world(rotor).z)===z)
     const probe=v(x,axis.y-.035,axis.z+.14*z)
     const gap=hit(wing,probe,v(0,1,0)).y-hit(post,probe,v(0,-1,0)).y
     propGap=Math.min(propGap,gap)
     assert(gap>.05)
    }
   }
  }
 }
})

for(let f=300;f<=600;f+=100)for(let speed=0;speed<=136;speed+=34)scene('doppler',[f,speed],(p,tick)=>{
 const [shell]=p.发声器,[mouth]=p.发声器端盖,[sleeve,cart]=p.声源滑车
 const [post,collar,plate,...seats]=p.发声器托架
 for(const [name,k] of [['后方接收器',0],['前方接收器',2]]){
  near('接收器灯座',box(p.接收器指示灯[k]).min.y-box(p[name][0]).max.y)
  near('接收器灯罩',box(p.接收器指示灯[k+1]).min.y-box(p.接收器指示灯[k]).max.y)
 }
 for(const t of [0,.17,.5,.82,1,0]){
  tick(t)
  near('声源位置',world(shell).x-.456*speed*(5*t-2.5)/f)
  near('端盖接合',box(shell).max.x-box(mouth).min.x)
  for(const x of [-.19,.19])for(const z of [-.018,.018]){
   join('滑车与轴套',cart,sleeve,world(sleeve).add(v(x,.06,z)),v(0,1,0),.04)
  }
  for(const [bottom,top] of [[cart,post],[post,collar],[collar,plate]])near('立柱接合',box(bottom).max.y-box(top).min.y)
  for(const [index,seat] of seats.entries()){
   const band=p.发声器护笼[index]
   near('托架底面',box(seat).min.y-box(plate).max.y)
   for(const x of [-.014,.014])for(const z of [-.055,-.031,.003,.028,.054]){
    const start=world(band).add(v(x,0,z))
    join('托架与环箍',seat,band,start,v(0,-1,0),.2)
    join('环箍与外壳',band,shell,start,v(0,-1,0),.2)
   }
  }
 }
})
console.log({scenes,frames,groups,propGap,error})
