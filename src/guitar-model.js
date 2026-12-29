import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {stringTone} from './music.js'
import {studyPart} from './study-part.js'

const {PI,sin,cos}=Math
const bridge=-2.43,nut=2.13,scale=nut-bridge
const fretAt=n=>bridge+scale*2**(-n/12)
const lineY=(i,x)=>(2.5-i)*(.113-.029*(x-bridge)/scale)
const soundHole=-1.55
const postRadius=.042,turnSteps=32
const gauge=i=>i===1?.012:.0095-.0008*i
const pinX=bridge-.142,plateBottom=.217

// Share each joint's cross section, including the turn from the pin slot
// up to the saddle. Pitch rotates the section around the transverse axis.
function strand(k,points,r,m,g,name,cap=0){
 const [x0,y0,z0]=points[0],vertices=[],indices=[]
 for(const [i,[x,y,z,heading=0,pitch=0]] of points.entries()){
  for(let j=0;j<8;j++){
   const offset=r*cos(j*PI/4),rise=r*sin(j*PI/4)
   vertices.push(x-x0-offset*sin(heading)-rise*sin(pitch),y-y0+offset*cos(heading),z-z0+rise*cos(pitch))
   if(i){
    const a=i*8+j,b=i*8+(j+1)%8
    indices.push(a-8,b-8,a,b-8,b,a)
   }
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.addGroup(0,indices.length)
 if(cap){
  // The cut end needs a flat normal independent of the curved sidewall.
  const a=vertices.length/3,src=cap<0?0:(a-8)*3
  vertices.push(...vertices.slice(src,src+24))
  geometry.addGroup(indices.length,18)
  for(let j=1;j<7;j++){
   if(cap<0)indices.push(a,a+j+1,a+j)
   else indices.push(a,a+j,a+j+1)
  }
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geometry.setIndex(indices);geometry.computeVertexNormals()
 const mesh=k.mesh(geometry,m,[x0,y0,z0],g)
 mesh.name=name
 return mesh
}

function tuningPart(nodes){
 studyPart(nodes,'卷弦柱与绕弦','看琴弦怎样绕在卷弦柱上。转动卷弦柱能收放琴弦，改变张力。柱上的弦圈在上弦枕外，不计入有效弦长。')
}

function winding(k,from,post,r,m,g,index){
 const {x,y}=post.position
 const side=Math.sign(y),dx=x-from[0],dy=side*(y-from[1])
 const radius=postRadius+r
 const start=Math.atan2(dy,dx)-Math.asin(radius/Math.hypot(dx,dy))-PI/2
 // Align the shaft's facets with the inner edges of the winding. The lead
 // arrives tangent to the post and the two turns sit flush along each face.
 post.rotateY(PI/2+side*start)
 const coil=Array.from({length:2*turnSteps+1},(_,j)=>{
  const t=j/(2*turnSteps),a=start+t*4*PI
  return [x+radius*cos(a),y+side*radius*sin(a),.382+.058*t,side*(a+PI/2)]
 })
 strand(k,[from,coil[0]],r,m,g,'lead-'+index)
 const turns=strand(k,coil,r,m,g,'coil-'+index,1)
 tuningPart([post,turns])
 return coil[0]
}

// Uniformly spaced grain in model coordinates, including the curved sides.
// Data textures keep the model usable by the offline geometry checker.
function grainMap(){
 const w=192,h=256,bytes=new Uint8Array(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const a=2*PI*x/w,b=2*PI*y/h
  const q=b+.016*sin(a)*cos(4*b)+.008*cos(3*a+b)
  const v=Math.round(231+11*sin(53*q)+8*cos(82*q)+5*cos(9*q))
  const offset=4*(y*w+x)
  bytes[offset]=bytes[offset+1]=bytes[offset+2]=v
  bytes[offset+3]=255
 }
 const tex=new T.DataTexture(bytes,w,h)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(.22,.5)
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}

function outline(){
 const s=new T.Shape()
 s.moveTo(-3.61,0)
 s.bezierCurveTo(-3.61,1.01,-3.18,1.42,-2.50,1.42)
 s.bezierCurveTo(-1.87,1.42,-1.86,.862,-1.49,.862)
 s.bezierCurveTo(-1.23,.862,-1.16,1.064,-.886,1.064)
 s.bezierCurveTo(-.364,1.064,-.155,.633,-.155,0)
 s.bezierCurveTo(-.155,-.633,-.364,-1.064,-.886,-1.064)
 s.bezierCurveTo(-1.16,-1.064,-1.23,-.862,-1.49,-.862)
 s.bezierCurveTo(-1.86,-.862,-1.87,-1.42,-2.50,-1.42)
 s.bezierCurveTo(-3.18,-1.42,-3.61,-1.01,-3.61,0)
 return s
}
function edging(r,atNeck=false){
 const shape=outline()
 const inset=shape.getPoints(16).map(p=>new T.Vector2((p.x+1.87)*r-1.87,p.y*r))
 if(!atNeck){
  shape.holes.push(new T.Path(inset.reverse()))
  return shape
 }
 // Cut both ends of the binding flush with the sides of the fingerboard.
 const open=points=>{
  const i=points.findIndex(p=>p.x>-.5&&p.y<.298)
  const a=points[i-1],b=points[i],end=a.clone().lerp(b,(.298-a.y)/(b.y-a.y))
  const half=points.slice(0,i).concat(end)
  return half.slice(1).reverse().map(p=>new T.Vector2(p.x,-p.y)).concat(half)
 }
 return new T.Shape(open(shape.getPoints(16)).concat(open(inset).reverse()))
}
function polygon(points){return new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))}

// Flat fingerboard bed, rounded back, and two square-ended joints.
// Each station specifies x, half-width, half-width of the back flat,
// back height and the transition from the playing profile to a block.
function neckBlank(){
 const top=.3,stations=[
  [-.14,.274,.155,.042,1],[.046,.274,.155,.042,.29],
  [.237,.274,.046,.042,0],[1.921,.274,.046,.042,0],
  [2.005,.266,.059,.042,.14],[2.068,.245,.078,.054,.54],[2.129,.236,.091,.066,1]
 ]
 const vertices=[],uv=[],indices=[]
 function point(x,y,z,v=y){
  vertices.push(x,y,z);uv.push(x,v)
  return vertices.length/3-1
 }
 const quad=(a,b,c,d)=>indices.push(a,b,c,a,c,d)
 let first,previous
 for(const [x,w,flat,low,block] of stations){
  // The top has its own normals; the sides flow into the back.
  const row=[point(x,-w,top),point(x,w,top)]
  for(const s of [1,-1])for(let i=0;i<=8;i++){
   const t=s===1?i/8:1-i/8,a=t*PI/2
   const u=T.MathUtils.lerp(cos(a),Math.min(1,2-2*t),block)
   const v=T.MathUtils.lerp(sin(a),Math.min(1,2*t),block)
   row.push(point(x,s*T.MathUtils.lerp(flat,w,u),T.MathUtils.lerp(top,low,v),s*(flat+.37*(1-t))))
  }
  if(previous)for(let i=1;i<row.length;i++){
   if(i!==2)quad(previous[i-1],row[i-1],row[i],previous[i])
  }
  first??=row;previous=row
 }
 // Triangulate the end faces against the actual section vertices so
 // even the straight edges of the closed joints have no T-junctions.
 const section=row=>row.slice(2).map(i=>vertices.slice(3*i,3*i+3))
 function face(points,u,v){
  const flat=points.map(p=>new T.Vector2(p[u],p[v]))
  const start=vertices.length/3
  for(const p of points){vertices.push(...p);uv.push(p[u],p[v])}
  for(const tri of T.ShapeUtils.triangulateShape(flat,[]))for(const i of tri)indices.push(start+i)
 }
 face(section(previous),1,2)
 // Use the same sampled rim as the soundboard, including the two
 // intermediate bends on each side. A flat butt would touch only at y=0.
 const [,r,,z]=stations[0],edge=outline().getPoints(16)
 const i=edge.findIndex(p=>p.x>-.2&&p.y<r)
 const a=edge[i-1],b=edge[i],tip=a.clone().lerp(b,(r-a.y)/(b.y-a.y))
 const rim=[tip,...edge.slice(i,-i),new T.Vector2(tip.x,-r)]
 const ends=section(first)
 const high=rim.map(p=>[p.x,p.y,top]),low=rim.map(p=>[p.x,p.y,z])
 face([...high,ends.at(-1),ends[0]],0,1)
 face([...ends.filter(p=>p[2]===z),...low.slice().reverse()],1,0)
 face([low[0],high[0],...ends.filter(p=>p[1]===r)],2,0)
 face([high.at(-1),low.at(-1),...ends.filter(p=>p[1]===-r)],0,2)
 for(let j=1;j<rim.length;j++)face([low[j],high[j],high[j-1],low[j-1]],2,1)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setIndex(indices)
 geometry.computeVertexNormals()
 return geometry
}

// Extruded boards and rounded fittings arrive as flat triangle lists.
// Compact the exact records in place. The sum selects a candidate only:
// collisions, hard edges and UV seams always retain separate vertices.
function indexWood(g){
 if(g.index)return
 const {position:p,normal:n,uv}=g.attributes
 if(!uv||!n||p.count>65535)return
 const seen=new Map(),indices=new Uint16Array(p.count)
 let count=0
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),key=x+y+z
  let j=seen.get(key)
  if(j===undefined||x!==p.getX(j)||y!==p.getY(j)||z!==p.getZ(j)||
   n.getX(i)!==n.getX(j)||n.getY(i)!==n.getY(j)||n.getZ(i)!==n.getZ(j)||
   uv.getX(i)!==uv.getX(j)||uv.getY(i)!==uv.getY(j)){
   j=count++
   seen.set(key,j)
   p.copyAt(j,p,i);n.copyAt(j,n,i);uv.copyAt(j,uv,i)
  }
  indices[i]=j
 }
 for(const [name,a] of Object.entries(g.attributes))
  g.setAttribute(name,new T.BufferAttribute(a.array.slice(0,count*a.itemSize),a.itemSize))
 g.setIndex(new T.BufferAttribute(indices,1))
}

