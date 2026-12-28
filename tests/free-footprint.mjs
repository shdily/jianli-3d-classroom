import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/footprint.js'
import {dispose} from '../src/primitives.js'
import {Museum,visibleLineage} from '../src/museum.js'

// Mesh vertices are stored as Float32 before conversion back to cm².
const near=(x,y,key='')=>assert(Math.abs(x-y)<1e-6*Math.max(1,Math.abs(y)),key+' · '+x+' ≠ '+y)
const round=x=>Math.round(x*1000)/1000
const cm=.146,plan=.103
const blocks=[[0,0,0],[12,8,5],[16,10,5],[20,10,5],[20,12,8]]
const modes=[1,2,4,4],weights=[0,.4,.8,1.2,1.6,2,2.4],limits=[5,15,40,80],gravity=[10,5,1.6]
assert.equal(lab.title,'压强与承重')
assert(!lab.clockScale)
assert.deepEqual(lab.slots.map(s=>s.options.length),[5,3,4,7,4,3])
assert.deepEqual(lab.presets[0].values,[3,0,0,2,0,0])
assert.deepEqual(lab.presets[1].values,[3,2,0,2,0,0])
assert.equal(lab.slots[0].options[0],'未装方块')
for(const [j,dims] of blocks.entries())if(j)assert.equal(lab.slots[0].options[j],dims.join('×')+' cm')
for(const [j,list] of [weights,limits,gravity].entries()){
 assert.deepEqual(lab.slots[j+3].options.map(parseFloat),list)
}

// The check is in SI. Sum the force supported by the pads instead of
// computing the margin with a displayed, rounded pressure.
function compute([b,o,c,w,l,g]){
 const [L,W,H]=blocks[b],load=weights[w],limit=limits[l]
 const [width,depth,height]=[[L,W,H],[L,H,W],[W,H,L]][o]
 const mass=width/100*depth/100*height/100*1000
 const force=(mass+load)*gravity[g]
 const pad=[width*depth,depth,1,4][c]*1e-4
 const area=pad*modes[c],pressure=force/area/1000
 const margin=(limit*1000*pad-force/modes[c])*modes[c]
 return {width,depth,height,mass,load,limit,force,area:area*1e4,pressure,margin}
}
let total=0,frames=0,picks=0
const cases=new Map(lab.presets.map(({values})=>[values.join(),values]))
const states=new Set()
for(let b=0;b<5;b++)for(let o=0;o<3;o++)for(let c=0;c<4;c++)
for(let w=0;w<7;w++)for(let l=0;l<4;l++)for(let g=0;g<3;g++){
 const v=[b,o,c,w,l,g],key=v.join()
 const {readings,headline,detail}=lab.solve(v)
 total++
 states.add(headline)
 assert(!/NaN|Infinity|undefined/.test(JSON.stringify({readings,headline,detail})),key)
 if(!b){
  assert(readings.every(([,value])=>value==='—'),key)
  if(key==='0,2,3,6,3,2')cases.set(key,v)
  continue
 }
 const {force,area,pressure,margin}=compute(v)
 assert.deepEqual(readings,[
  ['压力',round(force)+' N'],['接触面积',round(area)+' cm²'],
  ['平均压强',round(pressure)+' kPa'],['承重余量',round(margin)+' N']
 ],key)
 assert.equal(headline,Math.abs(margin)<1e-8?'恰好达到限值':margin<0?'超过基底限值':'低于基底限值')
 if(c)assert(detail.includes('分担 '+round(force/modes[c])+' N'),key)
 assert(detail.includes('总压力为 '+round(limits[l]*area/10)+' N'),key)
 if(w===(b+o+c)%7&&l===c&&g===o)cases.set(key,v)
}
assert.equal(total,5040)
assert.equal(states.size,4)
for(const v of [[4,2,2,6,0,0],[4,2,3,6,3,0],[4,0,0,0,3,2],[2,2,2,2,2,0],[1,0,1,0,0,2]])cases.set(v.join(),v)

