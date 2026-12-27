import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
const [w=1440,h=900,target='home',...steps]=process.argv.slice(2)
const page=target.startsWith('experiment/')?'experiment':target.startsWith('experiments')||target.startsWith('discover')?'index':target.startsWith('lab/')?'lab':target==='home'||target==='labs'||target.startsWith('subject/')||target.startsWith('grade/')?'index':'lesson'
const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const pg=await b.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:1,reducedMotion:'reduce'})
pg.on('pageerror',e=>console.log(e));pg.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text().slice(0,220))})
try{
 await pg.goto(pathToFileURL(path.resolve('dist/'+page+'.html')).href+'#'+target.replace(/^(?:lab|experiment)\//,''))
 await pg.waitForTimeout(850)
 for(let selector of steps){await pg.locator(selector).first().click({timeout:2400});await pg.waitForTimeout(290)}
 console.log(await pg.evaluate(()=>({title:document.title,width:document.documentElement.scrollWidth,screen:document.documentElement.clientWidth,models:document.querySelectorAll('canvas').length,ready:document.querySelector('#viewport,#bench')?.dataset.ready,loaded:performance.getEntriesByType('resource').map(x=>x.name.split('/').pop()).filter(s=>s.endsWith('.js'))})))
 await pg.screenshot({path:'.cache/'+(process.env.LOOK||'view')+'.png',fullPage:process.env.FULL==='yes'})
}finally{await b.close()}
