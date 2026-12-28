import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,measure} from '../src/free/basketarc.js'
import {dispose} from '../src/primitives.js'
import {Museum,visibleLineage} from '../src/museum.js'

const g=9.8,unit=.756,origin=-3.32,deck=-1.7,z=.21
const X=x=>origin+unit*x,Y=y=>deck+unit*y
const near=(a,b,eps=2e-7)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)
const world=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
const options=[
 [0,6,6.5,7,7.5,8,8.5],[30,35,40,45,50,55,60,65],
 [1.5,1.75,2,2.25,2.5],[2,2.5,3,3.5,4,4.5,5,5.5,6],[2.45,2.75,3.05,3.35]
]
assert.equal(lab.title,'篮球抛射台')
assert.equal(lab.clockScale,undefined)
assert.deepEqual(lab.slots.map(s=>s.options.map(x=>parseFloat(x)||0)),options)
const presets=lab.presets.map(item=>item.values)
assert.deepEqual(presets.at(-1),[0,0,0,0,0])
assert.equal(presets[0].filter((v,i)=>v!==presets[1][i]).length,1)
assert.ok(presets[0][3]>0&&presets[0][3]<8)
assert.ok(presets.filter(v=>measure(v).duration>0).length>=4)

// Use energy to find the rise, then free fall from rest at the apex.
// Neither the vertical quadratic nor its discriminant is used here.
function reference(values){
 const [v,a,h,d,H]=values.map((n,i)=>options[i][n])
 const u=v*Math.cos(a*Math.PI/180),w=Math.sqrt(Math.max(0,v*v-u*u))
 const peak=h+w*w/(2*g),apex=w/g
 const down=y=>Math.sqrt(2*(peak-y)/g)
 const time=v?apex+down(.12):0
 const cross=v&&peak>H+1e-10?apex+down(H):null
 const x=cross===null?null:u*cross,error=x===null?null:x-d
 const hit=error!==null&&Math.abs(error)+.12<=.225
 return {v,a,h,d,H,u,w,peak,apex,time,cross,x,error,hit}
}
let cases=0,hits=0,tangents=0,empty=0,risingOnly=0,frames=0,picks=0
const layouts=new Map()
const add=v=>layouts.set(v.join(),v)
for(const v of presets)add(v)
function check(values=[]){
 if(values.length<options.length){
  for(const i of options[values.length].keys())check([...values,i])
  return
 }
 const f=reference(values),data=measure(values),result=lab.solve(values)
 const {v,d,H,peak,apex,time,cross,x,error,hit}=f
 const {readings,headline,detail}=result
 cases++
 assert.ok(!/NaN|undefined|Infinity/.test(JSON.stringify(result)))
 assert.ok(headline&&detail)
 assert.equal(readings.length,4)
 near(data.time,time)
 assert.equal(data.hit,hit)
 if(!v){
  assert.ok(readings.every(([label,value])=>label&&value==='—'))
  assert.equal(data.duration,0)
  assert.equal(data.peak,null)
  empty++
  return
 }
 near(data.duration,8)
 near(data.peakTime,apex)
 near(data.peak,peak)
 near(f.h+f.w*time-g*time*time/2,.12)
 assert.ok(X(f.u*time)+.12*unit<4.072&&Y(peak)+.12*unit<2.7)
 const read=(n,unit)=>n===null?'—':n.toFixed(3)+' '+unit
 const offset=error===null?'—':(error>1e-10?'+':error< -1e-10?'−':'')+Math.abs(error).toFixed(5)+' m'
 assert.deepEqual(readings.map(r=>r[1]),[read(peak,'m'),read(cross,'s'),read(x,'m'),offset])
 assert.ok(detail.includes(read(time,'s')))
 if(cross===null){
  assert.equal(data.cross,null)
  assert.equal(data.error,null)
  if(Math.abs(peak-H)<1e-10){
   assert.match(headline,/等高/)
   tangents++
  }else assert.ok(peak<H&&headline.includes('未达到'))
  return
 }
 near(data.cross,cross)
 near(data.error,error)
 near(data.x,x)
 assert.ok(cross>apex&&cross<time)
 near(f.h+f.w*cross-g*cross*cross/2,H)
 if(hit){
  hits++
  assert.match(headline,/^命中/)
 }else{
  assert.match(headline,error>0?/偏远/:/偏短/)
  const rising=f.u*(2*apex-cross)
  if(Math.abs(rising-d)<=.105){
   if(!risingOnly)add(values)
   risingOnly++
  }
 }
 // A displayed 0.105 m to three decimal places could conceal a miss.
 if(Math.abs(Math.abs(error)-.105)<.0001)add(values)
}
check()
assert.deepEqual([cases,empty],[10080,1440])
assert.ok(hits&&tangents&&risingOnly)
assert.equal(measure(presets[0]).error,0)
assert.ok(!measure(presets[1]).hit)
assert.ok(measure(presets[2]).hit)
assert.equal(measure(presets[3]).cross,null)
assert.equal(measure([2,2,1,2,0]).hit,false)
for(let i=0;i<9;i++)add([1+i%6,i%8,i%5,i,i%4])
for(const v of [[6,7,4,8,3],[6,2,4,8,0],[1,0,0,0,3],[1,7,4,0,0],[0,7,4,8,3]])add(v)

