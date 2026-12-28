import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/rgb.js'
import {investigations} from '../src/free/rgb-lessons.js'
import {dispose} from '../src/primitives.js'

const names=['红','绿','蓝'],power=[0,25,50,100],display=[0,137,188,255]
const samples=[[0,0],[-6,0],[6,0],[-3,0],[3,0],[0,6],[0,-6],[-18,0],[18,0]]
const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
let count=0,models=0,pixels=0,paths=0
function optics(v){
 const centers=[[-6*v[3],0],[0,[0,6,-6][v[4]]],[6*v[5],0]]
 const width=[0,3.2,6.4,12.8][v[6]]
 // Trace the ray backwards from a particular screen pixel. A shadow
 // requires both horizontal and vertical contact with the real card.
 const hit=(x,y,i)=>width>0&&Math.abs((4*x+24*(i-1))/5)<=width/2&&(4*y-13)/5<=-.6
 const inside=(x,y,i)=>Math.hypot(x-centers[i][0],y-centers[i][1])<=10
 const receive=(x,y,levels)=>centers.map((_,i)=>inside(x,y,i)&&!hit(x,y,i)?levels[v[i]]:0)
 return {centers,width,hit,inside,receive}
}
function readings(v){
 const {headline,detail,readings}=lab.solve(v)
 assert(headline&&detail&&!/NaN|undefined|Infinity/.test(headline+detail))
 assert.deepEqual(readings.map(x=>x[0]),['红光到达','绿光到达','蓝光到达','取样颜色'])
 return readings.map(([,x])=>x)
}
function enumerate(v=[]){
 if(v.length<lab.slots.length){
  for(const i of lab.slots[v.length].options.keys())enumerate([...v,i])
  return
 }
 const [x,y]=samples[v[7]]
 const expected=optics(v).receive(x,y,power),actual=readings(v)
 assert.deepEqual(actual.slice(0,3),expected.map(n=>n+'%'))
 if(!expected.some(Boolean))assert.equal(actual[3],'无光')
 else if(new Set(expected).size===1)assert.equal(actual[3],expected[0]===100?'白色':'灰色')
 else assert.match(actual[3],/^(偏)?(红|绿|蓝|黄|品红|青)色?$/)
 count++
}
enumerate()
assert.equal(count,110592)

