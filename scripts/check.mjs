// Exhaustively evaluate the discrete parameter domains. This verifies the
// software contract. It cannot replace subject review of a scientific claim.
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {catalog,gradeOf,stageOf,sources} from '../src/library.js'
import {missions} from '../src/missions.js'
import {availableExhibits} from '../src/showcase.js'
import {domains} from '../src/subjects.js'
import {csv,specs,url,text,registered,verifyIndex,verifyGuide,verifyCourse} from './quality.mjs'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const groups=verifyIndex(),guides=await registered('guides','guides'),evidence=await registered('evidence','evidence')
const version=JSON.parse(fs.readFileSync('package.json','utf8')).version
const records=[],totals={},clean=s=>s.replaceAll('|','｜').replaceAll('\n',' ')
const note='已完成程序检查，待学科教师复核'
const sheets=[['课程编号','版本','学段','年级','学科','学科入口','专题','课名','路线','参数范围','参数组合','讲解步骤','参考名称','资料链接','适用条件','图鉴词条','核对状态','复核人','复核日期','意见与处理']]
const assets=new Set()
for(const d of domains)for(const s of ['','-alt'])assets.add('subject-'+d.id+s)
for(const m of availableExhibits(catalog)){
 assets.add('show-'+m.id)
 assets.add('motion-'+m.id)
 assert(evidence[m.id],m.id+' 未列技术依据')
 for(const id of m.courses||[m.id])assert(catalog.some(c=>c.id===id),id)
}
for(const c of [...catalog].sort((a,b)=>b.grade-a.grade||a.id.localeCompare(b.id))){
 const id=c.id;assets.add(id)
 const level=stageOf(c.grade)
 totals[level]=(totals[level]||0)+1
 const [name,page]=sources[c.ref]
 const inspection=verifyCourse(c),guide=guides[id],entry=evidence[id]
 verifyGuide(c,guide)
 if(entry){
  text(entry.scope,id);assert(entry.sources?.length)
  for(const [title,link,comment] of entry.sources){text(title,id);url(link);text(comment,id)}
  for(const [point,body] of entry.assembly||[]){text(point,id);text(body,id)}
 }
 const steps=c.build().steps,m=missions[id]
 records.push({id,title:c.title,version:c.version,level,grade:c.grade,subject:c.subject,...groups[id],params:c.params,
  modelLimit:c.limit,source:{name,page},lesson:c.build(),guide,evidence:entry,
  practice:{question:c.quiz[0],options:c.quiz[1],answer:c.quiz[1][c.quiz[2]],explanation:c.quiz[3]},
  challenge:{prompt:m.prompt,hint:m.hint,why:m.why},inspection,status:note})
 sheets.push([id,c.version,level,gradeOf(c.grade),c.subject,groups[id].domain,groups[id].topic,c.title,groups[id].path,specs(c),inspection.states,
 steps.map(s=>s.title).join(' → '),name,page,c.limit,guide.terms.map(([s])=>s).join('、'),note,'','',''])
}
for(const key of assets){
 const file='art/'+key+'.webp'
 assert(fs.existsSync(file)&&fs.statSync(file).size>600,'缺少预览图 '+file)
 const bytes=fs.readFileSync(file)
 assert.equal(bytes.toString('ascii',8,12),'WEBP',file)
 if(key.startsWith('motion-'))assert(bytes.includes('ANMF'),file+' 缺少动画帧')
}
const count=records.reduce((n,r)=>n+r.inspection.states,0)
const summary={version,lessons:records.length,levels:totals,states:count,steps:count*4,
 concepts:records.reduce((n,r)=>n+r.guide.terms.length,0),review:note}
const ledger=['# 课堂模型核对索引','',
 '此表由 `npm run check` 根据实际注册的课程、参数、模型和资料生成。每课留有审核人、日期及核对意见栏位，填写前请另存 CSV 以避免再次生成时覆盖。','',
 '当前版本 '+version+' 共 '+summary.lessons+' 课，'+summary.concepts+' 个图鉴词条。检查 '+count+' 组合法输入及 '+count*4+' 条分步输出，并验证每项挑战可以达到目标。程序检查能发现无效数值、越界、缺项和部分逻辑问题，不能代替学科审核。','',
 '[可填写的核对表](./课程核对表.csv)　[含图鉴、公式、测验、示例与来源的 JSON](./课程档案.json)','',
 '| 编号 | 课程 | 推荐年级 | 覆盖参数组 | 图鉴词条 | 参考依据 |','| --- | --- | --- | ---: | ---: | --- |',
 ...records.map(c=>'| '+[c.id,clean(c.title),gradeOf(c.grade),c.inspection.states,c.guide.terms.length,'['+clean(c.source.name)+'](<'+c.source.page+'>)'].join(' | ')+' |'),''].join('\n')
const docs={'核对索引.md':ledger,'课程核对表.csv':csv(sheets),'课程档案.json':JSON.stringify({summary,records},null,2)+'\n'}
if(process.argv.includes('--write')){
 fs.mkdirSync('docs',{recursive:true})
 for(const [file,data] of Object.entries(docs))fs.writeFileSync('docs/'+file,data)
}
if(process.argv.includes('--strict')){
 for(const [file,data] of Object.entries(docs))assert(fs.existsSync('docs/'+file)&&fs.readFileSync('docs/'+file,'utf8')===data,'请先更新 '+file)
}
console.log(JSON.stringify(summary,null,2))

