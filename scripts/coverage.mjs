// Read the same registries as the learner UI. This audit is offline and
// does not turn search hits, URL counts or different parameter values into
// new knowledge points.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {catalog,normalize,stageOf} from '../src/library.js'
import {activities} from '../src/activities.js'
import {benches,loadBench} from '../src/free-catalog.js'
import {exhibits} from '../src/showcase.js'
import {cards} from './workshops.mjs'
import {registered,text,sourceUrl,verifyGuide,verifyIndex} from './quality.mjs'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const args=new Set(process.argv.slice(2))
for(const flag of args)assert(['--write','--strict','--target'].includes(flag),'未知参数 '+flag)
const target=2000
const levels=['小学','初中','高中','大学']
const rows=new Map(levels.map(level=>[level,{
 courses:new Set(),terms:new Map(),labs:0,tasks:0,free:0,topics:new Map(),questions:new Map()
}]))
const allTerms=new Set()
const clean=s=>s.normalize('NFKC').trim().toLowerCase().replace(/[\s\p{P}]/gu,'')
const key=s=>clean(s.replace(/[0-9０-９]+(?:[.．][0-9０-９]+)?/g,'□'))
const display=s=>s.replaceAll('|','｜').replaceAll('\n',' ')
const guides=await registered('guides','guides')
const byId=new Map(catalog.map(c=>[c.id,c]))
const ids=new Set(byId.keys())
verifyIndex()
for(const c of catalog){
 const row=rows.get(stageOf(c.grade))
 const title=clean(text(c.title,c.id))
 assert(title&&!row.courses.has(title),c.id+' · 同学段课名重复或为空')
 row.courses.add(title)
 verifyGuide(c,guides[c.id])
 for(const [term] of guides[c.id].terms){
  const k=clean(term)
  assert(k,c.id+' · 术语为空')
  allTerms.add(k)
  if(!row.terms.has(k))row.terms.set(k,{term,lessons:[]})
  row.terms.get(k).lessons.push(c.id)
 }
}

// A workshop takes precedence over a second registration of its question.
// Strip numerals before matching to expose exercises that only change data.
const repeats=[],sameFormula=[],sameSetup=[],sameTopic=[],setups=new Map()
const labCourses=new Set(),taskCourses=new Set()
function record(id,stage,question){
 const row=rows.get(stage)
 assert(row,id+' · 未知学段 '+stage)
 assert(!ids.has(id),id+' · 编号重复')
 ids.add(id)
 const k=key(text(question,id))
 assert(k,id+' · 问题为空')
 if(row.questions.has(k)){
  repeats.push([stage,row.questions.get(k),id,question])
  return false
 }
 row.questions.set(k,id)
 return true
}
for(const {id,stage,question,related} of cards){
 if(!record(id,stage,question))continue
 rows.get(stage).labs++
 for(const course of related)if(stageOf(byId.get(course).grade)===stage)labCourses.add(course)
}
assert(Array.isArray(activities),'缺少探究任务列表')
const stages={p:'小学',m:'初中',h:'高中',u:'大学'}
for(const task of activities){
 const {id,course,step,a,b,title,question,source}=task
 assert.match(id,/^[pmhu]-[a-z][a-z0-9-]*$/)
 const c=byId.get(course)
 assert(c,id+' · 关联课程不存在 '+course)
 const stage=stageOf(c.grade),row=rows.get(stage)
 assert.equal(stages[id[0]],stage,id+' · 编号学段与课程不一致')
 for(const field of ['title','observe','explain','expected','limit'])text(task[field],id+' '+field)
 assert(Array.isArray(source)&&source.length===2,id+' · 请提供资料篇名和链接')
 text(source[0],id);sourceUrl(source[1],id)
 assert(Number.isInteger(step)&&step>=0&&step<4,id+' · 步骤越界')
 const formulas=[a,b].map((v,i)=>{
  const label=id+' · 条件 '+(i?'B':'A')
  assert(Array.isArray(v)&&v.length===c.params.length&&v.every(Number.isFinite),label+' 参数缺失')
  assert.deepEqual(normalize(c,v),v,label+' 超出范围或步长不符')
  return text(c.build(v).steps[step].formula,label+' 读数')
 })
 assert.equal(a.filter((v,i)=>v!==b[i]).length,1,id+' · 两次实验需恰好改变一个参数')
 if(record(id,stage,question)){
  const topic=key(title)
  assert(topic,id+' · 请填写可辨认的主题')
  row.tasks++
  if(row.topics.has(topic))sameTopic.push([stage,row.topics.get(topic),id,title])
  else row.topics.set(topic,id)
  // Reversing A and B does not create a new setup. Different observations
  // can still be legitimate, so list shared setups for editorial review.
  const setup=JSON.stringify([course,step,[a,b].map(v=>v.join(',')).sort()])
  if(setups.has(setup))sameSetup.push([stage,setups.get(setup),id,question])
  else setups.set(setup,id)
  taskCourses.add(course)
  if(formulas[0]===formulas[1])sameFormula.push([stage,id,course,String(step+1),task.observe])
 }
}

