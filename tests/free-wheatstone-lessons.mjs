import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {lab,measure} from '../src/free/wheatstone.js'
import {investigations} from '../src/free/wheatstone-lessons.js'
import {dispose} from '../src/primitives.js'

const slots={null:4,ratio:3,open:5,bracket:2,branches:5,excitation:0,load:5,thevenin:5,
 match:5,junction:1,budget:5,normalize:0,linear:4,slope:3,heating:4,range:2}
const results={},setups=new Set()
const near=(a,b,label)=>assert(Math.abs(a-b)<1e-8,label+' · '+a+' ≠ '+b)
const round=(x,d=3)=>Math.sign(x)*Math.round(Math.abs(x)*10**d+1e-9)/10**d||0
const clean=s=>s.replace(/[0-9０-９]+(?:[.．][0-9０-９]+)?/g,'□').normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'')
const nominal=lab.slots[4].options.map(parseFloat)
let frames=0

// Independent circuit solution. Replace the upper triangle (R1,R3,Rg) by
// a star, then solve two parallel legs fed through the star's upper arm.
// Currents are in mA and powers in mW.
function circuit(U,R1,R2,R3,Rx,Rg){
 const closed=Number.isFinite(Rg),sum=R1+R3+Rg
 const top=closed?R1*R3/sum:0
 const left=R2+(closed?R1*Rg/sum:R1),right=Rx+(closed?R3*Rg/sum:R3)
 const star=U/(1+top/left+top/right)
 const Va=star*R2/left,Vb=star*Rx/right,V=Va-Vb
 const I1=1000*(U-Va)/R1,I2=1000*Va/R2,I3=1000*(U-Vb)/R3,Ix=1000*Vb/Rx
 const Ig=closed?1000*V/Rg:0,Is=I1+I3,Pg=Ig*V,Ps=Is*U,Px=Ix*Vb
 const arms=(U-Va)*I1+Va*I2+(U-Vb)*I3+Px
 const Voc=U*(R2/(R1+R2)-Rx/(R3+Rx))
 const balanced=closed&&Math.abs(Ig)<1e-9
 return {U,R1,R2,R3,Rx,Rg,closed,Va,Vb,V,Voc,I1,I2,I3,Ix,Ig,Is,Ps,Pg,Px,arms,balanced,target:R2*R3/R1}
}

function compare(values,label){
 assert.equal(values.length,lab.slots.length,label)
 assert(values.every((n,i)=>Number.isInteger(n)&&lab.slots[i].options[n]),label)
 setups.add(values.join())
 const params=values.map((n,i)=>{
  const value=lab.slots[i].options[n]
  return value==='断开'?Infinity:parseFloat(value)
 })
 assert(params[0]>0,label)
 const s=circuit(...params)
 const {Va,Vb,Voc,Ig,closed,balanced}=s
 near(s.I1-s.I2,Ig,label+' · A 点')
 near(s.Ix-s.I3,Ig,label+' · B 点')
 near(s.Ps,s.arms+s.Pg,label+' · 功率守恒')
 const actual=measure(values)
 for(const k of ['U','R1','R2','R3','Rx','Rg','closed','balanced'])assert.equal(actual[k],s[k],label+' · '+k)
 for(const k of ['Va','Vb','Voc','Ig'])near(actual[k],s[k],label+' · '+k)
 if(closed&&!balanced)near(actual.Rth,1000*(Voc-s.V)/Ig,label+' · 等效内阻')
 const {readings,headline}=lab.solve(values)
 assert.deepEqual(readings,[
  ['A 点电势',round(Va)+' V'],['B 点电势',round(Vb)+' V'],
  ['开路电压',round(Voc)+' V'],['检流电流',round(Ig)+' mA']
 ],label)
 assert.match(headline,!closed?/断开/:balanced?/平衡/:Ig>0?/右偏/:/左偏/,label)
 const {root,duration,update}=lab.create(values)
 try{
  const pos=name=>root.getObjectByName(name).getWorldPosition(new Vector3())
  near(pos('调零手柄').x,pos('阻值刻线'+values[4]).x,label+' · 右下桥臂')
  const angle=name=>root.getObjectByName(name).rotation.z
  const span=angle('检流刻度20')-angle('检流刻度-20')
  const pointer=()=>40*(angle('检流指针')-angle('检流刻度0'))/span
  assert.equal(duration>0,closed&&!balanced,label)
  for(const f of [0,.5,1,0]){
   update(f*duration)
   if(f===.5&&duration)assert(pointer()*Ig>0,label)
   else near(pointer(),f===1?Ig:0,label+' · 检流指针')
   frames++
  }
 }finally{dispose(root)}
 return s
}

