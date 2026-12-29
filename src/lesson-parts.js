import * as T from 'three'
import {partCaption} from './part-caption.js'
import {beanParts,leafParts,greenParts,membraneParts,butterflyStages} from './biosphere.js'

// Existing lesson object names describe the construction, even when there
// is no mechanical parts catalogue. Repeated members stay together.
const sections={bean:beanParts,leaf:leafParts,chloroplast:greenParts,membrane:membraneParts,butterfly:butterflyStages}
const names={
 'top-plane':'上底面','base-plane':'下底面','centimetre-layer':'厘米分层','unit-block':'计数块','counting-bead':'计数珠','fraction-piece':'等分扇片',
 'moving-ray':'活动射线','angle-sector':'角的区域','voxel-layer':'单位方块层','cube-face':'正方形面','rearranged-sector':'扇形拼片','outward-square':'边上的正方形',
 'straight-line':'一次函数图像',intercept:'截距点',slope:'斜率控制点',parabola:'抛物线',vertex:'顶点',
 'observed-cabin':'观测舱','sine-reference':'参考曲线','sine-trace':'已走过的曲线','sine-live':'高度读数点','sine-link':'等高连线',
 'earth-surface':'地表与经纬网','earth-marker':'地面观测点','earth-terminator':'晨昏线',
 'ten-frame':'十格框',star:'计数星','minute-tick':'分钟刻度','hour-hand':'时针','minute-hand':'分针',wing:'折叠面',socket:'定位槽',spot:'标记点',
 board:'底板','coordinate-field':'坐标网格',station:'观测站',probe:'探针',building:'建筑模型','map-ruler':'地图标尺',mark:'刻度标记',
 tick:'刻度',start:'起点',end:'终点',displacement:'位移',cursor:'游标',outcome:'结果格',example:'示例',
 channel:'颜色通道',glyph:'数字与符号',bit:'二进制位',input:'输入端',inside:'栈内元素',tower:'排序柱',node:'节点',edge:'路径',cost:'路径代价',loop:'循环计数',
 guard:'保卫细胞',forearm:'前臂',wrist:'腕部','N₂':'氮分子','O₂':'氧分子',solute:'溶质',solvent:'溶剂',proton:'质子',neutron:'中子',electron:'电子',
 'focus-carbon':'中心碳原子','near-carbon':'相邻碳原子','outer-carbon':'外层碳原子','focus-bond':'中心碳的化学键',bond:'化学键',fish:'鱼群',
 'cylinder-base':'缸底',piston:'活塞',gas:'气体',plot:'坐标图',parallel:'纬线',meridian:'经线',orbit:'轨道',north:'北极方向',subsolar:'直射点',
 hour:'时钟刻度',rod:'立杆',sun:'太阳',shadow:'影子',tip:'端点',tray:'收集盘',water:'水体','front-P':'纵波波前','front-S':'横波波前',arrow:'方向箭头',marker:'标记点',
 driver:'主动轮',follower:'从动轮',wheel:'轮体',weight:'重物','fixed-rope':'固定端绳段','free-rope':'自由端绳段','reaction-left':'左支反力','reaction-right':'右支反力',cart:'载荷小车',cylinder:'缸体',
 'atom-O':'氧原子','atom-H':'氢原子','bar-H':'氢的质量','bar-O':'氧的质量',tab:'选择键','Z-disc':'Z 盘',thin:'细肌丝',thick:'粗肌丝',
 'domain-center':'中心原子',domain:'电子域','pentane-C':'碳原子','pentane-H':'氢原子','pentane-link':'化学键',carbon:'碳原子','front-H':'前端氢原子','rear-H':'后端氢原子',
 center:'体心',corner:'顶点',metal:'中心金属','ligand-A':'配体 A','ligand-B':'配体 B',
 liquid:'液柱',pointer:'指针',pebble:'小石块','rise-mark':'液面差',vane:'风向标',wind:'来风',bulb:'灯泡',filament:'灯丝',switch:'开关',valve:'阀门',
 wall:'岩壁',horn:'声源',packet:'声波',aperture:'小孔板',screen:'光屏',object:'物体',ray:'光线',moon:'月球',earth:'地球',boundary:'边界线',
 arm:'摆杆',bob:'摆球',shaft:'螺杆',thread:'螺纹',handle:'手柄',bench:'工作台',drum:'卷筒',crank:'摇柄',rope:'绳索',bucket:'吊桶',
 track:'轨道',block:'滑块',speed:'速度方向',friction:'摩擦力',lamp:'计数灯',port:'灯座',rover:'运输车',cargo:'货箱',garden:'花园',lawn:'草地',cell:'方格',
 trapezoid:'梯形',triangle:'三角形','base-ruler':'底边标尺','height-ruler':'高度标尺','offset-handle':'错位手柄',pack:'分组',batteries:'电池',beam:'横梁',pan:'托盘',
 box:'盒子',unit:'单位块',sector:'扇形',plotter:'坐标板',sum:'和',original:'原图形',enlarged:'放大图形',rectangle:'矩形',point:'动点',disk:'圆面',circle:'圆周',contact:'接触点',
 target:'观测目标',sightline:'视线','star-disk':'恒星圆面',curve:'曲线',planet:'行星',primary:'主星',companion:'伴星',arms:'连线',column:'数值柱',isobar:'等压线',
 parcel:'气块',temperature:'温度标记',river:'河道',beach:'岸坡',tide:'水体',shore:'岸线',scanner:'扫描标记',pixel:'像素',slice:'切片',voxel:'体素',
 tile:'拼片',arc:'圆弧',wedge:'角标',sample:'采样点',exponential:'指数曲线',reading:'读数',slider:'滑尺',survey:'测量标记',distance:'距离线段',rotor:'转子',centre:'轮心',phasor:'相量',envelope:'包络线',
 fraction:'分数条','unit-total':'公共分格','side-width':'底边','side-height':'高','upper-base':'上底','measuring-wheel':'测量轮','contact-point':'接触点',diameter:'直径',
 'n-gon':'多边形','gap-bottom':'底部拼片','gap-square':'小正方形','gap-strip':'长条拼片','large-edge':'长边','small-edge':'短边','x-square':'平方项','right-side':'右侧区域',
 'distance-point':'端点',cuboid:'长方体拼块',ratio:'公比标记','rotate-alpha':'旋转参考系',pascal:'系数节点','to-focus':'到焦点的线段','to-line':'到准线的线段','parabola-point':'抛物线上的点',
 'area-zero-x':'原面积','area-addition':'增量面积','upper-bound':'积分上限','extra-width':'新增宽度','hemisphere-slice':'半球截面','cylinder-slice':'圆柱截面','section-height':'截面高度','cosine-sample':'余弦采样点',degree:'次数标记'
}
function named(id,key){
 if(!key)return ''
 if(id==='cone'&&key==='top-plane')return '锥顶'
 if(id==='cone'&&key==='base-plane')return '底面'
 const part=key.match(/^(?:part|stage)-(\d+)$/)
 if(part&&sections[id])return sections[id][+part[1]-1]
 if(id==='displacement'&&key.startsWith('level-'))return '液面'
 if(id==='ecosystem'&&key.startsWith('level-'))return '营养级'
 if(id==='contour'&&key.startsWith('level-'))return '等高线'
 if(id==='pulley'&&key==='wheel')return '滑轮'
 if(id==='spinmoment'&&key==='weight')return '配重'
 if(id==='cylinder'&&key==='top-plane')return '上底面'
 if(/[\u3400-\u9fff]/.test(key))return key
 return names[key]||names[key.replace(/(?:-\d+)+$/,'')]||''
}

