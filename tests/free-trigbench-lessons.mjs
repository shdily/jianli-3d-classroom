import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {activities} from '../src/activities.js'
import {lab,measure} from '../src/free/trigbench.js'
import {investigations} from '../src/free/trigbench-lessons.js'
import {dispose} from '../src/primitives.js'

const changes={
 helix:4,amplitude:0,frequency:1,phase:2,recover:1,order:2,cosine:2,equality:4,
 range:3,threshold:5,symmetry:5,endpoints:3,reverse:2,reach:0,sign:2,spacing:5
}
const pi=Math.PI,tau=2*pi,r3=Math.sqrt(3),r2=Math.sqrt(2)
const near=(a,b,label)=>assert(Math.abs(a-b)<1e-7,label+' · '+a+' ≠ '+b)
const roughly=n=>Number(n.toFixed(3))
const normalize=s=>s.normalize('NFKC').replace(/\d+(?:\.\d+)?/g,'□').replace(/[\s\p{P}]/gu,'')
const setups=new Set(),tasks={},results={}
function compare(a,b,label){
 assert.equal(a.length,b.length,label)
 a.forEach((x,i)=>near(x,b[i],label+' #'+(i+1)))
}

// Read the exact expressions printed in the controls, answers and root list.
function scalar(s){
 if(/^[−-]/.test(s))return -scalar(s.slice(1))
 const [n,d=1]=s.split('/')
 if(n.includes('π'))return Number(n.slice(0,-1)||1)*pi/d
 if(n.includes('√'))return Math.sqrt(Number(n.slice(1)))/d
 return Number(n)/d
}
const numbers=s=>(s.match(/[−-]?(?:\d*π(?:\/\d+)?|√\d+|\d+(?:\.\d+)?)/g)||[]).map(scalar)

// Independent of the analytic arcsine branches in measure(). The chosen
// grid includes all quarter-turns for the available phase and rate settings.
function scan(y,end,m){
 const roots=[],peaks=[],troughs=[]
 const n=720,ys=Array.from({length:n+1},(_,j)=>y(j*end/n))
 for(let j=0;j<=n;j++){
  const x=j*end/n,value=ys[j],d=value-m
  if(value>ys[j-1]&&value>ys[j+1])peaks.push(x)
  if(value<ys[j-1]&&value<ys[j+1])troughs.push(x)
  if(Math.abs(d)<1e-10)roots.push(x)
  else if(j&&Math.abs(ys[j-1]-m)>1e-10&&(ys[j-1]-m)*d<0){
   let a=(j-1)*end/n,b=x
   for(let step=0;step<42;step++){
    const mid=(a+b)/2
    if((y(mid)-m)*d>0)b=mid
    else a=mid
   }
   roots.push((a+b)/2)
  }
 }
 return {min:Math.min(...ys),max:Math.max(...ys),peaks,troughs,roots}
}
function sample(label,values){
 assert.equal(values.length,lab.slots.length,label)
 assert(values.every((n,i)=>Number.isInteger(n)&&lab.slots[i].options[n]),label)
 setups.add(values.join())
 const [a,w,p,interval,mode,h]=values.map((n,i)=>lab.slots[i].options[n])
 const A=+a,omega=+w,phi=scalar(p),end=numbers(interval)[1],m=scalar(h),period=tau/omega
 const sin=x=>A*Math.sin(omega*x+phi),cos=x=>A*Math.cos(omega*x+phi)
 const y=mode==='余弦投影'?cos:sin
 const scanResult=scan(y,end,m)
 const {roots,min,max}=scanResult
 const data=measure(values)
 compare([data.A,data.omega,data.phi,data.end,data.m,data.period,data.min,data.max],
  [A,omega,phi,end,m,period,min,max],label)
 compare(data.roots,roots,label+' · 交点')
 const {readings,detail}=lab.solve(values)
 assert.deepEqual(readings.map(row=>row[0]),['振幅','最小正周期','值域','交点个数'],label)
 compare(readings.flatMap(([,v])=>numbers(v)),[A,period,min,max,roots.length],label+' · 面板')
 if(roots.length){
  const printed=detail.match(/交点横坐标为 ([^。]+)。/)?.[1]
  assert(printed,label)
  compare(numbers(printed),roots.map(x=>printed.includes('≈')?roughly(x):x),label+' · 显示根')
 }else assert(detail.includes('没有交点'),label)
 if(A===2&&omega===2&&phi===pi/3&&mode!=='余弦投影'){
  assert(detail.includes('M(π/12, 2)')&&detail.includes('N(π/3, 0)'),label)
  near(y(pi/12),2,label+' · M')
  near(y(pi/3),0,label+' · N')
 }
 return {values,A,omega,phi,end,mode,m,period,sin,cos,y,...scanResult}
}

