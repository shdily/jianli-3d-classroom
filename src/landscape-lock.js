import {terrain,vessel,parameter as p,preset as test,reading as read,camera as lens,pal as C,tau,PI,Z,trees,barrier} from './landscape-kit.js'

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
 const half=.083*length,bank=.12*width
 const basin=group([0,0,0]),cut=group([0,0,0]),hardware=group(),mid=group(),river=group()
 mid.name='chamber';cut.name='section wall'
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
 water(river,-(5.864+half+.127)/2,top,reach,2*bank,C.teal)
 water(mid,0,level,half*2-.176,2*bank,C.blue)
 water(river,(5.864+half+.127)/2,base,reach,2*bank,'#159ee4')
 const yacht=vessel(w,[0,level+.011,0],hardware,C.orange)
 yacht.rotation.y=PI
 yacht.name='lock vessel';k.bind(yacht,1,pct===100?0:pct+10)
 for(let j=0;j<4;j++)drum([.588+.131*j,.336,0],.052,.196,j%2?C.amber:C.teal,yacht)
 for(const side of [-1,1]){
  const g=group([0,0,side*(bank+.17)],side<0?basin:cut)
  const z=side*(bank+.339)
  for(const [x,y,l] of [[0,top+.259,2*half+.941],[-half-(reach+.443)/2,top+.155,reach-.484],[half+(reach+.443)/2,base+.171,reach-.484]]){
   soft([x,y/2,0],[l,y,.335],'#89a9be',g)
   soft([x,y+.032,0],[l,.106,.391],C.snow,g)
   for(let i=0,t=Math.floor(l*2.51);i<t;i++){
    const at=x+l*((i+.5)/t-.5)
    box([at,y*.506,.174*side],[.049,.944*y,.043],C.silver,g)
    if(i%2===1)drum([at,y+.146,.032*side],.05,.134,C.navy,g)
   }
   barrier(w,g,[x-l/2+.111,y+.076,.139*side],[x+l/2-.111,y+.076,.139*side],.232)
  }
  for(const sign of [-1,1]){
   const horizontal=sign*(half+(reach+.511)/2),height=sign<0?top+.066:base+.024
   const span=reach-.541
   soft([horizontal,height/2,z+side*(3.452-Math.abs(z))/2],[span,height,3.452-Math.abs(z)],'#90c5a5',side<0?basin:cut)
   for(let i=0;i<4;i++)trees(w,side<0?basin:cut,horizontal+span*((i+.5)/4-.5),height,z+side*(.61+.189*Math.sin(i*431)),.652+(i%2)*.457)
  }
 }
 // Sliding leaves retract laterally. A leaf can only retract when the head
 // difference on its two sides is zero. Flow is shown through a bypass path.
 for(const [direction,open] of [[-1,pct===100],[1,pct===0]]){
  const x=direction*half
  for(const side of [-1,1]){
   const frame=group([x,0,side*(bank+.213)],side<0?basin:cut)
   soft([0,(top+.459)/2,0],[.425,top+.459,.465],C.steel,frame)
   soft([0,top+.45,0],[.54,.176,.592],C.navy,frame)
   drum([0,top+.608,0],.137,.219,open?C.lagoon:C.orange,frame,undefined,16,'light')
   const leaf=group([x,.004,side*bank*(open?1.567:.501)],side<0?hardware:cut)
   leaf.name=(direction<0?'upper':'lower')+' gate '+side
   k.bind(leaf,1,direction<0?100:0)
   const H=top+.138
   box([0,H/2,0],[.145,H,bank],C.blue,leaf)
   for(let j=0;j<5;j++)box([0,.144+j*(H-.288)/4,0],[.206,.081,bank-.017],C.sky,leaf)
   for(const f of [-1,1]){
    box([0,H/2,bank*.471*f],[.201,H,.047],C.snow,leaf)
    rod([.117*f,.11,-.4*bank],[.117*f,H-.118,.4*bank],.031,C.amber,leaf)
   }
   box([0,H+.015,0],[.213,.093,bank],open?C.aqua:C.amber,leaf)
  }
 }
 const control=w.cabin([-.081,top+.439,-bank-.92],basin)
 soft([-.081,top+.353,-bank-.92],[1.788,.166,1.315],C.steel,basin)
 for(const dx of [-.72,.72])box([dx,(top+.332)/2,-bank-.93],[.129,top+.332,.169],C.steel,basin)
 k.bind(control,0,lift===4?1:lift+1)
 const mark=scale(base,top,-half+.43,bank+.409,10,pct/100,cut)
 mark.name='rise pointer'
 const marker=scale(base,top,-half+.43,bank+.11,10,pct/100,mid)
 marker.name='section pointer'
 const bypass=group([0,0,0],floor)
 w.route([[-half-1.221,.472,.262],[-half-1.221,.472,bank+.828],[-.992,.472,bank+.828],[.379,.472,bank+.828],[.379,.472,.308]],.082,C.teal,bypass,C.aqua,pct>0&&pct<100?8:0,.199)
 for(const x of [-half-.697,-.347]){
  w.rim([x,.472,bank+.823],.139,.087,C.silver,bypass,'x',8,.021)
  rod([x,.521,bank+.823],[x,.862,bank+.823],.025,C.navy,bypass)
  torus([x,.848,bank+.823],.16,.034,C.orange,bypass)
 }
 display('volume display',[.129,.433,2.887],2.968,.68,used.toFixed(1)+' m³',C.aqua,floor,.327,'还需 '+remaining.toFixed(1)+' m³')
 const upper=w.buoy([-4.331,top,.303],basin,C.lemon)
 w.buoy([4.247,base,-.259],basin,C.orange)
 k.bind(upper,0,lift===4?2:4)
 tag('上游',[-4.455,top+.33,.259],C.teal,[0,2])
 tag('下游',[4.298,base+.221,-.355],C.blue,[0,2])
 tag('已升 '+Number(rise.toFixed(2))+' m',[.475,level+1.167,0],C.navy,[0,1,2])
 tag('上游门'+(pct===100?'开':'关'),[-half,top+.672,.424],C.teal,[1,3])
 tag('下游门'+(pct===0?'开':'关'),[half,top+.672,.424],C.orange,[1,3])
 tag('旁通水路',[-1.513,.91,bank+.808],C.teal,[2,3])
 return w.finish(i=>{cut.visible=i!==2;marker.parent.visible=i===2})
}

