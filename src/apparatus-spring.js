import {apparatus,named,tau,view,val,param,choices,preset} from './apparatus-parts.js'
import {assemblies} from './instrument-assemblies.js'

const rates=[50,100]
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
  view('平视刻度',0,.009,[-1.024,.162,.314],2.765,'橙色横线对应左侧伸长量和右侧力值。两把尺的零点对齐，换弹簧时只有力的刻度需要重新标定。'),
  view('弹簧内芯',-.669,.321,[-1.174,.743,.01],3.523,'切开护罩观察线圈。质量不变时降低重力加速度，弹簧收缩，钩码随之升高。'),
  view('读力与比较',0,.001,[1.102,-.01,.414],2.895,'把刚才的弹簧换成两倍劲度系数的新弹簧。比较指针和下方的伸长量读数。')
 ],
 measure,presets:[preset('轻载',150,0,9.8),preset('质量加倍',300,0,9.8),preset('换硬弹簧',300,1,9.8),preset('卸载调零',0,0,9.8)],
 explain:'静止的钩码受到向下的重力和向上的弹簧拉力，两者大小相等。在弹性范围内，弹簧的伸长量与拉力成正比。对同一钩码，若重力加速度不变，弹簧越硬，伸长量越小。换弹簧后重新标定读数，测得的力仍相同。300 g 在 9.8 m/s² 下对应 2.94 N，50 N/m 的弹簧伸长 58.8 mm。',
 formula:'F = mg = kΔx　｜　弹性势能 E = k(Δx)² / 2。公式中质量用 kg，伸长量用 m。',
 limit:'静态理想弹簧，不计自重、挂钩质量、摩擦及超出弹性范围的变形。设两根弹簧原长相同。移动亮点是读尺辅助标记，右侧为同步模拟表，精确数值来自计算。',
 challenge:{question:'取 g = 10 m/s²，200 g 钩码把 50 N/m 的弹簧拉长多少？换成 100 N/m 呢？',answer:'重力为 2 N，伸长量依次为 40 mm 和 20 mm。指针都指向 2 N。'},
 sources:[['华盛顿州立大学 · 胡克定律演示','https://hub.wsu.edu/physdemos/main/mechanics/'],['安德鲁斯大学 · 弹簧劲度与静态伸长','https://www.andrews.edu/services/physicsenterprises/products/lab-kits/physics1-resources/phys1_lab-11-simple-harmonic-motion_writeup.pdf#page=9']],
 related:['spring','lever','inertia'],
 build(k,v){
  const [mass,index]=v,[mm,f]=measure(v).map(s=>s.value),rate=rates[index]
  const {group,soft,box,mat,steel,chrome,black,gold,graphite,cream,deep,opal,ink,aqua,red,marine,air,
   cyl,sleeve,ring,bolt,text,deck,stand,collar,lcd,button,rearPanel,arc,helix,dial,pack}=apparatus(k)
  const x=-1.024,anchor=1.941,zero=.967,unit=.01571,down=unit*mm,Y=zero-down
  deck(4.71,2.198,-2.123,'01   /   FORCE',aqua)
  stand(-1.886,-.464,-2.123,4.391,.087)
  collar([-1.886,2.117,-.464],undefined,.148)
  soft([1.136,.136,.233],deep,[-1.44,2.117,-.464])
  soft([.233,.138,.709],graphite,[x,2.122,-.214])
  bolt([x,2.194,.024],undefined,.078,'y')
  cyl('y',.078,.204,steel,[x,2.021,0])
  const cover=named(group(),'spring-shield')
  sleeve('y',.258,.268,.744,air,[x,1.508,0],cover)
  for(const y of [anchor,1.075]){
   if(y===anchor)cyl('y',.305,.129,marine,[x,y,0],cover)
   else named(sleeve('y',.225,.305,.129,marine,[x,y,0],cover),'spring-collar')
   ring('y',.303,.019,gold,[x,y+.047,0],cover)
  }
  cyl('y',.194,.062,graphite,[x,anchor-.029,0])
  const winding=named(helix([x,anchor-.06,0],.168,anchor-.06-Y,16,index?.031:.022,index?gold:chrome),'spring-coil')
  k.bind(winding,1,1-index)
  const car=named(group([x,Y,0]),'spring-slider')
  cyl('y',.209,.068,graphite,[0,-.012,0],car)
  cyl('y',.061,.166,steel,[0,-.043,0],car)
  k.rod([0,0,.021],[0,0,.243],.021,steel,car)
  box([.904,.024,.033],red,[0,0,.243],car)
  for(const s of [-1,1]){
   const head=cyl('x',.048,.104,red,[s*.452,0,.243],car,0)
   if(s<0)head.rotation.z=Math.PI/2
  }
  // The extension scale stays fixed. The force scale tracks k.
  const scales=named(group(),'spring-scales')
  for(const s of [-1,1]){
   const ruler=group([x+s*.499,zero,.168],scales)
   soft([.363,1.977,.081],opal,[0,-.763,0],ruler,.032)
   text(s<0?'mm':'N',.224,.104,[0,.103,.047],ruler,'#174960')
   const n=50,dy=s<0?2*unit:100*unit/rate
   for(let j=0;j<=n;j++){
    const big=j%5===0,d=big?.138:.065
    box([d,big?.008:.005,.008],ink,[-s*(.177-.5*d),-j*dy,.044],ruler)
    if(big)text(String(s<0?j*2:j/10),.163,.093,[s*.082,-j*dy,.054],ruler,'#123251')
   }
   for(const y of [.219,-1.697]){
    k.rod([0,y,-.021],[0,y,-.627],.043,graphite,ruler)
    bolt([s*.118,y-.024,.052],ruler,.033)
   }
  }
  for(const y of [.219,-1.697])k.rod([-1.886,y+zero,-.464],[x+.499,y+zero,-.464],.049,steel,scales)
  // A sliding rod and hook move with the extension. The stacked discs are
  // masses in 25 g increments. Disc count is preserved even for the zero case.
  const hook=named(group([0,-.048,0],car),'spring-hook')
  cyl('y',.037,.292,chrome,[0,-.152,0],hook)
  arc([[0,-.267,0],[0,-.326,0],[-.071,-.404,0],[0,-.487,0],[.088,-.438,0],[.077,-.361,0]],.022,steel,hook)
  if(mass>0){
   const stack=named(group([0,-.574,0],car),'spring-weights')
   ring('x',.077,.016,graphite,[0,0,0],stack)
   const count=mass/25
   cyl('y',.049,.241+count*.028,chrome,[0,-.14-count*.014,0],stack)
   for(let i=0;i<count;i++)cyl('y',.286,.026,i%2?gold:graphite,[0,-.165-i*.028,0],stack)
   cyl('y',.301,.051,deep,[0,-.177-count*.028,0],stack)
   soft([.408,.138,.032],deep,[0,-.171-count*.014,.286],stack)
   text(mass+' g',.389,.124,[0,-.171-count*.014,.306],stack)
   k.bind(stack,0,mass-25);pack(stack)
  }
  for(const sign of [-1,1]){
   stand(1.103+sign*.615,-.117,-2.123,3.513,.066)
   collar([1.103+sign*.615,-1.177,-.117])
  }
  const panel=group([1.103,0,0])
  soft([1.935,2.665,.601],deep,[0,0,0],panel,.139)
  rearPanel(panel,[0,0,-.309],1.463,1.817,'FORCE    /    N')
  soft([1.799,2.522,.145],cream,[0,0,.298],panel,.067)
  for(const s of [-1,1])for(const h of [-1,1])bolt([s*.783,h*1.14,.374],panel,.039)
  text('k = '+rate+' N/m',1.311,.134,[0,1.098,.391],panel,'#143c64')
  const gauge=dial(k,.784,f,'N',5,[0,.19,.407],panel,red,25)
  k.bind(gauge,1,1-index)
  lcd(mm.toFixed(1)+' mm',1.291,.288,[0,-.793,.405],panel)
  for(const s of [-1,1])button(s<0?'− 25 g':'+ 25 g',[s*.388,-1.103,.424],0,Math.min(500,Math.max(0,mass+s*25)),.625,s<0?marine:deep,panel)
  const pulse=named(k.ball(.041,k.basic('#ff8400'),[x+.253,zero,.314]),'spring-guide')
  if(mass>0)k.rod([x+.253,zero,.303],[x+.253,Y,.303],.009,k.basic('#ffab33'),scales)
  k.label('伸长量',[x-.496,.942,.213],'#164768',scales)
  k.label('作用力',[x+.496,.942,.213],'#00676d',scales)
  k.label('挂钩',[0,-.476,0],'#164768',car)
  k.label('换弹簧',[1.109,.903,.529],'#a04423')
  pack(car);pack(scales);pack(cover);pack(panel);pack()
  assemblies(k,['支架与上固定端','上端固定，弹簧只能向下伸长。先卸下钩码，确认零线与横针对齐。'],
   [cover,'护罩与导向环','护罩限制横向摆动。下端导向环中间留有空隙，线圈可以沿竖直方向自由伸缩。'],
   [winding,'弹簧内芯','当前劲度系数为 '+rate+' N/m，拉长 1 cm 需要 '+(rate*.01)+' N。把系数加倍，同一拉力下的伸长量减半。'],
   [car,'滑块与挂钩','挂钩把重力传给弹簧。横针随下端移动，指向两把尺的同一高度。'],
   [k.root.getObjectByName('spring-weights')||[],'钩码组','每片质量 25 g，叠加质量会增加拉力。重力加速度改变时，同一组钩码的重量也会改变。'],
   [[scales,pulse],'长度尺与力尺','左边每小格 2 mm，右边每小格 0.1 N。换硬弹簧后同样的力对应更短的距离，所以力刻度变密。'],
   [panel,'读数表与调节面板','弹簧静止时拉力与钩码重力平衡。把毫米换算为米后乘以劲度系数，应与指针的牛顿读数一致。'])
  return {setView(i){cover.visible=i!==2;scales.visible=i!==2;pulse.visible=i!==2&&mass>0},update(t){pulse.position.y=zero-down*((t*.4)%1)}}
 }
}
