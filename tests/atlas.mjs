import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,sources,normalize} from '../src/courses.js'
import {local,shadowLength,arrivals,driven,reactions,lift} from '../src/atlas.js'
import {atlasModels} from '../src/atlas-models.js'
import {atlasMissions} from '../src/atlas-missions.js'
import {makeKit,dispose} from '../src/primitives.js'

// Each finite parameter domain is exercised, including every UTC rollover and
// every camera-facing latitude/longitude grid intersection.
const answers={contour:[400],graticule:[-30,-45],seasons:[3],timezone:[21,8],shadow:[2,45],rainfall:[20,3],seismic:[48],plates:[3,4],gears:[36,80],pulley:[60,20],bridge:[8,24],hydraulics:[4,25]}
const quizzes={contour:1,graticule:2,seasons:0,timezone:1,shadow:0,rainfall:2,seismic:1,plates:2,gears:0,pulley:2,bridge:1,hydraulics:0}
const ids=Object.keys(answers)
assert.deepEqual(Object.keys(atlasModels).sort(),ids.slice().sort())
assert.deepEqual(Object.keys(atlasMissions).sort(),ids.slice().sort())
const tau=Math.PI*2
function close(a,b,eps=1e-7){assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)}
const angleAt=(p,axis)=>Math.asin(p.clone().normalize().dot(axis.clone().normalize()))*360/tau
let inputs=0,scenes=0
for(const id of ids){
 const course=catalog.find(x=>x.id===id),mission=atlasMissions[id]
 assert.ok(course.limit&&sources[course.ref][1].startsWith('https://'))
 assert.equal(course.quiz[2],quizzes[id])
 for(const key of ['prompt','why','hint'])assert.ok(mission[key].length>10,key)
 const all=course.params.reduce((rows,p)=>rows.flatMap(v=>Array.from({length:1+(p.max-p.min)/p.step},(_,i)=>v.concat(p.min+i*p.step))),[[]])
 assert.equal(mission.test(course.params.map(p=>p.value)),false)
 assert.deepEqual(all.filter(mission.test),[answers[id]])
 for(const v of all){
  const [a,b]=v,{question,steps}=course.build(v)
  assert.ok(steps.length===4&&question.length>10)
  assert.ok(!/NaN|Infinity|undefined|\.\d{6}/.test(JSON.stringify(steps)))
  inputs++
  if(id==='timezone'){
   const dt=new Date(Date.UTC(2020,0,2,a+b))
   assert.equal(local(a,b).day,dt.getUTCDate()-2)
   assert.equal(local(a,b).h,dt.getUTCHours())
  }else if(id==='shadow'){
   close(shadowLength(a,b),a*Math.cos(b*tau/360)/Math.sin(b*tau/360))
  }else if(id==='rainfall'){
   assert.ok(steps[3].formula.endsWith('= '+a*b+' L'))
  }else if(id==='seismic'){
   const t=arrivals(a)
   close(t.p*6,a);close(t.s*4,a);close(t.s-t.p,t.delta)
  }else if(id==='plates'){
   assert.ok(steps[3].formula.endsWith('= '+20*b+' cm'))
  }else if(id==='gears'){
   close(driven(a,b)*a,b*18)
  }else if(id==='pulley'){
   close(a*b/100,(a/2)*(2*b)/100)
   assert.ok(steps[3].formula.endsWith('= '+a*b/100+' J'))
  }else if(id==='bridge'){
   const [L,R]=reactions(a,b)
   close(L+R,b);close(L*a,R*(12-a))
  }else if(id==='hydraulics'){
   const [F,x]=lift(a,b)
   close(F/a,b);close(x*a,12);close(F*x,b*12)
  }
  for(const s of [0,1,2,3]){
   const k=makeKit();k.glow=(p,c,r,parent)=>k.group(p,parent)
   atlasModels[id](k,v,s)
   scenes++
   const obj=name=>k.root.getObjectByName(name),pos=name=>obj(name).position
   assert.ok(k.labels.length>=2&&k.labels.length<=4&&k.controls.size&&k.ticks.length,id)
   assert.ok(k.pose.every(Number.isFinite))
   for(const bind of k.controls.values())if(!bind.project){
    const next=v.slice();next[bind.index]=bind.value
    assert.deepEqual(normalize(course,next),next)
   }
   if(id==='contour'){
    for(let i=1;i<=5;i++){
     const path=obj('level-'+i).geometry.parameters.path
     close(path.getPoint(0).y,path.getPoint(.5).y)
     close(path.getPoint(.25).y,-1.24+2.91*i/6)
     assert.ok(k.controls.get(obj('level-'+i)).value===i*100)
    }
   }else if(id==='graticule'){
    const p=pos('buoy'),q=14.7/(14.7-p.z)
    close(angleAt(p,new T.Vector3(0,1,0)),a)
    close(Math.atan2(p.x,p.z)*360/tau,b)
    const drag=k.controls.get(obj('buoy')).project
    assert.deepEqual(drag(p.x*q,p.y*q),{0:a,1:b})
    assert.deepEqual(drag(0,0),{0:0,1:0})
   }else if(id==='seasons'){
    const axes=[]
    for(let j=1;j<=4;j++){
     const g=obj('orbit-'+j),north=g.getObjectByName('north').position,spot=g.getObjectByName('subsolar').position
     axes.push(north)
     close(g.position.clone().normalize().dot(spot.clone().normalize()),-1)
     close(angleAt(spot,north),[0,23.5,0,-23.5][j-1])
     close(north.distanceTo(axes[0]),0)
    }
   }else if(id==='timezone'){
    for(const [i,h] of [a,(a+b+24)%24].entries()){
     const p=pos('hour-'+i)
     close(p.x/1.29,Math.sin(h*tau/24));close(p.y/1.29,Math.cos(h*tau/24))
    }
    assert.deepEqual([...k.controls.values()].map(c=>c.value),Array.from({length:24},(_,i)=>i))
   }else if(id==='shadow'){
    const ray=pos('sun').clone().sub(pos('tip'))
    close(Math.atan2(ray.y,-ray.x)*360/tau,b)
    const length=obj('shadow').geometry.parameters.width
    close(length/obj('rod').geometry.parameters.height,shadowLength(a,b)/a)
    close(length,pos('tip').x-pos('rod').x)
   }else if(id==='rainfall'){
    const size=obj('water').geometry.parameters
    close(size.width/size.depth,b);close(size.height,a*.043)
   }else if(id==='gears'){
    for(const [name,n] of [['driver',18],['follower',a]]){
     const outline=obj(name).getObjectByName('teeth').geometry.parameters.shapes
     const points=outline.getPoints()
     // One symmetric tooth peak at each multiple of 360°/n.
     for(let i=0;i<n;i++){
      const r=.105*(1+n/2)
      assert.ok(points.some(p=>Math.hypot(p.x-r*Math.cos(i*tau/n),p.y-r*Math.sin(i*tau/n))<1e-7))
     }
    }
    close(pos('follower').x-pos('driver').x,.105*(a+18)/2)
   }else if(id==='bridge'){
    close(pos('cart').x,(a-6)/2)
    const drag=k.controls.get(obj('cart')).project
    assert.deepEqual(drag(pos('cart').x,0),{0:a})
    assert.deepEqual(drag(500,0),{0:10});assert.deepEqual(drag(-500,0),{0:2})
   }
   let start
   for(const t of [0,.25,.5,2/3,1]){
    k.ticks.forEach(fn=>fn(t));k.root.updateMatrixWorld(true)
    k.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),id))
    if(id==='contour'){
     close(pos('tracer').y,-1.24+2.91*a/600)
    }else if(id==='seismic'){
     close((pos('front-P').x+2.42)/4.74,Math.min(1,t*1.5))
     close((pos('front-S').x+2.42)/4.74,t)
    }else if(id==='plates'){
     const diff=pos('marker-1').clone().sub(pos('marker-0'))
     if(t===0)start=diff.clone()
     const vector=diff.sub(start)
     close(vector.length(),.5*b*t)
     close(vector.x,(a===1?1:a===2?-1:0)*.5*b*t)
     close(vector.z,(a===3?1:0)*.5*b*t)
    }else if(id==='gears'){
     const left=obj('driver').rotation.z,right=obj('follower').rotation.z
     close(left,-t*tau*b/60)
     close(18*left+a*(right-Math.PI),Math.PI)
    }else if(id==='pulley'){
     const rope=obj('fixed-rope').scale.y+obj('free-rope').scale.y
     if(t===0)start=rope
     close(rope,start)
     close(obj('fixed-rope').scale.y,1.659+.653-t*b*.033)
     close(obj('free-rope').scale.y,.653-.065+t*b*.033)
     close(pos('wheel').y+.653,t*b*.033)
     close(pos('handle').y+.065,2*t*b*.033)
     close(obj('spin').rotation.z*.639,t*b*.033)
    }else if(id==='hydraulics'){
     const x=obj('water-0'),y=obj('water-1')
     close((y.geometry.parameters.radiusTop/x.geometry.parameters.radiusTop)**2,a)
     const volume=x.scale.y+a*y.scale.y
     if(t===0)start=volume
     close(volume,start)
     close(pos('piston-0').y+.91*t,.441)
     close(pos('piston-1').y+.232,.91*t/a)
    }
   }
   dispose(k.root)
  }
 }
}
console.log('地理、科学与工程通过 · '+ids.length+' 课 · '+inputs+' 组全域参数 · '+scenes+' 个场景 · '+ids.length+' 个唯一挑战解')
