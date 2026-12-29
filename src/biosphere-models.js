import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {measure} from './lesson-trace.js'
import {studyPart} from './study-part.js'
import {scienceFx} from './science-models.js'
import {round} from './courses.js'
import {butterflyStages,beanParts,leafParts,masses,molecules,relativeMass,greenParts,geometries,pentanes,membraneParts,torsionState,bccRadius,ligandAngles} from './biosphere.js'

const {batch,specks,luminous,shell,beacon}=scienceFx
const {PI,sqrt,sin,cos}=Math,tau=2*PI
const ink='#214450',slate='#426978',mint='#00b895',gold='#ff9820',coral='#ef3844',cyan='#007abe',lime='#8ad129',ivory='#ffefcc'
const arc=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
const vec=p=>new T.Vector3(...p)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const sphere=(k,r,m,p,g)=>k.mesh(new T.SphereGeometry(r,22,15),m,p,g)
function oval(k,p,size,m,g,geometry){
 const o=geometry?k.mesh(geometry,m,p,g):sphere(k,1,m,p,g)
 o.scale.set(...size)
 return o
}
// These assemblies use solid colours or vertex colours. Their selection
// uses object identity, so no texture coordinates need to reach the GPU.
function untextured(...groups){
 for(const group of groups)group.traverse(o=>{
  if(o.isMesh&&o.geometry.attributes.uv&&!o.material.map)o.geometry.deleteAttribute('uv')
 })
}
function activate(k,g,index,value){
 g.name='part-'+index
 k.bind(g,0,index)
 if(index===value){
  // Emphasize the selected object without changing scaled quantities.
  const lights=new Map()
  g.traverse(o=>{
   if(o.material?.emissive&&o.material.opacity>.45){
    if(!lights.has(o.material)){
     const m=o.material.clone()
     lights.set(o.material,m)
     m.emissive.copy(m.color)
     m.emissiveIntensity=.22
     k.tick(t=>m.emissiveIntensity=.162+.156*sin(PI*t)**2)
    }
    o.material=lights.get(o.material)
   }
  })
 }
 return g
}
function badge(k,p,r,g){
 const ring=k.ring(r,.029,luminous(k,gold),p,g)
 ring.rotation.x=0
 k.tick(t=>ring.scale.setScalar(1+.046*sin(tau*t)))
 return ring
}
function panel(k,values,selected,y,name,note){
 const spacing=Math.min(1.214,5.88/values.length)
 for(const [i,n] of values.entries()){
  const tab=moleculePart(k.group([(i-(values.length-1)/2)*spacing,y,.216]),name,note)
  tab.name='tab-'+n
  k.soft([spacing-.089,.363,.49],n===selected?ink:slate,[0,0,0],tab)
  const width=.777*spacing,step=Math.min(.161,width/n)
  for(let j=0;j<n;j++)sphere(k,.046,k.basic(n===selected?gold:ivory),[(j-(n-1)/2)*step,0,.246],tab)
  if(n===selected)k.rod([-width/2,-.18,.23],[width/2,-.18,.23],.025,luminous(k,gold),tab)
  k.bind(tab,0,n)
 }
}
function wing(k,g,hind){
 const shape=new T.Shape()
 if(hind){
  shape.moveTo(0,.082)
  shape.bezierCurveTo(.497,.372,1.108,.319,1.118,-.091)
  shape.bezierCurveTo(1.095,-.453,.685,-.891,.412,-.796)
  shape.bezierCurveTo(.191,-.732,.045,-.388,0,.082)
 }else{
  shape.moveTo(0,.083)
  shape.bezierCurveTo(.198,.65,.985,1.332,1.272,1.154)
  shape.bezierCurveTo(1.415,1.106,1.423,.413,1.166,.118)
  shape.bezierCurveTo(.897,-.091,.326,-.064,0,.083)
 }
 const w=k.group([0,0,hind?0:.112],g)
 if(hind)studyPart(w,'后翅','靠近腹部的一对是后翅。把它和前翅一起数一数，一只成虫共有两对翅。')
 else studyPart(w,'前翅','靠近头部的一对是前翅。沿着翅上的深色翅脉找一找，翅的根部连在胸部。')
 const edge=k.mat('#202327',1,.06,.53)
 const surface=k.mesh(new T.ExtrudeGeometry(shape,{depth:.043,curveSegments:26,bevelEnabled:false}),edge,[0,0,0],w)
 surface.material.side=T.DoubleSide
 const geo=new T.ShapeGeometry(shape,26),points=geo.attributes.position
 const colors=[],scales=k.mat('#ffffff',1,.067,.425)
 for(let j=0;j<points.count;j++){
  const c=new T.Color(hind?'#ed540e':'#d5420a')
  const f=clamp(.307*points.getX(j)+Math.abs(points.getY(j))*.627,0,1)
  c.lerp(new T.Color(hind?'#fc9914':'#ffc038'),f)
  colors.push(c.r,c.g,c.b)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 scales.vertexColors=true
 scales.side=T.DoubleSide
 for(const z of [-.002,.045]){
  const o=k.mesh(geo,scales,[.031,hind?0:.01,z],w)
  o.scale.set(.849,.898,1)
 }
 const vein=path=>{
  const curve=new T.CatmullRomCurve3(path.map(([x,y])=>vec([x,y,0])))
  studyPart(batch(k,new T.TubeGeometry(curve,path.length*4,.012,6),edge,[[[0,0,.045]],[[0,0,-.002]]],w),
   '翅脉','沿深色的细线从翅根看到翅缘。翅脉分出许多支路，支撑薄薄的翅面。')
 }
 const rays=hind?[[.421,-.743],[.698,-.677],[.96,-.431],[1.118,-.079]]:[[.746,.985],[1.048,1.13],[1.316,.976],[1.346,.683],[1.231,.303],[1.077,.075]]
 const highlights=[]
 for(const [x,y] of rays){
  vein([[.023,.09],[.543*x,.463*y+.085],[x*.982,y*.98]])
  for(const z of [.045,-.002])highlights.push([[x*.968,y*.959,z],[.031,.031,.009]])
 }
 specks(k,highlights,k.basic(ivory),w)
 const flecks=[]
 const path=shape.getSpacedPoints(92)
 for(let j=0;j<path.length;j++){
  const p=path[j]
  if(p.x<.464||hind&&p.y>-.138||!hind&&p.y<.203)continue
  for(const z of [.045,-.002]){
   const r=j%3===1?.019:.014
   flecks.push([[.97*p.x,.96*p.y,z],[r,r,.008]])
   if(j%3===1)flecks.push([[.926*p.x,.919*p.y,z],[.016,.016,.008]])
  }
 }
 specks(k,flecks,k.mat('#fff3bd'),w)
 vein(hind?[[.16,.012],[.489,-.232],[.683,-.158],[.849,.031]]:[[.117,.164],[.499,.571],[.732,.474],[.687,.222],[.12,.102]])
 return w
}
function butterfly(k,[n],s){
 k.frameTimes=[0,1/12,1/4]
 k.view([.12,-.19,.088,.04][s],[.238,.161,.112,.097][s],1.038)
 const loc=[[-3.174,-.52,0],[-1.58,-.236,0],[-.068,.095,0],[2.11,.141,0]]
 const stageNotes=[
  '卵外面有一层保护它的卵壳。下一阶段的毛毛虫会从卵里孵出来。',
  '毛毛虫是蝴蝶的幼虫。看它一节一节的身体，这个阶段它会取食、长大，还会多次蜕皮。',
  '幼虫长到一定阶段会化蛹。蛹的外表看起来安静，里面却在发生变化，后来会有成虫从中出来。',
  '从蛹里出来的蝴蝶是成虫。找出头上的两根触角，再数一数胸部两侧的三对足。'
 ]
 const stages=loc.map((p,j)=>{
  const g=studyPart(k.group(p),butterflyStages[j],stageNotes[j])
  g.name='stage-'+(j+1);k.bind(g,0,j+1)
  // Enclose the extended forewing tips even at the ring's smallest pulse.
  const r=[.537,.714,.681,1.75][j]
  if(n===j+1)studyPart(badge(k,[0,j===3?.197:.081,-.338],r,g),'阶段标记','金环圈出现在选中的阶段。换一个阶段，看看它和刚才的样子有什么不同。')
  k.label((j+1)+' '+butterflyStages[j],[0,[-.272,-.382,-.517,-.812][j],0],n===j+1?gold:mint,g)
  if(j<3){
   const x=p[0]+[.494,.582,.321][j],dx=[.467,.439,.59][j]
   studyPart(k.arrow([x,p[1]-.203,.263],[x+dx,p[1]-.028,.263],slate,.032),'发育顺序','沿箭头读出卵、幼虫、蛹和成虫。箭头指向下一阶段，长短不表示这段时间有多久。')
  }
  return g
 })
 const [egg,larva,pupa,adult]=stages
 const ovalShape=new T.SphereGeometry(1,22,15),segment=new T.SphereGeometry(.159,22,15)
 const leaves=[oval(k,[0,-.243,0],[.56,.092,.384],'#3fa639',egg,ovalShape)]
 leaves[0].rotation.z=.163
 const shell=k.mat('#ebc773',1,.05,.296)
 oval(k,[0,.111,.023],[.212,.295,.212],shell,egg,ovalShape)
 const ribs=Array.from({length:14},(_,i)=>{
  const path=arc(16,t=>{
   const u=.041*PI+.92*PI*t
   return vec([.209*cos(i*tau/14)*sin(u),.111+.296*cos(u),.023+.209*sin(i*tau/14)*sin(u)])
  })
  return new T.TubeGeometry(new T.CatmullRomCurve3(path),34,.01,10).deleteAttribute('uv')
 })
 studyPart(k.mesh(mergeGeometries(ribs),ivory,[0,0,0],egg),'卵壳棱纹','这些细棱沿着卵壳弯曲。转动模型，看看它们怎样从顶部向四周分开。')
 leaves.push(oval(k,[0,-.308,0],[.672,.077,.299],'#0ea965',larva,ovalShape))
 studyPart(leaves,'植物叶片','许多蝴蝶把卵产在适合幼虫取食的植物上。刚孵出的毛毛虫身边就有食物。')
 const pads=[],legs=[]
 for(let i=0;i<8;i++){
  const x=(i-3.5)*.131,rest=.053+.097*cos(1.17*i)
  const seg=k.mesh(segment,i===7?ink:i%2?gold:lime,[x,rest,0],larva)
  k.tick(t=>seg.position.y=rest+.045*sin(tau*t-i*.59))
  if(i<7){
   k.ring(.154,.021,ink,[0,0,0],seg).rotation.z=PI/2
   // Plant the foot on the actual ellipsoid. Only the upper joint rides
   // with the segment as the wave travels from head to tail.
   const foot=[x+.018,-.308+.077*sqrt(1-((x+.018)/.672)**2-(.042/.299)**2)+.004,.042]
   pads.push([foot,[.038,.014,.031]])
   const limb=k.rod([0,0,0],[0,1,0],.025,'#6d5223',larva)
   legs.push(limb)
   const tip=vec(foot),delta=new T.Vector3()
   const pose=()=>{
    delta.copy(tip).sub(seg.position)
    limb.position.copy(seg.position).lerp(tip,.5)
    limb.scale.y=delta.length()
    limb.quaternion.setFromUnitVectors(axes[5],delta.normalize())
   }
   pose()
   k.tick(pose)
  }else for(const v of [-1,1]){
   sphere(k,.033,ivory,[.104,.039,.112*v],seg)
   k.tube([[0,.135,.08*v],[.023,.257,.112*v],[.1,.297,.117*v]],.015,ink,seg)
  }
 }
 legs.push(batch(k,new T.SphereGeometry(1,12,8),k.mat('#6d5223'),pads,larva))
 studyPart(legs,'幼虫的足','幼虫的足帮助它抓住叶片。观察身体起伏时足和叶片的接触位置。图中只画出朝向观察者的一侧。')
 studyPart(k.tube([[-.451,.753,0],[0,.691,0],[.481,.749,0]],.052,'#7b4b27',pupa),'悬蛹的枝条','这根枝条托住下方的蛹。比较一下，幼虫会爬动，图中的蛹却一直挂在同一处。')
 const cocoon=k.group([0,.677,0],pupa)
 const outline=[[0,-1.213],[.211,-1.111],[.298,-.798],[.229,-.576],[.168,-.24],[.028,-.067],[0,0]]
 const curve=new T.SplineCurve(outline.map(p=>new T.Vector2(...p)))
 const profile=curve.getPoints(28),stripes=[]
 k.mesh(new T.LatheGeometry(profile,40),luminous(k,'#3aba70',.146),[0,0,0],cocoon)
 // Interpolate the same facets as the turned shell, including its taper.
 const radius=y=>{
  const i=profile.findIndex(p=>p.y>=y),a=profile[i-1],b=profile[i]
  return a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y)
 }
 for(let i=0;i<4;i++){
  const y=-.349-.082*i
  stripes.push(k.ring(radius(y),.014,i===2?gold:'#127553',[0,y,0],cocoon))
 }
 for(const sign of [-1,1])stripes.push(k.tube(arc(16,t=>{
  const y=-.638-.468*t,a=.472+.323*sin(PI*t)-.137*t,r=radius(y)
  return [sign*r*sin(a),y,r*cos(a)]
 }),.014,'#127553',cocoon))
 studyPart(stripes,'蛹体纹路','上部的环纹绕着蛹体，下部两条弧线沿着蛹体向末端收拢。')
 k.tick(t=>cocoon.rotation.z=.046*sin(t*tau))
 oval(k,[0,-.214,.142],[.085,.525,.096],ink,adult,ovalShape)
 for(let j=0;j<6;j++){
  const y=-.116-j*.093
  k.ring(.089*sqrt(1-((y+.214)/.525)**2),.008,'#6b4e34',[0,y,.142],adult)
 }
 oval(k,[0,.211,.134],[.144,.206,.164],ink,adult,ovalShape)
 sphere(k,.124,ink,[0,.424,.158],adult)
 const left=[wing(k,adult,true),wing(k,adult,false)],antennae=[],feet=[]
 for(const side of [-1,1]){
  // Retain four independent pivots and their study parts. The right pair
  // shares only the immutable geometry and finishes of its mirror image.
  for(const original of left){
   const w=side<0?original:original.clone()
   if(side>0)adult.add(w)
   w.scale.x=side
   k.tick(t=>w.rotation.y=side*(.244+.407*sin(tau*3*t)))
  }
  oval(k,[.084*side,.442,.231],[.052,.064,.053],'#0d303a',adult,ovalShape)
  antennae.push(k.tube([[0,.429,.152],[.104*side,.67,.168],[.292*side,.841,.178]],.013,ink,adult),
   sphere(k,.032,ink,[.292*side,.841,.178],adult))
  for(let j=0;j<3;j++)feet.push(k.tube([[0,.26-.093*j,.154],[.137*side,.19-j*.125,.242],[.187*side,.124-.137*j,.312]],.012,ink,adult))
 }
 studyPart(antennae,'成虫的触角','一对触角从头部向外伸出，末端稍粗。蝴蝶用触角感知周围的气味。')
 studyPart(feet,'成虫的足','从胸部两侧伸出的六条足分成三对。对照幼虫，看看足的形状和位置有什么变化。')
 untextured(...stages)
}