// The pin bores and string slots share one continuous wall through the
// bridge, soundboard and backing plate. The string exits towards the saddle.
function bored(shape){
 for(let i=0;i<6;i++){
  const y=lineY(i,bridge),gap=gauge(i)+.002,angle=Math.asin(gap/.028)
  const slot=new T.Path(Array.from({length:17},(_,j)=>{
   const a=angle+(PI-angle)*j/8
   return new T.Vector2(pinX+.028*cos(a),y+.028*sin(a))
  }))
  slot.lineTo(pinX+.039+2*gap,y-gap)
  slot.lineTo(pinX+.039+2*gap,y+gap)
  slot.closePath()
  shape.holes.push(slot)
 }
 return shape
}

// Every channel follows its own lead angle, including the two outer
// strings that first turn inward on the way to their tuning posts.
function nutShoulders(k,ends,ivory,parent){
 const edge=(i,f,side)=>{
  const [x,y]=ends[i],y0=lineY(i,nut)
  return y0+f*.062*(y-y0)/(x-nut)+side*(gauge(i)+.0016)
 }
 const shoulders=[]
 for(let i=0;i<=6;i++){
  const bottom=f=>i<6?edge(i,f,1):-.236
  const top=f=>i>0?edge(i-1,f,-1):.236
  shoulders.push(polygon([[0,bottom(0)],[.062,bottom(1)],[.062,top(1)],[0,top(0)]]))
 }
 const geo=new T.ExtrudeGeometry(shoulders,{depth:.009,bevelEnabled:false})
 const pos=geo.attributes.position
 for(let i=0;i<pos.count;i++)pos.setZ(i,pos.getZ(i)-pos.getX(i)*.033/.062)
 geo.computeVertexNormals()
 k.mesh(geo,ivory,[nut,0,.442],parent).name='nut-guides'
}

