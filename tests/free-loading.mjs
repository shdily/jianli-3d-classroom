import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {benches,loadBench} from '../src/free-catalog.js'
import {diagram} from '../src/bench-diagrams.js'

// A direct link to the last question exercises the follow-up lists as
// well as new benches that only have a core set. Reload for a cold route.
const base=new URL('../dist/',import.meta.url)
const names={p:'primary',m:'middle',h:'high',u:'college'}
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 page.setDefaultTimeout(12000)
 const files=[],errors=[],chunks=new Map(),ids=[]
 page.on('pageerror',error=>errors.push(error.message))
 page.on('requestfailed',r=>errors.push(r.url()))
 page.on('request',r=>{
  const name=r.url().split('/').at(-1)
  if(name.startsWith('free-')&&name.endsWith('.js')&&!name.startsWith('free-studio.'))files.push(name)
 })
 for(const key of Object.keys(benches)){
  const {investigations}=await loadBench(key)
  assert(diagram(key).startsWith('data:image/svg+xml,'),key)
  await page.goto('about:blank')
  files.length=0
  const id=investigations.at(-1).id
  await page.goto(new URL('index.html#experiments/free/'+key+'?task='+id,base).href)
  await page.locator('.freeStudio[data-ready="'+key+'"]').waitFor()
  assert.equal(await page.locator('#freeTask').inputValue(),id)
  const actual=await page.locator('#freeTask option').evaluateAll(rows=>rows.slice(1).map(o=>o.value))
  assert.deepEqual(actual,investigations.map(x=>x.id),key)
  assert.equal(files.length,1,files.join(', '))
  assert(files[0].startsWith('free-'+(names[key]??key)+'.'),files[0])
  chunks.set(key,readFileSync(new URL('assets/'+files[0],base),'utf8'))
  ids.push(...actual.map(id=>[key,id]))
 }
 for(const [key,source] of chunks)for(const [owner,id] of ids){
  assert.equal(source.includes('"'+id+'"')||source.includes("'"+id+"'"),owner===key,key+' '+id)
 }
 assert.deepEqual(errors,[])
 console.log(chunks.size+' 台装置直达各加载 1 个专用包，'+ids.length+' 项探究完整且无跨装置正文')
}finally{await browser.close()}
