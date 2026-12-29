import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {buildDrive,parts} from '../src/drive-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {enumerate} from '../src/parts.js'

const V=(...p)=>new Vector3(...p),stats={}
function record(name,v,min=-2e-7,max=2e-7){
 const row=stats[name]??={n:0,min:Infinity,max:-Infinity}
 row.n++
 row.min=Math.min(v,row.min)
 row.max=Math.max(v,row.max)
 assert(v>=min&&v<=max,name+' '+v)
}
function instance(o,i){
 const m=new Matrix4()
 o.getMatrixAt(i,m)
 return m.premultiply(o.matrixWorld)
}
function distance(ray,part){
 const hit=ray.intersectObject(part,false)[0]
 assert(hit,'未命中 '+(part.name||part.userData.part))
 return hit.distance
}
function withdraw(root,part,detail,dx){
 const start=new Box3().setFromObject(detail,true).getCenter(V())
 part.position.x+=dx
 root.updateMatrixWorld(true)
 const now=new Box3().setFromObject(detail,true).getCenter(V())
 record('withdrawal',now.distanceTo(start.add(V(dx,0,0))))
 part.position.x-=dx
 root.updateMatrixWorld(true)
}
function flange(front,ribs){
 const dir=V(-1,0,0)
 assert.equal(ribs.count,8)
 for(let i=0;i<ribs.count;i++){
  const start=V(.004,.011,.006).applyMatrix4(instance(ribs,i))
  const ray=new Raycaster(start,dir)
  record('flange ribs',distance(ray,front)-distance(ray,ribs))
 }
}
function stripe(shaft,mark){
 const mid=new Box3().setFromBufferAttribute(mark.geometry.attributes.position).getCenter(V())
 for(const angle of [-.155,-.089,-.013,.013,.089,.155]){
  const dir=V(0,Math.cos(angle),Math.sin(angle)).transformDirection(shaft.matrixWorld)
  const start=shaft.localToWorld(V(mid.x,0,0)).addScaledVector(dir,.09)
  const ray=new Raycaster(start,dir)
  record('shaft paint',distance(ray,mark)-distance(ray,shaft))
 }
}
// The rolling surface has more facets than the shaft fit. Weld coincident
// positions across its sharp bevels and check both orientations of every edge.
function closedRace(mesh){
 const {index,attributes:{position}}=mesh.geometry,edges=new Map()
 const key=Array.from({length:position.count},(_,i)=>V().fromBufferAttribute(position,i).toArray().join(','))
 for(let i=0;i<index.count;i++){
  const a=key[index.getX(i)],b=key[index.getX(i%3===2?i-2:i+1)]
  assert.notEqual(a,b)
  const id=a<b?a+'/'+b:b+'/'+a
  const pair=edges.get(id)??[0,0]
  pair[a<b?0:1]++
  edges.set(id,pair)
 }
 for(const pair of edges.values())assert.deepEqual(pair,[1,1])
}
function bearings(balls,inner,outer){
 const p=balls.geometry.attributes.position
 // Sphere poles rotate with their own instanced frame. Probe each actual
 // running face along the two centre-to-pole rays, not its ideal radius.
 for(let i=0;i<balls.count;i++){
  const m=instance(balls,i),center=V().setFromMatrixPosition(m)
  for(const [target,j,key] of [[inner,p.count-1,'inner race'],[outer,0,'outer race']]){
   const pole=V().fromBufferAttribute(p,j).applyMatrix4(m)
   const ray=new Raycaster(center,pole.clone().sub(center).normalize())
   record(key,distance(ray,target)-center.distanceTo(pole),-1e-7,.000015)
  }
 }
}
function airGap(shoes,bands){
 const x=V().setFromMatrixPosition(instance(bands,2)).x
 for(let i=0;i<shoes.count;i++){
  const m=instance(shoes,i),dir=V(0,1,.023).transformDirection(m)
  const start=V().setFromMatrixPosition(m).setX(x).addScaledVector(dir,.68)
  const out=distance(new Raycaster(start,dir),shoes)
  const inward=distance(new Raycaster(start,dir.clone().negate()),bands)
  record('rotor gap',out+inward,.028,.03)
 }
}
for(const ratio of [2,3,4]){
 const k=makeKit(),{root}=k
 try{
  const engine=buildDrive(k,[3000,ratio],0,true)
  root.updateMatrixWorld(true)
  const {list}=enumerate(root,parts)
  assert.equal(list.length,252)
  const items=name=>[...new Set(list.filter(p=>p.name===name).map(p=>p.node))]
  const [front]=items('齿轮连接法兰'),ribs=root.getObjectByName('前部法兰筋')
  const shafts=items('半轴轴杆'),marks=root.getObjectsByProperty('name','半轴转动标记')
  const rows=items('轴承钢球'),inner=items('轴承内圈'),outer=items('轴承外圈')
  const shoes=root.getObjectByName('定子齿靴'),bands=root.getObjectByName('转子束环亮边')
  for(const race of [...inner,...outer])closedRace(race)
  assert.equal(rows.length,2)
  assert.equal(marks.length,2)
  assert.equal(shafts.length,2)
  let calls=0,faces=0
  root.traverseVisible(o=>{
   if(!o.isMesh)return
   calls+=Array.isArray(o.material)?o.geometry.groups.length:1
   faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count??1)/3
  })
  assert(calls<=193&&faces<295760)
  console.log({ratio,calls,faces})
  for(const t of [...Array.from({length:20},(_,i)=>i*.0067),.34,1.796,3.112,0]){
   engine.split(Math.sin(t*11)**2)
   engine.advanceAt(t)
   root.updateMatrixWorld(true)
   flange(front,ribs)
   airGap(shoes,bands)
   for(let i=0;i<2;i++){
    stripe(shafts[i],marks[i])
    bearings(rows[i],inner[i],outer[i])
   }
   if(t===.34||t===0){
    withdraw(root,front,ribs,.15)
    shafts.forEach((shaft,i)=>withdraw(root,shaft,marks[i],i?.15:-.15))
   }
  }
 }finally{dispose(root)}
}
console.table(stats)