// Keep the kidney-shaped section flat on the cut side. The concentric
// contours on the outside close at a single pole on the rounded back.
function seedSection(outline,rings,back,front){
 const count=outline.length,positions=[-.2,0,back],indices=[]
 for(const [scale,z] of rings)for(const p of outline){
  positions.push((p.x+.2)*scale-.2,p.y*scale,z)
 }
 const last=positions.length/3
 positions.push(-.2,0,front)
 for(let i=0;i<count;i++){
  let a=i+1,b=(i+1)%count+1
  indices.push(0,b,a)
  for(let row=1;row<rings.length;row++){
   indices.push(a,b,a+count,b,b+count,a+count)
   a+=count;b+=count
  }
  indices.push(a,b,last)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setIndex(indices)
 geometry.computeVertexNormals()
 return geometry
}
function bean(k,[n],s){
 k.view([.245,-.218,.096,.038][s],[.093,.163,.078,.137][s],1.021)
 const shape=new T.Shape()
 shape.moveTo(.332,0)
 shape.bezierCurveTo(.382,.542,1.091,1.214,.409,1.422)
 shape.bezierCurveTo(-.435,1.766,-1.023,.889,-1.024,.057)
 shape.bezierCurveTo(-1.118,-.967,-.427,-1.631,.319,-1.331)
 shape.bezierCurveTo(.965,-1.068,.342,-.697,.332,0)
 const skin=k.group([-2.412,0,-.197]),seeds=k.group()
 const outline=shape.getPoints(14).slice(0,-1)
 const back=r=>-.161+.096*r*r
 const coat=k.mesh(seedSection(outline,[
  ...[.25,.5,.75,.93].map(r=>[r,back(r)]),[1.031,-.047],[1.064,.004],[1.064,.16],[1.049,.203],[1.02,.231],[1,.238],[.92,.238]
 ],back(0),.238),k.mat('#a73e20',1,.146,.232),[0,0,0],skin)
 coat.scale.x=.836
 const hilum=studyPart(k.group([.221,-.081,.235],skin),'种脐','这道浅色的痕迹叫种脐，是菜豆种子原来与豆荚相连的地方。')
 oval(k,[0,0,0],[.087,.309,.032],'#793320',hilum)
 oval(k,[0,0,.016],[.066,.275,.031],ivory,hilum)
 const freckles=[]
 for(let i=0;i<12;i++){
  const p=outline[(i*23)%outline.length],r=.42+.34*sin(i*1.81)**2
  freckles.push([[-.171+.261*cos(4*i),1.017*sin(2.343*i),.23],[.051,.078,.019]],
   [[.836*((p.x+.2)*r-.2),p.y*r,back(r)+.006],[.043,.068,.019]])
 }
 studyPart(batch(k,new T.SphereGeometry(1,10,7),k.mat('#e8a262'),freckles,skin),
  '种皮斑纹','浅色的斑点分布在种皮两面。把它们和种皮边缘那道长条形的种脐作比较。')
 const lobe=seedSection(outline,[
  [.26,-.452],[.52,-.423],[.76,-.371],[.95,-.302],[1.082,-.201],[1.126,-.084],
  [1.13,.113],[1.118,.217],[1.081,.299],[1.025,.352],[.975,.37],[.9,.371]
 ],-.462,.371)
 const flesh=k.mat('#ffd983',1,.127,.424)
 for(const side of [-1,1]){
  const g=k.group([.703+side*1.004,0,0],seeds)
  const o=k.mesh(lobe,flesh,[0,0,0],g)
  o.scale.x=-side*.971
  g.rotation.y=-side*.273
  k.tick(t=>g.position.x=.703+side*(1.004+.129*sin(PI*t)**2))
 }
 const bud=k.group([.703,.231,.21]),axis=k.group([.703,0,.21]),root=k.group([.703,-.273,.21])
 const stem=(g,color,profile)=>k.mesh(new T.LatheGeometry(profile.map(([y,r])=>new T.Vector2(r,y)),32),color,[0,0,0],g)
 stem(bud,'#8bae34',[[.043,0],[.043,.071],[.115,.066],[.197,.051],[.292,.029],[.322,0]])
 const leaflet=new T.SphereGeometry(1,24,16)
 // Clear the midline by the tilted blade's horizontal support radius.
 // Leave the basal poles seated inside the stem at the same height.
 const angle=.478,width=.108,length=.327
 const spread=Math.hypot(width*cos(angle),length*sin(angle))+.004
 for(let i=0;i<3;i++){
  const sign=i===0?0:i===1?-1:1
  const shoot=studyPart(k.group([sign*spread,i?.393:.509,i?.055:-.057],bud),
   '胚芽的幼叶','胚芽上部有小小的幼叶。转动模型，对比它们和两侧肥厚的子叶。')
  shoot.rotation.z=-angle*sign
  k.mesh(leaflet,i?'#59ad36':'#8bd84f',[0,0,0],shoot).scale.set(width,length,.054)
  // Each ridge follows its own curved surface rather than crossing the gap.
  for(const face of [-1,1]){
   const points=arc(12,t=>{
    const h=1.74*t-.87
    return [0,length*h,face*.053*sqrt(1-h*h)]
   })
   k.tube(points,.009,'#dbf48d',shoot)
  }
 }
 stem(axis,'#e9a32b',[[-.281,0],[-.281,.12],[-.272,.13],[-.192,.122],[-.055,.111],[.117,.109],[.209,.102],[.261,.084],[.28,.071],[.28,0]])
 stem(root,k.mat('#df7f23',1,.091,.38),[
  ...arc(22,t=>[-.814*(1-t),.13*t**.459]),[.005,.123],[.005,0]
 ])
 // Keep the cotyledon callout in its moving cut plane's local frame.
 const parts=[skin,seeds,bud,axis,root],pins=[[-2.601,1.266,.126],[.438,.795,.435],[.703,.813,.369],[.703,0,.404],[.703,-.886,.397]]
 const anchor=i=>i===1?seeds.children[1]:k.root
 const notes=[
  '种皮原来包在菜豆种子的最外面，保护里面的胚。图中把它移到一旁，方便看清里面的结构。',
  '这两片肥厚的子叶都是胚的一部分。图中把它们向两侧分开，方便看中间的胚芽。子叶储存的养分供小苗刚开始生长时使用。',
  '两片子叶中间的小芽是胚芽。它会长成茎和叶，和下方尖尖的胚根有不同的去向。',
  '沿着胚芽往下找，连到胚根的这一小段就是胚轴。它把胚的上下两部分连接起来。',
  '在胚轴下端找到尖尖的胚根。菜豆种子萌发时，它通常先伸出种皮，以后长成主根。'
 ]
 parts.forEach((g,i)=>activate(k,studyPart(g,beanParts[i],notes[i]),i+1,n))
 for(const i of new Set([n-1,s===0?0:1,s===1?0:2,s===3?3:4]))k.label(beanParts[i],pins[i],i===n-1?gold:mint,anchor(i))
 studyPart(badge(k,pins[n-1],n<3?.311:.182,anchor(n-1)),'部位标记','金环标出'+beanParts[n-1]+'的位置。把种皮拿开以后，剩下的子叶、胚芽、胚轴和胚根合起来就是胚。')
}

// Work in the plane of the lower epidermis. The two arched guard cells
// close at the ends of the pore and fit into a matching opening in the skin.
function leafPore(k,g,material){
 const center=.68
 const arcSide=new T.Shape()
 arcSide.moveTo(.011,-.289)
 arcSide.absellipse(.011,0,.286,.289,-PI/2,PI/2,false)
 arcSide.lineTo(.011,.21)
 arcSide.bezierCurveTo(.104,.135,.104,-.135,.011,-.21)
 arcSide.closePath()
 const rounded=new T.ExtrudeGeometry(arcSide,{depth:.25,bevelThickness:.044,bevelSize:.009,bevelSegments:3,curveSegments:20})
 // The bevel offsets the outer arc. Copy its widest row for a flush fit
 // against the epidermis, leaving only the central aperture open.
 const p=rounded.attributes.position,edge=new Map()
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i)
  if(p.getZ(i)===0&&Math.hypot(x,y)>.28)edge.set(y,new T.Vector2(x,y))
 }
 const right=[...edge.values()].sort((a,b)=>b.y-a.y)
 const opening=new T.Path([...right,...right.map(v=>new T.Vector2(-v.x,v.y)).reverse()])
 opening.closePath()
 const rim=new T.Shape()
 rim.moveTo(-.336,-.3265)
 rim.lineTo(.336,-.3265);rim.lineTo(.336,.3535);rim.lineTo(-.336,.3535);rim.closePath()
 rim.holes.push(opening)
 const socket=new T.ExtrudeGeometry(rim,{depth:.304,bevelEnabled:false})
 socket.rotateX(-PI/2)
 studyPart(k.mesh(socket,material,[0,-.152,center],g),'气孔周围的表皮','沿开口边缘找一找，周围的表皮紧贴两枚保卫细胞的外侧。两枚细胞之间留出的狭缝才是气孔。')
 rounded.rotateX(-PI/2)
 for(const sign of [-1,1]){
  const cell=studyPart(k.mesh(rounded,'#168c48',[0,-.125,center],g),
   '保卫细胞','从叶背看，两枚弯曲的保卫细胞围成一个气孔。这个开口通向海绵组织的空隙，保卫细胞的形状变化能调节开口大小。')
  cell.scale.x=sign
 }
}

