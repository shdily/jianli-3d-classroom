import assert from 'node:assert/strict'
import {layoutLabels} from '../src/label-layout.js'

const rect=(left,top,right,bottom)=>({left,top,right,bottom})
function check(items,width,height,blocked,bottom=height-5){
 layoutLabels(items,width,height,{blocked,top:9,bottom})
 const occupied=blocked.slice()
 for(const {box:r,x,y} of items){
  if(!r)continue
  const gap=Math.hypot(Math.max(0,r.left-x,x-r.right),Math.max(0,r.top-y,y-r.bottom))
  assert(gap>=6-1e-6&&gap<=(width<530?72:90)+1e-6,width+' px 视区引线长 '+gap+' px')
  assert(r.left>=5&&r.right<=width-5&&r.top>=9&&r.bottom<=bottom,'标签越界')
  for(const b of occupied)assert(r.left>=b.right||r.right<=b.left||r.top>=b.bottom||r.bottom<=b.top,'标签遮挡控件或其他标签')
  occupied.push(r)
 }
 return occupied.length-blocked.length
}

// A zoomed-out trapezoid panned towards the upper-left corner of the lesson.
// Before bounding the search, three of its leaders were 93–125 px long.
const points=[[51,65,58],[78.2,84.8,55],[4,45.2,55],[23.8,45.2,66],[47,88.5,78]]
 .map(([x,y,w])=>({x,y,w,h:27}))
const tools=[rect(11,11,97,46),rect(11,50,97,64),rect(101,11,283,46)]
assert(check(points,294,368,tools,247)>=3,'挤压时仍有三个可用位置')
const free=[[54,110],[152,128],[237,110],[76,194],[222,202]]
points.forEach((p,i)=>{[p.x,p.y]=free[i]})
assert.equal(check(points,294,368,tools,247),5,'移回可见区域应恢复全部五个标签')

// Reuse the same objects to exercise both stale positions and recovery.
for(const width of [529,530,1920]){
 const bar=[rect(0,0,width,110)]
 const pin={x:width/2,y:210,w:110,h:27}
 const other={x:95,y:330,w:74,h:27}
 const count=()=>check([pin,other],width,500,bar)
 assert.equal(count(),2)
 pin.y=15
 assert.equal(count(),1,'控件下方空间不足时只隐藏被挤出的标签')
 assert(!pin.box&&other.box)
 pin.y=35
 assert.equal(count(),width<530?1:2,'约 80 px 的引线只能在较宽视区使用')
 pin.y=210
 assert.equal(count(),2,'移出控件后标签应重新出现')
}
console.log('标注距离 · 五点挤压、窄屏分界、大屏控件与平移恢复通过')
