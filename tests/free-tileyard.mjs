import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/tileyard.js'
import {Museum,visibleLineage} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,tol=3e-7)=>{if(!(Math.abs(a-b)<tol))assert.fail(a+' ≠ '+b)}
const pos=o=>o.getWorldPosition(new T.Vector3())
// Check the rendered instance transforms, including the glaze and lamp
// layers, rather than inferring contact from the empty anchor groups.
function bounds(o){
 const part=/^(格位|地砖|[内外]圈[柱栏])(\d+)$/.exec(o.name)
 if(!part)return new T.Box3().setFromObject(o,true)
 const index=+part[2]-(part[1]==='格位'?0:1)
 const box=new T.Box3(),world=new T.Matrix4()
 const group=o.parent.getObjectByName(part[1]+'阵列')
 for(const mesh of group.children){
  assert(mesh.isInstancedMesh&&index<mesh.count)
  mesh.getMatrixAt(index,world)
  world.premultiply(mesh.matrixWorld)
  if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
  box.union(mesh.geometry.boundingBox.clone().applyMatrix4(world))
 }
 return box
}
const options=lab.slots.map(s=>s.options)
assert.deepEqual(options.map(a=>a.length),[8,6,4,4,3])
assert.deepEqual(options[0],['空台','整铺','缺角','凹口','内院','回廊','十字','长条'])
assert.deepEqual(options[1].map(parseFloat),[3,4,5,6,7,8])
assert.deepEqual(options[2].map(parseFloat),[3,4,5,6])
assert.deepEqual(options[3].map(parseFloat),[1,2,3,5])
assert.deepEqual(options[4],['不围','只围外圈','内外都围'])
assert.deepEqual(lab.presets.at(-1),{name:'空台',values:[0,0,0,0,0]})
assert.equal(lab.presets[0].values.filter((n,i)=>n!==lab.presets[1].values[i]).length,1)
assert(!lab.clockScale)

// Closed forms independent of the implementation's oriented edge walk.
function expected([shape,c,r,t,m]){
 const x=c+3,y=r+3,side=[1,2,3,5][t],p=2*(x+y),n=x*y
 const count=[0,n,n-1,n-1,n-1,p-4,x+y-1,x][shape]
 const a=[0,p,p,p+2,p,p,p,2*(x+1)][shape]
 const b=shape===4?4:shape===5?p-8:0
 const outer=a*side,inner=b*side,area=count*side*side,length=[0,outer,inner+outer][m]
 return {count,area,outer,inner,length,a:m?a:0,b:m===2?b:0,x,y}
}
let cases=0,frames=0,picks=0
const layouts=new Map()
const add=v=>layouts.set(v.join(),v)
for(const p of lab.presets)add(p.values)
for(let i=0;i<8;i++)for(let j=0;j<6;j++)for(let k=0;k<4;k++){
 for(let s=0;s<4;s++)for(let m=0;m<3;m++){
  const v=[i,j,k,s,m],{count,area,outer,inner,length}=expected(v)
  const result=lab.solve(v)
  assert.deepEqual(result.readings,[['地砖',count+' 块'],['铺面面积',area+' dm²'],
   ['外圈长度',outer+' dm'],['内圈长度',inner+' dm'],['围栏用料',length+' dm']],v.join())
  assert.deepEqual([result.count,result.area,result.outer,result.inner,result.length],[count,area,outer,inner,length])
  assert(result.headline&&result.detail&&!/NaN|undefined|Infinity/.test(JSON.stringify(result)))
  if(s===(j+k)%4&&((j===5&&k===3&&m===2)||(j===0&&k===0&&m===2)||(k===m&&j===i%6)))add(v)
  cases++
 }
}
assert.equal(cases,2304)

function camera(yaw,pitch,front=false){
 const camera=front?new T.OrthographicCamera(-1,1,1,-1,.04,98):new T.PerspectiveCamera(30,9.3/5.7,.04,98)
 Museum.prototype.aim.call({camera,yaw,pitch,dimensions:[930,570],lab:true,scale:1,distance:16,
  focus:new T.Vector3(),config:{width:9.3,height:5.7}})
 return camera
}
const normal=camera(.16,.58),front=camera(0,0,true),above=camera(0,1.56)
const ray=new T.Raycaster()
function pick(root,o,views,slot,value,drag=false){
 for(const view of views){
  const q=pos(o).project(view)
  assert(Math.max(Math.abs(q.x),Math.abs(q.y))<1,o.name+' 在视野外')
  ray.setFromCamera(q,view)
  let obj=ray.intersectObject(root,true).find(hit=>visibleLineage(hit.object))?.object
  while(obj&&obj.userData.slot===undefined)obj=obj.parent
  assert.equal(obj?.userData.slot,slot,o.name+' 点中 '+obj?.name)
  assert.equal(obj.userData.value,value,o.name+' 点中 '+obj.name)
  assert.equal(!!obj.userData.slide,drag)
  picks++
 }
}
function checkControls(root,get,stops,v){
 const handle=get('slider-tileyard-columns')
 near(bounds(handle).min.z,bounds(get('列数导轨')).max.z)
 near(pos(handle).distanceTo(stops[v[1]]),0)
 assert.equal(stops.length,6)
 pick(root,handle,[front,normal,above],1,undefined,true)
 for(const [i,slot] of lab.slots.entries()){
  pick(root,get(slot.name),[normal,front],i)
  for(const j of slot.options.keys()){
   const target=get(i===1?'列数档'+j:slot.name+'键'+j)
   pick(root,target,i<=1?[normal,front]:[normal,above],i,j)
   if(i===1){
    near(stops[j].x,pos(target).x)
    near(stops[j].y,stops[0].y)
    near(stops[j].z,stops[0].z)
    if(j)assert(stops[j].x>stops[j-1].x)
   }
  }
 }
}

