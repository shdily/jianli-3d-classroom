import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {spectrumModels} from '../src/spectrum-models.js'
import {studyParts} from '../src/lesson-parts.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const box=o=>new Box3().setFromObject(o,true)
const at=(o,i)=>{
 const m=new Matrix4()
 o.getMatrixAt(i,m)
 return new Vector3().setFromMatrixPosition(m.premultiply(o.matrixWorld))
}
const gaps={},groups={}
let frames=0,rays=0
function clearance(name,d){
 assert(d>1e-5,name+' '+d)
 gaps[name]=Math.min(gaps[name]??Infinity,d)
}
function check(id,v,step,fn){
 const k=makeKit(),all=[]
 try{
  spectrumModels[id](k,v,step)
  k.root.traverse(o=>all.push(o))
  const part=name=>all.filter(o=>o.userData.assembly?.name===name)
  const tick=t=>{k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true);frames++}
  tick(0)
  const choices=studyParts(k,{id})
  assert(choices.every(o=>o.note?.length>8&&o.nodes.length))
  groups[id]??=choices.length
  assert.equal(groups[id],choices.length)
  fn({part,tick,k})
 }finally{dispose(k.root)}
}

for(let a=2;a<=6;a++)for(let b=1;b<=4;b++){
 check('squarelaw',[a,b],2,({part,tick,k})=>{
  const [tray]=part('正方形拼板底座'),[ruler,...clips]=part('边长分段尺')
  for(const clip of clips){
   near(box(clip).max.z,box(tray).min.z)
   near(box(clip).max.z,box(ruler).min.z)
  }
  const breaks=part('边长分界线'),ticks=part('厘米刻度')[0],unit=3.318/(a+b)
  const positions=breaks.map(o=>o.position.x)
  for(let i=0;i<ticks.count;i++)positions.push(at(ticks,i).x)
  assert.equal(positions.length,a+b+1)
  positions.sort((x,y)=>x-y).forEach((v,i)=>near(v,-1.659+i*unit))
  for(const [i,name] of ['边长 a','边长 b'].entries()){
   const strip=box(part(name)[0])
   near(strip.min.z,box(ruler).max.z)
   near(strip.min.x,box(breaks[i]).max.x)
   near(strip.max.x,box(breaks[i+1]).min.x)
  }
  // Cast from the default camera through the full ruler during the lift.
  const [yaw,pitch]=k.pose,eye=new Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(14.7)
  const tiles=[]
  k.root.children.filter(o=>o.name==='tile').forEach(o=>o.traverse(m=>{if(m.isMesh)tiles.push(m)}))
  for(const t of [0,.5,1,.25]){
   tick(t)
   for(let i=0;i<=100;i++){
    const target=new Vector3((i/50-1)*1.659,ruler.position.y,box(ruler).max.z)
    const ray=new Raycaster(eye,target.clone().sub(eye).normalize(),0,eye.distanceTo(target))
    assert.equal(ray.intersectObjects(tiles,false).length,0)
    rays++
   }
   for(const grid of part('拼片方格线')){
    const p=grid.geometry.attributes.position
    const badge=part('拼片面积牌').find(o=>o.parent===grid.parent)
    const limit=box(badge)
    for(let j=0;j<p.count;j+=2){
     const ends=[j,j+1].map(i=>grid.localToWorld(new Vector3().fromBufferAttribute(p,i)))
     assert(!new Box3().setFromPoints(ends).intersectsBox(limit))
    }
   }
  }
 })
}

for(let a=40;a<=180;a+=20)for(let q=-60;q<=60;q+=15){
 check('inscribed',[a,q],2,({part,tick})=>{
  const band=part('所对的弧 AB')[0],other=part('经过 P 的弧')[0]
  const base=part('圆面与圆周')[0],centre=part('圆心 O')[0]
  const radii=part('半径 OA、OB').map(box),chords=part('弦 PA、PB').map(box)
  const pointer=part('圆周动点 P')[0],light=part('沿弧光点')[0]
  const pins=[part('弧端点 A')[0],part('弧端点 B')[0]]
  near(box(base).max.z,box(band).min.z);near(box(base).max.z,box(other).min.z)
  near(radii[0].max.z,radii[1].min.z);near(chords[0].max.z,chords[1].min.z)
  near(radii[1].max.z,box(centre.children[0]).min.z)
  near(box(pointer.children.at(-1)).max.z,chords[0].min.z)
  near(chords[1].max.z,box(pointer.children[0]).min.z)
  for(const [i,pin] of pins.entries()){
   const post=box(pin.children.at(-1)),spacer=box(part('端点隔柱')[i])
   near(post.min.z,box(band).max.z)
   near(post.max.z,radii[i].min.z)
   near(radii[i].max.z,spacer.min.z);near(spacer.max.z,chords[i].min.z)
   near(chords[i].max.z,box(pin.children[0]).min.z)
   clearance('chord over centre',chords[i].min.z-box(centre).max.z)
  }
  const high=Math.max(...pins.map(o=>box(o).max.z))
  for(const t of [0,.05,.25,.5,.75,.95,1,.3,0]){
   tick(t)
   clearance('light over endpoints',box(light).min.z-high)
   near(box(pointer.children.at(-1)).min.z,box(other).max.z)
   if(t>0&&t<1){
    const ray=new Raycaster(light.position,new Vector3(0,0,-1))
    assert(ray.intersectObject(band).length)
    assert.equal(ray.intersectObject(other).length,0)
   }
  }
 })
}

for(let a=1;a<=3;a++)for(let c=4;c<=6;c++)for(let step=0;step<4;step++){
 check('hyperbola',[a,c],step,({part,tick,k})=>{
  const paths=[part('左焦半径 PF₁')[0],part('右焦半径 PF₂')[0]]
  const rails=part('等起点标尺'),panel=box(part('单位方格网')[1]),ticks=part('标尺单位刻度')[0]
  const point=k.root.getObjectByName('point'),guides=part('末端对齐线')
  for(const [i,frame] of part('坐标板边框').entries()){
   const edge=box(frame)
   near(i?edge.min.x:edge.max.x,i?panel.max.x:panel.min.x)
   near(edge.min.y,box(rails[0]).max.y)
  }
  for(let i=0;i<ticks.count;i++){
   const track=rails[i<ticks.count/2?1:3]
   near(at(ticks,i).x-box(track).min.x,(1+i%(ticks.count/2))*.429)
  }
  for(const t of [0,.01,.19,.5,.77,.99,1,.4,0]){
   tick(t)
   near(box(paths[0]).max.z,box(paths[1]).min.z)
   near(box(paths[1]).max.z,box(point.children[0]).min.z)
   for(const [i,path] of paths.entries()){
    const focus=part('焦点 F₁、F₂')[i],post=box(part('焦点支柱')[i])
    near(post.max.z,box(path).min.z)
    near(box(path).max.z,box(focus.children[0]).min.z)
    for(const [j,p] of [focus,point].entries()){
     const end=path.localToWorld(new Vector3(0,j-.5,0))
     near(end.x,p.position.x);near(end.y,p.position.y)
    }
    const strip=box(part(i?'PF₂ 对照条':'PF₁ 对照条')[0])
    near(strip.max.x-strip.min.x,path.scale.y)
    near(strip.min.x,box(rails[2+2*i]).max.x)
    clearance('difference over guides',box(part('距离差标线')[0]).min.z-box(guides[i]).max.z)
   }
  }
 })
}
console.log({frames,rays,groups,gaps})
