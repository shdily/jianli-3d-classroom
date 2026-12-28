// Run with node tests/life.mjs. Independent data, interaction and geometry checks.
import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,sources} from '../src/courses.js'
import {rootParts,earParts,ionNames,isoNames,diversityIndex,pressureAt} from '../src/life.js'
import {lifeModels} from '../src/life-models.js'
import {lifeMissions} from '../src/life-missions.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'

const answers={stomata:[[0]],root:[[4]],ear:[[4]],elbow:[[60]],mixture:[[8]],solute:[[20,80]],isotopes:[[9]],ions:[[12]],ecosystem:[[20,15]],carbon:[[2]],diversity:[[4,4]],boyle:[[2]]}
const quiz={stomata:1,root:0,ear:2,elbow:1,mixture:0,solute:1,isotopes:2,ions:0,ecosystem:2,carbon:0,diversity:1,boyle:1}
const keys=Object.keys(answers).sort()
assert.deepEqual(Object.keys(lifeModels).sort(),keys)
assert.deepEqual(Object.keys(lifeMissions).sort(),keys)
assert.equal(rootParts.join('-'),'根冠-分生区-伸长区-成熟区')
assert.equal(earParts.join('-'),'外耳道-鼓膜-听小骨-耳蜗-听神经')
assert.equal(ionNames.join(' '),'O²⁻ F⁻ Ne Na⁺ Mg²⁺')
assert.equal(isoNames.join(' '),'¹⁶O ¹⁷O ¹⁸O')
const near=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y)
function checkReading(s,n,end=''){
 const last=end?s.slice(0,-end.length):s
 const m=last.match(/([=≈]) ([0-9.]+)$/)
 assert.ok(m&&s.endsWith(end),s)
 near(+m[2],n,.0050001)
 assert.equal(m[1],Math.abs(+m[2]-n)<1e-8?'=':'≈')
}
const legal=(p,num)=>assert.ok(p&&num>=p.min&&num<=p.max&&Number.isInteger((num-p.min)/p.step))
const vec=o=>o.getWorldPosition(new T.Vector3())
function geometry(id,[a,b],k,s){
 const get=name=>k.root.getObjectByName(name)
 const count=name=>k.root.getObjectsByProperty('name',name).length
 const label=k.labels.map(l=>l.text).join('|')
 const hit=(n,x,y)=>k.controls.get(n).project(x,y)
 if(id==='stomata'){
  const [left,right]=k.root.getObjectsByProperty('name','guard')
  // The closest pair at mid-length marks the aperture.
  for(const o of [left,right]){
   const points=o.geometry.attributes.position
   let gap=Infinity
   for(let i=0;i<points.count;i++)if(Math.abs(points.getY(i))<1e-7)gap=Math.min(gap,Math.abs(points.getX(i)))
   near(gap,.178*a)
   assert.equal(hit(o,.605+.1295*a,0)[0],a)
  }
  assert.equal(k.labels.length,a&&s>=2?4:2)
 }else if(id==='root'||id==='ear'){
  const entries=[...k.controls.values()]
  const parts=id==='root'?rootParts:earParts
  assert.equal(entries.length,parts.length)
  assert.deepEqual(entries.map(entry=>entry.value),parts.map((_,j)=>j+1))
  assert.ok(label.includes(parts[a-1]))
 }else if(id==='elbow'){
  const wrist=get('wrist'),joint=vec(get('forearm')),w=vec(wrist),axis=w.clone().sub(joint)
  near(axis.length(),2.38)
  near(axis.angleTo(new T.Vector3(-1,0,0))*180/Math.PI,180-a)
  assert.equal(hit(wrist,w.x,w.y)[0],a)
 }else if(id==='mixture'){
  assert.equal(count('N₂'),a);assert.equal(count('O₂'),10-a)
  for(const [o,e] of k.controls){
   assert.equal(o.name,e.value<=a?'N₂':'O₂')
   assert.equal(o.children.length,2)
   near(vec(o.children[0]).distanceTo(vec(o.children[1])),.49)
   near(o.children.reduce((d,node)=>d+node.geometry.parameters.radius,0),.49)
  }
 }else if(id==='solute'){
  near(get('solute').userData.massAngle/(2*Math.PI),a/(a+b))
  near(get('solvent').userData.massAngle/(2*Math.PI),b/(a+b))
  const bars=k.root.children.filter(o=>o.isInstancedMesh).map(o=>o.count)
  assert.deepEqual(bars,[a/5,b/5])
  for(const [node,action] of k.controls){
   const result=action.project(...vec(node).toArray()),i=Object.keys(result)[0]
   assert.equal(result[i],[a,b][i])
  }
 }else if(id==='isotopes'){
  assert.equal(count('proton'),8);assert.equal(count('neutron'),a)
  assert.ok(label.includes(isoNames[a-8]))
  const particles=get('proton').parent.children.filter(o=>o.name==='proton'||o.name==='neutron')
  for(const [i,p] of particles.entries())for(const q of particles.slice(i+1)){
   assert.ok(p.position.distanceTo(q.position)>p.geometry.parameters.radius+q.geometry.parameters.radius)
  }
 }else if(id==='ions'){
  assert.equal(count('proton'),a);assert.equal(count('electron'),10)
  assert.ok(label.includes(ionNames[a-8]))
  assert.equal(k.root.children.find(o=>o.isInstancedMesh).count,Math.min(a,10))
 }else if(id==='ecosystem'){
  assert.ok(label.includes('生产者 10000 kJ')&&label.includes('初级消费者 '+100*a+' kJ')&&label.includes('次级消费者 '+a*b+' kJ'))
  assert.equal(get('larva-feet').count,12)
  assert.equal(count('bird-foot'),2)
  for(const feet of [get('larva-feet'),get('bird-foot')]){
   const floor=feet.parent.children[1],bounds=new T.Box3().setFromObject(feet)
   near(bounds.min.y,vec(floor).y+floor.geometry.parameters.height/2)
  }
  for(const index of [0,1]){
   const opts=[...k.controls.values()].filter(entry=>entry.index===index).map(entry=>entry.value)
   assert.deepEqual(opts,[5,10,15,20])
  }
 }else if(id==='carbon'){
  const origin=vec(get('focus-carbon'))
  const bonds=k.root.getObjectsByProperty('name','near-carbon').map(o=>vec(o).sub(origin))
  const n=a===1?4:3,len=a===1?1.326:.894
  assert.equal(bonds.length,n);assert.equal(count('focus-bond'),n)
  for(const [i,v] of bonds.entries()){
   near(v.length(),len)
   if(a===2)near(v.y,0)
   for(const u of bonds.slice(i+1))near(u.dot(v)/len**2,-1/(n-1))
  }
  // Every drawn segment joins two carbons at the correct bond length.
  const sites=['near-carbon','focus-carbon','outer-carbon'].flatMap(name=>k.root.getObjectsByProperty('name',name))
  for(const kind of ['focus-bond','bond'])for(const line of k.root.getObjectsByProperty('name',kind)){
   near(line.geometry.parameters.height,len)
   const endpoints=[-1,1].map(dir=>line.localToWorld(new T.Vector3(0,len*dir/2,0)))
   const pair=endpoints.map(p=>sites.find(o=>vec(o).distanceTo(p)<1e-6))
   assert.ok(pair[0]&&pair[1])
   assert.equal(pair[0].userData.layer,pair[1].userData.layer)
  }
  assert.equal([...k.controls.values()][0].value,3-a)
 }else if(id==='diversity'){
  for(const [j,n] of [a,b,4].entries())assert.equal(count('fish-'+j),n)
  assert.equal(count('gravel'),3)
  for(const gravel of k.root.getObjectsByProperty('name','gravel')){
   const p=new T.Vector3(),matrix=new T.Matrix4()
   for(let i=0;i<gravel.count;i++){
    gravel.getMatrixAt(i,matrix);p.setFromMatrixPosition(matrix)
    assert.ok(Math.abs(p.x)+.096<2.121/2&&Math.abs(p.z)+.081<.915/2)
    near(p.y-.08,-1.228+.113/2)
   }
  }
  checkReading(k.labels[3].text,diversityIndex(a,b))
 }else if(id==='boyle'){
  const piston=get('piston'),plot=get('plot')
  near(piston.position.y,.477*a)
  const wall=piston.parent.children.find(o=>o.geometry?.parameters?.openEnded)
  for(const o of piston.children.filter(node=>node.isMesh)){
   const p=o.geometry.parameters
   const radius=p.radius?p.radius+p.tube:Math.max(p.radiusTop,p.radiusBottom)
   assert.ok(radius<wall.geometry.parameters.radiusTop,'piston clearance')
  }
  near((plot.position.x-.082)/.49,a)
  near((plot.position.y+1.387)/.00955,300/a)
  assert.equal(hit(plot,plot.position.x,0)[0],a)
  assert.equal(hit(piston,0,vec(piston).y+.074)[0],a)
  checkReading(k.labels[3].text,300/a,' kPa')
 }
}
let cases=0,scenes=0
for(const id of keys){
 const l=catalog.find(o=>o.id===id),m=lifeMissions[id]
 assert.ok(l?.limit&&sources[l.ref]?.[1]?.startsWith('https://')&&l.quiz[3],id)
 assert.equal(l.quiz[2],quiz[id]);assert.ok(l.quiz[1][quiz[id]])
 assert.ok(m.prompt&&m.hint&&m.why)
 assert.equal(m.test(l.params.map(p=>p.value)),false,id+' default passes')
 const pass=[]
 const vectors=l.params.reduce((prior,p)=>prior.flatMap(v=>Array.from({length:1+(p.max-p.min)/p.step},(_,j)=>Object.freeze([...v,p.min+j*p.step]))),[[]])
 for(const v of vectors){
  cases++
  assert.equal(typeof m.test(v),'boolean')
  if(m.test(v))pass.push(v)
  const [a,b]=v,c=l.build(v)
  assert.ok(!/undefined|NaN|Infinity/.test(JSON.stringify(c)))
  assert.ok(c.question&&c.steps.length===4&&c.steps.every(q=>q.title&&q.body&&q.formula))
  const f=c.steps.map(q=>q.formula)
  if(id==='stomata')assert.ok(f[1].includes('第 '+a+' 档'))
  if(id==='root')assert.ok(f[3].includes('当前选中'+rootParts[a-1]))
  if(id==='ear')assert.ok(f[3].includes(earParts[a-1]))
  if(id==='elbow')assert.ok(f[3].endsWith('= '+(180-a)+'°'))
  if(id==='mixture')assert.equal(f[3],a===0||a===10?'当前为纯净物':'当前为混合物')
  if(id==='solute')checkReading(f[2],100*a/(a+b),'%')
  if(id==='isotopes')assert.equal(f[3],isoNames[a-8]+' · 氧-'+(8+a))
  if(id==='ions')assert.equal(f[2],a+' − 10 = '+(a-10))
  if(id==='ecosystem')assert.ok(f[2].endsWith('= '+a*b+' kJ')&&f[3].endsWith(' '+a*b/100+'%'))
  if(id==='carbon')assert.ok(f[3].includes(a===1?'4 个，不共面':'3 个，共面'))
  if(id==='diversity'){
   const probabilities=[a,b,4].map(n=>n/(a+b+4)),D=probabilities.reduce((sum,p)=>sum+p*p,0)
   near(diversityIndex(a,b)*D,1)
   assert.ok(D>=1/3&&D<1)
   checkReading(f[2],1/D)
  }
  if(id==='boyle'){near(pressureAt(a)*a,300);checkReading(f[2],300/a,' kPa')}
  for(let step=0;step<4;step++){
   const k=makeKit(),task=id+' '+v+' #'+step
   k.glow=(p,c,r,parent)=>k.group(p,parent)
   lifeModels[id](k,v,step)
   assert.ok(k.ticks.length&&k.controls.size,task)
   assert.ok(k.labels.length>=2&&k.labels.length<=4,task)
   assert.ok(k.labels.every(q=>q.text&&!/undefined|NaN|Infinity/.test(q.text)))
   for(const param of k.controls.values()){
    if(param.project){
     for(const x of [-10,0,10])for(const y of [-10,0,10])for(const [index,val] of Object.entries(param.project(x,y)))legal(l.params[index],val)
    }else legal(l.params[param.index],param.value)
   }
   const n=k.root.children.length,seen=new Set()
   k.root.traverse(o=>{
    if(!o.geometry||seen.has(o.geometry))return
    seen.add(o.geometry)
    for(const key of ['position','normal']){
     const attr=o.geometry.attributes[key]
     if(attr)for(const x of attr.array)if(!Number.isFinite(x))assert.fail(task+' invalid '+key)
    }
   })
   for(const t of [0,.37,1]){
    k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true)
    k.root.traverse(o=>{
     assert.ok(o.matrixWorld.elements.every(Number.isFinite),task+' invalid transform')
     if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite))
    })
    if(t===0){
     geometry(id,v,k,step)
     const pieces=studyParts(k,l)
     assert.ok(pieces.length>=2&&pieces.every(p=>p.note&&p.name&&p.nodes.length),task+' missing part description')
    }
    if(id==='isotopes')near(k.root.getObjectByName('proton').parent.rotation.y,(step+t)*Math.PI/2)
    if(id==='boyle'){
     const gas=k.root.getObjectByName('gas')
     assert.equal(gas.count,48)
     for(let i=0;i<gas.count;i++){
      const matrix=new T.Matrix4()
      gas.getMatrixAt(i,matrix);const p=new T.Vector3().setFromMatrixPosition(matrix)
      assert.ok(Math.hypot(p.x,p.z)<=1.076-.054&&p.y>=.054&&p.y<=.477*a-.054,task+' escaped piston')
     }
    }
    assert.equal(k.root.children.length,n,task+' rebuilt while playing')
    const box=new T.Box3().setFromObject(k.root)
    assert.ok(box.min.x> -4.1&&box.max.x<4.1&&box.min.y> -2.46&&box.max.y<2.47,task+' '+JSON.stringify(box))
   }
   dispose(k.root);scenes++
  }
 }
 assert.deepEqual(pass,answers[id],id+' reachable unique answer')
}
console.log('生命与物质课程通过，'+keys.length+' 课、'+cases+' 组全参数输入、'+scenes+' 个三维场景，全部任务有唯一解且默认未通过。')

