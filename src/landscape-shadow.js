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
 const yard=group([0,.146,0],floor)
 unit(yard,'水平测量场','两杆都要竖直，影子落在同一水平面，才能得到两个有相同锐角的直角三角形。')
 soft([0,-.083,0],[10.851,.138,6.283],'#7ac596',yard)
 for(const z of [-1.275,1.191]){
  soft([-.303,-.018,z],[8.264,.024,1.484],z<0?'#de7357':'#da7653',yard)
  for(let j=-1;j<=1;j++)box([-.303,-.004,z+j*.558],[8.15,.006,.028],C.snow,yard)
 }
 for(let i=0;i<15;i++)trees(w,yard,-4.917+i*.692,0,-2.628,.57+.34*Math.sin(i*.933+2)**2)
 const school=group([4.488,0,-.64],yard,[0,-.249,0])
 soft([0,.935,0],[1.079,1.87,2.909],C.snow,school)
 for(const side of [-1,1])for(let j=0;j<6;j++)for(const y of [.401,.972,1.503]){
  box([side*.55,y,-1.186+.471*j],[.035,.334,.38],C.navy,school)
  box([side*.579,y+.017,-1.186+.471*j],[.031,.267,.328],j%3===0?C.lemon:C.sky,school)
 }
 for(let j=0;j<3;j++)box([0,.598*j+.122,1.486],[1.159,.072,.115],C.blue,school)
 box([0,.337,1.475],[.501,.648,.091],C.teal,school)
 for(const side of [-1,1])for(const y of [.401,.972,1.503]){
  box([side*.255,y,-1.467],[.366,.343,.037],C.navy,school)
  box([side*.255,y,-1.499],[.298,.279,.03],C.sky,school)
 }
 soft([0,1.919,0],[1.246,.104,3.107],C.blue,school)
 drum([0,1.491,1.5],.301,.112,C.steel,school,Z)
 drum([0,1.491,1.57],.266,.039,C.snow,school,Z)
 rod([0,1.491,1.591],[.12,1.565,1.591],.019,C.indigo,school)
 rod([0,1.491,1.591],[0,1.697,1.591],.012,C.indigo,school)
 const extra=group([0,0,0],yard)
 for(const idx of [0,1,2]){
  const x=-4.649+.481*idx,z=2.795-idx*.118
  box([x,.18,z],[.425,.042,.224],C.snow,extra)
  for(const a of [-1,1])rod([x+.131*a,0,z],[x+.131*a,.18,z],.034,C.steel,extra)
 }
 for(let i=0;i<4;i++)trees(w,yard,-4.803,0,-1.397+.847*i,.872)
 const matrix=group([0,0,0],yard),objects=[],readouts=[]
 for(const [index,x,z,H,L,hue] of [[0,.408,1.192,1,small,C.indigo],[1,-2.911,-.977,height,big,C.blue]]){
  const h=H*s,len=L*s
  const stick=group([x,0,z],matrix);stick.name=index?'flagpole':'reference'
  unit(stick,index?'旗杆与垂线':'一米标杆',index?'量取杆底到旗杆影尖的水平距离。用相同的高度影长比反推杆高。':'十段等长色带总计一米。每米影长对应的高度等于一米除以这根杆的影长。')
  objects.push(stick)
  k.bind(stick,index,index?(big===9?5:big+1):(small===2?1:small+.25))
  drum([0,h/2,0],index?.047:.027,h,index?C.silver:C.indigo,stick,Y,22,'metal')
  const rays=unit(group([0,0,0],stick),'平行光与影尖','两道金线的倾角相同。它们分别经过杆顶，再与地面相交，形成两个影尖。')
  box([len*.5,.003,0],[len,.012,index?.164:.105],C.ink,rays)
  drum([len,.017,0],index?.115:.07,.027,C.orange,rays)
  const line=group([0,0,.259],stick)
  unit(line,index?'旗杆量尺':'标杆量尺','从杆底对应的零点读到橙色影尖。每大格一米，每小格四分之一米。')
  line.name=index?'pole rule':'stick rule'
  const end=group([len,0,0],line);end.name='shadow tip'
  box([len/2,.011,0],[len,.043,.19],C.lemon,line)
  for(let j=0;j<=L*4;j++)box([j*s*.25,.038,j%4===0?0:-.036],[j%4===0?.026:.018,.01,j%4===0?.171:.097],C.ink,line)
  for(const a of [0,len])box([a,.055,.021],[.049,.063,.261],hue,line)
  readouts.push(display('shadow length',[index?len*.39:-.743,.177,index?.757:.447],index?1.046:.77,.255,L+' m',C.lemon,stick,.559))
  if(!index){
   for(let j=0;j<10;j++)drum([0,(j+.5)*h/10,0],.03,h*.098,j%2?C.snow:C.indigo,stick,Y,12)
   drum([0,.026,0],.088,.051,hue,stick)
  }else{
   for(const [r,y] of [[.22,.054],[.143,.15],[.102,.255]])drum([0,y,0],r,.11,hue,stick)
   for(let i=0;i<7;i++)drum([0,.34+(h-.46)*i/6,0],.056,.027,C.navy,stick)
   rod([-.069,.176,0],[-.069,h-.121,0],.0095,C.snow,stick)
   const flag=new T.PlaneGeometry(1.299,.658,30,10)
   const positions=flag.attributes.position,base=positions.array.slice()
   const cloth=k.mesh(flag,k.mat(C.teal,1,.082,.399),[0,h-.475,0],stick)
   cloth.material.side=T.DoubleSide
   cloth.frustumCulled=false
   const colors=[]
   for(let i=0;i<positions.count;i++){
    const fraction=(base[i*3]+.65)/1.299
    const col=new T.Color(fraction<.15?C.lemon:Math.abs(base[i*3+1]-.127*Math.sin(fraction*10))<.066?C.aqua:'#0284b5')
    colors.push(col.r,col.g,col.b)
   }
   flag.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   cloth.material.vertexColors=true;cloth.material.color.set('#ffffff')
   w.actions.push(t=>{
    for(let i=0;i<positions.count;i++){
     const d=base[i*3]+.65
     positions.setXYZ(i,-.053-d,base[i*3+1]+d*(.047*Math.sin(t*2-d*4)-.037),d*.13*Math.sin(4*t-7*d+base[i*3+1]))
    }
    positions.needsUpdate=true;flag.computeVertexNormals()
   })
  }
  const origin=[0,h,0],tip=[len,0,0]
  const extended=[-.66,h+.66*H/L,0]
  rod(extended,tip,.018,C.amber,rays)
  ball(origin,.046,C.orange,rays,'light')
  const path=new T.LineCurve3(new T.Vector3(...extended),new T.Vector3(...tip))
  w.pulse(path,.037,C.lemon,index?7:3,1.52/path.getLength(),rays)
  // Both diagrams share an identical linear scale in X and Y.
  const right=group([0,0,0],stick)
  box([.098,.181,0],[.17,.016,.022],C.snow,right)
  box([.181,.106,0],[.016,.176,.022],C.snow,right)
  for(const j of [0,1])torus([len,.018,0],.16+.041*j,.005,C.lemon,rays,Y,'light',36)
  tag(index?'旗杆顶端':'1 m 标杆',[0,h,0],hue,index?[0,1,3]:[0,1,2],stick)
  tag(index?'旗杆影尖':'标杆影尖',[len,.037,0],C.orange,index?[1,3]:[1,2],stick)
 }
 const screen=display('derived height',[-1.435,.417,2.668],2.087,.613,height.toFixed(2)+' m',C.aqua,yard,.439,'推算旗杆高度')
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
 explain:'同一时刻，太阳光线近似平行。每根杆与水平地面形成一个直角，两条光线与地面的夹角又相等，所以两组三角形相似。旗杆的影长是标杆影长的几倍，高度就是标杆高度的几倍。比较前两组测量，影子从 1 米和 6 米变成 1.5 米和 9 米，两次得到的旗杆高度都是 6 米。',
 formula:'旗杆高度 = 1 m × 旗杆影长 ÷ 标杆影长',
 limit:'近似平行的太阳光，同一时刻测量，杆竖直、地面水平。杆顶的点用于定位，忽略旗面、绳索和其他物体的影子。每组读数代表一次独立测量。只改一个影长时，推算出的旗杆可能不同。杆、影子与量尺同尺度，其他布景仅作示意。',
 challenge:{question:'一米标杆影长 1.25 米，旗杆的影长为 8 米。能直接说旗杆有 8 米高吗？',answer:'不能。旗杆高度是 1 米的 8 ÷ 1.25 = 6.4 倍，即 6.4 米。只有一米标杆的影子也长一米时，杆高才等于影长。'},
 sources:[['安德鲁斯大学 · 利用阴影构造相似三角形','https://www.andrews.edu/~rwright/geometry/powerpoints/lar_shows/06%20Similarity.pdf#page=22'],['密歇根州立大学 · 相似与间接测量','https://connectedmath.msu.edu/sites/_connectedMath/assets/File/Families/cmp3-math-background/7-3%20Math%20Background.pdf#page=13']],
 related:['ratio','similar','shadow','angle'],build
}
