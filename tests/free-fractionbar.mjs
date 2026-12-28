import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/fractionbar.js'
import {Museum} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const slots=lab.slots.map(s=>s.options),near=(x,y)=>assert(Math.abs(x-y)<3e-7,x+' ≠ '+y)
const pos=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
const counts=['0 块','1 块','2 块','3 块','4 块','5 块','6 块']
const sizes=['每块 1/2','每块 1/3','每块 1/4','每块 1/5','每块 1/6']
assert.deepEqual(slots,[sizes,counts,sizes,counts,['比长','拼合']])
assert(!lab.clockScale)
const layouts=new Map(),remember=v=>layouts.set(v.join(),v)
let cases=0,frames=0,picks=0,over=0,exact=0,equal=0,zero=0

// All choices partition a sixty-cell reference strip. Find the smallest
// denominator for the remainder by direct search, independently of gcd.
function formatted(value){
 const units=Math.floor(value/60),tail=value%60
 if(!tail)return String(units)
 for(let d=2;d<=60;d++)if(tail*d%60===0)return (units?units+'又':'')+tail*d/60+'/'+d
 assert.fail('未找到最简分数')
}
function reference([a,n,b,m,join]){
 const orange=n*60/(a+2),blue=m*60/(b+2),sum=orange+blue,gap=Math.abs(orange-blue)
 const cells=[[2,6,4,10,6],[6,3,12,15,6],[4,12,4,20,12],[10,15,20,5,30],[6,6,12,30,6]][a][b]
 const range=Math.max(1,Math.ceil((join?sum:Math.max(orange,blue))/60))
 return {orange,blue,sum,gap,range,cells}
}
for(let a=0;a<5;a++)for(let b=0;b<5;b++)for(let n=0;n<7;n++)for(let m=0;m<7;m++){
 for(const join of [0,1]){
  const v=[a,n,b,m,join],{orange,blue,sum,gap,range,cells}=reference(v)
  const {headline,readings,detail}=lab.solve(v)
  assert.deepEqual(readings,[
   ['橙条',n?n+'/'+(a+2):'0'],['蓝条',m?m+'/'+(b+2):'0'],
   ['相差',formatted(gap)],['合计',formatted(sum)]
  ],v.join())
  assert(range>=1&&range<=6&&cells<=30)
  if(!sum){
   assert.equal(headline,'等你来取块')
   zero++
  }else{
   assert(detail.includes(cells+' 个相等的小格'))
   assert(detail.includes('橙条占 '+orange*cells/60+' 格，蓝条占 '+blue*cells/60+' 格'))
   if(join){
    assert(detail.includes('接起来共 '+sum*cells/60+' 格'))
    if(sum===60){exact++;assert(headline.includes('刚好'))}
    if(sum>60)over++
   }else if(!gap){
    equal++
    assert(headline.includes('一样长'))
   }else{
    assert(headline.startsWith(orange>blue?'橙条':'蓝条'))
    assert(detail.includes('相差 '+gap*cells/60+' 格'))
   }
  }
  cases++
  if(n===6&&m===6||n===1&&m===2||n===b&&m===a||n===0&&m===6&&b===a||m===0&&n===6&&b===a)remember(v)
 }
}
assert.equal(cases,2450)
assert.equal(zero,50)
assert(exact>0&&equal>0&&over>0)
for(const {values} of lab.presets)remember(values)
remember([3,1,4,1,0])