// A small vascular bundle runs through the section. Its two cut ends
// show the same large vessels above the finer conducting cells below.
function leafVein(k,g){
 const vein=studyPart(k.group([1.581,0,0],g),'叶脉',
  '叶脉穿过叶肉。看它的两个切面，靠上表皮一侧较大的管孔表示木质部的导管，输送水和无机盐。下方较小的细胞表示韧皮部，输送叶片制成的糖等物质。')
 const sheath=new T.Shape()
 sheath.absarc(0,0,.221,0,tau)
 const vessels=[[-.089,.065],[.089,.065]],small=[[-.102,-.082],[0,-.116],[.102,-.082]]
 for(const [points,r] of [[vessels,.074],[small,.042]])for(const [x,y] of points){
  const hole=new T.Path()
  hole.absarc(x,y,r,0,tau,true)
  sheath.holes.push(hole)
 }
 const cut=shape=>new T.ExtrudeGeometry(shape,{depth:1.956,bevelEnabled:false,curveSegments:10})
 k.mesh(cut(sheath),'#d8dc73',[0,0,-.978],vein)
 const wall=new T.Shape(),bore=new T.Path()
 wall.absarc(0,0,.074,0,tau)
 bore.absarc(0,0,.05,0,tau,true)
 wall.holes.push(bore)
 const ducts=cut(wall),cells=new T.CylinderGeometry(.042,.042,1.956,20)
 studyPart(vessels.map(([x,y])=>k.mesh(ducts,'#f7bb49',[x,y,-.978],vein)),
  '木质部导管','从切面看，上方两个大孔沿叶脉贯通。导管把水和溶解在水中的无机盐送到叶片。')
 studyPart(small.map(([x,y])=>{
  const cell=k.mesh(cells,'#529c4a',[x,y,0],vein)
  cell.rotation.x=PI/2
  return cell
 }),'韧皮部细胞','下方三个较小的圆形切面表示韧皮部的细胞。韧皮部把叶片制成的糖运往植物的其他部位。')
}

function leaf(k,[n],s){
 k.view([-.26,.26,-.204,.136][s],[.293,.163,.201,.258][s],1.047)
 const colors=['#59b98b','#34b552','#98c839','#4caf82']
 const levels=[1.304,.578,-.58,-1.317]
 const notes=[
  '上表皮的细胞排列紧密，从上方保护叶肉。光能透过这一层，到达下面的叶肉细胞。',
  '上表皮下方是一排排靠得很近的柱状细胞。它们通常含有较多叶绿体，能进行光合作用。',
  '这一层的细胞形状不规则，相互之间留有较大空隙。气体可以沿这些空隙在叶片内部扩散。',
  '下表皮从下方保护叶肉。这片叶的下表皮上有气孔，气孔开放时，叶片内部能与外界交换气体。'
 ]
 const pavement=new RoundedBoxGeometry(.636,.319,.653,2,.074)
 for(const [j,y] of levels.entries()){
  const g=studyPart(k.group([0,y,0]),leafParts[j],notes[j])
  const m=k.mat(colors[j],1,.1,.314)
  if(j===0||j===3){
   const tiles=[]
   for(let row=0;row<3;row++)for(let col=-4;col<=4;col++){
    if(j===3&&row===2&&col===0)continue
    tiles.push([[.654*col,0,(row-1)*.68]])
   }
   batch(k,pavement,m,tiles,g)
   if(j===0){
    const wax=k.mat('#52a98a',.712)
    wax.side=T.FrontSide
    studyPart(k.soft([5.9,.076,2.021],wax,[0,.1975,0],g,.031),'角质层','上表皮外覆盖着一层薄薄的角质层，帮助减少水分散失。')
   }
   if(j===3)leafPore(k,g,m)
  }else{
   const bodies=[],dots=[]
   // Attach each chloroplast to the local ellipsoid before tilting it.
   // Alternating faces keep the rear visible when the section is turned.
   function cell(center,size,rotation,q){
    bodies.push([center,size,rotation])
    const angles=new T.Euler(...rotation),radii=vec(size),origin=vec(center)
    const count=j===1?5:3
    for(let i=0;i<count;i++){
     const u=(i-(count-1)/2)*(j===1?.335:.49)
     const tilt=.34*sin(q+2*i),face=i%2?-1:1
     const local=j===1?[tilt,u,face*sqrt(1-u*u-tilt*tilt)]:[u,tilt,face*sqrt(1-u*u-tilt*tilt)]
     const p=vec(local).multiplyScalar(.958).multiply(radii).applyEuler(angles).add(origin)
     dots.push([p.toArray(),[.043,.046,.042],rotation])
    }
   }
   for(let row=0;row<3;row++)for(let col=-5;col<=5;col++){
    const x=col*.527,z=.675*(row-1),q=col*1.751+row*.248
    if(j===1){
     cell([x,0,z],[.251,.559,.298],[0,0,0],q)
    }else if(col%3!==0||row<2){
     if(col===3)cell([x,row?.347:-.347,z],[.244,.119,.252],[0,0,0],q)
     else cell([x,.244*sin(q*2.478),z],[.249+.008*cos(q),.203+.014*sin(q),.266],[.109,0,.483*cos(q)],q)
    }
   }
   batch(k,new T.SphereGeometry(1,16,10),m,bodies,g)
   studyPart(specks(k,dots,k.mat('#16833f'),g),'叶绿体','两种叶肉细胞中都能找到代表叶绿体的小点。栅栏组织和海绵组织都能进行光合作用。')
   if(j===2)leafVein(k,g)
  }
  activate(k,g,j+1,n)
  const pin=[j%2?1.99:-2.051,0,.946]
  k.label((j+1)+' '+leafParts[j],pin,n===j+1?gold:mint,g)
  const gap=j===0?.263:j===3?-.263:j===1?.092:-.092
  k.tick(t=>g.position.y=y+gap*(.36+.64*sin(PI*t)**2))
  if(n===j+1)studyPart(k.rod([-2.851,0,1.09],[2.851,0,1.09],.019,luminous(k,gold),g),
   '层位标记','金线标出'+leafParts[j]+'所在的高度。沿标线横向观察，再与相邻一层比较细胞的形状和排列。')
 }
}