function camera(yaw,pitch,ortho=false){
 const camera=ortho?new T.OrthographicCamera(-1,1,1,-1,.04,98):new T.PerspectiveCamera(30,930/570,.04,98)
 Museum.prototype.aim.call({camera,yaw,pitch,dimensions:[930,570],lab:true,scale:1,distance:16,
  focus:new T.Vector3(),config:{width:9.3,height:5.7}})
 return camera
}
const views=[camera(.105,.115),camera(0,0,true),camera(0,Math.PI/2,true)]
const ray=new T.Raycaster()
function pick(root,camera,obj,slot,value,slide=false){
 const pos=world(obj).project(camera)
 assert.ok(Math.max(Math.abs(pos.x),Math.abs(pos.y))<1)
 ray.setFromCamera(pos,camera)
 let hit=ray.intersectObject(root,true).find(r=>visibleLineage(r.object))?.object
 while(hit&&hit.userData.slot===undefined)hit=hit.parent
 assert.equal(hit?.userData.slot,slot,obj.name+' → '+hit?.name)
 assert.equal(hit.userData.value,value)
 assert.equal(!!hit.userData.slide,slide)
 picks++
}
function geometry(root,get,stops,values,f){
 near(bounds(get('落球面')).max.y,deck)
 const slider=get('slider-basketarc-distance')
 near(bounds(get('篮距导轨')).max.z,bounds(slider).min.z)
 assert.equal(stops.length,options[3].length)
 near(world(slider).distanceTo(stops[values[3]]),0)
 near(world(slider).x,X(f.d))
 near(get('抛射臂').rotation.z,f.a*Math.PI/180)
 near(world(get('仰角盘')).y,Y(f.h))
 const hoop=world(get('篮圈'))
 near(hoop.x,X(f.d))
 near(hoop.y,Y(f.H))
 near(world(get('篮心等高线')).y,hoop.y)
 const rim=get('后半篮圈').geometry.parameters
 near(rim.radius-rim.tube,unit*.225)
 const r=unit*.12
 const labels=get('米数标牌'),quadrant=bounds(get('仰角盘'))
 const board=bounds(labels.children.find(o=>bounds(o).getSize(new T.Vector3()).x>7))
 near(bounds(labels).min.y,deck)
 assert.ok(quadrant.min.y-board.max.y>.017,'仰角盘与米数标牌之间应有间隙')
 assert.ok(board.min.y-(deck+2*r)>.017,'米数标牌下沿必须高于落地篮球')
 if(f.h===1.5)near(quadrant.min.y-board.max.y,board.min.y-deck-2*r)
 for(const name of ['移动篮架','篮架升降柱','轨迹测量板','出手升降架','仰角盘']){
  assert.ok(bounds(get(name)).max.z<z-r,name+' 侵入球路')
 }
 // Projection of the barrel lip onto its local axis is behind the
 // release sphere. The whole shot subsequently travels to the right.
 const mouth=get('出手托口')
 assert.ok(-mouth.position.x-mouth.geometry.parameters.height/2>r)
 const ruler=bounds(get('高度尺'))
 assert.ok(ruler.max.y<Y(5.6)&&ruler.min.y>deck)
 for(const [i,camera] of views.entries()){
  pick(root,camera,slider,3,undefined,true)
  if(i===2)continue
  if(get('米标0'))for(let j=0;j<=9;j++){
   const label=get('米标'+j)
   near(world(label).x,X(j))
   ray.setFromCamera(world(label).project(camera),camera)
   assert.equal(ray.intersectObject(root,true).find(r=>visibleLineage(r.object))?.object.uuid,label.uuid,label.name+' 遮挡')
  }
  for(const slot of [0,1,2,4])pick(root,camera,get(lab.slots[slot].name),slot)
  for(const [j,d] of options[3].entries()){
   near(stops[j].x,X(d))
   pick(root,camera,get('篮距档'+j),3,j)
  }
 }
 const point=new T.Vector3()
 for(const cam of views){
  root.traverseVisible(o=>{
   if(!o.isMesh||o.isInstancedMesh)return
   const p=o.geometry.attributes.position
   for(let i=0;i<p.count;i++){
    point.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).project(cam)
    assert.ok(Math.max(Math.abs(point.x),Math.abs(point.y))<1,o.name+' 越界')
   }
  })
 }
}
function motion(get,f,t){
 const ball=get('篮球'),clock=get('飞行计时表')
 const ticks=f.v?Math.round(t*100):null
 assert.equal(clock.userData.ticks,ticks)
 for(let j=0;j<3;j++){
  const mask=get('计时位'+j).children.reduce((m,n,i)=>m+(n.visible?1<<i:0),0)
  assert.equal(mask,f.v?[63,6,91,79,102,109,125,7,127,111][String(ticks).padStart(3,'0')[j]]:64)
 }
 if(!f.v){
  assert.equal(ball,undefined)
  assert.equal(get('球心轨迹'),undefined)
  return
 }
 const p=world(ball),x=f.u*t,y=f.peak-g*(t-f.apex)**2/2
 near(p.x,X(x));near(p.y,Y(y));near(p.z,z)
 near(ball.geometry.parameters.radius,.12*unit)
 assert.ok(p.y-.12*unit>=deck-1e-9)
 near(world(get('落点投影')).x,p.x)
 const top=get('最高点')
 assert.equal(top.visible,t>=f.apex-1e-11)
 near(world(top).x,X(f.u*f.apex));near(world(top).y,Y(f.peak))
 const marker=get('下降穿越点')
 assert.equal(!!marker,f.cross!==null)
 if(marker){
  assert.equal(marker.visible,t>=f.cross-1e-11)
  near(world(marker).x,X(f.x));near(world(marker).y,Y(f.H))
  assert.equal(marker.children[1].material.color.getHex(),f.hit?0x20fba0:0xff615e)
 }
 const flash=get('等时白点')
 assert.equal(flash.count,Math.floor(10*t+1e-10)+1)
 for(let i=0;i<flash.count;i++){
  const matrix=new T.Matrix4()
  flash.getMatrixAt(i,matrix)
  const a=new T.Vector3().setFromMatrixPosition(matrix)
  near(a.x,X(f.u*i/10));near(a.y,Y(f.peak-g*(i/10-f.apex)**2/2))
 }
 const curve=get('已飞弧线').geometry
 const end=curve.drawRange.count/6,position=curve.attributes.position
 const tail=new T.Vector3().fromBufferAttribute(position,2*end).lerp(new T.Vector3().fromBufferAttribute(position,2*end+1),.5)
 assert.ok(Math.hypot(tail.x-p.x,tail.y-p.y)<.12*unit)
}
for(const v of layouts.values()){
 const f=reference(v),decorated=v===presets[0]
 if(decorated)globalThis.document={createElement:()=>({getContext:()=>({fillText(){}})})}
 const {root,stops,duration,update}=lab.create(v)
 if(decorated)delete globalThis.document
 const get=n=>root.getObjectByName(n)
 try{
  root.updateMatrixWorld(true)
  geometry(root,get,stops,v,f)
  near(duration,f.v?8:0)
  const times=[-1,0,.1,.45,.87,1,1.34,.36,0].map(x=>x*duration)
  if(f.v)for(const event of [f.apex,f.cross,.1].filter(x=>x!==null)){
   const s=duration*event/f.time
   times.push(s-1e-5,s,s+1e-5)
  }
  for(const seconds of times){
   update(seconds)
   root.updateMatrixWorld(true)
   root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
   motion(get,f,duration?Math.min(1,Math.max(0,seconds/duration))*f.time:0)
   frames++
  }
 }finally{dispose(root)}
}
console.log('篮球抛射台通过',cases,'组读数，',tangents,'组相切，',risingOnly,'组排除上升误判，',layouts.size,'套装配，',frames,'帧，',picks,'次点选。')
