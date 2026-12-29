// An original orbital campus, assembled from repeated pressure modules,
// trusses, solar cells, airlocks and a crew tender. No external meshes.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {fastenerKit,markPiece as piece} from './fasteners.js'
import {texture} from './primitives.js'
import {ringDynamics} from './orbital.js'
import {studyPart} from './study-part.js'
const {cos,sin,PI}=Math,TAU=2*PI
const pos=(a,r,z=0)=>[r*cos(a),r*sin(a),z]
const V=a=>new T.Vector3(...a)
const zero=[0,0,0]
const arcPoints=(a,b,r,z,n=32)=>Array.from({length:n+1},(_,i)=>pos(a+(b-a)*i/n,r,z))
const qAngles=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z))
const zUp=new T.Vector3(0,0,1)
const ALL=new T.Vector3(1,1,1)
// Eighteen angular samples preserve the six socket flats. At the largest
// washer the chord error is under .0004, below the hull's .00056 tolerance.
const hardwareQuality=18/24
const jet='#112846',ink='#25445d',white='#f1faff',gray='#a0b8d2',gold='#ff9b21',blue='#1b5bdc',aqua='#07cac9'
function materials(k){
 const metallic=(c,m=.52,r=.28)=>k.mat(c,1,m,r)
 const colors={
  white:metallic(white,.22,.29),tile:metallic('#d8e9f8',.28,.25),pearl:metallic('#ffffff',.2,.26),
  gray:metallic(gray,.58),titanium:metallic('#718ca7',.68,.25),dark:metallic(ink,.45,.29),carbon:metallic('#132539',.42,.34),
  visor:metallic('#042346',.78,.137),lapis:metallic(blue,.32,.255),teal:metallic('#00adaf',.32),amber:metallic(gold,.5),
  foil:metallic('#e9902b',.77,.26),bronze:metallic('#984b21',.65,.31),red:metallic('#eb431c',.32),black:metallic('#091525',.32),
  cyan:k.basic('#42fcff'),ice:k.basic('#c5f8ff'),signal:k.basic('#ff9922'),whiteLed:k.basic('#ffffff')
 }
 colors.visor.emissive.set('#02132c');colors.lapis.emissive.set('#00124e');colors.teal.emissive.set('#003c45')
 return colors
}
// Repeated hardware lives in instanced buffers, partitioned by moving body.
function batch(host,palette,geom){
 const bags=new Map(),lights=[]
 const push=(shape,finish,where,size,q)=>{
  // Unlit status bars differ only in colour. Keep them on a single draw
  // per assembly without merging hardware across selectable parts.
  const light=shape==='box'&&palette[finish].isMeshBasicMaterial
  if(light)lights.push(palette[finish].color)
  const id=shape+'.'+(light?'whiteLed':finish)
  if(!bags.has(id))bags.set(id,[])
  bags.get(id).push(new T.Matrix4().compose(V(where),q||new T.Quaternion(),size?V(size):ALL))
 }
 const box=(where,size,finish,q,round=false)=>push(round?'rounded':'box',finish,where,size,q)
 const pipe=(start,end,r,finish,enclosed=false)=>{
  const vec=V(end).sub(V(start)),h=vec.length()
  if(h<.00001)return
  const m=V(start).lerp(V(end),.5)
  push(enclosed?'web':'pipe',finish,m.toArray(),[r,r,h],new T.Quaternion().setFromUnitVectors(zUp,vec.normalize()))
 }
 // Both ends of a lattice web are buried in larger chords or shoes.
 const web=(start,end,r,finish)=>pipe(start,end,r,finish,true)
 const cylinder=(x,y,z,r,len,finish,q)=>push('cylinder',finish,[x,y,z],[r,r,len],q)
 const put=()=>{
  for(const [id,matrices] of bags){
   const [shape,finish]=id.split('.')
   const obj=new T.InstancedMesh(geom[shape],palette[finish],matrices.length)
   for(const [i,m] of matrices.entries())obj.setMatrixAt(i,m)
   if(id==='box.whiteLed')for(const [i,color] of lights.entries())obj.setColorAt(i,color)
   obj.name=id;host.add(obj)
  }
 }
 return {box,pipe,web,cylinder,put,push}
}
function buildGeometries(){
 // The photovoltaic skin closes the front of each tray. Omit the hidden
 // face there so the two parts can meet without coplanar triangles.
 const tray=new T.BoxGeometry(1,1,1)
 const front=tray.groups.find(g=>g.materialIndex===4)
 tray.setIndex(Array.from(tray.index.array).filter((_,i)=>i<front.start||i>=front.start+front.count))
 tray.clearGroups()
 return {tray,bands:new Map(),box:new T.BoxGeometry(1,1,1),rounded:new RoundedBoxGeometry(1,1,1,1,.12),
 pin:new T.CylinderGeometry(1,1,1,12).rotateX(PI/2),
 web:new T.CylinderGeometry(1,1,1,6,1,true).rotateX(PI/2),
 pipe:new T.CylinderGeometry(1,1,1,6).rotateX(PI/2),cylinder:new T.CylinderGeometry(1,1,1,32).rotateX(PI/2)}
}
function section(ri,ro,depth,arc,bevel=.013){
 const a=new T.Shape()
 a.absarc(0,0,ro,-arc/2,arc/2,false)
 a.absarc(0,0,ri,arc/2,-arc/2,true)
 a.closePath()
 // Three samples each circular arc at twice curveSegments. Keep the
 // chord error bounded even for the wider auxiliary-ring segments.
 const curveSegments=Math.ceil(arc/(4*Math.acos(1-.00056/ro)))
 const g=new T.ExtrudeGeometry(a,{depth:depth-2*bevel,curveSegments,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1})
 return g.deleteAttribute('uv').translate(0,0,-depth/2+bevel)
}
function ring(k,parent,finish,r,w,z,bands){
 // Both habitats use the same six untextured profiles. Share only their
 // buffers inside this build; the meshes rotate and separate independently.
 const key=r+'/'+w
 if(!bands.has(key)){
  const around=12*Math.ceil(12*Math.sqrt(r/1.958))
  const sides=Math.max(6,Math.ceil(PI/Math.acos(1-.00224/w)))
  bands.set(key,new T.TorusGeometry(r,w,sides,around).deleteAttribute('uv'))
 }
 return k.mesh(bands.get(key),finish,[0,0,z],parent)
}
// Close the bore with a full turn, avoiding the two almost coplanar
// radial end faces of a 359.99 degree extrusion.
function sleeve(k,parent,finish,ri,ro,start,end,segments=64){
 const rim=[[ri,start],[ro,start],[ro,end],[ri,end],[ri,start]]
 const g=new T.LatheGeometry(rim.map(p=>new T.Vector2(...p)),segments).rotateX(PI/2)
 return k.mesh(g.deleteAttribute('uv'),finish,zero,parent)
}
function stamp(k,parent,p,words,width,height,angle=0){
 const map=texture(384,90,ctx=>{
  ctx.fillStyle='#123459';ctx.font='bold 60px Menlo,monospace'
  ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText(words,192,46,370)
 })
 const m=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,toneMapped:false})
 const o=k.mesh(new T.PlaneGeometry(width,height),m,p,parent);o.rotation.z=angle;return o
}
function housingRing(k,host,m,geos,small=false){
 const R=1.757,C=small?16:24,angle=TAU/C
 const B=batch(host,m,geos)
 // Recessed graphite rim under freestanding white hull plates.
 const annular=(r,h,d,z,mat,n=C,len=.944,phase=0,bevel=.008)=>{
  // Account for the outward bevel on both radial ends at the tightest
  // (inner) corner. Leave the graphite expansion joint visible.
  const inner=r-h*.5
  const limit=TAU/n-2*Math.atan2(bevel+.003,inner-bevel)
  const shape=section(inner,r+h*.5,d,Math.min(TAU*len/n,limit),bevel)
  const o=new T.InstancedMesh(shape,m[mat],n),matrix=new T.Matrix4()
  for(let i=0;i<n;i++)o.setMatrixAt(i,matrix.makeRotationZ(i*TAU/n+phase).setPosition(0,0,z))
  if(mat==='dark')piece(o,small?'辅助环舱段':'居住环舱段',[1,0,0],'沿圆周重复布置的弧形舱段。半径和角速度共同决定所需的向心加速度。示意分段不代表独立密封的舱室。')
  if(mat==='visor')piece(o,'环舱观察带',[1,0,0],'表面深色带标记观察窗口区域。真实舷窗需要单独核算承压、热控与防护条件。')
  host.add(o)
 }
 annular(R,.339,.268,-.063,'dark',C,.989)
 annular(R,.294,.154,.116,'visor',C,.992)
 annular(R-.171,.072,.267,0,'tile',C,.968)
 annular(R+.156,.073,.288,0,'white',C,.958)
 annular(R,.345,.106,-.17,'gray',C,.936)
 annular(R,.133,.088,.192,'white',C,.945)
 annular(R+.13,.075,.066,.162,small?'teal':'lapis',C,.921)
 annular(R-.126,.06,.036,.176,'titanium',C,.938)
 annular(R+.008,.214,.076,.231,small?'amber':'lapis',C/4,.107)
 annular(R+.008,.204,.039,.278,'tile',C/4,.097)
 for(const [r,w,z,finish] of [[1.533,.029,-.135,'titanium'],[1.536,.018,.091,'amber'],[1.577,.01,.14,'cyan'],[1.924,.018,-.226,'lapis'],[1.956,.017,-.082,'titanium'],[1.958,.015,.092,'teal']]){
  ring(k,host,m[finish],r,w,z,geos.bands)
 }
 for(let i=0;i<C;i++){
  const a=angle*i,rot=qAngles(0,0,a)
  // Pressurised viewing strip, internal baffles, vent panels, docking lights.
  for(let j=-3;j<=3;j++){
   const u=a+j*angle/8.3
   const viewQ=qAngles(0,0,u)
   B.box(pos(u,1.659,.2),[.033,.043,.014],(i+j)%4?'cyan':'ice',viewQ)
   B.box(pos(u,1.961,0),[.016,.054,.127],(j+i)%3?'visor':'dark',viewQ)
   B.box(pos(u,1.9735,-.018),[.009,.026,.057],(i+j)%2?'cyan':'teal',viewQ)
   if(i%4!==0)B.box(pos(u,R+.014,.237),[.082,.012,.009],j===-3?'red':Math.abs(j)===2?'gray':'tile',viewQ)
  }
  const t=a+angle/2
  // On the aft side each pressure module has an external service strip.
  B.box(pos(a,R,-.236),[.215,small?.436:.285,.026],'tile',rot,true)
  B.box(pos(a,R,-.258),[.157,small?.354:.235,.018],'dark',rot)
  for(let j=-2;j<=2;j++){
   const q=a+j*(small?.036:.022)
   B.box(pos(q,R,-.2725),[.12,.019,.011],j===0?'amber':'titanium',qAngles(0,0,q))
  }
  // Narrow recessed web under the front lock and a recessed aft bridge.
  B.box(pos(t,R,-.042),[.311,.011,.347],'carbon',qAngles(0,0,t))
  B.box(pos(t,R,-.221),[.253,.043,.019],'titanium',qAngles(0,0,t))
  for(const side of [-1,1]){
   const u=t+side*.049
   B.box(pos(t,R+side*.086,-.236),[.039,.032,.011],'amber',qAngles(0,0,t))
   // The two aft vents seat on the grey panel, between the service
   // cover and the blue perimeter seal, including at the bevel.
   B.box(pos(u,1.89,-.234),[.027,.067,.022],'dark',qAngles(0,0,u))
  }
  B.box(pos(t,R,.174),[.307,.025,.085],'carbon',qAngles(0,0,t))
  B.box(pos(t,R,.224),[.117,.036,.03],i%3===1?'amber':'titanium',qAngles(0,0,t))
  if(i%4===0){
   B.box(pos(a,R,.302),[.086,.192,.026],'dark',rot)
   for(let j=-1;j<=1;j++)B.box(pos(a+j*.028,R,.319),[.041,.024,.016],j===0?'signal':'cyan',qAngles(0,0,a+j*.028))
  }else if(i%2){
   B.box(pos(a,R,.249),[.058,.157,.019],'titanium',rot)
   for(let j=-2;j<=2;j++)B.box(pos(a+j*.014,R,.26),[.037,.009,.009],'carbon',qAngles(0,0,a+j*.014))
  }
  if(i%4!==0)continue
  // A pressure transfer tube and a diamond lattice connect the shell to its hub.
  const trans=(r,v=0,z=0)=>[r*cos(a)-v*sin(a),r*sin(a)+v*cos(a),z]
  const seat=small?.504:.455
  B.pipe(trans(seat,0,-.042),trans(1.546,0,-.042),.068,'tile')
  // Web diagonals terminate on the chord centrelines. The front fork
  // and aft tie run to saddle plates on the actual curved inner wall.
  for(const v of [-1,1]){
   const joint=(j,z)=>trans(seat+(1.532-seat)*j/8,v*(.099+.036*j/8),z)
   for(const z of [-.119,.086])B.pipe(joint(0,z),joint(8,z),.018,'titanium')
   for(let j=0;j<8;j++)B.web(joint(j,j%2?.086:-.119),joint(j+1,j%2?-.119:.086),.01,'gray')
   const foot=a+.206*v
   for(const z of [-.119,.086])B.web(joint(5,z),pos(foot,1.521,z),.016,z>0?'white':'titanium')
   B.box(pos(foot,1.529,-.017),[.049,.092,.25],'gray',qAngles(0,0,foot))
   B.box(pos(foot,1.519,.112),[.028,.058,.018],'amber',qAngles(0,0,foot))
   B.web(joint(2,-.119),joint(2,.086),.015,'lapis')
  }
  for(const r of [.584,1.19,1.47]){
   B.box(trans(r,0,-.016),[.116,.312,.25],r===.584?'lapis':'tile',rot,true)
   B.box(trans(r,0,.1235),[.051,.234,.029],r>1?'amber':'dark',rot)
   B.box(trans(r,0,-.15),[.061,.246,.018],'dark',rot)
   for(const v of [-1,1])B.box(trans(r,v*.093,-.164),[.036,.038,.01],'amber',rot)
  }
  B.pipe(trans(seat,0,.064),trans(1.49,0,.064),.012,'teal')
  B.box(trans(.856,0,.065),[.276,.146,.055],'white',rot)
  B.box(trans(.856,0,.096),[.204,.083,.014],'dark',rot)
  for(let n=0;n<5;n++)B.box(trans(.774+n*.041,0,.107),[.019,.055,.014],n<4?'cyan':'signal',rot)
 }
 // Use bored collars rather than rotating a solid cylinder through the
 // stationary pressure stack. The second ring is drawn at a smaller scale.
 const bore=small?.471:.431
 for(const [start,end,width,color] of [[-.223,-.103,.105,'dark'],[-.103,.107,.073,'white'],[.107,.147,.084,'lapis'],[.147,.228,.068,'titanium'],[.228,.2745,.059,'amber']]){
  const collar=sleeve(k,host,m[color],bore,bore+width,start,end,96)
  collar.name='回转套环'
 }
 B.put()
}

