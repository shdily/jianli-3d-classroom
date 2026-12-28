import assert from 'node:assert/strict'
import {catalog,gradeOf,stageOf,normalize,sources} from '../src/library.js'
import {models} from '../src/models.js'
import {missions} from '../src/missions.js'
import {pathways} from '../src/routes.js'
import {groupCatalog} from '../src/subjects.js'
import {makeTask,makeWork,assess} from '../src/assignment.js'
import fs from 'node:fs'

export const text=(s,id='')=>{
 assert.equal(typeof s,'string',id+' · 要求文本')
 assert(s.trim()&&!/\b(?:NaN|undefined|Infinity|null)\b|\[object Object\]|\$\{|�/.test(s),id+' · 无效文本 '+s)
 return s
}
export function url(s){
 assert.equal(new URL(s).protocol,'https:',s)
 return s
}
export function sourceUrl(s,id){
 // A slug can contain words like "null-measurements". Treat hyphenated
 // words as one token, while rejecting a missing path segment or value.
 assert.equal(typeof s,'string',id+' · 要求资料地址')
 text(s.replace(/\bnull-(?=[a-z])/g,'null_'),id)
 return url(s)
}
export function conditions(c){
 let all=[[]]
 for(const p of c.params){
  const n=(p.max-p.min)/p.step
  assert(n>0&&n<=2000&&p.step>0&&Math.abs(n-Math.round(n))<1e-7,c.id+' 参数区间错误 '+p.label)
  const vals=Array.from({length:Math.round(n)+1},(_,i)=>+(p.min+p.step*i).toFixed(8))
  all=all.flatMap(prev=>vals.map(x=>prev.concat(x)))
 }
 return all.filter(vals=>normalize(c,vals).every((v,i)=>v===vals[i]))
}
export async function registered(directory,field){
 const lessons=new Set(catalog.map(c=>c.id))
 const entries={}
 for(const file of fs.readdirSync('src/'+directory).filter(f=>f.endsWith('.js')).sort()){
  const items=(await import('../src/'+directory+'/'+file))[field]
  for(const [id,info] of Object.entries(items)){
   if(!lessons.has(id))continue
   assert(!entries[id],id+' · 重复 '+field)
   entries[id]=info
  }
 }
 return entries
}
export const gradeLabel=c=>stageOf(c.grade)+' '+gradeOf(c.grade)
export const specs=c=>c.params.map(p=>p.label+' '+p.min+' 至 '+p.max+p.unit+'（步长 '+p.step+'）').join('，')
export const csv=rows=>'\ufeff'+rows.map(row=>row.map(v=>{
 let s=String(v)
 if(/^[\t\r\n ]*[=+@-]/.test(s))s="'"+s
 return '"'+s.replaceAll('"','""')+'"'
}).join(',')).join('\r\n')+'\r\n'
export function verifyIndex(){
 const ids=catalog.map(c=>c.id).sort()
 assert.equal(ids.length,new Set(ids).size,'编号重复')
 assert.equal(ids.length,new Set(catalog.map(x=>x.title)).size,'课名重复')
 assert.deepEqual(Object.keys(models).sort(),ids,'模型索引与课程不一致')
 assert.deepEqual(Object.keys(missions).sort(),ids,'挑战索引与课程不一致')
 const paths=pathways(catalog),groups=groupCatalog(catalog)
 assert.deepEqual(paths.filter(p=>!p.project).flatMap(p=>p.ids).sort(),ids,'主路线漏课或重复')
 assert.deepEqual(groups.flatMap(g=>g.lessons.map(c=>c.id)).sort(),ids,'学科漏课或重复')
 const index={}
 for(const domain of groups)for(const topic of domain.topics)for(const c of topic.lessons){
  const path=paths.find(p=>!p.project&&p.ids.includes(c.id))
  index[c.id]={domain:domain.name,topic:topic.name,path:path.title}
 }
 return index
}
export function verifyGuide(c,guide){
 const id=c.id
 assert(guide?.terms?.length>=3,id+' 缺少图鉴术语')
 for(const [name,body,i] of guide.terms){
  text(name,id);text(body,id);assert(Number.isInteger(i)&&i>=0&&i<=3,id+' · 术语的步骤越界')
 }
 const [a,b,note]=guide.compare
 text(guide.why,id);text(note,id)
 assert.deepEqual(normalize(c,a),a,id+' 实验 A');assert.deepEqual(normalize(c,b),b,id+' 实验 B')
 assert.equal(a.filter((v,i)=>v!==b[i]).length,1,id+' 应精确改变一项参数')
 text(guide.check[0],id);assert.equal(typeof guide.check[1],'boolean',id)
 text(guide.check[2],id);text(guide.apply[0],id);text(guide.apply[1],id)
}
export function verifyCourse(c){
 const id=c.id
 assert.match(id,/^[a-z][a-z0-9]*$/)
 text(c.title,id);text(c.limit,id)
 assert(Number.isInteger(c.grade)&&c.grade>=1&&c.grade<=13)
 assert.equal(typeof models[id],'function')
 assert(c.params.length>0&&c.params.length<=3,id+' · 滑块数量')
 for(const p of c.params)text(p.label,id)
 const [name,page]=sources[c.ref];text(name,id);url(page)
 const [question,options,key,reason]=c.quiz
 text(question,id);text(reason,id);options.forEach(x=>text(x,id))
 assert.equal(options.length,3,id)
 assert.equal(new Set(options).size,options.length,id+' · 重复答案')
 assert(Number.isInteger(key)&&key>=0&&key<options.length,id+' 选项索引')
 const mission=missions[id]
 text(mission.prompt,id);text(mission.hint,id);text(mission.why,id)
 const initial=c.params.map(p=>p.value)
 assert.deepEqual(normalize(c,initial),initial,id+' · 默认参数错误')
 assert(!mission.test(initial),id+' · 默认参数已是答案')
 const legal=conditions(c),solved=[]
 for(const vals of legal){
  const model=c.build(vals)
  text(model.question,id);assert.equal(model.steps.length,4,id+' · 需要四步讲解')
  for(const step of model.steps)for(const field of ['title','body','formula'])text(step[field],id+' '+String(vals)+' '+field)
  if(mission.test(vals))solved.push(vals)
 }
 assert(solved.length,id+' · 无法达到挑战目标')
 const task=makeTask(c,initial,'','课堂验收')
 assert(assess(makeWork(task,{values:solved[0],answer:key}),task).challenge)
 return {states:legal.length,correct:solved.length,example:solved[0]}
}
