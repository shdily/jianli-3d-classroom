import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {primaryModels} from '../src/foundations-primary.js'
import {middleModels} from '../src/foundations-middle.js'

const vec=(...p)=>new T.Vector3(...p)
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const bounds=o=>new T.Box3().setFromObject(o)
const brief=o=>o.userData.assembly?.name
let scenes=0,frames=0,passes=0,railGap=1,liftGap=1
function check(id,values,step,inspect){
 const k=makeKit(),nodes=[]
 ;(primaryModels[id]??middleModels[id])(k,values,step)
 k.root.traverse(o=>nodes.push(o))
 const find=s=>k.root.getObjectByName(s)
 const light=nodes.find(o=>brief(o)?.endsWith('光点'))
 function update(t){
  for(const f of k.ticks)f(t)
  k.root.updateMatrixWorld(true)
  if(light.visible){
   const ray=new T.Raycaster(light.position.clone().setZ(3),vec(0,0,-1))
   const hit=ray.intersectObject(k.root,true).find(h=>h.object.isMesh&&h.object.visible)
   assert.equal(hit.object.uuid,light.uuid,id+' 光点被遮挡 '+values+' @ '+t)
   passes++
  }
  frames++
 }
 const pose=()=>nodes.map(x=>x.matrixWorld.toArray().concat(x.visible))
 try{
  update(0)
  const initial=pose()
  inspect({k,find,nodes,light,update})
  update(1)
  const final=pose()
  update(0);assert.deepEqual(pose(),initial)
  update(1);assert.deepEqual(pose(),final)
  scenes++
 }finally{dispose(k.root)}
}
for(const v of [[4,5,3],[8,2,1],[6,3,2],[4,2,1]])for(let s=0;s<4;s++){
 check('area',v,s,({k,find,light,update})=>{
  const [a,h,d]=v,wedge=find('triangle'),body=find('trapezoid')
  const base=find('base-ruler'),rule=find('height-ruler'),handle=find('offset-handle')
  const [p,q,r]=wedge.userData.vertices,u=(q[0]-p[0])/d
  const board=bounds(body)
  near((r[1]-q[1])/u,h)
  assert.equal(k.controls.get(handle).project(q[0])[2],d)
  for(let t=0;t<=80;t++){
   update(t/80)
   const part=bounds(wedge)
   if(s===1){
    near(wedge.position.z,body.position.z)
    near(light.position.x,q[0])
    if(t===80)near(light.position.y,p[1])
   }
   if(s===2&&t/80>.12&&t/80<.873){
    assert(wedge.position.x>0&&wedge.position.x<a*u)
    const gap=part.min.z-board.max.z
    assert(gap>.1)
    liftGap=Math.min(liftGap,gap)
    assert(!part.intersectsBox(bounds(rule)))
    assert(!part.intersectsBox(bounds(handle)))
   }
  }
  if(s>=2){
   near(bounds(wedge).min.z,board.min.z)
   near(base.position.x,d*u)
   near(p[0]+wedge.position.x,body.userData.vertices[1][0])
   near(r[0]+wedge.position.x,body.userData.vertices[2][0])
  }
 })
}
// The fixed column and bearing carry the beam from behind. Check contact
// along every saddle facet, then sweep the rotating boss past the shelf.
for(const v of [[9,1],[9,9],[19,1],[19,9],[13,5]])for(let step=0;step<4;step++){
 const k=makeKit()
 try{
  middleModels.equation(k,v,step)
  const beam=k.root.getObjectByName('beam'),shelf=k.root.getObjectByName('bearing-shelf')
  const web=k.root.getObjectByName('bearing-web'),post=k.root.children.find(o=>brief(o)==='天平底座与支柱')
  assert.equal(shelf.parent,post)
  assert.equal(web.parent,post)
  const disc=(parent,r)=>parent.children.find(o=>o.geometry?.parameters.radiusTop===r)
  const pin=disc(post,.081),hub=disc(beam,.259),cap=disc(beam,.167)
  k.root.updateMatrixWorld(true)
  const top=Math.max(...post.children.filter(o=>o!==pin&&o!==web&&o!==shelf).map(o=>bounds(o).max.y))
  near(bounds(shelf).min.y,top)
  near(bounds(web).min.y,bounds(shelf).max.y)
  near(bounds(pin).max.z,bounds(cap).min.z)
  assert(bounds(web).max.z<bounds(cap).min.z-.007)
  const centre=pin.getWorldPosition(vec())
  for(let j=-10;j<10;j++){
   const x=centre.x+.081*Math.sin((j+.5)*2*Math.PI/pin.geometry.parameters.radialSegments)
   const seat=new T.Raycaster(vec(x,centre.y,centre.z),vec(0,-1,0)).intersectObject(web)[0]
   const underside=new T.Raycaster(vec(x,centre.y-.15,centre.z),vec(0,1,0)).intersectObject(pin)[0]
   near(seat.point.y,underside.point.y)
  }
  for(const t of [0,.05,.11,.18,.33,.5,.79,1,.11,0]){
   for(const fn of k.ticks)fn(t)
   k.flush()
   const rim=new T.Box3().setFromObject(hub,true)
   assert(rim.min.y-bounds(shelf).max.y>.0239)
   const c=cap.getWorldPosition(vec())
   near(c.x,centre.x);near(c.y,centre.y)
  }
 }finally{dispose(k.root)}
}
for(const v of [[30,35],[50,65],[80,80],[80,35],[30,80]])for(let s=0;s<4;s++){
 check('triangle',v,s,({nodes,light,update})=>{
  const parts=nodes.filter(o=>o.name==='sector')
  const [a,b,c]=parts
  const seats=nodes.filter(o=>o.name==='sector-seat')
  assert.equal(seats.length,3)
  assert.equal(new Set(seats.map(o=>o.geometry)).size,1)
  const seated=(part,seat)=>{
   // Stay inside the facets, away from the lathe seam at 270°.
   for(const [r,f] of [[.108,.317],[.129,.631]]){
    const angle=part.userData.start+part.userData.span*f
    const p=part.localToWorld(vec(r*Math.cos(angle),r*Math.sin(angle),0))
    const support=new T.Raycaster(p.clone().setZ(.1),vec(0,0,-1)).intersectObject(seat)[0]
    const plate=new T.Raycaster(p.clone().setZ(.05),vec(0,0,1)).intersectObject(part.children[0])[0]
    assert(support&&plate,'角片没有落在托座上 '+v+' '+s)
    near(support.point.z,plate.point.z)
   }
  }
  if(s<=2)parts.forEach((part,i)=>seated(part,seats[i]))
  if(s>0){
   const bar=nodes.find(o=>o.name==='parallel')
   const tips=nodes.filter(o=>brief(o)==='平行标记'&&o.position.y>0)
   assert.equal(tips.length,4)
   for(const mark of tips){
    const tip=mark.localToWorld(vec(0,mark.geometry.parameters.height/2,0))
    assert(Math.hypot(tip.y-bar.position.y,tip.z-bar.position.z)<bar.geometry.parameters.radiusTop)
   }
  }
  near(parts.reduce((sum,o)=>sum+o.userData.span,0),Math.PI)
  for(const part of parts){
   const plate=part.children[0].geometry
   plate.computeBoundingBox()
   near(plate.boundingBox.max.z-plate.boundingBox.min.z,.026)
   const points=plate.attributes.position
   for(let j=0;j<points.count;j++)assert(Math.hypot(points.getX(j),points.getY(j))>.1)
  }
  for(const t of [...Array.from({length:51},(_,j)=>j/50),1/3,2/3]){
   update(t)
   if(s===2&&t>.14&&t<.7){
    assert(bounds(a).max.z<bounds(b).min.z)
    assert(bounds(c).max.z<bounds(a).min.z)
    assert(bounds(a).min.z>bounds(seats[2].parent).max.z)
   }
   if(s===2&&t>=.84||s===3){
    near(a.position.distanceTo(c.position),0)
    near(b.position.distanceTo(c.position),0)
    near(Math.hypot(light.position.x-c.position.x,light.position.y-c.position.y),c.userData.radius)
   }
  }
  if(s>=2){
   update(1)
   for(const part of parts)seated(part,seats[2])
   near(a.rotation.z+a.userData.span,c.userData.start)
   near(c.userData.start+c.userData.span,2*Math.PI-b.userData.span)
  }
 })
}
for(let sum=4;sum<=8;sum++)for(const diff of [-2,0,2])for(let s=0;s<4;s++){
 check('system',[sum,diff],s,({k,find,light,update})=>{
  const {origin,s:scale}=find('plotter').userData
  const first=find('sum'),second=find('difference')
  if(s){
   const pin=find('intersection'),control=k.controls.get(pin)
   assert.deepEqual(control.project(...pin.position.toArray()),{0:sum,1:diff})
   const dial=bounds(pin)
   assert(dial.min.z>bounds(second.children[0]).max.z+.007)
   assert(dial.max.z<bounds(light).min.z-.007)
   for(const j of [0,1]){
    const [a,b]=[first,second].map(g=>g.children[j])
    const gap=Math.abs(a.position.z-b.position.z)-a.geometry.parameters.radiusTop-b.geometry.parameters.radiusTop
    assert(gap>.007)
    railGap=Math.min(railGap,gap)
   }
  }
  for(let j=0;j<=24;j++){
   update(j/24)
   const x=(light.position.x-origin[0])/scale,y=(light.position.y-origin[1])/scale
   if(s===0)near(x+y,sum)
   if(s===1)near(x-y,diff)
   if(s===2)near(x,(sum+diff)/2)
   if(s===3)near(y,(sum-diff)/2)
   if(s>=2&&j===0){near(x+y,sum);near(x-y,diff)}
   if(j===12&&s>=2)near(s===2?y:x,0)
  }
 })
}
console.log({scenes,frames,passes,railGap,liftGap})
let forkGap=1
for(let a=2;a<=12;a+=2)for(let x=1;x<=5;x++)for(let s=0;s<4;s++){
 check('inverse',[a,x],s,({k,find,light,update})=>{
  const marker=find('point'),[rim,dome,...feet]=marker.children
  const p=marker.position,level=bounds(rim).min.z,top=bounds(dome).max.z
  const collar=find('rectangle').children.find(c=>c.position.x===p.x&&c.position.y===p.y&&c.position.z>0)
  const landing=bounds(collar).max.z
  near(k.controls.get(marker).project.planeZ,.074)
  const ray=new T.Raycaster(p.clone().setZ(3),vec(0,0,-1))
  const hit=ray.intersectObjects([...k.controls.keys()],true)
  assert.equal(hit[0].object.uuid,dome.uuid)
  near(hit.find(h=>h.object===rim).point.z,bounds(dome).min.z)
  near(top,.074+.113*.872)
  assert.equal(feet.length,2)
  const triangles=[]
  for(const foot of feet){
   near(bounds(foot).min.z,landing)
   near(bounds(foot).max.z,level)
   const attr=foot.geometry.attributes.position
   const vertex=i=>vec().fromBufferAttribute(attr,i).applyMatrix4(foot.matrixWorld)
   for(let i=0;i<attr.count;i+=3){
    const tri=new T.Triangle(vertex(i),vertex(i+1),vertex(i+2))
    triangles.push(tri)
    for(const v of [tri.a,tri.b,tri.c])if(Math.abs(v.z-landing)<1e-6){
     assert(Math.hypot(v.x-p.x,v.y-p.y)<collar.geometry.parameters.radiusTop)
    }
   }
  }
  if(s>=2){
   const rail=find('hyperbola'),{path,tubularSegments,radius}=rail.geometry.parameters
   assert(level-bounds(rail).max.z>.0049)
   // Each tube segment lies inside a capsule joining its two ring centres.
   // Sample this axis every .002 and allow for half the spacing in the bound.
   const centres=path.getSpacedPoints(tubularSegments),q=vec(),closest=vec()
   const r=Math.max(radius,...rail.children.filter(o=>o.geometry.type==='SphereGeometry').map(o=>o.geometry.parameters.radius))
   for(let j=1;j<centres.length;j++){
    const from=centres[j-1],to=centres[j],n=Math.ceil(from.distanceTo(to)/.002)
    for(let i=0;i<=n;i++){
     q.lerpVectors(from,to,i/n)
     if(q.distanceTo(p)>.15)continue
     for(const tri of triangles)forkGap=Math.min(forkGap,q.distanceTo(tri.closestPointToPoint(q,closest))-r-.001)
    }
   }
   assert(forkGap>0,'压钮支脚与曲线干涉 '+[a,x,s])
  }
  update(.5)
  if(s>=2)update(Math.acos(1-(x-1)/2)/(Math.PI*2))
  near(light.position.x,p.x);near(light.position.y,p.y)
  assert(bounds(light).min.z-top>.0074)
 })
}
console.log({forkGap})
