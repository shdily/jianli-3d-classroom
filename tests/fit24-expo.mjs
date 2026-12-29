import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'
import {spectrumModels} from '../src/spectrum-models.js'

const down=new Vector3(0,0,-1)
const near=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' ≠ '+b)
const bounds=o=>new Box3().setFromObject(o,true)
function instance(o,i){
 const m=new Matrix4(),box=new Box3(),p=new Vector3()
 o.getMatrixAt(i,m)
 m.premultiply(o.matrixWorld)
 const a=o.geometry.attributes.position
 for(let j=0;j<a.count;j++)box.expandByPoint(p.fromBufferAttribute(a,j).applyMatrix4(m))
 return box
}
let scenes=0,frames=0,visible=0,contactError=0,lightGap=Infinity,readerGap=Infinity,stepDistance=0
function seat(a,b){
 near(a,b)
 contactError=Math.max(contactError,Math.abs(a-b))
}
function run(id,values,check){
 const k=makeKit()
 try{
  spectrumModels[id](k,values,3)
  const at=t=>{
   k.ticks.forEach(f=>f(t))
   k.root.updateMatrixWorld(true)
   frames++
  }
  at(0)
  const parts=studyParts(k,{id})
  assert(parts.every(p=>p.note?.length>8&&/[\u3400-\u9fff]/.test(p.name)))
  const part=name=>parts.find(p=>p.name===name).nodes
  const all=name=>k.root.children.filter(o=>o.name===name)
  check({k,part,all,at})
  scenes++
 }finally{dispose(k.root)}
}

// Measure the contact of the seven stems, their ledges and the back of
// the curved tube. World bounds of an entire instanced batch hide bad pins.
for(let period=1;period<=4;period++)for(let hour=0;hour<=6;hour++){
 run('expo',[period,hour],({k,all,part,at})=>{
  const [tube]=all('exponential'),[reader]=all('reading'),[light]=part('增长轨迹光点')
  const [pins]=part('整点连接销'),[glass,left,right]=part('网格背板与立柱')
  seat(bounds(glass).min.x,bounds(left).max.x)
  seat(bounds(glass).max.x,bounds(right).min.x)
  const front=bounds(tube).max.z,back=bounds(tube).min.z
  for(const [i,sample] of all('sample').entries()){
   const [stem,cap,edge]=sample.children.map(bounds),pin=instance(pins,i)
   seat(stem.max.y,cap.min.y)
   seat(cap.max.y,edge.min.y)
   seat(edge.max.z,pin.min.z)
   seat(pin.max.z,back)
   const p=pin.getCenter(new Vector3())
   near(p.x,sample.position.x)
   assert(edge.max.y>pin.min.y&&edge.max.y<pin.max.y)
   // The tube's rear ridge runs through the centre strip of each pin.
   const hits=new Raycaster(new Vector3(p.x,edge.max.y,0),new Vector3(0,0,1))
    .intersectObject(tube,false)
   if(i>0&&i<6){
    assert(hits.length)
    assert(Math.abs(hits[0].point.z-back)<.0002)
   }
  }
  const [carrier,trim,cap]=reader.children.map(bounds)
  seat(carrier.min.z,front)
  seat(trim.min.z,carrier.max.z)
  seat(cap.min.z,carrier.max.z)
  near(k.labels[0].anchor.getWorldPosition(new Vector3()).z,cap.max.z)
  const ray=new Raycaster(reader.position.clone().setZ(3),down)
  let picked=ray.intersectObjects([...k.controls.keys()],true)[0].object
  while(!k.controls.has(picked))picked=picked.parent
  assert.equal(picked.uuid,reader.uuid)
  assert.equal(k.controls.get(reader).project(reader.position.x)[1],hour)
  for(let j=0;j<=40;j++){
   at(j/40)
   const p=light.position,z=bounds(light).min.z
   lightGap=Math.min(lightGap,z-front)
   if(Math.hypot(p.x-reader.position.x,p.y-reader.position.y)<.181)
    readerGap=Math.min(readerGap,z-cap.max.z)
   ray.set(p.clone().setZ(3),down)
   assert.equal(ray.intersectObjects([light,reader,tube],true)[0].object.uuid,light.uuid)
   visible++
  }
  near(light.position.x,reader.position.x)
  near(light.position.y,reader.position.y)
 })
}
assert(lightGap>.0069&&readerGap>.0109)

for(let n=3;n<=9;n++)for(let d=1;d<=3;d++){
 run('arithmetic',[n,d],({all,part,at})=>{
  const [plate]=part('项序标尺'),[rail]=part('标杆导轨'),[shoe]=part('标杆滑座')
  const [scanner]=all('scanner'),[rod]=part('配对总高标杆'),[head,arm]=part('总高指针')
  const cols=all('column'),pitch=cols[2].position.x-cols[0].position.x
  seat(bounds(plate).max.z,bounds(rail).min.z)
  seat(bounds(rail).max.y,bounds(shoe).min.y)
  seat(bounds(shoe).max.y,bounds(rod).min.y)
  seat(bounds(rod).max.y,bounds(head).min.y)
  seat(bounds(arm).max.x,bounds(head).min.x)
  for(const [i,col] of cols.entries()){
   at((Math.floor(i/2)+.5)/n)
   const [blocks,core,badges,letters]=col.children
   const block=instance(blocks,Math.floor(blocks.count/2))
   const back=instance(badges,0),front=instance(badges,1)
   seat(back.max.z,block.min.z)
   seat(front.min.z,block.max.z)
   assert(instance(letters,0).min.z>front.max.z&&instance(letters,1).max.z<back.min.z)
   near(scanner.position.x,col.position.x+.474*pitch)
   if(i%2){
    seat(bounds(cols[i-1].children[1]).max.y,bounds(core).min.y)
    near(bounds(core).max.y,head.getWorldPosition(new Vector3()).y)
   }
  }
  // A discontinuity at a column boundary used to move the whole gauge
  // one pitch between two neighboring samples.
  for(let i=1;i<n;i++){
   at(i/n-1e-6)
   const x=bounds(shoe).min.x
   at(i/n)
   near(scanner.position.x,cols[2*i].position.x-.026*pitch)
   at(i/n+1e-6)
   stepDistance=Math.max(stepDistance,bounds(shoe).min.x-x)
  }
  let prev=-Infinity
  for(let i=0;i<=40;i++){
   at(i/40)
   assert(scanner.position.x>=prev)
   prev=scanner.position.x
   const foot=bounds(shoe),track=bounds(rail)
   assert(foot.min.x>track.min.x&&foot.max.x<track.max.x)
   seat(foot.min.y,track.max.y)
  }
 })
}
assert(stepDistance<.00003)
console.log({scenes,frames,visible,contactError,lightGap,readerGap,stepDistance})