function camera(yaw,pitch,front=false){
 const camera=front?new T.OrthographicCamera(-1,1,1,-1,.04,98):new T.PerspectiveCamera(30,1.6,.04,98)
 Museum.prototype.aim.call({camera,yaw,pitch,dimensions:[960,600],lab:true,scale:1,distance:16,
  focus:new T.Vector3(),config:{width:9.3,height:5.7}})
 return camera
}
const normal=camera(.09,.115),front=camera(0,0,true),top=camera(0,1.56)
const world=o=>o.getWorldPosition(new T.Vector3())
const ray=new T.Raycaster()
function pick(root,node,view,slot,value,slide=false){
 const p=world(node).project(view)
 assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1,node.name)
 ray.setFromCamera(p,view)
 let obj=ray.intersectObject(root,true).find(h=>visibleLineage(h.object))?.object
 while(obj&&obj.userData.slot===undefined)obj=obj.parent
 assert.equal(obj?.userData.slot,slot,node.name+' → '+obj?.name)
 assert.equal(obj.userData.value,value,node.name)
 assert.equal(!!obj.userData.slide,slide,node.name)
 picks++
}
const bounds=o=>o.geometry.boundingBox|| (o.geometry.computeBoundingBox(),o.geometry.boundingBox)
const box=o=>bounds(o).clone().applyMatrix4(o.matrixWorld)
function verify(v){
 const [b,,c,w]=v
 const {root,duration,update,stops}=lab.create(v)
 const get=name=>{
  const o=root.getObjectByName(name)
  assert(o,v.join()+' · 找不到 '+name)
  return o
 }
 try{
  update(0);root.updateMatrixWorld(true)
  assert.equal(duration,b?8:0)
  assert.equal(stops.length,7)
  const knob=get('slider-footprint-load')
  near(world(knob).distanceTo(stops[w]),0)
  const carrier=get('载物台').children.find(o=>o.geometry?.type==='BoxGeometry'&&!o.name)
  const tray=box(carrier),deck=box(get('承重板'))
  assert(tray.max.z<box(get('底座')).max.z-.074,'托盘须落在底座平面内')
  for(const name of ['高度尺','压力尺'])get(name).traverse(o=>{
   if(!o.isMesh)return
   const item=box(o)
   for(const surface of [tray,deck]){
    if(item.max.y<=surface.min.y||item.min.y>=surface.max.y)continue
    assert(item.max.z+.01<surface.min.z,name+'与载物台后沿相交')
   }
  })
  for(const view of [normal,front,top])pick(root,knob,view,3,undefined,true)
  for(const [i,s] of lab.slots.entries())pick(root,get(s.name),normal,i)
  for(let j=0;j<7;j++){
   const button=get('质量档'+j)
   near(world(button).x,stops[j].x)
   if(j)assert(stops[j].x>stops[j-1].x)
   pick(root,button,front,3,j)
  }
  for(let j=0;j<4;j++)pick(root,get('限值键'+j),normal,4,j)
  for(let j=0;j<3;j++)pick(root,get('重力键'+j),normal,5,j)
  if(!b){
   update(1)
   for(const name of ['方块','支脚0','砝码0','压力指针','接触区0'])assert(!root.getObjectByName(name),name)
   return
  }
  const {width,depth,height,area,force,pressure,limit}=compute(v)
  const block=get('方块'),plate=box(get('承重板')),range=get('压强表').userData.range
  assert(range>=Math.max(pressure,limit)-1e-8)
  near(get('限值红标').rotation.z,(210-240*limit/range)*Math.PI/180)
  const dims=box(block).getSize(new T.Vector3())
  near(dims.x,width*cm);near(dims.y,height*cm);near(dims.z,depth*cm)
  const first=world(block)
  const images=new Map()
  for(const p of [0,.2,.4,.67,.95,1,.67,.4,0]){
   update(p*duration)
   root.updateMatrixWorld(true)
   const transforms=[]
   root.traverse(o=>{
    assert(o.matrixWorld.elements.every(Number.isFinite),v.join()+' · '+o.name)
    transforms.push(...o.matrixWorld.elements,Number(o.visible))
   })
   if(images.has(p))assert.deepEqual(transforms,images.get(p),'回拖到 '+p)
   images.set(p,transforms)
   frames++
   const body=box(block)
   near((body.min.z+body.max.z)/2,(plate.min.z+plate.max.z)/2,'方块与台面中心线')
   assert(box(get('压力指针')).max.z+.01<plate.min.z,'指针扫过承重板后沿')
   assert(body.min.x>plate.min.x&&body.max.x<plate.max.x&&body.min.z>plate.min.z&&body.max.z<plate.max.z)
   const floor=c?box(get('支脚0')).min.y:body.min.y
   if(p<.4)assert(floor>plate.max.y)
   else near(floor,plate.max.y)
   let top=body.max.y
   for(let j=0;j<w;j++){
    const disk=box(get('砝码'+j))
    near(disk.min.y,top,'砝码底部')
    assert(disk.min.x>body.min.x&&disk.max.x<body.max.x&&disk.min.z>body.min.z&&disk.max.z<body.max.z)
    top=disk.max.y+.011
   }
   assert(top<2.56)
   if(p<=.4||p>=.95){
    const ratio=p>=.95?1:0
    near(get('压力指针').position.y,-1.263+.057*ratio*force)
    near(get('压强表针').rotation.z,(210-240*pressure*ratio/range)*Math.PI/180)
   }
   if(p!==1)continue
   let areaSum=0
   const contacts=[]
   for(let j=0;j<modes[c];j++){
    const foot=c?box(get('支脚'+j)):body
    const patch=box(get('接触区'+j))
    near(foot.min.y,plate.max.y)
    if(c)near(foot.max.y,body.min.y)
    assert(contacts.every(part=>!foot.intersectsBox(part)))
    contacts.push(foot)
    near((foot.max.x-foot.min.x)/cm,(patch.max.x-patch.min.x)/plan)
    near((foot.max.z-foot.min.z)/cm,(patch.max.y-patch.min.y)/plan)
    areaSum+=(foot.max.x-foot.min.x)*(foot.max.z-foot.min.z)/cm**2
   }
   near(areaSum,area,'实际接触总面积')
  }
  near(first.distanceTo(world(block)),0)
 }finally{dispose(root)}
}
for(const v of cases.values())verify(v)
console.log('压强与承重通过 · '+total+' 种组合 · '+cases.size+' 套装配 · '+frames+' 帧 · '+picks+' 次拾取')
