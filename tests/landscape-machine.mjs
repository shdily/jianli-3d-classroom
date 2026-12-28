// Run the experiments' own render callbacks. Inspect actual meshes and batched
// instances in world coordinates, independently of the on-screen numbers.
import assert from 'node:assert/strict'
import * as T from 'three'
import {experiments as landscape} from '../src/nature-lab.js'
import {experiments as machine} from '../src/machine-lab.js'
import {makeKit,dispose} from '../src/primitives.js'
import {align,validValues} from '../src/experiment-data.js'

const tau=2*Math.PI
const v=(...p)=>new T.Vector3(...p)
const pos=o=>o.getWorldPosition(v())
const bounds=o=>new T.Box3().setFromObject(o,true)
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)
const read=(exp,p)=>exp.measure(p).map(m=>m.value)
const range=p=>Array.from({length:1+Math.round((p.max-p.min)/p.step)},(_,i)=>align(p,p.min+i*p.step))
const lab=name=>landscape.find(x=>x.id==='landscape-'+name)
let states=0,scenes=0,frames=0,minGap=Infinity

function check(exp,fn){
 function step(values){
  if(values.length===exp.params.length){fn(values,read(exp,values));states++;return}
  for(const value of range(exp.params[values.length]))step([...values,value])
 }
 step([])
}
function scene(exp,values,fn){
 const k=makeKit()
 try{
  const model=exp.build(k,values)
  const find=name=>{
   const o=k.root.getObjectByName(name)
   assert.ok(o,exp.id+' / '+name)
   return o
  }
  function tick(t,view=0){
   model.setView(view)
   model.update(t)
   k.root.updateMatrixWorld(true)
   frames++
  }
  tick(0)
  for(const {index,value} of k.controls.values()){
   const next=values.slice()
   next[index]=value
   assert.ok(validValues(exp,next),exp.id+' 参数超界 '+next)
  }
  fn(find,tick,k.root)
  scenes++
 }finally{dispose(k.root)}
}
function instances(parent,type){
 const list=[]
 for(const batch of parent.children){
  if(!batch.isInstancedMesh||batch.geometry.type!==type+'Geometry')continue
  const g=batch.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  for(let i=0;i<batch.count;i++){
   const matrix=new T.Matrix4()
   batch.getMatrixAt(i,matrix)
   matrix.premultiply(batch.matrixWorld)
   list.push(g.boundingBox.clone().applyMatrix4(matrix))
  }
 }
 return list
}