// Molecular coordinates use normalized directions. Display radii distinguish
// elements only and do not encode atomic mass.
function moleculePart(node,name,note){
 node.userData.assembly={name,note}
 return node
}
// Trim the two ends at the displayed spheres. Keep a small overlap so that
// the polygonal surface of an atom never exposes the end of a bond.
function bondRod(k,a,b,ra,rb,r,color,g,offset=0){
 const u=b.clone().sub(a).normalize()
 const trim=radius=>sqrt(radius*radius-(r+Math.abs(offset))**2)-.005
 const start=a.clone().addScaledVector(u,trim(ra)),end=b.clone().addScaledVector(u,-trim(rb))
 start.y+=offset;end.y+=offset
 return k.rod(start,end,r,color,g)
}
function directionGauge(k,g,a,b,r,shaft,color,name,note){
 const theta=a.angleTo(b),normal=a.clone().cross(b)
 // For opposite octahedral sites use the gap between the two equatorial
 // axes. A semicircle in the XY plane runs straight through a third bond.
 if(normal.lengthSq()<1e-9)normal.set(...(a.x?[0,0,1]:[1,0,-1]))
 normal.normalize()
 const lift=normal.clone().multiplyScalar(normal.z<0||normal.z===0&&normal.y<0?-.143:.143)
 const scale=moleculePart(k.group(lift,g),name,note),supports=[]
 // The ball travels along the outside of the rim. Keep the graduations
 // and both posts inside it, even at the start and end of the sweep.
 const ball=.061,tube=.022,track=r-ball-tube
 const rail=k.mesh(dialArc(track,tube,96,theta),luminous(k,color,.09),[0,0,0],scale)
 rail.setRotationFromMatrix(new T.Matrix4().makeBasis(a,normal.clone().cross(a),normal))
 const post=.009,up=lift.clone().normalize()
 const seat=sqrt((shaft*cos(PI/12))**2-post**2)-.001
 for(const u of [a,b]){
  const p=u.clone().multiplyScalar(track-.071)
  supports.push(k.rod(p.clone().sub(lift).addScaledVector(up,seat),p.addScaledVector(up,-.006),post,color,scale))
 }
 const at=t=>a.clone().applyAxisAngle(normal,t*theta)
 const marks=Math.ceil(theta*18/PI-1e-8),ticks=[]
 for(let i=0;i<=marks;i++){
  const v=at(Math.min(1,i*PI/(18*theta))),major=i%3===0||i===marks
  const {x,y,z}=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(axes[5],v))
  const width=major?.013:.009,len=major?.078:.049
  ticks.push([v.multiplyScalar(track-.015-len/2).toArray(),[width,len,width],[x,y,z]])
 }
 batch(k,new T.CylinderGeometry(1,1,1,10),k.mat(color),ticks,scale)
 const bead=beacon(k,at(0).multiplyScalar(r),color,scale,ball)
 bead.name='夹角指示点'
 k.tick(t=>{
  const u=at(t)
  bead.position.copy(u).multiplyScalar(r)
  // Keep a vertex of the faceted sphere at the rolling contact.
  bead.quaternion.setFromUnitVectors(axes[0],u)
 })
 return {supports,bead}
}
const tetra=[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(p=>vec(p).normalize())
const axes=[[1,0,0],[0,0,1],[-1,0,0],[0,0,-1],[0,-1,0],[0,1,0]].map(vec)
function moleculeDirections(i){
 if(i===1){
  const beta=104.5*PI/360
  return [-1,1].map(q=>new T.Vector3(q*sin(beta),-cos(beta),0))
 }
 if(i===2)return arc(2,t=>{
  const h=sqrt((1+2*cos(107*PI/180))/3),r=sqrt(1-h*h)
  return new T.Vector3(r*cos(t*tau*2/3),-h,r*sin(t*tau*2/3))
 })
 if(i===3)return tetra
 return [axes[0],axes[2]]
}
function moleculeChoices(k,i,y,choices){
 panel(k,choices.map((_,j)=>j+1),i,y,...choices[0])
 for(const [j,[name,note]] of choices.entries()){
  const label=name==='2,2-二甲基丙烷'?'新戊烷':name==='2-甲基丁烷'?'异戊烷':name
  moleculePart(k.root.getObjectByName('tab-'+(j+1)),label+'选择键','有 '+(j+1)+' 个圆点的按键对应'+name+'。'+note)
 }
}
// The two parallel C=O rods meet the spheres off axis. Fit each vertex
// of their end faces to its own chord instead of using the shortest one.
function fitCarbonyl(rod,p,carbon,oxygen){
 const geo=rod.geometry=rod.geometry.clone(),v=geo.attributes.position
 const axis=p.clone().normalize(),origin=rod.position.dot(axis),point=new T.Vector3()
 for(let j=0;j<v.count;j++){
  const end=v.getY(j)>0,r=end?oxygen:carbon
  point.fromBufferAttribute(v,j).applyQuaternion(rod.quaternion).add(rod.position).projectOnPlane(axis)
  const seat=sqrt(r*r-point.lengthSq())-.0036
  v.setY(j,(end?p.length()-seat:seat)-origin)
 }
 geo.computeVertexNormals()
}
function molarmass(k,[i],s){
 k.view([.239,-.157,.079,.024][s],[.216,.281,.126,.051][s],1.056)
 const [formula,,counts]=molecules[i-1],central=['O','N','C','C'][i-1],outer=i===4?'O':'H'
 const colors={H:'#d59714',C:slate,N:cyan,O:coral},elements={O:'氧',C:'碳',H:'氢',N:'氮'}
 const g=k.group([-1.686,.333+(i<3?.322:0),.013])
 g.rotation.y=i===2?-.41:i===3?.078:0
 const elem=(e,p,r)=>{
  const o=k.ball(r,luminous(k,colors[e],.12,.21),p,g)
  o.name='atom-'+e
  o.userData.assembly={name:elements[e]+'原子',note:'在 '+formula+' 中共有 '+counts[e]+' 个，计算相对分子质量时，每个按 '+masses[e]+' 计入。'}
  return o
 }
 elem(central,[0,0,0],.442)
 for(const u of moleculeDirections(i)){
  const p=u.clone().multiplyScalar(i===4?1.278:1.407)
  const radius=outer==='H'?.263:.367
  elem(outer,p,radius)
  for(const dy of i===4?[-.091,.091]:[0]){
   const rod=bondRod(k,new T.Vector3(),p,.442,radius,.062,'#487678',g,dy)
   if(i===4){
    fitCarbonyl(rod,p,.442,radius)
    moleculePart(rod,'C＝O 双键','两根平行杆表示一条双键。两条双键共连着两个氧原子，计算相对分子质量时每个氧只计一次。')
   }
   else moleculePart(rod,central+'—H 单键','每条单键的一端连着一个氢，数出 '+counts.H+' 个氢。计算相对分子质量时只需加上各个原子的贡献。')
  }
 }
 k.bind(g,0,i%4+1)
 const unit=.081,base=.167
 const ticks=[]
 for(let mark=0;mark<=32;mark++)for(const side of [-1,1]){
  const h=mark%4===0?.063:.032
  ticks.push([[base+mark*unit,.036-h/2,side*.398],[mark%4===0?.014:.009,h,.008]])
 }
 const division=new T.BoxGeometry(),scaleInk=k.mat(ivory)
 for(const [j,[e,q]] of Object.entries(counts).entries()){
  const y=.927-j*1.024
  const rail=moleculePart(k.group([0,y-.273,0]),'质量条底座','两行质量条从同一位置开始。底座每小格对应的相对质量为 1，每四格一道长线。比较彩色部分的长度，就能看出哪种元素对总数的贡献更大。')
  k.soft([2.938,.082,.792],ink,[1.551,0,0],rail,.009)
  moleculePart(batch(k,division,scaleInk,ticks,rail),'相对质量刻度','上下两行都从左侧的零刻度开始，每格代表 1。四小格合成一大格，能用来核对较长的质量条。')
  const sep=.009
  for(let r=0;r<q;r++){
   const bar=k.soft([unit*masses[e]-sep,.464,.661],luminous(k,colors[e],.15),[base+unit*masses[e]*(r+.5),y,0],k.root,.025)
   bar.name='bar-'+e
   bar.userData.assembly={name:elements[e]+'的质量条',note:'每段长度对应一个 '+e+' 原子的相对原子质量，合计 '+q+' × '+masses[e]+' = '+q*masses[e]+'。'}
  }
  k.label(e+'　'+q+' × '+masses[e]+' = '+q*masses[e],[base+unit*masses[e]*q*.5,y+.073,.341],colors[e])
  if(s<2)measure(k,[[base,y,.449],[base+unit*masses[e]*q,y,.449]],{color:ivory})
 }
 k.label(formula,[0,.463,.125],mint,g)
 k.label('Mᵣ = '+relativeMass(i),[1.387,-.761,0],gold)
 const trace=k.rod([.121,-.731,0],[.121+relativeMass(i)*.073,-.731,0],.042,luminous(k,gold))
 moleculePart(trace,'相对分子质量合计','把两行的数相加，'+Object.entries(counts).map(([e,n])=>n*masses[e]).join(' + ')+' = '+relativeMass(i)+'。相对分子质量没有单位，合计线另用一个比例尺。')
 if(s>=2)measure(k,[[.121,-.731,.121],[.121+relativeMass(i)*.073,-.731,.121]])
 k.tick(t=>trace.material.emissiveIntensity=.183+.192*sin(t*PI)**2)
 moleculeChoices(k,i,-1.599,molecules.map(([f,name],j)=>[name,'按 '+f+' 中各元素的原子数核对两行质量条，合计为 '+relativeMass(j+1)+'。']))
}

function chloroplast(k,[n],s){
 k.view([-.188,.232,-.13,.159][s],[.216,.245,.081,.19][s],1.036)
 const envelope=k.group(),thylakoid=k.group(),grana=k.group(),stroma=k.group()
 studyPart(envelope,greenParts[0],'沿剖面边缘可以看到外膜和内膜两层。它们包围整个叶绿体，内部另有组成扁囊的类囊体膜。')
 studyPart(thylakoid,greenParts[1],'从堆叠处移出的薄片代表一个扁囊。包围扁囊的类囊体膜上分布着光合色素，是光反应的场所。')
 studyPart(grana,greenParts[2],'多个扁平的类囊体叠在一起形成一个基粒。对照移出的单个类囊体，认清单片和整叠的区别。')
 studyPart(stroma,greenParts[3],'内膜以内、类囊体以外的液体区域是基质。这里进行卡尔文循环，利用光反应提供的 ATP 和 NADPH。')
 const half=new T.SphereGeometry(1,60,32,PI,PI)
 for(let j=0;j<2;j++){
  const sheet=k.mesh(half,k.mat(j?'#89c334':'#158e53',1,.08,.39),[0,0,0],envelope)
  sheet.scale.set(3.137-.159*j,1.74-.139*j,1.281-.14*j)
  sheet.material.side=T.DoubleSide
  if(j)studyPart(sheet,'叶绿体内膜','内膜包围基质。沿浅绿色的切边向内看，可以分辨内膜与基粒上的类囊体膜。')
  else studyPart(sheet,'叶绿体外膜','深绿色的外膜位于包膜最外侧。沿剖面看，外膜与内膜之间留有窄隙。')
  const edge=k.ring(1,.021,j?'#72b929':'#168853',[0,0,.006],envelope)
  edge.rotation.x=0;edge.scale.set(sheet.scale.x,sheet.scale.y,1)
 }
 const fluid=oval(k,[0,0,-.021],[2.918,1.546,1.088],shell('#7fcf57',n===4?.302:.114,.74),stroma)
 const stacks=[[-1.846,-.361,0],[-.689,.162,.216],[.632,-.21,-.041],[1.85,.242,.011],[-1.788,.515,-.094],[1.727,-.658,-.07]]
 const pitch=.149,counts=[5,7,7,5,3,3]
 const dots=[]
 for(let i=1;i<=900&&dots.length<143;i++){
  const r=sqrt(i*.618034%1)*.94
  const x=r*2.754*sin(i*2.4),y=r*1.413*cos(i*2.4),z=-.283+.208*sin(i*6.5)
  if(Math.hypot(x/2.918,y/1.546,(z+.021)/1.088)>.93)continue
  if(stacks.some(([a,b,c],j)=>Math.hypot(x-a,z-c)<.544&&Math.abs(y-b)<counts[j]*pitch/2+.05))continue
  dots.push([[x,y,z],.021+.011*sin(i*.38)])
 }
 const granule=new T.SphereGeometry(1,8,6)
 batch(k,granule,k.mat('#669131',.64),dots,stroma)
 // Match the straight wall of the sac at all 36 longitudes.
 const rim=new T.LatheGeometry([[.477,-.022],[.485,-.016],[.489,-.008],[.489,.008],
  [.485,.016],[.477,.022],[.477,-.022]].map(p=>new T.Vector2(...p)),36)
 const stackEdge=k.mat('#63c637'),surface=k.mat('#53ae31')
 const sac=new T.LatheGeometry([[0,-.054],[.432,-.054],[.466,-.042],[.477,-.022],
  [.477,.022],[.466,.042],[.432,.054],[0,.054]].map(p=>new T.Vector2(...p)),36)
 // LatheGeometry duplicates each axial pole at every longitude. Skip only
 // triangles with two coincident vertices, retaining both complete caps.
 const {position}=sac.attributes,indices=sac.index.array,faces=[]
 for(let j=0;j<indices.length;j+=3){
  const a=indices[j],b=indices[j+1]
  if(position.getX(a)===position.getX(b)&&position.getY(a)===position.getY(b)&&position.getZ(a)===position.getZ(b))continue
  faces.push(a,b,indices[j+2])
 }
 sac.setIndex(faces)
 // The cut latitude is y = -.5. Its whole rim rests on the flat face.
 const dome=new T.SphereGeometry(1,8,4,0,tau,0,2*PI/3)
 const textureDots=[]
 for(const [j,[x,y,z]] of stacks.entries()){
  const group=k.group([x,y,z],grana)
  group.name='granum'
  const discs=counts[j],bands=[]
  for(let i=0;i<discs;i++){
   const top=j===1&&i===discs-1,d=top?thylakoid:group
   const h=(i-(discs-1)/2)*pitch,pos=top?[x,y+h,z]:[0,h,0]
   const plate=k.mesh(sac,top?'#aacc2e':i%2?'#108941':'#147e44',pos,d)
   plate.name='thylakoid'
   if(top){
    k.mesh(rim,gold,pos,d)
    const pigments=Array.from({length:25},(_,m)=>[[x+.386*cos(m*tau/25),y+h+.073,z+.386*sin(m*tau/25)],[.027,.038,.026]])
    studyPart(batch(k,dome,k.mat('#1b7433'),pigments,d),'光合色素','这些小点示意分布在类囊体膜上的光合色素，能吸收光能。小点的数目和排列只作示意。')
   }else{
    bands.push([pos])
    if(i===0||i===discs-1){
     const sign=i===0?-1:1
     for(let m=0;m<46;m++){
      const r=.397*sqrt(m/46),a=m*2.4
      textureDots.push([[x+r*sin(a),y+h+sign*.059,z+r*cos(a)],[.033,.01,.033],[sign<0?PI:0,0,0]])
     }
    }
   }
  }
  batch(k,rim,stackEdge,bands,group)
 }
 batch(k,dome,surface,textureDots,grana)
 // Pick two actual, fixed discs at each end. Stop inside their rounded
 // rims, with the wide axis of each lamella parallel to the disc face.
 const sheets=[]
 for(const [a,b,lo,hi] of [[0,1,1,-2],[1,2,-1,1],[2,3,0,-2],[1,4,1,-1],[2,5,-3,0]]){
  const along=vec(stacks[b]).sub(vec(stacks[a])).setY(0).normalize()
  const across=vec([-along.z,0,along.x])
  for(let i=0;i<2;i++){
   const p=vec(stacks[a]).addScaledVector(along,.446)
   const q=vec(stacks[b]).addScaledVector(along,-.446)
   p.y+=(lo+i)*pitch
   q.y+=(hi+i)*pitch
   const u=q.clone().sub(p).normalize()
   const basis=new T.Matrix4().makeBasis(u,across.clone().cross(u),across)
   const {x,y,z}=new T.Euler().setFromRotationMatrix(basis)
   sheets.push([p.clone().lerp(q,.5).toArray(),[p.distanceTo(q),.048,.163],[x,y,z]])
  }
 }
 studyPart(batch(k,new RoundedBoxGeometry(1,1,1,2,.12),k.mat('#439f37'),sheets,grana),
  '基质片层','基粒之间有未堆叠的类囊体膜穿过基质。沿着这些片层可以从一叠类囊体找到相邻的一叠。')
 const parts=[envelope,thylakoid,grana,stroma]
 const [x,y,z]=stacks[1]
 const pins=[[-2.45,.996,.138],[x,y+(counts[1]-1)*pitch/2,z+.556],[1.85,.242,.59],[.304,1.187,.078]]
 for(let j=0;j<4;j++){
  activate(k,parts[j],j+1,n)
  k.label(greenParts[j],pins[j],j+1===n?gold:mint,j===1?thylakoid:k.root)
 }
 // The transparent volume must not intercept clicks on the other parts.
 fluid.raycast=()=>{}
 const catchment=k.mesh(new T.CircleGeometry(.394,36),k.mat(mint,.019),[.319,1.042,.042],stroma)
 catchment.scale.x=1.439
 const mark=studyPart(badge(k,pins[n-1],[.261,.262,.556,.327][n-1],n===2?thylakoid:k.root),'结构标记','金环指向'+greenParts[n-1]+'。切换观察部位，比较包围整个叶绿体的膜和内部扁囊的位置。')
 untextured(...parts,mark)
 k.tick(t=>thylakoid.position.y=(s===1||n===2?.223:.046)*sin(t*PI)**2)
}

// Plates normal to the filament axis. Twelve sides keep the bores in
// register with the shafts even at the flats between their vertices.
function musclePlate(width,height,depth,corner,holes,radius){
 const a=width/2-corner,b=height/2-corner,shape=new T.Shape()
 for(const [i,[x,y]] of [[a,b],[-a,b],[-a,-b],[a,-b]].entries())
  shape.absarc(x,y,corner,i*PI/2,(i+1)*PI/2,false)
 for(const [y,z] of holes){
  const hole=new T.Path()
  hole.absarc(-z,y,radius,0,tau,true)
  shape.holes.push(hole)
 }
 return new T.ExtrudeGeometry(shape,{depth,curveSegments:6,bevelEnabled:false})
  .translate(0,0,-depth/2).rotateY(PI/2)
}

function myosinHead(){
 // The neck follows the two upper facets of the thick filament. Its
 // flared tip leans along the filament, leaving the actin path clear.
 const rings=[[0,.085,.03,.036],[.011,.12,.023,.028],[.035,.15,.039,.048],
  [.061,.188,.052,.062],[.067,.218,.041,.05],[.061,.232,.022,.028]]
 const points=[],faces=[],n=12
 for(const [i,[x,y,rx,rz]] of rings.entries())for(let j=0;j<n;j++){
  const a=j*tau/n,z=rz*cos(a),p=i*n+j,q=i*n+(j+1)%n
  points.push(x+rx*sin(a),i?y:y-Math.abs(z)*Math.tan(PI/12),z)
  if(i+1<rings.length)faces.push(p,q,p+n,q,q+n,p+n)
  else faces.push(p,q,n*rings.length)
 }
 points.push(.058,.236,0)
 const shape=new T.BufferGeometry()
 shape.setAttribute('position',new T.Float32BufferAttribute(points,3))
 shape.setIndex(faces)
 shape.computeVertexNormals()
 return shape
}

function sarcomere(k,[l],s){
 k.view([.183,-.176,.087,0][s],[.189,.228,.097,.034][s],1.031)
 const unit=.00231,L=l*unit,A=1600*unit,F=1000*unit,H=L-2*F
 const layers=[-.666,.666],heads=[],filaments=[],thin=[],thick=[]
 const sites=[...layers,0].flatMap(y=>[-.414,.414].map(z=>[y,z]))
 const plate=musclePlate(1.611,2.298,.139,.063,sites,.064)
 const socket=new T.LatheGeometry([[.039,0],[.064,0],[.064,.0695],[.086,.0695],
  [.086,.08],[.074,.093],[.039,.093],[.039,0]].map(p=>new T.Vector2(...p)),12).rotateZ(-PI/2)
 for(const x of [-L/2,L/2]){
  const side=Math.sign(x),g=k.group([x,0,0])
  g.name='Z-disc'
  studyPart(g,'Z 盘','相邻两块 Z 盘界定一个肌节。拖动任一端，观察两块 Z 盘怎样一起靠近或远离中央。')
  k.mesh(plate,k.mat('#105e67',1,.38,.247),[0,0,0],g)
  for(const q of [-1,1])k.soft([.104,2.157,.068],mint,[0,0,q*.8395],g,.023)
  const anchors=[]
  const project=x=>({0:clamp(Math.round(Math.abs(x)*2/unit/100)*100,2000,2800)})
  k.dragXY(g,project)
  for(const [y,z] of sites){
   const end=-side*F
   const thread=k.rod([0,y,z],[end,y,z],.039,mint,g)
   thread.name='thin'
   thin.push(thread)
   for(const face of [-1,1])anchors.push([[0,y,z],1,[0,face<0?PI:0,0]])
   // Keep the terminal beads inside the measured length, even at H = 0.
   for(let i=0;i<23;i++){
    const d=.154+(F-.216)*i/22
    filaments.push([[x-side*d,y+.031*sin(i*2.131),z+.031*cos(i*2.131)],.057])
   }
  }
  studyPart(batch(k,socket,k.mat('#70e4bf'),anchors,g),'细肌丝附着点','浅色小环标出细肌丝在 Z 盘上的附着位置。改变肌节长度时，这些位置跟着 Z 盘一起移动。')
 }
 thin.push(specks(k,filaments,luminous(k,'#10b495',.106,.164)))
 studyPart(thin,'细肌丝','每侧细肌丝从 Z 盘伸向中央，长度固定为 1000 nm。肌节缩短时，它与粗肌丝重叠的部分增多。')
 for(const y of [-.333,.333])for(const z of [-.414,.414]){
  const thread=k.rod([-A/2,y,z],[A/2,y,z],.085,luminous(k,coral,.13,.267))
  thread.name='thick'
  thick.push(thread)
  for(const sign of [-1,1])for(let i=0;i<7;i++){
   const x=sign*(A/2-.146-i*.183)
   for(const dy of [-1,1])heads.push([[x,y,z],1,[dy<0?PI:0,sign<0?PI:0,0]])
  }
 }
 studyPart(thick,'粗肌丝','粗肌丝横跨肌节中央。两侧细肌丝相对它滑动时，粗肌丝两端的距离保持不变。')
 studyPart(batch(k,myosinHead(),k.mat('#ef6733'),heads),'肌球蛋白头部','这些突起从粗肌丝向外伸出。在重叠区，肌球蛋白头部可以结合细肌丝并将它拉向肌节中央。')
 // The web joins the thick filaments at their axes. Leave both planes of
 // sliding thin filaments clear when their two ends meet in the middle.
 const mid=k.group(),braces=[]
 k.box([.058,1.789,.487],k.mat('#9b8379',.52),[0,0,0],mid)
 for(const y of [-.333,.333])for(const side of [-1,1]){
  k.rod([0,y,side*.2435],[0,y,side*.306],.027,'#9b8379',mid)
  braces.push([[0,y,side*.414]])
 }
 studyPart(batch(k,musclePlate(.216,.216,.096,.033,[[0,0]],.085),k.mat('#9b8379'),braces,mid),
  '粗肌丝连接处','沿粗肌丝找到中央的连接处。M 线把这些部位连在一起，帮助维持粗肌丝的相对位置。')
 studyPart(mid,'M 线','M 线位于肌节中央，连接相邻粗肌丝。观察两侧细肌丝的末端到这条线还有多远。')
 const lengthMarks=[],aMarks=[],hMarks=[]
 for(const [len,y,c,marks] of [[L,1.447,cyan,lengthMarks],[A,-1.407,coral,aMarks],[H,-1.763,gold,hMarks]]){
  if(len>0)marks.push(k.rod([-len/2,y,0],[len/2,y,0],.022,c))
  for(const q of len>0?[-1,1]:[0])marks.push(k.rod([q*len/2,y-.096,0],[q*len/2,y+.096,0],.024,c))
 }
 if(H>.001)hMarks.push(k.soft([H,1.919,1.414],k.mat(gold,s===3?.127:.047),[0,0,0]))
 studyPart(aMarks,'A 带宽度','两端标线对准粗肌丝的两端。A 带包含与细肌丝重叠的区域，宽度始终是 1600 nm。')
 studyPart(hMarks,'H 带宽度','两侧细肌丝末端之间是 H 带。用肌节长度减去 2000 nm 得到它的宽度，端线重合时宽度为零。')
 k.label('Z 盘 · 可拖动',[-L/2,.898,.517],mint)
 k.label('肌节 '+l+' nm',[0,1.447,0],cyan)
 k.label('A 带 1600 nm',[.362*A,-1.407,0],coral)
 k.label('H 带 '+(l-2000)+' nm',[-H/2,-1.763,0],gold)
 const dot=beacon(k,[-L/2,1.447,0],gold,k.root,.061)
 studyPart([...lengthMarks,dot],'肌节长度尺','光点从一侧 Z 盘扫到另一侧，标出整个肌节的长度。与下方的 A 带和 H 带分别比较。')
 k.tick(t=>dot.position.x=(t-.5)*L)
}


// Equal electron domains use exact ideal vectors. The outer cage is drawn
// in thin lines to distinguish it from the spokes at the center.
const equator=Array.from({length:3},(_,i)=>new T.Vector3(cos(i*tau/3),sin(i*tau/3),0))
function vsepr(k,[n],s){
 const tri=[axes[5],axes[4],...equator.map(q=>new T.Vector3(q.x,0,q.y))]
 const sites=[[axes[0],axes[2]],equator,tetra,tri,axes][n-2]
 const length=n<4?1.537:1.359,shaft=.054
 const g=k.group([0,.114,0])
 k.view(n<4?.07:[.309,-.253,.482,.228][s],n<4?.135:[.241,.115,.289,.134][s],1.035)
 const center=k.ball(.291,luminous(k,ink,.084),[0,0,0],g)
 center.name='domain-center'
 moleculePart(center,'中心原子','从中央的深色球向外数，共有 '+n+' 个成键电子域。这里省略孤电子对，按理想构型排布。比较两根粗杆时，角的顶点都在球心。')
 const dirs=sites.map(u=>u.clone().multiplyScalar(length))
 for(let i=0;i<n;i++){
  const col=n===5&&i<2?gold:mint
  const o=k.ball(.235,luminous(k,col,.143),dirs[i],g)
  o.name='domain'
  if(n===5&&i<2)moleculePart(o,'轴向电子域','上、下两个金色球分居中心两侧，方向相反，夹角为 180°。从任一轴向转到三个赤道方向中的任何一个，都要转 90°。')
  else if(n===5)moleculePart(o,'赤道电子域','沿上、下两球所在的轴观察，其余三个球围着中心均匀排开。一周 360° 分成三份，任意两个赤道方向的夹角都是 120°。')
  else moleculePart(o,geometries[n-2][0]+'电子域','这些球标出 '+n+' 个电子域的方向。以中心为顶点，能找到的夹角有 '+geometries[n-2][1]+'。')
  moleculePart(bondRod(k,center.position,dirs[i],.291,.235,shaft,'#157187',g),'成键方向','每根粗杆标出一个成键方向。单键、双键和三键都只占一个成键电子域。')
  for(let j=0;j<i;j++){
   if(n<=2||sites[i].dot(sites[j])<=-.99)continue
   const edge=bondRod(k,dirs[i],dirs[j],.235,.235,.013,'#6b9f9e',g)
   moleculePart(edge,'构型轮廓',n===5?
    '细线勾出三角双锥，赤道上的三条边围成两个锥共用的三角形。要读出 120°，看中心指向两个赤道顶点的粗杆。':
    '细线依次连接相邻的顶点，只用来辨认'+geometries[n-2][0]+'的外形。判断成键方向时只数中心伸出的粗杆。')
  }
 }
 const {supports,bead}=directionGauge(k,g,sites[0],sites[n===5?2:1],.633,shaft,gold,'电子域夹角尺',
  '从金色弧线的起点数，每整格为 10°。'+(n===4?'前十格合计 100°，末格略短，正四面体的理想夹角约为 109.47°。':
   n===5?'从轴向转到赤道方向正好走过九格，夹角为 90°。':n===6?'这里选的是相邻方向，夹角为 90°。相对方向成 180°。':'沿弧走完 '+(n===2?18:12)+' 格，两方向的夹角为 '+geometries[n-2][1]+'。'))
 studyPart(supports,'夹角尺支杆','沿弧线两端的短支杆找到它们连接的两根粗杆。支杆把刻度托到一旁，便于看清读数。数成键方向时只数从中心伸出的粗杆。')
 studyPart(bead,'夹角指示点','跟着亮点从弧线一端走到另一端，观察它扫过的角度。粗杆始终不动，亮点只演示这次选定的两个方向之间的转角。')
 k.label(geometries[n-2][0],[0,.241,0],mint,g)
 k.label(geometries[n-2][1],dirs[n===5?2:0],gold,g)
 panel(k,[2,3,4,5,6],n,-1.782,'电子域数量键','数圆点选择两个到六个电子域，再观察中心周围的方向和夹角怎样变化。')
}

function isomers(k,[i],s){
 k.view(i===3?[.386,.171,-.287,.077][s]:[.21,-.12,.068,.224][s],i===3?.193:.121,1.009)
 const g=k.group([0,.221,0])
 const paths=[
  [[0,0],[1,1],[2,0],[3,1]],
  [[0,0],[1,1],[2,0],[1,2]],
  [[0,0],[0,1],[0,2],[0,3]]
 ]
 const atoms=[new T.Vector3()],sign=[1],links=[[]],bonds=[]
 for(const [u,dir] of paths[i-1]){
  const v=atoms.length
  atoms.push(atoms[u].clone().addScaledVector(tetra[dir],sign[u]*1.303))
  sign.push(-sign[u])
  links[u].push(dir);links.push([dir])
  bonds.push([u,v])
 }
 const center=new T.Box3().setFromPoints(atoms).getCenter(new T.Vector3())
 const rotate=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,1).normalize(),axes[0])
 const frame=p=>i===3?p:p.applyQuaternion(rotate).applyAxisAngle(axes[0],-.733)
 const coords=atoms.map(p=>frame(p.clone().sub(center)))
 const hydrogen=k.mat('#e3b559',s===1||s===2?.411:1,.2,.234)
 const hLink=k.mat('#c69752',s===1||s===2?.263:1,.36,.239)
 const longest=i===1?[0,1,2,3,4]:i===2?[0,1,2,3]:[1,0,2]
 const carbons=['','端位碳 CH₃','链内碳 CH₂','支化点碳 CH','季碳 C']
 for(let j=0;j<atoms.length;j++){
  const pos=coords[j],highlight=s===1?links[j].length===pentanes[i-1][2]:s===2?longest.includes(j):false
  const c=k.ball(.253,highlight?mint:ink,pos,g),degree=links[j].length
  c.name='pentane-C';c.userData.degree=degree
  moleculePart(c,carbons[degree],'在'+pentanes[i-1][0]+'里有 '+links.filter(x=>x.length===degree).length+' 个这样的碳。每个与 '+degree+' 个碳直接相连，'+(degree===4?'四根键都连着碳，没有氢。':'剩下的 '+(4-degree)+' 根键连着氢。'))
  for(let h=0;h<4;h++)if(!links[j].includes(h)){
   const end=pos.clone().addScaledVector(frame(tetra[h].clone()),.864*sign[j])
   const o=moleculePart(k.ball(.157,hydrogen,end,g),'氢原子','每个氢只连一个碳。三种戊烷都有 12 个氢，各个碳上连的氢数却会随着支链变化。')
   o.name='pentane-H';o.userData.parent=j
   moleculePart(bondRod(k,pos,end,.253,.157,.04,hLink,g),'C—H 单键','五个碳一共可提供 20 个成键位置。四条碳碳单键占去 8 个位置，余下的 12 个各连一个氢。')
  }
 }
 // Carbon links have a common span. Widen both ends into the two
 // sockets without adding any apparent extra bonds to a branch point.
 const reach=1.303/2-sqrt(.253**2-.089**2)+.005
 const link=new T.LatheGeometry([[-reach,.089],[-.362,.074],[.362,.074],[reach,.089]]
  .map(([y,r])=>new T.Vector2(r,y)),12)
 // Both flared sockets are visible when the chain is taken apart.
 const caps=[-1,1].map(sign=>new T.CircleGeometry(.089,12).rotateX(-sign*PI/2).translate(0,sign*reach,0))
 const closed=mergeGeometries([link,...caps])
 link.setIndex(closed.index)
 for(const [name,attribute] of Object.entries(closed.attributes))link.setAttribute(name,attribute)
 const finish=luminous(k,'#118980',.103)
 for(const [u,v] of bonds){
  const o=k.mesh(link,finish,coords[u].clone().lerp(coords[v],.5),g)
  o.quaternion.setFromUnitVectors(axes[5],coords[v].clone().sub(coords[u]).normalize())
  o.name='pentane-link';o.userData.vertices=[u,v]
  if(longest.includes(u)&&longest.includes(v))moleculePart(o,'主链 C—C 单键','选一条不重复经过任何碳的最长路径。沿 '+(longest.length-1)+' 条碳碳单键走过 '+longest.length+' 个碳，别忘了出发的那个碳。')
  else moleculePart(o,'支链 C—C 单键','从选定的主链伸出 '+(5-longest.length)+' 条碳碳单键，每条都在主链上接了一个甲基。')
 }
 const [p,q,r]=longest.map(j=>coords[j])
 const normal=q.clone().sub(p).cross(r.clone().sub(q)).normalize()
 const offset=normal.multiplyScalar(normal.z<0?-.364:.364)
 const marker=moleculePart(beacon(k,p.clone().add(offset),gold,g,.084),'最长链指示点','从一个端位碳出发，沿选定的主链移动。经过的碳依次计数，到另一个端位碳时共计 '+longest.length+' 个。')
 k.tick(t=>{
  const v=t*(longest.length-1),pair=Math.min(Math.floor(v),longest.length-2)
  marker.position.lerpVectors(coords[longest[pair]],coords[longest[pair+1]],v-pair)
  marker.position.add(offset)
 })
 k.label(pentanes[i-1][0],coords[longest[0]],mint,g)
 k.label('最长碳链 '+longest.length+' 个碳',coords[longest.at(-1)],gold,g)
 moleculeChoices(k,i,-1.75,pentanes.map(([name,length])=>[name,length===5?'沿主链能从一端走到另一端，依次经过全部五个碳。':'主链经过 '+length+' 个碳。沿主链数一遍，再找出余下的 '+(5-length)+' 个碳。']))
}

