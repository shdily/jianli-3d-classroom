import * as T from 'three'
import {apparatus,named,joinRod,view,val,param,preset,tau,g} from './apparatus-parts.js'
import {assemblies} from './instrument-assemblies.js'
function measure([left,right,t]){
 const a=g*(right-left)/(right+left),T=(g+a)*left*.001
 return [val('右端加速度',a,'m/s²',3),val('绳张力',T,'N',3),val('右端末位移',a*t*t*50,'cm',2),val('右端末速度',a*t,'m/s',3)]
}
export const atwood={
 id:'apparatus-atwood',name:'阿特伍德机',stage:'高中',field:'牛顿运动定律',
 question:'两边始终相差 50 g，一起增加相同质量，重物还会下落得一样快吗？',
 params:[param('左侧总质量',100,300,25,100,'g'),param('右侧总质量',100,300,25,150,'g'),param('观察时长',.1,.3,.05,.3,'s')],
 views:[
  view('启动与下落',.283,.151,[0,-.259,0],5.329,'从静止释放，两只钩码移动的距离相等，方向相反。蓝色标记为起点，橙色标记为选定时刻的位置。'),
  view('右端位移',.006,0,[.99,-.338,.014],2.588,'这里定格在指定时长的末端。右边的橙色指示针指向厘米尺，向下取正，向上读负值。'),
  view('轻绳与滑轮',-.569,.362,[.015,1.155,-.088],2.032,'看金色轮缘上的红点。每一侧绳长的变化等于轮缘转过的弧长。改变左右质量使转向反过来。'),
  view('比较两端',0,0,[0,-.139,.117],4.739,'先选质量相等，再比较两个质量差都为 50 g 的情形。计时器的示数是模型时间。')
 ],
 measure,presets:[preset('平衡',150,150,.3),preset('总质量小',100,150,.3),preset('总质量大',250,300,.3),preset('左边重',200,100,.3)],
 formula:'a = (m右 − m左)g / (m右 + m左)　｜　T = m左(g+a)　｜　s = at²/2',
 explain:'轻绳两端的张力大小相等。取右端向下为正，右边有 m右g − T = m右a，左边有 T − m左g = m左a。两式相加消去张力，驱动力是重力之差，两边都要加速。固定质量差而增加总质量，加速度绝对值就会减小。质量须换成 kg 后再求张力。',
 limit:'绳不可伸长，忽略滑轮转动惯量、轴摩擦和绳质量，绳轮无相对滑动。取 g = 9.8 m/s²。从静止计时，动画减速后在终点短暂停留，再重新释放，未模拟反弹。末速度和末位移以右侧为准，向下为正。',
 challenge:{question:'左边 100 g、右边 150 g，释放 0.30 s 后右边下降多远？',answer:'加速度为 1.96 m/s²，位移为 1.96 × 0.30² / 2 = 0.0882 m，即 8.82 cm。两端张力均为 1.176 N。'},
 sources:[['伊利诺伊理工学院 · 阿特伍德机','https://www.iit.edu/sites/default/files/2019-11/atwood.pdf#page=1'],['伍斯特学院 · 牛顿定律与阿特伍德机','https://physics.wooster.edu/wp-content/uploads/2024/01/LindnerMechanics.pdf#page=65']],
 related:['inertia','pulley','speed','projectile'],
 build(k,v){
  const [left,right,T]=v,a=measure(v)[0].value
  const {group,mesh,box,soft,mat,steel,gold,chrome,navy,ink,deep,cream,red,aqua,graphite,bolt,white,marine,opal,
   cyl,ring,fluted,text,deck,stand,collar,arc,lcd,button,rearPanel,pack}=apparatus(k)
  const R=.681,Y=1.224,H=-.341,U=3.264,target=H-.5*a*T*T*U
  const orange=mat('#ff8345',1,.31,.27)
  deck(4.053,1.864,-1.818,'02   /   ACCELERATION',orange)
  stand(0,-.329,-1.818,3.298,.119)
  for(const s of [-1,1]){
   k.rod([s*.568,-1.772,-.337],[0,-1.152,-.337],.051,steel)
  }
  collar([0,Y,-.329],undefined,.193)
  cyl('z',.129,.671,graphite,[0,Y,-.061])
  cyl('z',.192,.132,deep,[0,Y,-.212])
  const wheel=named(group([0,Y,0]),'atwood-wheel')
  for(const [r,t,m] of [[R-.012-.03,.03,gold],[.579,.043,deep],[.175,.031,gold]])ring('z',r,t,m,[0,0,0],wheel,84)
  for(let j=0;j<8;j++){
   const q=group([0,0,0],wheel);q.rotation.z=tau*j/8
   soft([.079,.441,.079],marine,[0,.361,0],q,.024)
   k.rod([-.013,.193,0],[-.098,.541,0],.022,steel,q)
   bolt([0,.578,.043],q,.032)
  }
  cyl('z',.181,.221,deep,[0,0,0],wheel)
  cyl('z',.127,.093,steel,[0,0,.13],wheel)
  fluted('z',.089,.075,graphite,[0,0,.214],wheel,22)
  bolt([0,0,.255],wheel,.056)
  const stud=named(k.ball(.048,red,[0,.633,.048],wheel),'atwood-marker')
  const wrapped=named(arc(Array.from({length:65},(_,i)=>[-R*Math.cos(i*Math.PI/64),Y+R*Math.sin(i*Math.PI/64),0]),.012,ink),'atwood-wrap')
  const lines=[],loads=[]
  for(const [i,m] of [left,right].entries()){
   const side=i===0?-1:1,color=side===1?orange:aqua
   const load=named(group([side*R,H,0]),'atwood-mass-'+i)
   lines.push(named(cyl('y',.012,1,ink,[0,0,0]),'atwood-cable-'+i))
   ring('z',.062,.017,graphite,[0,.303,0],load)
   cyl('y',.041,.166,steel,[0,.169,0],load)
   const n=m/25
   for(let j=0;j<n;j++)cyl('y',.228,.036,j%2?graphite:gold,[0,.12-j*.038,0],load)
   for(const y of [.164,.109-n*.038])cyl('y',.241,.049,color,[0,y,0],load)
   soft([.389,.139,.052],navy,[0,0,.227],load,.019)
   text(m+' g',.371,.11,[0,0,.26],load)
   k.bind(load,i,m===300?100:m+25)
   loads.push(load);pack(load)
   k.label(i?'右侧':'左侧',[0,.176,.209],i?'#9b4817':'#154d71',load)
  }
  const pointer=named(group([0,0,0],loads[1]),'atwood-pointer')
  box([.211,.017,.028],red,[.293,0,.049],pointer)
  cyl('x',.038,.103,red,[.435,0,.049],pointer,0)
  const ruler=named(group([1.339,H,-.08]),'atwood-ruler')
  soft([.44,2.021,.114],cream,[0,0,0],ruler)
  for(let j=-25;j<=25;j++){
   const w=j%5?.063:.136,y=-U*j/100
   box([w,.008,.009],j===0?aqua:ink,[-.216+w*.5,y,.064],ruler)
   if(j%5===0)text(j+'',.187,.097,[.055,y,.069],ruler,'#143b56')
  }
  text('cm',.181,.096,[0,.909,.059],ruler,'#143b56')
  soft([.181,1.31,.119],steel,[1.34,-1.121,-.202])
  const goal=named(box([.122,.021,.017],orange,[1.458,target,.012]),'atwood-end')
  const origin=named(box([.122,.021,.017],aqua,[1.155,H,.012]),'atwood-start')
  // Numeric time is read from two stepped decimal digits.
  const read=group([-1.406,-.322,0])
  stand(-1.404,-.265,-1.82,1.851,.069)
  soft([.861,1.018,.261],deep,[0,0,0],read)
  rearPanel(read,[0,0,-.136],.69,.781,'TIMER  /  s')
  text('TIME  /  s',.68,.128,[0,.344,.147],read)
  soft([.765,.337,.071],ink,[0,.045,.14],read)
  text('0.',.182,.224,[-.223,.045,.176],read,'#78f6e9')
  const digits=[]
  for(let i=0;i<2;i++){
   const q=named(group([-.003+.169*i,.045,.186],read),'timer-'+i)
   const cells=[]
   for(let n=0;n<10;n++){
    const mark=named(group([0,0,0],q),'digit-'+n)
    text(n+'',.162,.217,[0,0,0],mark,'#78f6e9');cells.push(mark)
   }
   digits.push(cells)
  }
  button('0.1 s',[-.182,-.303,.174],2,.1,.305,marine,read)
  button('0.3 s',[.182,-.303,.174],2,.3,.305,marine,read)
  k.label('轻质滑轮',[0,Y+.608,.014],'#174663')
  k.label('末位移标记',[1.501,target,.035],'#ae5722')
  pack(wheel);pack(ruler);pack(read);pack()
  assemblies(k,['底座与支架','立柱固定轮轴和刻度尺。先检查绳两端能否自由升降，再从相同的起点释放。'],
   [wheel,'轻质滑轮','轮缘的红点用来追踪转动。绳不打滑时，红点扫过的角度乘以轮半径就是绳端的位移大小。'],
   [[wrapped,...lines],'不可伸长的轻绳','上半圈弧长固定。一边变长多少，另一边就缩短多少，所以两端速度大小相同。'],
   [loads[0],'左侧钩码','这里把左端向上定为正。绳张力减去左侧重力等于左侧质量乘以加速度。'],
   [loads[1],'右侧钩码与指针','这里把右端向下定为正。右侧重力减去绳张力是右端合力，橙色指针随钩码一起移动。'],
   [[ruler,origin,goal],'位移刻度尺','蓝线是零点，橙线给出选定时长的末位置。若左侧较重，右端向上，读到负位移。'],
   [read,'计时器','从静止释放时计时。在质量不变的条件下把观察时长加倍，末速度翻倍，末位移变成四倍。'])
  let stop=false
  return {setView(i){stop=i===1},update(t){
   const time=stop?T:Math.min(T,(t%(8*T+1.22))/8)
   const dist=.5*a*time*time*U
   for(let i=0;i<2;i++){
    const side=i?1:-1,y=H-side*dist
    loads[i].position.y=y
    joinRod(lines[i],[side*R,Y,0],[side*R,y+.365,0])
   }
   wheel.rotation.z=-dist/R
   const hundredths=Math.round(time*100)
   digits.forEach((row,i)=>row.forEach((obj,j)=>obj.visible=j===(i?hundredths%10:Math.floor(hundredths/10))))
  }}
 }
}
