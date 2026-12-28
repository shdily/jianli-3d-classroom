import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/vernier.js'
import {investigations} from '../src/free/vernier-lessons.js'
import {dispose} from '../src/primitives.js'

const close=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' != '+b)
const box=o=>new T.Box3().setFromObject(o,true)
const at=o=>new T.Vector3().setFromMatrixPosition(o.matrixWorld)
const choices=lab.slots.map(s=>s.options.map(v=>parseFloat(v)||0))
let configurations=0,ties=0,frames=0
const layouts=new Map()
const remember=v=>layouts.set(v.join(','),v)
function check(v){
 const [n,block,shim,offset,gap]=v.map((x,i)=>choices[i][x])
 const width=block+shim+gap,reading=width+offset
 // Reconstruct each engraved tick's position, then compare it against
 // the nearest millimetre. The end tick duplicates zero at whole mm.
 const marks=Array.from({length:n+1},(_,i)=>{
  const x=reading+i*(1-1/n)
  return {i,error:Math.abs(x-Math.round(x))}
 })
 const best=Math.min(...marks.map(m=>m.error))
 const hits=marks.filter(m=>Math.abs(best-m.error)<1e-8)
 // Both ends have the same residual. Keep the endpoint adjacent to
 // the other mark for a tie at either side of a whole millimetre.
 if(hits[0].i===0&&hits.at(-1).i===n){
  if(hits[1].i===n-1)hits.shift()
  else hits.pop()
 }
 const pair=hits.length===2
 const {headline,readings}=lab.solve(v)
 const [pitch,index,raw,corrected]=readings.map(m=>m[1])
 close(parseFloat(pitch),1/n)
 assert.equal(index,hits.map(m=>m.i).join('/'))
 for(const [s,value] of [[raw,reading],[corrected,width]]){
  const numbers=s.split('～').map(parseFloat)
  assert.equal(numbers.length,hits.length)
  close((numbers[0]+numbers.at(-1))/2,value)
  close(numbers.at(-1)-numbers[0],pair?1/n:0)
 }
 if(gap)assert.match(headline,/留缝/)
 else if(!block&&!shim)assert.match(headline,/闭合/)
 else if(pair)assert.match(headline,/区间/)
 else assert.match(headline,/贴合/)
 if(pair)ties++
 configurations++
}
function walk(v){
 if(v.length===choices.length){
  check(v)
  if(v[3]===(v[1]+v[2])%5&&v[4]===(v[1]+v[2])%4)remember(v)
  return
 }
 for(const i of choices[v.length].keys())walk([...v,i])
}
walk([])
assert.equal(configurations,2160)
assert(ties>0)
const lines={
 pitch:['4','8'],landmark:['7','15'],tie:['7/8','15'],carry:['19','1'],
 limit:['9/10','0'],'zero-sign':['18','2'],transfer:['4','3'],'common-offset':['8','13'],
 ratio:['8','0'],contact:['4','4'],compensation:['18','0'],interval:['3/4','1/2']
}
for(const item of investigations){
 const {id,a,b}=item
 const expected=lines[id.slice('u-vernier-'.length)]
 assert.deepEqual([a,b].map(v=>lab.solve(v).readings[1][1]),expected,id)
 assert.equal(a.filter((x,i)=>x!==b[i]).length,1)
 remember(a);remember(b)
}
assert.equal(investigations.length,Object.keys(lines).length)
for(const preset of lab.presets)remember(preset.values)
remember([1,8,5,2,3]);remember([0,0,0,0,0])
for(const v of layouts.values()){
 const [,block,shim,,gap]=v.map((x,i)=>choices[i][x])
 const {root,duration,update}=lab.create(v)
 root.updateMatrixWorld(true)
 const get=s=>root.getObjectByName(s)
 const left=box(get('固定量爪')).max.x
 const rail=box(get('主尺梁'))
 // The rear corner of the comparison display used to run into the
 // rounded front edge of the right pedestal. Probe the actual surfaces.
 const support=get('主尺梁').parent,display=get('刻线对照').parent
 const hit=(obj,p,d)=>new T.Raycaster(new T.Vector3(...p),new T.Vector3(...d)).intersectObject(obj,true)[0]
 const rear=hit(display,[3.56,-1.7,-1],[0,0,1])
 const toe=hit(support,[3.56,-1.7,.4],[0,0,-1])
 assert(rear.point.z-toe.point.z>.075)
 const deck=hit(support,[0,-1.65,0],[0,-1,0]).point.y
 for(const x of [-3.79,3.79]){
  const base=hit(support,[x,-1.7,.4],[0,0,-1]).object,foot=box(base)
  const post=box(hit(support,[x,-1,.4],[0,0,-1]).object)
  close(foot.min.y,deck);close(foot.max.y,post.min.y)
  const centre=foot.getCenter(new T.Vector3())
  close(centre.x,x);close(centre.z,post.getCenter(new T.Vector3()).z)
  assert(foot.max.z+.03<box(display).min.z)
  for(const dx of [-.215,.215]){
   // The washer seats on the foot, clear of both the post and the fillet.
   const cx=x+dx
   for(const offset of [-.051,0,.051]){
    const p=[cx+offset,centre.y,centre.z]
    assert(p[0]<post.min.x||p[0]>post.max.x)
    close(hit(support,p,[0,1,0]).point.y,foot.max.y)
    close(hit(base,[p[0],foot.max.y+.1,p[2]],[0,-1,0]).point.y,foot.max.y)
   }
  }
 }
 const shape=get('试块'),sheet=get('垫片')
 assert.equal(!!shape,!!block)
 assert.equal(!!sheet,!!shim)
 let contact=left
 for(const [piece,width] of [[shape,block],[sheet,shim]])if(piece){
  close(box(piece).min.x,contact)
  contact+=width*.15
  close(box(piece).max.x,contact)
 }
 let previous=Infinity
 for(let i=0;i<=32;i++){
  update(duration*i/32)
  root.updateMatrixWorld(true)
  const moving=box(get('活动量爪'))
  assert(moving.min.x>=contact-2e-6&&moving.min.x<previous)
  assert(moving.max.x<box(get('刻线对照').parent).min.x)
  previous=moving.min.x
  for(const name of ['上滑块0','上滑块1']){
   const pad=box(get(name))
   close(pad.min.y,rail.max.y)
   close(pad.max.y,box(get('上滑板')).min.y)
   assert(pad.min.x>rail.min.x&&pad.max.x<rail.max.x)
  }
  const back=box(get('背导轨'))
  close(back.max.z,rail.min.z)
  close(back.min.z,box(get('后滑板')).max.z)
  for(const name of ['终态指示','刻线对照'])assert.equal(get(name).visible,i===32)
  assert.equal(get('合爪提示').visible,i!==32)
  frames++
 }
 close(previous-contact,gap*.15)
 const ids=lab.solve(v).readings[1][1].split('/')
 for(const id of ids){
  const track=at(get('主尺线'+id)),cursor=at(get('游标线'+id))
  close(Math.abs(track.x-cursor.x),ids.length===1?0:.05*.15)
  const tick=(track.x-left)/.15-1
  close(tick,Math.round(tick))
 }
 update(0)
 root.updateMatrixWorld(true)
 close(box(get('活动量爪')).min.x-previous,4*.15)
 assert(!get('终态指示').visible)
 dispose(root)
}
console.log('卡尺通过 · '+configurations+' 种组合 · '+ties+' 组半格 · '+layouts.size+' 组装配 · '+frames+' 帧 · '+investigations.length+' 项探究')
