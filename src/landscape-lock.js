import * as T from 'three'
import {terrain,parameter as p,preset as test,reading as read,camera as lens,pal as C,tau,PI,Z,trees,barrier} from './landscape-kit.js'
import {unit} from './workshop-units.js'

export function lockVolume([lift,fraction,length,width]){
 const rise=lift*fraction/100,total=length*width*lift,used=total*fraction/100
 return {rise,used,total,remaining:total-used}
}

function lockBoat(w,level,parent){
 const {box,soft,group,rod,drum,torus}=w
 const boat=group([0,level+.011,0],parent,[0,PI,0])
 boat.name='lock vessel'
 unit(boat,'过闸船舶','看船身的橙色边。水面升高时，船也升高，船身露出水面的高度却没有变。')
 // One plan and three stacked sections keep the gunwale and deck flush
 // along the curved bow. The boat origin stays at the same waterline.
 const plan=new T.Shape()
 plan.moveTo(-1.134,-.397)
 plan.lineTo(.673,-.397)
 plan.quadraticCurveTo(1.126,-.352,1.299,0)
 plan.quadraticCurveTo(1.126,.352,.673,.397)
 plan.lineTo(-1.134,.397)
 plan.closePath()
 const hull=new T.ExtrudeGeometry(plan,{depth:1,bevelEnabled:false,curveSegments:7}).rotateX(-PI/2)
 for(const [y,h,color] of [[-.189,.245,C.navy],[.056,.132,C.orange],[.188,.05,C.snow]]){
  w.put(hull,color,[0,y,0],[1,h,1],undefined,boat)
 }
 const deck=.238
 box([-.41,.373,0],[.788,.27,.59],C.snow,boat)
 box([-.41,.598,0],[.72,.18,.594],C.navy,boat)
 soft([-.41,.72,0],[.854,.064,.669],C.orange,boat)
 for(const sign of [-1,1]){
  for(let j=0;j<4;j++)box([-.746+j*.224,.598,sign*.307],[.028,.18,.02],C.snow,boat)
  for(const z of [-.14,.14])box([-.41+sign*.37,.598,z],[.02,.18,.028],C.snow,boat)
  for(let j=0;j<6;j++)rod([-1.04+j*.36,deck,sign*.337],[-1.04+j*.36,.352,sign*.337],.009,C.steel,boat,12)
  rod([-1.051,.363,sign*.337],[.789,.363,sign*.337],.011,C.snow,boat,12)
  for(let j=0;j<3;j++){
   const x=-.809+j*.734
   torus([x,.063,sign*.426],.078,.028,C.ink,boat,Z,undefined,20)
   box([x,.248,sign*.399],[.072,.02,.088],C.steel,boat)
   rod([x,.169002,sign*.426],[x,deck,sign*.426],.009,C.silver,boat,12)
  }
  drum([.674,.3095,sign*.157],.067,.143,C.steel,boat,undefined,12)
 }
 rod([-1.04,.363,-.326],[-1.04,.363,.326],.011,C.snow,boat,12)
 const cargo=unit(group([0,deck,0],boat),'甲板货物','从进闸到出闸，船上一直有这四桶货物。船和货物的总重量不变，漂浮时排开的水就一样多。')
 for(let j=0;j<4;j++)drum([.588+.131*j,.098,0],.052,.196,j%2?C.amber:C.teal,cargo,undefined,16)
 for(const sign of [-1,1])box([.7845,.022,sign*.062],[.517,.044,.02],C.steel,cargo)
 // The radar turns between the two ends of the mast.
 const mast=group([-.434,.752,0],boat)
 drum([0,.071,0],.024,.142,C.steel,mast,undefined,16)
 drum([0,.231,0],.024,.062,C.steel,mast,undefined,16)
 w.ball([0,.306,0],.044,C.orange,mast,'light')
 const radar=group([0,.171,0],mast)
 radar.name='ship radar'
 box([0,0,0],[.399,.058,.061],C.snow,radar)
 w.actions.push(t=>{radar.rotation.y=t*2.185})
 return boat
}

