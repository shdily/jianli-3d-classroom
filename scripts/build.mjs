// Independent page entries, lazy lesson families, one shared 3D runtime.
// Classic chunks use script tags so a complete copy of dist works on file://.
import fs from 'node:fs'
import path from 'node:path'
import webpack from 'webpack'
import {fileURLToPath} from 'node:url'
import {transform,build} from 'esbuild'
import {createHash} from 'node:crypto'
import {catalog,stageOf,gradeOf} from '../src/library.js'
import {models} from '../src/models.js'
import {missions} from '../src/missions.js'
import {groupCatalog} from '../src/subjects.js'
import {cards,summaries} from './workshops.mjs'
import {exhibits} from '../src/showcase.js'
import {activities} from '../src/activities.js'
import {benches,levels,loadBench} from '../src/free-catalog.js'
import {topics} from '../src/bench-topics.js'
import {supplements} from '../src/free-supplements.js'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const read=f=>fs.readFileSync(f,'utf8'),write=(f,x)=>fs.writeFileSync(f,x)
const version=JSON.parse(read('package.json')).version
const guides={},terms={}
for(const file of fs.readdirSync('src/guides').filter(s=>s.endsWith('.js'))){
 const module=await import('../src/guides/'+file)
 for(const id of Object.keys(module.guides)){
  if(guides[id])throw Error('图鉴重复 '+id)
  guides[id]=file.slice(0,-3)
  terms[id]=module.guides[id].terms.map(([label])=>label)
 }
}
const packs={}
for(const [,name] of read('src/models.js').matchAll(/import\s*\{\s*(\w+)Models\s*\}/g)){
 const module=await import('../src/'+name+'-models.js')
 for(const id of Object.keys(module[name+'Models'])){
  if(packs[id])throw new Error('模型编号重复 '+id)
  packs[id]=name
 }
}
if(new Set(groupCatalog(catalog).flatMap(d=>d.lessons)).size!==catalog.length)throw new Error('存在未分类课程')
for(const c of catalog)if(!models[c.id]||!packs[c.id]||!missions[c.id])throw new Error('注册不完整 '+c.id)
const slim=catalog.map(({id,title,subject,grade})=>({id,title,subject,grade,stage:stageOf(grade)})).sort((a,b)=>b.grade-a.grade)
const compact=catalog.map(c=>({...slim.find(x=>x.id===c.id),gradeLabel:gradeOf(c.grade),question:c.build().question}))
const finder={}
// Only put question titles, prompts and control names in the lazy search chunk.
// Keep the detailed explanations and 3D apparatus in their own course bundles.
const practice={inquiry:[],studio:[]}
for(const c of catalog){
 const text=c.build()
 finder[c.id]={terms:terms[c.id]||[],words:[...c.params.map(p=>p.label),...text.steps.flatMap(s=>[s.title,s.formula])].join(' ')}
}
const byId=new Map(catalog.map(c=>[c.id,c]))
// Direct inquiry links block model setup until the experiment's initial
// conditions are known. Keep each course together, packing neighbours into
// small classic chunks so file:// works without fetching a JSON manifest.
function inquiryModules(){
 const modules={},units=[],courses={},lists=[]
 const lazy=(name,data)=>{
  modules[name]='export default '+JSON.stringify(data)
  return '()=>import(/* webpackChunkName: "'+name+'" */ "virtual:'+name+'")'
 }
 for(const level of Object.keys(levels)){
  const rows=activities.filter(x=>x.id[0]===level)
  const cards=rows.map(({id,course,title,question})=>({id,course,title,question}))
  const byCourse=new Map()
  for(const x of rows){
   if(!byCourse.has(x.course))byCourse.set(x.course,[])
   byCourse.get(x.course).push(x)
  }
  const first=units.length
  let group=[],bytes=0
  const flush=()=>{
   if(!group.length)return
   units.push(lazy('inquiry-unit-'+level+'-'+(units.length-first),group))
   group=[];bytes=0
  }
  for(const [course,items] of byCourse){
   const size=Buffer.byteLength(JSON.stringify(items))
   if(bytes+size>32*1024)flush()
   if(Object.hasOwn(courses,course))throw Error('探究学段不一致 '+course)
   courses[course]=units.length
   group.push(...items);bytes+=size
  }
  flush()
  lists.push(level+':'+lazy('inquiry-list-'+level,cards))
 }
 modules['inquiry-loaders']='export const list={'+lists.join(',')+'},units=['+units.join(',')+'],courseUnit='+JSON.stringify(courses)
 // Use the same chunk name as the apparatus so its follow-up questions
 // arrive in the same request, even when opened directly from file://.
 const benchNames={p:'primary',m:'middle',h:'high',u:'college'}
 const loads=Object.entries(supplements).map(([key,read])=>{
  if(!Object.hasOwn(benches,key))throw Error('没有对应装置的补充题 '+key)
  const load=lazy('free-'+(benchNames[key]??key),read())
  return JSON.stringify(key)+':'+load+'.then(m=>m.default)'
 })
 modules['free-supplements']='export const supplements={'+loads.join(',')+'}'
 return [
  new webpack.NormalModuleReplacementPlugin(/^\.\/free-supplements\.js$/,'virtual:free-supplements'),
  new webpack.experiments.schemes.VirtualUrlPlugin(modules)
 ]
}
const axis=x=>x.a.findIndex((n,i)=>n!==x.b[i])
for(const x of activities){
 const variable=byId.get(x.course).params[axis(x)].label
 practice.inquiry.push([x.id,x.course,x.title,x.question,variable])
}
const walkTitles={}
for(const [key,{level}] of Object.entries(benches)){
 const {lab,investigations,guide}=await loadBench(key)
 if(!guide&&!lab.setupTour)throw Error('未提供分步讲解 '+key)
 walkTitles[key]=guide?[guide.title,...guide.steps.map(s=>s[0])]:['从螺旋到正弦']
 const questions=investigations.map(x=>[x.id,x.title,x.question,axis(x)])
 practice.studio.push([key,levels[level],lab.title,lab.slots.map(slot=>slot.name),questions])
}
// Keep discovery independent of both the task index and the 3D runtime.
const linkedLessons={},linkedBenches={}
const directory=practice.studio.map(([key,stage,title,slots,questions])=>{
 const [topic,question,course]=topics[key]
 if(course){
  const lesson=slim.find(c=>c.id===course)
  if(!lesson)throw Error('装置关联课程不存在 '+course)
  linkedLessons[key]=[course,lesson.stage,lesson.title]
  ;(linkedBenches[course]??=[]).push([key,stage,title])
 }
 return {key,stage,title,slots,topic,question,count:questions.length,walk:walkTitles[key]}
})
const dir=path.resolve('dist'),assets=dir+'/assets',temp=path.resolve('.cache/assets-'+process.pid)
fs.mkdirSync(assets,{recursive:true})
fs.mkdirSync(temp,{recursive:true})
const compiler=webpack({
 context:process.cwd(),mode:'production',devtool:false,target:['web','es2020'],
 entry:{home:'./src/home.js',lesson:'./src/app.js',lab:'./src/lab.js',experiment:'./src/experiment.js'},
 output:{path:temp,filename:'[name].[contenthash:10].js',chunkFilename:'[name].[contenthash:10].js',publicPath:'assets/',chunkLoading:'jsonp',chunkLoadTimeout:15000,uniqueName:'jianli3d'},
 plugins:[...inquiryModules(),new webpack.DefinePlugin({
  __BENCH_DIRECTORY__:JSON.stringify(directory),__LINKED_LESSONS__:JSON.stringify(linkedLessons),__LINKED_BENCHES__:JSON.stringify(linkedBenches),
  __MODEL_PACKS__:JSON.stringify(packs),__GUIDE_FILES__:JSON.stringify(guides),__FINDER__:JSON.stringify(finder),__PRACTICE__:JSON.stringify(practice),__CATALOG__:JSON.stringify(compact),__EXPERIMENTS__:JSON.stringify(cards),__VERSION__:JSON.stringify(version)})],
 optimization:{moduleIds:'deterministic',chunkIds:'deterministic',minimize:false,splitChunks:{chunks:'all',minSize:8500,cacheGroups:{
   three:{name:'webgl',test:/[\\/]node_modules[\\/]three[\\/]/,priority:50,enforce:true,reuseExistingChunk:true},
   icons:{name:'icons',test:/[\\/]node_modules[\\/]lucide[\\/]/,priority:48,enforce:true,reuseExistingChunk:true},
   defaultVendors:false
 }}},performance:{hints:false},stats:'errors-warnings'
})
try{
 const stats=await new Promise((resolve,reject)=>compiler.run((err,stats)=>err?reject(err):resolve(stats)))
 if(stats.hasErrors()||stats.hasWarnings())console.log(stats.toString({all:false,warnings:true,errors:true}))
 if(stats.hasErrors())throw Error('打包失败')
 const active=new Set()
 for(const filename of fs.readdirSync(temp)){
  if(!filename.endsWith('.js'))continue
  const src=read(temp+'/'+filename)
  const {code}=await transform(src,{loader:'js',minify:true,target:'es2020',charset:'utf8',legalComments:'none'})
  write(assets+'/'+filename,code)
  active.add(filename)
 }
 const notices=['three/LICENSE','lucide/LICENSE','webpack/LICENSE'].map(f=>f+'\n'+read('node_modules/'+f)).join('\n\n')
 write('dist/THIRD-PARTY.txt',(fs.existsSync('LICENSE')?read('LICENSE')+'\n\n':'')+notices)
 fs.mkdirSync('dist/art',{recursive:true})
 // Only the public catalogue and the two sets of subject art are deliverable.
 const images=new Set([...cards.map(c=>'exp-'+c.id),...catalog.map(c=>c.id),...exhibits.flatMap(e=>['show-'+e.id,'motion-'+e.id]),
  ...groupCatalog(catalog).flatMap(d=>['subject-'+d.id,'subject-'+d.id+'-alt'])])
 for(const slug of images){
  const f=slug+'.webp',src='art/'+f
  if(!/^[a-zA-Z0-9_-]+\.webp$/.test(f)||!fs.lstatSync(src).isFile())throw Error('无效的课程封面 '+f)
  fs.copyFileSync(src,'dist/art/'+f)
 }
 write('dist/experiments.json',JSON.stringify(summaries,null,2))
 write('dist/catalog.json',JSON.stringify(slim,null,2))
 // Give the small opening script the exact dependencies of the selected
 // scene, including common split chunks. Keep unrelated lesson code lazy.
 const jsFiles=key=>stats.compilation.namedChunkGroups.get(key).getFiles().filter(f=>f.endsWith('.js'))
 const opening=exhibits.map(({id,name,subject,prompt,modes,width,height})=>({
  id,name,subject,prompt,modes,width,height,stage:slim.find(c=>c.id===id).stage,files:jsFiles('model-'+packs[id])
 }))
 const entry=await build({entryPoints:['src/hero-start.js'],bundle:true,write:false,minify:true,charset:'utf8',
  target:'es2020',define:{__OPENING_SCENES__:JSON.stringify(opening),__VIEWER_ASSETS__:JSON.stringify(jsFiles('exhibit'))}})
 const boot=entry.outputFiles[0].contents,first='opening.'+createHash('sha256').update(boot).digest('hex').slice(0,10)+'.js'
 write(assets+'/'+first,boot);active.add(first)
 for(const [name,file] of [['home','index'],['lesson','lesson'],['lab','lab'],['experiment','experiment']]){
  const cssFiles=name==='experiment'?['app','instrument','experience','experiment']:name==='lab'?['app','instrument','experience','lab']:name==='home'?['app','instrument','experience','home']:['app','themes','instrument','experience','study','field-guide']
  if(name==='home')cssFiles.push('study-start','free-studio')
  cssFiles.push('errata')
  const css=cssFiles.map(x=>read('src/'+x+'.css')).join('\n')
  const styled=(await transform(css,{loader:'css',minify:true,target:['chrome100','safari16']})).code
  const style=name+'.css';write(assets+'/'+style,styled);active.add(style)
  const scripts=stats.compilation.entrypoints.get(name).getFiles().filter(f=>f.endsWith('.js'))
  const page=read('src/'+file+'.html')
    .replace('<!--OPENING-->','<script defer fetchpriority="high" src="./assets/'+first+'"></script>')
    .replace('<!--STYLES-->','<link href="./assets/'+style+'" rel="stylesheet">')
    .replace('<!--SCRIPTS-->',scripts.map(f=>'<script defer src="./assets/'+f+'"></script>').join('\n'))
  write('dist/'+file+'.html',page)
  console.log(file+'.html',Math.round(Buffer.byteLength(page)/1024*10)/10+' KiB','| 入口脚本',scripts.join(', '))
 }
 for(const f of fs.readdirSync(assets))if(!active.has(f)&&/^[\w-]+\.[a-f0-9]{10}\.js$/.test(f))fs.unlinkSync(assets+'/'+f)
 console.log(catalog.length+' 课 · '+new Set(Object.values(packs)).size+' 组模型 · '+cards.length+' 项定量实验 · v'+version)
}finally{
 await new Promise(resolve=>compiler.close(resolve))
 fs.rmSync(temp,{recursive:true,force:true})
}
