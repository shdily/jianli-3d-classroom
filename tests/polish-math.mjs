// node tests/polish-math.mjs
import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {mathModels} from '../src/math-models.js'
import {makeKit,dispose} from '../src/primitives.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const world=(o,x=0,y=0,z=0)=>o.localToWorld(new Vector3(x,y,z))
const vertex=(o,i)=>o.localToWorld(new Vector3().fromBufferAttribute(o.geometry.attributes.position,i))
const ends=o=>[-1,1].map(d=>world(o,0,d*o.geometry.parameters.height/2))
const bounds=o=>new Box3().setFromObject(o,true)
const vectors={
 cone:[[1,1],[1,12],[8,1],[8,12],[3,5]],
 circle:[[1,8],[3,24],[8,64]],fraction:[[2,1],[5,3],[12,12]],place:[[10],[24],[49]],
 array:[[2,2],[5,7],[7,8]],box:[[1,1,1],[1,1,2],[4,3,3],[9,7,7]],angle:[[5],[90],[180]],
 net:[[1,0],[3,55],[8,90]],
 pythagoras:[[1,8],[3,4],[8,1],[8,8]],line:[[-3,-3],[2,1],[3,3]],parabola:[[-3,-3],[1,-2],[3,3]]
}
let frames=0,builds=0,beadGap=Infinity,rayGap=Infinity
let layerError=0,ringGap=Infinity
function checkCursor(cursor,tile){
 const ring=cursor.children.find(o=>o.geometry.type==='TorusGeometry')
 const toTile=tile.matrixWorld.clone().invert().multiply(ring.matrixWorld)
 const p=ring.geometry.attributes.position,q=new Vector3()
 tile.geometry.computeBoundingBox()
 const side=Math.sign(toTile.elements[13])
 for(let i=0;i<p.count;i++){
  q.fromBufferAttribute(p,i).applyMatrix4(toTile)
  const gap=side*q.y-tile.geometry.boundingBox.max.y
  assert(gap>.04)
  ringGap=Math.min(ringGap,gap)
 }
}
function checkLayerScale(rail,rows){
 const bars=rail.getObjectByName('layer-ruler'),ticks=rail.getObjectByName('layer-stops')
 assert.equal(bars.count,2*rows.length-1)
 assert.equal(ticks.count,2*rows.length)
 const transform=new Matrix4()
 function extent(batch,i){
  batch.getMatrixAt(i,transform)
  transform.premultiply(batch.matrixWorld)
  const p=batch.geometry.attributes.position
  return new Box3().setFromBufferAttribute(p).applyMatrix4(transform)
 }
 let sum=0,previous
 for(const [i,row] of rows.entries()){
  const block=bounds(row),bar=extent(bars,2*i)
  for(const [j,edge] of ['min','max'].entries()){
   const tick=extent(ticks,2*i+j).getCenter(new Vector3())
   layerError=Math.max(layerError,Math.abs(bar[edge].y-block[edge].y))
   near(bar[edge].y,block[edge].y);near(tick.y,block[edge].y)
  }
  if(previous){
   const gap=extent(bars,2*i-1)
   near(gap.min.y,previous.max.y);near(gap.max.y,bar.min.y)
   assert(gap.max.y>gap.min.y&&gap.max.x-gap.min.x<bar.max.x-bar.min.x)
  }
  sum+=bar.max.y-bar.min.y
  previous=bar
 }
 near(sum,rows.length*rows[0].userData.pitch)
}
for(const [id,params] of Object.entries(vectors))for(const v of params)for(let step=0;step<4;step++){
 const [a,b]=v,k=makeKit(),nodes=[]
 mathModels[id](k,v,step);builds++
 k.root.traverse(o=>nodes.push(o))
 const named=name=>nodes.filter(o=>o.name===name)
 const parts=name=>nodes.filter(o=>o.userData.assembly?.name===name)
 const snapshot=()=>nodes.map(o=>[...o.matrixWorld.elements,o.visible])
 let initial
 for(const t of [0,.125,.25,.5,.725,.875,1,.5,0]){
  k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true);frames++
  if(!initial)initial=snapshot()
  else if(!t)assert.deepEqual(snapshot(),initial,id+' reset')
  if(id==='cone'){
   const tip=parts('锥顶')[0],apex=world(tip),shell=parts('圆锥侧面')
   const [axis]=parts('圆锥高与直角标记'),sides=parts('圆锥母线')
   const {height:H,radiusBottom:R}=shell[0].geometry.parameters
   assert.equal(sides.length,2)
   // Shoot across the actual meshes just below the apex marker and at
   // the moving section. The red shaft must stay inside both generators.
   for(const depth of [tip.geometry.parameters.radius+.012,H/2,apex.y-world(parts('平行截面圆周')[0]).y]){
    const origin=apex.clone().add(new Vector3(0,-depth,0))
    const ray=new Raycaster(origin,new Vector3(1,0,0))
    const rod=ray.intersectObject(axis)[0].distance
    const outline=ray.intersectObjects(shell)[0].distance
    near(outline,depth*R/H)
    assert(rod>0&&rod<outline)
    if(depth===H/2)near(rod,.023)
    for(const side of sides){
     const [foot,peak]=ends(side)
     near(peak.distanceTo(apex),0);near(foot.y,apex.y-H)
     near(Math.hypot(foot.x,foot.z),R)
     ray.set(origin,foot.setY(0).normalize())
     const inner=ray.intersectObject(side)[0]
     assert(inner&&inner.distance>ray.intersectObject(axis)[0].distance)
    }
   }
  }
  if(id==='circle'){
   const wedges=named('rearranged-sector')
   const piece=wedges[0].children[0],p=piece.geometry.attributes.position
   let left=0,right=0
   for(let i=1;i<p.count;i++){
    if(p.getX(i)>p.getX(right))right=i
    if(p.getX(i)<p.getX(left))left=i
   }
   for(let j=1;j<b;j++)if(j!==b/2){
    const first=wedges[j-1].children[0],next=wedges[j].children[0]
    const u=vertex(first,j<b/2?right:left),w=vertex(next,j<b/2?left:right)
    near(Math.hypot(u.x-w.x,u.z-w.z),0)
   }
   const grip=[...k.controls.keys()].find(o=>k.controls.get(o).index===0)
   near(bounds(grip).min.y,bounds(piece).max.y)
   if(step===1&&t===1)near(world(wedges[0]).distanceTo(world(wedges[1])),2*p.getX(right))
  }
  if(id==='fraction'){
   const seat=parts('等分圆托盘').find(o=>o.geometry.type==='CylinderGeometry')
   const index=parts('数份起点')[0]
   near(bounds(seat).max.y,bounds(index).min.y)
   for(const [i,g] of named('fraction-piece').entries()){
    const gap=bounds(g.children[0]).min.y-bounds(seat).max.y
    if(i<b&&(step===2||step===3&&t<1))assert(gap>0)
    else near(gap,0)
    assert(world(g,0,0,1.758).lengthSq()-g.position.y**2<bounds(index).max.z**2)
   }
  }
  if(id==='place')for(const o of named('unit-block')){
   const shelf=bounds(o.parent.getObjectByName('unit-shelf')),block=bounds(o)
   near(shelf.max.y,block.min.y)
   assert(block.min.z>=shelf.min.z&&block.max.z<=shelf.max.z)
  }
  if(id==='array'){
   const top=bounds(parts('点阵底板')[0]).max.y
   for(const [i,s] of named('bead-supports').entries()){
    near(bounds(s).min.y,top)
    const p=s.geometry.attributes.position
    let inner=Infinity
    for(let j=0;j<p.count;j++)inner=Math.min(inner,Math.abs(p.getX(j)))
    for(const end of ends(named('bead-wire')[i]))near(Math.abs(s.worldToLocal(end).x),inner)
   }
   for(const bead of named('counting-bead')){
    const gap=world(bead).y-bead.geometry.parameters.radius*bead.scale.x-top
    assert(gap>0);beadGap=Math.min(beadGap,gap)
   }
  }
  if(id==='box'){
   const layer=named('voxel-layer')[0],rails=named('dimension-rail')
   if(step===0)checkCursor(named('测量光标')[0],named('voxel-layer').at(-1))
   if(step===2&&v[2]>1)checkLayerScale(rails[2],named('voxel-layer'))
   for(const i of [0,1]){
    const rail=rails[i].children[0]
    near(rail.geometry.parameters.height,v[i]*layer.userData.pitch)
    near(layer.position.y-layer.userData.pitch/2-world(rail).y,.139)
   }
   for(const cursor of named('测量光标'))for(const g of rails)
    assert(world(cursor).distanceTo(world(g.children.find(o=>o.isGroup)))>.17)
  }
  if(id==='net'&&(step!==1||b===0)){
   const cursors=named('测量光标')
   assert.equal(cursors.length,2)
   for(const cursor of cursors)checkCursor(cursor,cursor.parent.getObjectByName('cube-face'))
  }
  if(id==='angle'){
   const ray=named('moving-ray')[0],gap=bounds(ray).min.z-bounds(parts('起始射线')[0]).max.z
   assert(gap>0);rayGap=Math.min(rayGap,gap)
   const p=named('angle-sector')[0].geometry.attributes.position
   near(Math.atan2(p.getY(p.count-1),p.getX(p.count-1)),ray.rotation.z)
  }
  if(id==='pythagoras'&&step>=2){
   const lines=parts('斜边高与分割线')
   const [split,rear]=lines.filter(o=>o.parent.name==='outward-square')
   const [altitude,join]=lines.filter(o=>o.parent===k.root)
   near(ends(split)[0].distanceTo(ends(join)[0]),0)
   near(ends(altitude)[1].distanceTo(ends(join)[1]),0)
   near(altitude.geometry.parameters.height*split.geometry.parameters.height,
    2*(a*b/2)*(Math.min(6.035/(a+2*b),4.061/(2*a+b)))**2)
   assert(bounds(rear).max.z<=1e-6)
   for(const name of ['与a²等积的矩形','与b²等积的矩形']){
    const [face,back]=parts(name)
    assert(bounds(face).min.z>.133&&bounds(back).max.z<0)
   }
  }
  if(id==='line'||id==='parabola'){
   const f=x=>id==='line'?a*x+b:(x-a)**2+b
   const check=p=>near(p.y/.306,f(p.x/.306))
   const cursor=parts('图像描点')[0]
   check(world(cursor))
   for(const [grip,c] of k.controls){
    near(world(grip).z,c.project.planeZ)
    assert(bounds(grip).min.z>0)
   }
   if(id==='line')ends(named('straight-line')[0]).forEach(check)
   else{
    const tube=named('parabola')[0],indices=tube.geometry.index.array
    for(let i=0;i<=128;i+=8)check(vertex(tube,11*i).lerp(vertex(tube,11*i+5),.5))
    for(const j of [0,1]){
     const offset=indices.length-48+3*j
     const [p,q,r]=[0,1,2].map(i=>vertex(tube,indices[offset+i]))
     const normal=q.sub(p).cross(r.sub(p)).normalize()
     near(normal.dot(tube.geometry.tangents[j*128]),2*j-1)
    }
   }
  }
 }
 dispose(k.root)
}
console.log('数学模型动态接合与复位',{lessons:Object.keys(vectors).length,builds,frames,beadGap,rayGap})
console.log('分层高度尺与面板光标',{layerError,ringGap})