export const lock={
 id:'landscape-lock',name:'运河里的升船梯',field:'水与工程',stage:'小学',
 question:'船从低处到高处，闸室里要多装多少水？',
 params:[p('两侧水位差',1,4,1,3,'m'),p('已升比例',0,100,10,50,'%'),p('闸室长',20,30,5,25,'m'),p('闸室宽',6,10,1,8,'m')],
 views:[
  lens('船闸全景',.445,.414,[0,1.435,0],9.951,'想象船从右边驶向左边。先比较两侧的水位，点船可再升一格。'),
  lens('两端闸门',.102,.819,[0,1.883,.013],6.019,'改变已升比例。闸室还没有与上游等高时，上游闸门保持关闭。绿色灯表示对应闸门打开。'),
  lens('切开河岸',.086,.211,[0,1.415,0],8.189,'移去近侧河岸，沿青色旁通管观察水进入闸室。船随水面升起，观察前方标尺。'),
  lens('上游来水',-.352,.526,[-2.183,1.251,.613],5.986,'橙色小轮标出旁通口。选择升至上游，观察闸门向两侧滑开，旁通管的亮点停止。')
 ],
 measure(v){const a=lockVolume(v);return [read('已补水量',a.used,'m³',1),read('船上升了',a.rise,'m',1),read('还需补水',a.remaining,'m³',1),read('全程补水',a.total,'m³',0)]},
 presets:[test('进入闸室',3,0,25,8),test('升到一半',3,50,25,8),test('升至上游',3,100,25,8),test('闸室加宽',3,100,25,10)],
 explain:'先把船送进与下游一样高的水面，关上两端闸门。上游的水从旁路进入，闸室水面慢慢上升。到达上游水位时，可以打开上游闸门。长 25 米、宽 8 米的闸室，每升高 1 米需要补入 200 立方米水。漂着的船前后排开的水量相同，计算补水量时会抵消。',
 formula:'上升高度 = 水位差 × 已升比例。补水量 = 闸室长 × 闸室宽 × 上升高度。',
 limit:'等截面的长方体闸室，船全程漂浮、质量不变。上游和下游水面固定，忽略漏水与管道体积。闸门为横移示意，纵横比例不同。亮点只提示水流方向，百分比表示升高进度，不表示用时。',
 challenge:{question:'水位差 3 米，长 25 米的闸室由 8 米加宽到 10 米。升完整程要多用多少水？',answer:'增加的底面积为 25 × 2 = 50 平方米。每平方米要补 3 立方米水，共多用 150 立方米。'},
 sources:[['英国运河与河流信托 · 船闸怎样工作','https://canalrivertrust.org.uk/canals-and-rivers/how-does-a-canal-lock-work'],['美国陆军工程兵团 · 船闸补水量关系','https://www.publications.usace.army.mil/Portals/76/Publications/EngineerManuals/EM%201110-2-2610_FINAL_18Mar2025.pdf#page=232']],
 related:['box','area','displacement','buoyancy'],build
}