function shape(o){
 if(o.isLine)return '线条与刻度'
 if(o.isPoints)return '点集'
 const {type,parameters:p}=o.geometry
 if(type==='CylinderGeometry'){
  if(p.height<Math.max(p.radiusTop,p.radiusBottom)*.35)return '圆盘'
  if(p.radiusTop!==p.radiusBottom)return '锥形结构'
  if(p.height>9*p.radiusTop)return '杆与线段'
  return '圆柱结构'
 }
 if(type==='SphereGeometry'||type==='IcosahedronGeometry')return '球状结构'
 if(type==='TubeGeometry')return '曲线与管道'
 if(type==='TorusGeometry'||type==='RingGeometry')return '环形结构'
 if(type==='BoxGeometry'||type==='RoundedBoxGeometry')return '板与方块'
 if(type==='PlaneGeometry'||type==='CircleGeometry'||type==='ShapeGeometry')return '平面区域'
 return '曲面与轮廓'
}
function classify(o,k,course,definitions){
 let label='',control,tag
 for(let p=o;p&&p!==k.root;p=p.parent){
  const d=p.userData
  if(d.helper)return null
  if(d.assembly?.name)return d.assembly
  if(d.concept)return {name:d.concept,note:definitions[d.concept]}
  if(!tag&&d.part)tag={name:d.part.replace(/^第 \d+ 道主轴瓦示意环$/,'主轴瓦示意环'),note:d.assemblyNote}
  if(!label)label=named(course.id,p.name)
  control??=k.controls.get(p)
 }
 if(tag)return tag
 if(label)return {name:label}
 if(control){
  const param=course.params[control.index]
  if(param)return {name:param.label+'调节件',note:'合拢后点选这组部件，可以改变「'+param.label+'」。'}
  if(control.project)return {name:'拖动标记',note:'合拢后拖动标记，观察图形和读数怎样一起变化。'}
 }
 return {name:shape(o)}
}

