import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/cuboids.js'
import {Museum,visibleLineage} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,eps=3e-7)=>assert(Math.abs(a-b)<eps,a+' ≠ '+b)
const bounds=o=>new T.Box3().setFromObject(o,true)
const centre=o=>o.getWorldPosition(new T.Vector3())
const options=lab.slots.map(s=>s.options)
assert.deepEqual(options.map(o=>o.length),[6,5,6,6,3])
assert.deepEqual(options[0].map(parseFloat),[1,2,3,4,5,6])
assert.deepEqual(options[1].map(parseFloat),[1,2,3,4,5])
assert.deepEqual(options[2].map(parseFloat),[0,1,2,3,4,5])
assert.deepEqual(options[3],['铺满','缺角','缺边','凹坑','竖井','台阶'])
assert.deepEqual(options[4].map(parseFloat),[1,2,3])
assert.deepEqual(lab.presets.at(-1),{name:'空台',values:[0,0,0,0,0]})

// Cross-check the model's incremental contact count by taking the
// symmetric difference of all six faces of each retained cube.
function reference([c,r,h,m,size]){
 const cells=[],surface=new Set(),removed=new Set()
 const skip=(x,z,y)=>removed.add([x,z,y].join())
 const cx=Math.ceil(c/2),cz=Math.ceil(r/2)
 if(m===1)skip(c,r,h-1)
 if(m===2)skip(cx,r,h-1)
 if(m===3)skip(cx,cz,h-1)
 if(m===4)for(let y=0;y<h;y++)skip(cx,cz,y)
 const totals=Array(5).fill(0)
 for(let n=0;n<(c+1)*(r+1)*h;n++){
  const x=n%(c+1),z=Math.floor(n/(c+1))%(r+1),y=Math.floor(n/((c+1)*(r+1)))
  if(removed.has([x,z,y].join())||m===5&&x<y)continue
  const cell=[x,z,y]
  cells.push(cell);totals[y]++
  for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
   const face=cell.map((v,i)=>v*2+(i===axis?sign:0)).join()
   if(!surface.delete(face))surface.add(face)
  }
 }
 const count=cells.length,a=size+1,area=surface.size*a*a,volume=count*a*a*a
 const pairs=(6*count-surface.size)/2
 return {cells,totals,count,area,volume,pairs}
}

let cases=0,frames=0,picks=0
const layouts=new Map()
const keep=v=>layouts.set(v.join(),v)
for(const {values} of lab.presets)keep(values)
for(let c=0;c<=5;c++)for(let r=0;r<=4;r++)for(let h=0;h<=5;h++){
 for(let m=0;m<6;m++)for(let s=0;s<3;s++){
  const v=[c,r,h,m,s],{count,area,volume,pairs}=reference(v)
  const solved=lab.solve(v)
  assert.deepEqual(solved.readings,[['方块数',count+' 块'],['体积',volume+' cm³'],
   ['外表面积',area+' cm²'],['贴合处',pairs+' 对']],v.join())
  assert(solved.detail&&solved.headline)
  assert(!/NaN|undefined|Infinity/.test(JSON.stringify(solved)))
  assert.deepEqual([solved.count,solved.volume,solved.area,solved.pairs],[count,volume,area,pairs])
  if(!m&&h)assert.equal(area,2*((c+1)*(r+1)+(r+1)*h+h*(c+1))*(s+1)**2)
  if(s===(h+m)%3&&((c===5&&r===4&&h===5)||(c===m&&r===(h+m)%5)||(c===0&&r===0&&h===1)))keep(v)
  cases++
 }
}
assert.equal(cases,3240)
assert(lab.solve(lab.presets[0].values).count>0)
const cameras=[new T.OrthographicCamera(-1,1,1,-1,.04,98),new T.PerspectiveCamera(30,1.6,.04,98)]
for(const [i,camera] of cameras.entries())Museum.prototype.aim.call({
 camera,dimensions:[960,600],yaw:i*.28,pitch:i*.2,lab:true,distance:16,
 focus:new T.Vector3(),scale:1,config:{width:9.3,height:5.7}
})
const ray=new T.Raycaster()
function pick(root,point,slot,value,slide=false){
 for(const camera of cameras){
  const p=point.clone().project(camera)
  assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1)
  ray.setFromCamera(p,camera)
  let o=ray.intersectObjects(root.children,true).find(h=>visibleLineage(h.object))?.object
  while(o&&o.userData.slot===undefined)o=o.parent
  assert.equal(o?.userData.slot,slot,'选中 '+o?.name)
  if(value!==undefined)assert.equal(o.userData.value,value,o.name)
  if(slide)assert(o.userData.slide)
  picks++
 }
}

