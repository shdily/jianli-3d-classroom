import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/elastic.js'
import {investigations} from '../src/free/elastic-lessons.js'
import {dispose} from '../src/primitives.js'

const cm=.046,loads=[0,1,2,3,4,5,6,8,10,12],tol=2e-6
const near=(a,b,t=tol)=>assert(Math.abs(a-b)<=t,a+' ≠ '+b)
const point=o=>new T.Vector3().setFromMatrixPosition(o.matrixWorld)
const bounds=o=>new T.Box3().setFromObject(o,true)
const rounded=v=>Math.round(v*1000)/1000
const layouts=new Map(),remember=v=>layouts.set(v.join(','),v)
let measurements=0,blocked=0,incomplete=0,poses=0

// Solve the individual forces first and compute the work separately for
// each coil. Do not infer either from the kit's effective stiffness.
function expected([mode,a,b,l]){
 const F=loads[l],A=a*25,B=mode>1?b*25:0
 if(!mode||!A||(mode>1&&!B))return null
 const u=mode===3?A/(A+B):1
 const v=mode===3?B/(A+B):mode===2?1:0
 const limit=Math.min(12,.16*A/u,v?.16*B/v:Infinity)
 const K=1/(u/A+(mode===2?1/B:0))
 const dx=F*u/A,dy=v?F*v/B:0
 const x=dx+(mode===2?dy:0)
 const energy=500*(A*dx*dx+B*dy*dy)
 return {F,A,B,K,dx,dy,x,energy,limit,over:Math.max(dx,dy)>.16+1e-10}
}
for(let m=0;m<4;m++)for(let a=0;a<5;a++)for(let b=0;b<5;b++)for(let l=0;l<10;l++){
 const values=[m,a,b,l],q=expected(values)
 const result=lab.solve(values),r=result.readings.map(pair=>pair[1])
 assert.doesNotMatch(JSON.stringify(result),/NaN|Infinity|undefined/)
 if(!q){
  incomplete++
  assert.deepEqual(r,['—','—','—','—'])
  assert.match(result.headline,/等待|缺少/)
  if(l===9&&a%3===0&&b%3===0)remember(values)
  continue
 }
 if(m===1)assert.deepEqual(result,lab.solve([m,a,0,l]))
 assert.equal(r[0],rounded(q.K)+' N/m')
 assert.equal(r[3],rounded(q.limit)+' N')
 if(q.over){
  blocked++
  assert.match(result.headline,/未加载/)
  assert.deepEqual(r.slice(1,3),['—','—'])
 }else{
  measurements++
  assert.equal(r[1],rounded(100*q.x)+' cm')
  assert.equal(r[2],rounded(q.energy)+' mJ')
  assert(result.detail.includes('甲簧受力 '+rounded(q.A*q.dx)+' N'))
  if(q.B)assert(result.detail.includes('乙簧受力 '+rounded(q.B*q.dy)+' N'))
 }
 if((m!==1||!b)&&(q.F===q.limit||loads[l-1]===q.limit))remember(values)
}
assert.equal(measurements+blocked+incomplete,1000)
// Read the inscriptions, not the solver: the second slot can be occupied
// without contributing to the force, including before assembly.
const inscriptions=[]
globalThis.document={createElement:()=>({getContext:()=>({fillText:t=>inscriptions.push(t)})})}
try{
 for(const mode of [0,1,2,3])for(const b of [0,2,4]){
  inscriptions.length=0
  const {root}=lab.create([mode,1,b,0])
  const choice=b?b*25+' N/m':'空位'
  const display=mode===1&&b?'备用':choice
  assert.deepEqual(inscriptions.filter(s=>s.startsWith('乙')),['乙 '+choice,'乙  '+display])
  assert.equal(!!root.getObjectByName('乙线圈'),mode>1&&!!b)
  dispose(root)
 }
}finally{delete globalThis.document}
for(const p of lab.presets)remember(p.values)
const checks={
 calibrate:[[4,40],[12,360]],zero:[[8,160],[16,320]],joint:[[24,360],[16,240]],
 balance:[[8,160],[4,80]],stiffness:[[16,320],[8,160]],work:[[8,160],[16,640]],
 share:[[18,270],[4,60]],identify:[[10,250],[4,100]],drive:[[12,720],[8,480]],
 protect:[[24,480],[null,null]]
}
assert.deepEqual(investigations.map(i=>i.id),Object.keys(checks).map(id=>'h-elastic-'+id))
for(const item of investigations){
 const {a,b,id,source}=item
 assert.equal(a.filter((n,i)=>b[i]!==n).length,1)
 for(const key of ['question','observe','explain','expected','limit'])assert(item[key].length>=15,id+' '+key)
 assert(source[0].length>10&&new URL(source[1]).protocol==='https:')
 for(const [i,values] of [a,b].entries()){
  remember(values)
  const pair=lab.solve(values).readings.slice(1,3).map(([,v])=>v==='—'?null:parseFloat(v))
  assert.deepEqual(pair,checks[id.slice('h-elastic-'.length)][i],id)
 }
}

