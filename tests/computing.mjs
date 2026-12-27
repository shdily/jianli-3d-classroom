import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,sources,normalize} from '../src/courses.js'
import {bitsOf,rgbCode,output,contents,bubbleState,traversal,routes,work} from '../src/computing.js'
import {computingModels} from '../src/computing-models.js'
import {computingMissions} from '../src/computing-missions.js'
import {makeKit,dispose} from '../src/primitives.js'

// Literal answers are intentionally independent of the challenge predicates.
const answers={pixel:[0,3,3],binary:[21],logic:[1,1,3],stack:[3],bubble:[4],tree:[2,4],shortest:[2,4],growth:[5]}
const order=['1245367','4251637','4526731']
const rows=['51423','15423','14523','14253','14235','14235','12435','12345','12345','12345','12345']
const checks={pixel:1,binary:0,logic:2,stack:1,bubble:0,tree:1,shortest:2,growth:0}
const ids=Object.keys(answers)
assert.deepEqual(Object.keys(computingModels).sort(),ids.slice().sort())
assert.deepEqual(Object.keys(computingMissions).sort(),ids.slice().sort())
let inputCount=0,sceneCount=0
const seen=new Set()
for(const id of ids){
 const l=catalog.find(c=>c.id===id),m=computingMissions[id]
 assert.ok(l.limit&&l.subject==='信息科技'&&sources[l.ref][1].startsWith('https://'))
 assert.equal(l.quiz[2],checks[id])
 for(const key of ['prompt','why','hint'])assert.ok(m[key].length>10,id+' '+key)
 const inputs=l.params.reduce((a,p)=>a.flatMap(row=>Array.from({length:1+(p.max-p.min)/p.step},(_,i)=>row.concat(p.min+i*p.step))),[[]])
 const defaults=l.params.map(p=>p.value)
 assert.equal(m.test(defaults),false)
 assert.deepEqual(inputs.filter(m.test),[answers[id]])
 for(const v of inputs){
  const [a,b,g]=v, {question,steps}=l.build(v)
  assert.equal(steps.length,4)
  assert.ok(question.length>10&&!/NaN|undefined|Infinity/.test(JSON.stringify(steps)))
  inputCount++
  let out
  if(id==='pixel'){
   out=v.map(x=>[0,85,170,255][x]);assert.deepEqual(rgbCode(v),out)
   const code=steps[2].formula.replace(/\s/g,'')
   assert.equal(parseInt(code,2),16*a+4*b+g)
   seen.add(code)
  } else if(id==='binary'){
   assert.equal(bitsOf(a).join(''),a.toString(2).padStart(5,'0'))
   assert.ok(steps[2].formula.endsWith('= '+a))
  } else if(id==='logic'){
   out=Number(['0001','0111','0110'][g-1][a*2+b])
   assert.equal(output(a,b,g),out);assert.ok(steps[2].formula.endsWith('= '+out))
  } else if(id==='stack'){
   out=Array.from({length:5-a},(_,i)=>i+1)
   assert.deepEqual(contents(a),out)
  } else if(id==='bubble'){
   out=bubbleState(a)
   assert.equal(out.row.join(''),rows[a])
   assert.equal(out.swaps,[0,1,2,3,4,4,5,6,6,6,6][a])
   assert.equal(out.next,[0,1,2,3,0,1,2,0,1,0,null][a])
   assert.equal(out.fixed,[0,0,0,0,1,1,1,2,2,3,5][a])
  } else if(id==='tree'){
   assert.equal(traversal(a).join(''),order[a-1])
   assert.ok(steps[2].formula.endsWith(order[a-1][b-1]))
  } else if(id==='shortest'){
   // Solve independently by reducing the suffix costs at B and C.
   const best=Math.min(2+Math.min(4,a+2),b+2)
   const r=routes(a,b)
   assert.equal(r.cost,best)
   assert.deepEqual(r.best,['ABD','ACD','ABCD'].filter((_,i)=>[6,b+2,a+4][i]===best))
  } else if(id==='growth'){
   assert.deepEqual(work(a),[a,a**2,a**3])
  }
  const sample=[0,1,2,3]
  for(const step of sample){
   const k=makeKit();k.glow=(p,c,s,parent)=>k.group(p,parent)
   computingModels[id](k,v,step)
   assert.ok(k.ticks.length&&k.labels.length>=2&&k.labels.length<=4)
   for(const binding of k.controls.values()){
    const proposed=Object.assign(v.slice(),{[binding.index]:binding.value})
    assert.deepEqual(normalize(l,proposed),proposed)
   }
   const obj=name=>k.root.getObjectByName(name), ref=name=>k.controls.get(obj(name))
   if(id==='pixel'){
    assert.equal(obj('rgb-pixel').material.toneMapped,false)
    assert.equal(obj('rgb-pixel').material.color.getHex(),out[0]*65536+out[1]*256+out[2])
    for(let i=0;i<3;i++){
     const group=obj('channel-'+i)
     assert.equal(group.children.filter(o=>o.name==='on').length,v[i])
     assert.deepEqual(ref(group.name),{index:i,value:(v[i]+1)%4})
    }
   } else if(id==='binary'){
    for(const w of [1,2,4,8,16]){
     assert.equal(ref('bit-'+w).value,a^w)
     assert.ok(obj('bit-'+w).getObjectByName(a&w?'lit':'dark'))
    }
   } else if(id==='logic'){
    assert.ok(obj('output-'+out))
    assert.equal(ref('gate-'+g).value,g%3+1)
    assert.equal(ref('input-0').value,1-a);assert.equal(ref('input-1').value,1-b)
   } else if(id==='stack'){
    const cubes=k.root.children.filter(o=>o.name.startsWith('inside-')).sort((x,y)=>x.position.y-y.position.y)
    assert.deepEqual(cubes.map(o=>+o.name.at(-1)),out)
    if(cubes.length)assert.equal(k.controls.get(cubes.at(-1)).value,a+1)
    if(a>0)assert.equal(ref('removed-'+(6-a)).value,a-1)
   } else if(id==='bubble'){
    const cubes=k.root.children.filter(o=>o.name.startsWith('tower-')).sort((x,y)=>x.position.x-y.position.x)
    assert.deepEqual(cubes.map(o=>o.children.filter(p=>p.name==='unit').length),out.row)
    assert.equal(k.controls.size,a===10?0:2)
   } else if(id==='tree'){
    for(const [i,d] of [...order[a-1]].entries())assert.equal(ref('node-'+d).value,i+1)
   } else if(id==='shortest'){
    for(const [edge,weight] of Object.entries({AB:2,BD:4,AC:b,CD:2,BC:a})){
     assert.ok(obj('cost-'+edge).getObjectByName('glyph-'+weight))
     const [u,w]=[...edge].map(s=>obj('node-'+s).position)
     const dir=obj('edge-'+edge).children[0].children[0].quaternion
     assert.ok(new T.Vector3(0,1,0).applyQuaternion(dir).dot(w.clone().sub(u).normalize())>.99999)
    }
   } else if(id==='growth'){
    for(let d=1;d<=3;d++){
     const set=new Set(),o=obj('loop-'+d),mat=new T.Matrix4()
     assert.equal(o.count,a**d)
     for(let j=0;j<o.count;j++){
      o.getMatrixAt(j,mat);set.add(mat.elements.slice(12,15).join())
     }
     assert.equal(set.size,o.count)
    }
   }
   for(const t of [0,.2,.5,.8,1]){
    k.ticks.forEach(tick=>tick(t));k.root.updateMatrixWorld(true)
    k.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),id))
   }
   dispose(k.root)
   sceneCount++
  }
 }
}
assert.equal(seen.size,64)
console.log('信息科技通过 · '+ids.length+' 课 · '+inputCount+' 组全域参数 · '+sceneCount+' 个场景 · 8 个唯一挑战解')