function checkFraming(root){
 const p=new T.Vector3(),world=new T.Matrix4()
 root.traverseVisible(o=>{
  if(!o.isMesh)return
  const vertices=o.geometry.attributes.position
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh){
    o.getMatrixAt(i,world)
    world.premultiply(o.matrixWorld)
   }else world.copy(o.matrixWorld)
   for(let j=0;j<vertices.count;j++)for(const camera of [normal,front,above]){
    p.fromBufferAttribute(vertices,j).applyMatrix4(world).project(camera)
    if(Math.max(Math.abs(p.x),Math.abs(p.y))>=1)assert.fail((o.name||o.parent.name)+' 超出画面')
   }
  }
 })
}

// Recover the two seating faces from the actual extruded section. Check
// the occupied area, not the bounding rectangle of the cross.
function checkPostFeet(get,pitch,posts,outside,tileWidth,deckY){
 for(const [label,anchors] of [['外圈',posts.slice(0,outside)],['内圈',posts.slice(outside)]]){
  if(!anchors.length)continue
  const [foot]=get(label+'柱脚阵列').children
  const g=foot.geometry,p=g.attributes.position
  g.computeBoundingBox()
  let area=0,halfWeb=0
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  for(let i=0;i<p.count;i+=3){
   a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2)
   for(const v of [a,b,c])halfWeb=Math.max(halfWeb,Math.min(Math.abs(v.x),Math.abs(v.z)))
   if(Math.max(Math.abs(a.y),Math.abs(b.y),Math.abs(c.y))<1e-7)
    area+=b.sub(a).cross(c.sub(a)).length()/2
  }
  assert((pitch-tileWidth)/2-halfWeb*pitch>.0024*pitch,'柱脚与砖坯之间保留装配间隙')
  for(const [i,anchor] of anchors.entries()){
   const m=new T.Matrix4()
   foot.getMatrixAt(i,m);m.premultiply(foot.matrixWorld)
   const socket=g.boundingBox.clone().applyMatrix4(m),post=bounds(anchor)
   near(socket.min.y,deckY)
   near(socket.max.y,post.min.y)
   near(socket.getCenter(a).x,post.getCenter(b).x)
   near(socket.getCenter(a).z,post.getCenter(b).z)
   assert(socket.min.x>post.min.x&&socket.max.x<post.max.x&&socket.min.z>post.min.z&&socket.max.z<post.max.z)
   const size=post.getSize(c)
   assert(area*pitch*pitch/(size.x*size.z)>.27,'柱心应通过十字脚支承在花台底板上')
  }
 }
}

