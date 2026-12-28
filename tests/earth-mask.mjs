// node tests/earth-mask.mjs after building the offline classroom
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {models} from '../src/models.js'
import {catalog} from '../src/library.js'
import {makeKit,dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const lessons=['planets','earth','moon','orbit']
const restore=geometryCanvas()
let data,previous
try{
 for(const id of lessons){
  const k=makeKit(),textures=[]
  models[id](k,catalog.find(c=>c.id===id).params.map(p=>p.value),0)
  k.root.traverseVisible(o=>{
   const u=o.material?.uniforms,texture=(u?.continents??u?.mask)?.value
   if(texture){
    assert.equal(texture,o.material.map,'纹理未交给场景释放')
    textures.push(texture)
   }
  })
  assert.equal(textures.length,id==='planets'?2:1,id)
  const [texture]=textures
  assert.equal(new Set(textures).size,1)
  assert.notEqual(texture,previous)
  previous=texture
  data??=texture.image.data
  assert.equal(data,texture.image.data)
  let releases=0
  texture.addEventListener('dispose',()=>releases++)
  dispose(k.root)
  assert.equal(releases,1)
 }
}finally{restore()}

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1310,height:864}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
 for(const id of lessons){
  await page.goto(new URL('../dist/lesson.html#'+id,import.meta.url).href)
  const view=page.locator('#viewport[data-ready="'+id+'"]')
  await view.waitFor()
  for(const t of [0,1370,2480,3680]){
   await page.locator('#timeline').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'))},t)
   await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
   assert(await view.locator('canvas').evaluate(el=>!el.getContext('webgl2').isContextLost()))
   if(process.env.REVIEW_STUDIO)await view.screenshot({path:'.cache/globe-'+id+'-'+t+'.png'})
  }
  assert.deepEqual(errors,[],id+' '+errors.join('\n'))
 }
}finally{await browser.close()}
console.log('四课共享海陆数据，逐场景释放，16 个课堂画面无着色器错误')
