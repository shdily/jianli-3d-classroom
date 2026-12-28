// node tests/free-tours.mjs [bench ...]  (the eight-step trigbench has its own player)
import assert from 'node:assert/strict'
import {benches,loadBench} from '../src/free-catalog.js'
import {dispose} from '../src/primitives.js'
import {sourceUrl,text} from '../scripts/quality.mjs'

const keys=Object.keys(benches).filter(key=>key!=='trigbench')
const selected=process.argv.slice(2)
for(const key of selected)assert(keys.includes(key),'未知的六步讲解装置 '+key)
const titles=new Map(),questions=new Map(),explanations=new Map()
const warnings=[]
const clean=s=>s.normalize('NFKC').replace(/[\s,、。!?]/gu,'')
function copy(s,where,min,max){
 text(s,where)
 assert(clean(s)&&!/^(?:待补|待定|暂无|占位|TODO|TBD|placeholder|[-—.]+)$/i.test(clean(s)),where+' 使用占位文字')
 const n=[...s.trim()].length
 if(n<min||n>max)warnings.push(where+' '+n+' 字，建议 '+min+'–'+max+' 字')
}
function unique(map,key,where){
 assert(!map.has(key),where+' 与 '+map.get(key)+' 重复')
 map.set(key,where)
}
function source(ref,key){
 assert(Array.isArray(ref)&&ref.length===2,key+' 需要资料篇名及地址')
 const [name,raw]=ref
 text(name,key+' 资料篇名')
 assert(!/https?:\/\/|待补|待定|占位|虚构|^(?:资料|来源|教材|参考资料|TODO|TBD|placeholder)$/i.test(name.trim()),key+' 无效资料篇名')
 const url=new URL(sourceUrl(raw,key))
 // Check the citation offline. Publication and factual accuracy require review.
 assert(/^https:\/\/[^/?#@\\]+(?:[/?#]|$)/i.test(raw)&&!/[\\\s<>"]/.test(raw)&&!url.port&&!url.username&&!url.password,
  key+' 需要公开的 HTTPS 资料链接')
 assert(/^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/.test(url.hostname)&&
  !/(?:^|\.)(?:example\.(?:org|com|net)|localhost|local|internal|invalid|test|example)$/.test(url.hostname)&&
  !/(?:^|\/)(?:todo|tbd|placeholder)(?:[./]|$)/i.test(url.pathname),key+' 禁止占位来源 '+raw)
}
function demonstrate(lab,values,where){
 const model=lab.create(values.slice())
 const {root,update}=model,duration=model.duration??Infinity
 assert(root?.isObject3D,where+' 缺少模型')
 try{
  assert(typeof update==='function'&&typeof duration==='number'&&duration>=0,where+' 演示接口无效')
  // A missing duration represents continuous motion in free-studio.
  // A static assembly has one meaningful frame and no playback interval.
  const end=duration===Infinity?2:duration
  let geometry=false
  for(const t of end?[0,end/2,end,0]:[0]){
   model.update(t)
   root.updateMatrixWorld(true)
   root.traverseVisible(o=>{
    if(!o.geometry?.attributes.position?.count)return
    geometry=true
    assert(o.matrixWorld.elements.every(Number.isFinite),where+' 演示变换无效 '+t)
   })
  }
  assert(geometry,where+' 演示没有可见模型')
 }finally{dispose(root)}
}
async function check(key){
 const {tour}=await import('../src/free/tours/'+key+'.js')
 const {lab,guide}=await loadBench(key)
 assert.equal(guide,tour,key+' 分步讲解注册与装置不一致')
 assert(tour&&Array.isArray(tour.steps)&&tour.steps.length===6,key+' 需要六步讲解')
 copy(tour.title,key+' 标题',4,12)
 copy(tour.question,key+' 总问题',24,55)
 unique(titles,clean(tour.title),key+' 标题')
 unique(questions,clean(tour.question),key+' 总问题')
 source(tour.source,key)
 const names=new Map(),vectors=new Map(),readouts=[],answers=[]
 for(const [i,step] of tour.steps.entries()){
  const where=key+' 第'+(i+1)+'步'
  assert(Array.isArray(step)&&(step.length===5||step.length===6),where+' 字段数错误')
  const [name,values,index,question,explain,quiz]=step
  copy(name,where+' 名称',2,4)
  copy(question,where+' 问题',12,45)
  copy(explain,where+' 讲解',50,100)
  unique(names,clean(name),where+' 名称')
  unique(questions,clean(question),where+' 问题')
  unique(explanations,clean(explain),where+' 讲解')
  assert(Array.isArray(values)&&values.length===lab.slots.length,where+' 槽位数量不符')
  for(const [j,slot] of lab.slots.entries()){
   const v=values[j]
   assert(Number.isInteger(v)&&v>=0&&v<slot.options.length,where+' 无效选项 '+slot.name+' '+v)
  }
  unique(vectors,values.join(','),where+' 配置')
  if(i){
   const previous=tour.steps[i-1][1]
   assert.equal(values.filter((v,j)=>v!==previous[j]).length,1,where+' 需要只改变一个装置条件')
  }
  const {readings}=lab.solve(values.slice())
  assert(Array.isArray(readings)&&Number.isInteger(index)&&index>=0&&index<readings.length&&
   Array.isArray(readings[index])&&readings[index].length>=2,where+' 测量项无效')
  const [label,value]=readings[index]
  text(label,where+' 测量项名称')
  assert(typeof value==='string'||Number.isFinite(value),where+' 读数无效')
  const display=text(String(value),where+' 读数').trim()
  assert(!/^—(?:\s|%|$)/.test(display),where+' 选中项没有读数 '+label)
  readouts.push(label+' '+display)
  if(i===1||i===4||step.length===6){
   assert(Array.isArray(quiz)&&quiz.length===3,where+' 需要二选一')
   const [a,b,correct]=quiz
   copy(a,where+' 选项甲',1,15)
   copy(b,where+' 选项乙',1,15)
   assert.notEqual(clean(a),clean(b),where+' 选项重复')
   assert(correct===0||correct===1,where+' 正确答案索引无效')
   answers[i]=correct
  }
  demonstrate(lab,values,where)
 }
 assert.notEqual(answers[1],answers[4],key+' 第2、5步的正确答案位置应不同')
 console.log(key,tour.title,readouts.join(' · '))
 return answers.filter(Number.isInteger).length
}
const targets=selected.length?[...new Set(selected)]:keys
let quizzes=0
for(const key of targets)quizzes+=await check(key)
for(const warning of warnings)console.warn('长度提示',warning)
console.log(targets.length+' 台，'+targets.length*6+' 步，'+quizzes+' 道二选一通过，'+warnings.length+' 条长度提示')