function checkGarden(get,v,slabs,posts,rails){
 const {x,y,a,b}=expected(v),yard=get('铺砖网格')
 const pitch=yard.userData.pitch
 const {x:cx,z:cz}=pos(yard)
 const occupied=new Set()
 const deck=bounds(get('底座')),field=bounds(get('花台底板'))
 near(deck.max.y,bounds(get('黄铜托边')).min.y)
 near(field.min.y,bounds(get('黄铜托边')).max.y)
 near(deck.max.y,bounds(get('面板支座')).min.y)
 near(bounds(get('面板支座')).max.y,bounds(get('面板背壳')).min.y)
 near(bounds(get('面板背壳')).max.z,bounds(get('面板前框')).min.z)
 assert(field.max.x<bounds(get('户型面板')).min.x)
 let last=-1
 for(const slab of slabs){
  const [i,j]=slab.userData.cell,id=j*x+i
  assert(id>last,'须按从后往前、从左往右的顺序铺砖')
  last=id
  occupied.add([i,j].join())
  const pad=bounds(get('格位'+id)),bb=bounds(slab)
  near(pad.min.y,field.max.y)
  near(bb.min.y,pad.max.y)
  near(pos(slab).x,cx+(i+.5-x/2)*pitch)
  near(pos(slab).z,cz+(j+.5-y/2)*pitch)
  const size=bb.getSize(new T.Vector3())
  near(size.x,size.z)
  assert(size.x<pitch&&size.x>pitch*.97)
 }
 // Check loop closure, orientation, contact with exactly one tile, and
 // the physical span between consecutive posts, including the last join.
 if(posts.length)checkPostFeet(get,pitch,posts,a,bounds(slabs[0]).getSize(new T.Vector3()).x,field.max.y)
 const seen=new Set()
 for(const [index,rail] of rails.entries()){
  const outer=index<a,n=outer?a:b,base=outer?0:a
  const next=base+(index-base+1)%n
  const [[i,j],[u,w]]=rail.userData.edge
  assert.equal(Math.abs(i-u)+Math.abs(j-w),1)
  assert(!seen.has([i,j].join()))
  seen.add([i,j].join())
  assert.deepEqual(posts[index].userData.corner,[i,j])
  assert.deepEqual(posts[next].userData.corner,[u,w])
  const right=[(i+u-1-w+j)/2,(j+w-1+u-i)/2]
  const left=[(i+u-1+w-j)/2,(j+w-1-u+i)/2]
  assert(occupied.has(right.join()))
  assert(!occupied.has(left.join()))
  const start=pos(posts[index]),end=pos(posts[next])
  near(start.distanceTo(end),pitch)
  near(start.x,cx+(i-x/2)*pitch)
  near(start.z,cz+(j-y/2)*pitch)
  near(start.clone().lerp(end,.5).distanceTo(pos(rail)),0)
  const axis=i===u?'z':'x',p=bounds(posts[index]),r=bounds(rail),q=bounds(posts[next])
  near(r.min[axis],Math.min(p.max[axis],q.max[axis]))
  near(r.max[axis],Math.max(p.min[axis],q.min[axis]))
  near(p.min.y,bounds(slabs[0]).max.y)
  assert(r.min.y>p.min.y&&r.max.y<p.max.y)
 }
}

function checkCopies(batch,anchors,offsets){
 if(!batch)return assert.equal(anchors.length,0)
 assert.equal(batch.visible,anchors.length>0)
 assert.equal(batch.children.length,offsets.length)
 const matrix=new T.Matrix4()
 for(const [layer,mesh] of batch.children.entries()){
  assert(mesh.isInstancedMesh)
  assert.equal(mesh.count,anchors.length,batch.name)
  for(const [i,anchor] of anchors.entries()){
   mesh.getMatrixAt(i,matrix)
   const {x,y,z}=anchor.position
   near(matrix.elements[12],x)
   near(matrix.elements[13],y+anchor.scale.y*offsets[layer])
   near(matrix.elements[14],z)
  }
 }
}

const masks=[63,6,91,79,102,109,125,7,127,111]
function digits(get,name,color){
 return Array.from({length:2},(_,i)=>{
  let mask=0
  for(const bar of get(name+'数位'+i).children)if(bar.material.color.getHex()===color){
   const {x,y}=bar.position
   mask|=1<<(x>0?y>0?1:2:x<0?y>0?5:4:y>0?0:y<0?3:6)
  }
  assert(!mask||masks.includes(mask))
  return mask?String(masks.indexOf(mask)):' '
 }).join('')
}