const tilt=-.223,hingeY=.507,pinRadius=.017
const pivotY=.612-hingeY*cos(tilt),pivotZ=-hingeY*sin(tilt)
const bearingAngle=Math.atan2(pivotZ-.054,pivotY-.078)-tilt
// The two handed backsheet assemblies have different wiring runs. Bake
// each once while retaining a selectable group for every complete panel.
function panelFrame(geos,m,sign){
 const parts=[]
 function add(shape,where,size,finish,q=new T.Quaternion()){
  const g=geos[shape].clone().applyMatrix4(new T.Matrix4().compose(V(where),q,V(size)))
  const colors=new Float32Array(g.attributes.position.count*3)
  for(let i=0;i<colors.length;i+=3)m[finish].color.toArray(colors,i)
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  parts.push(g)
 }
 const box=(size,c,x,y,z)=>add('box',[x,y,z],size,c)
 const rod=(a,b,r,c)=>{
  const v=V(b).sub(V(a))
  add('pipe',V(a).lerp(V(b),.5).toArray(),[r,r,v.length()],c,new T.Quaternion().setFromUnitVectors(zUp,v.normalize()))
 }
 add('tray',[0,0,-.0035],[.655,.932,.037],'dark')
 for(const s of [-1,1]){
  box([.022,.976,.045],'foil',.3385*s,0,0)
  box([.655,.022,.045],'amber',0,.477*s,0)
  box([.026,.932,.018],'gray',s*.238,0,-.031)
  box([.65,.029,.021],'tile',0,s*.236,-.0505)
 }
 box([.014,.932,.012],'tile',0,0,.021)
 for(const s of [-1,1])box([.3205,.009,.012],'gray',s*.16725,0,.021)
 box([.094,.932,.018],'titanium',0,0,-.031)
 const y=-sign*hingeY
 box([.184,.143,.049],'carbon',0,-sign*.339,-.0645)
 box([.109,.056,.012],'amber',0,-sign*.339,-.095)
 // A paired service loop returns to the pivot without piercing the
 // photovoltaic face. Cradles sit outside the two fork contacts.
 add('pin',[0,y,0],[pinRadius,pinRadius,.212],'dark',qAngles(bearingAngle,PI/2,0))
 for(const s of [-1,1]){
  box([.031,.031,.037],'foil',s*.083,-sign*.5035,0)
  add('pipe',[s*.111,y,0],[.022,.022,.01],'titanium',qAngles(0,PI/2,0))
  const a=[s*.051,-sign*.41,-.069],b=[s*.083,-sign*.451,-.065],c=[s*.083,y,-.053]
  rod(a,b,.009,'bronze');rod(b,c,.009,'bronze');rod(c,[s*.083,y,-.018],.009,'bronze')
 }
 const full=mergeGeometries(parts)
 for(const g of parts)g.dispose()
 return full
}

