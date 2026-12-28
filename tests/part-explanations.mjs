// node tests/part-explanations.mjs [--strict] [--json] [courseId ...]
import {readdirSync} from 'node:fs'
import {catalog,normalize,stageOf} from '../src/library.js'
import {models} from '../src/models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {lessonSheet} from '../src/lesson-parts.js'

const args=new Set(process.argv.slice(2))
const strict=args.delete('--strict'),json=args.delete('--json')
for(const id of args)if(!catalog.some(c=>c.id===id))throw Error('未知课程或选项 '+id)
const courses=catalog.filter(c=>!args.size||args.has(c.id))
const presets={value:'默认',min:'最小',max:'最大'}
const phases=[0,.25,.347,.5,.75,1]
const maxName=9
const generic=/^(?:线条与刻度|点集|圆盘|锥形结构|杆与线段|圆柱结构|球状结构|曲线与管道|环形结构|板与方块|平面区域|曲面与轮廓|其余结构)$/
// Only the suffix added by studyParts represents an arbitrary split.
// Labels such as 配体 A and 配体 B have independent meanings.
const split=/ · [AB]$/
const context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>context})}

// Match the model-pack definitions and secondary field-guide lookup used
// by lazy-models.js and lesson-inspection.js without loading the browser UI.
const definitions={},guides={}
const src=new URL('../src/',import.meta.url)
for(const file of readdirSync(src).filter(f=>f.endsWith('-models.js'))){
 const pack=await import(new URL(file,src))
 if(!pack.parts)continue
 const family=file.replace('-models.js','Models')
 for(const id of Object.keys(pack[family]))definitions[id]=pack.parts
}
for(const file of readdirSync(new URL('guides/',src)).filter(f=>f.endsWith('.js'))){
 Object.assign(guides,(await import(new URL('guides/'+file,src))).guides)
}

const counts=()=>({courses:0,scenes:0,frames:0,groups:0,generic:0,divided:0,emptyFrames:0,
 singleFrames:0,emptyGroups:0,longNames:0,missingNotes:0,guideOnly:0,unexplained:0,errors:0})
const kinds={generic:'几何通名',divided:'机械 A/B',emptyFrames:'没有可见组',singleFrames:'仅一组',
 emptyGroups:'空组或无名',longNames:'名称过长',guideOnly:'仅图鉴补充',unexplained:'缺少讲解',errors:'执行失败'}
function audit(course){
 const {id,title}=course,stage=stageOf(course.grade)
 const row={id,title,stage,...counts(),courses:1}
 const labels=new Set(),details=new Map()
 const terms=guides[id]?.terms||[]
 let location
 function flag(kind,name){
  row[kind]++
  const key=kind+'/'+name
  if(!details.has(key))details.set(key,{kind,name,first:location,count:0})
  details.get(key).count++
 }
 function inspect(list){
  row.frames++
  row.groups+=list.length
  if(!list.length)flag('emptyFrames','无部件')
  if(list.length===1)flag('singleFrames',list[0].name)
  for(const part of list){
   const name=part.name?.trim()||''
   labels.add(name)
   if(!name||!part.body.children.length||!Number.isFinite(part.diameter)||part.diameter<=0)
    flag('emptyGroups',name||'无名称')
   if(generic.test(name.replace(split,'')))flag('generic',name)
   if(split.test(name))flag('divided',name)
   if([...name].length>maxName)flag('longNames',name)
   if(!part.note?.trim()){
    row.missingNotes++
    const term=terms.find(([n])=>n===name||n.length>=2&&name.includes(n))
    flag(term?.[1]?.trim()?'guideOnly':'unexplained',name)
   }
  }
 }
 for(const [key,label] of Object.entries(presets))for(let step=0;step<4;step++){
  const kit=makeKit()
  const values=normalize(course,course.params.map(p=>p[key]))
  location=label+'/第'+(step+1)+'步'
  try{
   models[id](kit,values,step)
   row.scenes++
   for(const phase of phases){
    location=label+'/第'+(step+1)+'步/'+phase
    kit.ticks.forEach(fn=>fn(phase))
    kit.flush?.()
    const sheet=lessonSheet(kit,course,definitions[id])
    try{inspect(sheet.list)}finally{sheet.dispose()}
   }
  }catch(error){
   flag('errors',error.message)
  }finally{dispose(kit.root)}
 }
 return {...row,labels:[...labels],details:[...details.values()]}
}

// Ratios are weighted by visible group occurrences across sampled frames.
function ratios(row){
 const percent=n=>row.groups?(100*n/row.groups).toFixed(1)+'%':'—'
 return {...row,missingRate:percent(row.missingNotes),unexplainedRate:percent(row.unexplained)}
}
function summary(x){
 return x.scenes+' 场景，'+x.frames+' 帧，'+x.groups+' 组次，通名 '+x.generic+'，A/B '+x.divided+
  '，空帧 '+x.emptyFrames+'，单组帧 '+x.singleFrames+'，空组 '+x.emptyGroups+'，超长 '+x.longNames+
  '，缺部件注释 '+x.missingNotes+' ('+x.missingRate+')，图鉴也无解释 '+x.unexplained+' ('+x.unexplainedRate+')，错误 '+x.errors
}
const stages={},total=counts(),rows=[]
if(!json)console.log('默认、最小、最大参数各四步，进度 '+phases.join(' / ')+'，名称超过 '+maxName+' 字符列入复核。')
for(const course of courses){
 const row=ratios(audit(course))
 rows.push(row)
 const stage=stages[row.stage]??=counts()
 for(const key of Object.keys(total)){
  stage[key]+=row[key]
  total[key]+=row[key]
 }
 if(!json){
  console.log(row.stage,row.id,row.title,summary(row))
  for(const [kind,label] of Object.entries(kinds)){
   const list=row.details.filter(item=>item.kind===kind)
   if(list.length)console.log('  '+label+'　'+list.map(x=>x.name+' ×'+x.count+' ('+x.first+')').join('、'))
  }
 }
}
delete globalThis.document
for(const key of Object.keys(stages))stages[key]=ratios(stages[key])
if(json)console.log(JSON.stringify({phases,maxName,rows,stages,total:ratios(total)}))
else{
 for(const [stage,row] of Object.entries(stages))console.log(stage+'汇总',row.courses+' 课',summary(row))
 console.log('合计',total.courses+' 课',summary(ratios(total)))
}
if(total.errors||total.emptyFrames||total.emptyGroups||strict&&(total.generic||total.divided||total.missingNotes||total.singleFrames||total.longNames))process.exitCode=1