// At the midplane the bevelled tooth flanks have their greatest extent.
// Extract the actual side edges there, excluding shaft holes and decorative
// rings. Work in a planet's radial plane to prune the non-engaging sectors.
function sideEdges(wheel){
 const {geometry}=wheel.children.find(o=>o.geometry?.type==='ExtrudeGeometry')
 const p=geometry.attributes.position
 const edges=[]
 for(let i=geometry.groups[1].start;i<p.count;i+=3){
  const face=[i,i+1,i+2]
  if(!face.some(j=>p.getZ(j)<0))continue
  const top=face.filter(j=>p.getZ(j)>0)
  if(top.length!==2)continue
  edges.push(top.map(j=>new T.Vector2(p.getX(j),p.getY(j))))
 }
 return edges
}
function outline(wheel,teeth,internal=false){
 const contour=sideEdges(wheel).filter(([p])=>internal?p.length()<1.81:p.length()>teeth*.023)
 const pitch=teeth*.028
 assert.equal(contour.filter(([a,b])=>a.length()<pitch&&b.length()>pitch).length,teeth)
 return contour
}
function project(contour,angle,offset=0){
 const c=Math.cos(angle),s=Math.sin(angle)
 return contour.map(line=>line.map(({x,y})=>[x*c-y*s+offset,x*s+y*c]))
}
function distance([x,y],[[ax,ay],[bx,by]]){
 const u=bx-ax,w=by-ay
 const t=Math.max(0,Math.min(1,((x-ax)*u+(y-ay)*w)/(u*u+w*w)))
 return Math.hypot(x-ax-u*t,y-ay-w*t)
}
function cross([[x,y],[a,b]],[u,w]){return (a-x)*(w-y)-(b-y)*(u-x)}
function bore(wheel,shaft,limit){
 const edges=sideEdges(wheel).filter(([p])=>p.length()<limit)
 assert.ok(edges.length>=30)
 const hole=Math.min(...edges.map(([a,b])=>distance([0,0],[a.toArray(),b.toArray()])))
 const local=new T.Matrix4().copy(wheel.matrixWorld).invert().multiply(shaft.matrixWorld)
 const p=shaft.geometry.attributes.position
 let radius=0,front=-Infinity,back=Infinity
 for(let i=0;i<p.count;i++){
  const {x,y,z}=v().fromBufferAttribute(p,i).applyMatrix4(local)
  const r=Math.hypot(x,y)
  // The three carrier pins share one merged batch.
  if(r>.5)continue
  radius=Math.max(radius,r)
  front=Math.max(front,z);back=Math.min(back,z)
 }
 const body=bounds(wheel.children.find(o=>o.geometry?.type==='ExtrudeGeometry'))
 assert.ok(back<body.min.z&&front>body.max.z)
 assert.ok(radius<hole&&radius>hole*.8,'轴孔或销轴错位 '+radius+' / '+hole)
}
function clearance(a,b,lo,hi){
 const relevant=line=>line.some(([x,y])=>x>lo&&x<hi&&Math.abs(y)<.472)
 const left=a.filter(relevant),right=b.filter(relevant)
 let gap=Infinity
 for(const l of left)for(const r of right){
  if(Math.abs(l[0][1]-r[0][1])>.16)continue
  assert.ok(cross(l,r[0])*cross(l,r[1])>=0||cross(r,l[0])*cross(r,l[1])>=0,'轮齿相交')
  gap=Math.min(gap,distance(l[0],r),distance(l[1],r),distance(r[0],l),distance(r[1],l))
 }
 assert.ok(gap>1e-5&&gap<.015,'啮合间隙 '+gap)
 minGap=Math.min(minGap,gap)
}
const [gear]=machine
check(gear,([s,r],[carrier,planet,relative])=>{
 near(relative,s-carrier)
 near(24*relative,-18*(planet-carrier))
 near(60*(r-carrier),18*(planet-carrier))
})
for(const {values} of gear.presets)scene(gear,values,(find,tick)=>{
 const [s,r]=values,[carrier,planet]=read(gear,values)
 const sun=find('sun'),ring=find('annulus'),frame=find('carrier')
 const wheels=[0,1,2].map(i=>find('planet-'+i))
 const outside=outline(sun,24),inside=outline(ring,60)
 const teeth=wheels.map(w=>outline(w,18))
 const origin=pos(sun)
 near(origin.distanceTo(pos(ring)),0)
 bore(sun,sun.children.find(o=>o.geometry?.type==='CylinderGeometry'),.25)
 const pins=frame.children.find(o=>o.geometry?.type==='BufferGeometry')
 for(const wheel of wheels)bore(wheel,pins,.18)
 assert.ok(bounds(find('support post')).max.z<bounds(frame).min.z)
 assert.ok(bounds(find('foundation')).max.y<bounds(ring).min.y)
 for(const [i,t] of [0,.39,1.32,4.76].entries()){
  tick(t,i)
  assert.equal(find('front-plate').visible,i<2)
  const factor=t*tau/240
  near(sun.rotation.z,s*factor);near(ring.rotation.z,r*factor)
  near(frame.rotation.z,carrier*factor)
  for(const [j,w] of wheels.entries()){
   const a=j*tau/3+carrier*factor
   const radial=pos(w).sub(origin)
   near(radial.x,1.176*Math.cos(a));near(radial.y,1.176*Math.sin(a));near(radial.z,0)
   near(w.rotation.z+frame.rotation.z,Math.PI/18+planet*factor)
  }
 }
 // A complete tooth period with the carrier locked covers the full set
 // of relative phases. Verify each planet's individual phase and alignment.
 if(carrier===0){
  for(let i=0;i<=64;i++){
   tick(240*i/(24*s*64),2)
   for(const [j,w] of wheels.entries()){
    const radius=pos(w).distanceTo(origin),a=j*tau/3
    const local=project(teeth[j],w.rotation.z-a,radius)
    clearance(project(outside,sun.rotation.z-a),local,.55,.81)
    clearance(project(inside,ring.rotation.z-a),local,1.5,1.8)
   }
  }
 }
})