assert.equal(investigations.length,16)
for(const field of ['id','title','question']){
 const known=new Set(activities.filter(x=>x.id.startsWith('h-')).map(x=>normalize(x[field])))
 for(const task of investigations){
  const key=normalize(task[field])
  assert(key&&!known.has(key),task.id+' · '+field+' 重复')
  known.add(key)
 }
}
for(const task of investigations){
 const {id,a,b,source}=task
 assert.match(id,/^h-trigbench-[a-z]+$/)
 const key=id.slice('h-trigbench-'.length)
 assert(Object.hasOwn(changes,key),id)
 assert.deepEqual(a.flatMap((n,i)=>n===b[i]?[]:[i]),[changes[key]],id)
 for(const field of ['observe','expected','explain','limit'])assert(task[field].trim(),id)
 assert(source[0].trim()&&new URL(source[1]).protocol==='https:',id)
 tasks[key]=task
 results[key]=[sample(key+' A',a),sample(key+' B',b)]
}
assert.equal(setups.size,32)

function answer(key,...values){
 compare(numbers(tasks[key].expected),values,key+' · 参考答案')
}
{
 const [a,b]=results.helix
 for(let j=0;j<=48;j++){
  const x=j*a.end/48
  near(a.sin(x),b.sin(x),'同一条正弦')
  near(a.cos(x),b.cos(x),'同一条余弦')
  near(b.sin(x)**2+b.cos(x)**2,b.A**2,'投影平方和')
 }
 const x=b.end/4
 answer('helix',0,b.sin(0),b.cos(0),25,x,b.sin(x),b.cos(x),b.A**2,b.A)
}
{
 const [a,b]=results.amplitude
 compare(a.roots,b.roots,'纵向伸长保留零点')
 compare(a.peaks,b.peaks,'峰的位置')
 compare(a.troughs,b.troughs,'谷的位置')
 answer('amplitude',a.peaks[0],a.troughs[0],a.min,a.max,b.min,b.max,...b.roots,b.roots.length)
}
{
 const [a,b]=results.frequency
 near(b.period,a.period/2,'横坐标压缩一半')
 answer('frequency',a.end/a.period,b.end/b.period,a.peaks[0],b.peaks[0],b.max,a.period,b.period)
}
{
 const [a,b]=results.phase
 const shift=a.peaks[0]-b.peaks[0]
 near(shift,a.roots[1]-b.roots[0],'峰顶与零点平移量')
 answer('phase',a.peaks[0],a.max,a.roots[1],0,b.peaks[0],b.max,b.roots[0],0,shift)
}
{
 const [a,b]=results.recover
 const M=b.peaks[0],N=b.roots[0],period=(N-M)*4
 const omega=tau/period,phi=pi/2-omega*M
 compare([period,omega,phi],[b.period,b.omega,b.phi],'由 M 和 N 反推')
 answer('recover',a.period,a.roots[0],period,N,b.max,omega,phi,b.A,b.omega,b.phi)
}
{
 const [a,b]=results.order
 const shift=pi/6
 for(let j=0;j<=48;j++){
  const x=j*a.end/48
  near(a.y(x),2*Math.sin(2*x+shift),'先左移')
  near(b.y(x),2*Math.sin(2*(x+shift)),'先压缩')
 }
 answer('order',...[a,b].flatMap(s=>[s.A,s.omega,s.phi,s.y(0),s.peaks[0]]),a.peaks[0]-b.peaks[0])
}
{
 const [a,b]=results.cosine
 const h=(b.phi-a.phi)/a.omega,M=a.peaks[0],N=pi/3
 for(let j=0;j<=48;j++){
  const x=j*a.end/48
  near(a.y(x+h),b.y(x),'平移后与 B 重合')
  near(b.y(x),2*Math.cos(2*x),'余弦恒等式')
 }
 near(a.y(N),0,'N')
 answer('cosine',h,M,a.y(M),0,b.y(0),N,0,N-h,b.y(N-h),b.A,b.omega,b.phi,2,2)
}
{
 const [a,b]=results.equality
 const same=scan(x=>a.y(x)-b.y(x),a.end,0)
 const lengths=scan(x=>Math.abs(a.y(x))-Math.abs(b.y(x)),a.end,0)
 const [x,z]=lengths.roots
 compare(same.roots,[x],'两个有向分量相等')
 compare([a.y(x),b.y(x),a.y(z),b.y(z)],[r2,r2,r2,-r2],'四分之一和四分之三进度')
 answer('equality',x,a.y(x),z,a.y(z),b.y(z),same.roots.length,a.roots.length,b.roots.length)
}
{
 const [a,b]=results.range
 assert.equal(a.troughs.length,0)
 near(a.y(a.end),a.min,'短区间在右端最小')
 near(b.y(b.troughs[0]),b.min,'长区间在谷底最小')
 answer('range',a.y(0),a.max,a.y(a.end),a.min,a.max,...a.roots,b.troughs[0],b.min,b.min,b.max,...b.roots)
}
{
 const [a,b]=results.threshold
 for(const [index,s] of lab.slots[5].options.entries()){
  const m=scalar(s),settings=a.values.slice()
  settings[5]=index
  const {roots}=scan(a.y,a.end,m)
  compare(measure(settings).roots,roots,'全档位复算 m＝'+s)
  assert.equal(roots.length===2,m>=r3&&m<2,'恰有两根 m＝'+s)
 }
 compare(a.roots,[0,pi/6],'包含左端点')
 compare(b.roots,[pi/12],'相切只计一次')
 answer('threshold',a.m,...a.roots,b.m,...b.roots,a.y(0),b.max)
}
{
 const [a,b]=results.symmetry
 const sum=b.roots[0]+b.roots[1],M=b.peaks[0],outside=2*M-a.roots[0]
 const alpha=Math.asin(b.m/b.A)
 compare(b.roots,[alpha,pi-alpha].map(u=>(u-b.phi)/b.omega),'用两个相位核对二分法求出的根')
 near(sum/2,M,'两根的中点')
 near(a.y(outside),a.m,'对称根满足原式')
 assert(outside<0)
 answer('symmetry',a.roots[0],outside,...b.roots.map(roughly),roughly(sum/2),M,sum)
}
{
 const [a,b]=results.endpoints
 const translated=a.roots.map(x=>x+a.period)
 near(translated[0],a.roots.at(-1),'拼接处为同一个根')
 compare(b.roots,[...a.roots,...translated.slice(1)],'拼接去重')
 answer('endpoints',a.roots.length,...a.roots,b.roots.length,...b.roots,a.end)
}
{
 const [a,b]=results.reverse
 for(let j=0;j<=48;j++){
  const x=j*a.end/48
  near(a.y(a.end-x),b.y(x),'关于区间中线对称')
 }
 answer('reverse',a.y(0),b.y(0),a.y(a.end/2),a.peaks[0],b.peaks[0],a.end/2)
}
{
 const [a,b]=results.reach
 const tangent=scan(x=>a.m*Math.sin(2*x),a.end,a.m)
 compare(tangent.roots,[pi/4],'理论临界振幅')
 answer('reach',a.max,a.roots.length,b.max,...b.roots,a.m,...tangent.roots)
}
{
 const [a,b]=results.sign
 compare(a.roots,b.roots,'零点重合')
 const x=a.roots[0],mid=a.end/2
 assert(a.y(x-.001)>0&&a.y(x+.001)<0&&b.y(x-.001)<0&&b.y(x+.001)>0)
 answer('sign',...a.roots,a.y(0),b.y(0),mid,a.y(mid),b.y(mid))
}
{
 const [a,b]=results.spacing
 const [x,y,z]=a.roots,[u,v,w]=b.roots
 near(y-x,z-y,'零点等距')
 near(w-u,z-x,'同向相邻交点之间的横距')
 near(w-u,b.period,'一圈')
 answer('spacing',x,y,z,y-x,u,v,w,v-u,w-v,b.period)
}