// Snapshot the current frame without reparenting any joint or modifying its
// matrix. Layer 1 sources take the place of hidden, helper-only render batches.
export function studyParts(kit,course,definitions={}){
 const buckets=new Map()
 kit.root.updateWorldMatrix(true,true)
 kit.root.traverseVisible(o=>{
  if(!(o.isMesh||o.isLine||o.isPoints)||o.isSprite||!o.geometry?.attributes.position?.count)return
  if(o.isInstancedMesh&&!o.count||o.geometry.drawRange.count===0)return
  if(![].concat(o.material).some(m=>m?.visible&&m.opacity>.005))return
  const info=classify(o,kit,course,definitions)
  if(!info)return
  const {name,note,readFromBack,faceCamera}=info
  if(!buckets.has(name))buckets.set(name,{name,note,readFromBack,faceCamera,nodes:[]})
  buckets.get(name).nodes.push(o)
 })
 const parts=[...buckets.values()]
 // A single family of identical tiles can still be laid out as two sets.
 if(parts.length===1&&parts[0].nodes.length>1){
  const first=parts[0],nodes=first.nodes.splice(Math.ceil(first.nodes.length/2))
  parts.push({...first,name:first.name+' · B',nodes})
  first.name+=' · A'
 }
 return parts
}
import {AssemblySheet} from './bench-assembly.js'

export function lessonSheet(kit,course,definitions={}){
 const sections=studyParts(kit,course,definitions)
 const byObject=new Map()
 for(const item of sections)for(const node of item.nodes)byObject.set(node,item)
 return new AssemblySheet(kit.root,node=>byObject.get(node))
}

