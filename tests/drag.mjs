import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {PerspectiveCamera,Vector3} from 'three'
import {mkdtemp,cp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

// Drive the packed, offline classroom using physical pointer events. Neither
// a Stage instance nor a test-only projection hook is exposed to the page.
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const scratch=await mkdtemp(join(tmpdir(),'jl-drag-'))
const base=pathToFileURL(join(scratch,'lesson.html')).href
const failures=[]
const lessons=new Set()
let count=0
try{
 await cp(new URL('../dist/',import.meta.url),scratch,{recursive:true})
 const p=await browser.newPage({viewport:{width:1570,height:1000},reducedMotion:'reduce',offline:true})
 p.setDefaultTimeout(8500)
 p.on('pageerror',e=>failures.push(e.message))
 p.on('request',r=>{if(/^https?:/.test(r.url()))failures.push(r.url())})
 const turn=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
 const input=async(sel,value)=>{
  await p.locator(sel).evaluate((e,value)=>{e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}))},value)
  await turn()
 }
 const timeline=async()=>+(await p.locator('#timeline').inputValue())/1000
 const params=()=>p.locator('[data-idx]').evaluateAll(list=>list.map(i=>+i.value))
 async function start(id,step,dx,dy,pose){
  lessons.add(id)
  const url=base+'#'+id
  if(p.url()===url)await p.reload()
  else await p.goto(url)
  await p.locator('#viewport[data-ready="'+id+'"]').waitFor()
  await turn()
  await input('#timeline',step)
  const viewport=()=>p.evaluate(()=>{
   const el=document.querySelector('#viewport'),o=document.querySelector('.dock')
   const canvas=el.querySelector('canvas')
   const {x,y,width,height}=canvas.getBoundingClientRect()
   // Rotation now changes the field of view. Read the lens actually sent to
   // WebGL, but reconstruct the camera pose and hit locations independently.
   const gl=canvas.getContext('webgl2'),program=gl.getParameter(gl.CURRENT_PROGRAM)
   const matrix=gl.getUniform(program,gl.getUniformLocation(program,'projectionMatrix'))
   if(matrix[11]!==-1||!(matrix[5]>0))throw Error('Missing perspective projection')
   return {w:el.clientWidth,h:el.clientHeight,x,y,width,height,scale:matrix[5],dock:o.offsetHeight+parseFloat(getComputedStyle(o).bottom)}
  })
  const {w,h,x,y}=await viewport()
  const origin=[x+Math.floor(.148*w),y+Math.floor(.196*h)]
  await p.mouse.move(...origin);await p.mouse.down()
  await p.mouse.move(origin[0]+dx,origin[1]+dy);await p.mouse.up();await turn()
  const [yaw,pitch]=[pose[0]-dx*.008,pose[1]+dy*.008]
  const camera=new PerspectiveCamera()
  // Explanatory text wraps differently on each chapter, changing the canvas
  // height. Sample its new bounds before each pointer move.
  return (a,b,c=0)=>async()=>{
   const {w,h,x,y,width:canvasWidth,height:canvasHeight,dock,scale}=await viewport()
   camera.position.setFromSphericalCoords(14.7,Math.PI/2-pitch,yaw)
   camera.lookAt(0,0,0)
   camera.fov=360*Math.atan(1/scale)/Math.PI
   camera.setViewOffset(w,h,0,(dock-48)*.5,w,h);camera.updateProjectionMatrix();camera.updateMatrixWorld()
   const pt=new Vector3(a,b,c).project(camera)
   return [x+canvasWidth*(1+pt.x)*.5,y+canvasHeight*(1-pt.y)*.5]
  }
 }
 async function drag(...points){
  const [x,y]=await points.shift()()
  await p.mouse.move(x,y);await p.mouse.down()
  for(const point of points){await p.mouse.move(...await point());await turn()}
  await p.mouse.up();await turn();count++
 }
 const expected=(actual,target,what,tolerance=.012)=>{
  if(!Number.isFinite(actual)||Math.abs(actual-target)>tolerance)failures.push([what,actual,target])
 }
 const verify=async(description,values,...points)=>{
  assert.notDeepEqual(await params(),values,description+' must change a value')
  await drag(...points)
  const observed=await params()
  if(values.some((v,i)=>v!==observed[i]))failures.push([description,observed,values])
 }
 const degrees=a=>Math.PI*a/180
 const polar=(r,a,y=0,z=0,x=0)=>[x+r*Math.cos(degrees(a)),y+r*Math.sin(degrees(a)),z]
 const arc=t=>Math.PI*t/20
 const curve=(pt,t)=>pt(.012+3.938*t/90,.16+1.35*Math.sin(arc(t)),.24)
 const cabin=(pt,t)=>pt(-2.19+1.35*Math.cos(arc(t)),.16+1.35*Math.sin(arc(t)),.24+.388*.97*1.19)
 const strip=(fn,pt,arr)=>arr.map(t=>fn(pt,t))
 for(const [dx,dy] of [[-58,34],[68,-28]]){
  const graph=[.116,.133,1.041]
  let pt=await start('line',0,dx,dy,graph)
  const xy=(a,b)=>pt(a*.306,b*.306,.037)
  await verify('intercept '+dx,[2,-2],xy(0,1),xy(0,-1),xy(0,-2))
  await verify('slope '+dx,[-3,-2],xy(1,0),xy(1,-3),xy(1,-5))
  pt=await start('parabola',0,dx,dy,graph)
  await verify('vertex '+dx,[-2,2],xy(1,-2),xy(0,-1),xy(-2,2))
  const at=(id,pose,step=0)=>start(id,step,dx,dy,pose)
  pt=await at('angle',[.178,.178,1.202])
  const ray=a=>pt(...polar(2.55,a,-1.137,.256))
  await verify('angle '+dx,[140],ray(65),ray(90),ray(140))
  pt=await at('logscale',[.061,.101,1.071],3000)
  const ruler=(v,slider=false)=>pt(3.061*(Math.log10(v)-1),slider?.917:-.961,slider?.145:.185)
  await verify('logscale pivot '+dx,[6,3],ruler(2,true),ruler(6,true))
  await verify('logscale cursor '+dx,[6,8],ruler(18),ruler(48))
  pt=await at('expo',[.019,.037,1.02])
  const expo=t=>pt(-2.948+.984*t,-1.435+3.012*2**((t-6)/2),.246)
  await verify('expo '+dx,[2,1],expo(4),expo(1))
  pt=await at('clock',[0,.022,1.023])
  const hand=(units,minute=false)=>pt(...polar((minute?1.459:.917)*.806,90-30*units,0,minute?.27:.188))
  await verify('clock hour '+dx,[9,25],hand(3+25/60),hand(9+25/60))
  await verify('clock minute '+dx,[9,50],hand(5,true),hand(10,true))
  pt=await at('mirror',[0,0,1.041])
  const spot=s=>pt(.549*s,.11,.177)
  await verify('mirror left '+dx,[4,3],spot(-2),spot(-4))
  await verify('mirror right '+dx,[4,1],spot(3),spot(1))
  pt=await at('signed',[.012,.106,.985])
  await verify('signed start '+dx,[1,5],pt(-2*.39,.029,.069),pt(.39,.029,.069))
  await verify('signed dest '+dx,[1,-3],pt(6*.39,.931,.078),pt(-2*.39,.931,.078))
  await verify('signed shuttle '+dx,[-4,-3],pt(.39,.404,.074),pt(-4*.39,.404,.074))
  pt=await at('argand',[.16,.16,1.03])
  const arg=(r,a)=>pt(...polar(.666*r*Math.SQRT2,45+a,0,.04))
  await verify('argand '+dx,[2,135],arg(1.5,45),arg(2,135))
  pt=await at('eigen',[.21,.17,1.06])
  const scale=1.76/2.5
  await verify('eigen '+dx,[-1,2],pt(scale,.5*scale,.04),pt(scale,-scale,.04))
  pt=await at('normalcurve',[.22,.17,1.045])
  const normal=x=>pt(.698*x,-1.38+5.89*Math.exp(-x*x/2)/Math.sqrt(2*Math.PI),.18)
  await verify('normalcurve '+dx,[1,2.5],normal(1.5),normal(2.5))
  pt=await at('area',[-.056,.049,1.026])
  const shift=d=>pt((d-4.5)*6.475/9,1.5*6.475/9,.216)
  await verify('area '+dx,[6,3,3],shift(2),shift(3))
  pt=await at('system',[0,0,1.02],1000)
  const system=(x,y,z=0)=>pt((x-3.5)*3.704/9,(y-3.5)*3.704/9,z)
  await verify('intersection '+dx,[8,-2],system(4,2,.181),system(3,5,.181))
  await verify('sum '+dx,[4,-2],system(6,2,.016),system(2,2,.016))
  await verify('difference '+dx,[4,0],system(3,5,.109),system(3,3,.109))
  pt=await at('inverse',[0,0,1.016])
  const hyperbola=(x,y,z=0)=>pt((x-3.22)*3.704/7.14,(y-2.82)*3.704/7.14,z)
  await verify('inverse point '+dx,[6,4],hyperbola(2,3,.074),hyperbola(4,1.5,.074))
  await verify('inverse width '+dx,[6,3],hyperbola(2,0),hyperbola(3,0))
  pt=await at('tangent',[.016,.018,1.041])
  const tangent=a=>pt(...polar(3*2.006/Math.hypot(3,2.43),a,0,.044))
  await verify('tangent '+dx,[3,260],tangent(40),tangent(260))
  pt=await at('grid',[0,.002,1.032])
  const cell=(i,j)=>pt((i-4)*.824+.207,(j-3)*.693+.204)
  await verify('grid '+dx,[6,4],cell(4,2),cell(6,4))
  pt=await at('inscribed',[0,0,1.054])
  await verify('inscribed '+dx,[100,-45],pt(...polar(1.84,120)),pt(...polar(1.84,45)))
  pt=await at('derivative',[.24,.18,1.04])
  const quad=x=>pt(x,x*x-1.36)
  await verify('derivative origin '+dx,[-.5,.6],quad(.5),quad(-.5))
  await verify('derivative increment '+dx,[-.5,.3],quad(.1),quad(-.2))
  pt=await at('cosine',[.19,.14,1.03])
  await verify('cosine '+dx,[4,110],pt(...polar(.57*3,60,-1.58)),pt(...polar(.57*4,110,-1.58)))
  pt=await at('dotproduct',[.16,.11,1.07])
  await verify('dotproduct '+dx,[2,135],pt(...polar(.81*3,60,-1.48)),pt(...polar(.81*2,135,-1.48)))
  pt=await at('dihedral',[.46,.33,1.055])
  await verify('dihedral '+dx,[2,120],pt(...polar(.713*3,75,-1.164,0,-.34)),pt(...polar(.713*2,120,-1.164,0,-.34)))
  pt=await at('lineplane',[.45,.34,1.035])
  const drone=(d,h)=>pt(-2.04+.64*d,-1.214+.64*h)
  await verify('lineplane '+dx,[2,4],drone(5,2),drone(2,4))
  pt=await start('sine',1500,dx,dy,[.06,.08,.963])
  await drag(...strip(curve,pt,[20,21,23,26]))
  expected(await timeline(),1.8,'curve '+dx)
  await input('#timeline',1500)
  await drag(...strip(cabin,pt,[20,19,17,14]))
  expected(await timeline(),1.2,'cabin '+dx)
  pt=await start('sine',500,dx,dy,[.19,.12,.963])
  await drag(...strip(curve,pt,[5,7,11,17,21,25]))
  expected(await timeline(),1.75,'cross chapters '+dx)
  pt=await start('sine',2300,dx,dy,[.01,.035,.963])
  await drag(...strip(cabin,pt,[33,36,38,42,45,49]))
  expected(await timeline(),3.18,'cross turns '+dx)
 }
 assert.deepEqual(failures,[])
 console.log('三维标记拖动通过',{lessons:lessons.size,gestures:count})
}finally{
 await browser.close()
 await rm(scratch,{recursive:true,force:true})
}
