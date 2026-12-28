import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/raingauge.js'
import {dispose} from '../src/primitives.js'
import {Museum,visibleLineage} from '../src/museum.js'

const rows=[[2,3,4,5,6,8],[0,1,2,4,5,6,8,10,12],[50,75,80,90,100],[20,30,40,60],[0,5,10,15,20]]
const near=(a,b,epsilon=1e-6)=>assert(Math.abs(a-b)<epsilon,a+' ≠ '+b)
const pos=node=>node.getWorldPosition(new T.Vector3())
const bounds=node=>new T.Box3().setFromObject(node,true)
const read=v=>rows.map((row,i)=>row[v[i]])
const display=n=>n.toFixed(2).replace('.','').padStart(4,' ')
const presets=lab.presets.map(p=>p.values)
assert.equal(lab.title,'雨量与集水')
assert(!('clockScale' in lab))
assert.equal(lab.slots.length,rows.length)
for(const [i,row] of rows.entries())assert.deepEqual(lab.slots[i].options.map(parseFloat),row)
assert.match(lab.source[1],/^https:\/\//)
assert.deepEqual(presets.at(-1),[0,0,0,0,0])
assert.equal(presets[0].filter((v,i)=>v!==presets[1][i]).length,1)
assert(presets[0][1]>0&&presets[0][1]<rows[1].length-1)
assert.notDeepEqual(lab.solve(presets[0]).readings,lab.solve(presets[1]).readings)
assert(presets.filter(v=>v[1]).length>=4)

// Calculate in millilitres. First fill the unused space, then send the
// balance to the secondary tank. No rainfall enters either tank directly.
let cases=0,dry=0,exact=0,overflow=0,picks=0,frames=0
function sweep(values=[]){
 if(values.length<rows.length){
  for(const i of rows[values.length].keys())sweep([...values,i])
  return
 }
 const [area,rain,percent,capacity,initial]=read(values)
 const catchment=area*rain*1000,collected=catchment*percent/100
 const space=(capacity-initial)*1000,stored=Math.min(space,collected)
 const leftover=collected-stored
 assert(leftover<=100000)
 const result=lab.solve(values)
 const expected=[collected,initial*1000+stored,space-stored,leftover].map(m=>m/1000+' 升')
 assert.deepEqual(result.readings,[ '流入主桶','主桶存水','剩余空位','溢流回收' ].map((s,i)=>[s,expected[i]]))
 assert(result.detail.includes('未收集 '+(catchment-collected)/1000+' 升'))
 assert(!/NaN|undefined|Infinity/.test(JSON.stringify(result)))
 if(!rain){assert.match(result.headline,/没有下雨/);dry++}
 else if(!leftover&&space===stored){assert.match(result.headline,/刚好/);exact++}
 else if(leftover){assert.match(result.headline,/回收/);overflow++}
 cases++
}
sweep()
assert.equal(cases,5400)
assert.equal(dry,600)
assert(exact&&overflow)

function camera(yaw,pitch,ortho=false){
 const camera=ortho?new T.OrthographicCamera(-1,1,1,-1,.04,98):new T.PerspectiveCamera(30,1.6,.04,98)
 Museum.prototype.aim.call({camera,yaw,pitch,dimensions:[960,600],lab:true,scale:1,distance:16,
  focus:new T.Vector3(),config:{width:9.3,height:5.7}})
 return camera
}
const initialView=camera(.14,.15),front=camera(0,0,true),above=camera(0,1.56)
const views=[initialView,front,above],ray=new T.Raycaster()
function pick(root,node,view,slot,index,drag=false){
 const uv=pos(node).project(view)
 assert(Math.abs(uv.x)<1&&Math.abs(uv.y)<1,node.name)
 ray.setFromCamera(uv,view)
 let hit=ray.intersectObject(root,true).find(h=>visibleLineage(h.object))?.object
 while(hit&&hit.userData.slot===undefined)hit=hit.parent
 assert.equal(hit?.userData.slot,slot,node.name+' hit '+hit?.name)
 assert.equal(hit.userData.value,index,node.name+' hit '+hit.name)
 assert.equal(!!hit.userData.slide,drag)
 picks++
}
function controls(root,get,v,stops){
 const knob=get('slider-raingauge-depth')
 assert.equal(stops.length,rows[1].length)
 near(pos(knob).distanceTo(stops[v[1]]),0)
 near(bounds(knob).min.z,bounds(get('雨深滑轨')).max.z)
 for(const view of views)pick(root,knob,view,1,undefined,true)
 for(const [i,row] of rows.entries()){
  const slot=lab.slots[i].name
  for(const view of [front,initialView]){
   pick(root,get(slot),view,i)
   for(const j of row.keys()){
    const node=get(slot+'键'+j)
    pick(root,node,view,i,j)
    if(i===1){
     near(pos(node).x,stops[j].x)
     if(j)assert(stops[j].x-stops[j-1].x>.6)
    }
   }
  }
 }
}
function checkBounds(root){
 const v=new T.Vector3()
 root.traverseVisible(o=>{
  if(!o.isMesh||o.isInstancedMesh)return
  const a=o.geometry.attributes.position
  for(const view of views)for(let i=0;i<a.count;i++){
   v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).project(view)
   assert(Math.abs(v.x)<1&&Math.abs(v.y)<1,o.name+' outside frame '+v.toArray())
  }
 })
}
function checkSaddle(get,name){
 const neck=get(name).children.find(o=>o.geometry?.parameters?.height===.176)
 const strip=get(name+'刻度').children.find(o=>o.geometry?.parameters?.width===.324)
 const saddle=get(name+'尺架'),box=bounds(saddle),mid=box.getCenter(new T.Vector3())
 near(mid.x,pos(strip).x)
 near(box.max.x-box.min.x,.139)
 near(box.max.z,bounds(strip).min.z)
 // Use the actual glass facets, including the shifted seam on the main
 // tank. A rectangular support only meets the curved wall at one point.
 for(let j=-8;j<=8;j++){
  const x=mid.x+j*.0085
  const face=(o,d)=>new T.Raycaster(new T.Vector3(x,mid.y,-4*d),new T.Vector3(0,0,d))
   .intersectObject(o,false)[0].point.z
  near(face(saddle,1),face(neck,-1))
  near(face(saddle,-1),face(strip,1))
 }
}
function mechanics(get,area,capacity){
 const plate=get('接雨面'),{width,depth}=plate.geometry.parameters
 const projected=width*Math.cos(plate.parent.rotation.z)*depth
 near(projected*8/(3.265*2.024),area)
 const roof=bounds(plate),rack=bounds(get('布雨器')),gutter=bounds(get('排水槽'))
 assert(roof.max.y<rack.min.y&&roof.min.y>gutter.max.y)
 assert(gutter.min.x<roof.max.x&&gutter.max.x>roof.max.x)
 assert(gutter.min.z<roof.min.z&&gutter.max.z>roof.max.z)
 assert(!gutter.intersectsBox(bounds(get('水量双表'))))
 assert(!bounds(get('屋面与水桶选项')).intersectsBox(gutter))
 const main=get('主桶透明壁'),recovery=get('回收桶透明壁')
 assert(bounds(main).max.x<bounds(recovery).min.x)
 const volume=o=>o.geometry.parameters.radiusTop**2*o.geometry.parameters.height*Math.PI
 near(volume(main)/volume(recovery),capacity/100)
 for(const [name,limit,step] of [['主桶',capacity,5],['回收桶',100,10]]){
  checkSaddle(get,name)
  const zone=bounds(get(name+'透明壁'))
  for(let i=0;i<=limit/step;i++)near(pos(get(name+'刻度'+i)).y,zone.min.y+(zone.max.y-zone.min.y)*i*step/limit)
 }
 for(const [x,z] of [[.135,-1.126],[3.439,-1.233]])for(const tank of [main,recovery]){
  assert(Math.hypot(x-tank.position.x,z)>.114+.079+tank.geometry.parameters.radiusTop)
 }
}
function snapshot(root,get){
 const m=[]
 root.traverse(o=>m.push(o.visible,...o.matrixWorld.elements))
 for(const name of ['雨滴','屋面径流']){
  const mesh=get(name)
  m.push(mesh.count,...mesh.instanceMatrix.array.slice(0,mesh.count*16))
 }
 return m
}
function motion(root,get,settings,t){
 const [area,depth,percent,cap,initial]=settings
 const rain=t<1&&depth>0,added=area*depth*t*percent/100
 const fill=Math.min(cap-initial,added),spill=added-fill
 const stored=initial+fill
 assert.equal(get('雨滴').visible,rain)
 assert.equal(get('入桶水流').visible,rain)
 assert.equal(get('溢流水流').visible,rain&&spill>1e-9)
 assert.equal(get('槽内积水').visible,rain)
 assert.equal(get('檐口落水').visible,rain)
 near(get('主桶水面').userData.litres+get('回收桶水面').userData.litres,initial+added)
 for(const [name,total,capacity,inlet] of [['主桶',stored,cap,'入桶水柱'],['回收桶',spill,100,'回收水柱']]){
  const level=get(name+'水面'),body=get(name+'水柱')
  const tank=bounds(get(name+'透明壁'))
  near(level.userData.litres,total)
  near(level.position.y,tank.min.y+(tank.max.y-tank.min.y)*(total/capacity))
  near(body.position.y-body.scale.y/2,tank.min.y)
  near(body.position.y+body.scale.y/2,level.position.y)
  const flow=get(inlet)
  near(flow.position.y-flow.scale.y/2,level.position.y)
  assert(flow.position.y+flow.scale.y/2>tank.max.y+.234)
  assert.equal(level.visible,total>1e-9)
  assert.equal(body.visible,level.visible)
  const meter=get(name+'读数')
  assert.equal(meter.userData.value,display(level.userData.litres))
  for(let i=0;i<4;i++){
   const digit=meter.children.slice(1+7*i,8+7*i)
   const bars=digit.map((bar,b)=>bar.visible?'abcdefg'[b]:'').join('')
   const expected=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
   assert.equal(bars,expected[meter.userData.value[i]]??'')
  }
 }
 const drops=get('雨滴'),roof=get('接雨面'),rack=bounds(get('布雨器'))
 const {width,depth:span,height}=roof.geometry.parameters
 const tips=[-1,1].map(d=>roof.localToWorld(new T.Vector3(d*width/2,height/2,0)))
 assert.equal(drops.count>0,rain)
 const matrix=new T.Matrix4(),point=new T.Vector3()
 for(let i=0;i<drops.count;i++){
  drops.getMatrixAt(i,matrix)
  point.setFromMatrixPosition(matrix)
  assert(point.y+.05<=rack.max.y)
  const u=(point.x-tips[0].x)/(tips[1].x-tips[0].x)
  assert(u>0&&u<1&&Math.abs(point.z)<span/2)
  assert(point.y>tips[0].y+u*(tips[1].y-tips[0].y)+.049)
 }
 root.traverse(node=>{
  assert(node.matrixWorld.elements.every(Number.isFinite),node.name)
  if(!t&&node.geometry)for(const attr of Object.values(node.geometry.attributes))assert(attr.array.every(Number.isFinite),node.name)
 })
 frames++
}
const layouts=new Map()
for(const v of [...presets,[5,8,4,0,4],[5,8,4,3,0],[0,0,0,0,4],[1,0,1,3,1],[0,1,1,0,1],[3,8,4,3,0]])layouts.set(v.join(),v)
for(let i=0;i<9;i++){
 const v=[i%6,i,i%5,i%4,(i+3)%5]
 layouts.set(v.join(),v)
}
for(const v of layouts.values()){
 const [area,rain,efficiency,capacity,start]=read(v)
 // Include the textured label meshes for the default posture without a DOM.
 if(v===presets[0])globalThis.document={createElement:()=>({getContext:()=>({fillText(){}})})}
 const {root,update,duration,stops}=lab.create(v)
 if(v===presets[0])delete globalThis.document
 const get=name=>root.getObjectByName(name)
 try{
  assert.equal(duration,rain?10:0)
  root.updateMatrixWorld(true)
  mechanics(get,area,capacity)
  controls(root,get,v,stops)
  if(v===presets[0]||area===8||!rain)checkBounds(root)
  let state
  const threshold=rain?(capacity-start)*100/(area*rain*efficiency):0
  const crossing=threshold>0&&threshold<1?[threshold-.0001,threshold+.0001]:[]
  for(const t of [-.2,0,.314,.5,...crossing,.925,1,2,.314]){
   update(t*duration)
   root.updateMatrixWorld(true)
   motion(root,get,read(v),Math.max(0,Math.min(t,1)))
   if(t===.314){
    if(state)assert.deepEqual(snapshot(root,get),state)
    else state=snapshot(root,get)
   }
  }
 }finally{dispose(root)}
}
console.log('雨量与集水验证通过',{cases,dry,exact,overflow,models:layouts.size,picks,frames})
