import assert from 'node:assert/strict'
import * as T from 'three'
import {computingModels} from '../src/computing-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'

const V=(...a)=>new T.Vector3(...a)
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const bounds=o=>new T.Box3().setFromObject(o,true)
function transform(o,i){
 const m=new T.Matrix4()
 o.getMatrixAt(i,m)
 return m.premultiply(o.matrixWorld)
}
function instance(o,i,frame){
 return new T.Box3().setFromBufferAttribute(o.geometry.attributes.position)
  .applyMatrix4(transform(o,i).premultiply(frame))
}
let faces=0,landings=0,frames=0,maxGap=0,minGuide=Infinity
function scene(id,v,step,check){
 const k=makeKit()
 try{
  computingModels[id](k,v,step)
  const parts=studyParts(k,{id}),assigned=new Set(parts.flatMap(p=>p.nodes))
  assert(parts.every(p=>/[\u3400-\u9fff]/.test(p.name)&&p.note&&p.nodes.length))
  k.root.traverseVisible(o=>{if(o.isMesh)assert(assigned.has(o),id+' '+o.name)})
  check(k,name=>k.root.getObjectByName(name),name=>parts.find(p=>p.name===name)?.nodes)
 }finally{dispose(k.root)}
}

// Measure the seating plane from the transformed rim itself, then cast to
// the actual front cap at both edges of its annular foot.
function badge(node){
 const rims=node.getObjectByName('face-rims'),pos=rims.geometry.attributes.position
 assert.equal(rims.count,2)
 for(const [i,side] of ['obverse','reverse'].entries()){
  const face=node.getObjectByName(side),[panel,sign]=face.children
  const out=face.getWorldDirection(V()),m=transform(rims,i)
  const base=panel.getWorldPosition(V()).dot(out)+panel.geometry.parameters.height/2
  const points=Array.from({length:pos.count},(_,j)=>V().fromBufferAttribute(pos,j).applyMatrix4(m))
  const low=Math.min(...points.map(p=>p.dot(out)))
  maxGap=Math.max(maxGap,Math.abs(low-base))
  near(low,base)
  const foot=points.filter(p=>Math.abs(p.dot(out)-low)<1e-6)
  const radii=foot.map(p=>Math.hypot(p.x-node.position.x,p.y-node.position.y))
  assert(Math.max(...radii)-Math.min(...radii)>.04)
  for(let j=0;j<foot.length;j+=5){
   const ray=new T.Raycaster(foot[j].clone().addScaledVector(out,.1),out.clone().negate())
   near(ray.intersectObject(panel,false)[0].distance,.1)
  }
  const glyph=bounds(sign)
  if(sign.name==='glyph-1')near(glyph.getCenter(V()).x,node.position.x)
  for(const x of [glyph.min.x,glyph.max.x])for(const y of [glyph.min.y,glyph.max.y])
   assert(Math.hypot(x-node.position.x,y-node.position.y)<Math.min(...radii)-.01)
  faces++
 }
}
function captions(k){
 for(const {anchor,reading} of k.labels){
  const safe=new T.Box3().setFromPoints(reading).applyMatrix4(anchor.parent.matrixWorld)
  for(const side of ['obverse','reverse']){
   const glyph=anchor.parent.getObjectByName(side).children[1]
   assert(safe.containsBox(bounds(glyph)))
  }
  assert(!safe.containsPoint(anchor.getWorldPosition(V())))
 }
}
for(let m=1;m<=3;m++)for(let j=1;j<=7;j++)scene('tree',[m,j],j%4,(k,get,part)=>{
 for(let i=1;i<=7;i++)badge(get('node-'+i))
 assert.equal(part('孩子端接头').length,6)
 assert.equal(part('父节点端接头').length,6)
 assert.equal(part('当前节点金边')[0].parent,get('visit-ring').parent)
 assert.equal(part('已访问青边')?.length??0,j-1)
 assert.equal(part('待访问蓝边')?.length??0,7-j)
 captions(k)
})
for(let x=1;x<=6;x++)for(let y=1;y<=7;y++)scene('shortest',[x,y],(x+y)%4,(k,get,part)=>{
 for(const id of 'ABCD')badge(get('node-'+id))
 for(const id of ['AB','BD','AC','CD','BC'])badge(get('cost-'+id))
 assert.equal(part('通行方向箭头').length,5)
 assert.equal(part('计时牌支架').length,15)
 assert.equal(part('路段接头').length,10)
 assert.deepEqual(part('可调计时牌金边').map(o=>o.parent.name),['cost-AC','cost-BC'])
 captions(k)
})

// Resolve each visible scan in its own rail axes, including the first
// stage's quarter turn. Test both limits again after a full traverse.
for(let n=2;n<=10;n++)for(let step=0;step<4;step++)scene('growth',[n],step,(k,get,part)=>{
 assert.equal(part('导轨限位块').length,3)
 assert.equal(part('滑座导向片').length,step===3?3:1)
 for(let i=1;i<=3;i++){
  const deck=get('deck-'+i),scan=get('scan-'+i)
  if(!scan.visible)continue
  const rails=deck.getObjectByName('rails'),stops=deck.getObjectByName('rail-stops')
  const shoes=scan.getObjectByName('runners'),guides=scan.getObjectByName('shoe-guides')
  const frame=rails.matrixWorld.clone().invert()
  const tiles=bounds(get('loop-'+i)).applyMatrix4(frame)
  for(const t of [0,.001,.125,.25,.5,.75,.875,.999,1,0]){
   k.ticks.forEach(fn=>fn(t))
   scan.updateMatrixWorld(true)
   for(let j=0;j<2;j++){
    const rail=instance(rails,j,frame),shoe=instance(shoes,2*j,frame)
    const lo=instance(stops,2*j,frame),hi=instance(stops,2*j+1,frame)
    near(lo.min.z,rail.min.z);near(hi.max.z,rail.max.z)
    near(lo.min.y,rail.max.y);near(hi.min.y,rail.max.y)
    near(lo.min.x,rail.min.x);near(hi.max.x,rail.max.x)
    if(t===0){near(lo.max.z,shoe.min.z);landings++}
    else assert(lo.max.z<shoe.min.z)
    if(t===1){near(hi.min.z,shoe.max.z);landings++}
    else assert(hi.min.z>shoe.max.z)
    for(let s=0;s<2;s++){
     const arm=instance(guides,4*j+2*s,frame),skirt=instance(guides,4*j+2*s+1,frame)
     near(arm.min.y,skirt.max.y);near(arm.min.y,rail.max.y)
     near(s?arm.min.x:arm.max.x,s?shoe.max.x:shoe.min.x)
     const gap=s?skirt.min.x-rail.max.x:rail.min.x-skirt.max.x
     minGuide=Math.min(minGuide,gap)
     assert(gap>.0029&&gap<.0031)
     assert(skirt.min.y>rail.min.y&&skirt.min.y<rail.max.y)
     for(const plate of [arm,skirt]){
      assert(plate.min.z>lo.max.z&&plate.max.z<hi.min.z)
      assert(!plate.intersectsBox(tiles))
     }
    }
   }
   frames++
  }
 }
})
console.log({faces,maxGap,frames,landings,minGuide})