const lock=lab('lock')
check(lock,([lift,pct,length,width],[filled,rise,rest,total])=>{
 near(rise/lift,pct/100);near(filled,rise*length*width)
 near(filled+rest,total);near(total,length*width*lift)
})
for(const length of range(lock.params[2]))for(const width of range(lock.params[3]))for(const lift of range(lock.params[0])){
 const swept=new Map()
 for(const pct of range(lock.params[1])){
  const values=[lift,pct,length,width]
  scene(lock,values,(find,tick,root)=>{
   const chamber=find('chamber'),boat=find('lock vessel')
   const water=instances(chamber,'Box').find(b=>b.min.y<.01)
   const river=root.children.find(o=>o.userData.assembly?.name==='上下游河段')
   const [up,down]=instances(river,'Box').filter(b=>b.min.y<.01).sort((a,b)=>a.min.x-b.min.x)
   const y=water.max.y,Y=up.max.y-down.max.y
   near(Y,.611*lift);near((y-down.max.y)/Y,pct/100)
   near(pos(boat).y-y,.011)
   const b=bounds(boat)
   assert.ok(b.min.x>water.min.x&&b.max.x<water.max.x&&b.min.z>water.min.z&&b.max.z<water.max.z)
   assert.ok(b.min.y>water.min.y&&b.min.y<y&&b.max.y>y)
   near(pos(find('rise pointer')).y,y);near(pos(find('section pointer')).y,y)
   const bypass=root.getObjectByProperty('name','volume display').parent.children.find(o=>o.userData.assembly?.name==='旁通水路')
   const pulse=bypass.children.find(o=>o.isInstancedMesh&&o.instanceMatrix.usage===T.DynamicDrawUsage)
   assert.equal(!!pulse,pct>0&&pct<100)
   const start=pulse?.instanceMatrix.array.slice()
   for(const [end,open] of [['upper',pct===100],['lower',pct===0]]){
    const [left,right]=[-1,1].map(sign=>find(end+' gate '+sign))
    for(const node of [left,right]){
     const slab=bounds(node)
     const slot=node.parent===find('section wall')?node.parent:root.children.find(g=>!g.name&&g.userData.assembly?.name==='闸墙与控制室')
     const jamb=slot.children.find(g=>g.isGroup&&g!==node&&Math.abs(pos(g).x-pos(node).x)<.001)
     const path=swept.get(node.name)||new T.Box3()
     swept.set(node.name,path.union(slab))
     for(const block of instances(jamb,'Box'))assert.ok(!path.intersectsBox(block),node.name+' 闸门碰撞门槽')
     assert.ok(slab.max.y>up.max.y)
     assert.ok(!slab.intersectsBox(b))
    }
    const l=bounds(left),r=bounds(right)
    near(l.max.z,-r.min.z)
    assert.ok(l.max.z<r.min.z)
    if(open){
     assert.ok(l.max.z<water.min.z&&r.min.z>water.max.z)
     near(y,end==='upper'?up.max.y:down.max.y)
    }else{
     assert.ok(r.min.z<.003&&r.max.z>=water.max.z)
    }
   }
   for(let i=0;i<4;i++){
    tick(.33*i,i)
    assert.equal(find('section wall').visible,i<2)
    assert.equal(find('section pointer').parent.visible,i>=2)
    near(pos(boat).y,y+.011)
   }
   if(pulse)assert.notDeepEqual(pulse.instanceMatrix.array,start)
  })
 }
}