// Only count published investigations with an independent question and
// reproducible equipment settings. Do not count the full configuration space.
const freeReport=[]
for(const [slug,{level}] of Object.entries(benches)){
 const {lab,investigations}=await loadBench(slug)
 const stage=stages[level],row=rows.get(stage),initial=row.free
 for(const item of investigations){
  const {id,question,title,a,b,source}=item
  assert.match(id,/^[pmhu]-[a-z][a-z0-9-]*$/)
  assert.equal(id[0],level,'探究学段与实验室不一致 '+id)
  for(const field of ['title','observe','explain','expected','limit'])text(item[field],id+' '+field)
  assert(Array.isArray(source)&&source.length===2,id+' 资料缺失')
  text(source[0],id);sourceUrl(source[1],id)
  for(const v of [a,b]){
   assert(v.length===lab.slots.length&&lab.slots.every(({options},i)=>Number.isInteger(v[i])&&v[i]>=0&&v[i]<options.length),id+' 无效器材配置')
   const {headline,detail,readings}=lab.solve(v)
   text(headline,id);text(detail,id)
   assert(readings.length&&!/(?:NaN|undefined|Infinity)/.test(JSON.stringify(readings)),id+' 无效读数')
  }
  assert.equal(a.filter((n,i)=>n!==b[i]).length,1,id+' 请只改变一个安装位')
  if(!record(id,stage,question))continue
  const topic=key(title)
  assert(topic,id+' 主题为空')
  if(row.topics.has(topic))sameTopic.push([stage,row.topics.get(topic),id,title])
  else row.topics.set(topic,id)
  const setup=JSON.stringify([slug,[a,b].map(v=>v.join(',')).sort()])
  if(setups.has(setup))sameSetup.push([stage,setups.get(setup),id,question])
  else setups.set(setup,id)
  row.free++
 }
 freeReport.push('| '+[stage,lab.title,lab.slots.length,row.free-initial].join(' | ')+' |')
}
const gap=n=>Math.max(0,target-n)
const report=[
 '# 分学段覆盖与缺口','',
 '每个学段分别以 '+target+' 个详细知识点和 '+target+' 项独立实验为目标。以下是可从注册表复算的进度估计，仍需核对教学目标、资料和三维表现。','',
 '| 学段 | 独立课程 | 图鉴原词条 | 去重术语 | 探究主题 | 讲解保守计数 | 讲解缺口 | 定量实验 | 模型探究 | 自由实验室探究 | 实验合计 | 实验缺口 |',
 '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |'
]
const repeatedTerms=[],unmet=[]
let entries=0,accepted=0
for(const [stage,row] of rows){
 let terms=0
 for(const {term,lessons} of row.terms.values()){
  terms+=lessons.length
  if(lessons.length>1)repeatedTerms.push([stage,term,lessons.join('、')])
 }
 entries+=terms;accepted+=row.tasks
 const points=Math.max(row.courses.size,row.topics.size)
 const experiments=row.questions.size
 assert.equal(experiments,row.labs+row.tasks+row.free)
 if(points<target||experiments<target)unmet.push(stage)
 report.push('| '+[stage,row.courses.size,terms,row.terms.size,row.topics.size,points,gap(points),row.labs,row.tasks,row.free,experiments,gap(experiments)].join(' | ')+' |')
}
report.push('','## 统计范围','',
 '- 讲解按学段内独立课名与探究主题数的较大值估计。二者可能重合，不能直接相加。图鉴、课内步骤、镜头、换数、模型零件及重复操作不单独计入。',
 '- 共登记 '+entries+' 个图鉴词条，跨学段合并同名词条后有 '+allTerms.size+' 个术语。名称统一 Unicode 兼容形式、大小写，忽略空白和标点。不同语境是否表示同一概念仍需审读。',
 '- 实验以同一学段内的问题为单位。定量实验先登记，探究任务按关联课程归属。问题及探究标题中的阿拉伯数字替换后再比较，疑似同题换数只保留首次登记。不同措辞的同一问题仍需人工核对。',
 '- 已核对 '+activities.length+' 项探究的课程、步骤、单变量输入、输出及资料字段。去重后有 '+(accepted-sameFormula.length)+' 项所选步骤的公式文本发生变化。公式不变时应另查可见证据或不变量。离线检查无法验证链接内容、结论正确性或遮挡。','',
 '## 自由实验室','',
 '只计可在页面上逐项切换和复现的独立对照问题。装置、预设、零件和自由搭配的可能总数均不增加实验数量。','',
 '| 学段 | 实验台 | 可调位置 | 独立问题 |','| --- | --- | ---: | ---: |',...freeReport,'',
 '## 各学科的课程关联','',
 '仅统计推荐学段相同的关联。每列按课号去重，有两类实验的课程会在两列中出现。未关联表示当前未连接上述两类实验，课内仍可有练习与演示。','',
 '| 学段 | 课程学科 | 课程数 | 关联定量实验的课 | 关联探究实验的课 | 未关联的课 |',
 '| --- | --- | ---: | ---: | ---: | ---: |')
