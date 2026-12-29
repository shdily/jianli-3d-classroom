import * as T from 'three'
import {gold,mint,peach,ivory} from './primitives.js'
import {studyPart} from './study-part.js'
import {bitWeights,bitsOf,rgbCode,gates,output,contents,bubbleState,traversal,names,routes,work} from './computing.js'
const {cos,sin,PI}=Math,tau=PI*2
const navy='#193760',shell='#2c5585',base='#0a1838',ice='#7ddafa',lilac='#b396ff',yellow='#ffe68d',dim='#49658a',signal='#40f9bb'
const palette=[ice,lilac,peach,mint,gold]
const range=n=>Array.from({length:n},(_,i)=>i)
const led=(k,c,amount=.22)=>{
 const m=k.mat(c,1,.23,.25)
 m.emissive.set(c);m.emissiveIntensity=amount
 return m
}
// Seven-segment meshes, so the numbers remain attached to their 3D objects
// when camera labels are turned off. Letter glyphs use their own strokes.
const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
const bars={a:[0,.5,.46,.08],b:[.24,.25,.08,.44],c:[.24,-.25,.08,.44],d:[0,-.5,.46,.08],
 e:[-.24,-.25,.08,.44],f:[-.24,.25,.08,.44],g:[0,0,.46,.08]}
const stations={
 A:[[-.35,-.5],[0,.5],[.35,-.5],null,[-.21,-.1],[.21,-.1]],
 B:[[-.26,-.5],[-.26,.5],[.15,.5],[.29,.36],[.29,.15],[.13,0],[-.26,0],null,[.13,0],[.29,-.15],[.29,-.36],[.15,-.5],[-.26,-.5]],
 C:[[.27,.36],[.13,.5],[-.15,.5],[-.29,.36],[-.29,-.36],[-.15,-.5],[.13,-.5],[.27,-.36]],
 D:[[-.25,-.5],[-.25,.5],[.04,.5],[.29,.24],[.29,-.24],[.04,-.5],[-.25,-.5]]
}
function write(k,parent,value,pos,size,color=ivory,blocks){
 const group=k.group(pos,parent),m=color.isMaterial?color:k.basic(color)
 group.name='glyph-'+value
 group.scale.setScalar(size)
 if(stations[value]){
  let previous
  for(const pt of stations[value]){
   const a=pt&&[...pt,0]
   if(previous&&a)k.rod(previous,a,.056,m,group)
   previous=a
  }
 }else if(blocks){
  // Leave a small insulating gap at the ends of adjacent LED strokes.
  blocks(group,m,[...digits[value]].map(name=>{
   const [x,y,w,h]=bars[name]
   return [w,w<h?.398:h,.05,x,y,0]
  }))
 }else{
  const text=String(value)
  for(const [i,n] of [...text].entries())for(const name of digits[+n]){
   const [x,y,w,h]=bars[name]
   k.box([w,h,.05],m,[x+(i-(text.length-1)/2)*.75,y,0],group)
  }
 }
 return group
}

// Reuse one box for small fixed strips and spacers. Each batch stays
// inside its own selectable component, including on the reverse face.
function casework(){
 const cube=new T.BoxGeometry(1,1,1),matrix=new T.Matrix4()
 return (parent,material,parts)=>{
  const batch=new T.InstancedMesh(cube,material,parts.length)
  parts.forEach(([w,h,d,x,y,z],i)=>batch.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z)))
  parent.add(batch)
  return batch
 }
}
function plinth(k,x,y,w,d=1.8,color=ice){
 const g=k.group([x,y,0])
 k.soft([w,.24,d],navy,[0,0,0],g,.085)
 k.soft([w-.14,.052,d-.14],shell,[0,.139,0],g)
 k.box([w-.24,.026,.035],k.basic(color),[0,-.017,d/2],g)
 for(const s of [-1,1])k.cyl(.054,.054,.032,k.basic(color),[s*(w/2-.18),.177,d/2-.19],g)
 return g
}
function pulse(k,parent,r,pos,c,phase=0){
 const ring=k.ring(r,.024,c.isMaterial?c:k.basic(c,.87),pos,parent)
 k.tick(t=>ring.scale.setScalar(1+.06*cos(t*tau*2+phase)))
 return ring
}
function signalCable(k,points,color,delay,lineInfo,lightInfo,radius=.044){
 const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
 // TubeGeometry spaces rings by arc length. Keep the chords short enough
 // for the travelling light to follow the actual bends even on long runs.
 const length=curve.getLength(),segments=Math.max(16,Math.ceil(length/.058))
 const tube=new T.TubeGeometry(curve,segments,radius,10)
 studyPart(k.mesh(tube,color?led(k,color,.23):dim),...lineInfo)
 if(!color)return
 const dot=studyPart(k.ball(.074,k.basic('#fff'),points[0]),...lightInfo)
 k.glow([0,0,0],color,.64,dot)
 const end=.082/length
 const travel=t=>curve.getPointAt(end+(1-2*end)*((t*2+delay)%1),dot.position)
 travel(0)
 k.tick(travel)
}
function pixel(k,v,step){
 k.grounded=true
 const blocks=casework(),trim=k.mat(navy),liner=k.mat(base)
 const socketBody=new T.CylinderGeometry(.097,.122,.11,24)
 const gland=new T.CylinderGeometry(.079,.109,.08,24)
 const channels=['#ff3657','#32f599','#337bff']
 const code=rgbCode(v)
 const display='#'+code.map(c=>c.toString(16).padStart(2,'0')).join('')
 k.view(step===1?.22:-.085,.22,1.03)
 studyPart(plinth(k,-1.9,-1.56,3.64),'三色调节台','三个灯柱分别控制红、绿、蓝。每根都能独立选四档，合起来有 4×4×4 种搭配。')
 for(const [i,a] of v.entries()){
  const x=-3+i*1.1,c=channels[i]
  const name=['红','绿','蓝'][i]
  const tower=k.bind(k.group([x,-.93,0]),i,(a+1)%4)
  tower.name='channel-'+i
  studyPart(tower,name+'色灯柱',name+'色现在是 '+a+' 档，三格中亮了 '+a+' 格。合拢后点这根灯柱，只改变这一种颜色的强弱。')
  k.soft([.89,.75,.92],base,[0,-.07,0],tower,.095)
  // Bridge each gap with a recessed carrier, from the deck to the cap.
  blocks(tower,trim,[
   [.71,.02,.68,0,-.455,0],[.66,.14,.68,0,.375,0],
   [.65,.08,.62,0,1.075,0],[.65,.08,.62,0,1.745,0],
   [.65,.045,.62,0,2.3975,0]
  ]).name='channel-seats'
  blocks(tower,k.basic(c),[-1,1].map(s=>[.028,.43,.015,s*.308,-.075,-.4675]))
  studyPart(write(k,tower,a,[0,-.075,.46975],.39,c,blocks),name+'色档位牌',
   '数字 '+a+' 表示灯柱的档位。每升一档，'+name+'色数值增加 85，这一档对应 '+code[i]+'。')
  for(let h=1;h<=3;h++){
   const lit=h<=a
   const tile=k.soft([.87,.59,.87],lit?led(k,c):navy,[0,.07+.67*h,0],tower,.09)
   tile.name=lit?'on':'off'
   blocks(tile,k.basic(lit?'#ffffff':dim),[[.58,.043,.025,0,.18,.4475],[.48,.037,.014,0,0,-.442]])
   if(lit)k.glow([0,.06,.461],c,.54,tile)
  }
  k.soft([.88,.12,.91],k.basic(c),[0,2.48,0],tower,.05)
  k.mesh(gland,trim,[0,2.58,-.2],tower)
  // Stagger the runs so the descending cables clear neighbouring channels.
  const y=.82-i*.54,back=-1.52+.3*i
  // Straight ends seat the entire section on each gland. Round the first
  // elbow above the cap to keep its inner wall from folding back on itself.
  const cable=[[x,1.69,-.2],[x,1.755,-.2],[x,1.825,-.2],[x,1.91,-.24],
   [x,1.94,-.36],[x,1.87,-.59],[x,1.43,back+.18],[x+.24,1.24-i*.39,back],
   [.4,1.22-i*.39,back],[.84,y+.13,-1.01],[.94,y,-.82],[.94,y,-.725],[.94,y,-.62]]
  const line=[name+'色通道线',name+'色数值 '+code[i]+' 送到右边的像素，排在 RGB 三个数的第 '+(i+1)+' 位。'+(a?'':'零档时线上没有光点。')]
  signalCable(k,cable,a&&c,.3*i,line,['传色光点','光点沿通道线移向屏幕，表示这一路有颜色送来。颜色有多强要看档位，不靠光点的快慢判断。'],a?.044:.034)
 }
 const screen=studyPart(k.group([1.82,0,0]),'像素显示框','方框里只放大了一个像素。看框内整片颜色，试试只调一根灯柱会有什么变化。')
 k.soft([2.77,2.77,.925],shell,[0,0,-.0475],screen,.19)
 const bezel=new T.Shape()
 function frame(path,r,h){
  const c=h-r
  path.moveTo(c,-h)
  for(let i=0;i<4;i++)path.absarc(i<2?c:-c,i===1||i===2?c:-c,r,i*PI/2-PI/2,i*PI/2)
  path.closePath()
 }
 frame(bezel,.15,1.285)
 const opening=new T.Path()
 frame(opening,.116,1.178)
 bezel.holes.push(opening)
 const rim=k.mesh(new T.ExtrudeGeometry(bezel,{depth:.18,bevelEnabled:false,curveSegments:6}),liner,[0,0,.415],screen)
 rim.name='pixel-bezel'
 blocks(screen,liner,[
  ...[-1,1].map(s=>[.56,.01,.47,s*.75,-1.39,0]),
  ...range(6).map(i=>[.88,.046,.022,.35,-.35+.14*i,-.521])
 ])
 for(const i of range(3)){
  const socket=k.mesh(socketBody,k.mat(channels[i]),[-.88,.82-i*.54,-.565],screen)
  socket.rotation.x=-PI/2
  socket.name='channel-port-'+i
 }
 const panel=k.soft([2.33,2.33,.21],k.basic(display),[0,0,.55],screen,.125)
 panel.name='rgb-pixel'
 studyPart(panel,'像素发光面','红、绿、蓝的数值依次为 '+code.join('、')+'。三路合起来决定整片颜色，面板前后移动时数值不变。')
 // Keep the encoded sRGB swatch independent of the scene exposure.
 panel.material.toneMapped=false
 const fastener=new T.SphereGeometry(.036,16,8,0,tau,0,PI/2).rotateX(PI/2)
 const cap=k.basic(ice)
 for(const side of [-1,1])for(const top of [-1,1])k.mesh(fastener,cap,[1.19*side,1.19*top,.595],screen)
 const swatch=studyPart(plinth(k,1.82,-1.56,3.1,1.86,display),'颜色对照台','底座前沿的细条也用这组三色数值。调一档，再比一比细条与上方发光面的颜色。')
 for(const piece of swatch.children)if(piece.material.isMeshBasicMaterial)piece.material.toneMapped=false
 k.label('RGB '+code.join(' · '),[1.85,.83,.71],ivory)
 k.label('点击灯柱调档',[-2.11,1.45,.47],mint)
 if(step===2)k.label('每个通道 2 位',[-2.9,-.86,.47],gold)
 const slide=k.cyl(.37,.37,1,liner,[0,0,.43],screen)
 slide.rotation.x=PI/2
 slide.scale.y=.03
 slide.name='pixel-slide'
 k.tick(t=>{
  panel.position.z=.55+.022*sin(t*tau)
  slide.scale.y=panel.position.z-.52
  slide.position.z=.415+slide.scale.y/2
 })
 indexCases(k.root)
}
const turned=profile=>new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),40)