// The tilted wing can be much taller in a rear three-quarter view than
// in the initial view. Measure its unrotated envelope once, then project
// just its eight corners. No mesh traversal during orbit or playback.
function partHeight(part){
 part.updateWorldMatrix(true,true)
 const box=new T.Box3().setFromObject(part),corners=[]
 for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])
  for(const z of [box.min.z,box.max.z])corners.push(part.worldToLocal(new T.Vector3(x,y,z)))
 const view=new T.Matrix4(),p=new T.Vector3()
 return (camera,distance,dz=0)=>{
  if(!part.visible)return 0
  part.updateWorldMatrix(true,false)
  view.multiplyMatrices(camera.matrixWorldInverse,part.matrixWorld)
  let slope=0
  for(const v of corners){
   p.copy(v);p.z+=dz;p.applyMatrix4(view)
   slope=Math.max(slope,Math.max(Math.abs(p.y),Math.abs(p.x)/camera.aspect)/-p.z)
  }
  return 2*distance*slope/.958
 }
}
// A raised, bored bridge seats both washers on a flat face. Its blind
// holes end on the top of the support, above the uninterrupted chords.
function wingClamp(offset,height){
 const shape=new T.Shape(),r=.0325,bevel=.0015
 shape.absarc(0,offset,r,0,PI,false)
 shape.absarc(0,-offset,r,PI,TAU,false)
 shape.closePath()
 for(const s of [-1,1]){
  const hole=new T.Path()
  hole.absarc(0,s*offset,.014,0,TAU,true)
  shape.holes.push(hole)
 }
 const raw=new T.ExtrudeGeometry(shape,{depth:height-2*bevel,curveSegments:12,
  bevelThickness:bevel,bevelSize:.0012,bevelSegments:1}).translate(0,0,bevel).deleteAttribute('uv')
 const clamp=mergeVertices(raw,1e-8)
 raw.dispose()
 return clamp
}
function solarWings(k,host,m,geos,screw){
 const seat=.08,face=.162,offset=.037
 // The fastener kit places the washer underside .008 radii above its datum.
 const boltRadius=.021,datum=face-.008*boltRadius
 const B=batch(host,m,{...geos,clamp:wingClamp(offset,face-seat)})
 const panel=texture(512,288,ctx=>{
  const gradient=ctx.createLinearGradient(0,0,423,309)
  for(const [stop,color] of [[0,'#071f54'],[.31,'#0b3da5'],[.5,'#1959c9'],[.72,'#12348e'],[1,'#101f68']])gradient.addColorStop(stop,color)
  ctx.fillStyle=gradient;ctx.fillRect(0,0,512,288)
  for(let x=0;x<512;x+=32){
   ctx.fillStyle=x%128===0?'#ffc870':'#7ea7e2';ctx.fillRect(x,0,x%128===0?3:1.7,288)
   for(let y=0;y<288;y+=24){
    ctx.fillStyle=y%144===0?'#cdddfb77':'#c1e2ff55';ctx.fillRect(x+1,y,31,y%144===0?2.5:1.3)
    ctx.fillStyle=((x/32+y/24)%5===0)?'#85bdff17':'#01051c0d';ctx.fillRect(x+2,y+2,30,22)
   }
  }
 })
 const surface=new T.MeshStandardMaterial({color:0xffffff,map:panel,roughness:.32,metalness:.21,side:T.DoubleSide})
 const powerSkin=new T.PlaneGeometry(.655,.932)
 const frames=[panelFrame(geos,m,-1),panelFrame(geos,m,1)]
 const backing=new T.MeshStandardMaterial({vertexColors:true,metalness:.48,roughness:.31})
 // A clear central passage lets the complete boom slide aft over the
 // pressure stack when the user separates the assemblies.
 sleeve(k,host,m.titanium,.349,.436,-.089,.089)
 sleeve(k,host,m.foil,.349,.413,-.108,-.089)
 sleeve(k,host,m.lapis,.349,.413,.089,.108)
 for(const side of [-1,1]){
  for(const v of [-1,1]){
   B.pipe([side*.412,.078*v,.054],[side*4.058,.078*v,.054],.023,'titanium')
   B.pipe([side*.412,.078*v,-.054],[side*4.058,.078*v,-.054],.02,'tile')
  }
  for(let i=0;i<24;i++){
   const x=.151*i+.422,y=i%2?.078:-.078
   B.web([x*side,y,.054],[(x+.151)*side,-y,.054],.013,'white')
   B.web([x*side,y,-.054],[x*side,-y,.054],.009,'gray')
   B.web([x*side,-y,-.054],[(x+.151)*side,y,-.054],.01,'titanium')
  }
  for(let i=0;i<4;i++){
   const x=side*(1.464+i*.716)
   for(let sign of [-1,1]){
    const g=piece(k.group([x,sign*.612,0],host),'太阳电池板',[0,sign,0],'单块蓝色板面代表电池阵列。光伏单元把部分入射光能转化为电能，框架和桁架承担支承作用。')
    g.rotation.x=tilt
    const skin=k.mesh(powerSkin,surface,[0,0,.015],g)
    skin.renderOrder=1
    k.mesh(frames[sign>0?1:0],backing,zero,g)
    const y=sign*pivotY,z=sign*pivotZ
    // The fork bears on the pin from the inboard side. Its open seat
    // allows a panel to lift off along its existing selection axis.
    const length=Math.hypot(y-sign*.078,z-sign*.054)
    const dy=(y-sign*.078)/length,dz=(z-sign*.054)/length
    for(const hand of [-1,1]){
     const u=x+.048*hand
     const seat=d=>[u,y-d*dy,z-d*dz]
     B.pipe([u,sign*.078,sign*.054],seat(pinRadius+.018),.014,'foil')
     B.pipe(seat(pinRadius+.018),seat(pinRadius),.019,'amber')
    }
   }
   B.box([x,0,(seat-.086)/2],[.091,.19,seat+.086],'white',null,true)
   B.push('clamp','titanium',[x,0,seat])
   for(const sign of [-1,1])screw(host,[x,offset*sign,datum],boltRadius,[0,0,1],'太阳翼支座',m.titanium)
  }
  for(const x of [.566,1.019,3.947]){
   B.box([side*x,0,0],[.156,.263,.243],'dark',null,true)
   B.box([side*x,0,0],[.079,.265,.245],x<1.1?'amber':'lapis')
  }
  B.box([.811*side,0,.094],[.223,.173,.044],'foil')
  B.box([4.048*side,0,0],[.039,.129,.117],'cyan')
 }
 B.put()
}
// Axial datums of the parked tender and the three concentric landings.
// The three raised pads alternate with exposed sectors of the annular rim.
const port={park:2.046,rim:1.973,pad:1.987,seal:1.9855,seat:.136,radius:.1575,flange:.032}
function pressureStack(k,host,m,geos,relative,screw){
 const B=batch(host,m,geos)
 for(const [z,r,h,c] of [
  [-1.926,.19,.21,'dark'],[-1.82,.234,.086,'amber'],[-1.612,.244,.38,'gray'],[-1.43,.285,.133,'carbon'],
  [-1.206,.331,.332,'white'],[-1.041,.346,.07,'dark'],[-.815,.323,.42,'tile'],[-.693,.351,.046,'teal'],
  [-.57275,.277,.0645,'titanium'],[-.48,.29,.121,'carbon'],[-.268,.271,.392,'white'],[.293,.264,.887,'titanium'],[.732,.364,.141,'dark'],
  [.791,.372,.044,'amber'],[.905,.353,.22,'tile'],[1.01,.35,.074,'lapis'],
  [1.265,.30,.48,'white'],[1.5,.318,.104,'carbon'],[1.562,.322,.027,'cyan'],[1.665,.307,.196,'tile'],
  [1.79,.284,.069,'titanium'],[1.836,.234,.08,'bronze'],[1.88,.256,.035,'amber'],[1.922,.231,.055,'carbon'],
  [1.95325,.19,.0075,'visor'],[1.9625,.129,.011,'cyan'],[(1.968+port.seal)/2,port.seat+.001,port.seal-1.968,'dark']
 ])B.cylinder(0,0,z,r,h,c)
 // Fixed journal lands are sized to the displayed bores. End shoulders
 // carry the journals on the narrower stack and remain inside the bores
 // for the entire axial separation, including the smallest lesson ring.
 function journal(inner,outer,start,end){
  const h=.021
  B.cylinder(0,0,start+h/2,outer,h,'dark')
  sleeve(k,host,m.gray,inner,outer,start+h,end-h)
  B.cylinder(0,0,end-h/2,outer,h,'dark')
 }
 journal(.272,.431*relative-.009,-.067,.463)
 journal(.352,.471*.785-.009,-.864,-.471)
 journal(.332,.34,-1.537,-1.313)
 // Alignment shoes are staggered relative to the opposite docking face.
 // The model illustrates the interface, not an active capture sequence.
 sleeve(k,host,m.titanium,.138,.182,1.957,port.rim)
 for(let i=0;i<3;i++){
  const a=i*TAU/3
  B.box(pos(a,port.radius,(port.rim+port.pad)/2),[.031,.082,port.pad-port.rim],'amber',qAngles(0,0,a))
  for(const s of [-1,1]){
   const t=a+s*.43
   B.box(pos(t,.16,1.978),[.021,.024,.01],'dark',qAngles(0,0,t))
  }
 }
 for(let j=0;j<14;j++){
  const a=j*TAU/14,rot=qAngles(0,0,a)
  B.box(pos(a,.343,1.264),[.088,.104,.371],j%4?'white':'titanium',rot,true)
  B.box(pos(a,.388,1.254),[.016,.063,.259],j%3===1?'lapis':'gray',rot)
  B.pipe(pos(a,.311,-1.02),pos(a,.311,-.422),.017,j%2?'dark':'foil')
  B.box(pos(a,.285,1.682),[.078,.08,.11],'visor',rot)
  B.box(pos(a,.323,1.675),[.016,.057,.064],j%4?'teal':'signal',rot)
  screw(host,pos(a,.211,1.9495),.013,[0,0,1],'中央舱端环')
 }
 for(const s of [-1,1]){
  // Keep the fixed radial docking ports in the gaps between swept spokes.
  for(let z of [-.266,1.434]){
   const q=qAngles(0,PI/2,0),r=z>0?.138:.131
   // Use shared axial landings for the collar, jamb and window. The
   // graphite rim no longer hides an uninterrupted white cylinder.
   for(const [lo,hi,radius,color] of [[.2,.5045,r,'white'],[.5045,.5915,r+.012,'dark'],
    [.5915,.6255,r+.007,'amber'],[.6255,.76,r*.9,'gray'],[.76,.812,r*.78,'visor'],
    [.812,.8175,r*.58,'cyan']]){
    B.cylinder(s*(lo+hi)/2,0,z,radius,hi-lo,color,q)
   }
   B.box([s*.548,0,z+r+.017],[.077,.089,.01],'lapis')
   for(let j=0;j<8;j++){
    const a=j*TAU/8
    const rib=.9*r+.0075,stud=.84*r
    B.box([s*.691,rib*cos(a),z+rib*sin(a)],[.104,.015,.019],j%2?'tile':'titanium',qAngles(a))
    const y=stud*cos(a),h=z+stud*sin(a)
    B.pipe([s*.76,y,h],[s*.7785,y,h],.0065,j%2?'amber':'dark')
   }
  }
 }
 for(const s of [-1,1]){
  B.pipe([0,s*.232,1.091],[.018,s*.641,1.35],.042,'tile')
  B.pipe([.018,s*.641,1.35],[.015,s*.72,1.48],.023,'amber')
  B.pipe([.015,s*.72,1.48],[.14,s*.951,1.356],.017,'dark')
  B.box([.14,s*.951,1.356],[.083,.053,.104],'lapis')
  B.pipe([.14,s*.951,1.356],[.19,s*1.135,1.37],.006,'titanium')
 }
 antenna(k,host,m,geos,B)
 B.put()
}
function antenna(k,host,m,geos,support){
 // Land the mast on a longitudinal shoe and route it behind the mirror.
 // The mount remains on the stack when the complete dish is removed.
 const a=3*TAU/14
 support.box(pos(a,.41,1.181),[.028,.063,.079],'dark',qAngles(0,0,a))
 const dish=piece(k.group([.429,.816,1.179],host),'抛物面通信天线',[0,1,0],'曲面反射器将平行于对称轴入射的电磁波汇聚到焦区。这里的天线与指向机构为外形示意。')
 dish.rotation.set(-.633,.328,.096)
 const pivot=new T.Vector3(0,0,-.114).applyQuaternion(dish.quaternion).add(dish.position)
 k.rod(pos(a,.418,1.181),pivot.toArray(),.033,m.gray,host).name='天线支杆'
 const ball=new T.SphereGeometry(1,16,10)
 k.mesh(ball,m.titanium,[0,0,-.114],dish).scale.setScalar(.044)
 const fittings=batch(dish,m,geos)
 fittings.push('pin','dark',[0,0,-.114],[.014,.014,.118],qAngles(0,PI/2))
 const radius=.27,depth=.095,focus=radius**2/(4*depth),wall=.011
 const profile=Array.from({length:17},(_,i)=>new T.Vector2(radius*i/16,depth*(i/16)**2))
 const rear=profile.map(p=>new T.Vector2(p.x,p.y-wall))
 function lathe(points,material){
  return k.mesh(new T.LatheGeometry(points,36).rotateX(PI/2),material,zero,dish)
 }
 // Keep opposite windings on the optical and backing surfaces.
 lathe([...rear,...profile.slice().reverse()],m.pearl).name='天线反射面'
 lathe([new T.Vector2(0,-.079),new T.Vector2(.032,-.079),
  new T.Vector2(rear[3].x,-.036),...rear.slice(0,4).reverse()],m.dark)
 ring(k,dish,m.amber,.269,.008,depth-wall/2,geos.bands)
 // Six tapered ribs follow the actual sampled back contour.
 const outer=rear.slice(3,16)
 const band=new T.Shape([...outer,...outer.map((p,i)=>new T.Vector2(p.x,p.y-.025+i*.0015)).reverse()])
 const rib=new T.ExtrudeGeometry(band,{depth:.01,bevelEnabled:false}).translate(0,0,-.005).rotateX(PI/2)
 const ribs=new T.InstancedMesh(rib,m.gray,6)
 for(let i=0;i<6;i++)ribs.setMatrixAt(i,new T.Matrix4().makeRotationZ(i*TAU/6))
 dish.add(ribs)
 const foot=profile[14],receiver=[0,0,focus]
 for(let i=0;i<3;i++){
  const p=V(pos(i*TAU/3,foot.x,foot.y)),v=V(receiver).sub(p)
  fittings.push('pin','dark',p.lerp(V(receiver),.5).toArray(),[.005,.005,v.length()],new T.Quaternion().setFromUnitVectors(zUp,v.normalize()))
 }
 fittings.put()
 const feed=k.mesh(ball,m.amber,receiver,dish)
 feed.name='天线馈源';feed.scale.setScalar(.026)
}
function tender(k,host,m,geos){
 // The cabin has six equally spaced load shoes. A multiple of six gives
 // every shoe the same seating radius on the polygonal pressure shell.
 const bell=[[.027,0],[.047,0],[.047,.015],[.036,.028],[.064,.082],[.055,.082],[.027,.029],[.027,0]]
 const B=batch(host,m,{...geos,cylinder:new T.CylinderGeometry(1,1,1,36).rotateX(PI/2),
  bell:new T.LatheGeometry(bell.map(p=>new T.Vector2(...p)),16).rotateX(PI/2)})
 // The vehicle is parked on the non-rotating axial port.
 const nose=k.mesh(new T.CylinderGeometry(.149,.274,.3225,48),m.white,[0,0,.24925],host)
 nose.rotation.x=-PI/2
 sleeve(k,host,m.carbon,.097,port.seat,port.seal-port.park,port.flange,32)
 for(const [start,end,r,c] of [[-.037,port.flange,.097,'visor'],[port.flange,.088,.175,'amber'],[.4105,.4895,.284,'visor'],
  [.4895,.729,.303,'tile'],[.729,.8035,.272,'dark'],[.8035,.8945,.298,'gray'],[.8945,.95,.264,'lapis']]){
  B.cylinder(0,0,(start+end)/2,r,end-start,c)
 }
 // Open bells with a recessed throat, all seated on the aft bulkhead.
 B.cylinder(0,0,.966,.068,.032,'dark')
 B.push('pipe','titanium',[0,0,.99],[.038,.038,.016])
 const slope=Math.atan(.125/.3225),seat=.149+(.224-.088)*Math.tan(slope)
 for(let i=0;i<6;i++){
  const a=i*TAU/6
  // Each foot spans its own landing to the underside of the nose flange.
  // Leave the inner edge outside the seal and support all four corners.
  const tip=(i%2?port.rim:port.pad)-port.park
  B.box(pos(a,port.radius,(port.flange+tip)/2),[.028,.053,port.flange-tip],i%2?'amber':'titanium',qAngles(0,0,a))
  B.box(pos(a,seat+.0085*cos(slope),.224-.0085*sin(slope)),[.017,.063,.165],'titanium',qAngles(0,0,a).multiply(qAngles(0,slope)))
  B.box(pos(a,.3185,.612),[.031,.109,.225],i%2?'white':'titanium',qAngles(0,0,a),true)
  B.box(pos(a,.29,.45),[.012,.019,.079],'gray',qAngles(0,0,a))
  B.push('bell','carbon',pos(a,.155,.95))
  B.push('pin','teal',pos(a,.155,.9565),[.026,.026,.013])
  B.box(pos(a+PI/6,.149,.956),[.155,.021,.012],'titanium',qAngles(0,0,a+PI/6))
 }
 for(const side of [-1,1]){
  const q=qAngles(.08,side*.246,0)
  // All four inserts, bus strips and the rear ribs use the panel's own
  // tilted coordinate system. The root clevis meets the cabin side pod.
  const root=V([side*.357,0,.661])
  const point=(x,y=0,z=0)=>V([side*x,y,z]).applyQuaternion(q).add(root).toArray()
  B.cylinder(side*.349,0,.661,.031,.03,'titanium',qAngles(0,PI/2))
  B.pipe(root.toArray(),point(.058),.019,'dark')
  B.box(point(.368),[.62,.051,.296],'lapis',q)
  for(let j=0;j<4;j++){
   const x=.149+.146*j
   B.box(point(x,.036),[.123,.021,.257],'visor',q)
   B.box(point(x,.048),[.013,.003,.255],'teal',q)
   B.box(point(x,-.0325),[.023,.014,.272],'titanium',q)
  }
  B.push('pipe','amber',point(.368,0,-.148-.012*cos(PI/6)),[.012,.012,.62],q.clone().multiply(qAngles(0,PI/2)))
 }
 B.put()
}

