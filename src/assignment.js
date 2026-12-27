import {catalog,normalize} from './library.js'
import {missions} from './missions.js'

// The teacher and learner use the same bounded domain. Ignore all imported
// claims of success. Recompute both results from the submitted values.
function fail(why){throw new Error(why)}
function text(x,max){return typeof x==='string'&&x.length<=max&&!/[\u0000-\u0008\u000b-\u001f]/.test(x)}
const taskKind='jianli.assignment/1',workKind='jianli.observation/1'
function params(c,v){
 if(!Array.isArray(v)||v.length!==c.params.length||!normalize(c,v).every((x,i)=>x===v[i]))fail('参数超出本课可调范围，或不符合步长。')
 return [...v]
}
export function makeTask(c,values,question='',key=''){
 return parseTask({kind:taskKind,course:c.id,version:c.version,values,question,key})
}
export function parseTask(raw){
 if(!raw||raw.kind!==taskKind)fail('文件不是本版本的课堂任务。')
 const {course,version,values,question,key}=raw
 const c=catalog.find(x=>x.id===course)
 if(!c||version!==c.version)fail('找不到匹配的课程版本，请使用同一版本的课堂文件。')
 if(!text(question,320)||!text(key,40))fail('补充问题或任务代号有误。')
 return {kind:taskKind,course,version,values:params(c,values),question,key}
}
export function makeWork(task,{values,answer,alias='',note=''}){
 return assess({kind:workKind,task,values,answer,alias,note}).work
}
export function assess(raw,expected){
 if(!raw||raw.kind!==workKind)fail('请选择学生导出的观察报告。')
 const {answer,alias,note}=raw
 const task=parseTask(raw.task)
 if(expected&&JSON.stringify(task)!==JSON.stringify(parseTask(expected)))fail('报告与当前任务不匹配。')
 const c=catalog.find(x=>x.id===task.course)
 const values=params(c,raw.values)
 if(!Number.isInteger(answer)||answer<0||answer>=c.quiz[1].length)fail('缺少随堂练习选项。')
 if(!text(alias,32)||!text(note,1000))fail('代号或观察说明不符合要求。')
 const work={kind:workKind,task,values,answer,alias,note}
 return {work,course:c,challenge:!!missions[task.course].test(values),correct:answer===c.quiz[2]}
}
export function readObservation(raw){
 if(raw?.kind===taskKind)return {task:parseTask(raw)}
 return {report:assess(raw)}
}