function checkKeys(root){
 const camera=new T.PerspectiveCamera(30,1.6,.1,60)
 camera.position.set(4,3,12)
 camera.lookAt(0,0,0)
 camera.updateMatrixWorld()
 const ray=new T.Raycaster()
 for(const [i,{name}] of lab.slots.entries()){
  const p=root.getObjectByName(name).localToWorld(new T.Vector3(0,0,.09))
  ray.setFromCamera(p.project(camera),camera)
  let o=ray.intersectObjects(root.children,true)[0].object
  while(o&&o.userData.slot===undefined)o=o.parent
  assert.equal(o?.userData.slot,i,name)
 }
}

function checkCoil(coil,top,bottom,length){
 const extent=bounds(coil),hi=bounds(top),lo=bounds(bottom)
 near(extent.max.y,hi.min.y)
 near(extent.min.y,lo.max.y)
 near(extent.max.y-extent.min.y,length)
 for(const seat of [hi,lo]){
  assert(extent.min.x>seat.min.x&&extent.max.x<seat.max.x)
  assert(extent.min.z>seat.min.z&&extent.max.z<seat.max.z)
 }
 // The two flat end arcs and all intermediate turns must remain clear.
 // Compare the full sections at matching azimuths, including wire radius.
 const {position,normal}=coil.geometry.attributes
 const n=12,stride=48*n
 for(let i=0;i+stride<position.count-2;i+=n){
  let upper=Infinity,lower=-Infinity
  for(let j=0;j<n;j++){
   upper=Math.min(upper,position.getY(i+j))
   lower=Math.max(lower,position.getY(i+j+stride))
  }
  assert(upper-lower>.01,'相邻线圈未留间隙')
  near(Math.hypot(normal.getX(i+2),normal.getY(i+2),normal.getZ(i+2)),1)
 }
}
function checkSaddles(get,coil){
 const ray=new T.Raycaster(),p=coil.geometry.attributes.position
 const stride=12,last=(p.count-2)/stride-1
 for(const end of [0,1]){
  const saddle=get(coil.name[0]+(end?'下':'上')+'压片')
  const along=new T.Vector3(0,end?1:-1,0)
  const vertex=(row,k)=>new T.Vector3().fromBufferAttribute(p,
   (end?last-row:row)*stride+(end?3:9)+k).applyMatrix4(coil.matrixWorld)
  // Probe both load-bearing flats inside the throat at two positions
  // along the terminal turn. Bounds alone cannot reveal a loose clip.
  for(const side of [-1,1]){
   const face=row=>vertex(row,0).lerp(vertex(row,side),.5)
   for(const t of [.2,.8]){
    ray.set(face(1).lerp(face(2),t).addScaledVector(along,-.02),along)
    const hit=ray.intersectObject(saddle)[0]
    assert(hit,saddle.name+'未扣住线圈')
    near(hit.distance,.02)
   }
  }
 }
}
for(const values of layouts.values()){
 assert.equal(values.length,lab.slots.length)
 values.forEach((v,i)=>assert(lab.slots[i].options[v]))
 const [mode]=values,q=expected(values)
 const {root,update,duration}=lab.create(values)
 const get=name=>root.getObjectByName(name)
 update(0)
 root.updateMatrixWorld(true)
 checkKeys(root)
 const deck=bounds(get('底座')).max.y,beam=bounds(get('横梁')).min.y
 for(const name of ['分簧表壳','储能表壳']){
  near(bounds(get(name)).min.y,deck)
  near(bounds(get(name)).max.y,beam)
 }
 if(!q){
  assert.equal(duration,0)
  for(const key of ['甲线圈','乙线圈','牵引索','移动横板','加载点'])assert(!get(key))
  dispose(root)
  continue
 }
 const series=mode===2,parallel=mode===3
 const moving=!!(q.F&&!q.over)
 assert.equal(duration>0,moving)
 assert.equal(!!get('串联接片'),series)
 assert.equal(!!get('乙线圈'),!!q.B)
 assert.equal(!!get('乙上座'),parallel)
 assert.equal(!!get('储能面积'),moving)
 assert.equal(get('加载点').visible,!q.over)
 const ruler=bounds(get('伸长尺'))
 near(ruler.min.y,deck)
 near(ruler.max.y,beam)
 const zero=point(get('移动横板')).y
 near(zero,beam-.105-16*cm-(series?.112+16*cm:0)-.07)
 const marks=[0,16,32].map(i=>point(get('刻线'+i)).y)
 near(marks[0],zero)
 near(marks[0]-marks[1],16*cm)
 near(marks[1]-marks[2],16*cm)
 for(const t of moving?[-1,1,2,3.75,4,10,0]:[0,10]){
  update(t)
  root.updateMatrixWorld(true)
  poses++
  const p=moving?Math.max(0,Math.min(1,t/duration)):0
  const board=get('下座'),plate=bounds(board),tip=bounds(get('指针'))
  near(point(board).y,zero-q.x*p*100*cm)
  near((tip.min.y+tip.max.y)/2,point(board).y)
  const reading=(marks[0]-(tip.min.y+tip.max.y)/2)*32/(marks[0]-marks[2])
  near(reading,q.x*p*100)
  assert(tip.max.x>bounds(get('刻线0')).min.x&&tip.min.z>bounds(get('刻线0')).max.z)
  near(tip.min.x,plate.max.x)
  assert(tip.max.x>ruler.min.x&&tip.min.z>ruler.max.z&&plate.max.x<ruler.min.x)
  const A=get('甲线圈'),B=get('乙线圈')
  checkSaddles(get,A)
  if(B)checkSaddles(get,B)
  near(bounds(get('甲上座')).max.y,beam)
  checkCoil(A,get('甲上座'),series?get('串联接片'):board,(16+100*q.dx*p)*cm)
  if(B){
   checkCoil(B,series?get('串联接片'):get('乙上座'),board,(16+100*q.dy*p)*cm)
   if(parallel){
    near(bounds(get('乙上座')).max.y,beam)
    assert(bounds(A).max.x<bounds(B).min.x)
   }else near(point(B).x,point(A).x)
  }
  const wire=get('牵引索'),x=point(wire).x
  const torque=q.A*q.dx*(point(A).x-x)+(B?q.B*q.dy*(point(B).x-x):0)
  near(torque,0)
  for(const name of ['拉头','拉头锥套','导绳孔','收绳器'])near(point(get(name)).x,x)
  const cone=bounds(get('拉头锥套')),drive=bounds(get('收绳器')),bore=bounds(get('导绳孔'))
  near(plate.min.y,bounds(get('拉头')).max.y)
  near(cone.max.y,bounds(get('拉头')).min.y)
  near(bounds(wire).max.y,cone.min.y)
  near(bounds(wire).min.y,drive.max.y)
  near(drive.min.y,deck)
  near(drive.max.y,bore.min.y)
  assert(bore.max.y<cone.min.y&&wire.scale.y>0)
  const {points,segments}=get('导绳孔').geometry.parameters
  assert(Math.min(...points.map(p=>p.x))*Math.cos(Math.PI/segments)>wire.geometry.parameters.radiusTop)
  const dot=get('加载点').position
  near(dot.x/.038,100*q.x*p)
  near(dot.y/.128,q.F*p)
  assert.equal(get('加载曲线').visible,p>0)
  if(p){
   const area=bounds(get('储能面积')).getSize(new T.Vector3())
   near(area.x/.038,dot.x/.038,1e-5)
   near(area.y/.128,dot.y/.128,1e-5)
   near(area.x/.038*area.y/.128*5,q.energy*p*p,.001)
  }
 }
 dispose(root)
}
console.log('弹簧测力与储能通过',measurements,'组测量、',blocked,'组超程、',incomplete,'组未装配、',layouts.size,'套模型、',poses,'次接触与平衡校验、',investigations.length,'组单变量探究。')