function lockControl(w,p,parent){
 const {box,soft,rod,group}=w
 const room=group(p,parent)
 room.name='lock control room'
 box([0,.481,0],[1.18,.96,.83],C.snow,room)
 soft([0,1.012,0],[1.287,.102,.928],C.blue,room)
 for(const s of [-1,1]){
  for(let j=-2;j<=2;j++)box([j*.224,.702,s*.431],[.184,.306,.032],C.navy,room)
  box([0,.534,s*.436],[1.096,.03,.042],C.silver,room)
  box([s*.605,.702,0],[.03,.306,.593],C.navy,room)
  box([s*-.168,.25,s*.434],[.296,.498,.038],C.steel,room)
  box([s*-.168,.363,s*.461],[.218,.164,.016],C.sky,room)
  box([s*-.074,.213,s*.465],[.034,.065,.024],C.amber,room)
 }
 rod([.44,1.063,.043],[.44,1.431,.043],.022,C.steel,room)
 w.ball([.44,1.48,.043],.049,C.red,room)
 return room
}

function build(k,vs){
 const [lift,pct,length,width]=vs
 const {used,rise,remaining}=lockVolume(vs)
 const w=terrain(k,12.104,7.315)
 const {soft,box,group,drum,torus,rod,floor,tag,display,scale}=w
 const base=.668,level=base+.611*rise,top=base+.611*lift,deckY=.008
 const half=.083*length,bank=.12*width,capRise=.032+.106/2
 const basin=group([0,0,0]),cut=group([0,0,0]),hardware=group(),mid=group(),river=group()
 mid.name='chamber';cut.name='section wall'
 unit(floor,'船闸底座','把底座当作固定的参照，比较两端水面的高度。改变水位时，船会上升，两岸和闸墙留在原处。')
 const wall=o=>unit(o,'闸墙与控制室','从控制室沿闸墙看，两侧墙壁笔直。闸室越宽，水面同样升高一米，要补的水就越多。')
 wall(basin);wall(cut)
 unit(river,'上下游河段','全景里左边是上游，右边是下游。船从右往左过闸，要升高的距离就是两端水面的高度差。')
 unit(mid,'闸室水体','把新补的水想成铺满闸室的一层水。水层有多长、多宽、多厚？把这三个长度相乘，就能算出补水量。')
 // Three separate level bodies meet the horizontal sliding gates.
 function water(g,x,y,dx,dz,tone){
  box([x,y/2,0],[dx,y,dz],tone,g)
  box([x,y,0],[dx,.016,dz],'#41dfdc',g)
  for(let i=0;i<35;i++){
   const a=x+.435*dx*Math.sin(53.17*i),z=.438*dz*Math.cos(9.38*i)
   box([a,y+.011,z],[.057+((17*i)%13)*.017,.008,.035],i%3?C.aqua:C.snow,g,undefined,'light')
  }
 }
 const reach=5.767-half
 const up=pct===100?0:.073,down=pct===0?0:.073
 water(river,-(5.864+half+up)/2,top,5.864-half-up,2*bank,C.teal)
 water(mid,(up-down)/2,level,half*2-up-down,2*bank,C.blue)
 water(river,(5.864+half+down)/2,base,5.864-half-down,2*bank,'#159ee4')
 const yacht=lockBoat(w,level,hardware)
 k.bind(yacht,1,pct===100?0:pct+10)
 for(const side of [-1,1]){
  const g=group([0,0,side*(bank+.17)],side<0?basin:cut)
  const z=side*(bank+.339)
  // Leave an uninterrupted slot at each gate. The sliding leaves retract
  // through this opening between two jambs, clear of the masonry.
  for(const [x,y,l] of [[0,top+.259,2*half-.536],[-half-(reach+.268)/2,top+.155,reach-.268],[half+(reach+.268)/2,base+.171,reach-.268]]){
   soft([x,y/2,0],[l,y,.335],'#89a9be',g)
   soft([x,y+.032,0],[l,.106,.391],C.snow,g)
   for(let i=0,t=Math.floor(l*2.51);i<t;i++){
    const at=x+l*((i+.5)/t-.5)
    box([at,y*.506,.174*side],[.049,.944*y,.043],C.silver,g)
    if(i%2===1)drum([at,y+.146,.032*side],.05,.134,C.navy,g,undefined,12)
   }
   // On the control-room wall the slab bears on the landward edge.
   // Run the guard on the water side of the bollards, clear of the slab.
   const guard=side<0&&x===0 ? .063 : .139*side
   barrier(w,g,[x-l/2+.111,y+.076,guard],[x+l/2-.111,y+.076,guard],.232)
  }
  for(const sign of [-1,1]){
   const horizontal=sign*(half+(reach+.511)/2),height=sign<0?top+.066:base+.024
   const span=reach-.541
   soft([horizontal,height/2,z+side*(3.452-Math.abs(z))/2],[span,height,3.452-Math.abs(z)],'#90c5a5',side<0?basin:cut)
   for(let i=0;i<4;i++){
    const size=.652+(i%2)*.457
    trees(w,side<0?basin:cut,horizontal+span*((i+.5)/4-.5),height-.005*size,z+side*(.61+.189*Math.sin(i*431)),size)
   }
  }
 }
 // Sliding leaves retract laterally. A leaf can only retract when the head
 // difference on its two sides is zero. Flow is shown through a bypass path.
 for(const [direction,open] of [[-1,pct===100],[1,pct===0]]){
  const x=direction*half
  const gate=o=>unit(o,direction<0?'上游闸门':'下游闸门',direction<0?'上游水面较高时，水推门的力更大。等两边水面一样高，推力平衡，闸门才向两侧退开。':'进闸时闸室与下游水面一样高。补水前先关好下游门，否则水会从这里流回低处。')
  for(const side of [-1,1]){
   const frame=gate(group([x,0,side*(bank+.213)],side<0?basin:cut))
   const beam=top+.362
   for(const sign of [-1,1])soft([.212*sign,(beam+deckY)/2,0],[.109,beam-deckY,.423],C.steel,frame)
   soft([0,top+.45,0],[.54,.176,.592],C.navy,frame)
   drum([0,top+.6475,0],.137,.219,open?C.lagoon:C.orange,frame,undefined,16,'light')
   // An enclosed lintel track carries the outer end of the leaf through
   // the jambs into a braced pocket. Size the pocket for the full stroke.
   const stop=2.067*bank+.061
   const rail=(a,b,y,dx,dy,tone,offset=0)=>{
    box([offset,y,side*((a+b)/2-bank-.213)],[dx,dy,b-a],tone,frame)
   }
   rail(bank-.098,stop-.041,top+.323,.245,.078,C.steel)
   rail(stop-.041,stop+.041,(top+.376)/2,.491,top+.36,C.navy)
   for(const f of [-1,1]){
    rail(bank+.4245,stop-.041,.0815,.083,.147,C.steel,.202*f)
    rail(bank+.4245,stop-.041,top+.306,.083,.092,C.silver,.202*f)
   }
   const leaf=group([x,.009,side*bank*(open?1.567:.501)],side<0?hardware:cut)
   gate(leaf)
   leaf.name=(direction<0?'upper':'lower')+' gate '+side
   k.bind(leaf,1,direction<0?100:0)
   const H=top+.138
   const clear=bank-.094
   box([0,H/2,0],[.145,H,clear],C.blue,leaf)
   for(const f of [-1,1]){
    for(let j=0;j<5;j++)box([.08775*f,.144+j*(H-.288)/4,0],[.0305,.081,clear],C.sky,leaf)
    box([0,H/2,(bank/2-.0235)*f],[.201,H,.047],C.snow,leaf)
    rod([.12*f,.11,-.4*bank],[.12*f,H-.118,.4*bank],.017,C.amber,leaf,12)
   }
   box([0,H+.03025,0],[.213,.0605,bank],open?C.aqua:C.amber,leaf)
   box([0,H+.098,side*(bank/2-.041)],[.166,.075,.073],C.silver,leaf)
   if(side<0)tag((direction<0?'上游门':'下游门')+(open?'开':'关'),[0,top+.663,0],direction<0?C.teal:C.orange,[1,3],leaf)
  }
 }
 const sill=top+.259+capRise,landing=top+.436
 const control=lockControl(w,[-.081,landing-.001,-bank-.92],basin)
 soft([-.081,(sill+landing)/2,-bank-.92],[1.788,landing-sill,1.315],C.steel,basin)
 for(const dx of [-.72,.72])box([dx,(sill+deckY)/2,-bank-.93],[.129,sill-deckY,.169],C.steel,basin)
 k.bind(control,0,lift===4?1:lift+1)
 const mark=scale(base,top,-half+.43,bank+.409,10,pct/100,cut)
 mark.name='rise pointer'
 for(const y of [0,top-base])box([0,y,-.059],[.152,.058,.065],C.steel,mark.parent)
 const marker=scale(base,top,-half+.43,bank+.11,10,pct/100,mid)
 marker.name='section pointer'
 for(const pointer of [mark,marker])unit(pointer.parent,'升程标尺','从下游水位到上游水位一共十格。橙色指针走到第五格，船就升高了两端水位差的一半。')
 box([0,.034-base,0],[.243,.056,.194],C.navy,marker.parent)
 box([0,.331-base,0],[.131,.56,.077],C.steel,marker.parent)
 const bypass=group([0,0,0],floor)
 unit(bypass,'旁通水路','两端闸门都关好后，水沿旁通管从高处流进闸室。跟着亮环找出水口，再看水位齐平时亮环是否还在移动。')
 const bypassZ=bank*2+.38
 // End just inside the chamber wall, outside the ship's draft at low water.
 w.route([[-half-1.221,.472,.262],[-half-1.221,.472,bypassZ],[.379,.472,bypassZ],[.379,.472,bank-.16]],.082,C.teal,bypass,C.aqua,pct>0&&pct<100?8:0,.199)
 for(const x of [-half+.399,-.347]){
  w.rim([x,.472,bypassZ],.139,.087,C.silver,bypass,'x',8,.021)
  rod([x,.521,bypassZ],[x,.862,bypassZ],.025,C.navy,bypass)
  // Connect each handwheel to the valve stem and support its gland.
  drum([x,.641,bypassZ],.065,.093,C.silver,bypass,undefined,10)
  drum([x,.848,bypassZ],.052,.071,C.navy,bypass,undefined,10)
  for(let i=0;i<4;i++){
   const a=(i+.5)*tau/4
   rod([x+.044*Math.cos(a),.848,bypassZ+.044*Math.sin(a)],
    [x+.155*Math.cos(a),.848,bypassZ+.155*Math.sin(a)],.014,C.orange,bypass)
  }
  torus([x,.848,bypassZ],.16,.034,C.orange,bypass,undefined,undefined,28)
  soft([x,.19,bypassZ],[.148,.375,.185],C.steel,bypass)
 }
 const volume=display('volume display',[.129,.433,3.268],2.968,.68,used.toFixed(1)+' m³',C.aqua,floor,.327,'还需 '+remaining.toFixed(1)+' m³')
 unit(volume,'补水量读数屏','上行显示已经补入闸室的水量，下行显示还需补入的水量。两数相加，就是船升到上游水位一共需要的水量。')
 for(const x of [-1.193,1.193])soft([x,-.389,-.038],[.213,.09,.171],C.steel,volume,[.327,0,0])
 const upper=w.buoy([-4.331,top,.303],basin,C.lemon)
 const lower=w.buoy([4.247,base,-.259],basin,C.orange)
 for(const buoy of [upper,lower])unit(buoy,'水位浮标','黄色浮标在上游，橙色浮标在下游。两端河面保持原来的高度，只有中间闸室的水面升高。')
 k.bind(upper,0,lift===4?2:4)
 tag('上游',[-.124,.33,-.044],C.teal,[0,2],upper)
 tag('下游',[.051,.221,-.096],C.blue,[0,2],lower)
 tag('已升 '+Number(rise.toFixed(2))+' m',[-.475,1.156,0],C.navy,[0,1,2],yacht)
 tag('旁通水路',[-half+.399,.91,bypassZ],C.teal,[2,3],bypass).pin=[0,1]
 return w.finish(i=>{cut.visible=i!==2&&i!==3;marker.parent.visible=!cut.visible})
}

