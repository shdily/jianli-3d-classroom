import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {favorable,timeText} from './studio.js'

const {PI,cos,sin,hypot,min,max,floor,round,abs}=Math,tau=2*PI,O=[0,0,0]
const blue='#2379ee',sky='#60daf3',navy='#1a3553',slate='#477081',mint='#09bc9e',teal='#047e75'
const orange='#ff8120',gold='#ffb52b',brass='#ffca63',coral='#fa5043',cream='#ffefcd',snow='#f6fff9'
const ice='#d7f0f3',rose='#ff497b',leaf='#77bf4f'
const polar=(a,r,z=0)=>[sin(a)*r,cos(a)*r,z]
const add=(a,b)=>a.map((n,i)=>n+b[i])
const lerp=(a,b,u)=>a.map((n,i)=>n+(b[i]-n)*u)
const clamp=(x,l,r)=>max(l,min(r,x))
const ease=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)}
const next=(n,l,h,s=1)=>n+s>h?l:n+s
const name=(o,key,data)=>{o.name=key;Object.assign(o.userData,data);return o}
const samples=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i))
function paint(k,c,shine=.09,metal=.245){
 const m=k.mat(c,1,metal,.239)
 m.emissive.set(c);m.emissiveIntensity=shine
 return m
}
function disk(k,r,h,m,p,g,n=48){
 const o=k.mesh(new T.CylinderGeometry(r,r,h,n),m,p,g)
 o.rotation.x=PI/2
 return o
}
const loop=(k,r,d,m,p,g,n=64)=>k.mesh(new T.TorusGeometry(r,d,8,n),m,p,g)
function cap(k,p,r,c,g){
 const ring=k.group(p,g)
 disk(k,r,.043,navy,O,ring,28)
 loop(k,r*.84,r*.117,brass,[0,0,.021],ring,32)
 disk(k,r*.67,.036,c,[0,0,.033],ring,28)
 return ring
}
function raised(k,shape,h,b,m,pos,g){
 return k.mesh(new T.ExtrudeGeometry(shape,{depth:h,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:18}),m,pos,g)
}
// The engraved numerals use a single small mesh per colour, with no font downloads or canvas.
const segments=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
const strokes={
 a:[-.289,.5,.289,.5],b:[.289,.5,.289,0],c:[.289,0,.289,-.5],d:[-.289,-.5,.289,-.5],
 e:[-.289,0,-.289,-.5],f:[-.289,.5,-.289,0],g:[-.289,0,.289,0],
 i:[0,-.285,0,.285],s:[.18,.55,-.18,-.55],j:[0,.22,0,.217],l:[0,-.219,0,-.222]
}
function numerals(k,items,c,g){
 const coords=[]
 for(const [text,x,y,z,h] of items){
  const word=String(text)
  for(let j=0;j<word.length;j++){
   const ch=word[j],code=segments[ch]||({'-':'g','+':'gi','/':'s',':':'jl'})[ch]||''
   const cx=x+h*.84*(j-(word.length-1)/2)
   for(const letter of code){
    const [x1,y1,x2,y2]=strokes[letter],mag=h*.078/hypot(x2-x1,y2-y1)
    const dx=(y2-y1)*mag,dy=(x1-x2)*mag
    const a=[cx+x1*h+dx+dy,y+y1*h+dy-dx,z],b=[cx+x1*h-dx+dy,y+y1*h-dy-dx,z]
    const u=[cx+x2*h-dx-dy,y+y2*h-dy+dx,z],v=[cx+x2*h+dx-dy,y+y2*h+dy+dx,z]
    coords.push(...a,...b,...u,...a,...u,...v)
   }
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
 return k.mesh(geo,k.basic(c),O,g)
}
function badge(k,text,p,w,h,c,g){
 const o=k.group(p,g)
 k.soft([w,h,.094],navy,O,o,.044)
 k.soft([w-.067,h-.07,.029],c,[0,0,.057],o,.016)
 numerals(k,[[text,0,0,.078,h*.503]],snow,o)
 return o
}

// Two ten-frames keep the five-plus-five grouping visible even when one side is empty.
function split(k,[n],step){
 k.view(.046,.124,1.075)
 const star=new T.Shape(samples(9,(_,i)=>new T.Vector2(...polar(i*PI/5,i%2?.126:.251))))
 star.closePath()
 const stars=[]
 for(const dir of [-1,1]){
  const count=dir<0?n:10-n,shade=dir<0?blue:orange,ink=dir<0?'#074c92':'#b94317'
  const tray=name(k.group([1.777*dir,-.13,0]),'ten-frame',{count,dir})
  k.soft([3.376,2.739,.293],paint(k,ink),[0,0,-.287],tray,.134)
  k.soft([3.333,2.67,.114],paint(k,shade),[0,0,-.128],tray,.047)
  k.soft([3.202,2.468,.099],k.basic(dir<0?'#d9efff':'#ffefd3'),[0,-.009,-.064],tray,.049)
  badge(k,count,[0,1.292,.021],.805,.607,ink,tray)
  for(const sign of [-1,1])cap(k,[1.389*sign,1.073,.008],.065,shade,tray)
  const polished=paint(k,shade,.22)
  for(let j=0;j<10;j++){
   const x=(j%5-2)*.608,y=.382-floor(j/5)*.899
   disk(k,.287,.047,k.basic(dir<0?'#a8c8ea':'#f0cba3'),[x,y,0],tray,30)
   loop(k,.286,.013,snow,[x,y,.022],tray,32)
   if(j>=count)continue
   const token=name(k.group([x,y,.063],tray),'star',{dir,index:j})
   raised(k,star,.092,.032,polished,O,token)
   const inside=raised(k,star,.017,.009,k.basic(dir<0?sky:brass),[0,0,.126],token)
   inside.scale.set(.663,.663,1)
   disk(k,.036,.025,snow,[0,0,.155],token,16)
   // Removing one from the left decreases n, removing one from the right increases it.
   k.bind(token,0,dir<0?n-1:n+1)
   stars.push(token)
  }
  k.label((dir<0?'左边 ':'右边 ')+count+' 颗',[0,-1.286,.119],shade,tray)
 }
 k.tick(t=>stars.forEach((o,j)=>{
  const active=step===0||step===3||(step===1?o.userData.dir<0:o.userData.dir>0)
  const slot=step===2?j-n:j,total=step===1?n:step===2?10-n:10
  const wave=active?Math.exp(-((t*(total+1)-slot-1)**2)*1.187):0
  o.position.z=.063+wave*.229
  o.rotation.y=.413*wave*sin(tau*t*2)
  o.rotation.z=.15*wave
 }))
}

// Both angles are measured clockwise from twelve. Reading the hour hand must
// account for the fraction of the hour already occupied by the selected minutes.
function clock(k,[h,m],step){
 k.view(0,.022,1.023)
 const caseM=paint(k,teal,.081,.452),rim=paint(k,brass,.092,.521)
 const part=(o,name,note)=>{o.userData.assembly={name,note};return o}
 const body=part(k.group(),'钟壳与支脚','钟壳保护里面的机件，两只支脚让钟面稳稳地朝向我们。')
 const dial=part(k.group(),'钟面与数字','先找上方的 12，顺时针读数。相邻两个数字之间有五小格。')
 const marks=part(k.group(),'分钟刻度','一圈有 60 小格。每隔五小格就有一根更长的刻线。')
 const bells=part(k.group(),'双铃与铃锤','钟顶的两只金属铃受到小锤敲击时会振动发声。从侧面观察铃罩内侧的空腔。')
 const back=part(k.group(),'后盖与调时钮','从背面看，带凸棱的旋钮用来拨动指针，后盖保护里面的传动零件。')
 disk(k,1.836,.412,caseM,[0,0,-.232],body,124)
 disk(k,1.751,.046,navy,[0,0,-.003],body,124)
 disk(k,1.651,.029,k.basic('#fff9e8'),[0,0,.0345],dial,124)
 for(const [r,d,mat,z] of [[1.797,.037,mint,.01],[1.696,.045,rim,.064],[1.618,.014,teal,.062],[1.035,.008,'#cbded9',.0565]])loop(k,r,d,mat,[0,0,z],body,128)
 disk(k,1.661,.058,navy,[0,0,-.467],back,112)
 disk(k,1.514,.036,caseM,[0,0,-.514],back,112)
 loop(k,1.566,.027,rim,[0,0,-.522],back,112)
 for(let i=0;i<6;i++){
  const screw=cap(k,polar((i+.5)*tau/6,1.392,-.553),.082,navy,back)
  screw.rotation.x=PI
  k.box([.065,.012,.006],brass,[0,0,.053],screw)
 }
 for(const x of [-.472,.472]){
  disk(k,.299,.064,navy,[x,.243,-.564],back)
  disk(k,.218,.137,rim,[x,.243,-.6645],back)
  k.soft([.405,.095,.064],navy,[x,.243,-.765],back,.031)
 }
 for(let i=-3;i<=3;i++)k.soft([.079,.486-.019*i*i,.025],navy,[i*.177,-.628,-.544],back,.012)
 // Revolve both faces of each bell. The two small openings at the top
 // seat the mounting posts, while the rolled lip joins the inner wall.
 const dome=new T.LatheGeometry([
  [.058,.34],[.175,.323],[.304,.273],[.419,.178],[.478,.067],[.494,-.044],
  [.466,-.044],[.448,.064],[.392,.159],[.291,.249],[.17,.295],[.058,.31],[.058,.34]
 ].reverse().map(([x,y])=>new T.Vector2(x,y)),64)
 const lacquer=paint(k,orange)
 for(const side of [-1,1]){
  const leg=k.group([side*.969,-1.492,-.168],body);leg.rotation.z=side*.392
  k.cyl(.081,.117,.43,rim,[0,-.164,0],leg)
  k.soft([.389,.152,.422],navy,[0,-.402,0],leg,.072)
  const bell=k.group([side*1.352,1.651,-.145],bells);bell.rotation.z=-side*.686
  k.cyl(.058,.058,.704,navy,[0,-.012,0],bell)
  k.mesh(dome,lacquer,O,bell)
  k.ring(.482,.032,rim,[0,-.076,0],bell)
  k.cyl(.113,.091,.091,caseM,[0,.3855,0],bell)
  k.rod([side*.132,2.011,-.19],[side*.813,2.011,-.19],.027,navy,bells)
  k.ball(.079,rim,[side*.813,2.011,-.19],bells)
 }
 k.tube([[-1.617,1.974,-.145],[-1.653,2.126,-.145],[-1.427,2.215,-.145],
  [0,2.253,-.145],[1.427,2.215,-.145],[1.653,2.126,-.145],[1.617,1.974,-.145]],.043,rim,bells)
 k.rod([0,1.82,-.19],[0,1.95,-.19],.038,navy,bells)
 k.soft([.291,.139,.201],rim,[0,2.011,-.192],bells,.042)
 const numbers=[]
 for(let i=0;i<60;i++){
  const a=i*tau/60
  const radius=i%5?.013:.033,z=.049+radius
  name(k.rod(polar(a,i%5?1.483:1.404,z),polar(a,1.573,z),radius,i%5?slate:navy,marks),'minute-tick',{i})
  if(i%5===0){
   const [x,y]=polar(a,1.216)
   numbers.push([i/5||12,x,y,.051,i===0||i%15===0?.228:.205])
  }
 }
 numerals(k,numbers,navy,dial)
 const hourAngle=(h%12+m/60)*tau/12,minuteAngle=m*tau/60
 for(const [minute,angle,r,width,color] of [[false,hourAngle,.917,.113,blue],[true,minuteAngle,1.459,.061,orange]]){
  const hand=name(k.group([0,0,minute?.224:.142]),minute?'minute-hand':'hour-hand',{angle})
  if(minute)part(hand,'分针','拖动橙色长针外侧的圆环，每次调整 5 分钟。分针走一圈，正常走时的时针走一大格。')
  else part(hand,'时针','拖动蓝色短针的圆环调小时。半点时，短针正好在两个小时数字的中间。')
  hand.rotation.z=-angle
  const shape=new T.Shape([[0,r],[-width,r*.748],[-width*.728,-.174],[0,-.299],[width*.728,-.174],[width,r*.748]].map(([x,y])=>new T.Vector2(x,y)))
  raised(k,shape,.022,.012,paint(k,color,.196),O,hand)
  k.rod([0,.236,.046],[0,r*.806-(minute?.108:.146),.046],.012,k.basic(snow),hand)
  const tip=loop(k,minute?.061:.093,.012,navy,[0,r*.806,.046],hand,32)
  // Keep the inner grip selectable when both hands line up at twelve.
  const grip=disk(k,.135,.012,k.basic(color,0),[0,r*.806,.312-hand.position.z],hand,32)
  grip.layers.set(1)
  const readHand=(x,y)=>{
   if(hypot(x,y)<.15)return minute?{1:m}:{0:h}
   const units=12*Math.atan2(x,y)/tau
   const count=(round(units-(minute?0:m/60))+24)%12
   return minute?{1:count*5}:{0:count||12}
  }
  readHand.planeZ=hand.position.z+tip.position.z
  k.dragXY(hand,readHand)
  k.tick(t=>{const scale=1+((step<2)===minute?.3:.04)*sin(PI*t);tip.scale.set(scale,scale,1)})
 }
 // The teaching clock holds the chosen reading. Each chapter illustrates
 // one minute on the separate seconds hand, including the preview wrap.
 const second=part(name(k.group([0,0,.32]),'second-hand'),'秒针','红色细针走一小格表示 1 秒，转一圈是 60 秒。这里加快演示，时针和分针保留你拨出的读数。')
 k.rod([0,-.32,0],[0,1.535,0],.014,k.basic(coral),second)
 disk(k,.063,.029,coral,[0,-.339,0],second,32)
 k.tick(t=>{second.rotation.z=-tau*(step+t)})
 const hub=part(k.group(),'中心轴','三根针绕同一个中心转动。侧面看，三根针在不同高度，可以相互越过。')
 disk(k,.065,.298,navy,[0,0,.198],hub)
 cap(k,[0,0,.368],.147,teal,hub)
 const arcLength=step===2?m/60*tau/12:minuteAngle
 const start=step===2?(h%12)*tau/12:0,r=step===2?.992:1.604
 const guide=part(k.group(),'读数提示',step===2?'看蓝点从整点走过了多远。过去半小时，就走了半个大格。':'从 12 顺时针数到分针所指的刻线，数出经过的分钟。')
 if(arcLength>0&&step>0&&step<3)k.tube(samples(77,t=>polar(start+arcLength*t,r,step===2?.076:.136)),.012,k.basic(step===2?blue:orange),guide)
 const track=k.ball(.048,k.basic(step===2?blue:orange),O,guide)
 track.scale.z=.25
 k.tick(t=>track.position.fromArray(polar(start+arcLength*ease(t),r,step===2?.105:.166)))
 if(step===3)part(badge(k,timeText(h,m),[2.447,-1.21,-.078],1.456,.662,teal),'数字读数','冒号左边是小时，右边是分钟。')
 k.label(step<2?'分针 · '+m+' 分':'时针 · '+h+' 时',polar(step<2?minuteAngle:hourAngle,step<2?1.279:.784,.293),step<2?orange:blue)
 k.label(step===3?timeText(h,m):step===2?'一大格是一小时':'一大格是五分钟',[0,1.741,.04],teal)
}


// The wings share one local profile. A rigid half-turn about the vertical axis
// places every point of the paper's middle plane on its reflected location.
function mirror(k,[a,b],step){
 k.view(0,0,1.041)
 const profile=new T.Shape()
 profile.moveTo(.066,.184)
 profile.bezierCurveTo(.72,1.278,3.286,2.768,3.215,1.081)
 profile.bezierCurveTo(3.168,.283,2.89,.021,2.472,-.187)
 profile.bezierCurveTo(3.19,-.765,2.605,-1.678,1.746,-1.679)
 profile.bezierCurveTo(.938,-1.699,.329,-.872,.066,-.228)
 profile.closePath()
 const stains=[
  [[.276,.313],[1.033,1.31,2.738,2.138,2.945,1.327],[2.113,1.495,1.163,.581,.276,.313]],
  [[.433,.287],[1.367,.425,2.175,1.408,2.967,1.117],[2.883,.37,2.454,.234,.433,.287]],
  [[.285,-.284],[1.522,-.194,2.101,-.172,2.47,-.578],[2.528,-.996,1.195,-1.104,.285,-.284]],
  [[.286,-.36],[.937,-1.038,1.899,-1.213,2.233,-.973],[2.006,-1.774,.794,-1.383,.286,-.36]]
 ]
 const u=.549,Y=.11
 const moving=[]
 for(const sign of [-1,1]){
  const index=sign<0?0:1,value=sign<0?a:b
  const wing=name(k.group(),'wing',{sign})
  wing.scale.x=sign
  function color(c){
   const m=paint(k,c,.116)
   if(sign>0&&step===3){m.transparent=true;m.depthWrite=false;moving.push(m)}
   return m
  }
  raised(k,profile,.042,.028,color(navy),[0,0,-.031],wing)
  for(const [i,[origin,...segments]] of stains.entries()){
   const shape=new T.Shape()
   shape.moveTo(...origin)
   for(const args of segments)shape.bezierCurveTo(...args)
   shape.closePath()
   raised(k,shape,.019,.013,color([orange,brass,mint,sky][i]),[0,0,.026],wing)
  }
  for(const [x,y,r] of [[2.658,1.242,.103],[2.241,1.22,.078],[1.883,1.103,.061],[2.447,-.792,.098],[2.245,-1.017,.071]]){
   disk(k,r,.033,color(cream),[x,y,.087],wing,22)
  }
  k.rod([0,Y,.057],[4.32*u,Y,.057],.016,color(cream),wing)
  for(let j=1;j<=4;j++){
   const pos=[j*u,Y,0]
   const seat=name(k.group(pos,wing),'socket',{sign,j})
   disk(k,.123,.054,color(teal),[0,0,.072],seat,28)
   loop(k,.114,.017,color(cream),[0,0,.099],seat,32)
   k.bind(seat,index,j)
  }
  const mark=name(k.group([value*u,Y,0],wing),'spot',{sign,value})
  disk(k,.171,.047,color(cream),[0,0,.122],mark,46)
  disk(k,.131,.046,color(rose),[0,0,.147],mark,46)
  const center=disk(k,.055,.026,color(navy),[0,0,.177],mark,28)
  if(step!==3)k.dragXY(mark,Object.assign(x=>({[index]:clamp(round(sign*x/u),1,4)}),{planeZ:center.position.z}))
  if(sign>0&&step===3){
   const outline=loop(k,.186,.028,k.basic(coral),[0,0,-.231],mark,48)
   k.tick(t=>{
    const f=ease((t-.058)/.736)
    wing.rotation.y=-PI*f
    outline.visible=f>.532
    moving.forEach(m=>m.opacity=1-.859*ease((f-.412)/.416))
   })
  }
  if(step!==3)k.label((sign<0?'左 ':'右 ')+value+' 格',[0,0,.182],sign<0?teal:coral,mark)
 }
 for(const sign of [-1,1]){
  k.tube([[0,.745,.109],[sign*.101,1.211,.082],[sign*.386,1.518,.071],[sign*.512,1.539,.06]],.019,navy)
  k.ball(.076,paint(k,brass),[sign*.512,1.539,.064])
 }
 for(let i=0;i<7;i++){
  const radius=.102+.036*sin(i*PI/6)
  k.ball(radius,paint(k,i%2?teal:navy),[0,-.729+i*.212,.129])
 }
 k.ball(.18,navy,[0,.772,.112])
 k.rod([0,-1.838,.324],[0,1.757,.324],.014,k.basic(teal))
 const guide=k.ball(.047,k.basic(gold))
 k.tick(t=>guide.position.set(0,-1.823+3.556*ease(t),.335))
 k.label('折痕',[0,-1.647,0],teal)
 if(step===3)k.label(a===b?'折后重合':'相差 '+abs(a-b)+' 格',[-a*u,Y,.219],coral)
}

// Every complete layer has three equal pieces. Excess and deficit are integer
// counts of those pieces, so even a non-integral mean conserves the total.
export function distribution(values){
 const sum=values.reduce((a,b)=>a+b,0)
 const needs=[]
 for(const [i,v] of values.entries())for(let j=3*v;j<sum;j++)needs.push([i,j])
 const result=[]
 for(const [i,v] of values.entries())for(let j=3*v-1;j>=0;j--){
  const [dest,level]=j<sum?[i,j]:needs.shift()
  result.push({i,j,dest,level})
 }
 return result
}
function mean(k,v,step){
 k.view(-.151,.156,1.029)
 const sum=v.reduce((a,b)=>a+b,0),unit=.389/3,base=-1.733
 const origin=(i,j)=>[(i-1)*1.825,base+(j+.5)*unit,0]
 const palette=[blue,orange,mint],colors=palette.map(c=>paint(k,c,.121))
 const platform=paint(k,navy),gilt=paint(k,brass,.123,.433)
 k.soft([6.181,.211,1.708],platform,[0,base-.154,0],undefined,.098)
 k.soft([6.026,.047,1.587],gilt,[0,base-.045,0],undefined,.022)
 const cubes=new RoundedBoxGeometry(1.214,unit-.006,1.067,1,.022)
 const bands=new RoundedBoxGeometry(1.219,.017,1.074,1,.008)
 const moving=[]
 for(const [i,n] of v.entries()){
  const plate=k.group([(i-1)*1.825,base,0])
  k.soft([1.407,.056,1.276],palette[i],[0,-.027,0],plate,.024)
  badge(k,n,[0,-.158,.86],.406,.27,palette[i],plate)
  k.bind(plate,i,next(n,1,9))
  if(step<2)k.label(n+' 层',[0,n*unit*3,.253],palette[i],plate)
  else k.label('原 '+n+' 层',[0,-.013,.831],palette[i],plate)
 }
 for(const piece of distribution(v)){
  const {i,j,dest,level}=piece
  const g=name(k.group(origin(i,j)),'third',piece)
  k.mesh(cubes,colors[i],O,g)
  if(j%3===2)k.mesh(bands,platform,[0,unit*.5-.009,0],g)
  if(step<2)k.bind(g,i,next(v[i],1,9))
  if(i!==dest)moving.push({g,from:origin(i,j),to:origin(dest,level)})
 }
 const avg=name(k.group([0,base+sum*unit,0]),'mean',{sum,unit,base})
 for(const z of [-.669,.669]){
  k.rod([-2.71,0,z],[2.71,0,z],.024,navy,avg)
  k.rod([-2.71,.006,z+.018],[2.71,.006,z+.018],.014,k.basic(brass),avg)
 }
 for(const x of [-2.71,2.71]){
  k.rod([x,0,-.669],[x,0,.669],.024,navy,avg)
  cap(k,[x,0,.681],.068,orange,avg)
 }
 avg.visible=step>=2
 if(step>=2)k.label('平均 '+(sum%3?sum+'/3':sum/3)+' 层',[2.69,0,.686],gold,avg)
 for(let i=0;i<=9;i++)k.rod([-2.862,base+i*.389,-.28],[-2.721,base+i*.389,-.28],.012,slate)
 k.rod([-2.861,base,-.28],[-2.861,base+9*.389,-.28],.011,slate)
 const track=k.ball(.049,paint(k,coral))
 function animate(t){
  const count=moving.length
  for(const [index,{g,from,to}] of moving.entries()){
   const f=step<2?0:step===3?1:ease((t-.039-.361*index/count)/.568)
   const p=lerp(from,to,f)
   g.position.set(p[0],p[1]+.232*sin(PI*f),1.206*sin(PI*f))
  }
  if(step<2){
   const j=min(2,floor(3*t)),u=3*t-j
   track.position.set((j-1)*1.825,base+v[j]*.389*u,.576)
  }else track.position.set(5.42*(ease(t)-.5),base+unit*sum,.72)
 }
 animate(0);k.tick(animate)
}


// A continuous board hit target is projected live onto z=0 for clicks and drags.
function grid(k,[column,row],step){
 k.view(0,.002,1.032)
 const dx=.824,dy=.693,X=x=>(x-4)*dx+.207,Y=y=>(y-3)*dy+.204
 const p=[X(column),Y(row),.135]
 const board=name(k.group(),'board',{dx,dy,x1:X(1),y1:Y(1)})
 const deep=paint(k,navy),inner=paint(k,'#285874'),tealM=paint(k,mint)
 k.soft([6.766,4.202,.243],deep,[0,0,-.242],board,.112)
 k.soft([6.652,4.102,.107],k.basic('#cee9e9'),[0,0,-.107],board,.05)
 for(const x of [-3.223,3.223])for(const y of [-1.927,1.927])cap(k,[x,y,-.06],.05,slate,board)
 const area=name(k.group(undefined,board),'coordinate-field')
 k.soft([dx*7,dy*5,.034],deep,[X(4),Y(3),-.04],area,.013)
 const panel=new RoundedBoxGeometry(.762,.633,.045,1,.023)
 const labels=[]
 for(let i=1;i<=7;i++){
  const tab=k.soft([.609,.366,.091],i===column?orange:deep,[X(i),Y(1)-.611,.005],board,.044)
  labels.push([i,X(i),Y(1)-.611,.059,.195])
  k.bind(tab,0,i)
  for(let j=1;j<=5;j++){
   const cell=name(k.group([X(i),Y(j),0],area),'station',{i,j})
   k.mesh(panel,i===column&&j===row?tealM:inner,O,cell)
   loop(k,.111,.016,k.basic(ice),[0,0,.037],cell,24)
   disk(k,.052,.023,k.basic(sky),[0,0,.041],cell,16)
   if(i===1){
    const tab=k.soft([.417,.504,.089],j===row?teal:deep,[X(1)-.699,Y(j),.005],board,.036)
    labels.push([j,X(1)-.699,Y(j),.059,.199])
    k.bind(tab,1,j)
   }
  }
 }
 numerals(k,labels,snow,board)
 if(step!==1)k.rod([X(column),Y(1)-.351,.076],[X(column),Y(5)+.317,.076],.021,k.basic(brass),area)
 if(step>0)k.rod([X(1)-.398,Y(row),.082],[X(7)+.351,Y(row),.082],.021,k.basic('#5dffbc'),area)
 const pod=name(k.group(p,area),'probe',{column,row})
 const window=paint(k,'#093e6c',.133,.45)
 k.soft([.39,.297,.191],paint(k,snow),O,pod,.084)
 k.soft([.301,.17,.061],window,[0,.019,.085],pod,.025)
 for(const sign of [-1,1]){
  k.rod([sign*.164,0,0],[sign*.31,0,0],.022,orange,pod)
  k.soft([.108,.241,.063],paint(k,gold),[sign*.299,0,0],pod,.025)
  k.ball(.034,k.basic(sky),[.066*sign,.029,.128],pod)
  k.cyl(.043,.062,.081,navy,[sign*.091,-.166,0],pod)
 }
 k.rod([0,.127,0],[.036,.223,0],.013,snow,pod)
 k.ball(.037,coral,[.036,.236,0],pod)
 k.dragXY(area,(x,y)=>({0:clamp(round((x-X(1))/dx)+1,1,7),1:clamp(round((y-Y(1))/dy)+1,1,5)}))
 k.label('第 '+column+' 列',[X(column),Y(1)-.606,.066],orange)
 k.label('第 '+row+' 行',[X(1)-.705,Y(row),.066],teal)
 if(step>=2)k.label('('+column+', '+row+')',[0,.159,.12],mint,pod)
 const dot=k.ball(.05,k.basic(step===1?sky:gold))
 k.tick(t=>{
  pod.position.z=.135+.084*sin(PI*t)
  const u=step>=2?min(1,t*2):t
  if(step===0||step>=2&&t<.5)dot.position.set(p[0],Y(1)-.34+(p[1]-Y(1)+.34)*ease(u),.108)
  else dot.position.set(X(1)-.387+(p[0]-X(1)+.387)*ease(step===1?t:2*t-1),p[1],.108)
 })
}
function pipDots(k,n,r,g,color){
 const pattern={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]}
 const geo=new T.CylinderGeometry(.124*r,.124*r,.043*r,16)
 for(const i of pattern[n]){
  const o=k.mesh(geo,color,[(i%3-1)*.49*r,(1-floor(i/3))*.49*r,0],g)
  o.rotation.x=PI/2
 }
}
function chance(k,[n],step){
 k.view(0,.029,1.003)
 const side=.561,x=i=>-3.062+i*side,y=i=>-1.683+i*side
 const base=paint(k,navy),tile=paint(k,'#daf0ee'),orangeM=paint(k,orange)
 const frame=k.group([-.026,0,-.049])
 k.soft([4.111,4.119,.213],base,[x(3),y(3),-.148],frame,.076)
 const digits=[],lit=[],pairs=[]
 const geo=new RoundedBoxGeometry(.508,.508,.118,1,.039)
 for(let i=1;i<=6;i++){
  for(const horizontal of [true,false]){
   const g=k.group([x(horizontal?i:0),y(horizontal?0:i),0],frame)
   k.mesh(geo,horizontal?blue:teal,O,g)
   pipDots(k,i,.29,k.group([0,0,.068],g),snow)
  }
  for(let j=1;j<=6;j++){
   const active=i+j===n
   const o=name(k.group([x(i),y(j),0],frame),'outcome',{i,j,active})
   k.mesh(geo,active?orangeM:tile,O,o)
   k.bind(o,0,i+j)
   const text=[i+j,x(i),y(j),.067,.178]
   if(active){
    numerals(k,[[i+j,0,0,.066,.178]],navy,o)
    lit.push(o);pairs.push([i,j])
   }else digits.push(text)
  }
 }
 numerals(k,digits,navy,frame)
 const samples=[]
 // The large dice illustrate one of the selected ordered pairs at a time.
 for(const [index,pair] of pairs.entries()){
  const choice=name(k.group(),'example',{pair})
  for(const [which,n] of pair.entries()){
   const die=k.group([1.606+which*1.156,.53,.048],choice)
   die.rotation.set(-.232,which?-.314:.33,which?-.116:.107)
   k.soft([.883,.883,.883],paint(k,which?teal:blue),O,die,.101)
   const [top,used]=[[4,2],[1,4],[1,2],[1,5],[1,3],[3,2]][n-1]
   for(const [value,rot] of [[n,[0,0,0]],[7-n,[0,PI,0]],[top,[-PI/2,0,0]],[7-top,[PI/2,0,0]],[used,[0,-PI/2,0]],[7-used,[0,PI/2,0]]]){
    const face=k.group(O,die);face.rotation.set(...rot)
    pipDots(k,value,.512,k.group([0,0,.444],face),snow)
   }
  }
  samples.push(choice)
 }
 const count=favorable(n)
 badge(k,step===3?count+'/36':n,[2.147,-.814,.054],2.102,.693,step===3?teal:navy)
 k.label('蓝骰 · 列',[x(3),y(0),.062],blue,frame)
 k.label('绿骰 · 行',[x(0),y(4),.062],mint,frame)
 k.label(step===3?'概率':step===2?count+' 种结果':'和为 '+n,[2.147,-.813,.229],orange)
 const turn=t=>{
  const j=min(count-1,floor(count*t))
  for(let i=0;i<count;i++){
   samples[i].visible=i===j
   lit[i].position.z=i===j?.084+.133*sin(PI*(count*t-j)):0
  }
 }
 turn(0);k.tick(turn)
}


// Distances are measured on the horizontal map plane. The ruler has d+1 knots.
function scale(k,[d,f],step){
 k.view(-.226,.502,.973)
 const u=.714,left=-u*d/2,right=u*d/2,height=1.188,z=-.242
 const dark=paint(k,navy),steel=paint(k,slate),roof=paint(k,teal)
 k.soft([7.371,.269,3.817],dark,[0,-.814,0],undefined,.113)
 k.soft([7.258,.109,3.717],paint(k,'#8cc887'),[0,-.63,0],undefined,.052)
 k.soft([7.214,.028,.768],steel,[0,-.565,.861],undefined,.01)
 for(let i=-7;i<=7;i++)k.box([.23,.009,.041],cream,[i*.473,-.541,.861])
 for(let i=0;i<14;i++){
  const y=.411+.077*sin(i*2.8)
  const g=k.group([-3.255+.5*i,-.572,-1.273-.152*cos(i*2.44)])
  k.cyl(.039,.057,.235,'#9b6129',[0,.106,0],g)
  k.cyl(.048,.191,.389,i%2?teal:leaf,[0,.296,0],g)
  k.cyl(.021,.142,.329,i%2?mint:'#a3d953',[0,y+.037,0],g)
 }
 for(const sign of [-1,1]){
  const x=sign*right,h=sign<0?1.096:1.359
  const g=name(k.group([x,-.573,z]),'building',{sign})
  k.soft([.658,.059,.988],cream,[0,.038,0],g,.029)
  k.soft([.574,h,.82],paint(k,snow),[0,h/2+.058,0],g,.033)
  for(let i=0;i<(sign<0?3:4);i++){
   for(const side of [-1,1]){
    k.soft([.161,.143,.026],blue,[.125*side,h-.125-.222*i,.421],g,.012)
    k.soft([.018,.123,.484],teal,[.289*side,h-.126-.222*i,-.085],g,.007)
   }
  }
  k.soft([.194,.29,.03],navy,[0,.205,.425],g,.01)
  k.soft([.315,.037,.145],brass,[0,.361,.472],g,.016)
  k.soft([.634,.099,.89],sign<0?orange:blue,[0,h+.067,0],g,.043)
  k.soft([.402,.043,.458],roof,[0,h+.141,.001],g,.019)
  k.rod([0,h+.152,0],[0,height+.573,0],.018,dark,g)
  k.bind(g,0,sign<0?(d>1?d-1:8):next(d,1,8))
 }
 const ruler=name(k.group([0,height,z]),'map-ruler',{d,f,u})
 const marks=[]
 for(let j=0;j<=d;j++){
  const x=left+j*u
  const pin=name(k.ball(j===0||j===d?.089:.052,j===0||j===d?coral:brass,[x,0,0],ruler),'mark',{j})
  k.rod([x,-.082,0],[x,.088,0],.017,navy,ruler)
  if(j<d)k.rod([x,0,0],[x+u,0,0],.033,j%2?teal:orange,ruler)
  marks.push([j,x,.194,0,.148])
  if(j>0)k.bind(pin,0,j)
 }
 numerals(k,marks,navy,ruler)
 const factor=badge(k,'1:'+f,[0,-.837,1.932],2.078,.39,teal)
 k.bind(factor,1,next(f,1000,5000,1000))
 const bus=k.group()
 k.soft([.69,.221,.266],orange,[0,.139,0],bus,.054)
 k.soft([.585,.115,.266],snow,[0,.238,0],bus,.042)
 for(let i=-2;i<=2;i++)k.soft([.08,.081,.011],navy,[.109*i,.203,.137],bus,.005)
 for(const dx of [-.211,.205])for(const dz of [-.13,.13])disk(k,.066,.036,dark,[dx,.053,dz],bus,18)
 const tracer=k.ball(.066,paint(k,coral,.233))
 k.label(step===1?'1 cm ↔ '+f/100+' m':d+' cm',[step===1?left+u*.5:0,height+.229,z],orange)
 k.label(step===3?d*f/100+' m':'1∶'+f,[0,-.791,1.928],teal)
 k.tick(t=>{
  bus.position.set(-3.14+6.28*ease(t),-.548,1.064)
  tracer.position.set(left+ease(t)*u*(step===1?1:d),height+.033,z)
 })
}
function signed(k,[a,b],step){
 k.view(.012,.106,.985)
 const u=.39,end=a+b,Y=-.381
 const rail=paint(k,navy),amber=paint(k,orange),cyan=paint(k,teal)
 k.soft([7.759,.753,.537],rail,[0,-.579,-.219],undefined,.091)
 k.soft([7.602,.577,.058],k.basic('#f8f8e7'),[0,-.581,.069],undefined,.027)
 for(const sign of [-1,1]){
  k.soft([3.675,.112,.321],sign<0?orange:teal,[sign*1.841,-1.006,-.207],undefined,.046)
  k.soft([.543,.221,.717],rail,[sign*2.727,-1.139,.023],undefined,.069)
 }
 k.arrow([-3.701,Y,.126],[3.801,Y,.126],navy,.024)
 const digits=[]
 for(let i=-9;i<=9;i++){
  const tick=name(k.rod([i*u,Y-.049,.119],[i*u,Y+.143,.119],i===0?.027:.015,i<0?amber:i===0?navy:cyan),'tick',{i})
  digits.push([i,i*u,Y-.278,.111,.158])
  if(abs(i)<=4)k.bind(tick,0,i)
 }
 numerals(k,digits,navy)
 const start=name(k.group([a*u,.029,.069]),'start',{a})
 cap(k,O,.114,teal,start)
 k.rod([0,-.061,0],[0,Y+.064,0],.02,teal,start)
 k.dragXY(start,Object.assign(x=>({0:clamp(round(x/u),-4,4)}),{planeZ:start.position.z}))
 const dest=name(k.group([end*u,.931,.078]),'end',{end})
 cap(k,O,.107,coral,dest)
 k.dragXY(dest,Object.assign(x=>({1:clamp(round(x/u)-a,-5,5)}),{planeZ:dest.position.z}))
 if(b)name(k.arrow([a*u,.931,.078],[end*u,.931,.078],coral,.039),'displacement',{b})
 if(step>=1)for(const x of new Set([a,end]))for(let i=0;i<5;i++){
  k.rod([x*u,.089+i*.145,.032],[x*u,.166+i*.145,.032],.009,slate)
 }
 const shuttle=name(k.group(),'cursor')
 k.soft([.296,.277,.209],amber,O,shuttle,.051)
 k.soft([.234,.127,.023],rail,[0,.034,.107],shuttle,.011)
 for(const sign of [-1,1])disk(k,.033,.023,k.basic(sky),[sign*.057,.049,.125],shuttle,18)
 k.cyl(.036,.097,.113,navy,[0,-.174,0],shuttle)
 const shuttleDepth=.074
 k.dragXY(shuttle,Object.assign(x=>step>=2?{1:clamp(round(x/u)-a,-5,5)}:{0:clamp(round(x/u),-4,4)},{planeZ:shuttleDepth}))
 k.label('起点 '+a,[a*u,.071,.066],teal)
 k.label(step<2?'位移 '+(b>0?'+':'')+b:'终点 '+end,[end*u,.949,.119],coral)
 const move=t=>{
  const q=step<2?0:step===3?1:ease(t)
  shuttle.position.set(u*(a+b*q),.404+.073*sin(PI*abs(b)*q)**2,shuttleDepth)
  dest.scale.setScalar(1+.142*sin(PI*t))
 }
 move(0);k.tick(move)
}
export const studioModels={split,clock,mirror,mean,grid,chance,scale,signed}