const ice=lab('ice')
check(ice,([mass,pct,area,salt],[land,sea,melt,draft])=>{
 const rho=salt?1025:1000
 near(melt,mass*pct/100)
 near(land*area,melt)
 near((land-sea)*area*rho/1000,melt)
 near(draft/1000*Math.cbrt((mass-melt)/917)**2*rho,mass-melt)
})
for(const mass of [2,12])for(const area of [.12,.48])for(const salt of [0,1])for(const pct of range(ice.params[1])){
 const values=[mass,pct,area,salt],[land,sea,,draft]=read(ice,values)
 scene(ice,values,(find,tick,root)=>{
  for(const i of [0,1]){
   const plane=find('water surface '+i),water=bounds(find('waterline '+i))
   const y=pos(plane).y,pointer=find('tank pointer '+i)
   near(y,water.max.y);near(pos(pointer).y,y)
   near((y-pos(pointer.parent).y)/.007,i?land:sea)
   const block=find(i?'land ice':'floating ice')
   assert.equal(block.visible,pct<100)
   const atPoint=(x,z)=>new T.Raycaster(v(x,10,z),v(0,-1,0)).intersectObject(plane).length>0
   const center=pos(plane)
   assert.equal(atPoint(center.x,center.z),!!i||pct===100)
   if(block.visible){
    const size=block.scale.x/2
    if(i){
     assert.ok(pos(block).y>y&&bounds(block.parent).min.y>y)
    }else{
     near(y-pos(block).y,draft*.007)
     assert.ok(pos(block).y>water.min.y&&pos(block).y+block.scale.y>y)
     assert.ok(size<(water.max.x-water.min.x)/2)
     for(const sign of [-1,1]){
      assert.ok(!atPoint(center.x+sign*(size-.001),center.z))
      assert.ok(atPoint(center.x+sign*(size+.001),center.z))
     }
    }
   }
  }
  const drops=root.getObjectByName('meltwater')
  assert.equal(!!drops,pct>0&&pct<100)
  if(drops)for(const t of [0,.29,.83]){
   tick(t,2)
   const water=pos(find('water surface 1')).y
   for(const drop of instances(drops.parent,'Sphere')){
    assert.ok(drop.min.y>=water&&drop.max.y<3.612)
   }
  }
 })
}

const cistern=lab('cistern')
check(cistern,([depth,area,pct,capacity],[stored,input,spill,loss])=>{
 near(input,depth*area*pct/100)
 near(stored,Math.min(input,capacity))
 near(stored+spill+loss,depth*area)
 assert.ok(spill===0||stored===capacity)
})
for(const area of [60,100,120])for(const depth of [0,5,25,50])for(const capacity of [1000,2000,6000]){
 const values=[depth,area,80,capacity],[stored,,spill]=read(cistern,values)
 scene(cistern,values,(find,tick,root)=>{
  const liquid=root.getObjectByName('collected fraction'),marker=find('tank fill marker')
  const datum=pos(marker.parent).y
  near((pos(marker).y-datum)/1.464,stored/capacity)
  assert.equal(!!liquid,!!stored)
  if(stored){
   const body=instances(liquid,'Cylinder').find(b=>b.max.y-b.min.y>.01)
   near(body.min.y,datum);near(body.max.y,pos(marker).y)
  }
  assert.equal(!!root.getObjectByName('overflow drops'),spill>0)
  const rain=root.getObjectByName('falling rain')
  assert.equal(!!rain,depth>0)
  if(rain){
   const initial=rain.instanceMatrix.array.slice()
   tick(.4,1);assert.ok(!find('rain streaks').visible)
   tick(.7,0);assert.ok(find('rain streaks').visible)
   assert.notDeepEqual(rain.instanceMatrix.array,initial)
  }
 })
}

const shadow=lab('shadow')
check(shadow,([short,long],[height,factor,ratio])=>{
 near(height,ratio);near(factor*short,1);near(height*short,long)
 scene(shadow,[short,long],(find,tick)=>{
  const reference=find('reference'),flag=find('flagpole')
  const length=rule=>pos(rule.getObjectByName('shadow tip')).x-pos(rule).x
  const size=o=>Math.max(...instances(o,'Cylinder').map(b=>b.max.y-b.min.y))
  for(let i=0;i<4;i++){
   tick(.29*i,i)
   near(length(find('pole rule'))/length(find('stick rule')),height)
   near(size(flag)/size(reference),height)
   near(size(reference)/length(find('stick rule')),factor)
   near(pos(reference).y,pos(flag).y)
  }
 })
})

