import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/ramp.js'
import {dispose} from '../src/primitives.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<3e-7,a+' ≠ '+b)
const bounds=o=>new T.Box3().setFromObject(o,true)
const point=o=>o.getWorldPosition(new T.Vector3())
const ray=new T.Raycaster()
ray.layers.enable(1)
const angles=lab.slots[0].options.length
let runs=0,frames=0,clearance=Infinity
function checkRow(parent,n,prefix){
 const row=parent.children.find(o=>o.isInstancedMesh&&o.count===n)
 assert.ok(row)
 const mat=new T.Matrix4()
 for(let j=0;j<n;j++){
  const tick=parent.getObjectByName(prefix+j)
  assert.ok(tick.layers.isEnabled(1))
  row.getMatrixAt(j,mat)
  for(const side of [-1,1]){
   const p=new T.Vector3(.5,side*.5,.5).applyMatrix4(mat)
   const {width,height,depth}=tick.geometry.parameters
   const q=new T.Vector3(width/2,side*height/2,depth/2).applyMatrix4(tick.matrix)
   near(p.distanceTo(q),0)
  }
 }
}
function check(v){
 const {root,update,duration,stops}=lab.create(v)
 const get=name=>root.getObjectByName(name)
 try{
  root.updateMatrixWorld(true)
  checkRow(get('倾角仪'),11,'角刻')
  const back=bounds(get('测力屏背盖'))
  near(back.max.z,-.3935)
  assert.ok(back.min.z>bounds(get('底座')).min.z)
  if(!v[0])return
  const rail=get('斜面'),handle=get('终点手柄'),face=get('导轨承面')
  checkRow(rail,21,'斜尺')
  const normal=new T.Vector3(0,0,-1)
  for(const p of stops){
   for(const offset of [-.15,0,.15]){
    const start=p.clone().add(new T.Vector3(offset,0,0).applyQuaternion(rail.quaternion))
    ray.set(start,normal)
    const hit=ray.intersectObject(face)[0]
    assert.ok(hit,'手柄悬空')
    near(hit.distance,.049)
   }
  }
  near(point(handle).distanceTo(stops[v[3]]),0)
  const posts=['高支架','低支架'].map(n=>bounds(get(n)))
  for(const jack of posts){
   near(jack.min.y,bounds(get('底座')).max.y)
   assert.ok(jack.max.z<bounds(get('终点导轨')).min.z)
   assert.ok(jack.min.z>bounds(get('背面加强条')).max.z)
  }
  assert.ok(bounds(get('终点导轨')).min.y>bounds(get('底座')).max.y)
  const gap=bounds(rail).min.x-bounds(get('样片1')).max.x
  clearance=Math.min(clearance,gap)
  assert.ok(gap>0)
  const slider=get('滑块')
  if(!slider)return
  const id=v[2]
  for(const progress of [0,.5,.94,1,.1,0]){
   update(progress*duration)
   root.updateMatrixWorld(true)
   const arm=bounds(get('指针臂'))
   for(let j=0;j<id;j++){
    const mark=get('配重标记'+j)
    assert.equal(mark.parent,slider)
    near(bounds(mark).min.z,bounds(get('橙块')).max.z)
    const p=point(mark)
    ray.set(p.clone().add(new T.Vector3(0,0,1)),normal)
    assert.equal(ray.intersectObject(slider,true)[0].object.uuid,mark.uuid)
    assert.ok(!arm.containsPoint(p))
   }
   assert.equal(get('配重标记'+id),undefined)
   near(slider.position.x,-2+(duration?(v[3]+1)*progress**2:0))
   frames++
  }
  runs++
 }finally{dispose(root)}
}
check([0,0,0,0,0])
check([1,0,0,0,0])
for(let i=1;i<angles;i++)for(let d=0;d<4;d++)check([i,1,d+1,d,1])
check(lab.presets[0].values)
console.log('ramp',runs,'套装配',frames,'帧，样片与斜面最小水平间距',clearance.toFixed(6))