assert.equal(investigations.length,16)
for(const key of ['id','title','question'])assert.equal(new Set(investigations.map(x=>clean(x[key]))).size,16,key)
for(const item of investigations){
 const {a,b,id,source}=item
 assert.match(id,/^u-wheatstone-[a-z]+$/)
 const key=id.slice('u-wheatstone-'.length)
 assert(Object.hasOwn(slots,key),id)
 for(const field of ['title','question','observe','expected','explain','limit'])assert(item[field].trim(),id+' · '+field)
 assert(source.length===2&&source[0].trim()&&new URL(source[1]).protocol==='https:',id)
 assert.deepEqual(a.flatMap((n,i)=>n===b[i]?[]:[i]),[slots[key]],id)
 results[key]=[compare(a,id+' A'),compare(b,id+' B')]
}
assert.equal(setups.size,32)
assert.deepEqual([investigations[0].a,investigations[0].b],lab.presets.slice(0,2).map(p=>p.values))

// Compare every number printed in the prediction with a circuit result or
// an independently reconstructed measurement, in its displayed unit.
function answer(key,numbers){
 const item=investigations.find(t=>t.id==='u-wheatstone-'+key)
 const printed=item.expected.replaceAll('−','-').match(/-?\d+(?:\.\d+)?/g).map(Number)
 assert.deepEqual(printed,numbers.map(n=>round(n)),key)
}
const {null:zero,ratio,open,bracket,branches,excitation,load,thevenin,match,junction,budget,normalize,linear,slope,heating,range}=results
assert(zero[0].Ig>0&&zero[1].balanced)
answer('null',[zero[0].Va,zero[0].Vb,zero[0].Ig,zero[1].Va,zero[1].Ig])
const [offset,found]=ratio
assert.equal(new Set([found.R1,found.R2,found.R3,found.Rx]).size,4)
assert(found.balanced&&found.Rx===found.target)
answer('ratio',[offset.Ig,found.Ig,found.Va,found.R2/found.R1,found.target])
const [disconnected,connected]=open
assert(!disconnected.closed&&!disconnected.balanced&&disconnected.Ig===0&&connected.Ig<0)
answer('open',[disconnected.Va,disconnected.Vb,disconnected.Voc,connected.Va,connected.Vb,connected.Ig])
const [lower,upper]=bracket
assert(lower.Ig<0&&upper.Ig>0)
const candidates=nominal.filter(r=>lower.target<r&&r<upper.target)
assert.deepEqual(candidates,[lower.Rx])
answer('bracket',[lower.Ig,upper.Ig,round(lower.target,2),upper.target,...candidates])
const [lowR,highR]=branches
assert(branches.every(s=>s.balanced))
near(lowR.Is,highR.Is,'平衡下电源电流')
near(3*lowR.I3,lowR.I1,'左右分流')
answer('branches',[lowR.Ig,lowR.Va,lowR.I1,lowR.I3,lowR.Is])
const [weak,strong]=excitation
near(strong.Pg/weak.Pg,(strong.U/weak.U)**2,'功率随激励电压的平方变化')
answer('excitation',[...excitation.flatMap(s=>[s.V,s.Ig,s.Pg]),strong.Ig/weak.Ig,strong.Pg/weak.Pg])
assert(Math.abs(load[0].Ig)>Math.abs(load[1].Ig)&&Math.abs(load[0].V)<Math.abs(load[1].V))
answer('load',[load[0].Voc,...load.flatMap(s=>[s.Ig,s.V,round(100*s.V/s.Voc,1)])])
const [first,second]=thevenin
const rise=second.V-first.V,drop=first.Ig-second.Ig,internal=1000*rise/drop
const emf=first.V+internal*first.Ig/1000
near(emf,first.Voc,'两点反推开路电压')
near(internal,1/(1/first.R1+1/first.R2)+1/(1/first.R3+1/first.Rx),'等效内阻')
answer('thevenin',[...thevenin.flatMap(s=>[s.Ig,s.V]),rise,drop,internal,emf])
const [largeCurrent,peak]=match
const optimum=1000*(peak.Voc-peak.V)/peak.Ig
near(optimum,peak.Rg,'最大功率匹配电阻')
near(peak.Pg,1000*peak.Voc**2/(4*optimum),'理论最大功率')
assert(Math.abs(largeCurrent.Ig)>Math.abs(peak.Ig)&&largeCurrent.Pg<peak.Pg)
answer('match',[...match.flatMap(s=>[s.Ig,s.Pg]),optimum])
assert(junction[0].Vb>junction[0].U/2&&junction[1].Vb<junction[1].U/2)
answer('junction',junction.flatMap(s=>[s.Vb,s.I3,s.Ix,s.Ix-s.I3]))
const [before,after]=budget
near(after.Ps-before.Ps,after.Pg+after.arms-before.arms,'新增功率分配')
answer('budget',[before.Is,after.Is,before.Ps,after.Ps,after.Ps-before.Ps,after.Pg,after.arms-before.arms])
const fractions=normalize.map(s=>{
 const fraction=s.R2/(s.R1+s.R2)-s.Voc/s.U
 near(s.Rx,s.R3*fraction/(1-fraction),'传感器阻值')
 return fraction
})
near(fractions[0],fractions[1],'归一化后电压比')
answer('normalize',[...normalize.map(s=>s.Voc),normalize[0].Voc/normalize[0].U,fractions[0],normalize[0].Rx])

