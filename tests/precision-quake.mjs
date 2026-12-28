import assert from 'node:assert/strict'
import {Matrix4,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {quake} from '../src/landscape-quake.js'

const v=(...x)=>new Vector3(...x)
const pos=o=>o.getWorldPosition(v())
const near=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<eps,a+' ≠ '+b)
const stations=[[-14,8],[14,8],[0,-10]]
const instances=g=>g.children.filter(o=>o.isInstancedMesh).flatMap(o=>Array.from({length:o.count},(_,i)=>{
 const m=new Matrix4()
 o.getMatrixAt(i,m)
 return {m,p:v().setFromMatrixPosition(m),size:v().setFromMatrixScale(m),shape:o.geometry}
}))
const local=(o,y)=>v(0,y,0).applyMatrix4(o.m)
const within=(p,o)=>Math.max(...p.clone().applyMatrix4(o.m.clone().invert()).toArray().map(Math.abs))<.5
let scenes=0,frames=0,sections=0,maxError=0,margin=Infinity

function checkStand(screen){
 const members=instances(screen)
 const arms=members.filter(q=>q.shape.type==='CylinderGeometry'&&q.size.y>.1)
 assert.equal(arms.length,2)
 for(const arm of arms){
  const foot=members.find(q=>q.p.x*arm.p.x>0&&q.size.x>.3&&q.size.x<.4)
  const seat=members.find(q=>q.p.x*arm.p.x>0&&q.size.x>.2&&q.size.x<.3)
  assert(within(local(arm,-.5),foot)&&within(local(arm,.5),seat))
  const backing=members.find(q=>q.p.length()<1e-6)
  near(seat.p.z+seat.size.z/2,-backing.size.z/2,.001)
  // The pads have different inclinations. The whole lower rim must land
  // on the foot, and the upper one on the underside of the tilted seat.
  const {position,normal}=arm.shape.attributes
  const toFoot=foot.m.clone().invert().multiply(arm.m)
  const toSeat=seat.m.clone().invert().multiply(arm.m)
  for(let j=0;j<position.count;j++){
   const upper=position.getY(j)>0,transform=upper?toSeat:toFoot
   const q=v().fromBufferAttribute(position,j).applyMatrix4(transform)
   near(q.y,upper?-.5:.5)
   assert(Math.max(Math.abs(q.x),Math.abs(q.z))<.5,'斜撑端面超出支座')
   if(Math.abs(normal.getY(j))>.5){
    const n=v().fromBufferAttribute(normal,j).transformDirection(transform.clone().invert().transpose())
    near(n.y,upper?1:-1)
   }
  }
  // Test the actual tilted instance rather than the enclosing batch box.
  const vertices=foot.shape.attributes.position
  for(let j=0;j<vertices.count;j++){
   const p=screen.localToWorld(v().fromBufferAttribute(vertices,j).applyMatrix4(foot.m))
   assert(p.z>3.863&&p.z<4.2465)
   if(p.y>.04)continue
   const ray=new Raycaster(v(p.x,.15,p.z),v(0,-1,0))
   const deck=ray.intersectObjects(screen.parent.children.filter(o=>o.isInstancedMesh),false)[0]
   assert(deck&&deck.point.y>=p.y&&deck.point.y-p.y<.003)
  }
 }
}
function checkStation(g){
 const parts=instances(g),rods=parts.filter(o=>o.shape.type==='CylinderGeometry')
 const base=rods.find(o=>o.size.x>.4)
 const cabinet=parts.find(o=>o.size.x>.54&&o.size.x<.56)
 const roof=parts.find(o=>o.size.x>.58&&o.size.x<.6)
 near(base.p.y-base.size.y/2,0)
 near(base.p.y+base.size.y/2,cabinet.p.y-cabinet.size.y/2)
 near(cabinet.p.y+cabinet.size.y/2,roof.p.y-roof.size.y/2)
 const legs=rods.filter(o=>Math.abs(o.size.x-.018)<1e-6)
 const supports=rods.filter(o=>Math.abs(o.size.x-.014)<1e-6)
 assert.equal(legs.length,4)
 assert.equal(supports.length,4)
 for(const leg of legs){
  assert(parts.some(o=>o.size.x>.08&&o.size.x<.09&&within(local(leg,-.5),o)))
  near(local(leg,.5).distanceTo(v(0,.995,0)),0)
  assert(supports.some(q=>local(q,.5).distanceTo(leg.p)<1e-6))
 }
 const bulbs=g.children.filter(c=>c.isGroup&&c.children.some(o=>o.geometry?.type==='TorusGeometry'))
 assert.equal(bulbs.length,2)
 for(const bulb of bulbs){
  const [{size,shape}]=instances(bulb),tube=shape.parameters.tube*size.x
  const gap=size.x-tube-Math.hypot(cabinet.size.x,cabinet.size.z)/2
  margin=Math.min(margin,gap)
  assert(gap>.02&&size.x+tube<base.size.x)
  near(bulb.position.y-tube,base.size.y,.001)
 }
 return bulbs
}
function checkMap(map,epic,targets){
 const tube=map.children.find(o=>o.geometry?.attributes.color)
 const p=tube.geometry.attributes.position
 const arcs=targets.map(()=>[])
 for(let j=0;j<p.count;j+=6){
  const center=v().fromBufferAttribute(p,j).lerp(v().fromBufferAttribute(p,j+3),.5)
  const i=Math.round((center.y-.04)/.005),target=targets[i]
  near(center.y,.04+.005*i)
  const distance=q=>Math.hypot(q.x-target.x,q.z-target.z)
  maxError=Math.max(maxError,Math.abs(distance(center)-distance(epic)))
  assert(Math.abs(center.x)<=5.464001&&Math.abs(center.z)<=3.792001)
  arcs[i].push(center)
  sections++
 }
 for(const arc of arcs){
  assert(arc.some(c=>Math.hypot(c.x-epic.x,c.z-epic.z)<1e-6))
  const atCut=q=>Math.min(5.464-Math.abs(q.x),3.792-Math.abs(q.z))<1e-6
  for(const [j,a] of arc.entries()){
   const b=arc[(j+1)%arc.length]
   if(a.distanceTo(b)>.118)assert(atCut(a)&&atCut(b),'断口必须落在地图裁切线上')
  }
 }
}
function check(values){
 const k=makeKit(),model=quake.build(k,values)
 const [east,north,depth,index]=values,get=name=>k.root.getObjectByName(name)
 const source=get('hypocentre'),epic=get('epicentre'),chart=get('lag chart'),readout=get('selected gap')
 const clock=chart.children.find(o=>o.isGroup&&Math.abs(o.position.z-.18)<1e-6)
 const receivers=stations.map((_,i)=>get('receiver '+'ABC'[i]))
 const fronts=source.parent.children.filter(o=>o.isGroup&&o!==source)
 const tick=(t,view)=>{
  model.setView(view)
  model.update(t)
  k.root.updateMatrixWorld(true)
  frames++
  assert.equal(source.parent.visible,view===2)
  assert.equal(get('layered section').visible,view!==2)
  assert.equal(chart.visible,view===0||view===3)
  assert.equal(readout.visible,chart.visible)
  near(clock.position.x,5.049*(.091*(t%9)-.39))
 }
 try{
  scenes++
  tick(0,0)
  checkStand(chart)
  checkStand(readout)
  checkMap(epic.parent,epic.position,receivers.map(o=>o.position))
  assert.equal(fronts.length,6)
  near(source.position.distanceTo(v(.167*east,-.167*depth,-.167*north)),0)
  for(const [i,[x,y]] of stations.entries()){
   const receiver=receivers[i],lights=checkStation(receiver)
   assert.deepEqual(k.controls.get(receiver),{index:3,value:i})
   near(receiver.position.distanceTo(v(x*.167,0,-y*.167)),0)
   const km=Math.hypot(east-x,north-y,depth)
   if(i===index){
    const [difference,p,s,r]=quake.measure(values)
    near(p.value,km/6);near(s.value,km/4);near(difference.value,km/12)
    near(r.value,Math.hypot(east-x,north-y))
   }
   for(const [j,speed] of [6,4].entries()){
    const eta=km/speed,wave=fronts[2*i+j],bulb=lights[j]
    for(const u of [0,.5,.99999,1]){
     tick(eta*u,2)
     near(pos(wave).distanceTo(pos(source).lerp(pos(receiver),u)),0)
     assert.equal(wave.visible,u<1)
     assert.equal(bulb.visible,u===1)
    }
    tick(eta+.469,0);assert(bulb.visible)
    tick(eta+.47,3);assert(!bulb.visible)
    tick(eta+9,2);assert(bulb.visible&&!wave.visible)
    tick(9,1);assert(!bulb.visible&&wave.visible)
    near(pos(wave).distanceTo(pos(source)),0)
   }
  }
  tick(0,0)
  assert(fronts.every(o=>o.visible&&pos(o).distanceTo(pos(source))<1e-6))
 }finally{dispose(k.root)}
}
for(let x=-6;x<=6;x+=2)for(let y=-6;y<=6;y+=2)check([x,y,4+2*(scenes%5),scenes%3])
for(const x of [-6,6])for(const y of [-6,6])for(const depth of [4,12])for(const i of [0,1,2])check([x,y,depth,i])
assert(maxError<1e-6)
console.log({scenes,frames,sections,maxError,margin})