// Check actual digit segments rather than trusting the number stored on the mesh.
const digits=[63,6,91,79,102,109,125,7,127,111]
function readDigits(get){
 return Array.from({length:3},(_,i)=>{
  let mask=0
  for(const bar of get('计数位'+i).children){
   if(bar.material.color.getHex()!==0xb4ffef)continue
   const {x,y}=bar.position
   const bit=x>0?y>0?1:2:x<0?y>0?5:4:y>0?0:y<0?3:6
   mask|=1<<bit
  }
  const digit=digits.indexOf(mask)
  assert(!mask||digit>=0,'计数屏缺笔画')
  return mask?String(digit):' '
 }).join('')
}

// Use the narrowest world-space field of view of the responsive stage.
// The first point at which a falling block appears is above the final stack.
const views=[[0,0],[.28,.2],[0,1.56]].map(([yaw,pitch],i)=>{
 const camera=i?new T.PerspectiveCamera(30,9.3/5.7,.04,98):new T.OrthographicCamera(-1,1,1,-1,.04,98)
 Museum.prototype.aim.call({camera,dimensions:[930,570],yaw,pitch,lab:true,distance:16,
  focus:new T.Vector3(),scale:1,config:{width:9.3,height:5.7}})
 return camera
})
function checkFraming(root){
 const p=new T.Vector3()
 root.traverseVisible(o=>{
  if(!o.isMesh)return
  const position=o.geometry.attributes.position
  for(let j=0;j<position.count;j++)for(const camera of views){
   p.fromBufferAttribute(position,j).applyMatrix4(o.matrixWorld)
   if(o.userData.cell)p.y+=.57
   p.project(camera)
   if(Math.max(Math.abs(p.x),Math.abs(p.y))>=1)assert.fail((o.name||o.parent.name)+'超出画面')
  }
 })
}

// Include label planes in the hit tests even without a renderer. Keeping
// the text also verifies that printouts follow the selected dimensions.
function makeScene(v){
 const print=[]
 globalThis.document={createElement:()=>({getContext:()=>({fillText:s=>print.push(s)})})}
 try{
  const scene=lab.create(v)
  for(const [i,{name}] of lab.slots.entries())assert(print.includes(name+' '+options[i][v[i]]))
  assert(print.includes('共 '+lab.solve(v).count+' 块'))
  return scene
 }finally{delete globalThis.document}
}

