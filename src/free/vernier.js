import * as T from 'three'
import {makeKit} from '../primitives.js'
import {workshop,named} from '../instrument-parts.js'

// Keep lengths in twentieths of a millimetre. An odd tick is an exact tie
// on the ten-division slide, even if adding decimal inputs would round it.
const blocks=[0,112,167,199,200,201,248,275,336]
const shims=[0,5,8,14,24,47],offsets=[0,2,4,-2,-4],gaps=[0,2,10,20]
const mm=(n,digits=2)=>(n/20).toFixed(digits)
const length=n=>mm(n)+' mm'
const slots=[
 {name:'游标分度',options:['10 格','20 格']},
 {name:'蓝色试块',options:blocks.map(n=>n?length(n):'取下')},
 {name:'铜色垫片',options:shims.map(n=>n?length(n):'取下')},
 {name:'零位偏差',options:offsets.map(n=>(n>0?'+':'')+length(n))},
 {name:'停止间隙',options:gaps.map(n=>n?length(n):'贴合')}
]

export function measure([scale,b,s,z,g]){
 const n=scale?20:10,step=20/n
 const block=blocks[b],shim=shims[s],zero=offsets[z],gap=gaps[g]
 const opening=block+shim+gap,indication=opening+zero
 const whole=Math.floor(indication/20)
 const fraction=(indication-20*whole)/step
 const near=[Math.floor(fraction)]
 if(!Number.isInteger(fraction))near.push(near[0]+1)
 const digits=scale?2:1
 const format=offset=>near.map(i=>mm(20*whole+i*step-offset,digits)).join('～')+' mm'
 return {n,step,block,shim,zero,gap,opening,indication,whole,near,
  shown:format(0),corrected:format(zero)}
}
function solve(values){
 const q=measure(values),{n,step,block,shim,zero,gap,whole,near,shown,corrected}=q
 const tie=near.length===2,empty=!block&&!shim
 const headline=gap?'量爪留缝，开度包含空气层':empty?'空爪闭合，检查零点':tie?'两条线同样接近，保留区间':'量爪贴合，读取总厚度'
 const detail=[
  tie?'橙色的第 '+near.join('、')+' 线分别偏向相反两侧，没有唯一的重合线。':
   (whole<0?'游标零线在主尺零线左侧，整数部分向下取整。':'')+
   '示值为 '+whole+' mm 加上 '+near[0]+' × '+length(step)+'。',
  '从示值减去闭合时的零偏（'+length(zero)+'），得到校正开度 '+corrected+'。',
  gap?'还要减去 '+length(gap)+' 间隙才能与装入的厚度比较。':
   empty?'装入试块并保持这个零偏，再量一次。':block&&shim?'要单独求垫片厚度，可以再取下垫片，比较两次开度。':'贴合时，校正开度可与标称厚度对照。'
 ].join('')
 return {headline,detail,readings:[['分度值',mm(step,n===20?2:1)+' mm'],['对齐线编号',near.join('/')],['示值',shown],['校正开度',corrected]]}
}

export const lab={
 title:'游标卡尺与零点校正',
 intro:'装入蓝色试块和铜色垫片，调节零偏与间隙。切到正面，把进度拖至 100%，沿下方游标的零线向上读主尺，再看哪条游标线与主尺重合。右窗放大刻线间的偏移。',
 rule:'主尺每格 1 mm。把 N−1 mm 等分成 N 格，每格比主尺短 1/N mm。若游标零线左边最近的主尺整毫米数是 m，第 k 条游标线对准第 m+k 条主尺线，则示值为 m+k/N mm。两端同时重合时取第 0 线。空爪贴合时的示值是零位偏差，任意一次测得的示值减去该偏差才是量爪开度。',
 limit:'仅模拟平行外量爪和刚性量块，忽略形变、温漂、倾斜与视差。零偏通过平移游标刻线模拟。青色表示重合，橙色双线表示恰在相邻读数中间，此时报告两档所夹范围。分度值不能单独决定测量不确定度。动画为合爪过程，读数栏给出终态。',
 source:['汕头大学《大学物理实验 1》附录 · 游标卡尺使用说明','https://lab.stu.edu.cn/ckeditor/userfiles/Download/WLX/2025040314465698_%E4%B8%9C%E6%A0%A1%E5%8C%BA%E5%A4%A7%E5%AD%A6%E7%89%A9%E7%90%86%E5%AE%9E%E9%AA%8C1%E8%AE%B2%E4%B9%89250403.pdf#page=29'],
 slots,presets:[
  {name:'贴合测厚',values:[1,2,2,0,0]},
  {name:'空爪校零',values:[1,0,0,3,0]},
  {name:'两档之间',values:[0,3,0,0,0]},
  {name:'量爪留缝',values:[1,6,4,2,2]}
 ],solve,create
}

