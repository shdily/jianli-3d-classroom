import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,sources} from '../src/courses.js'
import {molecules,masses,relativeMass,packing,bccRadius,torsionState} from '../src/biosphere.js'
import {biosphereMissions} from '../src/biosphere-missions.js'
import {biosphereModels} from '../src/biosphere-models.js'
import {makeKit,dispose} from '../src/primitives.js'

const answers={butterfly:3,bean:5,leaf:3,molarmass:2,chloroplast:3,sarcomere:2400,vsepr:5,isomers:2,membrane:3,ethane:60,bcc:350,octa:5}
const keys=Object.keys(answers).sort()
for(const map of [biosphereMissions,biosphereModels])assert.deepEqual(Object.keys(map).sort(),keys)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
const pos=o=>o.getWorldPosition(new T.Vector3())
const deg=x=>x*180/Math.PI
function verify(id,a,k){
 const all=n=>k.root.getObjectsByProperty('name',n),one=n=>k.root.getObjectByName(n)
 const labels=k.labels.map(q=>q.text).join(' ')
 const targets=[...new Set([...k.controls.values()].map(v=>v.value).filter(v=>v!==undefined))].sort((a,b)=>a-b)
 if(['butterfly','bean','leaf','chloroplast','membrane'].includes(id)){
  const n={butterfly:4,bean:5,leaf:4,chloroplast:4,membrane:3}[id]
  assert.deepEqual(targets,Array.from({length:n},(_,i)=>i+1))
 }
 if(id==='molarmass'){
  const [formula,,counts]=molecules[a-1]
  assert.equal(relativeMass(a),[18,17,16,44][a-1])
  assert.ok(labels.includes(formula))
  for(const [e,n] of Object.entries(counts)){
   assert.equal(all('atom-'+e).length,n)
   assert.equal(all('bar-'+e).length,n)
   near(new T.Box3().setFromObject(all('bar-'+e)[0]).getSize(new T.Vector3()).x,masses[e]*.081-.009)
  }
 }
 if(id==='chloroplast'){
  assert.ok(all('granum').length>=4)
  assert.ok(all('thylakoid').length>=20)
 }
 if(id==='sarcomere'){
  const z=all('Z-disc')
  assert.equal(z.length,2)
  near(pos(z[0]).distanceTo(pos(z[1])),a*.00231)
  for(const o of z)assert.equal(k.controls.get(o).project(o.position.x,0)[0],a)
  for(const o of all('thin'))near(o.geometry.parameters.height,2.31)
  for(const o of all('thick'))near(o.geometry.parameters.height,1.6*2.31)
  assert.ok(labels.includes('H 带 '+(a-2000)+' nm'))
 }
 if(id==='vsepr'){
  const p=pos(one('domain-center')),neighbors=all('domain').map(o=>pos(o).sub(p))
  assert.equal(neighbors.length,a)
  const angles=[]
  for(const [i,v] of neighbors.entries())for(const u of neighbors.slice(i+1))angles.push(Math.round(100*deg(v.angleTo(u)))/100)
  const expected=[[180],[120],[109.47],[90,120,180],[90,180]][a-2]
  assert.deepEqual([...new Set(angles)].sort((a,b)=>a-b),expected)
 }
 if(id==='isomers'){
  const carbons=all('pentane-C'),h=all('pentane-H'),bonds=all('pentane-link')
  assert.equal(carbons.length,5);assert.equal(h.length,12);assert.equal(bonds.length,4)
  const graph=carbons.map(()=>[])
  for(const bond of bonds){
   const [i,j]=bond.userData.vertices
   graph[i].push(j);graph[j].push(i)
   near(pos(carbons[i]).distanceTo(pos(carbons[j])),1.303)
  }
  const longest=(i,visited=[])=>1+Math.max(0,...graph[i].filter(j=>!visited.includes(j)).map(j=>longest(j,[...visited,i])))
  assert.equal(Math.max(...graph.map((_,i)=>longest(i))),6-a)
  assert.equal(Math.max(...graph.map(n=>n.length)),a+1)
  for(let i=0;i<5;i++){
   const n=[...graph[i].map(j=>carbons[j]),...h.filter(o=>o.userData.parent===i)].map(o=>pos(o).sub(pos(carbons[i])).normalize())
   assert.equal(n.length,4)
   for(const [index,v] of n.entries())for(const u of n.slice(index+1))near(u.dot(v),-1/3)
  }
 }
 if(id==='membrane'){
  const caps=one('polar-heads')
  const matrix=new T.Matrix4()
  assert.equal(one('water-H').count,2*one('water-O').count)
  for(const q of [0,1]){
   assert.equal(one('tail-links-'+q).count,caps.count*8)
   const points=one('tail-beads-'+q)
   assert.equal(points.count,caps.count*9)
   for(let j=0;j<caps.count;j++){
    caps.getMatrixAt(j,matrix)
    const y=matrix.elements[13]
    points.getMatrixAt(9*j,matrix);const start=matrix.elements[13]
    points.getMatrixAt(9*j+8,matrix);const end=matrix.elements[13]
    assert.ok((y-start)*y>0&&(start-end)*y>0)
   }
  }
 }
 if(id==='ethane'){
  const [f,b]=all('carbon').map(pos),axis=f.clone().sub(b).normalize()
  const angles=[]
  for(const name of ['front','rear']){
   const vectors=all(name+'-H').map(o=>pos(o).sub(name==='front'?f:b).normalize())
   assert.equal(vectors.length,3)
   for(const [j,v] of vectors.entries()){
    near(v.dot(axis),name==='front'?1/3:-1/3)
    for(const u of vectors.slice(j+1))near(u.dot(v),-1/3)
   }
   angles.push(vectors[0].projectOnPlane(axis))
  }
  near(deg(angles[0].angleTo(angles[1])),a)
  const end=one('rear-end'),point=pos(end)
  near(k.controls.get(end).project(point.x,point.y)[0],a)
  assert.equal(torsionState(a),a%120===0?'重叠式':a===60?'交叉式':'中间构象')
 }
 if(id==='bcc'){
  const center=one('center'),r=center.geometry.parameters.radius
  const corners=all('corner')
  assert.equal(corners.length,8)
  near(r/.00685,bccRadius(a))
  near(2*4*Math.PI*r**3/(3*(a*.00685)**3),packing)
  near(packing,.6801747615878316)
  for(const o of corners){
   near(pos(o).length(),2*r)
   const surf=o.children[0],v=surf.geometry.attributes.position
   for(let i=0;i<v.count;i++){
    const point=surf.localToWorld(new T.Vector3().fromBufferAttribute(v,i))
    assert.ok(Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))<=a*.00685/2+1e-7)
   }
  }
 }
 if(id==='octa'){
  const [u,v]=all('ligand-B').map(pos)
  assert.equal(all('ligand-A').length,4)
  near(deg(u.angleTo(v)),a===5?180:90)
  assert.deepEqual(targets,[1,2,3,4,5])
 }
}
let count=0,scenes=0
for(const id of keys){
 const l=catalog.find(c=>c.id===id),m=biosphereMissions[id]
 assert.ok(l?.limit&&l.quiz[3]&&l.quiz[1][l.quiz[2]]&&sources[l.ref]?.[1].startsWith('https://'))
 const [p]=l.params,valid=[],check=x=>assert.ok(x>=p.min&&x<=p.max&&Number.isInteger((x-p.min)/p.step),id+' invalid value '+x)
 assert.ok(m.why&&m.prompt&&m.hint)
 assert.equal(m.test([p.value]),false)
 for(let a=p.min;a<=p.max;a+=p.step){
  const v=Object.freeze([a]),c=l.build(v)
  assert.equal(typeof m.test(v),'boolean');if(m.test(v))valid.push(a)
  assert.ok(c.question&&c.steps.length===4&&c.steps.every(q=>q.formula&&q.body&&q.title))
  assert.ok(!/NaN|Infinity|undefined/.test(JSON.stringify(c)))
  count++
  for(let s=0;s<4;s++){
   const k=makeKit(),caseId=id+' '+a+' #'+s
   k.glow=(p,c,r,parent)=>k.group(p,parent)
   biosphereModels[id](k,v,s)
   assert.ok(k.labels.length>=2&&k.labels.length<=4&&k.controls.size&&k.ticks.length,caseId)
   for(const q of k.controls.values()){
    if(q.project){
     for(const x of [-9,0,9])for(const y of [-9,0,9])check(q.project(x,y)[0])
    }else{
     assert.equal(q.index,0)
     check(q.value)
    }
   }
   const n=k.root.children.length
   for(const t of [0,.425,1]){
    k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true)
    assert.equal(k.root.children.length,n)
    k.root.traverse(o=>{
     assert.ok(o.matrixWorld.elements.every(Number.isFinite))
     if(t===0&&o.geometry){
      const a=o.geometry.attributes.position.array
      for(const x of a)if(!Number.isFinite(x))assert.fail(caseId+' invalid geometry')
     }
     if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite))
    })
    const box=new T.Box3().setFromObject(k.root)
    assert.ok(box.min.x> -4.1&&box.max.x<4.1&&box.min.y> -2.46&&box.max.y<2.49,caseId+' '+JSON.stringify(box))
    if(t===0)verify(id,a,k)
   }
   dispose(k.root);scenes++
  }
 }
 assert.deepEqual(valid,[answers[id]],id+' reachable unique solution')
}
console.log('生物与化学扩展通过，'+keys.length+' 课、'+count+' 组全域输入、'+scenes+' 个三维场景，全部任务有唯一解且默认未通过。')