// The lesson groups the two rings by function. Leave the exhibit's
// individual modules and fasteners on their original picking hierarchy.
function studyStation(hull,buffer,hub,panels,marker){
 const rings=[...hull.children,...buffer.children]
 studyPart(rings.filter(o=>o.userData.part==='环舱观察带'),'环舱观察带',
  '深色弧带标出舷窗区域。居住环上各段转过一周的时间相同，周期的秒数等于 60 除以每分钟转数。')
 studyPart(rings.filter(o=>o.name==='回转套环'),'回转套环',
  '套环围在中央轴舱外，随各自的舱环绕轴转动。调高居住环的转速，辅助环仍以原来的速率反向旋转。')
 studyPart(rings.filter(o=>o.name==='pipe.titanium'||o.name.startsWith('web.')),'径向桁架',
  '斜杆把桁架分成三角形，帮助保持环舱与套环之间的距离。沿同一根桁架向外看，各点角速度相同，线速度逐渐增大。')
 studyPart(hub.children.filter(o=>o.userData.part==='抛物面通信天线'||o.name==='天线支杆'),'抛物面通信天线',
  '沿天线对称轴入射的平行电磁波经曲面反射，汇聚到前方的馈源附近。天线支杆固定在中央轴舱上，不随居住环转动。')
 studyPart(panels.children.filter(o=>o.userData.part!=='太阳电池板'),'太阳翼桁架',
  '从背面看，桁架支承两侧的太阳电池板，并把它们连接到中央轴舱。改变居住环转速时，桁架与轴舱保持相对静止。')
 studyPart(marker,'观察点与半径',
  '橙色线段标出从转轴到观察点的半径。转速不变时，半径加倍，观察点的线速度和向心加速度的大小都加倍。')
}

