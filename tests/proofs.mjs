// Independent identities, geometry, drag planes and selected time samples.
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {catalog,normalize} from '../src/courses.js'
import {proofsCalc as calc} from '../src/proofs.js'
import {proofsModels} from '../src/proofs-models.js'
import {proofsMissions} from '../src/proofs-missions.js'
import {guides} from '../src/guides/proofs.js'
import {makeKit,dispose} from '../src/primitives.js'
import {verifyGuide,conditions} from '../scripts/quality.mjs'

const {PI,abs,sqrt,cos,sin}=Math
const near=(x,y,eps=1e-8)=>assert.ok(abs(x-y)<=eps,String(x)+' vs '+y)
const sum=xs=>xs.reduce((a,b)=>a+b,0)
const parse=f=>{const [a,b]=f.split('/');return +a/(b?+b:1)}
const combinations=(n,b)=>Array.from({length:2**n},(_,i)=>i.toString(2).split('1').length-1).filter(n=>n===b).length
function identity(id,[a,b,h],z){
 switch(id){
  case 'commonbase':
   near(parse(z.f),1/a+1/b);near(z.a/a*z.count,z.a**2)
   for(let i=1;i<z.count;i++)assert.ok(i%a||i%b)
   break
  case 'fracproduct':near(parse(z.f),a/5*(b/4));break
  case 'doubletriangle':near(z.area*2,a*b);break
  case 'trapezoid':near(z.area,a*h+(b-a)*h/2);break
  case 'rimroll':near(z.distance,2*PI*(a/2)*b);break
  case 'polygonangles':near(z.angle,180-360/a);near(z.angle*a,z.sum);break
  case 'squaregap':near(z.width*z.height,a**2-b**2);break
  case 'completequad':
   near(z.high*z.low,-b);near(z.high+z.low,-2*a);assert.ok(z.high>0&&z.low<0);break
  case 'pointdistance':near(z.dist**2,(a+2)**2+(b+1)**2);break
  case 'binocube':near(sum(z.terms),(a+b)**3);break
  case 'geosum':near(z.sum,sum(Array.from({length:b},(_,i)=>a**i)));break
  case 'trigsum':near(z.first-z.second,cos((a+b)*PI/180));break
  case 'pascalpath':near(z.left+z.right,combinations(a,b));break
  case 'focalparabola':near(z.distance**2,b**2+(z.height-a)**2);break
  case 'riemannpair':{
   let total=0
   for(let i=0;i<b;i++)total+=a/b*(i*a/b)**2
   near(z.lower,total);near(z.upper,total+a**3/b)
   assert.ok(z.lower<z.area&&z.area<z.upper);break
  }
  case 'arearate':near(z.increment,(a+b)**2+(a+b)-(a*a+a));near(z.rate,1+2*(a+b/2));break
  case 'cavsphere':near(z.slice,PI*(a-z.z)*(a+z.z));near(z.volume,2*(PI*a**3-PI*a**3/3));break
  case 'taylorcos':{
   const pol=1-a*a/2+(b>=4?a**4/24:0)-(b>=6?a**6/720:0)+(b>=8?a**8/40320:0)
   near(z.value,pol);near(z.actual,cos(a));assert.ok(abs(pol-cos(a))<=z.bound+1e-14);break
  }
  default:assert.fail(id)
 }
}
const ids=Object.keys(proofsModels)
assert.equal(ids.length,18)
for(const obj of [calc,proofsMissions,guides])assert.deepEqual(Object.keys(obj).sort(),ids.slice().sort())
let states=0,builds=0,samples=0,drags=0
for(const id of ids){
 const c=catalog.find(o=>o.id===id),task=proofsMissions[id]
 verifyGuide(c,guides[id])
 const initial=c.params.map(p=>p.value)
 assert.ok(!task.test(initial))
 const combos=conditions(c)
 assert.ok(combos.some(v=>task.test(v)))
 for(const v of combos){
  const [a,b]=v,z=calc[id](...v)
  identity(id,v,z);states++
  const data=c.build(v)
  assert.equal(data.steps.length,4)
  assert.doesNotMatch(JSON.stringify(data),/NaN|undefined|Infinity|\.\d{7}|[+×−] *[-−]/)
  for(let step=0;step<4;step++){
   const k=makeKit()
   proofsModels[id](k,v,step);builds++
   const get=name=>k.root.getObjectByName(name)
   assert.ok(k.controls.size,id+' 缺少可操作部件')
   for(const t of [0,.5,1]){
    k.ticks.forEach(f=>f(t))
    k.root.updateMatrixWorld(true);samples++
    k.root.traverse(obj=>assert.ok(obj.matrixWorld.elements.every(Number.isFinite),id+' 无效矩阵'))
    for(const [obj,ref] of k.controls){
     if(!ref.project)continue
     const point=obj.getWorldPosition(new Vector3())
     near(ref.project.planeZ,point.z)
     const values={...v,...ref.project(point.x,point.y)}
     assert.deepEqual(normalize(c,v.map((x,i)=>values[i])),v,id+' 拖放首帧跳值')
     drags++
    }
    if(id==='rimroll'){
     const wheel=get('measuring-wheel'),{r,L}=wheel.userData
     near(wheel.position.x+L/2,-wheel.rotation.z*r)
     if(step===3&&t===1)near(wheel.position.x,L/2)
    }
    if(id==='doubletriangle'||id==='trapezoid'){
     const body=get(id+'-base'),copy=get(id+'-copy')
     const [u,w,h]=id==='doubletriangle'?[0,a,b]:v
     const [left,right,top]=body.userData.vertices
     near((right[0]-left[0])/w,(top[1]-left[1])/h)
     if(step>=2||step===1&&t===1){
      const [px]=copy.userData.pivot
      near(copy.parent.rotation.z,-PI)
      near(2*px-right[0],top[0])
      near(2*px-top[0],right[0])
     }
    }
   }
   if(id==='binocube'){
    const pieces=Array.from({length:8},(_,i)=>get('cuboid-'+i).userData)
    near(sum(pieces.map(p=>p.volume)),z.total)
    for(let i=0;i<4;i++)near(sum(pieces.filter(p=>sum(p.bits)===i).map(p=>p.volume)),z.terms[i])
   }
   if(id==='fracproduct'){
    let n=0;k.root.traverse(o=>{if(o.userData.kept)n++});assert.equal(n,z.tiles)
   }
   if(id==='pascalpath')near(get('pascal-'+a+'-'+b).userData.count,z.count)
   if(id==='trigsum'&&step>0)near(get('angle-end').position.x/1.766,z.result)
   if(id==='focalparabola')near(get('to-focus').geometry.parameters.height,get('to-line').geometry.parameters.height)
   if(id==='riemannpair')for(let side=0;side<2;side++){
    const heights=Array.from({length:b},(_,i)=>get('rectangle-'+side+'-'+i)?.userData.height??0)
    near(sum(heights)*a/b,side?z.upper:z.lower)
   }
   if(id==='cavsphere'){
    const left=get('hemisphere-slice'),right=get('cylinder-slice')
    near(left.userData.radius**2+right.userData.innerRadius**2,a*a)
    assert.equal(left.visible,b<100);assert.equal(right.visible,b<100)
   }
   dispose(k.root)
  }
 }
}
console.log('数学原理 · '+ids.length+' 课，'+states+' 组参数，'+builds+' 组几何，'+samples+' 帧，'+drags+' 次拖动原位检查。')