function sticks(geometry,lines,m,g,r){
 // Write the final transforms directly. Do not build a second list of
 // midpoint, scale and Euler arrays for thousands of short bonds.
 const mesh=new T.InstancedMesh(geometry,m,lines.length)
 const mid=new T.Vector3(),direction=new T.Vector3(),size=new T.Vector3(r,1,r)
 const matrix=new T.Matrix4(),rot=new T.Quaternion()
 for(let i=0;i<lines.length;i++){
  mid.fromArray(lines[i][0])
  direction.fromArray(lines[i][1]).sub(mid)
  mid.addScaledVector(direction,.5)
  size.y=direction.length()
  rot.setFromUnitVectors(axes[5],direction.divideScalar(size.y))
  mesh.setMatrixAt(i,matrix.compose(mid,rot,size))
 }
 g.add(mesh)
 return mesh
}
function lacquer(color,rough=.267,clear=.37){
 return new T.MeshPhysicalMaterial({color,roughness:rough,clearcoat:clear,clearcoatRoughness:.187,metalness:.081})
}

// A cutaway patch of phospholipid bilayer. Each rounded head and pair of
// hydrocarbon tails is a schematic motif, not an atom count. All repeated
// details use instancing. A small water symbol carries the true H–O–H angle.
function membrane(k,[n],s){
 k.view([-.326,.193,-.227,.048][s],[.253,.333,.074,.117][s],1.056)
 const water=k.group(),heads=k.group(),tails=k.group()
 studyPart(water,membraneParts[0],'双层两侧都能找到水分子，每个水分子含一个氧原子和两个氢原子。观察它们靠近哪一排亲水头部，画面中的移动不表示实际扩散速率。')
 studyPart(heads,membraneParts[1],'磷脂的极性头部能与水发生有利的相互作用。沿膜的上下表面各能看到一排朝向水的头部。')
 studyPart(tails,membraneParts[2],'两层磷脂的非极性尾部相向排列，形成疏水核心。带电离子直接穿过这一区域在能量上很不利。')
 const core=Array.from({length:2},()=>({chains:[],beads:[]}))
 const caps=[],necks=[],bridges=[],links=[],oxygen=[],hydrogen=[],Hbond=[]
 const countX=12,countZ=5,dx=.506,dz=.473
 // Keep the whole pulsing marker in front of the outermost lipid row.
 // Water has its own marker centred on one oxygen's resting position.
 const front=2*dz+.27
 let headPin,waterPin
 const surface=(x,z)=>.09*sin(1.364*x)+.061*cos(2.276*z-.69*x)
 for(const sign of [-1,1])for(let col=0;col<countX;col++)for(let row=0;row<countZ;row++){
  const x=(col-5.5)*dx+.047*sin(row*2.871)+.032*sign,z=(row-2)*dz
  const bend=surface(x,z),jitter=.035*sin(row*46.313+col*7.375+sign)
  const height=1.103+jitter
  const head=[x,bend+sign*height,z]
  if(sign>0&&row===countZ-1&&col===3)headPin=[x,head[1],front]
  caps.push([head,[.241,.217,.222]])
  const neck=[x,bend+sign*(height-.202),z],fork=[]
  necks.push([neck,[.134,.094,.127]])
  for(let j=0;j<2;j++){
   const strand=core[j]
   let last
   for(let m=0;m<9;m++){
    const u=m/8
    const side=j?1:-1
    const kink=j?.104*Math.max(0,2*u-1):0
    const p=[x+.106*side+.029*(m%2?1:-1)+kink*.53,
     bend+sign*((1-u)*(height-.316)+u*.079),
     z+.028*sin(m*2.374+col)+kink+.023*u*cos(3*row)]
    strand.beads.push([p,m===8?.063:.0575])
    if(last)strand.chains.push([last,p])
    else{
     bridges.push([neck,p])
     fork.push(p)
    }
    last=p
   }
  }
  links.push(fork)
 }
 const glossy=new T.SphereGeometry(1,20,13)
 const connector=new T.CylinderGeometry(1,1,1,10,1,true)
 const strandLink=new T.CylinderGeometry(1,1,1,7,1,true)
 const layer=batch(k,glossy,lacquer('#00a69a',.209,.46),caps,heads)
 layer.name='polar-heads'
 studyPart([
  batch(k,new T.SphereGeometry(1,10,7),lacquer('#206c7c'),necks,heads),
  sticks(connector,bridges,k.mat('#997338',1,.28,.252),heads,.043)
 ],'头尾连接处','从一个亲水头部沿连接处找到两条疏水尾部。它们同属一个磷脂分子，这个分子具有两亲性。')
 studyPart(sticks(connector,links,k.mat('#bb7643',1,.23,.251),heads,.04),'尾链起点连线',
  '找出横跨两条尾链起点的短线。它帮你认出哪两条尾链属于同一个磷脂，不能据此推断两条尾链之间另有化学键。')
 const bead=new T.SphereGeometry(1,7,5)
 for(const [j,d] of core.entries()){
  const c=j?'#ffaf23':'#ef6737'
  const chain=sticks(strandLink,d.chains,lacquer(c),tails,.046)
  chain.name='tail-links-'+j
  const beads=batch(k,bead,k.mat(c,1,.092,.286),d.beads,tails)
  beads.name='tail-beads-'+j
 }
 // Individual water symbols are dispersed only on the two aqueous surfaces.
 for(const sign of [-1,1])for(let i=0;i<15;i++){
  // Reference the same bent surface as the heads. Reserve space for the
  // hydrogen tips as well as the full vertical and lateral drift.
  const x=-2.947+i*.421+.077*sin(i*27.31),z=1.107*sin(i*4.534+sign)
  const p=new T.Vector3(x,surface(x,z)+sign*(1.765+.113*cos(i*8.7+sign)),z)
  if(sign>0&&i===11)waterPin=p.toArray()
  oxygen.push([p.toArray(),.092])
  const q=new T.Quaternion().setFromEuler(new T.Euler(i*.845+sign*.143,.559*cos(i*3.717),i*.921))
  for(const a of [-1,1]){
   const d=new T.Vector3(a*sin(104.5*PI/360),cos(104.5*PI/360),0).applyQuaternion(q)
   const h=p.clone().addScaledVector(d,.12)
   hydrogen.push([h.toArray(),.056])
   Hbond.push([p.toArray(),h.toArray()])
  }
 }
 batch(k,glossy,lacquer('#eb4244'),oxygen,water).name='water-O'
 batch(k,new T.SphereGeometry(1,15,10),lacquer('#bedfeb'),hydrogen,water).name='water-H'
 studyPart(sticks(connector,Hbond,k.mat('#9abbd4'),water,.027),'水分子内的键',
  '看膜两侧的小球，每个红色氧原子用两条短杆连着两个浅蓝色氢原子。短杆表示水分子内部的共价键，随水分子一起移动。')
 const parts=[water,heads,tails]
 const pins=[waterPin,headPin,[1.332,0,front]]
 parts.forEach((g,j)=>{
  activate(k,g,j+1,n)
  k.label(membraneParts[j],pins[j],j+1===n?gold:mint)
 })
 k.label('膜另一侧的水',[-1.837,-1.613,.474],cyan)
 const mark=studyPart(badge(k,pins[n-1],n===3?.405:.311),'膜区标记','金环指向'+membraneParts[n-1]+'。沿膜的厚度方向观察，从一侧水环境到另一侧会依次遇到哪些部分？')
 untextured(...parts,mark)
 k.tick(t=>water.position.set(.067*sin(t*tau),.048*cos(2*t*tau),.059*sin(t*tau)))
}


