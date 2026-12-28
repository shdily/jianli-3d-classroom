import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {catalog} from '../src/library.js'
import {makeKit,dispose} from '../src/primitives.js'
import {lessonSheet,studyParts} from '../src/lesson-parts.js'
import {scienceModels} from '../src/science-models.js'
import {collegeModels} from '../src/college-models.js'
import {biosphereModels} from '../src/biosphere-models.js'

const models={...scienceModels,...collegeModels,...biosphereModels}
const point=o=>o.getWorldPosition(new Vector3())
const near=(x,y)=>assert(Math.abs(x-y)<1e-5,x+' ≠ '+y)
const generic=/调节件|拖动标记|球状结构|圆柱结构|杆与线段|曲线与管道|环形结构|板与方块|曲面与轮廓|其余结构| · [AB]$/
let cases=0,sections=0

function verify(k,id,values,step,parts){
 const [n]=values
 const all=name=>k.root.getObjectsByProperty('name',name)
 const one=name=>k.root.getObjectByName(name)
 const group=name=>parts.find(p=>p.name===name)
 const count=(name,size)=>assert.equal(all(name).length,size,id+' '+name)
 if(id==='water'||id==='co2'){
  const water=id==='water',central=water?'atom-O':'atom-C',outer=water?'atom-H':'atom-O'
  count(central,n);count(outer,n*2);count('键杆',n*(water?2:4))
  assert.equal(group(water?'中心氧原子':'中心碳原子').nodes.length,n)
  assert.equal(group(water?'两端氢原子':'两端氧原子').nodes.length,2*n)
  for(const atom of all(central)){
   const centre=point(atom)
   const dirs=atom.parent.children.filter(x=>x.name===outer).map(x=>point(x).sub(centre))
   near(dirs[0].angleTo(dirs[1])*180/Math.PI,water?104.5:180)
   near(dirs[0].length(),dirs[1].length())
   const bonds=atom.parent.children.filter(x=>x.name===(water?'单键':'双键'))
   assert.equal(bonds.length,2)
   for(const [i,bond] of bonds.entries()){
    const rods=bond.children.filter(o=>o.name==='键杆')
    assert.equal(rods.length,water?1:2)
    for(const shaft of rods){
     const direction=new Vector3(0,1,0).transformDirection(shaft.matrixWorld)
     near(dirs[i].angleTo(direction),0)
     assert(point(shaft).sub(centre).dot(dirs[i])>0)
    }
   }
  }
  count('键角刻度',step===1?n:0)
  for(const ticks of all('键角刻度')){
   assert.equal(ticks.count,water?22:37)
   const local=i=>new Vector3().fromArray(ticks.instanceMatrix.array,16*i+12).setZ(0)
   for(let i=1;i<ticks.count;i++)near(local(0).angleTo(local(i))*180/Math.PI,Math.min(5*i,water?104.5:180))
  }
 }
 if(id==='conserve'){
  for(const [name,total] of [['水中的氧原子',2*n],['水中的氢原子',4*n],['氧气中的氧原子',2*n],['氢气中的氢原子',4*n]]){
   assert.equal(group(name).nodes.length,total,name)
  }
  count('单键',6*n);count('双键',n)
  assert.equal(!!group('反应组分界线'),n>1)
 }
 if(id==='methane'){
  const centre=point(one('atom-C')),list=[1,2,3,4]
  const selected=k.labels.map(l=>l.text).filter(x=>/^H\d$/.test(x))
  assert.equal(selected.length,2)
  const pair=group('选中氢 '+selected.join('、'))
  const rods=group('测角用C—H键')
  const vectors=[]
  for(const i of list){
   const H=one('atom-H'+i),bond=one('C—H'+i),chosen=selected.includes('H'+i)
   assert.equal(pair.nodes.includes(H),chosen)
   assert.equal(rods.nodes.includes(bond),chosen)
   const v=point(H).sub(centre).normalize()
   near(v.dot(new Vector3(0,1,0).transformDirection(bond.matrixWorld)),1)
   for(const u of vectors)near(v.dot(u),-1/3)
   vectors.push(v)
  }
  assert.equal(!!group('外接立方体'),step===1)
  assert.equal(!!group('H—C—H 键角尺'),step>=2)
 }
 if(id==='ethane'){
  const [front,rear]=all('carbon').map(point),axis=front.clone().sub(rear).normalize()
  const reference=[]
  for(const [side,carbon,sign] of [['front',front,1],['rear',rear,-1]]){
   const atoms=all(side+'-H'),ends=all(side+'-end')
   assert.equal(atoms.length,3)
   const dirs=atoms.map(o=>point(o).sub(carbon))
   for(const [i,v] of dirs.entries()){
    near(front.distanceTo(rear)/v.length(),1.536/1.091)
    near(v.clone().normalize().dot(axis),sign/3)
    const spoke=new Vector3(0,1,0).transformDirection(one((sign>0?'前端':'后端')+'键杆'+(i+1)).matrixWorld)
    near(spoke.dot(v.clone().normalize()),1)
   }
   const [first,second]=ends.map(e=>e.position.clone())
   near(first.angleTo(second)*180/Math.PI,120)
   reference.push(dirs[0].projectOnPlane(axis))
  }
  near(reference[0].angleTo(reference[1])*180/Math.PI,n)
  const handle=one('rear-end'),p=point(handle)
  assert.deepEqual(k.controls.get(handle).project(p.x,p.y),{0:n})
 }
 if(id==='molarmass'){
  const [atom,bond,total]=[['O','O—H 单键',18],['N','N—H 单键',17],['C','C—H 单键',16],['C','C＝O 双键',44]][n-1]
  count('atom-'+atom,1)
  const ends=all(n===4?'atom-O':'atom-H')
  assert.equal(ends.length,n===4?2:n+1)
  assert.equal(group(bond).nodes.length,n===4?4:ends.length)
  assert(group('相对分子质量合计').note.includes('= '+total+'。'))
  const center=point(one('atom-'+atom))
  for(const end of ends){
   const u=point(end).sub(center).normalize()
   const rods=group(bond).nodes.filter(rod=>u.dot(new Vector3(0,1,0).transformDirection(rod.matrixWorld))>.99999)
   assert.equal(rods.length,n===4?2:1)
  }
 }
 if(id==='vsepr'||id==='octa'){
  const octa=id==='octa'
  const center=point(one(octa?'metal':'domain-center'))
  const dirs=octa?[group('固定配体 B').nodes[0],group('可换位配体 B').nodes[0]]:all('domain')
  const u=point(dirs[0]).sub(center),v=point(dirs[!octa&&n===5?2:1]).sub(center)
  const theta=octa?(n===5?180:90):[180,120,Math.acos(-1/3)*180/Math.PI,90,90][n-2]
  near(u.angleTo(v)*180/Math.PI,theta)
  const bead=one('夹角指示点'),path=group(octa?'B—M—B 夹角尺':'电子域夹角尺')
  // The ruler now sits on two standoffs parallel to the bond plane.
  // Compare the batched graduations in world space around its own origin.
  const ticks=path.nodes.find(o=>o.isInstancedMesh&&o.geometry.type==='CylinderGeometry')
  const origin=point(bead.parent),lift=origin.clone().sub(center)
  near(lift.length(),.143)
  near(lift.dot(u),0);near(lift.dot(v),0)
  assert.equal(ticks.count,Math.ceil(theta/10)+1)
  for(let i=0;i<ticks.count;i++){
   const ray=new Vector3().fromArray(ticks.instanceMatrix.array,16*i+12).applyMatrix4(ticks.matrixWorld).sub(origin)
   near(u.angleTo(ray)*180/Math.PI,Math.min(theta,10*i))
   near(v.angleTo(ray)*180/Math.PI,Math.max(0,theta-10*i))
  }
  const sample=point(bead).sub(origin)
  near(sample.length(),octa?.733:.633)
  near(sample.angleTo(u)*180/Math.PI,theta*.347)
  near(sample.angleTo(v)*180/Math.PI,theta*.653)
  if(octa){
   assert.equal(group('M—A 配位键').nodes.length,4)
   assert.equal(group('M—B 配位键').nodes.length,2)
   assert.equal(group('正八面体轮廓').nodes.length,12)
   assert(!k.controls.has(dirs[0]))
   assert.equal(k.controls.get(dirs[1]).value,n)
  }else{
   assert.equal(group('成键方向').nodes.length,n)
   assert.equal(group('构型轮廓')?.nodes.length??0,[0,3,6,9,12][n-2])
   if(n===5){
    assert.equal(group('轴向电子域').nodes.length,2)
    assert.equal(group('赤道电子域').nodes.length,3)
   }
  }
 }
 if(id==='isomers'){
  const degrees=[[2,3,0,0],[3,1,1,0],[4,0,0,1]][n-1]
  for(const [i,part] of ['端位碳 CH₃','链内碳 CH₂','支化点碳 CH','季碳 C'].entries()){
   const nodes=group(part)?.nodes??[]
   assert.equal(nodes.length,degrees[i])
   for(const atom of nodes)assert.equal(atom.userData.degree,i+1)
  }
  assert.equal(group('主链 C—C 单键').nodes.length,5-n)
  assert.equal(group('支链 C—C 单键')?.nodes.length??0,n-1)
  assert.equal(group('氢原子').nodes.length,12)
  assert.equal(group('C—H 单键').nodes.length,12)
 }
}