// Recover x, sine and cosine from the scene's own scales, with no
// assumptions about the size of a unit or the interval's display width.
let frames=0,markers=0
function verifyScene(label,s){
 const {root,update,duration}=lab.create(s.values)
 function node(name){
  const o=root.getObjectByName(name)
  assert(o,label+' · 找不到'+name)
  return o
 }
 const at=name=>node(name).getWorldPosition(new Vector3())
 try{
  const origin=at('原点'),width=at('终点').x-origin.x,center=at('圆心')
  const unit=at('正弦刻1').y-origin.y
  assert(width>0&&unit>0&&duration>0&&!lab.clockScale)
  const xOf=p=>(p.x-origin.x)*s.end/width
  const yOf=p=>(p.y-origin.y)/unit
  const zOf=p=>(origin.z-p.z)/unit
  near(yOf(at('正弦刻3')),3,label)
  near(zOf(at('余弦刻3')),3,label)
  const sine=['正弦投影','双投影','截面交点'].includes(s.mode)
  const cosine=['余弦投影','双投影'].includes(s.mode)
  assert.equal(node('正弦点').visible,sine,label)
  assert.equal(node('余弦点').visible,cosine,label)
  const levelOf=s.mode==='余弦投影'?zOf:yOf
  for(const [i,x] of s.roots.entries()){
   const p=at('交点'+i)
   compare([xOf(p),levelOf(p)],[x,s.m],label+' · 交点'+i)
   markers++
  }
  assert(!root.getObjectByName('交点'+s.roots.length),label)
  if(sine&&s.A===2&&s.omega===2&&s.phi===pi/3){
   const M=at('M'),N=at('N')
   compare([xOf(M),yOf(M),xOf(N),yOf(N)],[pi/12,2,pi/3,0],label+' · M、N')
  }
  for(const x of [0,s.end/4,s.end/2,s.end*.75,s.end,...s.peaks,...s.troughs,...s.roots,0]){
   update(duration*x/s.end)
   const space=at('动点'),circle=at('圆上点'),front=at('正弦点'),top=at('余弦点')
   compare([xOf(space),yOf(space),zOf(space)],[x,s.sin(x),s.cos(x)],label+' · 螺旋')
   compare([circle.x,circle.y,circle.z],[center.x,space.y,space.z],label+' · 圆周')
   if(sine)compare([xOf(front),yOf(front)],[x,s.sin(x)],label+' · 正面')
   if(cosine)compare([xOf(top),zOf(top)],[x,s.cos(x)],label+' · 俯视')
   frames++
  }
 }finally{dispose(root)}
}
for(const [key,groups] of Object.entries(results)){
 groups.forEach((s,i)=>verifyScene(key+(i?' B':' A'),s))
}
console.log('螺旋与正弦通过 · 16 项单变量探究 · 32 组值域、交点和答案复算 · '+markers+' 处截面交点 · '+frames+' 次投影核验')