// The inspection camera uses the same WebGL context as the lesson, with an
// independent layer and lights. Only the current page of parts is rendered.
export class LessonInspection{
 constructor(stage,sheet,area,onSelect){
  this.area=area;this.sheet=sheet;this.select=onSelect
  this.items=sheet.list
  this.scene=new T.Scene()
  this.scene.environment=stage.scene.environment
  this.scene.environmentIntensity=stage.scene.environmentIntensity
  this.scene.add(sheet.layer)
  this.lights=stage.scene.children.filter(o=>o.isLight)
  for(const l of this.lights)this.scene.add(l.clone())
  this.before={pose:stage.pose,target:stage.target,pan:stage.pan}
  stage.target=stage.pose=[stage.pose[0],stage.pose[1],1]
  stage.pan=[0,0]
  this.stage=stage
  this.page=0
  this.perPage=this.pageSize
  this.show(-1)
 }
 get pageSize(){return this.stage.w<560?4:6}
 get totalPages(){return Math.ceil(this.items.length/this.perPage)}
 get selected(){return this.items[this.index]}
 show(index,page=this.page){
  const {stage}=this
  this.setPage(index,page)
  stage.pan=[0,0]
  stage.change([stage.pose[0],stage.pose[1],1],true)
 }
 setPage(index,page){
  const {sheet,area,items,perPage}=this
  this.index=index
  this.page=index<0?page:Math.floor(index/perPage)
  this.start=this.page*perPage
  sheet.list=items.slice(this.start,this.start+perPage)
  sheet.index=index<0?-1:index-this.start
  // Invisible objects still receive world-matrix updates on every frame.
  // Keep only this page (or the isolated part) in the inspection scene.
  sheet.layer.clear()
  if(index<0)for(const item of sheet.list)sheet.layer.add(item.pivot)
  else sheet.layer.add(this.selected.pivot)
  sheet.width=0 // A shorter last page has a different grid.
  area.replaceChildren()
  if(index<0)for(const [i,item] of sheet.list.entries()){
   const b=document.createElement('button')
   const n=this.start+i
   b.dataset.piece=n
   b.textContent=item.name;b.title='单独查看 · '+item.name
   b.onclick=()=>this.select(n)
   area.append(b)
  }
 }
 pick(x,y){
  const b=this.area.getBoundingClientRect()
  if(x<b.left||y<b.top||x>b.right||y>b.bottom)return
  const i=this.sheet.pick((x-b.left)/b.width,(y-b.top)/b.height)
  if(i>=0)this.select(i+this.start)
 }
 draw(){
  const {stage,sheet,area,scene}=this
  const {renderer,pose,pan}=stage
  const [yaw,pitch,zoom]=pose
  const w=area.clientWidth,h=area.clientHeight
  if(!w||!h)return
  if(this.perPage!==this.pageSize){
   this.perPage=this.pageSize
   // Preserve the selected assembly and its orbit, zoom and pan. In
   // overview keep the first visible item and refresh the page controls.
   if(this.selected)this.setPage(this.index)
   else this.select(-1,Math.floor(this.start/this.perPage))
  }
  const changed=w!==sheet.width||h!==sheet.height
  const buttons=Array.from(area.children)
  const limitWidth=width=>{
   for(const b of buttons)b.style.maxWidth=Math.floor(width-6)+'px'
  }
  const measure=width=>{
   limitWidth(width)
   return Math.max(...buttons.map(b=>b.offsetHeight))
  }
  sheet.arrange([w,h],yaw,pitch,zoom,buttons.length?measure:null)
  sheet.layer.position.set(this.selected?pan[0]:0,this.selected?-pan[1]:0,0)
  this.lights.forEach((l,i)=>scene.children[i+1].color.copy(l.color))
  if(!this.selected){
   if(changed)limitWidth(sheet.cells[0].w)
   const positions=buttons.map((b,i)=>partCaption(sheet,i,b.offsetWidth,b.offsetHeight))
   buttons.forEach((b,i)=>{
    const {left,top}=positions[i]
    Object.assign(b.style,{left:left+'px',top:top+'px'})
   })
  }
  stage.labels.hidden=true
  if(stage.zoomLabel)stage.zoomLabel.textContent=Math.round(zoom*100)+'%'
  const bounds=area.getBoundingClientRect(),host=stage.host.getBoundingClientRect()
  const rect=[bounds.left-host.left,host.bottom-bounds.bottom,w,h]
  renderer.clear()
  renderer.setViewport(...rect)
  renderer.setScissor(...rect);renderer.setScissorTest(true)
  try{renderer.render(scene,sheet.camera)}
  finally{renderer.setScissorTest(false);renderer.setViewport(0,0,stage.w,stage.h)}
 }
 dispose(){
  this.sheet.dispose()
  this.area.replaceChildren()
  Object.assign(this.stage,this.before)
  this.stage.ask()
 }
}