function checkPick({root,update}){
 const camera=new T.PerspectiveCamera(2*Math.atan(5.7*1.068/32)*180/Math.PI,1.7,.04,98)
 camera.position.setFromSphericalCoords(16,Math.PI/2-.17,.24)
 camera.lookAt(0,0,0);camera.updateMatrixWorld()
 const ray=new T.Raycaster()
 function pick(view,node,x,y,z){
  const target=node.localToWorld(new T.Vector3(x,y,z)).project(view)
  assert(Math.abs(target.x)<1&&Math.abs(target.y)<1)
  ray.setFromCamera(target,view)
  for(const {object} of ray.intersectObjects(root.children,true)){
   if(!object.visible)continue
   for(let o=object;o;o=o.parent)if(o.userData.slot!==undefined)return o.userData.slot
  }
 }
 for(const [i,{name}] of lab.slots.entries()){
  assert.equal(pick(camera,root.getObjectByName(name),0,0,.05),i,'前面板无法选中'+name)
 }
 const front=new T.OrthographicCamera(-5.17,5.17,3.04,-3.04,.04,98)
 front.position.z=16;front.updateMatrixWorld()
 const probe=root.getObjectByName('取样圈')
 for(const time of [0,.4,1.77,1.99]){
  update(time);root.updateMatrixWorld(true)
  for(const view of [front,camera]){
   for(const [x,y] of [[0,0],[0,.095],[.095,0],[-.095,0],[0,-.095]]){
    assert.equal(pick(view,probe,x,y,.003),7,'指示光线或光点挡住了取样圈')
   }
  }
 }
 if(root.getObjectByName('绿光路')&&!root.getObjectByName('挡光面')){
  const rod=root.getObjectByName('绿光路').children[0]
  assert.equal(pick(front,rod,0,0,0),4,'取样圈外仍可点选绿光路')
 }
}
function checkPivots(mount,lamp){
 const pins=mount.getObjectsByProperty('name','灯头转轴')
 assert.equal(pins.length,2)
 const barrel=lamp.getObjectByName('灯筒'),band=lamp.getObjectByName('彩环')
 const bandEnd=band.position.z+band.geometry.parameters.points[2].y
 for(const pin of pins){
  const p=lamp.worldToLocal(pin.getWorldPosition(new T.Vector3()))
  const {radiusTop,height}=pin.geometry.parameters
  near(p.y,0)
  near(Math.abs(p.x)-height/2,barrel.geometry.parameters.radiusTop)
  near(Math.abs(p.x)+height/2,.361-.085/2)
  assert(p.z-radiusTop>bandEnd,'转轴穿入灯头彩环')
  assert(p.z+radiusTop<.328-.018/2,'转轴穿入散热片')
 }
}
function checkScreen(root,plan,v){
 const face=root.getObjectByName('幕面'),marker=root.getObjectByName('取样圈')
 assert.equal(face.material.side,T.DoubleSide)
 assert.equal(face.material.toneMapped,false)
 assert.equal(face.material.map.colorSpace,T.SRGBColorSpace)
 const {data,width,height}=face.material.map.image
 const dpi=width/60
 near(height,34*dpi)
 near(face.geometry.parameters.width,6);near(face.geometry.parameters.height,3.4)
 near(face.parent.position.z,-1.375);near(face.parent.position.y,.4)
 const [sx,sy]=samples[v[7]]
 near(marker.position.x,sx/10);near(marker.position.y,sy/10)
 assert.equal(marker.userData.slot,7)
 function pixel(x,y){
  const col=Math.floor((x+30)*dpi),row=Math.floor((y+17)*dpi),offset=4*(width*row+col)
  const actual=[data[offset],data[offset+1],data[offset+2]]
  const expected=plan.receive((col+.5)/dpi-30,(row+.5)/dpi-17,display)
  if(expected.some(Boolean))assert.deepEqual(actual,expected)
  else assert(Math.max(...actual)<128,'未受光处应该暗')
  assert.equal(data[offset+3],255)
  pixels++
  return actual.map(n=>+(n>=128)).join('')
 }
 for(let x=-29;x<=29;x+=2)for(let y=-16;y<=16;y+=2)pixel(x,y)
 for(const p of samples)pixel(...p)
 if(v.join()===lab.presets[0].values.join()){
  assert.deepEqual([[-12,0],[0,12],[12,0],[-6,0],[6,0],[0,-6],[0,0]].map(p=>pixel(...p)),
   ['100','010','001','110','011','101','111'])
 }
 const row=[]
 for(let j=-60;j<60;j++)row.push(pixel((j+.5)/2,0))
 return row
}
function checkCardSlot(root,plate){
 const holder=root.getObjectByName('遮光片夹座')
 const jaws=holder.children.filter(o=>o.geometry?.type==='ExtrudeGeometry')
 assert.equal(jaws.length,2)
 assert.equal(jaws[0].geometry,jaws[1].geometry)
 const padTop=Math.max(...holder.children.filter(o=>o.geometry?.type==='BoxGeometry')
  .map(o=>new T.Box3().setFromObject(o,true).max.y))
 const jawBoxes=jaws.map(o=>new T.Box3().setFromObject(o,true)).sort((a,b)=>a.min.z-b.min.z)
 const centre=holder.getWorldPosition(new T.Vector3()).z
 near(jawBoxes[0].max.z,centre);near(jawBoxes[1].min.z,centre)
 const edge=plate&&new T.Box3().setFromObject(plate,true)
 for(const [j,o] of jaws.entries()){
  const p=o.geometry.attributes.position,v=new T.Vector3(),ends=[]
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
   if(Math.abs(v.z-centre)<1e-6){
    near(v.y,padTop)
    ends.push(v.x)
   }
  }
  assert(ends.length>=2)
  if(edge){
   near(edge.min.y,padTop)
   assert(Math.min(...ends)<edge.min.x&&Math.max(...ends)>edge.max.x,'夹口未托住整个片底')
  }
  assert(jawBoxes[j].max.y>padTop+.05)
 }
 return root.worldToLocal(jawBoxes[0].max.clone()).y
}
function verify(v){
 const plan=optics(v),model=lab.create(v),{root}=model
 root.updateMatrixWorld(true)
 root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
 const bounds=new T.Box3(new T.Vector3(-4,-2.45,-2.1),new T.Vector3(4,2.45,2.1))
 assert(bounds.containsBox(new T.Box3().setFromObject(root)))
 const plate=root.getObjectByName('挡光面')
 const jawTop=checkCardSlot(root,plate)
 assert.equal(!!plate,!!v[6])
 if(plate){
  near(plate.position.y+plate.geometry.parameters.height/2,.34)
  near(plate.geometry.parameters.width,plan.width/10);near(plate.parent.position.z,-.875)
 }
 const row=checkScreen(root,plan,v)
 const rays=[]
 for(const [i,name] of names.entries()){
  const lamp=root.getObjectByName(name+'灯头'),[u,h]=plan.centers[i]
  checkPivots(root.getObjectByName(name+'灯座'),lamp)
  const guide=root.getObjectByName(name+'光路')
  assert.equal(!!guide,!!v[i]);assert.equal(lamp.userData.slot,i)
  near(lamp.position.x,2.4*(i-1));near(lamp.position.y,-.9);near(lamp.position.z,1.125)
  const axis=new T.Vector3(0,0,-1).applyQuaternion(lamp.quaternion)
  const aim=lamp.position.clone().addScaledVector(axis,-2.5/axis.z)
  near(aim.x,u/10);near(aim.y,.4+h/10)
  if(!guide)continue
  const rods=guide.children.filter(o=>o.geometry.type==='CylinderGeometry')
  const dots=guide.getObjectsByProperty('name','追光点')
  assert.equal(rods.length,9);assert.equal(dots.length,5)
  for(const [j,rod] of rods.entries()){
   const axis=new T.Vector3(0,1,0).applyQuaternion(rod.quaternion)
   const end=lamp.position.clone().addScaledVector(axis,-2.5/axis.z)
   const x=10*end.x,y=10*(end.y-.4)
   if(!j){
    const [px,py]=plan.inside(...samples[v[7]],i)?samples[v[7]]:[u,h]
    near(x,px);near(y,py)
   }else near(Math.hypot(x-u,y-h),8.2)
   const stopped=plan.hit(x,y,i)
   if(stopped)end.lerp(lamp.position,.2)
   near(rod.position.distanceTo(lamp.position.clone().lerp(end,.5)),0)
   const delta=rod.geometry.parameters.height*axis.z/2
   assert(rod.position.z-delta<lamp.position.z&&rod.position.z+delta>end.z,'光线越过端面')
   assert(Math.min(lamp.position.y,end.y)-rod.geometry.parameters.radiusTop>jawTop,'光线碰到夹口')
   if(!(j%2)){
    const dot=dots[j/2]
    rays.push({dot,start:lamp.position,end,initial:dot.position.clone(),min:1,max:0})
   }
  }
 }
 assert.equal(model.duration,rays.length?Infinity:0)
 for(let j=0;j<=50;j++){
  model.update(j/25)
  for(const path of rays){
   const {dot,start,end}=path,p=dot.position,r=dot.geometry.parameters.radius*dot.scale.x
   const t=(p.z-start.z)/(end.z-start.z)
   near(start.clone().lerp(end,t).distanceTo(p),0)
   assert.equal(dot.visible,r>0)
   assert(p.z+r<=start.z+1e-8&&p.z-r>=end.z-1e-8,'光点穿过端面')
   assert(p.y-r>jawTop,'光点碰到夹口')
   if(plate){
    const d=Math.hypot(Math.max(0,Math.abs(p.x)-plan.width/20),Math.max(0,p.y-.34),p.z+.875)
    assert(r<=d+1e-8,'光点穿过遮光片')
   }
   path.min=Math.min(path.min,t);path.max=Math.max(path.max,t)
  }
 }
 for(const {dot,min,max,initial} of rays){
  near(dot.position.distanceTo(initial),0)
  assert(min<.021&&max>.979)
  paths++
 }
 if(lab.presets.some(p=>p.values.join()===v.join()))checkPick(model)
 dispose(root)
 models++
 return row
}

