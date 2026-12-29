import * as T from 'three'
import {unit} from './workshop-units.js'
import {elements,element,sameFamily,periodEnds} from './element-data.js'
import {palette as C,tau,polar,batch,bars,pads,pickers,printBatch,panel,type,fasteners,rgb} from './element-tools.js'

const modeNames=['同周期','同族或系','相邻序号']
const periodColors=['#ff92a3','#ffb268','#ffda63','#6ee5b8','#57d6fa','#86a9ff','#c59ffa']
const familyColors=['#ff7e74','#ffba60','#92e8bc','#87dcbc','#66dcbd','#59e1d7','#51d7ef','#66ccfc','#74c1fc','#97bbff','#a699ff','#b6a2ff','#f59fdf','#f6a1c8','#ff8ea9','#ffb494','#ffce61','#92ef91']
const gapX=.536,gapY=.51
const colX=column=>(column-9.5)*gapX
const rowY=row=>2.13-(row-1)*gapY
const planeDepth=.13,faceZ=.0585,socketZ=.1035

export function keyLocation(a){
 const y=a.series?(a.period===6?-1.708:-2.218):rowY(a.period)
 const x=colX(a.series?a.inPeriod+1:a.group)
 return [x,y]
}
export function highlighted(a,chosen,mode){
 if(mode===0)return a.period===chosen.period
 if(mode===1)return sameFamily(a,chosen)
 return Math.abs(a.z-chosen.z)<=1
}
function hue(a,mode){
 if(mode===0)return periodColors[a.period-1]
 if(a.series)return a.period===6?'#5fe9d3':'#aa9aff'
 return familyColors[a.group-1]
}
// An octagonal section with flat printing faces and a short bevel.
// All 118 instances share one profile per layer. Section coordinates
// are depth and half width, relative to the bounding box of each key.
function keyProfile(section){
 const points=[],faces=[]
 for(const [i,[z,a]] of section.entries()){
  const b=a-.073
  for(const [x,y] of [[-b,-a],[b,-a],[a,-b],[a,b],[b,a],[-b,a],[-a,b],[-a,-b]])points.push(x,y,z)
  if(!i)continue
  for(let j=0;j<8;j++){
   const p=(i-1)*8+j,q=(i-1)*8+(j+1)%8
   faces.push(p,q,p+8,p+8,q,q+8)
  }
 }
 const end=(section.length-1)*8
 for(let i=1;i<7;i++)faces.push(0,i+1,i,end,end+i,end+i+1)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setIndex(faces)
 const flat=geo.toNonIndexed()
 geo.dispose()
 flat.computeVertexNormals()
 return flat
}
function keybed(k,chosen,mode,pick){
 const sockets=[],caps=[],seams=[],sides=[],printing=[],rim=[]
 for(const a of elements){
  const [x,y]=keyLocation(a)
  const active=highlighted(a,chosen,mode),current=chosen.z===a.z
  const color=hue(a,mode)
  const depth=current?.302:active?.164:.074
  const z=planeDepth+depth
  const seat=z-.062-(current?.027:0)
  sockets.push([[x,y,(faceZ+socketZ)/2],[.514,.486,socketZ-faceZ],C.ink])
  seams.push([[x,y,(socketZ+seat)/2],[.449,.421,seat-socketZ],current?C.gold:active?C.marine:C.steel])
  caps.push([[x,y,z],[.491,.459,.124],current?C.ink:active?color:rgb(color,'#e9f2ff',.51)])
  sides.push([[x+.139,y+.135,z+.0645],[.113,.027,.005],current?C.gold:rgb(color,C.ink,.33)])
  if(current)rim.push([[x,y,seat+.0135],[.517,.487,.027],C.gold])
  printing.push({p:[x,y,z+.068],size:[.484,.45],a,current})
  const node=pick('element-key',[x,y,z-.014],[.495,.466,.158],0,a.z)
  node.userData={z:a.z,symbol:a.symbol,period:a.period,group:a.group,series:a.series,active}
 }
 unit(batch(k,'element sockets',keyProfile([[-.5,.5],[.18,.5],[.5,.462]]),sockets),
  '元素键座','118 个键座各对应一种元素。主表里有些位置空着，是为了让同族元素上下对齐。')
 // The wider foot seats on the socket. The narrower shaft supports the cap
 // or the gold shoulder of the current key, including at minimum travel.
 unit(batch(k,'element risers',keyProfile([[-.5,.5],[-.22,.426],[.5,.426]]),seams),
  '分组升降柱','当前元素的柱子最高，符合“'+modeNames[mode]+'”条件的其他柱子也会抬升。柱高只帮助比较位置，不表示原子大小。')
 const selected=unit(k.group(),'当前元素金框','金框标出 '+chosen.symbol+'，原子序数为 '+chosen.z+'。它在第 '+chosen.period+' 周期排第 '+chosen.inPeriod+'，换一种高亮方式，序号仍然不变。')
 batch(k,'element gilding',keyProfile([[-.5,.482],[0,.5],[.5,.493]]),rim,selected)
 batch(k,'element caps',keyProfile([[-.5,.486],[.19,.5],[.426,.464],[.5,.43]]),
  caps,undefined,k.mat('#ffffff',1,.09,.33))
 bars(k,'index glints',sides)
 printBatch(k,'element inscriptions',printing,12,128,120,(ctx,{a,current})=>{
  const ink=current?C.white:'#061a32'
  type(ctx,String(a.z),13,23,33,ink,750,'left')
  type(ctx,a.symbol,64,77,67,ink,800,'center',112)
 })
 const [x,y]=keyLocation(chosen)
 const pulse=k.group([x,y,.516],selected);pulse.name='selection corners'
 const corners=[]
 for(const u of [-1,1])for(const v of [-1,1]){
  corners.push([[.196*u,.228*v,0],[.119,.025,.025],C.gold])
  corners.push([[.243*u,.17*v,0],[.025,.091,.025],C.gold])
 }
 bars(k,'focus brackets',corners,pulse,k.basic('#ffffff'))
 return pulse
}

