import {terrain,vessel,parameter as p,preset as test,reading as read,camera as lens,pal as C,tau,PI,Z,trees,barrier} from './landscape-kit.js'
import {unit} from './workshop-units.js'

export function lockVolume([lift,fraction,length,width]){
 const rise=lift*fraction/100,total=length*width*lift,used=total*fraction/100
 return {rise,used,total,remaining:total-used}
}
function build(k,vs){
 const [lift,pct,length,width]=vs
 const {used,rise,remaining}=lockVolume(vs)
 const w=terrain(k,12.104,7.315)
 const {soft,box,group,drum,torus,rod,floor,tag,display,scale}=w
 const base=.668,level=base+.611*rise,top=base+.611*lift
 const half=.083*length,bank=.12*width,capRise=.032+.106/2
 const basin=group([0,0,0]),cut=group([0,0,0]),hardware=group(),mid=group(),river=group()
 mid.name='chamber';cut.name='section wall'
 const wall=o=>unit(o,'闸墙与控制室','两侧闸墙围出固定的底面积。上升同样高度时，面积越大，需要补入的水越多。')
 wall(basin);wall(cut)
 unit(river,'上下游河段','左岸水位高，右岸水位低。两侧的高度差决定整次过闸需要升高多少。')
 unit(mid,'闸室水体','长和宽的乘积是闸室底面积。水面每升高一米，就要补入底面积乘一米的水量。')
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
 const yacht=vessel(w,[0,level+.011,0],hardware,C.orange)
 unit(yacht,'过闸船舶','船随水面升高。载重保持不变，开始和结束时的排水体积相同，两次相减时这部分抵消。')
 yacht.rotation.y=PI
 yacht.name='lock vessel';k.bind(yacht,1,pct===100?0:pct+10)
 for(let j=0;j<4;j++)drum([.588+.131*j,.336,0],.052,.196,j%2?C.amber:C.teal,yacht,undefined,16)
 // Lash the side fenders to the deck. The ties follow the hull's waterline.
 for(const side of [-1,1])for(let j=0;j<3;j++){
  const x=-.809+j*.734
  box([x,.241,side*.374],[.073,.019,.065],C.steel,yacht)
  rod([x,.14,side*.426],[x,.244,side*.396],.01,C.silver,yacht)
 }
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
  const gate=o=>unit(o,direction<0?'上游闸门':'下游闸门',direction<0?'闸室升到上游水位后，门两边水压平衡，门叶才可以沿门槽退出。':'进闸时闸室与下游等高。补水前关好下游门，才能把上游来水留在闸室。')
  for(const side of [-1,1]){
   const frame=gate(group([x,0,side*(bank+.213)],side<0?basin:cut))
   for(const sign of [-1,1])soft([.212*sign,(top+.459)/2,0],[.109,top+.459,.423],C.steel,frame)
   soft([0,top+.45,0],[.54,.176,.592],C.navy,frame)
   drum([0,top+.608,0],.137,.219,open?C.lagoon:C.orange,frame,undefined,16,'light')
   // An enclosed lintel track carries the outer end of the leaf through
   // the jambs into a braced pocket. Size the pocket for the full stroke.
   const stop=2.067*bank+.061
   const rail=(a,b,y,dx,dy,tone,offset=0)=>{
    box([offset,y,side*((a+b)/2-bank-.213)],[dx,dy,b-a],tone,frame)
   }
   rail(bank-.098,stop-.037,top+.323,.245,.078,C.steel)
   rail(stop-.041,stop+.041,(top+.374)/2,.491,top+.362,C.navy)
   for(const f of [-1,1]){
    rail(bank+.411,stop-.038,.081,.083,.147,C.steel,.202*f)
    rail(bank+.411,stop-.038,top+.306,.083,.092,C.silver,.202*f)
   }
   const leaf=group([x,.009,side*bank*(open?1.567:.501)],side<0?hardware:cut)
   gate(leaf)
   leaf.name=(direction<0?'upper':'lower')+' gate '+side
   k.bind(leaf,1,direction<0?100:0)
   const H=top+.138
   box([0,H/2,0],[.145,H,bank],C.blue,leaf)
   for(let j=0;j<5;j++)box([0,.144+j*(H-.288)/4,0],[.206,.081,bank-.017],C.sky,leaf)
   for(const f of [-1,1]){
    box([0,H/2,(bank/2-.0235)*f],[.201,H,.047],C.snow,leaf)
    rod([.117*f,.11,-.4*bank],[.117*f,H-.118,.4*bank],.031,C.amber,leaf)
   }
   box([0,H+.015,0],[.213,.093,bank],open?C.aqua:C.amber,leaf)
   box([0,H+.098,side*(bank/2-.041)],[.166,.075,.073],C.silver,leaf)
  }
 }
 const sill=top+.259+capRise,landing=top+.436,deckY=.008
 const control=w.cabin([-.081,landing-.001,-bank-.92],basin)
 for(const x of [-.309,0,.309])box([x,.679,-.419],[.246,.348,.027],C.navy,control)
 soft([-.081,(sill+landing)/2,-bank-.92],[1.788,landing-sill,1.315],C.steel,basin)
 for(const dx of [-.72,.72])box([dx,(sill+deckY)/2,-bank-.93],[.129,sill-deckY,.169],C.steel,basin)
 k.bind(control,0,lift===4?1:lift+1)
 const mark=scale(base,top,-half+.43,bank+.409,10,pct/100,cut)
 mark.name='rise pointer'
 for(const y of [0,top-base])box([0,y,-.059],[.152,.058,.065],C.steel,mark.parent)
 const marker=scale(base,top,-half+.43,bank+.11,10,pct/100,mid)
 marker.name='section pointer'
 box([0,.034-base,0],[.243,.056,.194],C.navy,marker.parent)
 box([0,.331-base,0],[.131,.56,.077],C.steel,marker.parent)
 const bypass=group([0,0,0],floor)
 unit(bypass,'旁通水路','两扇闸门关闭时，水经旁路从高处流到低处，直至闸室与上游水位相同。')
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
 w.buoy([4.247,base,-.259],basin,C.orange)
 k.bind(upper,0,lift===4?2:4)
 tag('上游',[-4.455,top+.33,.259],C.teal,[0,2])
 tag('下游',[4.298,base+.221,-.355],C.blue,[0,2])
 tag('已升 '+Number(rise.toFixed(2))+' m',[.475,level+1.167,0],C.navy,[0,1,2])
 tag('上游门'+(pct===100?'开':'关'),[-half,top+.672,.424],C.teal,[1,3])
 tag('下游门'+(pct===0?'开':'关'),[half,top+.672,.424],C.orange,[1,3])
 tag('旁通水路',[-1.513,.91,bypassZ],C.teal,[2,3]).pin=[0,1]
 return w.finish(i=>{cut.visible=i!==2&&i!==3;marker.parent.visible=!cut.visible})
}