export function orbitalCampus(k,[radius,rpm],step,preview=false){
 const geos=buildGeometries(),m=materials(k)
 const base=k.group([.04,0,0])
 const add=(title,z)=>{
  const group=k.group([0,0,z],base)
  group.userData.concept=title
  return piece(group,title,z<0?[0,0,-1]:[0,0,1],parts[title])
 }
 const hull=add('旋转居住环',.168),buffer=add('辅助舱环',-.687)
 const hub=add('中央轴舱',0),panels=add('太阳翼',-1.426),shuttle=add('接驳飞船',port.park)
 housingRing(k,hull,m,geos)
 housingRing(k,buffer,m,geos,true)
 const relative=.705+.295*radius/100
 const screw=fastenerKit(k,m.gray,m.amber,hardwareQuality)
 pressureStack(k,hub,m,geos,relative,screw)
 solarWings(k,panels,m,geos,screw)
 tender(k,shuttle,m,geos)
 const wings=preview&&partHeight(panels),ship=preview&&partHeight(shuttle)
 hull.scale.set(relative,relative,1)
 buffer.scale.set(.785,.785,.71)
 panels.rotation.z=.029
 base.rotation.z=.213
 const actual=ringDynamics(radius,rpm)
 const ambient=preview?.098:actual.omega
 const marker=k.group([0,0,.337],hull)
 const deckPoint=[1.745,0,0]
 if(preview){
  marker.visible=false
  stamp(k,hull,[0,1.748,.261],'JL  /  01',.28,.074)
 }else{
  studyStation(hull,buffer,hub,panels,marker)
  // Leave room for the outer fittings throughout a full revolution.
  k.groundY=Math.min(-2.22,-1.98*relative-.012)
  k.ball(.063,m.amber,deckPoint,marker);k.glow(deckPoint,'#ff7714',.445,marker)
  k.rod([0,0,0],deckPoint,.016,m.amber,marker)
  k.label('观察点',deckPoint,'#ed9637',marker)
  k.label('转轴',[0,0,1.003],'#67d5f9',hub)
  if(step<=1){
   k.label(step?'每分钟 '+rpm+' 圈':'r = '+radius+' m',[.893,0,0],'#ffcb5e',marker)
  }else{
   const radial=k.arrow([1.69,0,.05],[.635,0,.05],m.red,.043,marker)
   const tangent=k.arrow([1.745,0,.05],[1.745,.681,.05],m.teal,.032,marker)
   studyPart([radial,tangent],'速度与加速度',
    '青色箭头沿切线表示速度，红色箭头指向转轴表示向心加速度。两者始终垂直，速度方向不断改变，速率保持不变。')
   k.label('向心加速度',[.695,0,.06],'#ff9a69',marker)
   k.label('切向速度',[1.745,.678,.06],'#42dacc',marker)
  }
  k.bind(hull,1,rpm>=4?1:rpm+.5)
  k.bind(hub,0,radius>=140?60:radius+10)
  k.view([-.59,-.284,-.025,-.297][step],[.332,.168,.042,.221][step],[.903,.883,.863,.862][step])
  if(step===2){panels.visible=false;shuttle.visible=false;buffer.visible=false}
 }
 let spread=0,mode='cut'
 const shipZ=phase=>port.park+spread*1.208+(mode==='shell'?.39*(1+.941*phase):0)
 // Reserve both ends of the docking path so the framing stays steady
 // even when the ship is near the station at the start of the orbit.
 const fitHeight=preview?(camera,distance)=>Math.max(wings(camera,distance),
  ship(camera,distance,shipZ(-1)-shuttle.position.z),
  ship(camera,distance,shipZ(1)-shuttle.position.z)):null
 function split(value){
  spread=value
  hull.position.z=.168+value*.411
  buffer.position.z=-.687-value*.404
  panels.position.z=-1.426-value*1.26
  shuttle.position.z=port.park+value*1.208
  base.scale.setScalar(1-.142*value)
 }
 function setMode(name){
  mode=name
  panels.visible=name!=='flow'
  shuttle.visible=name!=='flow'
  buffer.visible=name!=='flow'
 }
 function advanceAt(t){
  hull.rotation.z=t*ambient+.048
  buffer.rotation.z=-t*.116+.29
  if(preview)shuttle.position.z=shipZ(sin(t*.66))
 }
 k.tick(t=>advanceAt(16*(step+t)))
 return {center:base,low:hull,high:buffer,split,advanceAt,setMode,fitHeight,components:[hull,buffer,hub,panels,shuttle],actual}
}
export const orbitalModels={station:orbitalCampus}


export const parts={
 旋转居住环:'居住区随外环转动，地板对人的支持力指向转轴。相同转速下，离轴越远，需要的向心加速度越大。',
 辅助舱环:'内侧舱环反向旋转。它与居住环有独立的转速，演示计算只针对外环。',
 中央轴舱:'连接旋转舱环与轴向的对接口。越靠近转轴，为维持同一角速度所需的向心加速度越小。',
 太阳翼:'正面蓝色光伏阵列把部分入射光能转化为电能。背面加强筋支承板面，导线从接线盒引向桁架。对照旋转舱环，留意太阳翼与中央轴舱保持相对静止。',
 接驳飞船:'飞船沿不随外环转动的轴向靠近对接口。这里只示意相对位置，不模拟对接控制。',

}