for(const stage of levels){
 const courses=catalog.filter(c=>stageOf(c.grade)===stage)
 for(const subject of new Set(courses.map(c=>c.subject))){
  const list=courses.filter(c=>c.subject===subject)
  const labs=list.filter(c=>labCourses.has(c.id)).length
  const tasks=list.filter(c=>taskCourses.has(c.id)).length
  const pending=list.filter(c=>!labCourses.has(c.id)&&!taskCourses.has(c.id)).length
  report.push('| '+[stage,display(subject),list.length,labs,tasks,pending].join(' | ')+' |')
 }
}
report.push('','## 同学段重复词条','',
 '| 学段 | 术语 | 关联课号 |','| --- | --- | --- |',
 ...repeatedTerms.map(row=>'| '+row.map(display).join(' | ')+' |'),'',
 '## 疑似重复问题','')
if(repeats.length)report.push('| 学段 | 已计编号 | 暂缓编号 | 问题 |','| --- | --- | --- | --- |',
 ...repeats.map(row=>'| '+row.map(display).join(' | ')+' |'))
else report.push('当前规则未发现重复问题。')
if(sameTopic.length)report.push('','## 已合并的同名探究主题','',
 '| 学段 | 首次编号 | 同名编号 | 主题 |','| --- | --- | --- | --- |',
 ...sameTopic.map(row=>'| '+row.map(display).join(' | ')+' |'))
if(sameSetup.length)report.push('','## 共用操作条件的不同问题','',
 '同课、同步骤、两组取值完全一致的探究列在下方，交换 A 和 B 也视为同一组。需人工确认问题和证据确实独立。','',
 '| 学段 | 首次编号 | 共用编号 | 问题 |','| --- | --- | --- | --- |',
 ...sameSetup.map(row=>'| '+row.map(display).join(' | ')+' |'))
if(sameFormula.length)report.push('','## 需复核观测证据的探究','',
 '| 学段 | 探究编号 | 课号 | 步骤 | 观察方法 |','| --- | --- | --- | ---: | --- |',
 ...sameFormula.map(row=>'| '+row.map(display).join(' | ')+' |'))
report.push('','在项目根目录运行 `node scripts/coverage.mjs` 复算。加 `--write` 更新本页，`--strict` 检查本页是否过期，`--target` 检查四个学段的两个数量目标。','')
const file='docs/分学段覆盖.md',body=report.join('\n')
// Update the current inventory only. Release snapshots and the dated
// development log intentionally retain the numbers from their own builds.
if(args.has('--strict')||args.has('--write')){
 const free=[...rows.values()].reduce((n,row)=>n+row.free,0)
 const summary=catalog.length+' 节原理课、'+accepted+' 项模型探究、'+cards.length+' 项定量实验、'+
  Object.keys(benches).length+' 台自由实验装置和 '+exhibits.length+' 个工程拆件台'
 for(const path of ['README.md','docs/开发需求与进度.md']){
  const old=fs.readFileSync(path,'utf8')
  const inventory=/^(当前源码(?:包含|已登记) \*\*)[^*]+(\*\*)/m
  const comparisons=/(自由实验室有|装置下有) \d+ 项对照探究/
  assert(inventory.test(old)&&comparisons.test(old),'请核对 '+path+' 的数量段落')
  const next=old.replace(inventory,(_,prefix,suffix)=>prefix+summary+suffix)
   .replace(comparisons,(_,prefix)=>prefix+' '+free+' 项对照探究')
  if(old!==next){
   if(args.has('--write'))fs.writeFileSync(path,next)
   else assert.fail('请运行 node scripts/coverage.mjs --write 同步 '+path)
  }
 }
}
if(args.has('--write')){
 fs.mkdirSync('docs',{recursive:true})
 fs.writeFileSync(file,body)
}
if(args.has('--strict'))assert(fs.existsSync(file)&&fs.readFileSync(file,'utf8')===body,'请更新 '+file)
console.log(body)
if(args.has('--target'))assert(!unmet.length,'以下学段尚未达到双项目标 '+unmet.join('、'))