export const lock={
 id:'landscape-lock',name:'运河里的升船梯',field:'水与工程',stage:'小学',
 question:'船从低处到高处，闸室里要多装多少水？',
 params:[p('两侧水位差',1,4,1,3,'m'),p('已升比例',0,100,10,50,'%'),p('闸室长',20,30,5,25,'m'),p('闸室宽',6,10,1,8,'m')],
 views:[
  lens('船闸全景',.299,.937,[0,1.375,0],11.228,'想象船从右边驶向左边。先比较两侧的水位，点船可再升一格。'),
  lens('两端闸门',.102,.819,[0,1.883,.013],6.019,'改变已升比例。闸室还没有与上游等高时，上游闸门保持关闭。绿色灯表示对应闸门打开。'),
  lens('切开河岸',.086,.211,[0,1.415,0],8.189,'移去近侧河岸，沿青色旁通管观察水进入闸室。船随水面升起，观察前方标尺。'),
  lens('上游来水',.21,.463,[-1.726,1.362,.715],6.542,'移去近岸，观察橙色旁通阀。选择升至上游，观察闸门横移后的空位，旁通管的亮点停止。')
 ],
 measure(v){const a=lockVolume(v);return [read('已补水量',a.used,'m³',1),read('船上升了',a.rise,'m',1),read('还需补水',a.remaining,'m³',1),read('全程补水',a.total,'m³',0)]},
 presets:[test('进入闸室',3,0,25,8),test('升到一半',3,50,25,8),test('升至上游',3,100,25,8),test('闸室加宽',3,100,25,10)],
 explain:'先把船送进与下游一样高的水面，关上两端闸门。上游的水从旁路进入，闸室水面慢慢上升。到达上游水位时，可以打开上游闸门。长 25 米、宽 8 米的闸室，每升高 1 米需要补入 200 立方米水。漂着的船前后排开的水量相同，计算补水量时会抵消。',
 formula:'上升高度 = 水位差 × 已升比例。补水量 = 闸室长 × 闸室宽 × 上升高度。还需补水 = 闸室底面积 × 剩余高度差。',
 limit:'等截面的长方体闸室，船全程漂浮、质量不变。上游和下游水面固定，忽略漏水与管道体积。闸门为横移示意，纵横比例不同。亮点只提示水流方向，百分比表示升高进度，不表示用时。',
 challenge:{question:'水位差 3 米，长 25 米的闸室由 8 米加宽到 10 米。升完整程要多用多少水？',answer:'增加的底面积为 25 × 2 = 50 平方米。每平方米要补 3 立方米水，共多用 150 立方米。'},
 sources:[['英国运河与河流信托 · 船闸怎样工作','https://canalrivertrust.org.uk/canals-and-rivers/how-does-a-canal-lock-work'],['美国陆军工程兵团 · 船闸补水量关系','https://www.publications.usace.army.mil/Portals/76/Publications/EngineerManuals/EM%201110-2-2610_FINAL_18Mar2025.pdf#page=232']],
 related:['box','area','displacement','buoyancy'],build
}
