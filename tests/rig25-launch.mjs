import assert from 'node:assert/strict'
import * as T from 'three'
import {dispose} from '../src/primitives.js'
import {lab as launch} from '../src/free/launch.js'
import {lab as basketarc} from '../src/free/basketarc.js'

const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const bounds=o=>new T.Box3().setFromObject(o,true)
let frames=0,seatError=0,clearance=Infinity
const errors={launch:0,basketarc:0}
function seat(x,y){
 seatError=Math.max(seatError,Math.abs(x-y))
 near(x,y)
}
// The batch must duplicate every visible source's size and location,
// including parent transforms, without submitting the source a second time.
function copies(row,sources){
 assert.equal(row.count,sources.length)
 const matrix=new T.Matrix4()
 row.geometry.computeBoundingBox()
 for(const [i,o] of sources.entries()){
  assert(o.layers.isEnabled(1)&&!o.layers.isEnabled(0))
  row.getMatrixAt(i,matrix)
  const actual=row.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(row.matrixWorld))
  const source=bounds(o)
  near(actual.min.distanceTo(source.min),0)
  near(actual.max.distanceTo(source.max),0)
 }
}
function checkLaunch(get){
 const frame=get('接球台').parent
 copies(frame.children.find(o=>o.isInstancedMesh),frame.children.filter(o=>/^(横尺|纵尺|秒尺)/.test(o.name)))
 const guide=get('平抛轨迹').parent
 const rows=guide.children.filter(o=>o.isInstancedMesh)
 const marks=guide.children.filter(o=>o.name.startsWith('频闪点'))
 assert.equal(rows.length,marks.length?2:0)
 const z=get('平抛球').geometry.parameters.radius
 for(const dot of marks)clearance=Math.min(clearance,-z-bounds(dot).max.z)
 near(bounds(get('接球台')).max.y,bounds(get('落点指针')).max.y-.009)
 return ()=>rows.forEach((row,j)=>copies(row,marks.filter(o=>o.visible).map(o=>o.children[j])))
}
function checkBasket(get){
 const seatBox=bounds(get('篮圈连接座'))
 seat(bounds(get('后半篮圈')).max.x,seatBox.min.x)
 seat(seatBox.max.x,bounds(get('移动篮架').children[0]).min.x)
 const tube=get('发射筒'),barrel=get('发射筒身')
 const rings=tube.children.find(o=>o.geometry?.type==='BufferGeometry')
 const pos=rings.geometry.attributes.position
 let inner=Infinity,last=-Infinity
 for(let i=0;i<pos.count;i++){
  inner=Math.min(inner,Math.hypot(pos.getY(i),pos.getZ(i)))
  last=Math.max(last,pos.getX(i))
 }
 seat(inner,barrel.geometry.parameters.radiusTop)
 const neck=get('抛射臂').children.find(o=>o.geometry?.parameters.radiusTop===.062)
 clearance=Math.min(clearance,neck.position.x-.062-last)
 const meter=get('飞行计时表'),display=meter.children.find(o=>o.isInstancedMesh)
 const nodes=[]
 meter.traverse(o=>{if(o.userData.batchSource)nodes.push(o)})
 assert.equal(nodes.length,22)
 return ()=>copies(display,nodes.filter(o=>o.visible))
}
function run(id,lab,values){
 const {root,update,duration}=lab.create(values)
 const get=n=>root.getObjectByName(n)
 const tube=id==='launch',ball=get(tube?'平抛球':'篮球')
 try{
  root.updateMatrixWorld(true)
  const verify=tube?checkLaunch(get):checkBasket(get)
  const path=get(tube?'平抛轨迹':'已飞弧线')
  const {index,attributes:{position},drawRange}=path.geometry
  const sides=tube?path.geometry.parameters.radialSegments:2
  const stride=tube?6*sides:6,n=index.count/stride
  const centre=new T.Vector3(),v=new T.Vector3()
  const ring=i=>{
   centre.set(0,0,0)
   for(let j=0;j<sides;j++)centre.add(v.fromBufferAttribute(position,(sides+Number(tube))*i+j))
   return centre.divideScalar(sides).applyMatrix4(path.matrixWorld)
  }
  update(duration)
  const full=position.array.slice()
  for(const fraction of [...Array.from({length:1025},(_,i)=>i/1024),.913,.0811,.0817,0,.997,1]){
   update(duration*fraction)
   const end=drawRange.count/stride
   assert(Number.isInteger(end)&&end>=0&&end<=n)
   const tip=ring(end)
   errors[id]=Math.max(errors[id],Math.hypot(tip.x-ball.position.x,tip.y-ball.position.y))
   assert(errors[id]<1e-6)
   if(frames%37===0||fraction===1){
    root.updateMatrixWorld(true)
    verify()
    // Every completed strip must have its original vertices after a seek.
    const count=end*(sides+Number(tube))*3
    for(let i=0;i<count;i++)near(position.array[i],full[i])
   }
   frames++
  }
  const deck=bounds(get(tube?'接球台':'落球面')).max.y
  near(ball.position.y-ball.geometry.parameters.radius,deck)
 }finally{dispose(root)}
}
for(const [id,lab] of Object.entries({launch,basketarc}))for(const preset of lab.presets){
 if(preset.values[0])run(id,lab,preset.values)
}
assert(clearance>.0019)
console.log('launch basketarc',{frames,errors,seatError,clearance})