function verifyAssembly(root,get,stops,v,blocks){
 const [c,r,h]=v
 for(const [slot,{name}] of lab.slots.entries())pick(root,centre(get(name)),slot)
 for(const [value,name] of options[3].entries())pick(root,centre(get(name)),3,value)
 assert.equal(stops.length,options[2].length)
 for(const [i,p] of stops.entries()){
  const tick=get('层数档'+i)
  near(p.x,centre(tick).x)
  if(i)assert(p.x>stops[i-1].x)
  pick(root,centre(tick),2,i)
 }
 pick(root,stops[h],2,undefined,true)
 near(centre(get('层数手柄')).distanceTo(stops[h]),0)
 near(bounds(get('层数手柄')).min.z,bounds(get('层数导轨')).max.z)
 // Probe both ends of each jaw and the middle. The upper jaw bears on
 // the rail head and both hooks return behind it without hitting the web.
 const rail=get('层数导轨'),handle=get('层数手柄'),shoe=get('手柄滑座')
 const origin=centre(shoe)
 near(origin.x,stops[h].x)
 assert(bounds(shoe).min.x>bounds(rail).min.x&&bounds(shoe).max.x<bounds(rail).max.x)
 for(const side of [1,-1])for(const dx of [-.101,0,.101]){
  const jaw=get(side>0?'上滑爪':'下滑爪')
  function probe(target,y,z,dy,dz){
   const p=origin.clone().add(new T.Vector3(dx,y,z))
   ray.set(p,new T.Vector3(0,dy,dz))
   const hit=ray.intersectObject(target,true)[0]
   assert(hit,target.name+' 在第 '+h+' 档断接')
   return hit.point
  }
  for(const z of [.098,.124]){
   const head=probe(rail,side*.2,z,-side,0)
   const seat=probe(jaw,0,z,side,0)
   near((seat.y-head.y)*side,side>0?0:.005)
  }
  const web=probe(rail,side*.2,.08,-side,0)
  const hook=probe(jaw,0,.08,side,0)
  assert((hook.y-web.y)*side>.0049)
  const back=probe(rail,side*.036,0,0,1)
  const lip=probe(jaw,side*.036,.2,0,-1)
  near(back.z-lip.z,.005)
  near(probe(jaw,side*.08,.2,0,-1).z,probe(handle,side*.08,0,0,1).z)
 }
 near(bounds(get('货台')).max.y,bounds(get('货台包边')).min.y)
 near(bounds(get('货台包边')).max.y,bounds(get('定位底板')).min.y)
 near(bounds(get('操作台')).max.y,bounds(get('面板支座')).min.y)
 near(bounds(get('面板支座')).max.y,bounds(get('面板背壳')).min.y)
 near(bounds(get('面板前框')).min.z,bounds(get('面板背壳')).max.z)
 const panel=bounds(get('入库面板'))
 const floor=bounds(get('定位底板'))
 const pads=Array.from({length:(c+1)*(r+1)},(_,i)=>get('货位'+(i+1)).children[0])
 for(const pad of pads)near(bounds(pad).min.y,floor.max.y)
 const seen=new Set()
 let pitch
 for(const b of blocks){
  const [x,z,y]=b.userData.cell,pad=pads[z*(c+1)+x]
  const bb=bounds(b),d=bb.getSize(new T.Vector3())
  pitch??=d.y
  near(d.y,pitch)
  near(d.y,d.x);near(d.z,d.x)
  near(centre(b).x,centre(pad).x);near(centre(b).z,centre(pad).z)
  near(centre(b).x-centre(pads[0]).x,pitch*x)
  near(centre(b).z-centre(pads[0]).z,pitch*z)
  assert(b.material.map?.isDataTexture)
  assert(b.material.color.equals(new T.Color(['#3478ee','#0dbda0','#ffc434','#fc7047','#9c73ee'][y])))
  near(bb.min.y,bounds(pad).max.y+y*d.y)
  assert(bb.min.x>floor.min.x&&bb.max.x<floor.max.x&&bb.min.z>floor.min.z&&bb.max.z<floor.max.z)
  assert(bb.max.x<panel.min.x)
  if(y)assert(seen.has([x,z,y-1].join()),'堆放顺序不能悬空')
  assert(!seen.has([x,z,y].join()),'货位重复占用')
  seen.add([x,z,y].join())
 }
 if(blocks.length)pick(root,centre(blocks.at(-1)),3)
}

for(const v of layouts.values()){
 const {cells,totals,count}=reference(v)
 const {root,stops,duration,update}=makeScene(v)
 const get=name=>root.getObjectByName(name)
 const blocks=cells.map((_,i)=>get('方块'+(i+1)))
 assert.deepEqual(blocks.map(b=>b.userData.cell),cells)
 assert.equal(root.getObjectsByProperty('name','入库队列')[0].children.length,count)
 near(duration,count/5)
 update(duration)
 root.updateMatrixWorld(true)
 verifyAssembly(root,get,stops,v,blocks)
 if(count===150||v.every(n=>!n)||lab.presets.some(p=>p.values===v))checkFraming(root)
 const rest=blocks.map(b=>b.position.clone())
 const bands=totals.map((_,i)=>get('层条'+(i+1)))
 const times=[-1,0,.5,1,count*.5,count-.01,count,count+1,count*.25,0]
 for(let i=0;i<count;i++)times.push(i,i+.5,i+.9999)
 for(const t of times){
  update(t/5)
  const n=Math.max(0,Math.min(count,Math.floor(t+1e-9)))
  const moving=t>n+.15&&n<count
  assert.equal(get('已放').userData.count,n)
  assert.equal(readDigits(get),String(n).padStart(3,' '))
  let left=n
  for(const [i,bar] of bands.entries()){
   const placed=Math.min(totals[i],left)
   left-=placed
   assert.equal(bar.userData.total,totals[i])
   assert.equal(bar.userData.count,placed)
   const fill=bar.getObjectByName('已入库')
   assert.equal(fill.visible,placed>0)
   near(fill.scale.x/1.29,placed/((v[0]+1)*(v[1]+1)))
   near(fill.position.x-fill.scale.x/2,-1.29/2)
  }
  for(const [i,b] of blocks.entries()){
   const flying=moving&&n===i
   assert.equal(b.visible,i<n||flying)
   const p=rest[i]
   near(b.position.x,p.x);near(b.position.z,p.z)
   if(flying)assert(b.position.y>p.y&&b.position.y<=p.y+.571)
   else near(b.position.y,p.y)
  }
  frames++
 }
 dispose(root)
}
console.log('立方块仓库通过',cases,'组计算、',layouts.size,'套装配、',frames,'帧堆叠及回看、',picks,'次点选。')