// Obtain a local slope from opposite perturbations, without differentiating
// the divider expression used in the lesson.
const sensitivity=(s,r=s.Rx)=>{
 const at=x=>circuit(s.U,s.R1,s.R2,s.R3,x,Infinity).V
 return 1000*(at(r-.001)-at(r+.001))/.002
}
const estimated=linear.map(s=>round((s.target-s.Rx)*sensitivity(s,s.target)/1000))
near(estimated[0],-estimated[1],'线性近似')
assert(linear[0].Voc>estimated[0]&&Math.abs(linear[1].Voc)<Math.abs(estimated[1]))
answer('linear',[estimated[0],...linear.flatMap((s,i)=>[s.Voc,Math.round(1000*Math.abs(round(s.Voc)-estimated[i]))]),...linear.map(s=>s.Ig)])
const [shifted,maximum]=slope
near(sensitivity(maximum),1000*maximum.U/(4*maximum.Rx),'开路灵敏度上限')
assert(Math.abs(shifted.Voc)>Math.abs(maximum.Voc)&&sensitivity(shifted)<sensitivity(maximum))
answer('slope',slope.flatMap(s=>[s.Voc,sensitivity(s)]))
near(heating[0].Px,heating[1].Px,'传感器功率相同')
answer('heating',[...heating.flatMap(s=>[s.Vb,s.Ix]),heating[0].Px,...heating.map(s=>s.Voc)])
const [edge,beyond]=range
assert(edge.balanced&&edge.Rx===nominal.at(-1))
assert(nominal.every(r=>circuit(beyond.U,beyond.R1,beyond.R2,beyond.R3,r,beyond.Rg).Ig>0))
answer('range',[edge.target,beyond.target,beyond.target-nominal.at(-1),beyond.Voc,beyond.Ig])
console.log('惠斯通电桥通过 · 16 项单变量探究 · 32 组电路独立化简、功率守恒与题解复算 · '+frames+' 次检流指针核验')