// Close the two cut faces of each scale arc. Keep the cap normals sharp
// and reuse the exact rim coordinates, including at the moving end.
function dialArc(radius,tube,steps,angle){
 const arc=new T.TorusGeometry(radius,tube,8,steps,angle)
 const caps=[0,1].map(end=>{
  const cap=new T.CircleGeometry(tube,8).rotateX(end?-PI/2:PI/2)
  cap.translate(radius,0,0).rotateZ(end*angle)
  for(let j=0;j<=8;j++){
   const ring=(end?8-j:j)*(steps+1)+end*steps
   cap.attributes.position.copyAt(j+1,arc.attributes.position,ring)
  }
  return cap
 })
 const joined=mergeGeometries([arc,...caps])
 arc.setIndex(joined.index)
 for(const [name,attribute] of Object.entries(joined.attributes))arc.setAttribute(name,attribute)
 return arc
}

// Both the tilted ball-and-stick model and the axial Newman projection
// derive from the same three front and three rear C–H directions.
function ethane(k,[a],s){
 k.view(0,0,1.03)
 const scene=k.group([-1.82,.031,0]),chart=k.group([1.839,.031,0])
 scene.rotation.set(...[[-.3,-.58,.18],[-.4,-.53,.02],[.2,-.68,.34],[.3,-.58,.74]][s])
 // Keep the lesson's ideal tetrahedral directions, using the measured
 // C–C to C–H length ratio from NIST CCCBDB for the ball-and-stick drawing.
 // https://cccbdb.nist.gov/exp2x.asp?casno=74840&charge=0
 const ch=1.008,centerZ=ch*1.536/1.091/2,polar=tau/12,rad=a*PI/180
 const cobalt=lacquer('#057f93'),amber=lacquer('#fa8c19'),metal=lacquer('#456071')
 const axis=moleculePart(k.group([0,0,0],scene),'C—C 单键与转轴','两端的碳各连三个氢。沿这根单键看，转动后端只改变两组氢的相对方向。模型按实测键长比绘制，键角仍采用理想四面体角。')
 const sleeve=metal.clone()
 sleeve.color.set('#93b4bf')
 k.rod([0,0,-centerZ+.313],[0,0,centerZ-.313],.112,metal,axis).name='C—C 键杆'
 for(const side of [1,-1]){
  const z=side*(centerZ-.283)
  k.rod([0,0,z],[0,0,z-side*.117],.128,sleeve,axis)
  k.rod([0,0,z-side*.064],[0,0,z-side*.088],.133,side===1?cobalt:amber,axis)
 }
 const dial=moleculePart(k.group([0,0,0],chart),'二面角刻度与读数',
  '两只金环标出用来读角的一对键。每小格为 10°，现在是 '+a+'°，属于'+torsionState(a)+'。拖动橙色端点可看完一个 120° 周期。')
 // Thin track extends beyond all front and rear spokes. Read the marked end
 // to distinguish torsion 0° from a full equivalent 120° turn.
 const rail=k.mesh(dialArc(1.67,.024,72,tau/3),slate,[0,0,.111],dial)
 rail.rotation.z=polar
 const setAngle=(x,y)=>{
  const u=Math.atan2(y-.031,x-1.839)
  return {0:clamp(Math.round((u-polar)*18/PI)*10,0,120)}
 }
 k.dragXY(rail,Object.assign((x,y)=>setAngle(x,y),{planeZ:rail.position.z}))
 // Mark only the swept part of the scale. The two gold rings identify
 // which pair of otherwise equivalent bonds defines the displayed angle.
 if(a>0){
  k.mesh(dialArc(1.585,.023,a/2,rad),luminous(k,gold),[0,0,.071],dial).rotation.z=polar
 }
 for(let j=0;j<=12;j++){
  const angle=polar+j*PI/18
  const m=k.rod([1.63*cos(angle),1.63*sin(angle),.111],[(j%3?1.711:1.78)*cos(angle),(j%3?1.711:1.78)*sin(angle),.111],j%3?.013:.021,slate,dial)
  k.bind(m,0,j*10)
 }
 const backView='后碳圆与橙色投影',frontView='前碳点与青色投影'
 const backNote='外圆代表后碳。三条橙线从圆周向外伸，投影彼此相隔 120°。末端稍长便于在重叠式中看清橙色。'
 const frontNote='中心点代表靠近观察者的前碳。三条青线从中心出发，相隔 120°。带金环的青色端点给出读角的起始方向。'
 const circle=moleculePart(k.ring(.501,.044,slate,[0,0,0],chart),backView,backNote)
 circle.rotation.x=0
 moleculePart(k.ball(.126,metal,[0,0,.102],chart),frontView,frontNote)
 const joint=new T.CylinderGeometry(.067,.087,ch*.096,16)
 for(const side of [1,-1]){
  const front=side===1,Z=side*centerZ,tone=front?cobalt:amber
  const end=front?'前端':'后端',color=front?'青色':'橙色'
  const C=moleculePart(k.ball(.321,metal,[0,0,Z],scene),end+'碳原子',front?
   '从前碳望向后碳，前碳对应纽曼投影的中心点。它连着三根青色 C—H 键和一根 C—C 键。':
   '从前方沿轴看，后碳被前碳挡住。纽曼投影把它画作圆，三根橙色 C—H 键连在圆周上。')
  C.name='carbon'
  const projection=moleculePart(k.group([0,0,front?.116:-.061],chart),front?frontView:backView,front?frontNote:backNote)
  const sticks=moleculePart(k.group([0,0,0],scene),end+' C—H 单键',
   '三根'+color+'单键都从'+end+'碳伸出。金色窄环标出用来量二面角的那根键。三维键角约为 109.47°，沿轴看相邻两键的投影夹角为 120°。')
  for(let i=0;i<3;i++){
   const u=i*tau/3+polar+(front?0:rad),x=cos(u),y=sin(u)
   const ux=ch*x*sqrt(8/9),uy=ch*y*sqrt(8/9),uz=Z+side*ch/3
   const H=moleculePart(k.ball(.194,tone,[ux,uy,uz],scene),end+'氢原子',
    '三个'+color+'小球标出同一个甲基中的氢。'+(front?'改变二面角时，前端作为固定参照。':'改变二面角时，三个后端氢一起绕碳碳键旋转。'))
   H.name=front?'front-H':'rear-H'
   H.userData.index=i
   const along=t=>[ux*t,uy*t,Z+(uz-Z)*t]
   k.rod(along(.307),along(.825),.064,tone,sticks).name=end+'键杆'+(i+1)
   const collar=k.mesh(joint,sleeve,along(.341),sticks)
   collar.quaternion.setFromUnitVectors(axes[5],vec([ux,uy,uz-Z]).normalize())
   if(i===0)k.rod(along(.725),along(.771),.082,luminous(k,gold),sticks)
   const L=front?1.083:i===0?1.467:1.361
   const bond=k.rod([front?0:x*.491,front?0:y*.491,0],[x*L,y*L,0],.054,tone,projection)
   const o=k.ball(!front&&i===0?.13:.104,tone,[x*L,y*L,0],projection)
   o.name=front?'front-end':'rear-end'
   o.userData.index=i
   if(!front&&i===0){
    // Join the selected rear endpoint to the scale in front of the gold
    // arc. Its tip sweeps exactly above the tick at the selected angle.
    k.rod([0,0,.104],[0,0,.238],.023,tone,o)
    k.rod([0,0,.238],[x*(1.67-L),y*(1.67-L),.238],.023,tone,o)
    k.label('后端 H · 橙色',[ux,uy,uz],gold,scene)
    setAngle.planeZ=projection.position.z
    k.dragXY(o,setAngle);k.dragXY(bond,setAngle)
    // Leave the two rings on opposite outer faces of the projection.
    // Even at peak expansion neither intersects its spoke or the dial.
    badge(k,[x*L,y*L,-.095],.179,projection)
    k.label(a+'° · '+torsionState(a),[x*L,y*L,.1],gold,chart)
   }
   if(front&&i===0){
    k.label('前端 H · 青色',[ux,uy,uz],mint,scene)
    badge(k,[x*L,y*L,.095],.15,projection)
   }
  }
 }
 k.label('轴向投影',[0,-.533,.082],mint,chart)
}

