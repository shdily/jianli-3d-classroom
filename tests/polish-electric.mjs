import assert from 'node:assert/strict'
import * as T from 'three'
import {Museum} from '../src/museum.js'
import {dispose} from '../src/primitives.js'
import {lab as circuit} from '../src/free/middle.js'
import {lab as bridge} from '../src/free/wheatstone.js'
import {lab as capacitor} from '../src/free/plates.js'
import {lab as selector} from '../src/free/selector.js'

const context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>context})}
const near=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' ≠ '+b)
const world=o=>o.getWorldPosition(new T.Vector3()),bounds=o=>new T.Box3().setFromObject(o,true)
const top=new T.PerspectiveCamera(30,930/570,.04,98),ray=new T.Raycaster()
Museum.prototype.aim.call({camera:top,yaw:0,pitch:1.56,dimensions:[930,570],lab:true,scale:1,
 distance:16,focus:new T.Vector3(),config:{width:9.3,height:5.7}})
const surfaces=(root,x,y)=>[-1,1].flatMap(s=>new T.Raycaster(new T.Vector3(x,y,s*3),new T.Vector3(0,0,-s))
 .intersectObject(root,true).map(hit=>hit.point.z))
let frames=0,runs=0,picks=0,minStroke=Infinity
function inspect(lab,values,check){
 const model=lab.create(values),{root,duration}=model,get=n=>root.getObjectByName(n)
 function pose(t){
  model.update(t);root.updateMatrixWorld(true)
  const state=[]
  root.traverse(o=>state.push(...o.matrixWorld.elements,Number(o.visible)))
  return state
 }
 const initial=pose(0)
 root.traverse(o=>{
  if(!o.userData.slide)return
  const p=world(o).project(top)
  let hit=Museum.prototype.hit.call({camera:top,ray,k:model},(1+p.x)/2,(1-p.y)/2)[0]?.object
  while(hit&&!hit.userData.slide)hit=hit.parent
  assert(hit===o,'俯视遮挡 '+o.name);picks++
 })
 for(let i=0;i<=32;i++){
  const matrix=pose(i/32*(isFinite(duration)?duration:3))
  if(i===13)assert.notDeepEqual(matrix,initial)
  check(get);frames++
 }
 assert.deepEqual(pose(0),initial)
 dispose(root);runs++
}

for(const cells of [1,2,3])inspect(circuit,[cells,2,2,2,3],get=>{
 const tile=get('电源'),lamp=get('灯泡'),socket=lamp.parent
 const thread=socket.children.find(o=>o.geometry?.parameters?.tubularSegments===112)
 const {path,radius}=thread.geometry.parameters
 for(const t of [0,.25,.5,.75,1]){
  const p=path.getPoint(t)
  near(Math.hypot(p.x,p.z)-radius,.191-.009*(p.y-.0565)/.2245)
  assert(p.y-radius>.0565&&p.y+radius<.281)
 }
 const post=tile.getObjectByName('接线柱')
 near(post.position.z-post.geometry.parameters.height/2,.141)
 near(post.position.z+post.geometry.parameters.height/2,.287)
 const dot=get('电流方向'),wires=dot.parent.children.filter(o=>o.name==='绝缘导线')
 const route=wires[0].geometry.parameters.path
 near(dot.position.y,route.getPoint(0).y)
 near(dot.position.z,route.getPoint(1).z)
})

for(const i of [0,5,10])inspect(bridge,i===10?[5,4,0,0,i,1]:[5,0,4,4,i,1],get=>{
 const hand=get('指针本体'),hub=world(hand),b=bounds(hand)
 const faces=surfaces(get('检流指针').parent,hub.x+.066,hub.y)
 for(const z of [.392,.435])assert(faces.some(x=>Math.abs(z-x)<1e-6))
 assert(b.min.z>.392&&b.max.z<.435)
 near(bounds(get('调零手柄')).min.z,bounds(get('轨道')).max.z)
})

for(let i=0;i<4;i++)inspect(capacitor,[i%2?4:1,i,4,3,i%2],get=>{
 for(const name of ['正极闸刀','负极闸刀']){
  const blade=get(name)
  assert.equal(blade.userData.slot,4)
  assert.equal(blade.userData.value,1-i%2)
 }
 for(const [label,side] of [['左',-1],['右',1]]){
  const arm=get(label+'伸缩杆'),socket=get(label+'轴座')
  const sleeve=bounds(arm.children[0]),coupling=bounds(get(label+'板接头'))
  const guide=bounds(arm.parent.children.find(o=>o.geometry?.type==='LatheGeometry'&&o.position.x*side>0))
  const inside=side>0?'min':'max',outside=side>0?'max':'min'
  near(sleeve[inside].x,coupling[outside].x)
  near(guide[outside].x,bounds(socket)[inside].x)
  const length=side*(guide[inside].x-sleeve[outside].x)
  assert(length>.0103);minStroke=Math.min(minStroke,length)
 }
})

for(const v of [[1,0,6,0,0],[2,0,6,0,3],[1,3,3,3,1],[1,8,3,2,2]])inspect(selector,v,get=>{
 const flag=get('偏移指针'),shoe=bounds(flag.children[0]),tip=world(get('粒子'))
 const scale=get('出射半宽')
 near(world(flag).y,tip.y)
 const z=surfaces(scale,(shoe.min.x+shoe.max.x)/2,tip.y)
 near(Math.max(...z),shoe.min.z)
 near(shoe.max.z,world(flag).z-.024)
 const dot=bounds(get('粒子亮点'))
 assert(dot.min.y>=bounds(get('下极板')).max.y-1e-6)
 assert(dot.max.y<=bounds(get('上极板')).min.y+1e-6)
})
delete globalThis.document
console.log('m wheatstone plates selector',runs,'套复位，',frames,'帧，',picks,'次俯视拖柄，最小伸缩余量',minStroke.toFixed(4))
