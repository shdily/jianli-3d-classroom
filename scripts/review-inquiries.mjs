// Check every published pair in the generated offline viewer. Work can be
// resumed at the first unverified id or narrowed to a single school stage.
import {chromium} from 'playwright-core'
import {parseArgs} from 'node:util'
import {fileURLToPath} from 'node:url'
import {mkdirSync,writeFileSync,readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {activities} from '../src/activities.js'
import {catalog} from '../src/library.js'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const {values:{phase,from,limit,shots,resume,workers='1'}}=parseArgs({options:{
 resume:{type:'boolean'},workers:{type:'string'},
 phase:{type:'string'},from:{type:'string'},limit:{type:'string'},shots:{type:'boolean'}
}})
assert(/^[1-4]$/.test(workers),'浏览器并行页数应为 1 到 4')
const subset=activities.filter(t=>!phase||t.id[0]===phase)
const at=from?subset.findIndex(t=>t.id===from):0
assert(at>=0&&subset.length,'没有匹配到学段或起始编号')
if(limit!=null)assert(Number.isInteger(+limit)&&+limit>0)
const selection=subset.slice(at,limit?at+Number(limit):undefined)
const dir='.cache/inquiry-review'
mkdirSync(dir,{recursive:true})
// Never reuse a pass for a changed build, test, browser or activity.
const fingerprint=()=>{
 const h=createHash('sha256')
 for(const name of ['scripts/review-inquiries.mjs','dist/lesson.html',...readdirSync('dist/assets').sort().map(n=>'dist/assets/'+n)]){
  h.update(name);h.update(readFileSync(name))
 }
 return h.digest('hex')
}
const build=fingerprint()
const lessons=new Map(catalog.map(c=>[c.id,c]))
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const version=browser.version()
const widths=new Map(activities.map((x,i)=>[x.id,[360,1360,390,1024][i%4]]))
const signature=x=>createHash('sha256').update(JSON.stringify([build,version,x,widths.get(x.id)])).digest('hex')
const tasks=selection.filter(x=>{
 if(!resume||shots)return true
 try{return JSON.parse(readFileSync(dir+'/'+x.id+'.json','utf8')).signature!==signature(x)}
 catch{return true}
})
const queue=tasks.values()
let passed=0,failed=false
async function review(){
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('requestfailed',r=>errors.push(r.url()))
 page.setDefaultTimeout(10000)
 const q=s=>page.locator(s)
 const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
 for(const x of queue){
  if(failed)return
  const c=lessons.get(x.course)
  try{
   const width=widths.get(x.id)
   await page.setViewportSize({width,height:840})
   await page.goto(new URL('../dist/lesson.html?activity='+x.id+'#'+x.course,import.meta.url).href)
   await q('#viewport[data-ready="'+x.course+'"]').waitFor()
   await q('[data-trial="0"]').waitFor()
   for(const [i,v] of [x.a,x.b].entries()){
    if(i)await q('[data-trial="1"]').click()
    await settle()
    assert.deepEqual(await q('[data-idx]').evaluateAll(ns=>ns.map(el=>el.valueAsNumber)),v)
    assert.equal(await q('[data-trial="'+i+'"]').getAttribute('aria-pressed'),'true')
    assert.equal(await q('#question').textContent(),x.question)
    assert((await q('.trialBoard .formula').textContent()).endsWith(c.build(v).steps[x.step].formula))
    const result=await page.evaluate(()=>{
     const canvas=document.querySelector('#viewport canvas')
     const controls=[...document.querySelectorAll('.inquiryControls button,.inquiryControls a')]
     return {
      overflow:Math.max(document.body.scrollWidth,document.documentElement.scrollWidth)-innerWidth,
      available:canvas.width>0&&canvas.height>0&&!canvas.getContext('webgl2').isContextLost(),
      clipped:controls.filter(el=>{
       const r=el.getBoundingClientRect()
       return r.left< -1||r.right>innerWidth+1||r.width<10||r.height<10
      }).map(el=>el.textContent)
     }
    })
    assert(result.overflow<=1,'页面超宽 '+result.overflow)
    assert(result.available,'画布不可用')
    assert.deepEqual(result.clipped,[])
    if(shots)await q('.stage').screenshot({path:dir+'/'+x.id+'-'+i+'.png'})
   }
   await q('#inquiryGuide').click()
   const detail=await q('.inquiryGuide').textContent()
   for(const s of [x.explain,x.expected,x.limit])assert(detail.includes(s),'讲解和源文件不一致，请确认构建已同步')
   assert.equal(await q('.inquiryGuide a').getAttribute('href'),x.source[1])
   assert.deepEqual(errors,[])
   writeFileSync(dir+'/'+x.id+'.json',JSON.stringify({id:x.id,course:c.id,width,a:x.a,b:x.b,source:x.source,signature:signature(x),checked:new Date().toISOString()}))
   if(++passed%10===0)console.log(passed+'/'+tasks.length,x.id)
  }catch(e){
   failed=true
   await page.screenshot({path:dir+'/failure-'+x.id+'.png',fullPage:true}).catch(()=>{})
   throw Error(x.id+' · 修复后可用 --resume 继续。'+e.message,{cause:e})
  }
 }
 await page.close()
}
try{
 const results=await Promise.allSettled(Array.from({length:Math.min(tasks.length,+workers)},review))
 assert.equal(fingerprint(),build,'审查期间课堂构建发生变化，请重新运行')
 const error=results.find(r=>r.status==='rejected')
 if(error)throw error.reason
 assert.equal(passed,tasks.length)
 console.log('离线探究实测通过 '+passed+' 项，'+passed*2+' 组条件，同一版本已验证 '+(selection.length-tasks.length)+' 项')
}finally{await browser.close()}