export const lock={
 id:'landscape-lock',name:'运河里的升船梯',field:'水与工程',stage:'小学',
 question:'船从低处到高处，闸室里要多装多少水？',
 params:[p('两侧水位差',1,4,1,3,'m'),p('已升比例',0,100,10,50,'%'),p('闸室长',20,30,5,25,'m'),p('闸室宽',6,10,1,8,'m')],
 views:[
  lens('船闸全景',.299,.937,[0,1.375,0],11.228,'想象船从右边驶向左边。先比较两侧的水位，点船可再升一格。'),
  lens('两端闸门',.102,.819,[0,1.883,.013],6.019,'依次选进入闸室、升到一半、升至上游。绿灯表示门开了。哪一步两端的门都关着？'),
  lens('切开河岸',.086,.211,[0,1.415,0],8.189,'看橙色指针和船身一起上升。水位差是 3 米时，指针走过五格，船升高了几米？'),
  lens('上游来水',.21,.463,[-1.726,1.362,.715],6.542,'沿青色管道看水流向哪里。选升至上游，比较闸门两边的水位，看门退到哪里去了。')
 ],
 measure(v){const a=lockVolume(v);return [read('已补水量',a.used,'m³',1),read('船上升了',a.rise,'m',1),read('还需补水',a.remaining,'m³',1),read('全程补水',a.total,'m³',0)]},
 presets:[test('进入闸室',3,0,25,8),test('升到一半',3,50,25,8),test('升至上游',3,100,25,8),test('闸室加宽',3,100,25,10)],
 explain:'船从下游进闸后，先关好下游门。上游的水沿旁通管流进闸室，水面托着船一起升高。等闸室和上游水面齐平，就能开上游门。长 25 米、宽 8 米的闸室，水面每升高 1 米，要补 200 立方米水。升高 3 米，正好是三层这样的水，共 600 立方米。船和货物的总重量没变，升高前后排开的水一样多，所以不用扣去船的体积。',
 formula:'上升高度 = 水位差 × 已升比例。补水量 = 闸室长 × 闸室宽 × 上升高度。还需补水 = 闸室底面积 × 剩余高度差。',
 limit:'等截面的长方体闸室，船全程漂浮、质量不变。上游和下游水面固定，忽略漏水与管道体积。闸门为横移示意，纵横比例不同。亮点只提示水流方向，百分比表示升高进度，不表示用时。',
 challenge:{question:'水位差 3 米，长 25 米的闸室由 8 米加宽到 10 米。升完整程要多用多少水？',answer:'增加的底面积为 25 × 2 = 50 平方米。每平方米要补 3 立方米水，共多用 150 立方米。'},
 sources:[['英国运河与河流信托 · 船闸怎样工作','https://canalrivertrust.org.uk/canals-and-rivers/how-does-a-canal-lock-work'],['美国陆军工程兵团 · 船闸补水量关系','https://www.publications.usace.army.mil/Portals/76/Publications/EngineerManuals/EM%201110-2-2610_FINAL_18Mar2025.pdf#page=232']],
 related:['box','area','displacement','buoyancy'],build
}