// Surface printing is flush with its carrier, with a depth bias for the ink.
function printed(face){
 Object.assign(face.material,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
 return face
}

// The standard workshop screws are recessed. This thin faceplate needs the
// washer, hex head and driver mark stacked entirely outside its surface.
function faceScrews(k,centers,parent=k.root){
 const start=parent.children.length
 fasteners(k,centers,parent)
 const stack=parent.children.slice(start),m=new T.Matrix4()
 for(const [i,[,,z,r]] of centers.entries()){
  let contact=z-r*.185
  for(const part of stack){
   part.getMatrixAt(i,m)
   const depth=m.elements[10]
   m.elements[14]=contact+depth/2
   part.setMatrixAt(i,m)
   contact+=depth
  }
 }
}

function periodGuide(k,back,a,rails){
 // These two plates rotate with the rear shell. Each small band on the
 // lower scale stands for one key in increasing atomic-number order.
 const cards=[1.473,-1.473].map(y=>({p:[0,y,.032],size:[9.18,.944]}))
 for(const {p} of cards)rails.push([[0,p[1],.016],[9.34,1.046,.032],C.ink])
 printed(printBatch(k,'period guide print',cards,1,1680,172,(ctx,entry,w,h,index)=>{
  if(!index){
   periodEnds.forEach((end,i)=>{
    const x=(i+.5)*240,n=end-(periodEnds[i-1]||0)
    ctx.fillStyle=periodColors[i]
    ctx.fillRect(x-111,4,222,i+1===a.period?15:5)
    type(ctx,'第 '+(i+1)+' 周期',x,58,47,periodColors[i])
    type(ctx,n+' 个',x,132,64,C.white)
   })
  }else{
   type(ctx,a.symbol+'　原子序数 '+a.z+'　　第 '+a.period+' 周期的第 '+a.inPeriod+' 个元素',w/2,47,63,C.white)
   for(const e of elements){
    const active=e.z===a.z
    ctx.fillStyle=active?C.white:periodColors[e.period-1]
    ctx.fillRect(14+(e.z-1)*14,active?92:112,10,active?76:36)
   }
  }
 },back))
}

// The dark inserts seat on the inner shell, behind the edges of the
// punched cover. Use the same transform for every aperture and insert.
function ventCover(k,back){
 const outline=new T.Shape(),slots=[],tilt=.19,bevel=.003
 const w=3.598,h=1.258,rx=w*.041,ry=h*.041
 for(let i=0;i<4;i++){
  const x=(i===0||i===3?1:-1)*(w/2-rx),y=(i<2?1:-1)*(h/2-ry)
  outline.absellipse(x,y,rx-bevel,ry-bevel,i*tau/4,(i+1)*tau/4)
 }
 outline.closePath()
 for(let j=-6;j<=6;j++){
  const x=j*.186,slot=new T.Path()
  const corners=[[-.047,-.366],[-.047,.366],[.047,.366],[.047,-.366]]
  for(const [i,[u,v]] of corners.entries()){
   slot[i?'lineTo':'moveTo'](x+u*Math.cos(tilt)-v*Math.sin(tilt),u*Math.sin(tilt)+v*Math.cos(tilt))
  }
  slot.closePath()
  outline.holes.push(slot)
  slots.push([[x,0,.021],[.082,.72,.01],C.ink,tilt])
 }
 const cover=new T.ExtrudeGeometry(outline,{depth:.03-2*bevel,curveSegments:4,
  bevelEnabled:true,bevelSegments:1,bevelThickness:bevel,bevelSize:bevel})
 k.mesh(cover,k.mat(C.steel,1,.26,.32),[0,0,.016+bevel],back).name='rear vent cover'
 bars(k,'rear vents',slots,back)
}

function datumFrame(k,pick,chosen,mode){
 // The main table has real gaps, leaving physical room for the instrument.
 k.soft([10.58,5.92,.189],C.navy,[0,0,-.2375],k.root,.094)
 k.soft([10.51,5.83,.104],k.mat('#96b7ce',1,.65,.25),[0,0,-.091],k.root,.05)
 k.soft([10.37,5.674,.0975],k.mat('#e8f1f5',1,.22,.42),[0,.021,.00975],k.root,.048)
 const back=unit(k.group([0,0,-.332]),'背面周期对照图','上排列出每个周期有多少种元素。下排每格代表一种元素，白色长线标出 '+chosen.symbol+'。第六、第七周期把表外的十五个元素算进去，各有 32 个。')
 back.userData.assembly.readFromBack=true
 back.rotation.y=Math.PI
 const rails=[[[0,0,.008],[3.669,1.329,.016],C.ink]]
 const screws=[]
 for(const s of [-1,1]){
  rails.push([[0,s*2.36,.0235],[9.4,.096,.047],C.steel])
  for(const t of [-1,1]){
   rails.push([[4.2*t,s*2.36,.09],[.63,.239,.086],C.ink])
   screws.push([4.93*t,2.61*s,.075*.185,.075],[1.586*t,.41*s,.046+.052*.185,.052])
  }
 }
 periodGuide(k,back,chosen,rails)
 pads(k,'rear access cover and rails',rails,back,.041)
 faceScrews(k,screws,back)
 ventCover(k,back)
 const bolts=[],ticks=[],inscriptions=[],gates=[],ranges=[]
 for(const side of [-1,1])for(const end of [-1,1])bolts.push([5.037*side,2.672*end,faceZ+.063*.185,.063])
 faceScrews(k,bolts)
 for(let j=1;j<=18;j++){
  const x=colX(j)
  inscriptions.push({p:[x,2.614,.071],size:[.32,.245],text:String(j)})
  ticks.push([[x,2.439,faceZ+.007],[.146,.021,.014],C.steel])
 }
 for(let j=1;j<=7;j++){
  inscriptions.push({p:[-5.002,rowY(j),.074],size:[.307,.257],text:String(j)})
  ticks.push([[4.977,rowY(j),faceZ+.0095],[.129,.041,.019],periodColors[j-1]])
 }
 const series=unit(k.group(),'镧系与锕系入口','主表中的 57 至 71 接到镧系，89 至 103 接到锕系。每行有十五个元素，仍属于原来的周期。')
 for(const row of [6,7]){
  const x=colX(3),y=rowY(row),a=row===6?57:89,tone=periodColors[row-1]
  gates.push([[x,y,faceZ+.031],[.472,.421,.062],C.navy])
  ranges.push({p:[x,y,.1205],size:[.41,.364],text:String(a),second:String(a+14)})
  const yy=row===6?-1.708:-2.218
  gates.push([[-4.081,yy,faceZ+.033],[1.61,.441,.066],C.navy])
  ticks.push([[-4.736,yy,.1295],[.043,.282,.01],tone])
  pick('series bridge',[x,y,.12],[.472,.421,.089],0,a)
  pick('series name',[-4.081,yy,.124],[1.61,.441,.082],0,a)
  ranges.push({p:[-4.05,yy,.1245],size:[1.326,.338],text:(row===6?'镧系':'锕系')+'  ·  第 '+row+' 周期',tone})
 }
 pads(k,'series bays',gates,series,.06)
 printed(printBatch(k,'series ranges',ranges,2,420,108,(ctx,{text,second,tone})=>{
  if(!second)return type(ctx,text,210,56,54,tone,720)
  ctx.scale(4.2,1.2)
  type(ctx,text,50,24,39,C.white)
  type(ctx,second,50,67,39,C.white)
  ctx.fillStyle=C.aqua;ctx.fillRect(29,43,42,4)
 },series))
 printBatch(k,'table indices',inscriptions,8,100,90,(ctx,{text})=>{
  type(ctx,text,50,49,65,C.ink,740)
 })
 bars(k,'table marks',ticks)
 // Bottom linear indicator puts the chosen Z back in numerical order.
 const scale=unit(k.group(),'原子序数直尺','每格相差一个原子序数。沿直尺从 18 走到 19，主表上就从第三周期末尾的氩跳到第四周期开头的钾。')
 const marks=[]
 const scaleX=i=>-4.78+(i-1)*9.56/117
 marks.push([[0,-2.651,.0655],[9.809,.188,.014],C.ice])
 for(let i=1;i<=118;i++){
  marks.push([[scaleX(i),-2.651,.082],[.038,i%10===0?.156:.075,.019],i<=chosen.z?C.marine:'#9db6c8'])
 }
 const cursor=k.soft([.116,.22,.082],C.orange,[scaleX(chosen.z),-2.651,.1325],scale,.032)
 cursor.name='atomic number cursor'
 marks.push([[cursor.position.x,-2.651,.176],[.019,.144,.005],C.ink])
 bars(k,'reference marks',marks,scale)
 // Separate the group identifiers from the height selector.
 const keys=[]
 for(let i=0;i<modeNames.length;i++){
  const x=colX(15)+(i-1)*.86,y=rowY(1)
  keys.push([[x,y,faceZ+.051],[.802,.393,.102],i===mode?C.navy:'#c2d7e4'])
  pick('highlight mode',[x,y,.14],[.802,.406,.16],1,i)
 }
 const controls=unit(k.group(),'高亮方式选择器','横向比较同周期，纵向找同族。相邻序号模式能追踪跨行时原子序数如何连续增加。')
 pads(k,'grouping keys',keys,controls,.05)
 printed(printBatch(k,'grouping captions',keys.map(([p],i)=>({p:[p[0],p[1],.1605],size:[.714,.303],text:modeNames[i],lit:i===mode})),3,256,100,(ctx,o)=>{
  type(ctx,o.text,128,53,51,o.lit?C.white:C.navy,730,'center',234)
 },controls))
}

function selector(k,pick,a){
 const base=k.group([colX(7.5),1.623,0])
 unit(base,'元素读数窗',a.symbol+' 的原子序数是 '+a.z+'，说明原子核内有 '+a.z+' 个质子。中性原子的电子数也等于 '+a.z+'。')
 k.soft([5.267,1.408,.111],C.navy,[0,0,.114],base,.055)
 k.soft([5.156,1.29,.071],C.marine,[0,0,.205],base,.035)
 k.soft([5.058,1.192,.073],C.ink,[0,0,.277],base,.036)
 const dial=unit(k.group([-1.837,0,.32],base),'元素符号盘','中央的 '+a.symbol+' 是元素符号。第一个字母大写，第二个字母如果有就小写。外圈的灯和刻线只用来提示当前选择。')
 // A fixed centre carries the symbol. Two concentric races rotate
 // independently around it; the lights can never run through a tick.
 function section(name,profile,color,parent){
  const geometry=new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),48)
  geometry.rotateX(Math.PI/2)
  const part=k.mesh(geometry,color,[0,0,0],parent)
  part.name=name
 }
 batch(k,'rotor rim',new T.CylinderGeometry(1,1,1,48).rotateX(Math.PI/2),[
  [[0,0,.0185],[.636,.636,.05],C.steel],
  [[0,0,.0745],[.583,.583,.062],C.ink],
  [[0,0,.12425],[.405,.405,.0375],C.ink]
 ],dial)
 section('dial bezel',[[.585,.0435],[.631,.0435],[.631,.093],[.611,.117],
  [.585,.117],[.585,.0435]],C.metal,dial)
 const rotor=k.group([0,0,.14],dial),teeth=[]
 section('graduation carrier',[[.438,-.0345],[.58,-.0345],[.58,-.012],
  [.438,-.012],[.438,-.0345]],C.navy,rotor)
 for(let i=0;i<52;i++){
  const u=tau*i/52
  teeth.push([polar(.509,u),[i%13===0?.136:.079,.022,.024],i%13===0?C.gold:C.ice,u])
 }
 bars(k,'dial gradations',teeth,rotor)
 printed(panel(k,'selected symbol',[0,0,.143],[.638,.487],[304,235],ctx=>{
  ctx.fillStyle=C.ink;ctx.fillRect(0,0,304,235)
  type(ctx,a.symbol,152,123,192,C.white,800,'center',269)
 },dial))
 const halo=k.group([0,0,.144],dial)
 section('light carrier',[[.409,-.0385],[.434,-.0385],[.434,0],[.409,0],[.409,-.0385]],C.marine,halo)
 const rail=k.mesh(new T.TorusGeometry(.422,.008,8,64),C.aqua,[0,0,.008],halo)
 rail.name='light track';rail.rotation.z=.34
 batch(k,'dial lights',new T.SphereGeometry(1,16,12),[[polar(.422,.34,.036),.02,C.gold],[polar(.422,.34+Math.PI,.036),.02,C.gold]],halo)
 k.soft([2.245,1.09,.0185],C.ink,[-.007,0,.32275],base,.007).name='readout plate'
 printed(panel(k,'element readout',[-.007,0,.332],[2.213,1.064],[800,380],ctx=>{
  ctx.fillStyle=C.ink;ctx.fillRect(0,0,800,380)
  // Older mobile systems may lack the uncommon post-Lr CJK extensions.
  // Keep the international name and Z readable regardless of installed fonts.
  const title=a.z<=103?a.zh+'   '+a.name:a.name
  type(ctx,title,14,66,86,C.white,720,'left',765)
  type(ctx,'原子序数  '+a.z,14,197,76,C.aqua,740,'left',422)
  type(ctx,'质子 '+a.z+' 个',786,197,63,C.gold,700,'right',316)
  type(ctx,'第 '+a.period+' 周期    ·    '+(a.series||'第 '+a.group+' 族'),14,310,67,C.ice,650,'left',764)
 },base))
 const neighbors=unit(k.group(undefined,base),'相邻序号键','每按一次加一键，就选中核内多一个质子的下一种元素。沿序号经过 56、57、71、72，看看镧系怎样接回主表。')
 const keys=[]
 for(const dir of [-1,1]){
  const neighbor=element(a.z+dir)
  const p=[1.797,-dir*.274,.372]
  keys.push([p,[1.216,.459,.117],neighbor?C.marine:C.navy])
  if(neighbor)pick('neighbor',p,[1.222,.462,.151],0,neighbor.z,neighbors)
 }
 pads(k,'adjacent selectors',keys,neighbors,.04)
 printed(printBatch(k,'adjacent labels',keys.map(([p],i)=>({p:[p[0],p[1],.4305],size:[1.11,.422],next:element(a.z+(i?1:-1))})),2,340,132,(ctx,{next},w,h,i)=>{
  if(!next){type(ctx,'—',170,66,61,C.metal);return}
  type(ctx,(i?'＋':'−')+'1',62,69,58,C.aqua)
  type(ctx,next.symbol,227,69,78,C.white)
 },neighbors))
 return {rotor,halo}
}

