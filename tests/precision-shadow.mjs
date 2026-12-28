import assert from 'node:assert/strict'
import * as T from 'three'
import {shadow} from '../src/landscape-shadow.js'
import {sonar} from '../src/landscape-sonar.js'
import {makeKit,dispose} from '../src/primitives.js'

const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
const bounds=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new T.Vector3())
let scenes=0,frames=0,states=0
function rows(parent,type){
 const rows=[]
 for(const mesh of parent.children){
  if(!mesh.isInstancedMesh||mesh.geometry.type!==type+'Geometry')continue
  const geo=mesh.geometry
  if(!geo.boundingBox)geo.computeBoundingBox()
  for(let i=0;i<mesh.count;i++){
   const m=new T.Matrix4()
   mesh.getMatrixAt(i,m)
   m.premultiply(mesh.matrixWorld)
   rows.push({m,b:geo.boundingBox.clone().applyMatrix4(m)})
  }
 }
 return rows
}
function scene(exp,v,run){
 const k=makeKit()
 try{
  const lab=exp.build(k,v)
  function frame(t,view=0){
   lab.setView(view)
   lab.update(t)
   k.root.updateMatrixWorld(true)
   k.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
   frames++
  }
  frame(0)
  run(n=>k.root.getObjectByName(n),frame)
  scenes++
 }finally{dispose(k.root)}
}

// Measure each contact across the end of the real arm. An axial test
// alone misses an arm catching the edge of a collar as the mast shortens.
function checkHoist(mast,cloth){
 const fittings=mast.children.filter(o=>o.geometry?.type==='LatheGeometry')
 const bands=rows(mast,'Lathe').sort((a,b)=>a.b.min.y-b.b.min.y)
 for(let i=1;i<bands.length;i++)assert(bands[i].b.min.y>bands[i-1].b.max.y,'杆箍之间须留空')
 const rods=rows(mast,'Cylinder').map(r=>r.m)
 const arms=rods.filter(m=>m.elements[4]<-.001)
 const rope=rods.find(m=>m.elements[5]>.5&&m.elements[12]<world(mast).x-.05)
 const end=m=>new T.Vector3(0,.5,0).applyMatrix4(m)
 const edge=cloth.geometry.attributes.position
 const targets=[0,edge.count-31].map(i=>new T.Vector3().fromBufferAttribute(edge,i).applyMatrix4(cloth.matrixWorld))
 targets.push(end(rope))
 assert.equal(arms.length,3)
 for(const m of arms){
  const at=targets.findIndex(v=>v.distanceTo(end(m))<1e-6)
  assert(at>=0,'夹臂外端应接旗角或升旗绳')
  targets.splice(at,1)
  const out=new T.Vector3().setFromMatrixColumn(m,1).normalize()
  const ray=new T.Raycaster(new T.Vector3(),out.clone().negate())
  for(let j=0;j<10;j++){
   const a=j*Math.PI/5
   ray.ray.origin.set(Math.sin(a),-.5,Math.cos(a)).applyMatrix4(m).addScaledVector(out,.022)
   const hit=ray.intersectObjects(fittings)[0]
   assert(hit,'夹臂端面缺少杆箍支承')
   near(hit.distance,.022)
  }
 }
}