// All spot layouts and card widths, plus every actual lesson and preset.
const rows=new Map()
function run(v){
 const key=v.join()
 if(!rows.has(key))rows.set(key,verify(v))
 return rows.get(key)
}
for(let a=0;a<4;a++)for(let b=0;b<3;b++)for(let c=0;c<4;c++)for(let d=0;d<4;d++)
 run([1,2,3,a,b,c,d,models%9])
for(const p of lab.presets)run(p.values)
const targets={
 yellow:['030绿色','330黄色'],ratio:['330黄色','310偏红'],dimmer:['001蓝色','003蓝色'],
 bridge:['003蓝色','303品红色'],white:['330黄色','333白色'],flip:['303品红色','333白色'],
 survey:['330黄色','033青色'],cross:['333白色','033青色'],double:['333白色','300红色'],
 blackout:['303品红色','000无光']
}
const ids=new Set(),pairs=new Set(),controls=new Set()
for(const x of investigations){
 const pair=[x.a,x.b],key=pair.map(v=>v.join()).sort().join('|')
 assert(!ids.has(x.id)&&!pairs.has(key))
 ids.add(x.id);pairs.add(key);controls.add(x.a.findIndex((n,i)=>n!==x.b[i]))
 assert.equal(x.a.filter((n,i)=>n!==x.b[i]).length,1)
 assert.match(x.id,/^p-rgb-/)
 for(const field of ['title','question','observe','explain','expected','limit'])assert(x[field].length>3)
 assert(x.source[0].length>5);assert.equal(new URL(x.source[1]).protocol,'https:')
 assert.deepEqual(pair.map(v=>{
  assert.equal(v.length,lab.slots.length)
  v.forEach((n,i)=>assert(lab.slots[i].options[n]))
  const [r,g,b,color]=readings(v)
  return [r,g,b].map(n=>power.indexOf(parseFloat(n))).join('')+color
 }),targets[x.id.slice(6)],x.id)
 const [a,b]=pair.map(run)
 if(x.id==='p-rgb-survey')assert.deepEqual(a,b,'移动取样圈不应移动光斑')
 if(x.id==='p-rgb-bridge'){
  assert.equal(a.slice(24,72).filter(s=>s==='000').length/2,4)
  assert.equal(b.filter(s=>s==='101').length/2,8)
 }
 if(x.id==='p-rgb-white')assert.equal(b.filter(s=>s==='111').length/2,20)
 if(x.id==='p-rgb-cross')assert.deepEqual([b[48],b[60],b[72]],['110','101','011'])
 if(x.id==='p-rgb-double')assert.deepEqual([b[54],b[66]],['100','001'])
 if(x.id==='p-rgb-blackout')assert.equal(b.slice(56,64).filter(s=>s==='000').length/2,4)
}
assert.equal(ids.size,Object.keys(targets).length)
assert.equal(controls.size,lab.slots.length)
console.log('三色光舞台通过 · '+count+' 组读数 · '+models+' 组几何 · '+paths+' 条动态光路 · '+pixels+' 个幕面采样点 · '+ids.size+' 项对照探究')
