import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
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
  const [left,right,duration]=v,a=measure(v)[0].value
  const {group,mesh,box,soft,mat,steel,gold,chrome,navy,ink,deep,cream,red,aqua,graphite,bolt,marine,
   cyl,text,deck,stand,button,rearPanel,pack}=apparatus(k)
  const R=.681,Y=1.224,H=-.341,U=3.264,target=H-.5*a*duration*duration*U
  const orange=mat('#ff8345',1,.31,.27)
  const profile=(points,n)=>new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),n)
  function cut(shapes,depth,curveSegments=12){
   const blank=new T.ExtrudeGeometry(shapes,{depth,curveSegments,bevelEnabled:false})
   const result=mergeVertices(blank).translate(0,0,-depth/2)
   blank.dispose()
   return result
  }
  // The posts pass through these collars. Flat front and side faces give
  // the axle, diagonal stays and timer brackets real mounting surfaces.
  function clamp(w,d,h,bore){
   const b=.019
   const shape=new T.Shape([[w-b,d],[-w+b,d],[-w,d-b],[-w,b-d],[b-w,-d],[w-b,-d],
    [w,b-d],[w,d-b]].map(p=>new T.Vector2(...p)))
   const hole=new T.Path()
   hole.absarc(0,0,bore,0,tau,true)
   shape.holes.push(hole)
   return cut(shape,h,24).rotateX(Math.PI/2)
  }
  deck(4.053,1.864,-1.818,'02   /   ACCELERATION',orange)
  stand(0,-.329,-1.818,3.298,.119)
  const brace=new T.Shape([[.5,-1.749],[.636,-1.749],[.169,-1.16],[.169,-1.285]].map(p=>new T.Vector2(...p)))
  const gusset=cut(brace,.078)
  mesh(clamp(.169,.153,.16,.119),graphite,[0,-1.2225,-.329])
  for(const s of [-1,1]){
   cyl('y',.102,.069,graphite,[s*.568,-1.7835,-.329],undefined,.084,20)
   mesh(gusset,steel,[0,0,-.329]).rotation.y=s<0?Math.PI:0
  }
  const bearing=named(group([0,Y,0]),'atwood-bearing')
  named(mesh(clamp(.193,.147,.318,.119),deep,[0,0,-.329],bearing),'atwood-block')
  cyl('z',.098,.021,steel,[0,0,-.4865],bearing,.098,32)
  cyl('z',.075,.042,gold,[0,0,-.518],bearing,.079,6)
  box([.019,.086,.004],graphite,[0,0,-.541],bearing)
  named(cyl('z',.061,.35,graphite,[0,0,-.007],bearing,.061,32),'atwood-axle')
  for(const s of [-1,1]){
   const edge=s<0?.182:.168
   const stop=profile([[.061,.132],[.108,.132],[.117,.141],[.117,edge],[.061,edge],[.061,.132]],32)
   mesh(stop,graphite,[0,0,0],bearing).rotation.x=s*Math.PI/2
  }
  cyl('z',.094,.045,steel,[0,0,.1905],bearing,.088,6)
  cyl('z',.052,.008,deep,[0,0,.217],bearing,.052,12)
  pack(bearing)
  const wheel=named(group([0,Y,0]),'atwood-wheel')
  // Keep the axisymmetric groove sampled in the rope's frame. Flat lips
  // straddle the rotating rim without clipping its polygon at half steps.
  const groove=profile([[.604,-.03],[.596,-.03],[.596,-.039],[.675,-.039],[.687,-.032],[.687,-.021],
   [.681,-.016],[.672,-.01],[R-.012,-.005],[R-.012,.005],[.672,.01],
   [.681,.016],[.687,.021],[.687,.032],[.675,.039],[.596,.039],[.596,.03],[.604,.03],[.604,-.03]],128)
  const track=named(mesh(groove,gold,[0,Y,0]),'atwood-groove')
  track.rotation.x=Math.PI/2
  const rim=profile([[.532,-.03],[.603,-.03],[.603,.03],[.532,.03],[.532,-.03]],64)
  named(mesh(rim,deep,[0,0,0],wheel),'atwood-rim').rotation.x=Math.PI/2
  const edge=(r,i)=>new T.Vector2(r*Math.sin(i*tau/64),r*Math.cos(i*tau/64))
  const spoke=cut(new T.Shape([...[ -2,-1,0,1,2].map(i=>edge(.181,i)),
   ...[1,0,-1].map(i=>edge(.532,i))]),.052)
  const rivet=new T.CylinderGeometry(.021,.026,.016,8).rotateX(Math.PI/2)
  for(let j=0;j<8;j++){
   const q=group([0,0,0],wheel);q.rotation.z=tau*j/8
   mesh(spoke,marine,[0,0,0],q)
   for(const side of [-1,1]){
    box([.019,.286,.009],steel,[0,.355,side*.0305],q)
    mesh(rivet,chrome,[0,.565,side*.038],q).rotation.y=side<0?Math.PI:0
   }
  }
  const hub=profile([[.066,-.096],[.164,-.096],[.181,-.079],[.181,.079],[.164,.096],[.066,.096],[.066,-.096]],64)
  named(mesh(hub,deep,[0,0,0],wheel),'atwood-hub').rotation.x=Math.PI/2
  const race=profile([[.066,-.016],[.129,-.016],[.129,.016],[.066,.016],[.066,-.016]],64)
  const marks=named(group([0,.637,0],wheel),'atwood-marks')
  const cap=new T.SphereGeometry(.029,16,5,0,tau,0,Math.PI/2)
  for(const sign of [-1,1]){
   mesh(race,gold,[0,0,sign*.112],wheel).rotation.x=Math.PI/2
   cyl('z',.034,.007,graphite,[0,0,sign*.0425],marks,.034,16)
   const dot=mesh(cap,red,[0,0,sign*.046],marks)
   dot.rotation.x=sign*Math.PI/2
   dot.scale.y=.61
   if(sign>0)named(dot,'atwood-marker')
  }
  pack(marks)
  const wrapped=named(mesh(new T.TorusGeometry(R,.012,12,64,Math.PI),ink,[0,Y,0]),'atwood-wrap')
  const lines=[],loads=[],eyes=[]
  // A through-eye with flat seats. The top crimp has the same twelve
  // bore edges as the wire, whose lower end bears on the upper flat.
  const opening=new T.Shape(),theta=Math.asin(.071/.078)
  opening.absarc(0,0,.078,Math.PI-theta,Math.PI+theta,false)
  opening.absarc(0,0,.078,-theta,theta,false)
  opening.closePath()
  const hole=new T.Path()
  hole.absarc(0,0,.043,0,tau,true)
  opening.holes.push(hole)
  const eyelet=cut(opening,.055)
  const crimp=profile([[.012,0],[.026,0],[.026,.018],[.018,.05],[.012,.05],[.012,0]],12)
  const strand=new T.CylinderGeometry(.012,.012,1,12,1,true)
  // Closed stack: only the outer bevels are exposed between the two
  // washers. One continuous inside wall replaces all hidden mating faces.
  const plate=profile([[.218,-.019],[.228,-.013],[.228,.013],[.218,.019]],28)
  const finish=mat('#ffffff',1,.69,.29)
  // The fourth 25 g plate is present even on the lightest load. Follow
  // four of its actual facets, keeping both clamp edges off the bevels.
  const front=.247,seat=[]
  for(let j=-2;j<=2;j++){
   const a=j*tau/28
   seat.push(new T.Vector2(.228*Math.sin(a),.228*Math.cos(a)))
  }
  const halfSeat=seat.at(-1).x
  seat.push(new T.Vector2(halfSeat,front-.013),new T.Vector2(halfSeat-.013,front),
   new T.Vector2(.013-halfSeat,front),new T.Vector2(-halfSeat,front-.013))
  const saddle=new T.ExtrudeGeometry(new T.Shape(seat),{depth:.024,bevelEnabled:false})
  saddle.rotateX(Math.PI/2).translate(0,.012,0)
  for(const [i,m] of [left,right].entries()){
   const side=i===0?-1:1,color=side===1?orange:aqua
   const load=named(group([side*R,H,0]),'atwood-mass-'+i)
   lines.push(named(mesh(strand,ink,[0,0,0]),'atwood-cable-'+i))
   const eye=named(group([0,.294,0],load),'atwood-eye-'+i)
   mesh(eyelet,graphite,[0,0,0],eye)
   mesh(crimp,steel,[0,.071,0],eye)
   cyl('y',.041,.035,steel,[0,-.0885,0],eye,.026,16)
   eyes.push(eye);pack(eye)
   const n=m/25
   // A continuous drawbar connects the two clamping washers. Adjacent
   // bevels make individual 25 g plates legible without floating gaps.
   const top=.139,pitch=.038,height=n*pitch
   cyl('y',.029,height,steel,[0,top-height/2,0],load,.029,20)
   mesh(profile([[.032,height/2],[.032,-height/2]],20),steel,[0,top-height/2,0],load)
   const stack=named(new T.InstancedMesh(plate,finish,n),'atwood-stack-'+i)
   const transform=new T.Matrix4()
   for(let j=0;j<n;j++){
    stack.setMatrixAt(j,transform.makeTranslation(0,top-(j+.5)*pitch,0))
    stack.setColorAt(j,(j%2?graphite:gold).color)
   }
   load.add(stack)
   for(const y of [top+.0245,top-height-.0245])cyl('y',.241,.049,color,[0,y,0],load,.241,36)
   cyl('y',.074,.023,steel,[0,top-height-.0605,0],load,.081,6)
   const seats=named(new T.InstancedMesh(saddle,steel,i+1),'atwood-seats-'+i)
   const seatY=top-3.5*pitch
   seats.setMatrixAt(0,transform.makeTranslation(0,seatY,0))
   if(i)seats.setMatrixAt(1,transform.makeRotationY(Math.PI/2).setPosition(0,seatY,0))
   load.add(seats)
   soft([.389,.139,.052],navy,[0,0,front+.026],load,.019)
   text(m+' g',.371,.11,[0,0,front+.059],load)
   k.bind(load,i,m===300?100:m+25)
   loads.push(load);pack(load)
   k.label(i?'右侧':'左侧',[0,.176,.209],i?'#9b4817':'#154d71',load).pin=[-side,-1]
  }
  const pointer=named(group([0,0,0],loads[1]),'atwood-pointer')
  const shoulder=front+.016,head=.435-.103/2
  box([.016,.024,.046],orange,[front+.008,.006,.049],pointer)
  const blade=new T.Shape([[shoulder,-.005],[shoulder,.014],[.294,.009],[head,.009],
   [head,-.009],[.294,-.009]].map(p=>new T.Vector2(...p)))
  mesh(cut(blade,.028),orange,[0,0,.049],pointer)
  cyl('x',.035,.103,orange,[.435,0,.049],pointer,0,20)
  pack(pointer)
  const ruler=named(group([1.339,H,-.08]),'atwood-ruler')
  soft([.44,2.021,.114],cream,[0,0,0],ruler,.006)
  for(let j=-25;j<=25;j++){
   const w=j%5?.063:.136,y=-U*j/100
   if(j)box([w,.008,.009],ink,[-.213+w*.5,y,.0615],ruler)
   if(j%5===0)text(j+'',.187,.097,[.055,y,.069],ruler,'#143b56')
  }
  text('cm',.181,.096,[0,.909,.059],ruler,'#143b56')
  // Mount the rule from behind. Keep the end flag clear of the number
  // column and behind the moving pointer even when both marks read zero.
  soft([.181,1.262,.119],steel,[1.339,-1.097,-.222],undefined,.012)
  soft([.442,.09,.311],deep,[1.339,-1.773,-.222],undefined,.022)
  for(const sign of [-1,1])bolt([1.339+sign*.153,-1.722,-.222],undefined,.038,'y')
  for(const y of [-1.22,-.581]){
   box([.363,.113,.0255],graphite,[1.339,y,-.14975])
   for(const sign of [-1,1])cyl('z',.028,.022,chrome,[1.339+sign*.139,y,-.1735],undefined,.028,6)
  }
  const goal=named(box([.059,.021,.017],orange,[1.523,target,-.0145]),'atwood-end')
  const origin=named(box([.133,.021,.017],aqua,[1.1925,H,-.0145]),'atwood-start')
  // Numeric time is read from two stepped decimal digits.
  const read=group([-1.406,-.322,0])
  stand(-1.404,-.265,-1.818,2.03,.069)
  soft([.861,1.018,.261],deep,[0,0,0],read)
  rearPanel(read,[0,0,-.1465],.69,.781,'TIMER  /  s')
  // Stand-off clamps reach the case on either side of the vent panel.
  const clip=clamp(.098,.088,.072,.069)
  for(const y of [-.431,.431]){
   mesh(clip,steel,[.002,y,-.265],read)
   box([.796,.066,.019],graphite,[0,y,-.1675],read)
   for(const sign of [-1,1]){
    box([.044,.066,.0275],steel,[sign*.367,y,-.14425],read)
    cyl('z',.026,.017,gold,[sign*.367,y,-.1855],read,.026,6)
   }
  }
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
  k.label('轻质滑轮',[0,0,.065],'#174663',marks)
  k.label('末位移标记',[0,0,.01],'#ae5722',goal)
  pack(wheel);pack(ruler);pack(read);pack()
  assemblies(k,['底座与支架','两根斜撑托住立柱。释放钩码时，观察轮心和刻度尺相对底座的位置，二者都保持不动。'],
   [bearing,'轮轴与轴座','轴座把水平轮轴固定在立柱上。前后挡肩限制滑轮沿轴窜动，轮毂可绕轴转动。模型忽略轴摩擦。'],
   [[wheel,track],'轻质滑轮','绳槽使轻绳绕过轮顶，改变拉力方向。模型忽略滑轮的转动惯量和轴摩擦，因此两侧绳张力大小相等。'],
   [marks,'轮缘转动标记','从正面看，右侧较重时红点顺时针转动。绳与轮不打滑，转角大小乘以绳中心线到轮轴的距离，就得到绳端移动的距离。转角用弧度表示。'],
   [[wrapped,...lines],'不可伸长的轻绳','上半圈的绳长固定。一侧直绳伸长多少，另一侧就缩短多少。比较两端，速度大小相同、方向相反。'],
   [eyes,'绳端吊环','绳端通过吊环向上拉钩码。观察两只吊环到轮轴的竖直距离，一边增大时，另一边等量减小。'],
   [loads[0],'左侧钩码','取左端向上为正，绳张力减去重力等于左侧质量乘以加速度。若左端下降得越来越快，说明重力大于张力。'],
   [loads[1],'右侧钩码','取右端向下为正，重力减去张力等于右侧质量乘以加速度。保持两侧相差 50 g，给两端各加相同质量，观察加速度怎样变化。'],
   [pointer,'位移指针','指针夹在右侧钩码上，针尖与钩码一起升降。正对尺面看针尖经过哪条刻线，可减小斜看造成的读数误差。'],
   [ruler,'位移刻度尺','相邻小刻线相差 1 cm。从零点向下读正值，向上读负值。先判断右端移动的方向，再读位移。'],
   [[origin,goal],'起点与末位标记','蓝线标出释放时的零点，橙线标出选定时刻的末位置。两边质量相等时，两个标记在同一高度。'],
   [read,'计时器','从静止释放时开始计时，示数单位是秒。固定两侧质量，把观察时长加倍，比较末速度和末位移分别变为原来的几倍。'])
  let stop=false
  return {setView(i){stop=i===1},update(t){
   const time=stop?duration:Math.min(duration,(t%(8*duration+1.22))/8)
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