for(let short=1;short<=2;short+=.25)for(let long=5;long<=9;long++){
 scene(shadow,[short,long],(get,frame)=>{
  const mast=get('flagpole'),rod=get('reference')
  const cloth=mast.children.find(o=>o.geometry?.type==='PlaneGeometry')
  const position=cloth.geometry.attributes.position
  const initial=position.array.slice()
  const h=long/short*.551
  for(let view=0;view<4;view++){
   frame(.71*view,view)
   checkHoist(mast,cloth)
   near(world(rod).y,world(mast).y)
   for(const [obj,L,H] of [[rod,short,.551],[mast,long,h]]){
    const rule=obj.getObjectByName(obj===rod?'stick rule':'pole rule')
    const tip=rule.getObjectByName('shadow tip'),base=world(obj)
    const rays=obj.children.find(o=>o.userData.assembly?.name==='平行光与影尖')
    const strip=rows(rays,'Box')[0].b
    near(strip.min.x,base.x)
    near(strip.max.x,world(tip).x)
    near(strip.max.x-strip.min.x,L*.551)
    near(bounds(rule).min.y,base.y)
    const ticks=rows(rule,'Box').filter(({b})=>Math.abs(b.min.y-base.y-.028)<1e-6)
    assert.equal(ticks.length,L*4+1)
    ticks.forEach(({m},i)=>near(m.elements[12],base.x+i*.551/4))
    const beam=rows(rays,'Cylinder').find(({m})=>Math.abs(m.elements[4])>.1).m
    const slope=beam.elements[5]/beam.elements[4]
    near(slope,-1/short)
    const at=x=>beam.elements[13]+slope*(x-beam.elements[12])
    near(at(base.x)-base.y,H)
    near(at(world(tip).x),base.y)
    const display=obj.getObjectByName('shadow length')
    near(bounds(display).min.y,base.y-(obj===mast?.024:0))
    assert.equal(display.visible,view!==1)
   }
  }
  near(bounds(get('derived height')).min.y,world(mast).y-.024)
  for(let n=0;n<17;n++){
   frame(.19*n)
   for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i)
    assert(Math.hypot(x,z)>.056)
    assert(Math.hypot(x,z)>.068,'飘动旗面应避开夹臂安装座')
    assert(Math.hypot(x+.073,z-.084)>.0095)
    if(i%31===0){
     near(x,-.086)
     near(z,0)
     near(position.getY(i),.329-.0658*(i/31))
    }
   }
  }
  frame(0)
  assert.deepEqual(position.array,initial)
 })
}

for(let ms=60;ms<=210;ms+=10)for(let c=1450;c<=1550;c+=10)for(let draft=6;draft<=12;draft++){
 const values=[ms,c,draft],range=ms*c/2000
 const [depth,one,both,time]=sonar.measure(values).map(v=>v.value)
 near(depth,range+draft);near(one,range);near(both,2*range);near(time,ms/2)
 states++
 if(!(c===1450||c===1550)||!(draft===6||draft===12))continue
 scene(sonar,values,(get,frame)=>{
  const gauge=get('depth gauge'),scope=get('echo display'),tx=get('acoustic centre')
  const terrain=get('terrain surface'),bed=world(get('reflection point')),surface=world(gauge).y
  near(surface-bed.y,depth*.0255)
  near(world(tx).y-bed.y,range*.0255)
  near(bounds(tx).min.y,world(tx).y)
  near(bounds(tx).max.y,surface-.189*.52)
  const layers=rows(terrain,'Box').map(r=>r.b).sort((a,b)=>a.min.y-b.min.y)
  near(layers.at(-1).max.y,bed.y)
  for(let j=1;j<layers.length;j++)near(layers[j].min.y,layers[j-1].max.y)
  near(layers[0].min.y,.008)
  near(bounds(gauge).min.y,.008)
  const feet=scope.children.filter(o=>o.isGroup&&o.position.y< -1.4)
  assert.equal(feet.length,2)
  for(const foot of feet){
   near(bounds(foot).min.y,.008)
   assert(bounds(foot).max.z<3.425)
   near(new T.Vector3(0,1,0).transformDirection(foot.matrixWorld).y,1)
  }
  const sweep=scope.children.find(o=>o.isGroup&&o.position.y===.35)
  const down=get('downward pulse'),up=get('upward pulse')
  const plant=get('water bubbles').parent.children.find(o=>o.isInstancedMesh&&o.count===144)
  const initial=plant.instanceMatrix.array.slice()
  for(const f of [0,.001,.23,.4999,.5,.5001,.85,.9999,1,1.01,.32,0]){
   frame(ms*f/46)
   near(sweep.position.x,3.59*(.074+ms*f*.853/240-.5))
   assert.equal(down.visible,f<.5)
   assert.equal(up.visible,f>=.5&&f<1)
   const active=f<.5?down:up
   const pos=world(active)
   near(pos.x,bed.x);near(pos.z,bed.z)
   near(pos.y,bed.y+range*.0255*Math.min(1,Math.abs(1-2*f)))
   const pulse=bounds(active)
   assert(pulse.min.y>bed.y&&pulse.max.y<world(tx).y)
  }
  assert.deepEqual(plant.instanceMatrix.array,initial)
 })
}
console.log('landscape-shadow / landscape-sonar',{scenes,frames,sonarReadings:states})