// Project each stroke onto the lens. At grazing angles a flat numeral would
// hover above the glass. Keep one shared geometry per digit in this kit.
function lensDigits(k,r,size){
 const shapes=new Map()
 return (parent,value,y,material)=>{
  if(!shapes.has(value)){
   const points=[],indices=[]
   for(const bar of digits[value]){
    const [x,y,w,h]=bars[bar],start=points.length/3
    for(let j=0;j<=6;j++)for(const sign of [-1,1]){
     const a=size*(x+w*(w>h?j/6-.5:sign/2))
     const b=size*(y+h*(w>h?sign/2:j/6-.5))
     points.push(a,b,Math.sqrt((r+.006)**2-a*a-b*b))
    }
    // Horizontal strips advance along X, so their two across-strip
    // vertices have the opposite winding from those of vertical strips.
    for(let j=start;j<start+12;j+=2){
     if(material.isMeshStandardMaterial&&w>h)indices.push(j,j+2,j+1,j+2,j+3,j+1)
     else indices.push(j,j+1,j+2,j+2,j+1,j+3)
    }
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
   geo.setIndex(indices)
   if(material.isMeshStandardMaterial){
    // The origin is the centre of the spherical lens. Radial normals
    // match at the ends of adjacent strokes, even on a narrow numeral.
    geo.setAttribute('normal',geo.attributes.position.clone())
    geo.normalizeNormals()
   }
   shapes.set(value,geo)
  }
  const glyph=k.mesh(shapes.get(value),material,[0,y,0],parent)
  glyph.name='glyph-'+value
  return glyph
 }
}

// Removable rear covers share their fastener geometry within one scene.
function rearCovers(k){
 const bolt=new T.CylinderGeometry(.034,.038,.02,8).rotateX(PI/2)
 const metal=k.mat('#96abc6',1,.68,.32)
 return (parent,y,z,w,h)=>{
  const cover=k.group([0,y,z],parent)
  k.soft([w,h,.04],base,[0,0,-.019],cover,.019)
  const fasteners=new T.InstancedMesh(bolt,metal,4)
  for(let i=0;i<4;i++){
   const x=(i%2?1:-1)*(w/2-.078),y=(i<2?1:-1)*(h/2-.078)
   fasteners.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y,-.049))
  }
  cover.add(fasteners)
  return cover
 }
}
// RoundedBoxGeometry expands the box grid to compute its bevel. Each copy
// of a grid point on a face still has the exact same position, normal and
// UV. Restore that grid locally, retaining all six separate face seams.
function indexCases(root){
 let grid,source
 root.traverse(({geometry:g})=>{
  if(g?.type!=='BoxGeometry'||g.index)return
  if(!grid){
   const p=g.parameters
   grid=new T.BoxGeometry(1,1,1,p.widthSegments,p.heightSegments,p.depthSegments)
   source=new Uint16Array(grid.attributes.position.count)
   for(let j=0;j<grid.index.count;j++)source[grid.index.getX(j)]=j
  }
  if(g.attributes.position.count!==grid.index.count)return
  for(const [name,attr] of Object.entries(g.attributes)){
   const compact=grid.attributes[name].clone()
   for(let j=0;j<source.length;j++)compact.copyAt(j,attr,source[j])
   g.setAttribute(name,compact)
  }
  g.setIndex(grid.index)
 })
}
function binary(k,[n],step){
 k.grounded=true
 k.view(step===1?.16:-.09,.25,1.04)
 const bits=bitsOf(n),blocks=casework(),finishes=[]
 const active=bitWeights.filter((_,i)=>bits[i])
 const sum=active.length>1?'只加亮灯下的数，'+active.join(' + ')+' = '+n+'。':
  active.length?'只有一盏灯亮着，直接读它下面的 '+n+' 就行。':'现在五盏灯都暗着，一个数也不用加，结果是 0。'
 const back=rearCovers(k),digit=lensDigits(k,.556,.45)
 const lip=Math.sqrt(.556**2-.445**2)
 const globeShape=new T.SphereGeometry(.556,40,22,0,tau,0,Math.acos(-.445/.556))
 // The lamp and the switch base come apart in inspection. Close the
 // underside of the lamp itself, with a flat land up to the bevel.
 const collar=turned([[0,-.245],[.413,-.245],[.435,-.245],[.48,-.221],[.56,-.206],[.56,-.174],[.53,-.1225],[.387,-.1225]])
 // Only one of each pair of triangles reaches the axis with nonzero area.
 const stride=(collar.parameters.points.length-1)*6
 collar.setIndex(new T.BufferAttribute(collar.index.array.filter((_,i)=>i%stride>=3),1))
 const socket=turned([[.387,-.1225],[.387,.094],[.368,.12],[.368,.25],[lip,.275],[.13,.275]])
 const thread=new T.TorusGeometry(.435,.048,8,48)
 studyPart(plinth(k,0,-1.29,7.1,2.05),'五位计数台',
  '从初始视角按灯座上的数从大到小读，五盏灯写成 '+bits.join('')+'，表示十进制数 '+n+'。')
 for(const [i,w] of bitWeights.entries()){
  const on=bits[i],color=on?gold:ice
  const finish=finishes[on]??={
   print:k.basic(color),band:k.basic(on?gold:dim),mark:k.basic(on?base:ice),
   glass:k.mat(on?'#ffcd3d':'#6395c8',on?.28:.16,.25,.18),
   stem:on?led(k,color):dim,bulb:on?led(k,'#ffb431',1.05):navy,halo:k.basic(on?yellow:dim,.87)
  }
  const x=(i-2)*1.35
  const node=k.bind(k.group([x,0,0]),0,on?n-w:n+w)
  node.name='bit-'+w
  studyPart(node,'位权 '+w+' 的灯','这盏灯现在'+(on?'亮着，写 1，要加上 '+w:'暗着，写 0，跳过 '+w)+'。合拢后只点这盏灯，读数会从 '+n+' 变成 '+(on?n-w:n+w)+'。')
  const seat=studyPart(k.group(undefined,node),'位权灯座',
   '从初始视角最右边的 1 开始，每往左一格，灯座上的数就加倍。拨片在上表示 1，在下表示 0。灯亮或灯灭都不会改变灯座上的数。')
  k.soft([1.14,.88,1.31],navy,[0,-.685,0],seat,.125)
  k.soft([.95,.59,.05],base,[0,-.7,.678],seat,.024)
  // Each printed weight stays on its own lever base, including both
  // characters of 16. Keep the original full-length printed strokes.
  const text=String(w)
  const weight=blocks(seat,finish.print,[...text].flatMap((n,j)=>[...digits[n]].map(bar=>{
   const [x,y,width,height]=bars[bar]
   return [width,height,.05,x+(j-(text.length-1)/2)*.75,y,0]
  })))
  weight.name='glyph-'+w
  weight.position.set(-.118,-.7,.703+.025*.39)
  weight.scale.setScalar(.39)
  studyPart(weight,'位权数字牌','从初始视角看，五块数字牌从左到右写着 16、8、4、2、1。'+sum)
  const track=k.soft([.177,.449,.04],shell,[.31,-.7,.722],seat,.019)
  const lever=k.soft([.157,.188,.098],on?gold:ice,[.31,-.7+(on?.116:-.116),.79],seat,.042)
  k.box([.099,.022,.007],base,[0,0,.049],lever)
  studyPart([track,lever],'开关拨片','看灯座数字右边的拨片。合拢后点一盏灯，只有它的拨片换位置。拨片上移就加上灯座的数，下移就减去这个数。')
  back(seat,-.685,-.655,.86,.59)
  k.mesh(collar,shell,undefined,node)
  for(const y of [-.069,.034])k.mesh(thread,finish.band,[0,y,0],node).rotation.x=-PI/2
  k.mesh(socket,navy,undefined,node)
  const globe=k.mesh(globeShape,finish.glass,[0,.72,0],node)
  globe.name=on?'lit':'dark'
  k.cyl(.105,.13,.207,finish.stem,[0,.3785,0],node)
  k.ball(.26,finish.bulb,[0,.72,0],node)
  if(on)k.glow([0,.72,.13],gold,1.95,node)
  const ring=pulse(k,node,.55,[0,.72,.28],finish.halo,i)
  ring.rotation.x=0
  studyPart(ring,'亮灭提示环','亮环标出要计入总和的灯，暗环表示这一位贡献零。光环大小在变，灯的亮灭状态没有变。')
  studyPart(digit(node,on,.72,finish.mark),'灯面数码',
   '灯亮写 1，灯暗写 0。从初始视角由左往右读，得到 '+bits.join('')+'。读的时候保留每个 0，让五个数字各自对准一盏灯。')
 }
 indexCases(k.root)
 k.label(bits.join(' ')+'  →  '+n,[0,1.35,0],yellow)
 k.label(step===2?'只加亮灯的位权':'点击任意灯',[2.71,-.63,.72],ice)
}
function logic(k,[a,b,g],step){
 k.grounded=true
 const out=output(a,b,g)
 k.view(step===2?-.19:.12,.19,1.03)
 const back=rearCovers(k),blocks=casework()
 const bezel=turned([[.414,.53],[.414,.559],[.39,.59],[.361,.59],[.361,.53]])
 const boot=turned([[.054,0],[.087,.024],[.087,.082],[.066,.101],[.066,.148],[.044,.16]])
 const terminal=(group,x,y,z,side,value)=>{
  const collar=k.mesh(boot,value?signal:dim,[x,y,z],group)
  collar.rotation.z=-side*PI/2
 }
 function signalPath(points,value,phase,line,point){
  signalCable(k,points,value&&signal,phase,line,point)
 }
 for(const [i,val] of [a,b].entries()){
  const y=(1-i*2)*.97,c=val?signal:dim
  const button=k.bind(k.group([-2.78,y,.16]),i,1-val)
  button.name='input-'+i
  const name=i?'B':'A'
  studyPart(button,'输入开关 '+name,'开关 '+name+(val?' 按下，输入 1。':' 弹起，输入 0。')+'合拢后单独切换它，另一开关保持原值，'+gates[g-1]+'门的输出将为 '+output(i?a:1-a,i?1-b:b,g)+'。')
  k.soft([1.53,1.25,.88],shell,[0,0,0],button,.18)
  back(button,0,-.44,1.16,.86)
  k.soft([1.34,1,.09],base,[0,0,.485],button,.043)
  k.mesh(bezel,shell,[.172,0,0],button).rotation.x=PI/2
  const travel=val?.09:.186
  const disk=k.cyl(.347,.352,travel,val?led(k,c):dim,[.172,0,.53+travel/2],button)
  disk.rotation.x=PI/2
  k.mesh(stationLetter(name,.335),k.basic(ice),[-.412,0,.53],button).name='glyph-'+name
  const face=.53+travel
  k.cyl(.307,.323,.014,disk.material,[.172,0,face+.007],button).rotation.x=PI/2
  write(k,button,val,[.172,0,face+.014+.45*.025],.45,val?base:ivory,blocks)
  terminal(button,.765,0,-.16,1,val)
  const port=i?-.52:.52
  const wire=[[-1.855,y,0],[-1.747,y,0],[-1.348,port,0],[-1.24,port,0]]
  const line=['输入线 '+name,'这条线路把 '+name+' 的逻辑值 '+val+' 送到逻辑门。'+(val?'亮点表示输入为真。':'暗线表示输入为假，仍要把这个零代入判断。')]
  signalPath(wire,val,i*.42,line,['输入信号点','光点从开关移向芯片，标出输入为 1 的路线。两路同时为 1 时，两条输入线上都有光点。'])
 }
 const chip=k.bind(k.group(),2,g%3+1)
 chip.name='gate-'+g
 studyPart(chip,'逻辑选择芯片','当前按'+gates[g-1]+'门的规则处理两个输入。背面的两条输入线和一条输出线也用亮暗标出各自的值。合拢后点芯片切换为'+gates[g%3]+'门，两个开关的值仍然不变。')
 k.soft([1.73,2.16,.91],navy,[0,0,0],chip,.17)
 k.soft([1.43,1.87,.096],base,[0,0,.503],chip,.046)
 const cover=back(chip,0,-.455,1.39,1.81)
 k.soft([.55,1.25,.044],navy,[0,0,-.061],cover,.008)
 const pins=new T.InstancedMesh(new T.BoxGeometry(.215,.11,.25),k.mat(shell),14)
 for(const i of range(14))pins.setMatrixAt(i,new T.Matrix4().makeTranslation(i<7?-.9725:.9725,(i%7-3)*.26,0))
 chip.add(pins)
 // The flat on the octagonal pad takes the full end of a square trace.
 const stop=.594-.057*cos(PI/8),r=.014*Math.SQRT2
 const trace=new T.CylinderGeometry(r,r,stop-.275,4,1,false,PI/4)
 const pad=new T.CylinderGeometry(.057,.057,.044,8,1,false,PI/8)
 for(const [side,y,value] of [[-1,.52,a],[-1,-.52,b],[1,0,out]]){
  terminal(chip,side*1.08,y,0,side,value)
  const ink=value?signal:dim
  k.mesh(trace,ink,[side*(.275+stop)/2,y,-.061],cover).rotation.z=PI/2
  k.mesh(pad,ink,[side*.594,y,-.061],cover).rotation.x=PI/2
 }
 for(const i of [1,2,3]){
  const selected=g===i
  const rule=['两个输入都为 1 才输出 1','至少一个输入为 1 就输出 1','两个输入不同才输出 1'][i-1]
  studyPart([
   k.soft([1.18,.43,.1],selected?led(k,lilac):navy,[0,1.16-.58*i,.601],chip,.042),
   write(k,chip,i,[0,1.16-.58*i,.651+.26*.025],.26,selected?base:ice,blocks)
  ],gates[i-1]+'门档位',rule+'。'+(selected?'这一档已选中，输出为 ':'若切换到这一档，输出将为 ')+output(a,b,i)+'。')
 }
 const wire=[[1.24,0,0],[1.53,0,0],[1.82,0,0]]
 const result=['输出信号线','逻辑门把两个输入合成一个结果。现在输出 '+out+'，'+(out?'信号线亮起，右侧的灯也亮起。':'信号线变暗，右侧的灯不亮。')]
 signalPath(wire,out,.36,result,['输出信号点','光点从芯片移向右侧，表示判断结果为 1。光点反复经过并不代表输出反复切换。'])
 const disk=k.group([2.76,0,0])
 disk.name='output-'+out
 studyPart(disk,'逻辑输出灯','输入 A 为 '+a+'，输入 B 为 '+b+'。经过'+gates[g-1]+'门判断，灯面显示 '+out+'，表示结果为'+(out?'真。':'假。'))
 const lip=Math.sqrt(.786**2-.738**2)
 const socket=turned([[.044,-.94],[.081,-.94],[.081,-.88],[.159,-.851],[.159,-.814],[lip,-.774],[lip,-.738],[.136,-.738]])
 k.mesh(socket,out?signal:dim,undefined,disk).rotation.z=-PI/2
 const lens=new T.SphereGeometry(.786,40,24,0,tau,0,Math.acos(-.738/.786))
 k.mesh(lens,k.mat(out?mint:ice,.16),undefined,disk).rotation.z=-PI/2
 // Cut a land in the luminous core and continue the lamp socket inside
 // the glass. Both seams use the same forty meridians as the lens.
 const stem=turned([[.136,-.738],[.136,-.692],[.101,-.669],[.101,-.582],[Math.sqrt(.57**2-.55**2),-.55]])
 k.mesh(stem,shell,undefined,disk).rotation.z=-PI/2
 const bulb=new T.SphereGeometry(.57,40,22,0,tau,0,Math.acos(-.55/.57))
 k.mesh(bulb,out?led(k,signal,.5):navy,undefined,disk).rotation.z=-PI/2
 if(out)k.glow([0,0,.56],mint,1.87,disk)
 const ring=pulse(k,disk,.805,[0,0,.33],out?signal:dim)
 ring.rotation.x=0
 lensDigits(k,.786,.61)(disk,out,0,k.mat(out?base:ice))
 k.label(gates[g-1]+'门 · 点击切换',[0,1.12,.06],lilac)
 k.label('输出 '+out,[2.79,.66,.12],out?signal:ice)
 if(step===0)k.label('点击输入',[-2.8,1.49,.43],mint)
 indexCases(k.root)
}
function stack(k,[popped],step){
 k.grounded=true
 k.view(step===1?.22:-.1,.18,1.04)
 const count=contents(popped).length
 const x=-2.1
 const blocks=casework(),trim=k.mat(navy),dark=k.mat(base)
 const tray=studyPart(plinth(k,x,-1.57,2.31,1.94),'栈底托台',
  count?'托台上的积木还在栈里。起初有 5 块，已经取走 '+popped+' 块，现在还剩 '+count+' 块。':'五块积木都已取走。空栈没有栈顶元素，不能继续取出。')
 const record=studyPart(plinth(k,1.43,-1.57,4.5,1.47,lilac),'出栈记录台',
  popped?'按取出时间从左向右摆，已取出的 '+popped+' 块不再计入栈内。':'还没有积木出栈。第一次取出的积木将放在记录台的最左边。')
 blocks(tray,dark,[[1.45,.058,1.02,0,.194,0]]).name='stack-seat'
 blocks(record,trim,range(5).map(i=>[.712,.058,.85,(i-2)*.842,.194,0])).name='record-seats'
 blocks(record,k.basic(lilac),range(5).map(i=>[.42,.011,.042,(i-2)*.842,.1705,-.507]))
 const shoe=new T.CylinderGeometry(.089,.095,.015,20),ferrule=new T.CylinderGeometry(.043,.069,.045,16)
 // The stack must fit through the mouth at the full width between the
 // uprights. Flare each retaining cap outwards below its equator, leaving
 // the inboard tangent flush with the post. Both share a 32-sided seam.
 const r=.064,rim=.109,neck=1.84-Math.sqrt(rim**2-r**2)
 const post=new T.CylinderGeometry(r,r,neck+1.39,32)
 const cap=new T.SphereGeometry(rim,32,22,PI/2,tau,0,PI-Math.asin(r/rim))
 const points=cap.attributes.position,finish=k.basic(ice),guide=k.basic(ice,.7)
 for(let i=0;i<points.count;i++){
  const offset=points.getY(i)<0?Math.hypot(points.getX(i),points.getZ(i))-r:rim-r
  points.setX(i,points.getX(i)+offset)
 }
 cap.computeVertexNormals()
 for(const dir of [-1,1]){
  const px=x+dir*.969
  const foot=k.mesh(shoe,trim,[px,-1.3975,-.45])
  const sleeve=k.mesh(ferrule,trim,[x+dir*.984,-1.3825,.28])
  const upright=k.mesh(post,shell,[px,(neck-1.39)/2,-.45])
  const head=k.mesh(cap,finish,[px,1.84,-.45])
  if(dir<0)head.rotation.y=PI
  studyPart([
   foot,sleeve,upright,head,
   k.rod([x+dir*.984,-1.36,.28],[x+dir*.984,1.72,.28],.017,guide)
  ],'栈口导轨','两侧导轨把积木限制成一列。入栈和出栈都从上端进行，不能从中间抽走一块。')
 }
 for(let i=1;i<=5;i++){
  const here=i<=count,top=i===count
  const y=here?-1.088+.59*(i-1):-.965
  const g=k.group([here?x:1.43+(3-i)*.842,y,0])
  g.name=(here?'inside-':'removed-')+i
  // The shallower stacked blocks need a smaller bevel to support all
  // four corners of the number plate on the flat part of the face.
  k.soft([here?1.73:.73,here?.518:.764,here?1.29:.87],led(k,palette[i-1],.09),[0,0,0],g,here?.072:.102)
  const front=here?.645:.435,size=here?.31:.375
  if(here&&i>1)blocks(g,trim,[-1,1].map(s=>[.275,.072,.946,s*.55,-.295,0])).name='stack-feet'
  // Reverse-side tactile marks preserve the identity of a block off the stack.
  blocks(g,dark,range(i).map(j=>[.052,.181,.019,(j-(i-1)/2)*.101,0,-front-.0095]))
  k.soft([here?.78:.49,here?.41:.61,.055],base,[0,0,front+.0275],g)
  write(k,g,i,[0,0,front+.055+size*.025],size,ivory,blocks)
  if(top){
   studyPart(g,'栈顶 '+i+' 号','最后放入且尚未取出的积木是 '+i+' 号。合拢后点它，'+(i===1?'取出这一块，栈就空了。':(i-1)+' 号就会成为新栈顶。'))
   k.bind(g,0,popped+1)
   const halo=studyPart(pulse(k,g,.8,[0,.296,0],yellow),'栈顶提示环','金环标出唯一能直接取出的积木。每少一块，栈顶就向下移动一层。')
   // A horizontal torus uses its local Y axis for front-to-back depth.
   halo.scale.y=.73
   k.tick(()=>{halo.scale.y=.73*halo.scale.x})
  }else if(here){
   studyPart(g,'栈内 '+i+' 号',i+' 号上方还压着 '+(count-i)+' 块。必须先把这些后来放入的积木全部取走，才能取它。')
  }else if(i===count+1){
   studyPart(g,'刚取出的 '+i+' 号',i+' 号是第 '+popped+' 次取出的积木。合拢后点它可退回上一步，让它重新位于栈顶。')
   k.bind(g,0,popped-1)
  }else{
   studyPart(g,'第 '+(6-i)+' 次取出',i+' 号排在出栈记录的第 '+(6-i)+' 位。对照入栈编号，越晚放入的积木越早被取出。')
  }
 }
 if(count){
  const tip=k.arrow([x,-.57+.59*(count-1),0],[x,-.12+.59*(count-1),0],gold,.044)
  studyPart(tip,'出栈方向','箭头从栈顶指向上方。它只提示下一块从哪里取出，上下浮动不会改变栈里的块数。')
  k.tick(t=>tip.position.y=.07*sin(t*tau*2))
 }
 // This arrow marks order, not another move in the operation history.
 studyPart(k.arrow([-.45,-.21,0],[3.42,-.21,0],lilac,.022),'记录次序箭头','从箭尾向箭头读取出记录。最先取出的在左边，新取出的接在已有记录的右边。')
 const cue=studyPart(k.ball(.067,k.basic(yellow),[-.45,-.21,.148]),'记录引导点','光点从左向右扫过记录台，帮助按先后顺序读编号。每扫一遍，出栈次数仍然不变。')
 k.tick(t=>cue.position.x=-.45+3.77*t)
 k.label(count?'栈顶 '+count+' · 点击取出':'空栈',[x,-1.09+.59*Math.max(0,count-1),.71],yellow)
 k.label('取出记录 · '+popped+' 块',[1.41,-.22,.07],lilac)
 if(popped&&step>1)k.label('点最后一块可回退',[1.43+(2-count)*.842,-.946,.49],ice)
 indexCases(k.root)
}
function bubble(k,[n],step){
 k.grounded=true
 const {row,next,fixed}=bubbleState(n)
 const blocks=casework(),trim=k.mat(navy),liner=k.mat(base)
 k.view(step===2?-.18:.156,.22,1.01)
 studyPart(plinth(k,0,-1.66,7.41,1.98),'排序队列台','从初始视角的左边读到右边。完成 '+n+' 次比较后，五座塔的高度依次为 '+row.join('、')+'。')
 for(const [i,num] of row.entries()){
  const focus=next!==null&&(i===next||i===next+1)
  const done=i>=row.length-fixed
  const x=(i-2)*1.42,c=focus?gold:done?signal:dim
  const g=k.group([x,-1.49,0]);g.name='tower-'+num
  studyPart(g,'高度 '+num+' 的塔','每层表示一个单位，塔顶数字是 '+num+'。它现在排在第 '+(i+1)+' 位，'+
   (done?'这一位置已经确定。':focus?'下一步要和旁边的塔比较。':'这一位置还没有被确认为最终位置。'))
  if(focus)k.bind(g,0,n+1)
  const pad=k.soft([1.32,.19,1.48],led(k,c),[0,.103,0],g)
  if(focus)studyPart(pad,'待比较底灯','金灯亮在第 '+(next+1)+' 和第 '+(next+2)+' 个位置。合拢后点其中任意一座塔就能完成下一次比较。')
  else if(done)studyPart(pad,'已确定底灯','已有 '+fixed+' 个位置确定。'+(next===null?'计划的十次比较已经结束，所有塔都按从矮到高排好。':'每轮把未确定部分的最高塔送到右端，下一轮跳过青灯所在的位置。'))
  else studyPart(pad,'未确定底灯','暗灯所在的位置尚未确定，也不在下一对比较对象中。即使暂时顺序正确，之后仍可能参与比较。')
  const color=led(k,palette[num-1],.13),line=k.basic(whiteTint(palette[num-1]))
  blocks(g,liner,[ [1.11,.013,1.24,0,.0015,0],[.874,.0465,.935,0,.22125,0],
   ...range(num-1).map(j=>[.862,.044,.935,0,.7775+j*.555,0])
  ]).name='tower-seats'
  for(let j=0;j<num;j++){
   const unit=k.soft([1.083,.511,1.15],color,[0,.5+j*.555,0],g,.083)
   unit.name='unit'
   const strips=[[.665,.032,.01,0,-.128,-.58]]
   if(j<num-1)strips.push([.665,.032,.01,0,-.128,.58])
   blocks(unit,line,strips)
  }
  const y=.5+(num-1)*.555
  blocks(g,trim,range(num).map(j=>[.068,.186,.021,(j-(num-1)/2)*.144,y+.027,-.5855]))
  k.soft([.74,.417,.075],base,[0,y,.6125],g)
  write(k,g,num,[0,y,.65675],.27,ivory,blocks)
 }
 if(next!==null){
  const x=(next-2)*1.42,y=1.995
  const brace=k.group([x,y,.05])
  studyPart(brace,'相邻比较指针','两个箭头分别指向 '+row[next]+' 和 '+row[next+1]+'。'+
   (row[next]>row[next+1]?'左塔更高，下一步交换两塔，比较和交换次数都加一。':'左塔较矮，下一步只增加比较次数，不交换两塔。'))
  // Match the cross-sections at both bends. Trim only the straight
  // shanks so the arrowheads keep their height and position.
  const bend=.088,r=.029,elbow=new T.TorusGeometry(bend,r,12,16,PI/2)
  k.rod([bend,0,0],[1.42-bend,0,0],r,gold,brace)
  for(const dx of [0,1.42]){
   const shaft=k.arrow([dx,0,0],[dx,-.34,0],gold,r,brace).children[0]
   shaft.scale.y=1-bend/shaft.geometry.parameters.height
   shaft.position.y-=bend/2
   const turn=k.mesh(elbow,gold,[dx?dx-bend:bend,-bend,0],brace)
   if(!dx)turn.rotation.y=PI
  }
  k.tick(t=>brace.position.y=y+.047*sin(t*tau*2))
  k.label(row[next]>row[next+1]?'下一次 · 交换':'下一次 · 不交换',[x+.7,y,0],gold)
 }else{
  const light=studyPart(k.ball(.099,k.basic(signal),[-2.84,1.68,0]),'排序完成灯','光点从最矮的塔扫到最高的塔，提示整排已经有序。这次扫过不再增加比较次数。')
  k.tick(t=>light.position.x=-2.84+5.68*t)
  k.label('全部排好',[0,1.57,0],signal)
 }
 k.label('比较 '+n+' 次',[0,-1.46,.84],ice)
}
function whiteTint(c){return new T.Color(c).lerp(new T.Color(0xffffff),.44)}
// A single raised outline per station avoids overlapping strokes at the
// joins. The same solid is used as the reverse reading plate.
const initials={
 A:[[[-4,-5],[-.6,5],[.6,5],[4,-5],[2.65,-5],[1.74,-2],[-1.74,-2],[-2.65,-5]],
    [[-1.36,-.8],[0,3.3],[1.36,-.8]]],
 B:[[[-3.2,-5],[-3.2,5],[1.6,5],[3.2,3.4],[3.2,1.3],[2,0],[3.2,-1.3],[3.2,-3.4],[1.6,-5]],
    [[-2,.6],[1,.6],[2,1.6],[2,3],[1.2,3.8],[-2,3.8]],
    [[-2,-3.8],[1.2,-3.8],[2,-3],[2,-1.6],[1,-.6],[-2,-.6]]],
 C:[[[3,3.4],[1.4,5],[-1.6,5],[-3.2,3.4],[-3.2,-3.4],[-1.6,-5],[1.4,-5],[3,-3.4],
     [2.15,-2.55],[.9,-3.8],[-1.1,-3.8],[-2,-2.9],[-2,2.9],[-1.1,3.8],[.9,3.8],[2.15,2.55]]],
 D:[[[-3,-5],[-3,5],[.6,5],[3.2,2.4],[3.2,-2.4],[.6,-5]],
    [[-1.8,-3.8],[.1,-3.8],[2,-1.9],[2,1.9],[.1,3.8],[-1.8,3.8]]]
}
function stationLetter(id,size){
 const [outline,...holes]=initials[id].map(loop=>loop.map(([x,y])=>new T.Vector2(x*size/10,y*size/10)))
 const face=new T.Shape(outline)
 face.holes=holes.map(loop=>new T.Path(loop))
 return new T.ExtrudeGeometry(face,{bevelEnabled:false,depth:.028})
}
// The outline is convex (circular arcs joined by chords). Index its two
// faces as fans, keeping separate vertices at each sharp edge of the rim.
function tokenHousing(outline){
 const xyz=[],index=[],n=outline.length
 for(const z of [0,.46])for(const [x,y] of outline)xyz.push(x,y,z)
 for(let i=0;i<n;i++){
  const j=(i+1)%n,a=outline[i],b=outline[j],p=xyz.length/3
  if(i&&j)index.push(0,j,i,n,n+i,n+j)
  xyz.push(...a,0,...b,0,...b,.46,...a,.46)
  index.push(p,p+1,p+2,p,p+2,p+3)
 }
 const body=new T.BufferGeometry()
 body.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 body.setIndex(index)
 body.computeVertexNormals()
 return body
}
// Upright tokens have flat lands where the sloping links plug in. Build the
// rim between consecutive lands so even an oblique plug seats on a full face.
function graphParts(k){
 const blocks=casework(),sockets=new Map(),sizes=new Map(),inks=new Map()
 const matrix=new T.Matrix4()
 const direction=(a,b)=>new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
 const radius=r=>r*1.14,land=r=>Math.sqrt(radius(r)**2-.124**2)
 function port(a,b,r){
  const dir=direction(a,b),normal=new T.Vector3(dir.x,dir.y,0).normalize()
  const seat=new T.Vector3(...a).addScaledVector(dir,land(r)/dir.dot(normal))
  const end=seat.clone().addScaledVector(dir,.12)
  return {dir,normal,seat,end}
 }
 function plug(parent,p){
  // A straight cut faces the rod, a mitred cut faces the vertical housing.
  const key=p.dir.z.toFixed(8)
  if(!sockets.has(key)){
   const g=new T.CylinderGeometry(.076,.104,.12,20)
   const points=g.attributes.position,slope=p.dir.z/Math.hypot(p.dir.x,p.dir.y)
   for(let i=0;i<points.count;i++)if(points.getY(i)<0)points.setY(i,-.06-points.getZ(i)*slope)
   g.computeVertexNormals()
   sockets.set(key,g)
  }
  const x=new T.Vector3(-p.normal.y,p.normal.x,0)
  const joint=k.mesh(sockets.get(key),dim,p.seat.clone().lerp(p.end,.5),parent)
  joint.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,p.dir,x.clone().cross(p.dir)))
  joint.name='socket'
  return joint
 }
 function token(id,pos,c,r,links){
  const g=k.group(pos);g.name='node-'+id
  const angles=links.map(b=>Math.atan2(b[1]-pos[1],b[0]-pos[0])).sort((a,b)=>a-b)
  const contour=[],half=Math.acos(land(r)/radius(r))
  for(let j=0;j<angles.length;j++){
   const start=angles[j]+half,stop=(angles[j+1]??angles[0]+tau)-half
   const segments=Math.ceil((stop-start)*48/tau)
   for(let i=0;i<=segments;i++){
    const th=start+(stop-start)*i/segments
    contour.push([radius(r)*cos(th),radius(r)*sin(th)])
   }
  }
  k.mesh(tokenHousing(contour),shell,[0,0,-.23],g).name='housing'
  if(!sizes.has(r)){
   const panel=new T.CylinderGeometry(r*.99,r*1.04,.063,64)
   // Both panels are rigidly seated against the housing even in inspection.
   // Their full back caps fit inside the narrowest land, so keep the side
   // and front groups only. Keep the front normals and all 64 segments.
   const count=panel.groups.pop().start,indices=panel.index.array.slice(0,count)
   const length=Math.max(...indices)+1
   panel.setIndex(new T.BufferAttribute(indices,1))
   for(const [name,attr] of Object.entries(panel.attributes)){
    panel.setAttribute(name,new T.BufferAttribute(attr.array.slice(0,length*attr.itemSize),attr.itemSize))
   }
   // The full annular foot rests on the face. A round tube sampled with
   // ten sides missed the plane entirely on both sides of every token.
   const profile=[[-.022,0],[.022,0],[.024,.018],[.017,.036],[.008,.044],
    [-.008,.044],[-.017,.036],[-.024,.018],[-.022,0]]
   const bead=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(r*.882+x,y)),64)
   sizes.set(r,{panel,bead})
  }
  if(!inks.has(c))inks.set(c,k.basic(c))
  const rim=inks.get(c),size=r*1.06,letter=initials[id]&&stationLetter(id,size)
  const {panel,bead}=sizes.get(r)
  const rims=new T.InstancedMesh(bead,rim,2)
  rims.name='face-rims'
  for(const side of [1,-1]){
   rims.setMatrixAt(side>0?0:1,matrix.makeRotationX(side*PI/2).setPosition(0,0,side*.293))
   const face=k.group([0,0,side*.23],g)
   face.name=side>0?'obverse':'reverse'
   if(side<0)face.rotation.y=PI
   k.mesh(panel,base,[0,0,.0315],face).rotation.x=PI/2
   if(letter)k.mesh(letter,rim,[0,0,.063],face).name='glyph-'+id
   else write(k,face,id,[id===1?-.24*size:0,0,.063+size*.025],size,rim,blocks)
  }
  g.add(rims)
  return g
 }
 function caption(node,text,color,r,dx,dy){
  // Lead from the rim, leaving the letter or digit readable on either side.
  const label=k.label(text,[dx*r*.882,dy*r*.882,.337],color,node)
  label.reading=[-1,1].flatMap(u=>[-1,1].flatMap(v=>[-1,1].map(s=>
   new T.Vector3(u*r*.45,v*r*.59,s*.323))))
 }
 return {port,plug,token,caption}
}
function tree(k,[mode,j],step){
 k.view(step===1?-.17:.095,.125,1.02)
 const row=traversal(mode),selected=row[j-1],nodes=[]
 const {port,plug,token,caption}=graphParts(k),links=range(8).map(()=>[])
 const pos=[null,[0,1.58,-.37],[-1.89,.04,-.06],[1.89,.04,-.06],[-2.98,-1.48,.4],[-.83,-1.48,.4],[.83,-1.48,.4],[2.98,-1.48,.4]]
 for(let i=2;i<=7;i++){
  const parent=Math.floor(i/2),a=pos[i],b=pos[parent]
  links[i].push(b);links[parent].push(a)
  const branch=k.group()
  branch.name='branch-'+i
  const lower=port(a,b,.42),upper=port(b,a,.42)
  k.rod(lower.end,upper.end,.062,shell,branch)
  studyPart(plug(branch,lower),'孩子端接头','每个接头都贴在孩子节点朝向父节点的一侧。除根节点外，每个节点都只有一个父节点。')
  studyPart(plug(branch,upper),'父节点端接头','从每对接头向下看，左、右各连一个孩子。叶节点下方没有这样的接头。')
  const side=i%2?'右':'左'
  studyPart(branch,parent+' 号的'+side+'支','从初始视角看，'+i+' 号是 '+parent+' 号的'+side+'孩子。'+
   (i%2?'访问右子树前要先走完左子树。':'三种遍历中，左子树都排在右子树前面。'))
 }
 const next=row[j]??row[0]
 for(let i=1;i<=7;i++){
  const rank=row.indexOf(i)+1,active=rank===j
  const node=token(i,pos[i],active?gold:rank<j?mint:'#95aed4',.42,links[i])
  const role=i===1?'它是整棵树的根节点':i<4?'它是子树的根，左右孩子依次是 '+(2*i)+' 和 '+(2*i+1):'它是 '+Math.floor(i/2)+' 号的'+(i%2?'右':'左')+'孩子，下面不再分叉'
  const status=active?'现在正访问它。':rank<j?'已经访问过它。':'还没有访问它。'
  studyPart(node,(i===1?'根节点':i<4?'子树根':'叶节点')+' '+i,
   role+'。按'+names[mode-1]+'遍历，它排第 '+rank+'。'+status)
  studyPart(node.getObjectByName('face-rims'),active?'当前节点金边':rank<j?'已访问青边':'待访问蓝边',
   active?'金边标出当前节点。正反两面的金边对应同一次访问。':rank<j?
    '青边标出已经走过的节点。当前节点之前一共访问了 '+(j-1)+' 个节点。':
    '蓝边标出还没轮到的节点。接下来还有 '+(7-j)+' 个节点要访问。')
  k.bind(node,1,rank)
  if(active){
   const ring=pulse(k,node,.586,[0,0,.39],yellow)
   ring.rotation.x=0
   ring.name='visit-ring'
   studyPart(ring,'当前访问环','金环圈住第 '+j+' 个访问的 '+i+' 号节点。'+
    (j<7?'下一站是 '+row[j]+' 号。合拢后点节点可跳到对应的访问位置。':'本次遍历结束，重新开始时先访问 '+row[0]+' 号。'))
  }
  nodes[i]=node
 }
 function mark(i,title,c){
  caption(nodes[i],title,c,.42,i===2?-1:i===3?1:0,i===1?1:i>=4?-1:0)
 }
 mark(selected,names[mode-1]+' · 第 '+j+' 个',gold)
 mark(next,j<7?'下一站 '+next:'起点 '+next,ice)
}
function shortest(k,[x,y],step){
 k.view(step===1?-.12:.1,.02,1.015)
 const pos={A:[-3.12,0,.14],B:[0,1.58,-.34],C:[0,-1.58,.22],D:[3.12,0,.14]}
 const {port,plug,token,caption}=graphParts(k),links={A:[],B:[],C:[],D:[]}
 const {cost,best}=routes(x,y)
 const edges=[['AB',2],['BD',4],['AC',y,1,7],['CD',2],['BC',x,0,6]]
 for(const [edge,minutes,index,max] of edges){
  const [a,b]=[...edge].map(name=>pos[name])
  links[edge[0]].push(b);links[edge[1]].push(a)
  const pass=best.some(r=>r.includes(edge)),c=pass?signal:'#7f9dca'
  const g=k.group();g.name='edge-'+edge
  const path=edge[0]+' → '+edge[1]
  studyPart(g,path+' 路段','从 '+edge[0]+' 到 '+edge[1]+' 单向通行需 '+minutes+' 分钟。'+
   (pass?'最短路线 '+best.filter(r=>r.includes(edge)).join('、')+' 经过这里。':'目前没有最短路线经过这里，不能沿箭头反向走。'))
  const source=port(a,b,.413),target=port(b,a,.413)
  const {dir}=source,mid=source.end.clone().lerp(target.end,.5)
  const side=new T.Vector3(-dir.y,dir.x,0).normalize()
  const front=dir.clone().cross(side)
  // Split the shaft at the bracket. Minutes face outward and stay clear
  // of both the arrowhead and the entire travelling highlight.
  const arrow=k.group([0,0,0],g),neck=target.end.clone().addScaledVector(dir,-.306)
  k.rod(mid.clone().addScaledVector(dir,.08),neck,.051,c,arrow)
  const tip=k.cyl(.033,.133,.306,c,neck.clone().lerp(target.end,.5),arrow)
  tip.quaternion.copy(arrow.children[0].quaternion)
  studyPart(tip,'通行方向箭头','箭头的窄端指向下一站。先沿箭头找出可走的路，再把沿途计时牌上的分钟数相加。')
  k.rod(source.end,mid.clone().addScaledVector(dir,-.08),.051,c,g)
  studyPart([plug(g,source),plug(g,target)],'路段接头','每条路的两个接头分别落在相邻两站的侧面。接头固定连线，路的方向由箭头标出。')
  const hub=k.soft([.16,.16,.16],shell,mid,g,.019)
  hub.name='bracket'
  hub.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side,dir,front.clone().negate()))
  if(edge==='AC'||edge==='CD')side.negate()
  const plate=mid.clone().addScaledVector(side,.65).toArray()
  const foot=port(plate,mid.toArray(),.298)
  const stem=k.rod(mid.clone().addScaledVector(side,.08),foot.end,.05,dim,g)
  stem.name='stem'
  studyPart([hub,stem,plug(g,foot)],'计时牌支架','从计时牌沿短支架找到对应路段。支架上没有箭头，读路线时不用沿支架走。')
  if(pass){
   const dot=studyPart(k.ball(.078,k.basic(whiteTint(signal)),a,g),'最短路光点',
    '光点沿最短路线所用的各条边同时移动，提示通行方向。行程用时要看数字牌，不能按光点速度估算。')
   dot.name='light-'+edge
   const start=source.end.clone().addScaledVector(dir,.11).addScaledVector(front,.23)
   const finish=target.end.clone().addScaledVector(dir,-.11).addScaledVector(front,.23)
   dot.position.copy(start)
   k.tick(t=>dot.position.lerpVectors(start,finish,t))
  }
  const label=token(minutes,plate,index===undefined?ivory:gold,.298,[mid.toArray()])
  label.name='cost-'+edge
  studyPart(label,path+' 计时牌',index===undefined?
   '这段路固定用时 '+minutes+' 分钟。把沿途各段的分钟数相加，才能比较路线的总用时。':
   '这段路现在用时 '+minutes+' 分钟。合拢后点金色数字可改到 '+(minutes%max+1)+' 分钟，再比较所有经过它的路线。')
  if(index!==undefined){
   k.bind(label,index,minutes%max+1)
   studyPart(label.getObjectByName('face-rims'),'可调计时牌金边',
    '金边圈出可以调节的两块计时牌。合拢后点其中一块，只改变对应路段的用时。')
  }
 }
 const stations={
  A:['出发站 A','第一步可以去 B 或 C。分别列出这两种走法，再检查后面还能转向哪里。'],
  B:['分岔站 B','从 A 到这里先用 2 分钟。接着可以直接去 D，也可以再用 '+x+' 分钟到 C 后转向 D。'],
  C:['汇合站 C','从 A 直达这里需 '+y+' 分钟，经 B 到这里需 '+(2+x)+' 分钟。两种走法最后都要再用 2 分钟到 D。'],
  D:['终点站 D','三条路线都到这里结束。最少用时 '+cost+' 分钟，共有 '+best.length+' 条路线达到这个用时。']
 }
 for(const [id,p] of Object.entries(pos)){
  const node=studyPart(token(id,p,['A','D'].includes(id)?ivory:ice,.413,links[id]),...stations[id])
  if(id==='A')caption(node,'A · 出发',ice,.413,-1,0)
  if(id==='D')caption(node,'D · '+cost+' 分钟',signal,.413,1,0)
 }
 if(step===0)caption(k.root.getObjectByName('cost-BC'),'点击金色数字改用时',yellow,.298,1,0)
 indexCases(k.root)
}
function growth(k,[n],step){
 k.grounded=true
 k.view(step===1?.07:.34,step===1?.72:.477,.998)
 const counts=work(n),w=2.08,size=w/n
 const batch=casework(),trim=k.mat(dim),liner=k.mat(base),tile=size*.92
 const geo=new T.BoxGeometry(tile,tile,tile),tiles=k.mat('#ffffff',1,.17,.28)
 const floor=-1.06,travel=w-.048,shoeLength=.092
 const end=(travel+shoeLength)/2,stopLength=1.085-end
 for(const [i,count] of counts.entries()){
  const x=(i-1)*2.64,c=[gold,mint,lilac][i]
  const deck=k.group([x,floor,0])
  deck.name='deck-'+(i+1)
  studyPart(deck,['单行计数台','方阵计数台','立方计数台'][i],[
   '一行中每个位置对应一次迭代。每层次数从 '+n+' 变为 '+n*2+' 时，这一行的操作数也翻倍。',
   '外层选行，内层选列。两个方向的格数都翻倍时，方阵里的基本操作数变成原来的四倍。',
   '三个下标分别确定层、行和列。每个方向的格数都翻倍时，基本操作数变成原来的八倍。'
  ][i])
  k.soft([2.39,.226,2.43],navy,[0,-.187,0],deck,.045)
  k.soft([2.33,.074,2.33],shell,[0,-.037,0],deck,.016)
  // One mark aligns with each column, from either side of the platform.
  const ink=k.basic(c)
  const scale=batch(deck,ink,range(n).flatMap(j=>[-1,1].map(s=>[size*.62,.038,.012,size*(j-(n-1)/2),-.182,1.221*s])))
  scale.name='column-scale'
  studyPart(scale,'列数刻度','沿任一计数台的前沿数短线，'+n+' 条线各对准一列。背面标的是同一组列，所以每行有 '+n+' 格，前后两排刻度只数一排。')
  const blocks=new T.InstancedMesh(geo,tiles,count)
  blocks.name='loop-'+(i+1)
  const m=new T.Matrix4(),joints=[]
  for(let j=0;j<count;j++){
   const col=j%n,row=Math.floor(j/n)%n,level=Math.floor(j/(n*n))
   const px=x+size*(col-(n-1)/2),py=floor+size*level,pz=i?size*(row-(n-1)/2):0
   m.makeTranslation(px,py+tile/2,pz)
   if(level)joints.push([size*.59,size-tile,size*.59,px,py-(size-tile)/2,pz])
   blocks.setMatrixAt(j,m)
   blocks.setColorAt(j,new T.Color(c).multiplyScalar(.75+.24*((col+row+level)%2)))
  }
  if(joints.length){
   const supports=batch(blocks,liner,joints)
   supports.name='interlayer'
   studyPart(supports,'层间支点','从侧面看，深色支点连接上下相邻的方块。'+(n-1)+' 道层间空隙分出 '+n+' 层方块，统计操作次数时只数彩色方块。')
  }
  k.root.add(blocks)
  const top=floor+(i===2?w-size:0)+tile
  k.label(['n','n²','n³'][i]+' = '+count,[x,top+.16,0],c)
  // The bridge runs on the same pair of guides at all n. Its crossbar
  // clears the top layer and both shoes stay on their rails at the stops.
  const span=i?1.102:tile/2+.09
  const sides=[-span,span]
  const rails=batch(deck,trim,sides.map(dx=>[.072,.035,2.17,dx,.0175,0]))
  rails.name='rails'
  studyPart(rails,i?'纵向扫描导轨':'横向扫描导轨',i?
   '俯视方阵台和立方台，支架沿导轨从后向前移动，每次越过一整行。':
   '俯视单行台，两条导轨夹住这一排方块。支架沿导轨从左向右逐格移动。')
  // The inner faces of the stops meet the leading edges of both shoes
  // exactly at the two limits. Keep the full scan distance for every n.
  const stops=batch(deck,ink,sides.flatMap(dx=>[-1,1].map(s=>[
   .072,.05,stopLength,dx,.06,s*(end+stopLength/2)
  ])))
  stops.name='rail-stops'
  studyPart(stops,'导轨限位块','每条导轨两端各有一块限位块。无论一行放几个方块，滑座都在这两端之间移动。')
  const scan=k.group([x,top+.075,0])
  scan.name='scan-'+(i+1)
  if(!i)rails.rotation.y=stops.rotation.y=scan.rotation.y=PI/2
  const height=top+.075-floor
  const runners=batch(scan,trim,sides.flatMap(dx=>[
   [.068,.036,shoeLength,dx,.053-height,0],[.038,height-.091,.036,dx,-(height-.051)/2,0]
  ]))
  runners.name='runners'
  studyPart(runners,'扫描支架','两侧滑座带着立柱同步移动。支架的行程固定，n 越大，沿途的格子越密。比较操作次数要数格子，不能用扫描时长推算。')
  // Separate skirts guide each shoe laterally with a .003 running gap
  // at the rail. Their shorter noses clear the end stops on both sides.
  const guides=batch(scan,liner,sides.flatMap(dx=>[-1,1].flatMap(s=>[
   [.017,.031,.078,dx+s*.0425,.0505-height,0],
   [.012,.024,.078,dx+s*.045,.023-height,0]
  ])))
  guides.name='shoe-guides'
  studyPart(guides,'滑座导向片','从端面看，每对导向片分列在导轨两侧，随滑座一起移动。看横梁经过哪一行，就能找到正在扫描的位置。')
  k.box([2*span+.051,.04,.046],ink,[0,0,0],scan).name='scan-line'
  studyPart(scan,['单行扫描标记','方阵扫描标记','顶层扫描标记'][i],[
   '短线从一端移到另一端，依次扫过一行的 '+n+' 个位置。每个位置都代表一次基本操作。',
   '长线横跨 '+n+' 列，扫过 '+n+' 行。把行数和列数相乘，得到完整方阵中的 '+count+' 次操作。',
   '长线只扫过立方体的顶层。这一层有 '+n*n+' 格，下面还叠着 '+(n-1)+' 层，所以要按 '+n+' 层计数。'
  ][i])
  studyPart(blocks,['一层循环','两层循环','三层循环'][i],[
   '从左往右看，一个下标就能确定方块的位置。下标从 1 依次取到 '+n+'，每个位置执行一次基本操作，共 '+count+' 次。',
   '内层循环依次访问一行中的 '+n+' 格。外层每换一行就重复这一过程，遍历全部 '+n+' 行共执行 '+n+' × '+n+' = '+count+' 次基本操作。',
   '从上方看，每层有 '+n*n+' 格。最外层每取一个新下标就重复整层的操作，累计 '+n*n+' × '+n+' = '+count+' 次。'
  ][i])
  scan.visible=step===i||step===3
  const slide=t=>{scan.position[i?'z':'x']=(i?0:x)+travel*(t-.5)}
  slide(0)
  k.tick(slide)
  k.bind(blocks,0,n===10?2:n+1)
 }
 indexCases(k.root)
}
export const computingModels={pixel,binary,logic,stack,bubble,tree,shortest,growth}