const pitch=.15,unit=pitch/20,origin=-3.27,datum=.15,deck=-1.77
const duration=3.2
function create(values){
 const q=measure(values),{n,step,block,shim,zero,near,whole}=q
 const k=makeKit(),{root}=k
 const {group,box,soft,mat,basic,chrome,steel,rubber,brass,gold,blue,shape,fluted,cyl,bolt,text,face,pack}=workshop(k)
 const navy=mat('#132e49',1,.42,.29),teal=mat('#087e8e',1,.39,.25)
 const paper=basic('#edf5fc'),ink=basic('#102940'),screen=basic('#071e32')
 const white=basic('#deefff'),aqua=basic('#53ffe0'),warm=basic('#ffb75a')
 const fixed=group(),slide=named(group(),'滑座')
 const pick=(o,i)=>{o.userData.slot=i;return o}
 const control=(i,p)=>pick(named(group(p),slots[i].name),i)
 // Coplanar legends travel together. Use one texture per rigid strip,
 // preserving the size and position of each inscription and its key.
 function legends(items,width,height,p,parent){
  face(width,height,(c,w,h)=>{
   c.textAlign='center';c.textBaseline='middle'
   for(const [label,x,y,maxWidth,size,color] of items){
    c.font='700 '+Math.floor(.81*size*h/height)+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif'
    c.fillStyle=color
    c.fillText(label,w*(.5+(x-p[0])/width),h*(.5+(p[1]-y+.03*size)/height),maxWidth*w/width*.98)
   }
  },p,parent,0,0,0,420)
 }
 const fixedNumbers=[],movingNumbers=[]
 // The rear slide travels in front of the two pillars. The scale faces
 // share a plane so the orthographic view has no parallax.
 soft([8.32,.53,1.90],navy,[0,deck-.265,0],fixed,.08)
 box([7.94,.047,.012],teal,[0,-2.175,.956],fixed)
 for(const sign of [-1,1]){
  const x=sign*3.79
  for(const z of [-.68,.68])cyl('y',.15,.09,rubber,[x,deck-.575,z],fixed)
  soft([.31,3.16,.44],teal,[x,deck+1.72,-.61],fixed,.04)
  // Centre the feet under the posts. The fixing bolts sit on side
  // flanges, leaving the front edge clear of the comparison display.
  soft([.568,.14,.512],steel,[x,deck+.07,-.61],fixed,.015)
  for(const dx of [-.215,.215])bolt([x+dx,deck+.146,-.61],fixed,.041,'y')
  for(let i=0;i<7;i++)box([.185,.04,.026],rubber,[x,-1.37+i*.17,-.843],fixed)
  for(const y of [-1.54,.83,1.36])bolt([x,y,-.836],fixed,.055).rotation.y=Math.PI
  box([.29,.83,.25],steel,[x,1.08,-.265],fixed)
  bolt([x,-2.02,.956],fixed,.062)
 }
 named(soft([7.94,.96,.28],steel,[0,1.08,0],fixed,.028),'主尺梁')
 for(const y of [.768,1.39])box([6.9,.05,.004],teal,[.12,y,-.142],fixed)
 box([7.73,.868,.016],paper,[0,1.055,.148],fixed)
 box([7.38,.055,.009],teal,[0,1.412,.161],fixed)
 for(let i=-1;i<=45;i++){
  const x=origin+datum+i*pitch,long=i%5===0,h=long?.39:.253
  box([long?.029:.017,h,.006],ink,[x,.623+h/2,.159],fixed)
  if(long)fixedNumbers.push([String(i),x,1.174,.43,.268,'#102940'])
 }
 fixedNumbers.push(['mm',-3.565,1.187,.45,.23,'#0e657b'])
 legends(fixedNumbers,7.73,.29,[0,1.174,.158],fixed)
 for(const x of [-3.72,3.72])bolt([x,.845,.162],fixed,.049)
 // Offset the printed zero on both scales from the jaw face by the same
 // amount. Negative zero error then remains visible even at full closure.
 const carriage=pick(named(group([0,0,0],slide),'游标'),0)
 soft([3.20,.68,.46],navy,[1.60,.251,-.09],carriage,.022)
 box([3.18,.633,.016],screen,[1.6,.26,.148],carriage)
 named(box([3.05,.974,.164],teal,[1.59,1.078,-.231],carriage),'后滑板')
 named(soft([3.05,.17,.462],navy,[1.59,1.65,-.082],carriage,.015),'上滑板')
 // Opposed shoes take up the clearance on either side of the beam.
 // They stay behind the printed meeting edge of the two scales.
 for(const [i,x] of [.30,2.88].entries()){
  named(box([.28,.005,.17],brass,[x,1.5625,0],carriage),'上滑块'+i)
  named(box([.28,.009,.17],brass,[x,.5955,0],carriage),'下滑块'+i)
 }
 named(box([2.8,.26,.009],brass,[1.59,1.08,-.1445],carriage),'背导轨')
 for(const y of [.768,1.39]){
  box([2.878,.07,.005],brass,[1.59,y,-.1465],carriage)
  box([2.18,.068,.022],navy,[1.59,y,-.324],carriage)
  for(const x of [.562,2.618])box([.064,.035,.008],chrome,[x,y,-.339],carriage)
 }
 for(let i=0;i<16;i++)box([.052,.025,.29],steel,[.91+.13*i,1.7475,-.075],carriage)
 for(const x of [.24,2.94])for(const y of [.78,1.34])bolt([x,y,-.319],carriage,.055).rotation.y=Math.PI
 text('JL    '+n+'    /    '+mm(step)+' mm',1.97,.30,[1.59,1.06,-.316],carriage,'#f1fcff',0,Math.PI)
 const screw=pick(named(group([.47,1.735,-.08],slide),'调零旋钮'),3)
 cyl('y',.158,.033,steel,[0,.0165,0],screw,.143,24)
 cyl('y',.114,.058,brass,[0,.062,0],screw,.114,24)
 cyl('y',.161,.029,navy,[0,.1055,0],screw,.184,24)
 fluted('y',.242,.224,gold,[0,.232,0],screw,32,brass)
 cyl('y',.183,.023,chrome,[0,.3555,0],screw)
 box([.26,.005,.033],ink,[0,.3695,0],screw).rotation.y=zero*.26
 const rulerZero=datum+zero*unit,spacing=pitch-step*unit
 for(let i=0;i<=n;i++){
  const x=rulerZero+i*spacing,long=i%5===0,h=long?.293:.18
  box([long?.023:.016,h,.006],i===0?warm:white,[x,.575-h/2,.159],carriage)
  if(long)movingNumbers.push([String(i),x,.133,.315,.236,i===0?'#ffc06a':'#e4f6ff'])
 }
 if(n===10)movingNumbers.push(['0.1 mm',2.40,.267,1.10,.293,'#61ffe0'])
 legends(movingNumbers,3.2,.43,[1.58,.215,.158],carriage)
 const marks=named(group([0,0,0],slide),'终态指示')
 for(const i of near){
  const x=rulerZero+i*spacing,dx=(whole+i)*pitch-q.indication*unit-i*spacing
  const color=near.length===1?aqua:warm
  // Trace the full engraved tick on each scale. The two strokes end at
  // their respective reading edges, with the joint between them clear.
  const lower=i%5?.18:.293,upper=(whole+i)%5?.253:.39
  named(box([i%5?.022:.029,lower,.004],color,[x,.575-lower/2,.164],marks),'游标线'+i)
  named(box([(whole+i)%5?.023:.035,upper,.004],color,[x+dx,.623+upper/2,.164],marks),'主尺线'+i)
 }
 // A relieved shank leaves the replaceable flat measuring face in
 // contact with the block. Its x datum stays exactly at the jaw origin.
 for(const side of [-1,1]){
  const mobile=side>0
  const holder=mobile?pick(group([0,0,0],slide),4):group([origin,0,0],fixed)
  const top=mobile?-.089:.60
  const jaw=named(group([0,0,0],holder),mobile?'活动量爪':'固定量爪')
  const outline=new T.Shape([[.052,top],[.44,top],[.44,-.48],[.30,-1.27],[.15,-1.67],[.052,-1.67]].map(([x,y])=>new T.Vector2(x*side,y)))
  shape(outline,.416,chrome,[0,0,0],jaw,0)
  named(box([.052,1.355,.416],steel,[.026*side,-.9925,0],jaw),mobile?'活动测量面':'固定测量面')
  for(const z of [-1,1]){
   // Fold each strap over the depth change between the jaw and its
   // carrier. The short front tabs end below the moving zero label.
   const edge=z>0?.156:mobile?.32:.14,lip=Math.max(.208,edge)+.03
   const h=mobile?.081:.163
   const bend=new T.Shape([[.208,-.117],[lip,-.117],[lip,h],[edge,h],[edge,0],[.208,0]].map(([u,y])=>new T.Vector2(-z*u,y)))
   const strap=shape(bend,.218,teal,[side*.235,top,0],holder,0)
   strap.rotation.y=Math.PI/2
   cyl('z',.037,.012,chrome,[side*.235,top-.052,z*(lip+.006)],holder,.037,14)
   cyl('z',.019,.004,ink,[side*.235,top-.052,z*(lip+.014)],holder,.019,6)
   box([.062,.97,.009],teal,[side*.098,-1.06,z*.2125],holder)
   for(const y of [-.665,-1.443])cyl('z',.019,.005,chrome,[side*.098,y,z*.2195],holder,.019,12)
   const o=bolt([side*.25,-.315,z*.214],holder,.066)
   if(z<0)o.rotation.y=Math.PI
  }
  if(mobile)pack(holder)
 }
 if(block){
  const g=pick(group([origin+block*unit/2,deck+.626,0]),1)
  named(soft([block*unit,1.252,.71],blue,[0,0,0],g,.033),'试块')
  for(const s of [-1,1]){
   box([block*unit-.115,.034,.01],teal,[0,-.403,s*.36],g)
   text('A',.503,.494,[0,.047,s*.36],g,'#b5edff',0,s<0?Math.PI:0)
  }
  pack(g)
 }
 if(shim){
  const w=shim*unit
  pick(named(soft([w,1.41,.717],gold,[origin+block*unit+w/2,deck+.705,0],root,.009),'垫片'),2)
 }
 const display=group([2.276,-1.05,0])
 soft([2.611,1.44,.58],navy,[0,0,0],display,.068)
 soft([2.455,1.285,.052],teal,[0,0,.316],display,.022)
 box([2.38,1.19,.018],screen,[0,0,.351],display)
 for(const x of [-1.01,1.01])for(const y of [-.49,.49])bolt([x,y,-.296],display,.056).rotation.y=Math.PI
 for(let i=0;i<12;i++)box([.049,.64,.019],rubber,[-.719+.13*i,0,-.2995],display)
 const inset=named(group([0,0,.364],display),'刻线对照')
 const waiting=named(group([0,0,.364],display),'合爪提示')
 text('合爪中',1.46,.38,[0,.105,0],waiting,'#75fbea')
 const progress=box([1.98,.048,.006],aqua,[0,-.27,0],waiting)
 // Residuals are deliberately magnified, while the full ruler above is
 // drawn to scale. Clamp the comparison window at both ends of the slide.
 face(2.34,1.15,(c,w,h)=>{
  c.scale(w/468,h/230)
  c.font='bold 44px sans-serif';c.textAlign='center'
  c.fillStyle='#dcf5fc';c.fillText('偏移放大',234,49)
  const start=Math.max(0,Math.min(near[0]-1,n-3))
  for(let i=start;i<start+4;i++){
   const dx=q.indication-20*whole-i*step,x=59+116*(i-start)
   c.fillStyle='#b4cde5';c.fillRect(x-3,70,6,49)
   c.fillStyle=near.includes(i)?near.length===1?'#53ffe0':'#ffb75a':'#7193b2'
   c.fillRect(x+dx*9-4,121,8,47)
   c.fillText(String(i),x,216)
  }
 },[0,0,0],inset)
 // Five tactile keys remain pickable even when their slots are empty.
 slots.forEach(({name},i)=>{
  const key=control(i,[(i-2)*1.35,-1.979,.95])
  soft([1.216,.303,.085],i===2?brass:i===1?blue:teal,[0,0,.0425],key,.032)
 })
 legends(slots.map(({name},i)=>[name,(i-2)*1.35,-1.979,1.02,.245,'#ecf8fa']),6.48,.25,[0,-1.979,1.037],fixed)
 pack(fixed);pack(carriage);pack(screw);pack(display)
 function update(t){
  const p=T.MathUtils.clamp(t/duration,0,1),ease=p*p*(3-2*p)
  slide.position.x=origin+q.opening*unit+4*pitch*(1-ease)
  marks.visible=inset.visible=p===1
  waiting.visible=p<1
  progress.scale.x=.01+.99*p
  progress.position.x=.99*(progress.scale.x-1)
 }
 update(0)
 return {root,duration,update}
}