function run(id,values,step){
 const k=makeKit(),course=catalog.find(c=>c.id===id)
 k.glow=(p,c,s,parent)=>k.group(p,parent)
 models[id](k,values,step)
 const label=id+' '+values+' #'+step
 for(const phase of [0,.25,.5,.75,1,.347]){
  k.ticks.forEach(fn=>fn(phase))
  k.root.updateMatrixWorld(true)
  const b=new Box3().setFromObject(k.root,true)
  assert(b.min.x>-3.92&&b.max.x<3.92&&b.min.y>-2.45&&b.max.y<2.48,label+' 场景越界')
 }
 const parts=studyParts(k,course)
 assert(parts.length>=3,label)
 for(const p of parts){
  assert(!generic.test(p.name),label+' '+p.name)
  assert(p.note?.length>=12,label+' 缺少说明 '+p.name)
 }
 verify(k,id,values,step,parts)
 const before=[]
 k.root.traverse(o=>before.push(o.matrixWorld.clone()))
 const sheet=lessonSheet(k,course),items=sheet.list
 assert.deepEqual(items.map(p=>p.name),parts.map(p=>p.name),label)
 for(const [size,per] of [[[300,205],4],[[824,440],6]]){
  for(let i=0;i<items.length;i+=per){
   sheet.list=items.slice(i,i+per)
   sheet.width=0
   sheet.arrange(size,.38,-.24,1)
   sheet.layer.updateMatrixWorld(true)
   const boxes=sheet.list.map(p=>new Box3().setFromObject(p.pivot))
   for(const [j,b] of boxes.entries()){
    assert(!b.isEmpty()&&!boxes.slice(0,j).some(x=>b.intersectsBox(x)),label+' 分件重叠')
    assert(b.min.x>=-size[0]/2&&b.max.x<=size[0]/2&&b.min.y>=-size[1]/2&&b.max.y<=size[1]/2,label+' 分件越界')
   }
  }
 }
 sheet.dispose()
 k.root.updateMatrixWorld(true)
 let index=0
 k.root.traverse(o=>assert(before[index++].equals(o.matrixWorld),label+' 合拢后发生位移'))
 sections+=parts.length
 cases++
 dispose(k.root)
}
for(let step=0;step<4;step++){
 for(const id of ['water','co2','conserve','ethane','molarmass','vsepr','isomers','octa']){
  const [p]=catalog.find(c=>c.id===id).params
  for(let i=p.min;i<=p.max;i+=p.step)run(id,[i],step)
 }
 for(let i=1;i<=6;i++)run('methane',[i,25],step)
}
console.log('分子拆分通过 · '+cases+' 个场景 · '+sections+' 次部件归类、双尺寸边界与合拢核验')
