import * as T from 'three'
import {apparatus,named,view,val,param,preset,tau} from './apparatus-parts.js'
import {assemblies} from './instrument-assemblies.js'
const D=2
function measure([L,R,d]){
 const left=L/d**2,right=R/(D-d)**2,x=D/(1+Math.sqrt(R/L))
 return [val('左减右照度',left-right,'lx',2),val('左面照度',left,'lx',2),val('右面照度',right,'lx',2),val('平衡点距左灯',x,'m',3)]
}
export const photometer={
 id:'apparatus-photometer',name:'等照度光度计',field:'几何光学',stage:'初中',
 question:'左灯的发光强度只有右灯的四分之一，探头应移向哪一侧才能平衡？',
 params:[param('左灯发光强度',4,64,4,16,'cd'),param('右灯发光强度',4,64,4,36,'cd'),param('探头距左灯',.4,1.6,.05,1,'m')],
 views:[
  view('双灯导轨',.258,.328,[0,-.287,.115],5.132,'两盏灯相距 2 m。中间是双面探头，左侧黄光和右侧蓝光表示各自的测量路径。点击左右箭头移动探头。'),
  view('探头与刻度',0,-.01,[0,-.264,.183],2.809,'橙色尖端对齐导轨读数，每一小格是 0.05 m。把探头向左移动时，左面照度增大，右面照度减小。'),
  view('垂直入射',0,1.417,[0,.18,-.146],4.357,'从上方看，两束光分别垂直入射到探头的两个感光面。沿光轴比较两段距离，平衡点更靠近弱灯。'),
  view('归零读数',0,0,[0,-1.041,1.081],1.893,'横向指针表示左右照度差与和之比，正值表示左面更亮。调到中央时比较两侧的照度数值。')
 ],
 measure,presets:[preset('等强居中',16,16,1),preset('右灯四倍',16,64,1),preset('强度比 4∶9',16,36,.8),preset('左右互换',36,16,1.2)],
 explain:'发光强度的单位是坎德拉，照度的单位是勒克斯。点光源的光向外传播，同一小束光覆盖的面积随距离的平方增大。垂直照射下，离灯越远，单位面积接到的光通量越少。两侧读数相等时，距离之比等于发光强度之比的平方根。左强度 16 cd、右强度 36 cd 时，平衡位置离左灯 0.8 m，两面都是 25 lx。',
 formula:'E = I/r²　｜　E左 = E右 时，r左 / r右 = √(I左 / I右)，r左 + r右 = 2 m',
 limit:'等效点光源，两个感光面背靠背且厚度忽略，忽略杂散光、反射和遮挡。色带和移动光点只提示光路，色彩与运动速度不编码光谱或光速。滑尺只能按 0.05 m 步进，理论平衡点不一定落在刻度上。',
 challenge:{question:'左灯 16 cd、右灯 64 cd，能把探头恰好放在平衡点吗？',answer:'理论距离比是 1∶2，左距应为 2/3 m。导轨没有这个档位。比较 0.65 m 和 0.70 m 两次，照度差会跨过零点。'},
 sources:[['NIST · 光度计与距离平方反比定律','https://nvlpubs.nist.gov/nistpubs/bulletin/06/nbsbulletinv6n4p543_A2b.pdf#page=9'],['匹兹堡大学 · 点光源照度定律','https://www.webvision.pitt.edu/book/part-viii-psychophysics-of-vision/psychophysics-of-vision/']],
 related:['squarelaw','pinhole','inverse'],
 build(k,v){
  const [L,R,d]=v,[delta,el,er]=measure(v).map(t=>t.value)
  const {group,mat,basic,box,soft,cyl,ring,fluted,bolt,chrome,steel,cream,marine,graphite,deep,red,gold,opal,
   ink,text,face,lcd,button,deck,stand,sleeve,rearPanel,pack}=apparatus(k)
  const U=2.423,Y=.467,Z=-.155,X=(d-1)*U,amber=mat('#ff9038',1,.3,.23),blue=mat('#166bd6',1,.19,.26)
  deck(6.836,2.351,-1.431,'03   /   LIGHT',amber)
  const bed=named(soft([6.241,.358,.455],deep,[0,-.48,Z]),'lux-bed')
  const rails=[],guideY=-.216,railZ=.137
  const rule=named(group([0,-.492,.088]),'lux-rule')
  // Two bored saddles locate the ends of both parallel shafts. The
  // support posts below stop at the underside of the solid bed.
  const profile=new T.Shape([[-.17,-.085],[.17,-.085],[.205,-.048],[.205,.047],[.179,.074],[-.179,.074],[-.205,.047],[-.205,-.048]].map(p=>new T.Vector2(...p)))
  for(const side of [-1,1]){
   const bore=new T.Path()
   bore.absarc(side*railZ,0,.0525,0,tau,true)
   profile.holes.push(bore)
  }
  const saddle=new T.ExtrudeGeometry(profile,{depth:.124,bevelEnabled:false,curveSegments:18})
  const saddles=[]
  for(const sign of [-1,1]){
   stand(sign*2.21,Z,-1.431,.749,.133)
   const support=k.mesh(saddle,steel,[sign*2.17-.062,guideY-rule.position.y,Z-rule.position.z],rule)
   support.rotation.y=Math.PI/2
   saddles.push(support)
   rails.push(named(cyl('x',.052,4.483,chrome,[0,guideY,Z+sign*railZ]),'lux-rail-'+sign))
  }
  box([5.49,.291,.031],cream,[0,0,0],rule)
  for(let i=0;i<=40;i++){
   const x=(i/20-1)*U,big=i%4===0
   box([.008,big?.109:.066,.006],ink,[x,big?.079:.101,.0185],rule)
  }
  // Print neighbouring graduations together at the original resolution.
  // Keep short strips so the label layout can bound the visible readings.
  for(let i=0;i<=10;i+=3){
   const n=Math.min(3,11-i),step=U/5,w=(n-1)*step+.24
   const print=face(w,.111,(c,W,H)=>{
    c.font='700 '+Math.floor(.81*H)+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif'
    c.fillStyle='#173853';c.textAlign='center';c.textBaseline='middle'
    for(let j=0;j<n;j++)c.fillText(((i+j)/5).toFixed(1),(.12+j*step)*W/w,H*.53,.24*W/w*.98)
   },[(i+(n-1)/2)*step-U,-.06,.02],rule,0,0,0,420)
   if(print)(k.readouts??=[]).push(print)
  }
  text('m',.11,.128,[2.64,-.061,.02],rule,'#163959')
  for(const sign of [-1,1])bolt([sign*2.67,.078,.0215],rule,.03)
  const cart=named(group([X,0,Z]),'photometer-probe')
  const carriage=[soft([.272,.053,.581],graphite,[0,-.1105,.031],cart,.016)]
  for(const s of [-1,1])carriage.push(named(sleeve('x',.058,.079,.342,gold,[0,guideY,s*railZ],cart),'lux-sleeve-'+s))
  // Index the short profiles so both fittings pack with the matching
  // metal on the moving carriage.
  function fitting(outline,depth,paint,position,parent=cart){
   const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)))
   const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false})
   geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
   return k.mesh(geo,paint,position,parent)
  }
  cyl('y',.088,.044,steel,[0,-.062,0],cart,.061)
  cyl('y',.053,.142,chrome,[0,.031,0],cart)
  cyl('y',.053,.111,red,[0,-.333,.326],cart,0).rotation.x=Math.PI
  box([.046,.1165,.057],red,[0,-.21925,.326],cart)
  // Fold around the front edge, leaving a gap under the rounded slide.
  // The pointer stays centred over the same graduation.
  fitting([[.3215,-.1015],[.365,-.1015],[.372,-.1085],[.372,-.154],[.365,-.161],
   [.287,-.161],[.28,-.154],[.28,-.143],[.3375,-.143],[.3375,-.1195],[.3215,-.1195]],
   .092,red,[.046,0,0]).rotation.y=-Math.PI/2
  const housing=soft([.122,.68,.678],deep,[0,Y,0],cart)
  // Match the housing's actual lower facets along its straight section.
  // A flat foot on the other side seats the entire post cross-section.
  const rim=housing.geometry.attributes.position,contact=new Map()
  for(let i=0;i<rim.count;i++){
   if(Math.abs(rim.getZ(i))<.29&&rim.getY(i)<-.29)contact.set(rim.getX(i),Y+rim.getY(i))
  }
  const arc=[...contact].sort(([a],[b])=>a-b)
  fitting([[arc[0][0],.102],...arc,[arc.at(-1)[0],.102]],.118,steel,[0,0,-.059])
  for(const sign of [-1,1]){
   cyl('x',.282,.031,steel,[.0765*sign,Y,0],cart)
   cyl('x',.243,.044,sign<0?amber:blue,[.114*sign,Y,0],cart)
   // The collecting strips terminate outside the full light cone.
   for(let i=0;i<4;i++){
    const z=(i-1.5)*.077,inside=Math.sqrt(.156**2-(Math.abs(z)-.005)**2)
    const outside=Math.sqrt(.234**2-(Math.abs(z)+.005)**2)
    for(const s of [-1,1])box([.006,outside-inside,.01],chrome,[.139*sign,Y+s*(inside+outside)/2,z],cart)
   }
  }
  // A second saddle matches the rounded top of the probe and the flat
  // land under the keypad. Keep it attached when inspecting the keys.
  const keypad=named(group(undefined,cart),'lux-probe-controls')
  const top=2*Y-.102
  named(fitting([[arc[0][0],top],...arc.map(([x,y])=>[x,2*Y-y]),[arc.at(-1)[0],top]],
   .026,steel,[0,0,.005],keypad),'lux-keypad-saddle')
  soft([.584,.226,.081],deep,[0,top+.113,.018],keypad,.027)
  for(const side of [-1,1])bolt([side*.233,top+.126,-.0285],keypad,.031).rotation.y=Math.PI
  for(const s of [-1,1])button(s<0?'◀':'▶',[s*.144,top+.116,.131],2,Math.max(.4,Math.min(1.6,+(d+.05*s).toFixed(2))),.22,marine,keypad)
  pack(keypad)
  const pulses=[],lamps=[],mounts=[],rays=named(group(),'lux-paths')
  const pulseShape=new T.SphereGeometry(.037,16,10)
  // Both curved seats bear on the barrel in the clear intervals on
  // either side of the cooling rings. The post stops below the seats.
  const seatProfile=new T.Shape()
  seatProfile.moveTo(-.136,-.44)
  seatProfile.lineTo(.136,-.44)
  seatProfile.lineTo(.136,-.406)
  // Match the barrel's 48 facets at the saddle and cooling fin bores.
  for(let j=2;j>=-2;j--)seatProfile.lineTo(.386*Math.sin(j*tau/48),-.386*Math.cos(j*tau/48))
  seatProfile.lineTo(-.136,-.406)
  seatProfile.closePath()
  const seat=new T.ExtrudeGeometry(seatProfile,{depth:.058,bevelEnabled:false,curveSegments:6})
  const fin=new T.LatheGeometry([[.386,-.015],[.391,-.015],[.395,-.01],[.395,.01],[.391,.015],[.386,.015],[.386,-.015]]
   .map(p=>new T.Vector2(...p)),48)
  function cover(parent,y,z,w,h,label){
   const back=rearPanel(parent,[0,y,z-.016],w,h,label)
   for(const o of back.children){
    if(o.isGroup)o.position.z=.022 // washer back at the outer face
    if(o.material===steel){o.position.z=.0235;o.position.y+=.001*h}
   }
  }
  for(const [index,sign] of [-1,1].entries()){
   const strength=index?R:L,shade=index?blue:amber
   const head=named(group([sign*U,Y,Z]),'lux-source-'+index)
   const source=[head],mount=[]
   lamps.push(source)
   mounts.push(mount)
   const body=group([0,0,0],head)
   body.rotation.y=index?Math.PI:0
   for(const [r,len,ax,material] of [[.386,.3825,-.26975,deep],[.429,.099,-.029,shade],[.384,.022,.0315,gold],[.329,.035,.06,graphite]]){
    cyl('x',r,len,material,[ax,0,0],body)
   }
   fluted('x',.353,.178,steel,[-.55,0,0],body,32,graphite)
   for(let i=0;i<5;i++)k.mesh(fin,chrome,[-.368+i*.048,0,0],body).rotation.z=-Math.PI/2
   ring('x',.268,.012,deep,[-.651,0,0],body,40)
   for(let i=-3;i<=3;i++){
    const y=i*.058,span=2*Math.sqrt(.223**2-y*y)
    box([.009,.029,span],graphite,[-.6435,y,0],body)
   }
   for(const sign of [-1,1])bolt([-.645,sign*.31,0],body,.021).rotation.y=-Math.PI/2
   const glow=basic(index?'#81eaff':'#ffe774')
   glow.color.multiplyScalar(.38+strength/60)
   cyl('x',.264,.0255,glow,[.09025,0,0],body)
   sleeve('x',.331,.37,.0635,shade,[.07425,0,0],body)
   // Both lamp bezels end on the same plane so the six radial stays
   // sit on their faces instead of passing through the retaining rings.
   sleeve('x',.264,.288,.0285,chrome,[.09175,0,0],body)
   for(let i=0;i<6;i++){
    const a=tau*i/6
    k.rod([.119,.281*Math.sin(a),.281*Math.cos(a)],[.119,.353*Math.sin(a),.353*Math.cos(a)],.013,steel,body)
   }
   box([.205,.042,.195],steel,[-.223,.416,0],body)
   soft([.697,.294,.426],deep,[0,.584,0],head)
   lcd(strength+' cd',.583,.175,[0,.584,.283],head)
   cover(head,.584,-.213,.531,.211,index?'右灯   /   cd':'左灯   /   cd')
   k.bind(head,index,strength>=64?4:strength+4)
   for(const x of [-.124,-.42]){
    const cradle=k.mesh(seat,steel,[x-.029,0,0],body)
    cradle.rotation.y=Math.PI/2
    mount.push(cradle)
   }
   mount.push(named(box([.374,.039,.276],graphite,[-.272,-.4595,0],body),'lux-seat-plate-'+index),
    named(cyl('y',.107,.1,steel,[-.239,-.529,0],body),'lux-seat-post-'+index),
    named(soft([.605,.189,.51],shade,[sign*.121,-.6735,0],head,.028),'lux-seat-base-'+index))
   const target=X+sign*.136,start=sign*(U-.103)
   const tint=index?'#4cc5ff':'#ffb12b'
   source.push(cyl('x',index?.149:.087,Math.abs(target-start),basic(tint,.107+.144*strength/64),[(target+start)/2,Y,Z],rays,index?.087:.149),
    k.rod([start,Y,Z],[target,Y,Z],.013,basic(tint,.76),rays))
   const pulseMaterial=basic(tint)
   for(let i=0;i<3;i++){
    const node=named(k.mesh(pulseShape,pulseMaterial,[start,Y,Z],rays),'lux-pulse')
    source.push(node)
    pulses.push({node,target:target+sign*.04,start:start-sign*.04,i})
   }
   pack(head)
  }
  const panel=named(group([0,-1.05,.851]),'photometer-comparison')
  soft([2.608,.762,.42],deep,[0,0,0],panel,.066)
  cover(panel,0,-.21,2.275,.554,'照度比较   /   lx')
  const gauge=named(group(undefined,panel),'lux-balance-scale')
  for(const side of [-1,1]){
   lcd((side<0?el:er).toFixed(2)+' lx',1.031,.201,[side*.612,.161,.28],panel,side<0?'#ffce7a':'#87e8ff')
   text(side<0?'−1':'+1',.177,.102,[side*1.114,-.157,.216],gauge)
   for(const h of [-1,1])bolt([1.209*side,h*.292,.217],panel,.033)
  }
  box([1.969,.026,.012],steel,[0,-.16,.216],gauge)
  for(let i=-10;i<=10;i++)box([.011,i%5?.056:.109,.014],opal,[.095*i,-.196,.229],gauge)
  text('0',.118,.117,[0,-.314,.232],gauge)
  const xRatio=.95*delta/(el+er)
  box([2.076,.025,.024],steel,[0,.0035,.222],gauge)
  const cursor=box([.132,.019,.132],graphite,[xRatio,-.0185,.276],panel)
  const marker=named(cyl('y',.06,.132,red,[xRatio,-.094,.271],panel,0),'photometer-zero')
  marker.rotation.x=Math.PI
  k.label('左灯',[0,.994-Y,.027-Z],'#a45108',lamps[0][0])
  k.label('右灯',[0,.994-Y,.027-Z],'#176195',lamps[1][0])
  k.label('双面探头',[0,.483,.214],'#125973',cart)
  const ratio=k.label('照度差 / 照度和',[0,-.378,.268],'#165b77',gauge)
  pack(cart);pack(rule);pack(gauge);pack(panel);pack()
  carriage.push(...cart.children.filter(o=>o.material===red))
  assemblies(k,['底座与支柱','两根支柱在同一高度托住床身。从侧面看，移动探头时，两个灯心和探头中心始终等高。'],
   [[bed,...rails,...saddles],'床身与双导轨','两根平行导轨穿过滑座的套筒，让探头沿直线移动。俯视时，两束光都垂直照到感光面。'],
   [rule,'距离标尺','左灯对准 0 m，右灯对准 2 m。每小格是 0.05 m，指针在 0.80 m 时，探头到右灯还有 1.20 m。'],
   [carriage,'滑座与读数针','两个金色套筒沿导轨滑动，橙色针尖跟着探头一起移动。正对标尺读针尖下的刻度，可以减小斜看造成的误差。'],
   [cart,'双面探头','两面分别接收左灯和右灯的光。探头左移时，左面离灯更近，照度增大，右面离灯更远，照度减小。'],
   [keypad,'探头移位键','每按一次箭头，探头移动一小格。若相邻两格的读数差一正一负，平衡点就在它们之间。'],
   [mounts[0],'左灯定位座','两块弧形托板托住灯筒，灯心对齐标尺零点。先找这个起点，再沿导轨量到探头中心。'],
   [mounts[1],'右灯定位座','右灯固定在标尺的 2 m 处。向右移动探头一格，左距增加 0.05 m，右距同时减少 0.05 m。'],
   [lamps[0],'左侧光源','黄光带指向探头左面。固定左灯强度，把左距从 1 m 减到 0.5 m，观察左面照度怎样变为原来的四倍。'],
   [lamps[1],'右侧光源','蓝光带指向探头右面。距离加倍时，同一束光照到的面积变为四倍，单位面积接到的光减为四分之一。'],
   [panel,'照度比较器','两个窗口分别显示左右照度，单位是勒克斯（lx）。把两灯设为 16 cd 和 36 cd，探头移到 0.80 m，两面都读 25 lx。'],
   [[gauge,cursor,marker],'归零标尺与指针','用左面照度减右面照度，再除以两者之和。指针偏向正值说明左面更亮，向右移探头可以让指针靠近零线。'])
  return {setView(i){
   // In the rail close-up the bottom of the meter touches the viewport.
   ratio.anchor.position.y=i===1?.353:-.378
   ratio.pin=[0,i===1?-1:1]
   ratio.gap=i===1?61:i===3?38:undefined
  },update(t){for(const {node,start,target,i} of pulses)node.position.x=start+(target-start)*((.65*t+i/3)%1)}}
 }
}