const cameras=[new T.OrthographicCamera(-1,1,1,-1,.04,98),new T.PerspectiveCamera(30,1.6,.04,98)]
for(const [i,camera] of cameras.entries()){
 Museum.prototype.aim.call({camera,dimensions:[960,600],yaw:i*.08,pitch:i*.09,lab:true,
  distance:16,focus:new T.Vector3(),scale:1,config:{width:9.3,height:5.7}})
}
const ray=new T.Raycaster()
function pick(root,point,slot,value,drag=false){
 for(const camera of cameras){
  const p=point.clone().project(camera)
  assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1)
  ray.setFromCamera(p,camera)
  let obj=ray.intersectObjects(root.children,true).find(hit=>{
   for(let o=hit.object;o;o=o.parent)if(!o.visible)return false
   return true
  })?.object
  while(obj&&obj.userData.slot===undefined)obj=obj.parent
  assert.equal(obj?.userData.slot,slot,obj?.name)
  if(value!==undefined)assert.equal(obj.userData.value,value)
  if(drag)assert(obj.userData.slide)
  picks++
 }
}
function checkControls(get,root,stops,n){
 for(const [i,slot] of lab.slots.entries())pick(root,pos(get(slot.name)),i)
 for(const [i,name] of ['比长','拼合'].entries())pick(root,pos(get(name)),4,i)
 const handle=get('橙条手柄')
 assert.equal(stops.length,7)
 near(bounds(handle).min.z,bounds(get('取块轨')).max.z)
 near(pos(handle).distanceTo(stops[n]),0)
 pick(root,stops[n],1,undefined,true)
 for(const [idx,color] of ['橙','蓝'].entries()){
  for(let d=2;d<=6;d++)pick(root,pos(get(color+'分母'+d)),idx*2,d-2)
  for(const [j,p] of stops.entries()){
   const key=get(color+'数量'+j)
   near(pos(key).x,p.x)
   if(j)assert(p.x>stops[j-1].x)
   pick(root,pos(key),idx*2+1,j)
  }
 }
}
for(const v of layouts.values()){
 const [a,n,b,m,join]=v
 const {orange,blue,sum,gap,range,cells}=reference(v)
 const {root,update,duration,stops}=lab.create(v)
 const get=name=>root.getObjectByName(name)
 root.updateMatrixWorld(true)
 assert.equal(duration,sum?5:0)
 assert.equal(!!get('橙条'),n>0)
 assert.equal(!!get('蓝条'),m>0)
 checkControls(get,root,stops,n)
 const board=bounds(get('磁板')),ruler=bounds(get('尺身'))
 const bed=bounds(get('磁条衬板')),lanes=['橙条滑道','蓝条滑道'].map(s=>bounds(get(s)))
 near(bed.min.z,board.max.z)
 assert(bed.min.x>board.min.x&&bed.max.x<board.max.x)
 for(const lane of lanes){
  near(lane.min.z,bed.max.z)
  assert(lane.min.x>=bed.min.x&&lane.max.x<=bed.max.x)
 }
 near(bounds(get('底座')).max.y,bounds(get('背框')).min.y)
 near(bounds(get('背框')).max.z,board.min.z)
 const x0=pos(get('尺格0')).x,unit=pos(get('整数1')).x-x0,cell=unit/cells
 assert(!get('尺格'+(range*cells+1)))
 for(let j=0;j<=range*cells;j++){
  const tick=get('尺格'+j)
  near(pos(tick).x,x0+j*cell)
  if(j%cells===0)near(pos(tick).x,pos(get('整数'+j/cells)).x)
  if(j)assert(bounds(get('尺格'+(j-1))).max.x<bounds(tick).min.x)
 }
 // Sample both sides of each motion transition, then scrub backward.
 // The raised ruler and the two rows must remain physically disjoint
 // even while the blue bar crosses the scale to close the joint.
 const rowData=[['橙',n,a+2],['蓝',m,b+2]].map(([color,count,d])=>{
  assert(!get(color+'块'+(count+1)))
  const tiles=Array.from({length:count},(_,j)=>get(color+'块'+(j+1)))
  const shapes=tiles.map(tile=>{
   const body=bounds(tile.getObjectByName('块体'))
   near(body.max.x-body.min.x,unit/d)
   assert(body.max.z-body.min.z>.1)
   return bounds(tile).translate(pos(tile).negate())
  })
  return {tiles,shapes}
 })
 const seen=new Map()
 for(const t of [-1,0,.05,.15,.2,.21,.36,.5,.57,.6,.69,.704,.71,.73,.75,.78,.8,.84,.87,.874,.946,1,2,.78,.5,.2,0]){
  update(t*5)
  root.updateMatrixWorld(true)
  const strips=rowData.map(({tiles,shapes},i)=>{
   const row=new T.Box3()
   for(const [j,tile] of tiles.entries()){
    const block=shapes[j].clone().translate(pos(tile))
    // The offset loading pose can extend past the last scale division.
    // Check the actual magnetic foot, including the blue row after joining.
    const foot=bounds(tile.getObjectByName('磁性底片'))
    assert(foot.min.x>=bed.min.x&&foot.max.x<=bed.max.x)
    if(t>=.2&&(!i||!join||t<=.57||t>=1)){
     const lane=lanes[join&&t>=1?0:i]
     assert(lane.min.y>=foot.min.y&&lane.max.y<=foot.max.y)
     assert(foot.min.x>=lane.min.x&&foot.max.x<=lane.max.x)
     near(foot.min.z,lane.max.z)
    }
    assert(block.min.x>board.min.x&&block.max.x<board.max.x)
    assert(block.min.z>board.max.z)
    assert(block.min.y>ruler.max.y||block.max.y<ruler.min.y||block.min.z>bounds(get('整数0')).max.z)
    if(j){
     assert(block.min.x>=row.max.x-3e-7)
     if(t>=.2)near(row.max.x,block.min.x)
    }
    if(t===1)pick(root,pos(tile),2*i+1)
    row.union(block)
   }
   return row
  })
  const [A,B]=strips
  assert(A.max.y<=B.min.y||B.max.y<=A.min.y||A.max.x<=B.min.x+3e-7||B.max.x<=A.min.x+3e-7)
  assert.equal(get('结果标线').visible,!!sum&&t>=1)
  if(n&&t>=.5)near(A.min.x,x0)
  if(m&&t<=.5)assert(B.min.x>x0)
  if(n&&m&&t===.2)assert(A.min.x<B.min.x)
  if(t>=1){
   if(n)near(A.max.x,x0+unit*orange/60)
   if(m){
    near(B.min.x,x0+(join?unit*orange/60:0))
    near(B.max.x,x0+unit*(join?sum:blue)/60)
    if(join&&n){near(B.min.x,A.max.x);near(B.min.y,A.min.y)}
   }
   const width=join?sum:gap
   if(width){
    const line=bounds(get('标线'))
    near(line.max.x-line.min.x,unit*width/60)
    near(line.min.x,x0+unit*(join?0:Math.min(orange,blue))/60)
   }else assert(!get('标线'))
  }
  if(seen.has(t))assert.deepEqual(strips,seen.get(t))
  else seen.set(t,strips)
  frames++
 }
 dispose(root)
}
console.log('分数拼条通过',cases,'组搭配，含',over,'组超过整条、',exact,'组拼成一条、',equal,'组等长、',
 layouts.size,'套装配、',frames,'帧对齐与间隙、',picks,'次正面斜视点选。')
