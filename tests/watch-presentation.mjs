import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {buildWatch} from '../src/horology-models.js'
import {makeKit,dispose} from '../src/primitives.js'

// Inspect the expanded sidewalls, not just the pitch circles or the flat
// faces. Each wall quad contributes one edge from its triangle at z=0.
function profile(wheel){
 const gear=wheel.children.find(o=>o.userData.teeth)
 const p=gear.geometry.attributes.position,edges=[]
 let radius=0
 for(let i=0;i<p.count;i+=3){
  const triangle=[i,i+1,i+2]
  const base=triangle.filter(j=>p.getZ(j)===0)
  if(base.length!==2||!triangle.some(j=>p.getZ(j)>0))continue
  const edge=base.map(j=>({x:p.getX(j),y:p.getY(j)}))
  for(const {x,y} of edge)radius=Math.max(radius,Math.hypot(x,y))
  edges.push(edge)
 }
 const {teeth,pitchRadius}=gear.userData
 assert(radius>pitchRadius&&edges.length>=4*teeth)
 return {edges,teeth,radius}
}
function distanceSquared(p,a,b){
 const dx=b.x-a.x,dy=b.y-a.y
 const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)))
 return (p.x-a.x-t*dx)**2+(p.y-a.y-t*dy)**2
}
const side=(a,b,p)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)
function gap(a,b,c,d){
 if(side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0)return 0
 return Math.min(distanceSquared(a,c,d),distanceSquared(b,c,d),distanceSquared(c,a,b),distanceSquared(d,a,b))
}
const samples=256
function verifyPair(engine,driver,follower){
 const A=profile(driver),B=profile(follower)
 const dx=follower.position.x-driver.position.x,dy=follower.position.y-driver.position.y
 const span=Math.hypot(dx,dy),axis=Math.atan2(dy,dx)
 assert(A.radius+B.radius>span,'disengaged teeth')
 engine.advanceAt(0)
 const starts=[driver.rotation.z,follower.rotation.z]
 engine.advanceAt(1)
 const speeds=[driver.rotation.z-starts[0],follower.rotation.z-starts[1]]
 const period=2*Math.PI/Math.abs(speeds[0]*A.teeth)
 assert(Math.abs(speeds[0]*A.teeth+speeds[1]*B.teeth)<1e-10)
 // The motion repeats once per tooth. Allow for the maximum travel of
 // both tips from the nearest sample, including between sampled frames.
 const travel=(A.radius*Math.abs(speeds[0])+B.radius*Math.abs(speeds[1]))*period/(2*samples)
 let min=Infinity
 for(let i=0;i<=samples;i++){
  function nearContact({edges},j){
   const q=starts[j]+speeds[j]*period*i/samples-axis,c=Math.cos(q),s=Math.sin(q)
   const result=[]
   for(const [u,v] of edges){
    const x1=c*u.x-s*u.y+j*span,x2=c*v.x-s*v.y+j*span
    if(Math.max(x1,x2)<span-B.radius-travel||Math.min(x1,x2)>A.radius+travel)continue
    result.push([{x:x1,y:s*u.x+c*u.y},{x:x2,y:s*v.x+c*v.y}])
   }
   return result
  }
  const right=nearContact(B,1)
  for(const [a,b] of nearContact(A,0))for(const [c,d] of right){
   if(Math.max(a.y,b.y)<Math.min(c.y,d.y)-travel||Math.max(c.y,d.y)<Math.min(a.y,b.y)-travel)continue
   min=Math.min(min,gap(a,b,c,d))
  }
 }
 assert(Number.isFinite(min)&&Math.sqrt(min)>travel,driver.userData.part+' / '+follower.userData.part+' · '+A.teeth+' / '+B.teeth)
}

let pairs=0
for(let a=10;a<=16;a+=2)for(let b=36;b<=60;b+=4){
 const k=makeKit(),engine=buildWatch(k,[a,b],0,true)
 try{
  const parts=new Map()
  k.root.traverse(o=>{if(o.userData.part)parts.set(o.userData.part,o)})
  const wheel=parts.get('跨轮')
  verifyPair(engine,parts.get('分轮与管轴'),wheel)
  verifyPair(engine,parts.get('跨轮齿轴'),parts.get('时轮与套管'))
  pairs+=2
  if(a===12&&b===48){
   verifyPair(engine,parts.get('走时传动轮'),parts.get('走时从动轮'))
   pairs++
  }
  // The assembled wheel and the whole withdrawal path through the lip
  // must fit inside the inscribed circle of every polygonal casing ring.
  const swept=Math.hypot(wheel.position.x,wheel.position.y)+profile(wheel).radius
  const rings=parts.get('中壳').children.filter(o=>o.geometry.type==='LatheGeometry')
  assert(rings.length)
  for(const ring of rings){
   const {points,segments}=ring.geometry.parameters
   assert(Math.min(...points.map(p=>p.x))*Math.cos(Math.PI/segments)>swept,'中壳 · '+a+' / '+b)
  }
 }finally{dispose(k.root)}
}
console.log('腕表 · 28 组齿数 · '+pairs+' 对齿轮各 '+(samples+1)+' 个相位 · 齿侧与中壳间隙通过')

// On narrow screens the hands travel toward the right label rail as
// the watch opens. Exercise the real controls, including the tablet sidebar.
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(new URL('../dist/lab.html#watch',import.meta.url).href)
 await page.locator('#labVisual[data-ready="watch"]').waitFor()
 for(const [width,height] of [[320,680],[390,844],[480,900],[880,800],[1360,844]]){
  await page.setViewportSize({width,height})
  const issues=await page.evaluate(async()=>{
   const q=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
   const rect=e=>e.getBoundingClientRect()
   const paint=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   const change=(el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))}
   const issues=[]
   await paint()
   for(const spread of [0,75,100])for(const seconds of [36632,0,915,1830,2745]){
    change(q('#spread'),spread)
    change(q('#watchDial'),seconds)
    await paint()
    const labels=all('#callouts button:not([hidden])')
    const obstacles=all('#callouts circle,.lens,.benchTop')
    if(labels.length<3||obstacles.length<5)issues.push('标注缺失')
    for(const label of labels){
     const r=rect(label)
     for(const other of [...labels,...obstacles]){
      if(other===label)continue
      const b=rect(other)
      if(r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top)
       issues.push([spread,seconds,label.textContent,other.tagName])
     }
    }
   }
   return issues
  })
  assert.deepEqual(issues,[],width+'px · '+JSON.stringify(issues))
 }
 assert.deepEqual(errors,[])
 console.log('拆件台 · 5 种屏宽 · 75 帧拨时与展开 · 标注避让通过')
}finally{await browser.close()}
