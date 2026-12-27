import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {catalog} from '../src/library.js'
import {parseTask,assess,makeTask,makeWork} from '../src/assignment.js'
import {pathways} from '../src/routes.js'

const all=pathways(catalog),ids=all.filter(x=>!x.project).flatMap(x=>x.ids)
assert.deepEqual(ids.sort(),catalog.map(c=>c.id).sort())
const sine=catalog.find(x=>x.id==='sine'),key=sine.quiz[2]
const t=makeTask(sine,[6,40],'你改变了哪些条件？','旋转 2')
const sample=makeWork(t,{values:[7,30],answer:key,alias:'07',note:'红色舱'})
assert(assess(sample,t).challenge&&assess(sample,t).correct)
assert(!assess({...sample,challenge:true,values:[6,40]}).challenge)
assert(!assess({...sample,correct:true,answer:(key+1)%3}).correct)
for(const bad of [{values:[6.1,40]},{values:[-1,50]},{values:['7',40]},{values:[6,40,2]},{course:'abc'},{version:'0'},{question:1},{key:'z'.repeat(41)}])assert.throws(()=>parseTask({...t,...bad}))
assert.throws(()=>assess(sample,{...t,question:'改动'}))
assert.throws(()=>assess({...sample,answer:6}))
const url=pathToFileURL(resolve('dist/index.html')).href+'#sine'
const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const errors=[],requests=[]
try{
 const page=async()=>{
  const ctx=await b.newContext({viewport:{width:1280,height:820},reducedMotion:'reduce',offline:true})
  const p=await ctx.newPage()
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
  p.setDefaultTimeout(6500)
  await p.goto(url)
  await p.waitForSelector('#viewport canvas')
  return p
 }
 const dl=async(p,selector)=>{
  const [file]=await Promise.all([p.waitForEvent('download'),p.click(selector)])
  return JSON.parse(readFileSync(await file.path(),'utf8'))
 }
 const file=(name,data)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
 const teach=await page()
 await teach.click('#classroom');await teach.click('#assign')
 await teach.fill('#taskkey',t.key);await teach.fill('#extra',t.question)
 const task=await dl(teach,'#newTask')
 assert.deepEqual(task,t)
 const student=await page()
 await student.click('#classroom');await student.setInputFiles('#taskfile',file('任务.json',task))
 await student.click('#startTask')
 await student.click('.next');assert.match(await student.locator('.board').innerText(),/条件还没有/)
 for(const [i,v] of [7,30].entries()){
  await student.locator('[data-idx="'+i+'"]').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))},v)
 }
 await student.click('.next');await student.getByText('挑战成功',{exact:true}).waitFor()
 await student.click('#assignment')
 assert(await student.locator('#sendWork').isDisabled())
 await student.click('#doQuiz');await student.click('[data-answer="'+key+'"]')
 await student.click('#assignment')
 await student.fill('#alias','07');await student.fill('#response','红色舱')
 await student.reload()
 await student.click('#assignment')
 const work=await dl(student,'#sendWork')
 assert.deepEqual(work,sample)
 await teach.click('#close');await teach.click('#classroom')
 await teach.setInputFiles('#taskfile',[
  file('海星07.json',work),
  file('错误报告.json',{...work,values:[6,40],alias:'<img src=x>',correct:true,challenge:true,answer:(key+1)%3}),
  file('无法识别.json',{foo:'bar'})
 ])
 await teach.waitForSelector('.reports details')
 assert.equal(await teach.locator('.reports details').count(),2)
 assert.equal(await teach.locator('.reports img').count(),0)
 assert.match(await teach.locator('.reports').innerText(),/待调整/)
 await teach.locator('.reports summary').first().click()
 await teach.click('[data-replay="0"]')
 assert.deepEqual(await teach.locator('.param input').evaluateAll(ns=>ns.map(n=>+n.value)),[7,30])
 await teach.click('#paths')
 assert.equal(await teach.locator('.trailCard').count(),all.length)
 await teach.getByRole('button',{name:'跨学科',exact:true}).click()
 await teach.click('[data-trail="oasis"]')
 await teach.click('#startPath')
 const path=all.find(x=>x.id==='oasis')
 assert.equal(new URL(teach.url()).hash,'#'+path.ids[0])
 await teach.click('[data-tab="1"]');await teach.click('.next')
 assert.equal(new URL(teach.url()).hash,'#'+path.ids[1])
 await teach.click('#trail');await teach.locator('[data-station]').last().click()
 await teach.click('[data-tab="1"]');await teach.click('.next')
 assert.equal(await teach.locator('h2').innerText(),'路线回顾')
 assert.deepEqual(requests,[]);assert.deepEqual(errors,[])
 console.log('课堂任务通过 · 2 个独立浏览器环境 · 草稿恢复、文件复算、篡改与格式错误、路线回顾、零网络请求')
}finally{await b.close()}