function build(k,[z,mode]){
 const chosen=element(z),pick=pickers(k)
 datumFrame(k,pick,chosen,mode)
 unit(k.root,'周期与族刻度板','行号对应周期，顶端列号对应族。底部短线把分行显示的 118 个元素按原子序数排回直线。')
 const start=k.root.children.length
 const pulse=keybed(k,chosen,mode,pick)
 for(const node of k.root.children.slice(start)){
  if(!node.userData.assembly)unit(node,'元素键与符号','键面左上是核内质子数，中央是元素符号。金色框选出当前元素，颜色只用于分组。')
 }
 const {rotor,halo}=selector(k,pick,chosen)
 return {update(t){
  pulse.scale.setScalar(1+.061*Math.sin(t*3.1)**2)
  rotor.rotation.z=t*.063
  halo.rotation.z=-t*.68
 }}
}

export const atlas={
 id:'element-atlas',name:'118 元素立体周期表',field:'元素化学',stage:'初中',
 question:'原子序数连续增加，为什么钾会另起一行，镧和锕却常在表外？',
 params:[{label:'原子序数 Z',min:1,max:118,step:1,value:29,unit:''},
  {label:'联动高亮',min:0,max:2,step:1,value:1,unit:'',options:modeNames}],
 views:[
  {name:'全表选取',yaw:.035,pitch:.135,focus:[0,0,.09],height:7.22,note:'点任意元素键，查看符号和原子序数。深色键是当前元素，上方可切换三种高亮。'},
  {name:'跨过一行',yaw:-.09,pitch:.18,focus:[-1.89,.854,.18],height:4.82,note:'将 Z 调到 18，再按上方的加一键。氩之后的钾从第四周期第一列开始。'},
  {name:'同族纵列',yaw:.38,pitch:.27,focus:[2.18,.533,.13],height:5.44,note:'点 F 或 Cl 并选择同族或系。第 17 族的键沿同一列抬升，颜色只用来帮助分组。'},
  {name:'折出的两行',yaw:.132,pitch:.554,focus:[0,-.64,.18],height:7.053,note:'点表中的两组区间键，跳到 La 或 Ac。选择同周期，确认下方的十五个元素仍在该周期内。'},
  {name:'原子序数窗',yaw:-.101,pitch:.094,focus:[-1.06,1.58,.38],height:3.72,note:'用加一和减一沿序号浏览。比较元素符号大小写，再看它的周期和族或系列。'}
 ],
 measure([z,mode]){
  const a=element(z)
  return [{label:'原子序数',value:z,unit:'',digits:0},
   {label:'所在周期',value:a.period,unit:'',digits:0},
   {label:'在本周期的顺序',value:a.inPeriod,unit:'',digits:0},
   {label:'高亮元素总数',value:elements.filter(e=>highlighted(e,a,mode)).length,unit:'个',digits:0}]
 },
 presets:[{name:'氩与钾',values:[18,2]},{name:'卤素所在列',values:[17,1]},{name:'镧系回到第六周期',values:[57,0]},{name:'第七周期末端',values:[118,0]}],
 explain:'键面左上角的原子序数等于核内质子数。按加一键，从 18 号氩转到 19 号钾。氩原子的 18 个电子分三层排列，从内到外是 2、8、8。钾原子有 19 个电子，排成 2、8、8、1，多出一层，所以钾排在第四周期。第六和第七周期各有 32 个元素。为了缩短表格，每行借用下方一排放 15 个元素。沿序号从 56 走到 57，再从 71 走到 72，就能看出镧系怎样连接钡和铪。',
 formula:'Z = 质子数。中性原子的电子数 = Z。七个周期的元素数依次为 '+periodEnds.map((z,i)=>z-(periodEnds[i-1]||0)).join('、')+'。',
 limit:'族号采用 1 至 18。镧系 La 至 Lu、锕系 Ac 至 Lr 各自独立列示，不据此判定第三族归属。氢位于第一列，不能由此把氢归为碱金属。颜色和键高用于选取，不代表质量、原子大小或化学活性。',
 challenge:{question:'从第 7 周期的 Ra 连续增加原子序数，经过下方整行后，主表的下一个元素是谁？',answer:'Ra 是 88 号。89 至 103 号共 15 个元素组成锕系，接回主表的是 104 号 Rf，仍属于第七周期。'},
 sources:[
  ['IUPAC · 周期表、族号以及镧系与锕系的名称','https://iupac.org/what-we-do/periodic-table-of-elements/'],
  ['IUPAC 同位素丰度与原子量委员会 · 元素序号及国际名称','https://ciaaw.org/atomic-weights.htm'],
  ['NIST · 元素周期表及基态电子排布','https://www.nist.gov/pml/periodic-table-elements'],
  ['全国科学技术名词审定委员会 · 第七周期新增元素名称','https://cnctst.cn/news/mtsm/202308/t20230823_760189.html']
 ],
 related:['shells','isotopes','ions'],build
}