// Keep the sphere radius exact, but put a ring of vertices on the body
// diagonals, where an ordinary latitude grid leaves a faceted air gap.
function contactSphere(radius,corner){
 const span=corner?PI/2:PI,rows=corner?18:24,columns=corner?24:32
 const geo=new T.SphereGeometry(radius,columns,rows,0,corner?PI/2:tau,0,span)
 const {position,normal}=geo.attributes
 for(const sign of corner?[1]:[1,-1]){
  const y=sign/sqrt(3),row=Math.round(Math.acos(y)*rows/span)
  for(let j=0;j<=columns;j++){
   const i=row*(columns+1)+j,phi=j*(corner?PI/2:tau)/columns
   const x=-cos(phi)*sqrt(2/3),z=sin(phi)*sqrt(2/3)
   normal.setXYZ(i,x,y,z)
   position.setXYZ(i,radius*x,radius*y,radius*z)
  }
 }
 return geo
}
function octantCuts(octant){
 const v=octant.attributes.position,{widthSegments:w,heightSegments:h}=octant.parameters
 const points=[],triangles=[]
 function face(count,vertex,reverse){
  const center=points.length/3
  points.push(0,0,0)
  for(let j=0;j<=count;j++){
   const i=vertex(j)
   points.push(v.getX(i),v.getY(i),v.getZ(i))
   if(j){
    const a=center+j
    if(reverse)triangles.push(center,a+1,a)
    else triangles.push(center,a,a+1)
   }
  }
 }
 face(h,j=>j*(w+1),true)
 face(w,j=>h*(w+1)+j,true)
 face(h,j=>j*(w+1)+w,false)
 const cuts=new T.BufferGeometry()
 cuts.setAttribute('position',new T.Float32BufferAttribute(points,3))
 cuts.setIndex(triangles)
 cuts.computeVertexNormals()
 return cuts
}
function bcc(k,[a],s){
 k.view([.45,.704,.324,-.469][s],[.362,.292,.421,.243][s],1.017)
 const unit=.00685,edge=a*unit,h=edge/2,r=bccRadius(a)*unit
 const center=k.mesh(contactSphere(r,false),k.mat('#00ab99',s===0?.91:.561,.12,.246))
 center.name='center'
 studyPart(center,'体心球','立方体中央的完整球属于这一个晶胞。它与八个顶点球相切，最近邻的球心距都是 2r。')
 const points=[],octant=contactSphere(r,true)
 const skin=lacquer('#ff941e'),slice=k.mat('#ffbb57',1,.173,.377)
 slice.side=T.DoubleSide
 const section=octantCuts(octant)
 const exposed=skin.clone(),windowCut=slice.clone()
 for(const m of [exposed,windowCut]){
  m.transparent=true
  m.opacity=.61
  m.depthWrite=false
 }
 for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
  const p=[h*x,h*y,h*z]
  points.push(p)
  const part=k.group(p)
  part.scale.set(x,-y,-z)
  part.name='corner'
  const onTrace=x===y&&z===-x
  if(onTrace)studyPart(part,'对角线两端的顶点球','这两块半透明的八分之一球位于同一条体对角线的两端。从各自的顶点到相切点，长度都是 r。')
  else studyPart(part,'其余六个顶点球','每个顶点由八个晶胞共用。这里的六块和体对角线两端的两块各占球的八分之一，合起来正好是一个整球。')
  k.mesh(octant,onTrace?exposed:skin,[0,0,0],part)
  k.mesh(section,onTrace?windowCut:slice,[0,0,0],part)
 }
 const edges=[]
 for(let i=0;i<8;i++)for(let j=i+1;j<8;j++){
  if(Math.abs(vec(points[i]).distanceTo(vec(points[j]))-edge)<1e-7)edges.push(k.rod(points[i],points[j],.022,ink))
 }
 studyPart(edges,'晶胞棱线','十二条等长的棱围成立方体。沿棱相邻的两顶点球心相距 a，大于直径 2r，因而不相切。')
 const p=vec(points[1]),q=vec(points[6])
 const contact=p.clone().multiplyScalar(.5),other=q.clone().multiplyScalar(.5)
 studyPart([k.rod(p,contact,.029,slate),k.rod(other,q,.029,slate)],'顶点球半径','体对角线在两个顶点球内各经过一段半径。把两段相加，恰好也等于一个直径。')
 studyPart(k.rod(contact,other,.029,ink),'体心球直径','两个红圈的圆心都在体心球表面。连接这两点的线段通过球心，长为 2r。')
 // Leave a clear bore around each exact tangency. The moving light
 // remains visible when it reaches the centre of either contact ring.
 const axis=q.clone().normalize(),ringRadius=.205
 const ring=new T.TorusGeometry(ringRadius,.014,10,48),red=luminous(k,coral)
 for(const at of [contact,other]){
  const mark=k.mesh(ring,red,at)
  mark.quaternion.setFromUnitVectors(axes[1],axis)
  studyPart(mark,'相切点标记','每个红圈的中心标出两球的相切点。它到顶点球心和体心的距离相等，都是一个半径。')
 }
 const marker=beacon(k,p,coral,k.root,.068)
 studyPart(marker,'体对角线','光点从一个顶点经过体心走到相对顶点，依次走过一个半径、一个直径和一个半径，故 √3a＝4r。')
 k.tick(t=>marker.position.lerpVectors(p,q,t))
 const x0=-2.042,y=-1.899,span=4.084
 const scale=[],stops=[]
 for(let i=0;i<7;i++){
  const pt=[x0+span*i/6,y,0],value=250+i*25
  const radius=a===value?.126:.067,o=k.ball(radius,a===value?gold:ink,pt)
  if(i){
   const prev=stops[i-1]
   scale.push(bondRod(k,prev.position,o.position,prev.geometry.parameters.radius,radius,.039,slate,k.root))
  }
  stops.push(o)
  if(a===value){
   studyPart(o,'当前棱长','金色滑块指向 '+a+' pm。沿调节尺左右拖动，观察晶胞的棱长与球半径怎样一起变化。')
   k.dragXY(o,x=>({0:250+25*clamp(Math.round((x-x0)*6/span),0,6)}))
  }else{
   studyPart(o,'棱长刻度点','七个位置从左到右依次对应 250 到 400 pm。点选深色小球就能切换到对应棱长。')
   k.bind(o,0,value)
  }
 }
 studyPart(scale,'棱长调节尺','每档相差 25 pm。改变棱长时，球半径和棱长按相同比例变化，球体积与晶胞体积之比保持不变。')
 k.label('棱长 '+a+' pm',[0,h,h],mint)
 k.label('顶点的 1/8 球',points[1],gold)
 k.label('体心球',[0,0,0],mint)
 k.label('相切点',contact,coral)
}

