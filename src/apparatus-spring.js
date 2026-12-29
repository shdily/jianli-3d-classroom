import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {apparatus,named,tau,view,val,param,choices,preset} from './apparatus-parts.js'
import {assemblies} from './instrument-assemblies.js'

const rates=[50,100]
const turns=16,coilRadius=.163
// Each end enters a flat clamp along Z. Ease the axial advance over the
// first and last eighth-turn, keeping the pitch constant in the working span.
class Winding extends T.Curve{
 constructor(x,top,bottom){
  super()
  this.x=x;this.top=top;this.pitch=(top-bottom)/(turns-.125)
 }
 getPoint(t,out=new T.Vector3()){
  const u=t*turns,a=u*tau
  const drop=u<.125?4*u*u:u>turns-.125?turns-.125-4*(turns-u)**2:u-.0625
  return out.set(this.x+coilRadius*Math.cos(a),this.top-this.pitch*drop,coilRadius*Math.sin(a))
 }
 getTangent(t,out=new T.Vector3()){
  const u=t*turns,a=u*tau
  return out.set(-tau*coilRadius*Math.sin(a),-this.pitch*Math.min(1,8*u,8*(turns-u)),tau*coilRadius*Math.cos(a)).normalize()
 }
}
const turned=(profile,n=40)=>new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),n)
// Follow the actual facets of the post or collar across the entire seat.
// Index the extrusion so pack() can keep it in the matching metal batch.
function saddle(radius,segments,steps,reach,width,height){
 const points=[]
 for(let i=-steps;i<=steps;i++){
  const a=tau*i/segments
  points.push(new T.Vector2(radius*Math.sin(a),radius*Math.cos(a)))
 }
 points.push(new T.Vector2(width/2,reach),new T.Vector2(-width/2,reach))
 const block=new T.ExtrudeGeometry(new T.Shape(points),{depth:height,bevelEnabled:false})
 return mergeVertices(block.translate(0,0,-height/2).rotateX(Math.PI/2))
}
function measure([m,idx,g]){
 const force=m*g/1000,dx=1000*force/rates[idx]
 return [val('弹簧伸长量',dx,'mm',2),val('测力计示数',force,'N',3),val('储存的弹性势能',.5*force*dx,'mJ',3)]
}
export const spring={
 id:'apparatus-spring',name:'弹簧测力计',stage:'初中',field:'力与形变',
 question:'同一个钩码挂在两根不同的弹簧上，伸长不同，读出的力相同吗？',
 params:[param('钩码总质量',0,500,25,300,'g'),choices('弹簧劲度系数',['50 N/m','100 N/m']),param('重力加速度',2,10,.2,9.8,'m/s²')],
 views:[
  view('测力计全景',.29,.167,[0,-.149,.02],5.863,'跟着亮点从零线读到橙色横针，量出弹簧伸长量。右侧表盘按牛顿读数，点击下方按钮增减钩码。'),
  view('平视刻度',0,.009,[-1.024,.162,.314],2.765,'视线对准横针。先在左尺读伸长多少毫米，再沿同一条横针到右尺读多少牛顿。换硬弹簧后，右尺相邻刻线的距离变小。'),
  view('弹簧内芯',-.669,.321,[-1.174,.743,.01],3.523,'切开护罩观察线圈。质量不变时降低重力加速度，弹簧收缩，钩码随之升高。'),
  view('读力与比较',0,.001,[1.102,-.01,.414],2.895,'记下圆表的牛顿数和下方的毫米数。保持钩码不变，点一下圆表换弹簧。哪一个读数变了？')
 ],
 measure,presets:[preset('轻载',150,0,9.8),preset('质量加倍',300,0,9.8),preset('换硬弹簧',300,1,9.8),preset('卸载调零',0,0,9.8)],
 explain:'静止的钩码受到向下的重力和向上的弹簧拉力，两者大小相等。在弹性范围内，弹簧的伸长量与拉力成正比。对同一钩码，若重力加速度不变，弹簧越硬，伸长量越小。换弹簧后重新标定读数，测得的力仍相同。300 g 在 9.8 m/s² 下对应 2.94 N，50 N/m 的弹簧伸长 58.8 mm。',
 formula:'F = mg = kΔx　｜　弹性势能 E = k(Δx)² / 2。公式中质量用 kg，伸长量用 m。',
 limit:'静态理想弹簧，不计自重、挂钩质量、摩擦及超出弹性范围的变形。设两根弹簧原长相同。移动亮点是读尺辅助标记，右侧为同步模拟表，精确数值来自计算。',
 challenge:{question:'取 g = 10 m/s²，200 g 钩码把 50 N/m 的弹簧拉长多少？换成 100 N/m 呢？',answer:'重力为 2 N，伸长量依次为 40 mm 和 20 mm。指针都指向 2 N。'},
 sources:[['华盛顿州立大学 · 胡克定律演示','https://hub.wsu.edu/physdemos/main/mechanics/'],['密西西比州立大学 · 竖直弹簧的静力平衡与劲度系数','https://labs.physics.msstate.edu/labmanual/PH2990/PH2990%20Simple%20Harmonic%20Motion.pdf#page=2']],
 related:['spring','lever','inertia'],
 build(k,v){
  const [mass,index]=v,[mm,f]=measure(v).map(s=>s.value),rate=rates[index]
  const {group,mesh,soft,box,steel,chrome,gold,graphite,cream,deep,opal,ink,aqua,red,marine,air,black,
   cyl,ring,bolt,text,face,deck,stand,collar,pack}=apparatus(k)
  const x=-1.024,anchor=1.941,zero=.967,unit=.01571,down=unit*mm,Y=zero-down
  deck(4.71,2.198,-2.123,'01   /   FORCE',aqua)
  stand(-1.886,-.464,-2.123,4.391,.087)
  collar([-1.886,2.117,-.464],undefined,.148)
  mesh(saddle(.148,48,5,.20,.156,.09).rotateY(Math.PI/2),steel,[-1.886,2.117,-.464])
  soft([.5455,.136,.204],deep,[-1.41325,2.117,-.464],undefined,.022)
  soft([.233,.138,.709],graphite,[x,2.122,-.214],undefined,.026)
  bolt([x,2.197,0],undefined,.078,'y')
  const seat=anchor-.0645
  cyl('y',.078,.0315,steel,[x,2.03725,0])
  cyl('y',.24,.016,graphite,[x,2.0135,0])
  cyl('y',.209,.129,graphite,[x,anchor,0])
  const cover=named(group(),'spring-shield')
  mesh(turned([[.258,1.1395],[.268,1.1395],[.268,seat],[.258,seat],[.258,1.1395]],56),air,[x,0,0],cover)
  for(const y of [anchor,1.075]){
   const bore=y===anchor?.211:.225
   const band=mesh(turned([[bore,-.0645],[.291,-.0645],[.305,-.05],[.305,.05],
    [.291,.0645],[bore,.0645],[bore,-.0645]],56),marine,[x,y,0],cover)
   if(y!==anchor)named(band,'spring-collar')
   cylBand(.305,.312,.022,gold,[x,y+.026,0],cover,56)
  }
  function cylBand(inner,outer,h,m,p,parent,n){
   const b=h/2
   return mesh(turned([[inner,-b],[outer,-b],[outer,b],[inner,b],[inner,-b]],n),m,p,parent)
  }
  const wire=index?.021:.016,path=new Winding(x,seat-.038,Y+.06)
  const winding=named(mesh(new T.TubeGeometry(path,turns*24,wire,8,false),index?gold:chrome),'spring-coil')
  box([.069,.0615,.047],steel,[x+coilRadius,seat-.03075,-.0235])
  k.bind(winding,1,1-index)
  const car=named(group([x,Y,0]),'spring-slider')
  const slide=cyl('y',.209,.068,graphite,[0,-.012,0],car)
  // A flat on the front of the slider supports the entire pointer pin.
  const rim=slide.geometry.attributes.position
  for(let i=0;i<rim.count;i++)if(rim.getZ(i)>.206)rim.setZ(i,.209)
  slide.geometry.computeVertexNormals()
  box([.069,.0615,.047],steel,[coilRadius,.05275,.0235],car)
  cyl('y',.061,.08,steel,[0,-.086,0],car)
  cyl('z',.014,.025,steel,[0,0,.2215],car,.014,16)
  // The slender, flat pointers stop inside the tick band, short of all
  // numerals. A conical point would enter the face when viewed edge-on.
  const pointer=new T.Shape([[-.392,0],[-.313,.03],[-.313,.01],[-.04,.01],[-.025,.026],[.025,.026],[.04,.01],
   [.313,.01],[.313,.03],[.392,0],[.313,-.03],[.313,-.01],[.04,-.01],[.025,-.026],[-.025,-.026],[-.04,-.01],
   [-.313,-.01],[-.313,-.03]].map(p=>new T.Vector2(...p)))
  named(mesh(new T.ExtrudeGeometry(pointer,{depth:.018,bevelEnabled:false}),red,[0,0,.234],car),'spring-pointer')
  cyl('z',.022,.011,gold,[0,0,.2575],car,.022,20)
  // The extension scale stays fixed. The force scale tracks k.
  const scales=named(group(),'spring-scales')
  const mounts=[.178,-1.697],rulers=[]
  for(const s of [-1,1]){
   const ruler=named(group([x+s*.499,zero,.168],scales),s<0?'extension-ruler':'force-ruler')
   rulers.push(ruler)
   soft([.363,1.977,.081],opal,[0,-.763,0],ruler,.032)
   text(s<0?'mm':'N',.224,.104,[0,.103,.047],ruler,'#174960')
   const n=50,dy=s<0?2*unit:100*unit/rate
   const ticks=named(new T.InstancedMesh(new T.BoxGeometry(),ink,n+1),s<0?'spring-mm':'spring-N')
   const matrix=new T.Matrix4()
   ruler.add(ticks)
   for(let j=0;j<=n;j++){
    const big=j%5===0,d=big?.138:.065
    ticks.setMatrixAt(j,matrix.makeScale(d,big?.008:.005,.008).setPosition(-s*(.148-.5*d),-j*dy,.0445))
   }
   // Use one printed strip per scale, with the same centres as the
   // corresponding major ticks. Only the force graduation depends on k.
   const fontHeight=Math.min(.093,dy*4.72),length=n*dy+fontHeight
   const numbers=face(.16,length,(ctx,W,H)=>{
    ctx.fillStyle='#123251';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='700 '+Math.floor(.81*fontHeight*420)+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif'
    for(let j=0;j<=n;j+=5)ctx.fillText(String(s<0?j*2:j/10),W/2,H*(fontHeight/2+j*dy)/length,.98*W)
   },[s*.087,-n*dy/2,.046],ruler,0,0,0,420)
   if(numbers)(k.readouts??=[]).push(numbers)
   text(s<0?'2 mm / 格':'0.1 N / 格',.313,.079,[0,-.083,-.043],ruler,'#174960',0,Math.PI)
   for(const y of mounts){
    const offset=s*.106
    k.rod([offset,y,-.0405],[offset,y,-.575],.032,graphite,ruler)
    bolt([offset,y,.0465],ruler,.022)
   }
   pack(ruler)
  }
  const shoe=saddle(.087,48,6,.15,.114,.106).rotateY(Math.PI/2)
  for(const y of mounts){
   mesh(shoe,graphite,[-1.886,y+zero,-.464],scales)
   box([1.374,.106,.114],steel,[-1.049,y+zero,-.464],scales)
  }
  // A sliding rod and hook move with the extension. The stacked discs are
  // masses in 25 g increments. Disc count is preserved even for the zero case.
  const hook=named(group([0,-.048,0],car),'spring-hook')
  cyl('y',.037,.204,chrome,[0,-.18,0],hook)
  // A horizontal tangent at the trough carries the ring by its inside
  // surface. Use a regular sample at the exact contact instead of fitting
  // a spline past the bottom of the hook.
  const bent=new T.CubicBezierCurve3(...[[0,-.282], [0,-.331],[-.08,-.351],[-.08,-.407]].map(p=>new T.Vector3(...p,0)))
  mesh(new T.TubeGeometry(bent,16,.022,8,false),steel,[0,0,0],hook)
  const cradle=mesh(new T.TorusGeometry(.08,.022,8,24,Math.PI),steel,[0,-.407,0],hook)
  cradle.rotation.z=Math.PI
  cyl('y',.022,.052,steel,[.08,-.381,0],hook,.022,8)
  pack(hook)
  if(mass>0){
   const stack=named(group([0,-.574,0],car),'spring-weights')
   ring('x',.077,.016,graphite,[0,0,0],stack,40)
   const count=mass/25,h=count*.028
   cyl('y',.042,.059,chrome,[0,-.1225,0],stack,.029,28)
   cyl('y',.043,h,chrome,[0,-.152-h/2,0],stack,.043,32)
   // One bored and chamfered die for all 25 g discs. Neighbouring faces
   // touch at the flats, leaving only the bevels visible at each seam.
   const die=turned([[.045,-.014],[.281,-.014],[.286,-.009],[.286,.009],
    [.281,.014],[.045,.014],[.045,-.014]],32)
   const discs=named(new T.InstancedMesh(die,k.mat('#fff',1,.65,.28),count),'spring-discs')
   stack.add(discs)
   const matrix=new T.Matrix4()
   for(let i=0;i<count;i++){
    discs.setMatrixAt(i,matrix.makeTranslation(0,-.166-i*.028,0))
    discs.setColorAt(i,(i%2?gold:graphite).color)
   }
   cyl('y',.301,.051,deep,[0,-.1775-h,0],stack)
   const mid=-.171-h/2
   mesh(saddle(.301,48,1,.34,.064,.042),graphite,[0,-.1775-h,0],stack)
   soft([.408,.138,.032],deep,[0,mid,.356],stack,.012)
   if(count>1)box([.048,h/2-.0145,.022],graphite,[0,mid-h/4+.00725,.329],stack)
   text(mass+' g',.389,.124,[0,mid,.376],stack)
   k.bind(stack,0,mass-25);pack(stack)
  }
  // Rear clamps leave the back plate and its vents accessible. The posts
  // lie entirely behind the case instead of passing through the dial box.
  const panelSeat=saddle(.092,32,4,.2115,.122,.121),posts=named(group(),'spring-panel-posts')
  for(const sign of [-1,1]){
   const px=1.103+sign*.615
   stand(px,-.512,-2.123,3.333,.066,posts)
   for(const y of [-1.075,1.075]){
    cylBand(.067,.092,.154,steel,[px,y,-.512],posts,32)
    mesh(panelSeat,graphite,[px,y,-.512],posts)
   }
  }
  pack(posts)
  const panel=named(group([1.103,0,0]),'spring-panel')
  soft([1.935,2.665,.601],deep,[0,0,0],panel,.139)
  // Face the calibration plate outwards between the two supporting rods.
  const rear=named(group([0,0,-.3005],panel),'spring-rear')
  rear.rotation.y=Math.PI
  soft([1.463,1.817,.032],graphite,[0,0,.016],rear,.015)
  for(const s of [-1,1])for(const h of [-1,1]){
   cyl('z',.048,.013,steel,[s*.51,h*.79,.0385],rear,.048,20)
   cyl('z',.031,.016,black,[s*.51,h*.79,.053],rear,.031,6)
  }
  for(let i=0;i<6;i++){
   const y=.601-i*.124
   box([.91,.053,.008],black,[0,y,.036],rear)
   box([.94,.013,.017],steel,[0,y+.033,.0405],rear)
  }
  soft([1.012,.505,.032],deep,[0,-.457,.048],rear,.015)
  text('k = '+rate+' N/m',.911,.122,[0,-.353,.067],rear)
  text('1 N → '+1000/rate+' mm',.925,.136,[0,-.563,.067],rear,'#91ffea')
  pack(rear)
  soft([1.799,2.522,.145],cream,[0,0,.373],panel,.067)
  for(const s of [-1,1])for(const h of [-1,1])bolt([s*.783,h*1.14,.4515],panel,.039)
  // Stack the bezel, printed plate and rotating pointer on successive
  // faces. A separate spindle raises the hand above the graduations.
  const gauge=named(group([0,.19,.532],panel),'spring-dial'),r=.784,span=Math.PI*1.35
  text('k = '+rate+' N/m',1.311,.134,[0,.908,-.081],gauge,'#143c64')
  cyl('z',r,.1595,deep,[0,0,-.00675],gauge)
  cyl('z',r*.933,.039,steel,[0,0,.0925],gauge)
  cyl('z',r*.858,.02,opal,[0,0,.122],gauge)
  ring('z',r*.904,.014,chrome,[0,0,.126],gauge)
  for(let i=0;i<=25;i++){
   const a=span*(i/25-.5),size=i%5?.069:.146
   const p=(radius,z)=>[r*radius*Math.sin(a),r*radius*Math.cos(a),z]
   box([.016*r,size*r,.007],ink,p(.8-size/2,.1355),gauge).rotation.z=-a
   if(i%5===0)text(String(i/5),.352*r,.179*r,p(.546,.143),gauge,'#16314a')
  }
  text('N',.493*r,.171*r,[0,-.41*r,.143],gauge,'#123353')
  cyl('z',.034,.034,graphite,[0,0,.149],gauge,.034,24)
  const hand=named(group([0,0,.172],gauge),'dial-hand')
  hand.rotation.z=-span*(f/5-.5)
  const needle=new T.Shape([[-.012,-.102],[-.046,-.043],[-.046,.043],[-.014,.117],[-.005,.821*r],
   [.005,.821*r],[.014,.117],[.046,.043],[.046,-.043],[.012,-.102]].map(p=>new T.Vector2(...p)))
  mesh(new T.ExtrudeGeometry(needle,{depth:.012,bevelEnabled:false}),red,[0,0,-.006],hand)
  cyl('z',.04,.024,graphite,[0,0,.018],hand,.04,24)
  pack(gauge);k.bind(gauge,1,1-index)
  const display=named(group([0,-.793,.5155],panel),'spring-display')
  soft([1.359,.359,.044],graphite,[0,0,-.048],display,.021)
  soft([1.306,.303,.0365],ink,[0,0,-.00775],display,.017)
  text(mm.toFixed(1)+' mm',1.202,.234,[0,0,.016],display,'#92ffec')
  const buttons=[-1,1].map(s=>{
   const value=Math.min(500,Math.max(0,mass+s*25))
   const key=named(group([s*.388,-1.103,.518],panel),'select-0-'+value)
   soft([.659,.231,.061],graphite,[0,0,-.042],key,.026)
   soft([.625,.193,.067],s<0?marine:deep,[0,0,.022],key,.031)
   text(s<0?'− 25 g':'+ 25 g',.531,.139,[0,0,.059],key)
   return k.bind(key,0,value)
  })
  const pulse=named(k.ball(.041,k.basic('#ff8400'),[x-.253,zero,.314]),'spring-guide')
  pulse.visible=mass>0
  const lengthParts=[rulers[0],pulse]
  if(mass>0)lengthParts.push(named(k.rod([x-.253,zero,.303],[x-.253,Y,.303],.009,k.basic('#ffab33'),scales),'spring-guide-path'))
  k.label('伸长量',[x-.642,.942,.213],'#164768',scales).pin=[-1,0]
  k.label('作用力',[x+.642,.942,.213],'#00676d',scales).pin=[1,0]
  k.label('挂钩',[0,-.476,0],'#164768',car)
  k.label('换弹簧',[1.829,.903,.529],'#a04423').pin=[1,0]
  pack(car);pack(scales);pack(cover);pack(panel);pack()
  assemblies(k,['支架与上固定端','上端固定，弹簧只能向下伸长。先卸下钩码，确认零线与横针对齐。'],
   [cover,'护罩与导向环','护罩限制横向摆动。下端导向环中间留有空隙，线圈可以沿竖直方向自由伸缩。'],
   [winding,'弹簧内芯','当前劲度系数为 '+rate+' N/m，拉长 1 cm 需要 '+(rate*.01)+' N。把系数加倍，同一拉力下的伸长量减半。'],
   [car,'滑块与横针','横针固定在滑块上。挂上钩码后，滑块随弹簧下端一起下降，横针两端指向两把尺的同一高度。'],
   [hook,'挂钩','钩码的吊环落在钩底。钩码静止时，挂钩给钩码的向上拉力与钩码的重力大小相等。'],
   [k.root.getObjectByName('spring-weights')||[],'钩码组','每片质量 25 g，叠加质量会增加拉力。重力加速度改变时，同一组钩码的重量也会改变。'],
   [lengthParts,'伸长量尺','左尺每小格 2 mm。亮点从空载零线移到横针处，这段距离就是弹簧的伸长量。换弹簧后，每小格仍是 2 mm。'],
   [rulers[1],'力值标尺','右尺每小格 0.1 N。当前弹簧每伸长 '+100/rate+' mm，拉力增加 0.1 N。换硬弹簧后，相同的力只需更短的伸长量。'],
   [[panel,posts],'表壳与支座','两根立柱支撑读数面板。转到背面看标牌，当前弹簧受到 1 N 的拉力时伸长 '+1000/rate+' mm。'],
   [gauge,'牛顿表盘','圆表从 0 到 5 N，共 25 小格，每格 0.2 N。读红针尖所指的位置，和右边力尺的读数比较。'],
   [display,'伸长量数显','小屏显示伸长量，单位是毫米。左尺每格 2 mm，可用屏上的数值检查自己在两条刻线之间的估读。'],
   [buttons,'钩码调节键','每按一次，钩码总质量改变 25 g。把重力加速度设为 10 m/s²，每加一片钩码，拉力就增加 0.25 N。'])
  return {setView(i){cover.visible=i!==2;scales.visible=i!==2;pulse.visible=i!==2&&mass>0},update(t){pulse.position.y=zero-down*((t*.4)%1)}}
 }
}