const sonar=lab('sonar')
check(sonar,([ms,c,draft],[depth,range,total,time])=>{
 near(depth-draft,range);near(range*2,total);near(total,c*ms/1000);near(time,ms/2)
})
for(const ms of [60,120,210])for(const c of [1450,1550])for(const draft of [6,12]){
 const values=[ms,c,draft],[depth,range]=read(sonar,values)
 scene(sonar,values,(find,tick)=>{
  const tx=pos(find('acoustic centre')),bed=pos(find('reflection point')),surface=pos(find('depth gauge'))
  near(tx.x,bed.x);near(tx.z,bed.z)
  near((surface.y-bed.y)/.0255,depth);near((tx.y-bed.y)/.0255,range)
  const down=find('downward pulse'),up=find('upward pulse')
  for(const f of [0,.13,.37,.501,.73,.99,1.01]){
   tick(ms*f/46,1)
   assert.equal(down.visible,f<.5);assert.equal(up.visible,f>.5&&f<1)
   const point=pos(f<.5?down:up)
   near(point.x,tx.x);near(point.z,tx.z)
   near(point.y,bed.y+(tx.y-bed.y)*Math.min(1,Math.abs(1-2*f)))
  }
 })
}

const quake=lab('quake')
check(quake,([east,north,depth,i],[lag,p,s,radius])=>{
 const [x,z]=[[-14,8],[14,8],[0,-10]][i]
 near(radius,Math.hypot(x-east,z-north))
 near(lag,s-p);near(6*p,4*s);near(6*p,Math.hypot(radius,depth))
})
for(const depth of [4,12])for(const east of [-6,6])for(const north of [-6,6])for(const i of [0,1,2]){
 const values=[east,north,depth,i],[,p,s]=read(quake,values)
 scene(quake,values,(find,tick)=>{
  const source=find('hypocentre'),epic=pos(find('epicentre')),receiver=pos(find('receiver '+'ABC'[i]))
  near(pos(source).x,epic.x);near(pos(source).z,epic.z)
  near((receiver.y-pos(source).y)/.167,depth)
  const fronts=source.parent.children.filter(o=>o.isGroup&&o!==source)
  assert.equal(fronts.length,6)
  for(const [j,time] of [p,s].entries()){
   const wave=fronts[2*i+j]
   tick(time/2,2)
   assert.ok(wave.visible&&source.parent.visible)
   near(pos(wave).distanceTo(pos(source).lerp(receiver,.5)),0)
   tick(time+.001,2)
   assert.ok(!wave.visible)
   near(pos(wave).distanceTo(receiver),0)
  }
 })
}

const polar=lab('polar')
check(polar,([lat,season,hour],[day,now,noon,midnight])=>{
 const dec=[23.44,0,-23.44][season]
 near(noon,90-Math.abs(lat-dec));near(midnight,Math.abs(lat+dec)-90)
 assert.ok(now<=noon+1e-6&&now>=midnight-1e-6&&day>=0&&day<=24)
 if(season===1)near(day,12)
 if(hour===24)near(now,midnight)
})
for(const lat of [-85,-65,0,65,85])for(const season of [0,1,2]){
 const values=[lat,season,9],[day,now]=read(polar,values)
 scene(polar,values,(find,tick)=>{
  const core=find('polar clock'),marker=find('selected solar time'),probe=find('moving solar time')
  const rays=core.children.find(o=>o.userData.assembly?.name==='平行太阳光')
  const sun=v(1,0,0).transformDirection(rays.matrixWorld)
  const vector=o=>pos(o).sub(pos(core))
  near(vector(marker).normalize().dot(sun),Math.sin(now*tau/360))
  let light=0
  for(let i=0;i<240;i++){
   const hour=(i+.5)/10
   tick(hour/2,2)
   const a=vector(probe).normalize()
   near(a.y,Math.sin(lat*tau/360))
   near(a.dot(sun),Math.sin(read(polar,[lat,season,hour])[1]*tau/360))
   if(a.dot(sun)>0)light++
  }
  near(day,light/10,.101)
  tick(4.5)
  near(vector(marker).normalize().distanceTo(vector(probe).normalize()),0)
  assert.ok(pos(marker).distanceTo(pos(probe))>.1)
 })
}
console.log('地球与自然、行星轮系 · '+states+' 组读数 · '+scenes+' 次构建 · '+frames+' 帧 · 采样最小齿隙 '+minGap.toFixed(6))