function fretWire(){
 // A narrow rounded crown defines a unique bearing line. Both bevels
 // retreat from the board edge without cutting into the outer strings.
 const shape=new T.Shape()
 shape.moveTo(-.0105,-.015)
 shape.lineTo(.0105,-.015)
 shape.lineTo(.0105,.0045)
 shape.absarc(0,.0045,.0105,0,PI,false)
 shape.closePath()
 const geo=new T.ExtrudeGeometry(shape,{depth:.548,curveSegments:6,bevelEnabled:false})
 geo.translate(0,0,-.274).rotateX(PI/2)
 const pos=geo.attributes.position
 for(let i=0;i<pos.count;i++){
  const y=pos.getY(i)
  pos.setY(i,y-Math.sign(y)*.009*(pos.getZ(i)+.015)/.03)
 }
 geo.computeVertexNormals()
 return geo
}

// Deform only the tube centreline. Both bearing surfaces stay fixed.
function sounding(k,start,end,r,m,g,name){
 const points=Array.from({length:65},(_,i)=>start.map((v,j)=>T.MathUtils.lerp(v,end[j],i/64)))
 const mesh=strand(k,points,r,m,g,name)
 const pos=mesh.geometry.attributes.position.setUsage(T.DynamicDrawUsage)
 const rest=Float32Array.from({length:pos.count},(_,i)=>pos.getY(i))
 const modes=Float64Array.from({length:64},(_,i)=>sin(PI*i/64))
 mesh.frustumCulled=false
 let previous=0
 const deform=amp=>{
  if(amp===previous)return
  previous=amp
  for(let i=1;i<64;i++){
   const offset=amp*modes[i]
   for(let j=i*8;j<i*8+8;j++)pos.setY(j,rest[j]+offset)
  }
  pos.needsUpdate=true
 }
 mesh.geometry.computeBoundingSphere();mesh.geometry.boundingSphere.radius+=.252
 // A string can project to less than a pixel on a phone. Follow the
 // deformed centreline for picking, without thickening the rendered wire.
 const a=new T.Vector3(),b=new T.Vector3(),onRay=new T.Vector3(),onWire=new T.Vector3()
 mesh.raycast=function({ray,near,far},hits){
  let nearest=Infinity
  for(let i=0;i<=64;i++){
   b.fromBufferAttribute(pos,i*8)
   b.y-=r
   b.applyMatrix4(this.matrixWorld)
   if(i){
    const gap=ray.distanceSqToSegment(a,b,onRay,onWire)
    const distance=ray.origin.distanceTo(onRay)
    if(gap<.16**2&&distance>=near&&distance<=far&&distance<nearest)nearest=distance
   }
   a.copy(b)
  }
  if(Number.isFinite(nearest))hits.push({distance:nearest,point:ray.at(nearest,new T.Vector3()),object:this})
 }
 return {mesh,deform}
}

