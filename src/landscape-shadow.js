import * as T from 'three'
import {unit} from './workshop-units.js'
import {terrain,trees,parameter as p,preset as test,reading as read,camera as lens,pal as C,PI,Y,Z} from './landscape-kit.js'

export function shadows([stickShadow,poleShadow]){
 return {height:poleShadow/stickShadow,factor:1/stickShadow}
}
function build(k,vs){
 const [small,big]=vs,{height}=shadows(vs)
 const w=terrain(k,11.12,6.565),s=.551
 const {group,box,rod,soft,drum,ball,torus,display,tag,floor}=w
 unit(floor,'测量台底座','底座托住整块操场。转到侧面看，两根杆的脚在同一高度，量杆高时从操场表面开始。')
 const yard=group([0,.146,0],floor)
 unit(yard,'水平测量场','两条红色跑道一样平。让两根杆竖直站好，影长就可以沿地面从杆脚一直量到影尖。')
 const grass=-.024
 soft([0,-.081,0],[10.851,.114,6.283],'#7ac596',yard)
 // The flush strips leave y = 0 as the common datum for both rulers.
 for(const z of [-.977,1.192]){
  const colour=z<0?'#de7357':'#da7653'
  let start=-.742
  for(const j of [-1,0,1]){
   const at=j*.558-.014
   box([-.303,-.012,z+(start+at)/2],[8.264,.024,at-start],colour,yard)
   box([-.303,-.012,z+at+.014],[8.264,.024,.028],C.snow,yard)
   start=at+.028
  }
  box([-.303,-.012,z+(start+.742)/2],[8.264,.024,.742-start],colour,yard)
 }
 const campus=unit(group(undefined,yard),'校园参照物','教学楼、树和长凳标出操场四周的位置。它们只作布景，比较长短时要看一米标杆和黄尺。')
 const tree=(x,z,size)=>trees(w,campus,x,grass-.005*size,z,size)
 for(let i=0;i<15;i++)tree(-4.917+i*.692,-2.628,.57+.34*Math.sin(i*.933+2)**2)
 const school=group([4.567,grass,-.64],campus,[0,-.094,0])
 soft([0,.935,0],[1.079,1.87,2.909],C.snow,school)
 for(const side of [-1,1])for(let j=0;j<6;j++)for(const y of [.401,.972,1.503]){
  box([side*.557,y,-1.186+.471*j],[.035,.334,.38],C.navy,school)
  box([side*.59,y+.017,-1.186+.471*j],[.031,.267,.328],j%3===0?C.lemon:C.sky,school)
 }
 for(const side of [-1,1]){
  box([side*.406,.122,1.512],[.307,.072,.115],C.blue,school)
  box([side*.126,.324,1.5],[.248,.648,.091],C.teal,school)
  drum([side*.046,.304,1.556],.018,.021,C.lemon,school,Z,12)
 }
 for(const y of [.71,1.116])box([0,y,1.512],[1.095,.072,.115],C.blue,school)
 for(const side of [-1,1])for(const y of [.401,.972,1.503]){
  box([side*.255,y,-1.473],[.366,.343,.037],C.navy,school)
  box([side*.255,y,-1.5065],[.298,.279,.03],C.sky,school)
 }
 soft([0,1.922,0],[1.246,.104,3.107],C.blue,school)
 drum([0,1.491,1.5105],.301,.112,C.steel,school,Z)
 drum([0,1.491,1.586],.266,.039,C.snow,school,Z)
 rod([0,1.491,1.6245],[.12,1.565,1.6245],.019,C.indigo,school)
 rod([0,1.491,1.6555],[0,1.697,1.6555],.012,C.indigo,school)
 drum([0,1.491,1.638],.029,.065,C.orange,school,Z,12)
 const extra=group([0,grass,0],campus)
 for(const idx of [0,1,2]){
  const x=-4.649+.481*idx,z=2.795-idx*.118
  box([x,.18,z],[.425,.042,.224],C.snow,extra)
  for(const a of [-1,1])rod([x+.131*a,0,z],[x+.131*a,.159,z],.034,C.steel,extra)
 }
 for(let i=0;i<4;i++)tree(-4.803,-1.397+.847*i,.872)
 // Attach a level foot to the underside of each tilted readout. It follows
 // the readout when switching between the field and the parallel-ray view.
 function stand(screen,height,width,surface){
  // Reuse the reading on a separate outward-facing panel, so the numerals
  // stay upright when walking around the playground.
  const front=screen.getObjectByName(screen.name+' face')
  soft([0,0,-.06275],[front.geometry.parameters.width+.059,height+.053,.0265],C.navy,screen)
  const rear=k.mesh(front.geometry,front.material,[0,0,-front.position.z],screen)
  rear.rotation.y=PI;rear.name=screen.name+' rear'
  k.readouts.push(rear)
  const half=(height+.125)/2,r=.025,angle=-screen.rotation.x
  // Seat the top of the twelve-sided crossbar on the tilted underside.
  // Its vertical radius is r, but the support normal is at an angle.
  const step=PI/6,reach=r*Math.cos(angle-Math.round(angle/step)*step)
  const foot=group([0,-half-reach,0],screen,[angle,0,0])
  foot.name='display support'
  const drop=screen.position.y-surface-(half+reach)*Math.cos(angle)
  box([0,-drop+.008,0],[width,.016,.135],C.steel,foot)
  rod([-width*.39,0,0],[width*.39,0,0],r,C.navy,foot,12)
  for(const sign of [-1,1])rod([sign*width*.3,-drop+.016,0],[sign*width*.3,-r,0],.023,C.steel,foot,12)
 }
 const matrix=group([0,0,0],yard),objects=[],readouts=[]
 const sleeve=profile=>new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),22)
 for(const [index,x,z,H,L,hue] of [[0,.408,1.192,1,small,C.indigo],[1,-2.911,-.977,height,big,C.blue]]){
  const h=H*s,len=L*s
  const stick=group([x,0,z],matrix);stick.name=index?'flagpole':'reference'
  unit(stick,index?'旗杆与垂线':'一米标杆',index?'看升旗绳的方向，找到竖直的旗杆。旗杆影长是标杆影长的几倍，旗杆就有几米高。':'十段等长色带合起来是一米，每段长十厘米。先量这根杆的影长，再把它当作一份来数旗杆的影子。')
  objects.push(stick)
  k.bind(stick,index,index?(big===9?5:big+1):(small===2?1:small+.25))
  drum([0,h/2,0],index?.047:.027,h,index?C.silver:C.indigo,stick,Y,22,'metal')
  const rays=unit(group([0,0,0],stick),'平行光与影尖','同一时刻照到两根杆的阳光方向几乎一样。沿金线从杆顶往下找橙色圆点，地面上的深蓝线段就是要量的影子。')
  // The projection runs all the way from the shaft axis to the tip, even
  // where its first few centimetres are hidden by the pedestal.
  box([len/2,.001,0],[len,.002,index?.164:.105],C.ink,rays)
  drum([len,.011,0],index?.115:.09,.018,C.orange,rays)
  const line=group([0,0,.337],stick)
  unit(line,index?'旗杆量尺':'标杆量尺','从杆脚旁的零刻度数到影尖旁的短线。每四小格是一米，这把尺上共 '+(L*4)+' 小格，量得 '+L+' 米。')
  line.name=index?'pole rule':'stick rule'
  const end=group([len,0,0],line);end.name='shadow tip'
  box([len/2,.014,0],[len+.026,.028,.19],C.lemon,line)
  for(let j=0;j<=L*4;j++)box([j*s*.25,.033,j%4===0?0:-.036],[j%4===0?.026:.018,.01,j%4===0?.171:.097],C.ink,line)
  for(const a of [-.031,len+.031])box([a,.031,0],[.036,.062,.212],hue,line)
  box([len,.003,-.113],[.018,.006,.036],C.snow,line)
  const meter=display('shadow length',[index?len*.39:-.743,.261,index?.757:.447],index?1.046:.77,.255,L+' m',C.lemon,stick,.559)
  unit(meter,'影长读数牌','两块黄字牌分别记下两根杆的影长，m 表示米。先看标杆的读数，再看旗杆的读数，两个长度要用同一个单位。')
  stand(meter,.255,index?.67:.46,index?grass:0)
  readouts.push(meter)
  if(!index){
   // Ten paint bands share the shaft. Only the ends need a closing face.
   const band=new T.CylinderGeometry(.032,.032,1,22,1,true)
   for(let j=0;j<10;j++)w.put(band,j%2?C.snow:C.indigo,[0,(j+.5)*h/10,0],[1,h/10,1],undefined,stick)
   const lip=new T.RingGeometry(.027,.032,22).rotateX(-PI/2)
   w.put(lip,C.snow,[0,h,0],undefined,undefined,stick)
   w.put(lip,C.indigo,[0,0,0],undefined,undefined,stick)
   w.put(sleeve([[.032,.002],[.088,.002],[.088,.009],[.054,.016],[.032,.016],[.032,.002]]),hue,undefined,undefined,undefined,stick)
  }else{
   const pedestal=sleeve([[.047,.002],[.22,.002],[.22,.092],[.143,.092],[.143,.195],[.102,.195],[.102,.307],[.047,.307],[.047,.002]])
   w.put(pedestal,hue,undefined,undefined,undefined,stick)
   for(let i=0;i<6;i++){
    const a=i*PI/3
    drum([.18*Math.cos(a),.101,.18*Math.sin(a)],.019,.018,C.silver,stick,Y,6)
   }
   const clips=[h-.804,h-.146],pitch=(h-.46)/6
   // Seat the two hoist clips on the nearest bands. Their separation
   // follows the flag, even as the mast and its band spacing change.
   const lower=Math.round((clips[0]-.34)/pitch)
   const collar=sleeve([[.047,-.0135],[.056,-.0135],[.056,.0135],[.047,.0135],[.047,-.0135]])
   for(let i=0;i<6;i++)if(i!==lower)w.put(collar,C.navy,[0,.34+pitch*i,0],undefined,undefined,stick)
   // A flat milled into each outer shoulder supports the whole end of
   // the arm. The 22-sided bore still coincides with the mast facets.
   const flat=.061
   const seat=sleeve([[.047,-.019],[.059,-.019],[.068,-.014],[.068,.014],[.059,.019],[.047,.019],[.047,-.019]])
   const profile=seat.attributes.position
   for(let i=0;i<profile.count;i++)profile.setX(i,Math.max(-flat,profile.getX(i)))
   seat.computeVertexNormals()
   // Turn the upper support by three complete facets to meet the line
   // in front of the mast while keeping its bore aligned.
   const angle=3*PI/11,dx=Math.cos(angle),dz=Math.sin(angle)
   const reach=.073*dx+.084*dz-flat,head=h-.096
   w.put(seat,C.navy,[0,head,0],undefined,[0,angle,0],stick)
   rod([-.073,.195,.084],[-.073,head,.084],.0095,C.snow,stick)
   rod([-.073+reach*dx,head,.084-reach*dz],[-.073,head,.084],.011,C.steel,stick)
   for(const y of clips){
    w.put(seat,C.navy,[0,y,0],undefined,undefined,stick)
    rod([-flat,y,0],[-.086,y,0],.013,C.steel,stick)
    rod([-.086,y,0],[-.073,y,.084],.009,C.snow,stick)
   }
   const flag=new T.PlaneGeometry(1.299,.658,30,10)
   const positions=flag.attributes.position,base=positions.array.slice()
   const cloth=k.mesh(flag,k.mat(C.teal,1,.082,.399),[0,h-.475,0],stick)
   unit(cloth,'旗面','旗角固定在旗杆上，另一边随风摆动。留意旗面摆动时影尖的位置，这里只量杆顶投下的影子。')
   cloth.material.side=T.DoubleSide
   cloth.frustumCulled=false
   const colors=[]
   for(let i=0;i<positions.count;i++){
    const fraction=(base[i*3]-base[0])/1.299
    const col=new T.Color(fraction<.15?C.lemon:Math.abs(base[i*3+1]-.127*Math.sin(fraction*10))<.066?C.aqua:'#0284b5')
    colors.push(col.r,col.g,col.b)
   }
   flag.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   cloth.material.vertexColors=true;cloth.material.color.set('#ffffff')
   w.actions.push(t=>{
    for(let i=0;i<positions.count;i++){
     const d=base[i*3]-base[0]
     positions.setXYZ(i,-.086-d,base[i*3+1]+d*(.047*Math.sin(t*2-d*4)-.037),d*.13*Math.sin(4*t-7*d+base[i*3+1]))
    }
    positions.needsUpdate=true;flag.computeVertexNormals()
    flag.boundingBox=flag.boundingSphere=null
   })
  }
  const origin=[0,h,0],rayAt=y=>[len-y*L/H,y,0]
  const extended=[-.66,h+.66*H/L,0]
  // End the inclined cylinder where its lowest rim vertex touches the
  // orange disk. The centreline still passes through the true shadow tip.
  const contact=.02+.018*L/Math.hypot(L,H)
  rod(extended,rayAt(contact),.018,C.amber,rays,12)
  ball(origin,.046,C.orange,rays,'light')
  const path=new T.LineCurve3(new T.Vector3(...extended),new T.Vector3(...rayAt(.074)))
  w.pulse(path,.037,C.lemon,index?7:3,1.52/path.getLength(),rays)
  // Both diagrams share an identical linear scale in X and Y.
  const right=unit(group([0,0,0],stick),'直角标记','两个白色小方角都贴着杆和影子。把它们想成书本的一角，就能看出竖直的杆和水平地面成直角。')
  const a=index?.282:.181,inner=(index?.102:.032)*Math.cos(PI/22)
  box([(inner+a+.008)/2,a,0],[a+.008-inner,.016,.022],C.snow,right)
  box([a,(a-.006)/2,0],[.016,a-.01,.022],C.snow,right)
  for(const j of [0,1])torus([len,.018,0],.16+.041*j,.005,C.lemon,rays,Y,'light',24)
  tag(index?'旗杆顶端':'1 m 标杆',[0,h,0],hue,index?[0,1,3]:[0,1,2],stick)
  tag(index?'旗杆影尖':'标杆影尖',[len,.037,0],C.orange,index?[1,3]:[1,2],stick)
 }
 const screen=display('derived height',[-1.435,.417,2.668],2.087,.613,height.toFixed(2)+' m',C.aqua,yard,.439,'推算旗杆高度')
 unit(screen,'旗杆高度显示牌','旗杆影长是 '+big+' 米，标杆影长是 '+small+' 米。算出 '+big+' 除以 '+small+' 的结果，再乘一米。读数牌保留两位小数。')
 stand(screen,.613,1.26,grass)
 return w.finish(i=>{
  screen.visible=i===0;school.visible=i!==1;extra.visible=i===0
  objects[0].position.set(...(i===1?[2.524,0,-.977]:[.408,0,1.192]))
  for(const display of readouts)display.visible=i!==1
 })
}
export const shadow={
 id:'landscape-shadow',name:'操场上的影子尺',field:'相似与测量',stage:'小学',
 question:'不爬旗杆，能用一根一米长的标杆求出旗杆高度吗？',
 params:[p('一米标杆影长',1,2,.25,1.25,'m'),p('旗杆影长',5,9,1,8,'m')],
 views:[
  lens('校园全景',.399,.417,[0,1.548,.1],9.651,'金线经过杆顶到达影尖。水平地面上的深蓝线段才是影子。点任一杆可改变它的影长读数。'),
  lens('平行光线',0,0,[0,2.314,-.977],6.451,'两条金线在侧面看是平行的。改变标杆影长，两条光线会一起调整倾角。'),
  lens('一米标杆',.13,.607,[.592,.485,1.394],2.162,'黄色卷尺每个大格长 1 米，分成四个小格。用 1 米除以影长，得到每米影子对应的高度。'),
  lens('读旗杆影长',.127,1.188,[-.315,.781,-.238],5.676,'从旗杆底部沿黄尺读到橙色影尖旁。只比较影长，不能把两根杆到同一地点的距离相除。')
 ],
 presets:[test('第一次测量',1,6),test('同杆换时间',1.5,9),test('同光换旗杆',1.5,6)],
 measure(v){const r=shadows(v);return [read('旗杆高度',r.height,'m',2),read('高度与影长之比',r.factor,'',3),read('两影长度比',v[1]/v[0],'',2)]},
 explain:'从侧面看，杆、影子和金色光线围成了直角三角形。同一时刻，照到两根杆的阳光方向几乎一样，所以两个三角形形状相同。把标杆的影子看成一份。旗杆的影子能放下几份，旗杆的高度就是一米的几倍。换个时间再量，影长从 1 米和 6 米变成 1.5 米和 9 米，两次都能算出旗杆高 6 米。',
 formula:'旗杆高度 = 1 m × 旗杆影长 ÷ 标杆影长',
 limit:'近似平行的太阳光，同一时刻测量，杆竖直、地面水平。杆顶的点用于定位，忽略旗面、绳索和其他物体的影子。每组读数代表一次独立测量。只改一个影长时，推算出的旗杆可能不同。杆、影子与量尺同尺度，其他布景仅作示意。',
 challenge:{question:'一米标杆影长 1.25 米，旗杆的影长为 8 米。能直接说旗杆有 8 米高吗？',answer:'不能。旗杆高度是 1 米的 8 ÷ 1.25 = 6.4 倍，即 6.4 米。只有一米标杆的影子也长一米时，杆高才等于影长。'},
 sources:[['安德鲁斯大学 · 利用阴影构造相似三角形','https://www.andrews.edu/~rwright/geometry/powerpoints/lar_shows/06%20Similarity.pdf#page=22'],['密歇根州立大学 · 相似与间接测量','https://connectedmath.msu.edu/sites/_connectedMath/assets/File/Families/cmp3-math-background/7-3%20Math%20Background.pdf#page=13']],
 related:['ratio','similar','shadow','angle'],build
}
