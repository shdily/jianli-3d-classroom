import * as T from 'three'
import {unit} from './workshop-units.js'
import {workshop,deck,barrier,trees,town,scaleBar,pal as C,tau,PI,Y,Z,X} from './energy-kit.js'

export function buildLine(k,a){
 const w=workshop(k)
 const {group,soft,box,drum,rod,taper,torus,ball,rim,shell,vane,route,pipe,pulse,actions,bind}=w
 const main=group(),section=group()
 main.name='transmission corridor';section.name='conductor detail'
 const cable=(o,h)=>unit(o,h>0?'去线':'回线',h>0?'正向导线把约定电流从送端引向受端。它和回线串联，电流大小相同。':'回线让电流返回送端。计算焦耳热时，往返总电阻已经包括这根线。')
 const fraction=a.current/1200,dissipated=a.loss/17.28
 const amber='#ffab2e',dark='#12345d',hot='#f45118',cold='#284dce'
 const n=Math.max(4,Math.round(42*fraction))
 deck(w,main,13.42,5.61)
 // Two elevated banks and a shallow, faceted river valley. The transmission
 // links and both converters share one unbroken, closed electrical path.
 soft([0,.079,0],[13.11,.137,5.307],'#83c3a0',main)
 for(const f of [-1,1]){
  soft([f*4.78,.285,0],[3.68,.434,5.224],'#7386a1',main)
  soft([f*4.78,.526,0],[3.69,.185,5.21],'#71bb8e',main)
  soft([f*3.26,.26,0],[1.72,.223,4.615],'#84bd8f',main)
  const rock=new T.DodecahedronGeometry(1)
  for(let i=0;i<12;i++){
   const x=f*(2.74+.163*Math.sin(i*1.42)),z=i*.398-2.19
   w.put(rock,i%2?'#82999d':'#a3b9ae',[x,.197,z],[.46,.28+.089*Math.cos(i),.457],[.18*i,.438*i,.09],main,'matte')
  }
  for(let i=0;i<8;i++){
   trees(w,main,f*(3.52+i*.371),.603,-2.23+(i%3)*.089,.62+.17*(i%3))
   trees(w,main,f*(3.72+i*.313),.603,1.992+.18*(i%2),.338+.113*(i%3))
  }
  for(let i=0;i<5;i++)trees(w,main,f*(2.023-.305*i),.135,-1.951+(i%3)*.21,.56+.18*(i%3))
 }
 // The river passes to one side of the middle tower, not through its footing.
 soft([1.439,.159,0],[1.238,.074,5.275],'#16b5ca',main)
 for(let i=0;i<37;i++){
  const z=-2.486+4.96*((i*19)%37)/37,x=.968+.447*(1+Math.sin(i*3.742))
  box([x,.199,z],[.025,.008,.084+.051*(i%4)],i%2?C.aqua:'#91ddef',main,undefined,'light')
 }
 for(let i=0;i<8;i++)trees(w,main,-2.18+(i%4)*.302,.157,1.49+.512*Math.floor(i/4),.512+.203*(i%3))
 soft([0,.238,2.413],[4.535,.187,.352],C.silver,main)
 scaleBar(w,group([0,.322,0],main),0,2.414,4.21,a.eff/100,'#2389ff',hot)

 // Each shaft narrows through a stack of rectangular frusta. The cross arms
 // carry two independent chains, one for each polarity of the DC circuit.
 const az=1.119,susp=.533
 const towers=[[-2.568,.465,3.731],[0,.181,4.205],[2.568,.465,3.731]]
 function tower(x,base,top,index,main){
  soft([x,base-.119,0],[1.32,.272,1.722],C.steel,main)
  soft([x,base+.042,0],[1.283,.131,1.666],C.silver,main)
  const levels=[0,.197,.39,.553,.716,.867,1],halves=[.505,.388,.288,.22,.16,.145,.158]
  function corner(i,f,h){
   return [x+f*halves[i],base+.146+(top-base-.146)*levels[i],h*halves[i]*1.311]
  }
  for(const f of [-1,1])for(const h of [-1,1]){
   const p=corner(0,f,h)
   soft(p,[.201,.183,.21],C.snow,main)
   drum([p[0],p[1]+.1,p[2]],.066,.084,C.navy,main,Y,8)
   for(let i=0;i<levels.length-1;i++){
    rod(corner(i,f,h),corner(i+1,f,h),.039,i===5?hot:dark,main,8,'metal')
    rod(corner(i,f,h),corner(i+1,-f,h),.019,C.steel,main,7,'metal')
    rod(corner(i,f,h),corner(i+1,f,-h),.019,C.steel,main,7,'metal')
   }
  }
  for(let i=1;i<levels.length;i++){
   for(const f of [-1,1]){
    rod(corner(i,-1,f),corner(i,1,f),.025,i===3?hot:C.steel,main,8)
    rod(corner(i,f,-1),corner(i,f,1),.025,i===3?hot:C.steel,main,8)
    for(const h of [-1,1])drum(corner(i,f,h),.052,.083,i===3?amber:C.silver,main,Y,6)
   }
  }
  for(const h of [-1,1]){
   const z=az*h
   for(const f of [-1,1]){
    rod([x+f*.162,top,0],[x+f*.108,top,z*1.153],.042,hot,main)
    rod([x+f*.162,top+.451,0],[x+f*.108,top,z*1.153],.032,dark,main)
    rod([x+f*.162,top-.363,.21*h],[x+f*.106,top,z*.845],.032,dark,main)
    for(let i=0;i<5;i++){
     const yy=.452*(i/5)*(i%2)
     rod([x+f*.129,top+yy,z*1.132*(1-i/5)],
       [x+f*.129,top+.452*((i+1)/5)*((i+1)%2),z*1.132*(1-(i+1)/5)],.017,C.steel,main,7)
    }
   }
   box([x,top,z],[.283,.063,.151],C.navy,main)
   rod([x,top,z],[x,top-susp,z],.029,C.steel,main)
   for(let j=0;j<7;j++)taper([x,top-.073-j*.061,z],.055,.093,.047,j%2?C.aqua:C.teal,main,Y,14)
   torus([x,top-.472,z],.128,.017,C.silver,main)
   drum([x,top-susp,z],.077,.191,C.steel,main,X,12)
   for(const dx of [-.083,.083])drum([x+dx,top-susp,z],.084,.033,h===1?amber:C.sky,main,X,12)
  }
  for(const f of [-1,1])rod([x+f*.155,top,.199],[x+f*.05,top+.491,0],.029,C.steel,main)
  box([x,top+.468,0],[.424,.107,.122],hot,main)
  drum([x,top+.574,0],.055,.124,C.navy,main,Y,8)
  ball([x,top+.662,0],.065,index===1?amber:C.red,main,'light')
 }
 const supports=unit(group([0,0,0],main),'铁塔与绝缘子','塔身承重，绝缘子串把两根带电导线悬在金属横担下。留出间距，电流才能沿规定回路流动。')
 towers.forEach(([x,b,h],i)=>tower(x,b,h,i,supports))
 // The two paths run in opposite directions. Number of tracers represents I;
 // a separate moving thermal overlay represents I²R, not wire temperature.
 const terminals=[[-3.938,2.119],...towers.map(([x,,top])=>[x,top-susp]),[3.938,2.119]]
 function linePoint(s,u,h){
  const [x0,y0]=terminals[s],[x1,y1]=terminals[s+1]
  const sag=s===0||s===3?.144:.319
  return new T.Vector3(x0+(x1-x0)*u,y0+(y1-y0)*u-4*sag*u*(1-u),h*az)
 }
 const wisps=[]
 function heat(p,g,scale){
  const small=scale*(.11+.66*Math.sqrt(dissipated))
  const cloud=group(p,g)
  // The indicator is drawn above a conductor, leaving the metallic core cool.
  for(let j=-1;j<=1;j++){
   const x=.033*j*scale,h=small*(j===0?1:.71)
   const points=[0,.26,.49,.76,1].map((u,i)=>[x+Math.sin(i*1.54+j*.66)*scale*.022,u*h,.04*j*scale])
   for(let i=1;i<points.length;i++)rod(points[i-1],points[i],scale*.009,j===0?hot:amber,cloud,6,'light')
  }
  wisps.push(cloud)
 }
 for(const h of [-1,1]){
  const conductor=cable(group([0,0,0],main),h)
  const v=[]
  for(let s=0;s<4;s++){
   for(let i=0;i<25;i++)v.push(linePoint(s,i/25,h))
   for(const u of [.27,.55,.76]){
    const p=linePoint(s,u,h);p.y+=.051
    heat(p,conductor,.472)
   }
  }
  v.push(linePoint(3,1,h))
  const path=new T.CatmullRomCurve3(h<0?v.reverse():v)
  pipe(path,.042,h>0?hot:cold,conductor,155,12)
  pulse(path,.06,h>0?C.lemon:C.aqua,n,.136,conductor)
 }
 actions.push(t=>{
  wisps.forEach((g,i)=>{
   const q=(i*.618033989+t*.88)%1
   g.scale.y=.18+.82*Math.sin(PI*q)
  })
 })
 // AC/DC equipment: cutaway generator and two abstract converter buildings.
 const alternator=group([-5.441,1.547,0],main)
 unit(alternator,'送端发电机','输入轴带动转子，产生交流电。改变输电电压时保持送端功率不变，才能单独观察电流的影响。')
 soft([0,-.756,0],[1.761,.292,2.215],dark,alternator)
 for(const f of [-1,1]){
  rim([0,0,.794*f],.679,.119,C.steel,alternator,Z,18,.035,.323)
  soft([0,-.487,f*.767],[1.108,.304,.22],C.steel,alternator)
 }
 shell([0,0,0],.648,1.536,.103,C.blue,alternator,Z,4.21,PI*1.38)
 const axle=group([0,0,0],alternator,[PI/2,0,0]),rotor=group([0,0,0],axle)
 rotor.name='alternator rotor'
 drum([0,0,0],.302,1.712,C.navy,rotor)
 drum([0,0,0],.094,2.24,C.silver,rotor,Y,22,'metal')
 for(let j=0;j<16;j++){
  const z=tau*j/16
  box([.323*Math.sin(z),0,.323*Math.cos(z)],[.107,1.452,.078],j%2?C.copper:C.orange,rotor,[0,z,0])
  vane([.122*Math.cos(z),.965,-.122*Math.sin(z)],.374,.128,.054,C.sky,rotor,z)
 }
 torus([0,0,.948],.557,.043,C.silver,alternator,Z)
 drum([0,1.068,0],.117,.111,amber,rotor,Y,18)
 actions.push(t=>{rotor.rotation.y=1.74*t})
 const converters=unit(group([0,0,0],main),'两端换流站','送端把交流变为直流，受端再将直流变为交流。两站之间的线路是本实验计算损耗的边界。')
 for(const f of [-1,1]){
  const main=converters
  const x=f*3.938
  soft([x,.748,0],[1.11,.254,3.113],dark,main)
  soft([x,1.155,0],[.96,.718,2.962],C.silver,main)
  box([x,1.532,0],[1.025,.096,2.992],C.snow,main)
  for(let i=0;i<11;i++)box([x-f*.498,1.167,-1.243+i*.246],[.135,.632,.137],C.teal,main)
  for(const h of [-1,1]){
   const z=h*az
   drum([x,1.66,z],.183,.177,C.steel,main)
   drum([x,1.902,z],.072,.389,C.silver,main)
   for(let i=0;i<6;i++)taper([x,1.763+.054*i,z],.085,.122,.04,h>0?C.orange:C.blue,main,Y,14)
   ball([x,2.119,z],.081,C.steel,main)
   torus([x,2.068,z],.162,.021,C.silver,main)
   const postX=x+f*.267
   rod([postX,1.636,.703*h],[postX,1.938,.703*h],.068,C.teal,main)
   for(let i=0;i<5;i++)drum([postX,1.653+i*.066,h*.703],.098,.041,C.sky,main,Y,14)
  }
  bind([x,1.122,1.497],[.777,.476,.081],f<0?C.blue:C.teal,1,a.voltage===200?100:200,main)
  for(let i=0;i<4;i++)box([x-.254+i*.166,1.122,1.548],[.094,.31,.024],
   i<Math.round(a.voltage/50)?C.lemon:dark,main,undefined,'light')
  for(let i=0;i<5;i++){
   const z=-.396+i*.198
   box([x,1.673,z],[.606,.19,.119],i%2?C.navy:C.steel,main)
   for(let j=0;j<4;j++)box([x-.22+j*.142,1.777,z],[.08,.023,.077],C.aqua,main)
  }
  for(const z of [-.69,0,.69])rod([x,1.13,z],[x+f*1.2,1.13,z],.057,C.amber,main)
  barrier(w,main,[x+.56*f,.646,1.664],[x-.568*f,.646,1.664],.254)
 }
 const city=group([5.52,.641,0],main)
 unit(city,'受端山城','扣除两根导线合计的发热功率，剩余功率到达受端。比较灯光时以受端功率读数为准。')
 city.scale.setScalar(.71);town(w,city)
 // Wire macro: a separate view of a simplified seven-strand conductor.
 // Only the outer strands wind. A small exposed core shows how they nest.
 const zoom=group([0,1.571,0],section)
 const core=unit(group([0,0,0],zoom),'中心股','直线内芯是剖开导线后可见的一股。绞合结构帮助多根导线组合成一条可弯曲的缆线。')
 const strands=unit(group([0,0,0],zoom),'六根外股','六股沿轴线螺旋缠绕，在端部散开。各股的合成电阻已包含在给定的往返总电阻里。')
 const loss=unit(group([0,0,0],zoom),'电流与发热指示','亮环表示电流，橙色短线表示发热强弱。电流减半而电阻固定时，发热功率变为四分之一。')
 drum([0,0,0],.244,5.119,C.steel,core,X,40,'metal')
 for(let j=0;j<6;j++){
  const pts=[]
  for(let i=0;i<=92;i++){
   const u=i/92,b=tau*(j/6+.693*u),f=Math.max(0,(u-.73)/.27)
   const r=.475+.454*f*f
   pts.push(new T.Vector3(-2.56+u*4.716,r*Math.sin(b),r*Math.cos(b)))
  }
  const wrap=pipe(new T.CatmullRomCurve3(pts),.212,j%2?C.silver:'#93b4d8',strands,92,14,'metal')
  const end=pts.at(-1)
  ball(end,.211,C.silver,strands,'metal')
  if(j%2)pulse(wrap,.218,C.aqua,2+Math.round(fraction*7),.207,strands,j*.031)
 }
 for(const x of [-2.54,-2.33]){
  torus([x,0,0],.749,.051,C.steel,zoom,X,'metal')
  torus([x+.065,0,0],.74,.019,C.amber,zoom,X)
 }
 const logicPath=new T.LineCurve3(new T.Vector3(-2.489,0,0),new T.Vector3(1.006,0,0))
 pulse(logicPath,.762,C.aqua,1+Math.round(fraction*8),.182,loss)
 for(let i=0;i<16;i++)heat([-2.13+i*.214,.756,.127],loss,1.42)
 for(const x of [-1.978,.576]){
  soft([x,-1.075,0],[.377,.693,.432],C.steel,zoom)
  soft([x,-1.421,0],[.721,.108,1.297],C.silver,zoom)
 }
 soft([0,-1.554,0],[5.946,.187,2.778],C.navy,zoom)
 const macroScale=group([0,-1.441,0],zoom)
 scaleBar(w,macroScale,0,.98,4.845,a.eff/100,C.blue,C.orange)
 const marks=[
  k.label('送端换流站',[-4.042,2.136,1.22],'#184d9d'),
  k.label('去线电流',[-1.34,3.287,1.127],'#a13713'),
  k.label('回线电流',[1.296,3.205,-1.127],'#2036ab'),
  k.label('受端换流站',[3.987,1.938,1.262],'#047975'),
  k.label('山城负载',[5.582,2.65,-.32],'#175692'),
  k.label('绞合导线',[1.895,1.598,1.119],'#145595')
 ]
 return w.done(index=>{
  main.visible=index!==3
  section.visible=index===3
  marks.forEach(({anchor},i)=>{anchor.visible=[[0,1,2,3,4],[0],[1,2],[5],[3,4]][index]?.includes(i)??false})
 })
}