export function guitar(k,[fret,tension],step){
 const {base,frequency,length}=stringTone(fret,tension)
 const stop=bridge+scale*length/.65
 const {soft,mesh,group,mat}=k
 // The three finishes tint the same grain. Keep its texture local to
 // this instrument so reloading a lesson cannot dispose a live map.
 const grain=grainMap()
 const timber=color=>Object.assign(mat(color,1,.03,.35),{map:grain})
 const maple=timber('#ffbb5a'),rose=timber('#71301e'),spruce=timber('#e29b47')
 const ebony=mat('#251d28',1,.06,.38),ivory=mat('#fff0c4',1,.12,.29)
 const nickel=mat('#d8e2ee',1,.76,.235),brass=mat('#f8af42',1,.72,.27)
 const blue=mat('#126796',1,.51,.32),cyan=k.basic('#02b4c1'),active=k.basic('#ff6316')
 const wood=group([0,-.115,0])
 wood.rotation.z=.161
 const section=(name,note)=>{
  const g=group([0,0,0],wood)
  g.name=name;g.userData.assembly={name,note}
  return g
 }
 function slab(shape,z,d,m,g){
  return mesh(new T.ExtrudeGeometry(shape,{depth:d,steps:1,curveSegments:16,bevelEnabled:false}),m,[0,0,z],g)
 }
 // Only anonymous rigid fittings within a single assembly share a draw.
 // Named pins, posts and fret wires keep their individual transforms.
 function repeat(geometry,material,centres,parent,name='',orient){
  const parts=new T.InstancedMesh(geometry,material,centres.length)
  const matrix=new T.Matrix4()
  parts.name=name
  centres.forEach((center,i)=>{
   orient?.(matrix,i)
   parts.setMatrixAt(i,matrix.setPosition(...center))
  })
  parent.add(parts)
  return parts
 }
 const disks=new Map()
 function diskGeometry(r,d){
  // Small inlays and hardware do not need the full 64 sides of a large drum.
  const sides=r<=.016?12:r===postRadius?turnSteps:24,key=r+':'+d
  if(!disks.has(key))disks.set(key,new T.CylinderGeometry(r,r,d,sides))
  return disks.get(key)
 }
 function disk(x,y,z,r,d,m,g){
  const part=mesh(diskGeometry(r,d),m,[x,y,z+d/2],g)
  part.rotation.x=PI/2
  return part
 }
 function inlays(points,z,r,d,m,g){
  return repeat(diskGeometry(r,d),m,points.map(([x,y])=>[x,y,z+d/2]),g,'',t=>t.makeRotationX(PI/2))
 }
 function bearing(profile,width,parent,name){
  // Extrude a longitudinal cut through the saddle / nut across all six strings.
  const piece=slab(polygon(profile),0,width,ivory,parent)
  piece.rotation.x=PI/2;piece.position.y=width/2;piece.name=name
 }
 const board=section('面板与音孔','琴桥把弦的振动传给面板。音孔让箱内外的空气相通，箱体与面板一起影响音色。')
 const front=outline(),hole=new T.Path()
 hole.absarc(soundHole,0,.344,0,PI*2,false)
 front.holes.push(hole)
 slab(bored(front),.256,.044,maple,board).name='soundboard'
 for(const [r,w,m] of [[.351,.007,ebony],[.373,.008,rose],[.398,.014,blue],[.423,.005,ebony],[.436,.006,ivory]]){
  k.ring(r,w,m,[soundHole,0,.300+w],board).rotation.x=0
 }
 inlays(Array.from({length:24},(_,j)=>{
  const a=2*PI*j/24
  return [soundHole+.398*cos(a),.398*sin(a)]
 }),.328,.012,.003,ivory,board)
 const guard=new T.Shape()
 guard.moveTo(-1.96,-.346)
 guard.bezierCurveTo(-1.55,-.72,-1.19,-.326,-1.138,-.302)
 guard.bezierCurveTo(-1.142,-.64,-1.55,-.799,-1.86,-.753)
 guard.bezierCurveTo(-2.13,-.715,-2.089,-.442,-1.96,-.346)
 slab(guard,.3,.012,rose,board)
 const shell=section('侧板与背板','弯曲的侧板连接前后两片木板，围出中空琴箱。背面中线标出了拼板位置。')
 slab(edging(.969),-.36,.616,rose,shell)
 slab(outline(),-.405,.045,rose,shell)
 for(const [z,m,r] of [[.3,ivory,.979],[.305,ebony,.993],[-.41,ivory,.978],[-.415,brass,.993]]){
  slab(edging(r,z>0),z,.005,m,z>0?board:shell).name=z>0?'binding':'back-binding'
 }
 for(const [y,w,m] of [[0,.024,brass],[-.03,.011,ivory],[.03,.011,ivory]]){
  soft([3.24,w,.008],m,[-1.9,y,-.409],shell,.003)
 }
 const braces=[-2.98,-2.15,-1.39,-.66].map(x=>soft([.07,x<-2?2.05:1.43,.09],spruce,[x,0,-.315],shell,.02))
 studyPart(braces,'背板横梁','从琴箱内侧看，四根横梁贴在背板上，增强背板的刚度，影响琴箱的振动。本课计算弦的基频时不计琴箱的影响。')
 for(const [x,r,w,m] of [[-3.622,.084,.024,brass],[-3.667,.047,.066,nickel],[-3.711,.076,.022,brass]]){
  k.cyl(r,r,w,m,[x,0,-.06],shell).rotation.z=PI/2
 }
 const neck=section('琴颈与指板','深色指板支撑品丝，琴颈背面的拼条延伸到琴头。沿指板向琴箱看，品丝间距随着有效弦长缩短而变小。')
 mesh(neckBlank(),rose,[0,0,0],neck).name='neck-blank'
 soft([1.882,.028,.011],spruce,[1.06,0,.0365],neck,.005)
 const joint=outline().getPoints(16).filter(p=>p.x>-.16)
 // The heel meets the curved side through a matching joint, rather than
 // stopping at the plane through the single foremost point of the body.
 slab(new T.Shape([...joint,new T.Vector2(-.153,joint.at(-1).y),
  new T.Vector2(-.153,joint[0].y)]),-.26,.224,rose,neck)
 soft([.268,.447,.379],rose,[-.019,0,-.1475],neck,.069)
 soft([.235,.365,.018],ivory,[-.023,0,-.346],neck,.009)
 soft([3.176,.565,.109],ebony,[.542,0,.3545],neck,.008).name='fingerboard'
 for(const s of [-1,1])soft([3.145,.014,.041],ivory,[.54,.2895*s,.367],neck,.006)
 const keys=section('品丝与上弦枕','空弦从上弦枕起振。按弦后，所选品丝成为新端点。每升一品，有效弦长除以 2 的十二次方根。')
 bearing([[nut,.3],[nut+.062,.3],[nut+.062,.409],[nut,.442]],.472,keys,'nut')
 const fretGroup=group([0,0,0],keys),crown=fretWire(),markers=[],dots=[]
 for(let n=1;n<=20;n++){
  const x=fretAt(n)
  const wire=mesh(crown,n===fret?active:nickel,[x,0,.424],fretGroup)
  wire.name='fret-'+n
  if([3,5,7,9,12,15,17,19].includes(n))for(const y of n===12?[-.081,.081]:[0]){
   dots.push([(x+fretAt(n-1))/2,y])
   markers.push([(x+fretAt(n-1))/2+y*.43,.2975,.367])
  }
 }
 const faceDots=inlays(dots,.409,.029,.002,ivory,keys)
 const sideDots=repeat(new T.CylinderGeometry(.0105,.0105,.002,12),ebony,markers,keys,'side-dots')
 studyPart([faceDots,sideDots],'品位标记','指板正面和侧面的圆点帮助定位。找到双点标出的第十二品，保持张力不变，按到这里时有效弦长减半，频率是空弦的两倍。')
 // Click anywhere in a fret space. The transparent targets are excluded
 // from the visible inspection groups, but remain raycastable.
 const pick=k.basic('#ffffff',0);pick.visible=false
 for(let n=0;n<=12;n++){
  const a=fretAt(n),b=n?fretAt(n-1):nut+.145
  const pad=k.box([b-a,.58,.012],pick,[(a+b)/2,0,.543],keys)
  pad.userData.helper=true
  k.bind(pad,0,n)
 }
 const head=section('琴头与弦钮','沿上弦枕往琴头看，两侧的弦钮分别控制六根弦的松紧。在线密度和有效弦长相同时，张力越大，音越高。')
 const tuners=Array.from({length:6},(_,i)=>[2.396+.378*Math.min(i,5-i),i<3?.235:-.235])
 const headBack=.066,headTop=.3,collarTop=.325,postTop=.473
 const ringPoints=(x,y,r,n=12)=>Array.from({length:n},(_,j)=>{
  const a=2*PI*j/n
  return new T.Vector2(x+r*cos(a),y+r*sin(a))
 })
 const face=polygon([[2.129,.236],[2.294,.353],[3.376,.343],[3.583,.413],[3.54,0],[3.583,-.413],[3.376,-.343],[2.294,-.353],[2.129,-.236]])
 for(const [x,y] of tuners)face.holes.push(new T.Path(ringPoints(x,y,.055)))
 slab(face,headBack,.22,rose,head).name='headstock-body'
 slab(face,.286,.014,ebony,head).name='headstock-face'
 for(const x of [3.185,3.35]){
  const r=x===3.185?.056:.084
  slab(polygon([[x-r,0],[x,r*.61],[x+r,0],[x,-r*.61]]),.3,.01,ivory,head)
 }
 const tail=section('琴桥与下弦枕','面板上的深色琴桥承托浅色下弦枕。换品时下弦枕上的支点保持不动，量取发声弦段的长度始终从这里开始。')
 const footprint=new T.Shape()
 footprint.moveTo(bridge-.2355,0)
 footprint.bezierCurveTo(bridge-.2355,.505,bridge-.163,.294,bridge-.156,.557)
 footprint.quadraticCurveTo(bridge-.153,.601,bridge-.096,.601)
 footprint.lineTo(bridge+.064,.601)
 footprint.quadraticCurveTo(bridge+.1155,.601,bridge+.1155,.539)
 footprint.lineTo(bridge+.1155,-.539)
 footprint.quadraticCurveTo(bridge+.1155,-.601,bridge+.064,-.601)
 footprint.lineTo(bridge-.096,-.601)
 footprint.quadraticCurveTo(bridge-.153,-.601,bridge-.156,-.557)
 footprint.bezierCurveTo(bridge-.163,-.294,bridge-.2355,-.505,bridge-.2355,0)
 slab(bored(footprint),.3,.104,ebony,tail).name='bridge'
 const patch=polygon([[-.28,-.371],[-.13,-.479],[.135,-.421],[.135,.421],[-.13,.479],[-.28,.371]]
  .map(([x,y])=>[bridge+x,y]))
 const plate=slab(bored(patch),plateBottom,.256-plateBottom,maple,tail)
 plate.name='bridge-plate'
 bearing([[bridge-.037,.404],[bridge+.023,.404],[bridge+.023,.498],
  [bridge,.515],[bridge-.037,.465]],.711,tail,'saddle')
 inlays([[bridge-.073,-.493],[bridge-.073,.493]],.404,.043,.008,ivory,tail)
 const strings=section('其余五根琴弦','各弦的构造和线密度不同。这里保留它们的位置作参照，只对第五弦进行音高计算。')
 const fifth=section('第五弦','高亮段在两个固定端之间振动。上方的放大曲线只演示基频振型，方便看清位移。')
 // Two circular segments leave a real screwdriver slot over the dark bed.
 const slot=new T.ExtrudeGeometry([0,PI].map(flip=>{
  const screw=new T.Shape()
  screw.absarc(0,0,.04,.156+flip,PI-.156+flip,false);screw.closePath()
  return screw
 }),{depth:.009,curveSegments:8,bevelEnabled:false})
 const bearings=[],pegs=[],anchors=[],pins=[]
 const profile=(points,sides=24)=>new T.LatheGeometry(points.map(([r,z])=>new T.Vector2(r,z)),sides)
 const cap=profile([[0,0],[.039,0],[.039,.014],[.037,.025],[.03,.033],[.022,.037],[0,.037]])
 // Both sections of the bushing have the same open bore. Its inscribed
 // radius clears the turning spindle regardless of winding orientation.
 function bushing(name,outer,sides,z,end){
  const shape=new T.Shape(ringPoints(0,0,outer,sides))
  shape.holes.push(new T.Path(ringPoints(0,0,.045)))
  const geo=new T.ExtrudeGeometry(shape,{depth:end-z,bevelEnabled:false})
  // Keep the smooth cylindrical finish of the original brass collar.
  const {position,normal}=geo.attributes
  for(let j=0;j<position.count;j++)if(!normal.getZ(j)){
   const x=position.getX(j),y=position.getY(j),r=Math.hypot(x,y)
   const direction=r<.05?-1:1
   normal.setXYZ(j,direction*x/r,direction*y/r,0)
  }
  tuningPart(repeat(geo,brass,tuners.map(([x,y])=>[x,y,z]),head,name))
 }
 bushing('post-sleeves',.054,12,headBack,headTop)
 bushing('post-collars',.094,24,headTop,collarTop)
 tuningPart(inlays(tuners,postTop,.033,.01,brass,head))
 for(const [z,r,d,m] of [[-.021,.103,.087,nickel],[-.037,.07,.016,brass],[-.04,.041,.003,ebony]])
  inlays(tuners,z,r,d,m,head)
 repeat(slot,nickel,tuners.map(([x,y])=>[x,y,-.049]),head,'',(t,i)=>t.makeRotationZ(.36+i*.4))
 const buttons=y=>tuners.map(([x,v])=>[x,Math.sign(v)*y,.021])
 repeat(new T.CylinderGeometry(.031,.031,.1155,12),nickel,buttons(.39575),head,'',
  (t,i)=>t.makeRotationZ(i<3?0:PI))
 repeat(new RoundedBoxGeometry(.192,.099,.118,2,.026),ivory,buttons(.503),head)
 let vibrating,marker
 for(let i=0;i<6;i++){
  const [x,y]=tuners[i]
  const selected=i===1,g=selected?fifth:strings,r=gauge(i),m=selected?active:i<3?brass:nickel
  const post=disk(x,y,headBack,postRadius,postTop-headBack,nickel,head)
  post.name='post-'+i
  const a=[bridge,lineY(i,bridge),.515+r],b=[nut,lineY(i,nut),.442+r]
  const entry=pinX+.039+r,tilt=1.08
  const bend=[pinX+.039+r*sin(tilt),a[1],.429,0,tilt]
  const pin=mesh(cap,ivory,[pinX,a[1],.404],tail)
  pin.name='pin-'+i
  pin.rotation.x=PI/2
  pins.push(pin)
  pegs.push([pinX,a[1],.304])
  anchors.push([entry,a[1],plateBottom-.023])
  strand(k,[[entry,a[1],plateBottom-.004,0,PI/2],[entry,a[1],.409,0,PI/2],bend],r,m,g,'anchor-'+i,-1)
  strand(k,[bend,a],r,m,g,'tie-'+i)
  bearings.push(winding(k,b,post,r,m,g,i))
  if(!selected){strand(k,[a,b],r,m,g,'string-'+i);continue}
  const contact=fret?[stop,lineY(i,stop),.439+r]:b
  if(fret)strand(k,[contact,b],r,m,g,'stopped-string')
  vibrating=sounding(k,a,contact,r,m,g,'vibrating-string')
  k.bind(vibrating.mesh,0,fret)
  marker=k.ring(.073,.013,cyan,[stop,contact[1],.536],g)
  marker.rotation.x=0
 }
 nutShoulders(k,bearings,ivory,keys)
 const pinDots=inlays(pegs,.441,.016,.005,ebony,tail)
 const shanks=repeat(new T.CylinderGeometry(.026,.018,.2,20).rotateX(PI/2),ivory,pegs,tail,'pin-shanks')
 // The two flanges bear on the underside of the plate. The string ends
 // in the central groove, leaving the small axial bore open.
 const spool=profile([[.008,-.028],[.023,-.028],[.023,-.018],[.019,-.018],
  [.019,.018],[.023,.018],[.023,.028],[.008,.028],[.008,-.028]],16)
 const ends=repeat(spool,brass,anchors,tail,'string-balls')
 studyPart([plate,...pins,pinDots,shanks,ends],'弦尾固定件','从琴桥下方看，弦钉把弦尾挡在孔边，受拉的金属扣抵住面板内侧的垫板。弦尾到下弦枕的这一段不计入有效弦长。')
 const guide=section('基频振型示意','青线是放大并减速的横向位移。两端固定为波节，中央是波腹。音高以赫兹读数和试听为准。')
 const y=1.61,z=.54
 const wave=sounding(k,[bridge,y,z],[stop,y,z],.019,cyan,guide,'magnified-mode')
 k.bind(wave.mesh,0,fret)
 const dashes=[],nodes=[marker]
 for(const x of [bridge,stop]){
  nodes.push(k.ball(.045,brass,[x,y,z],guide))
  for(let n=0;n<9;n++)dashes.push([x,.405+.132*n,z])
 }
 nodes.push(repeat(new T.CylinderGeometry(.0065,.0065,.07,12),blue,dashes,guide,'length-guides'))
 studyPart(nodes,'有效弦长标记','两条虚线对准发声弦段的两个端点。换到更高的品位，青圈移向下弦枕，有效弦长变短，张力不变时频率升高。')
 wood.traverse(o=>{
  if(o.geometry?.type==='ExtrudeGeometry'||o.geometry?.type==='BoxGeometry')indexWood(o.geometry)
 })
 k.tick(u=>{
  const cycle=(4*u)%1
  const signal=sin(2*PI*3*frequency/110*cycle)*Math.exp(-2.9*cycle)*(1-cycle**6)
  vibrating.deform(.046*signal)
  wave.deform(.252*signal)
 })
 const label=(text,x,y,z,color='#c0651b')=>k.label(text,[x,y,z],color,wood)
 label(fret?fret+' 品':'空弦',stop,.125,.551)
 label('第五弦 · '+frequency.toFixed(1)+' Hz',(stop+bridge)/2,y,z,'#087b87')
 if(step===0)label('下弦枕',bridge,-.33,.5)
 if(step===1)label('有效弦长 '+(length*100).toFixed(1)+' cm',bridge+.55*(stop-bridge),.178,.529)
 if(step===2)label('波腹 · 振幅放大',(stop+bridge)/2,y-.17,z)
 if(step===3)label('空弦 '+base.toFixed(1)+' Hz',nut,0,.5)
 k.view([-.15,.035,-.19,.18][step],[.28,.1,.18,.33][step],1.02)
}