function octa(k,[i],s){
 k.view([.496,.626,.316,.377][s],[.334,.243,.122,.269][s],1.157)
 const R=1.652,shaft=.063,sites=axes.map(q=>q.clone().multiplyScalar(R))
 const center=k.ball(.334,lacquer('#505469'),[0,0,0])
 center.name='metal'
 moleculePart(center,'中心金属 M','六个单齿配体环绕同一个金属中心，配位数为 6。测量两个配体的夹角时，顶点都在 M。')
 const A=lacquer('#00ac99'),B=lacquer('#f78417')
 for(const [j,p] of sites.entries()){
  const isB=j===5||j===i-1
  const o=k.ball(.258,isB?B:A,p)
  o.name=isB?'ligand-B':'ligand-A'
  if(j===5)moleculePart(o,'固定配体 B','把这个 B 固定在上方作为参照。在其余五个位置里找出正对它的那一个。')
  else if(isB)moleculePart(o,'可换位配体 B','第二个 B 在 '+i+' 号位置，与上方的 B '+(i===5?'相对，形成反式。':'相邻，形成顺式。'))
  else moleculePart(o,'四个配体 A','四个 A 占据其余四个顶点。点选其中一个，就能让第二个 B 与它交换位置。')
  const stalk=bondRod(k,center.position,p,.334,.258,shaft,isB?'#b1793e':'#43797e')
  if(isB)moleculePart(stalk,'M—B 配位键','沿两条橙色杆从金属中心朝外看。两个 B 的方向'+(i===5?'正好相反，夹角为 180°。':'彼此垂直，夹角为 90°。'))
  else moleculePart(stalk,'M—A 配位键','四根青色杆从 M 指向 A。'+(i===5?'反式中四个 A 与 M 共面，形成一个正方形。':'顺式中有两个 A 彼此相对，另两个 A 分别与一个 B 相对。'))
  if(j<5){k.bind(o,0,j+1);k.bind(stalk,0,j+1)}
  for(let l=0;l<j;l++)if(Math.abs(axes[j].dot(axes[l]))<1e-6)moleculePart(bondRod(k,p,sites[l],.258,.258,.016,'#639290'),'正八面体轮廓','十二条细线勾勒八个三角形面。细线连接相邻顶点，不表示配体之间存在化学键。')
 }
 directionGauge(k,k.root,axes[5],axes[i-1],.733,shaft,coral,'B—M—B 夹角尺',
  '从固定配体的方向转到第二个 B 的方向。每小格 10°，走过 '+ligandAngles[i-1]/10+' 格，夹角是 '+ligandAngles[i-1]+'°。')
 k.label('固定的 B',sites[5],gold)
 k.label('B · '+(i===5?'反式':'顺式'),sites[i-1],gold)
 k.label('M · '+ligandAngles[i-1]+'°',[0,0,0],coral)
 k.label('A · 可点选',sites[i===1?2:0],mint)
}
export const biosphereModels={butterfly,bean,leaf,molarmass,chloroplast,sarcomere,vsepr,isomers,membrane,ethane,bcc,octa}