for(const v of layouts.values()){
 const {count,a,b}=expected(v)
 const {root,update,duration,stops}=lab.create(v)
 assert(Number.isFinite(duration)&&duration>=0)
 const named=new Map()
 root.traverse(o=>{if(o.name)named.set(o.name,o)})
 const get=name=>named.get(name)
 const pitch=get('铺砖网格').userData.pitch
 const pads=Array.from({length:(3+v[1])*(3+v[2])},(_,i)=>get('格位'+i))
 const slabs=Array.from({length:count},(_,i)=>get('地砖'+(i+1)))
 const parts=kind=>Array.from({length:a+b},(_,i)=>get((i<a?'外圈':'内圈')+kind+(i<a?i+1:i-a+1)))
 const posts=parts('柱'),rails=parts('栏')
 const endPaving=count*.19,startFence=endPaving+(a+b ? .36 : 0)
 near(duration,startFence+(a+b)*.16)
 if(v.join()===lab.presets[0].values.join())assert(duration>=6&&duration<=12)
 if(!v[0])assert.equal(duration,0)
 update(duration)
 root.updateMatrixWorld(true)
 checkControls(root,get,stops,v)
 checkGarden(get,v,slabs,posts,rails)
 if(slabs.length){
  const [body,glaze]=get('地砖阵列').children
  assert(body.material.isMeshStandardMaterial&&glaze.material.isMeshStandardMaterial)
  assert(glaze.material.map.isDataTexture)
 }
 const landed=slabs.map(o=>o.position.y)
 if(v[1]===5&&v[2]===3||v[0]===5)checkFraming(root)
 const timePoints=[-1,0,duration,duration+1,duration*.39,0]
 for(let i=0;i<count;i++)timePoints.push((i+.5)*.19,(i+1)*.19)
 if(a+b)timePoints.push(endPaving+.18,startFence)
 for(let i=0;i<a+b;i++)timePoints.push(startFence+(i+.5)*.16,startFence+(i+1)*.16)
 const positions=new Map()
 for(const t of timePoints){
  update(t)
  const paved=Math.max(0,Math.min(count,Math.floor(t/.19+1e-8)))
  const installed=Math.max(0,Math.min(a+b,Math.floor((t-startFence)/.16+1e-8)))
  assert.equal(get('已铺').userData.count,paved)
  assert.equal(get('已围').userData.count,installed)
  assert.equal(digits(get,'已铺',0xffd47c),String(paved).padStart(2,' '))
  assert.equal(digits(get,'已围',0x67ffde),String(installed).padStart(2,' '))
  const tileLimit=Math.max(0,Math.min(count,Math.ceil(t/.19-1e-8)))
  const railLimit=Math.max(0,Math.min(a+b,Math.ceil((t-startFence)/.16-1e-8)))
  const visibleTiles=slabs.slice(0,tileLimit)
  const covered=new Set(visibleTiles.map(o=>o.userData.cell[1]*(v[1]+3)+o.userData.cell[0]))
  checkCopies(get('格位阵列'),pads,[.0165])
  checkCopies(get('空格点阵列'),pads.filter((_,i)=>!covered.has(i)),[.0345])
  checkCopies(get('地砖阵列'),visibleTiles,[.155*pitch/2,.155*pitch+.004])
  for(const [name,start,end] of [['外圈',0,a],['内圈',a,a+b]]){
   checkCopies(get(name+'柱阵列'),t>endPaving+1e-8?posts.slice(start,end):[],[.111,.2395])
   checkCopies(get(name+'柱脚阵列'),t>endPaving+1e-8?posts.slice(start,end):[],[0])
   checkCopies(get(name+'栏阵列'),rails.slice(start,Math.min(end,railLimit)),[.156,.208,.051])
  }
  for(const [index,tile] of slabs.entries()){
   assert.equal(tile.visible,index<tileLimit)
   if(index<paved)near(tile.position.y,landed[index])
   else if(tile.visible)assert(tile.position.y>landed[index])
  }
  for(const post of posts)assert.equal(post.visible,t>endPaving+1e-8)
  for(const [index,span] of rails.entries()){
   assert.equal(span.visible,index<railLimit)
   if(index<installed)near(span.position.y,posts[index].position.y)
   else if(span.visible)assert(span.position.y>posts[index].position.y)
  }
  const state=[]
  for(const o of [...slabs,...posts,...rails]){
   state.push(o.visible,o.position.y)
   assert(Number.isFinite(o.position.y))
  }
  if(positions.has(t))assert.deepEqual(state,positions.get(t))
  else positions.set(t,state)
  if(t<=0||t>=duration){
   root.updateMatrixWorld(true)
   if(t<=0)pick(root,pads[0],[above],0)
   else{
    if(slabs.length)pick(root,slabs.at(-1),[above],3)
    if(rails.length)pick(root,rails.at(-1),[above],4)
   }
   root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
   for(const o of [...slabs,...posts,...rails])assert.equal(o.visible,t>=duration)
   if(!t&&v[0]===1)checkFraming(root)
  }
  frames++
 }
 dispose(root)
}

// Include canvas labels for the largest boards, which exceed the catalog's
// single-slot sampling. Estimate material passes, not GPU frame time.
let peak=0
const mockCanvas=!globalThis.document
if(mockCanvas)globalThis.document={createElement:()=>({getContext:()=>({fillText(){}})})}
for(let shape=0;shape<8;shape++){
 const {root,update,duration}=lab.create([shape,5,3,1,2])
 for(const f of [0,.25,.5,.75,1,.08,1]){
  update(duration*f)
  let calls=0
  root.traverseVisible(o=>{
   if(!o.geometry||o.isInstancedMesh&&!o.count)return
   assert(!Array.isArray(o.material))
   calls+=o.material.transparent&&o.material.side===T.DoubleSide&&!o.material.forceSinglePass?2:1
  })
  peak=Math.max(calls,peak)
 }
 dispose(root)
}
if(mockCanvas)delete globalThis.document
assert(peak<250,'8×6 地砖峰值绘制提交 '+peak)
console.log('地砖与围边通过',cases,'组计算、',layouts.size,'套装配、',frames,'帧铺砖装栏和回看、',picks,'次点选，8×6 含字牌峰值',peak,'次提交。')
