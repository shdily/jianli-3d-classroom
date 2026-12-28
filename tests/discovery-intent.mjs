// Exercise the directory with the same compact records as scripts/build.mjs.
// Loading the source data here does not require a browser or a built site.
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {catalog,stageOf,gradeOf} from '../src/library.js'
import {groupCatalog} from '../src/subjects.js'
import {cards} from '../scripts/workshops.mjs'
import {availableExhibits} from '../src/showcase.js'
import {activities} from '../src/activities.js'
import {benches,levels,loadBench} from '../src/free-catalog.js'
import {createIndex,rankQuery,searchIndex} from '../src/discovery.js'

const terms={},finder={},practice={inquiry:[],studio:[]}
for(const file of readdirSync(new URL('../src/guides/',import.meta.url)).filter(f=>f.endsWith('.js'))){
 const {guides}=await import('../src/guides/'+file)
 for(const [id,guide] of Object.entries(guides))terms[id]=guide.terms.map(([name])=>name)
}
const compact=catalog.map(({id,title,subject,grade,build,params})=>{
 const {question,steps}=build()
 finder[id]={terms:terms[id]||[],words:[...params.map(p=>p.label),...steps.flatMap(s=>[s.title,s.formula])].join(' ')}
 return {id,title,subject,grade,question,stage:stageOf(grade),gradeLabel:gradeOf(grade)}
}).sort((a,b)=>b.grade-a.grade)
const byId=new Map(catalog.map(c=>[c.id,c]))
const axis=x=>x.a.findIndex((n,i)=>n!==x.b[i])
for(const x of activities){
 practice.inquiry.push([x.id,x.course,x.title,x.question,byId.get(x.course).params[axis(x)].label])
}
for(const [key,{level}] of Object.entries(benches)){
 const {lab,investigations}=await loadBench(key)
 const questions=investigations.map(x=>[x.id,x.title,x.question,axis(x)])
 practice.studio.push([key,levels[level],lab.title,lab.slots.map(s=>s.name),questions])
}
const rows=createIndex(groupCatalog(compact),cards,availableExhibits(compact),finder,practice)
const find=(query,filters={})=>searchIndex(rows,{query,...filters})
const ids=items=>items.map(r=>r.kind+'/'+r.id)
const original=ids(rows)
assert.deepEqual(ids(find('')),original)
assert.deepEqual(ids(rankQuery(rows,'  ')),original)
assert.equal(find('',{order:'asc'})[0].stage,'小学')

for(const [query,id] of [
 ['小学分数','fraction'],['大学拍频','beats'],['初中 物理 欧姆定律','ohm'],
 ['想学机械手表','watch'],['U = I × R','ohm'],['Ｆ＝ｍａ','incline'],['小学立方体','net']
]){
 const first=find(query)[0]
 assert.equal(first?.kind,'lesson',query)
 assert.equal(first.id,id,query)
}
const engines=find('拆解发动机')
assert.deepEqual(new Set(engines.map(x=>x.id)),new Set(['piston','turbofan']))
assert(engines.every(x=>x.kind==='lab'))
const circuit=find('初二物理电路')
assert(circuit.some(x=>x.bench==='m'))
assert(circuit.every(x=>x.stage==='初中'&&x.domain==='physics'&&(!x.grade||x.grade===8)))
assert(!find('初二物理电路',{grade:'九年级'}).length)
assert(!find('小学拍频').length)
assert(!find('初中高一电路').length)
assert(!find('目录不存在的装置xyz').length)
for(const [query,grade] of [['三年级数学','三年级'],['八年级物理','八年级'],['高一物理','高一']]){
 const domain=query.endsWith('物理')?'physics':'math'
 const expected=find('',{domain,grade})
 assert(expected.length>0)
 assert.deepEqual(ids(find(query)),ids(expected))
}
for(const query of ['初二 物理','初中二年级物理','8年级 物理','初２物理']){
 assert.deepEqual(ids(rankQuery(rows,query)),ids(find('八年级 物理')),query)
}
for(const stage of Object.values(levels)){
 for(const kind of ['inquiry','studio']){
  const last=find('',{kind,stage}).at(-1)
  for(const order of ['asc','desc'])assert.equal(find(last.title,{order})[0].title,last.title)
 }
}
const aliases={
 p:'杠杆平衡',m:'并联电路',h:'光具座',u:'耦合振动',pipes:'空气柱',float:'阿基米德原理',
 collision:'动量守恒',polar:'马吕斯定律',shadow:'光的直线传播',hoist:'滑轮组',fringe:'杨氏双缝',
 transient:'RC电路',rgb:'三原色',belt:'带传动',elastic:'胡克定律',sampling:'奈奎斯特',
 pour:'排水法',swing:'单摆周期',launch:'平抛运动',string:'波腹',vernier:'卡尺读数',
 geartrain:'传动比',rheostat:'可变电阻',ramp:'静摩擦力',michelson:'迈克尔逊',
 clockwork:'认识钟表',hydraulic:'帕斯卡原理',plates:'电介质',selector:'洛伦兹力',
 fractionbar:'分数条',reflectionbench:'光的反射',induction:'电磁感应',wheatstone:'平衡电桥',
 cuboids:'数方块',mixing:'冷热水混合',turntable:'向心力',beatsbench:'声波叠加',trigbench:'正投影'
}
for(const [key,stage,,,questions] of practice.studio){
 const domain=['fractionbar','cuboids','clockwork','trigbench'].includes(key)?'math':
  ['geartrain','belt','sampling'].includes(key)?'engineering':'physics'
 assert(aliases[key],key)
 const query=stage+'自由实验'+aliases[key]
 const result=find(query,{domain,topic:'bench-'+key})
 assert.equal(result.length,questions.length,query)
 assert(result.every(r=>r.kind==='studio'&&r.bench===key))
}
for(const [key,queries] of Object.entries({
 m:['初二物理电路','初中 物理 欧姆定律'],fractionbar:['小学分数'],beatsbench:['大学拍频'],
 trigbench:['螺旋与正弦','正弦','三角函数','弹簧','正投影','余弦','初相','值域'].map(t=>'高中'+t)
})){
 if(!benches[key])continue
 for(const query of queries)assert(find(query).slice(0,24).some(r=>r.bench===key),query)
}
assert(!find('电介质',{topic:'world'}).some(r=>r.img==='plates'))
assert.deepEqual(ids(rows),original)
console.log(rows.length+' 项，四学段检索、题名排序和 '+practice.studio.length+' 台装置分类与别名通过')
