import * as T from 'three'

const {PI,sin,cos}=Math,tau=2*PI,O=[0,0,0]
const lacquer=(color,metalness=.38,roughness=.228)=>new T.MeshPhysicalMaterial({
 color,metalness,roughness,clearcoat:.58,clearcoatRoughness:.175,side:T.DoubleSide
})
function parts(){
 return {
  cobalt:lacquer('#095ee3',.289),azure:lacquer('#169ff3',.243),dark:lacquer('#142c49',.583),
  amber:lacquer('#ffac21',.362),orange:lacquer('#ff6216',.238),chrome:lacquer('#c7ddef',.825,.179),
  mint:lacquer('#0dd6ac',.216),jade:lacquer('#00a1a1',.274),peony:lacquer('#ff397c',.209),lilac:lacquer('#9561eb',.219),
  mango:lacquer('#ffd340',.227),teal:lacquer('#117e99',.269),coral:lacquer('#ff3545',.171),
  brass:lacquer('#f6ba45',.663,.224),black:lacquer('#273855',.615,.301),ice:lacquer('#f7ffff',.292)
 }
}
function disc(k,g,r,h,m,p){
 const o=k.cyl(r,r,h,m,p,g);o.rotation.x=PI/2;return o
}
function rim(k,g,r,t,m,p=O){
 return k.mesh(new T.TorusGeometry(r,t,14,128),m,p,g)
}
function bezel(k,g,r,width,depth,m,z=0,from=0,sweep=tau){
 const shape=new T.Shape()
 shape.absarc(0,0,r,from,from+sweep,false)
 shape.absarc(0,0,r-width,from+sweep,from,true);shape.closePath()
 const geo=new T.ExtrudeGeometry(shape,{depth,bevelSegments:3,bevelThickness:.013,bevelSize:.013,curveSegments:72})
 return k.mesh(geo,m,[0,0,z-depth*.5],g)
}
function ticks(k,g,r,t,count,start,end,material,z,major=5){
 const geo=new T.BoxGeometry(1,1,1),temp=new T.Object3D(),positions=[],v=new T.Vector3()
 for(let i=0;i<count;i++){
  const length=i%major?t*.54:t,angle=start+(end-start)*i/(count-1)
  temp.position.set((r-length*.5)*cos(angle),(r-length*.5)*sin(angle),z)
  temp.rotation.z=angle;temp.scale.set(length,i%major?.012:.024,.012)
  temp.updateMatrix()
  for(const id of geo.index.array)positions.push(...v.fromBufferAttribute(geo.attributes.position,id).applyMatrix4(temp.matrix).toArray())
 }
 geo.dispose()
 const obj=new T.BufferGeometry()
 obj.setAttribute('position',new T.Float32BufferAttribute(positions,3));obj.computeVertexNormals()
 k.mesh(obj,material,O,g)
}
function jewel(k,g,x,y,z,M,r=.166){
 disc(k,g,r,.069,M.dark,[x,y,z])
 rim(k,g,r*.87,r*.109,M.chrome,[x,y,z+.038])
 disc(k,g,r*.654,.062,M.brass,[x,y,z+.043])
 k.soft([r*.87,.025,.016],M.black,[x,y,z+.075],g,.006).rotation.z=.34
}

// A small folded paper solid. Each inset triangular panel has a tiny central ridge.
function folded(k,M,position,radius){
 const body=k.group(position)
 body.rotation.set(.353,-.174,.125)
 const core=new T.IcosahedronGeometry(radius*.963)
 k.mesh(core,M.ice,O,body)
 const colors=[M.mint,M.jade,M.peony,M.orange,M.mango,M.lilac,M.azure]
 const points=new T.IcosahedronGeometry(radius).attributes.position
 for(let i=0;i<points.count;i+=3){
  const v=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(points,i+j))
  const center=v[0].clone().add(v[1]).add(v[2]).divideScalar(3)
  const corners=v.map(p=>p.clone().lerp(center,.021))
  const peak=center.clone().multiplyScalar(1.087)
  const verts=[]
  for(let j=0;j<3;j++)verts.push(...corners[j].toArray(),...corners[(j+1)%3].toArray(),...peak.toArray())
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geo.computeVertexNormals()
  k.mesh(geo,colors[(i/3*3+Math.floor(i/9))%colors.length],O,body)
 }
}
function plus(k,pos,color,scale,angle){
 const g=k.group(pos)
 g.rotation.set(-.156,.314,angle)
 g.scale.setScalar(scale)
 const shape=new T.Shape()
 const v=[[-.17,.53],[.17,.53],[.17,.17],[.53,.17],[.53,-.17],[.17,-.17],[.17,-.53],[-.17,-.53],[-.17,-.17],[-.53,-.17],[-.53,.17],[-.17,.17]]
 shape.setFromPoints(v.map(([x,y])=>new T.Vector2(x,y)))
 k.mesh(new T.ExtrudeGeometry(shape,{depth:.217,bevelThickness:.047,bevelSize:.047,bevelSegments:4}),color,O,g)
}
function swirl(k,g,M,a,b,color){
 const point=(t,r=2.219)=>[r*cos(t),0,r*sin(t)]
 const arc=(start,end,r=2.219)=>Array.from({length:52},(_,i)=>point(start+(end-start)*i/51,r))
 k.tube(arc(a,b),.039,color,g)
 k.tube(arc(a+.21,b-.214,2.342),.016,M.mango,g)
 const tip=new T.Vector3(-sin(b),0,cos(b))
 const o=k.cyl(0,.133,.297,color,point(b),g)
 o.position.addScaledVector(tip,.117)
 o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),tip)
 for(let i=0;i<3;i++)k.ball(.068-i*.012,i===1?M.mango:color,point(a-.12-.107*i),g)
}

// An adjustable bow compass in front of an engraved half-circle protractor.
export function math(k){
 const M=parts()
 folded(k,M,[-2.109,-.501,.612],.681)
 plus(k,[1.788,.579,.031],M.peony,.56,-.282)
 k.ball(.141,M.mint,[1.459,1.041,-.245])
 const scale=k.group([-.37,-.61,-.499])
 scale.rotation.set(-.203,.317,.251)
 bezel(k,scale,1.863,.446,.139,M.amber,0,0,PI)
 bezel(k,scale,1.434,.054,.154,M.brass,0,0,PI)
 k.soft([3.758,.297,.184],M.amber,[0,-.088,0],scale,.063)
 k.soft([3.532,.047,.056],M.brass,[0,-.187,.093],scale,.018)
 ticks(k,scale,1.808,.267,91,0,PI,M.dark,.087)
 const small=[]
 for(let i=1;i<12;i++){
  const a=PI*i/12
  small.push([1.474*cos(a),1.474*sin(a),.097])
 }
 for(const p of small)disc(k,scale,.037,.017,M.dark,p)
 disc(k,scale,.267,.187,M.amber,O);disc(k,scale,.152,.035,M.dark,[0,0,.096])
 rim(k,scale,.159,.022,M.brass,[0,0,.135])
 const g=k.group([.166,1.067,.355]);g.rotation.set(-.087,-.276,-.176)
 const stem=k.group([0,.301,0],g)
 k.cyl(.097,.139,.185,M.brass,O,stem)
 k.cyl(.123,.114,.421,M.cobalt,[0,.257,0],stem)
 for(let j=0;j<5;j++)k.cyl(.127,.127,.029,M.dark,[0,.12+j*.064,0],stem)
 k.cyl(.121,.137,.041,M.brass,[0,.472,0],stem)
 for(const d of [-1,1]){
  const leg=k.group([0,0,-.066*d],g);leg.rotation.z=d*.49
  k.soft([.289,1.872,.241],M.cobalt,[0,-1.027,0],leg,.066)
  k.soft([.125,1.299,.047],M.azure,[0,-1.019,.096],leg,.021)
  k.soft([.064,.828,.029],M.chrome,[0,-.947,.126],leg,.014)
  for(let j=0;j<3;j++)k.soft([.236,.037,.039],M.azure,[0,-1.669-j*.071,.11],leg,.011)
  k.cyl(.171,.17,.18,M.dark,[0,-1.962,0],leg)
  k.cyl(.176,.175,.051,M.brass,[0,-1.949,0],leg)
  jewel(k,leg,0,-1.977,.148,M,.107)
  if(d===-1){
   k.cyl(.127,.09,.318,M.chrome,[0,-2.208,0],leg)
   k.cyl(.092,.012,.441,M.black,[0,-2.576,0],leg)
  }else{
   k.cyl(.099,.103,.436,M.amber,[0,-2.243,0],leg)
   k.cyl(.103,.044,.222,M.chrome,[0,-2.56,0],leg)
   k.cyl(.044,.014,.129,M.dark,[0,-2.732,0],leg)
   k.rod([.08,-2.12,0],[.214,-2.12,0],.046,M.chrome,leg)
   k.rod([.18,-2.12,0],[.274,-2.12,0],.098,M.brass,leg)
  }
  jewel(k,leg,0,-1.121,.17,M,.102)
 }
 k.rod([-.632,-.993,.19],[.633,-.993,.19],.042,M.chrome,g)
 k.rod([-.138,-.993,.19],[.133,-.993,.19],.176,M.dark,g)
 for(let j=-3;j<=3;j++)k.rod([j*.036-.01,-.993,.19],[j*.036+.01,-.993,.19],.191,M.brass,g)
 disc(k,g,.382,.261,M.dark,[0,0,.18]);disc(k,g,.337,.133,M.cobalt,[0,0,.317])
 rim(k,g,.278,.037,M.chrome,[0,0,.389]);jewel(k,g,0,0,.415,M,.206)
}

// A three-axis mechanical gyroscope with a spun copper flywheel.
export function physics(k){
 const M=parts(),outer=k.group()
 outer.rotation.set(.224,-.44,-.522)
 bezel(k,outer,1.725,.169,.276,M.orange)
 for(const d of [-1,1]){
  rim(k,outer,1.701,.032,M.brass,[0,0,d*.145])
  rim(k,outer,1.567,.027,M.dark,[0,0,d*.131])
  k.rod([0,d*1.317,0],[0,d*1.916,0],.099,M.chrome,outer)
  k.rod([0,d*1.685,0],[0,d*1.843,0],.184,M.dark,outer)
  k.rod([0,d*1.772,0],[0,d*1.824,0],.189,M.brass,outer)
  jewel(k,outer,0,d*1.648,.154,M,.138)
 }
 ticks(k,outer,1.669,.072,120,0,tau-tau/120,M.dark,.163)
 const inner=k.group(O,outer);inner.rotation.y=1.114
 bezel(k,inner,1.406,.14,.206,M.mint)
 rim(k,inner,1.323,.038,M.teal,[0,0,.109])
 for(const d of [-1,1]){
  k.rod([d*.975,0,0],[d*1.488,0,0],.094,M.brass,inner)
  k.rod([d*1.165,0,0],[d*1.29,0,0],.155,M.orange,inner)
  jewel(k,inner,d*1.337,0,.147,M,.112)
 }
 const cassette=k.group(O,inner);cassette.rotation.x=-1.212
 bezel(k,cassette,1.088,.122,.176,M.amber)
 rim(k,cassette,1.046,.015,M.ice,[0,0,.092])
 const axle=k.group(O,cassette)
 swirl(k,axle,M,-.622,1.495,M.cobalt)
 swirl(k,axle,M,2.462,4.604,M.jade)
 k.rod([0,-1.177,0],[0,1.177,0],.074,M.chrome,axle)
 const rotor=[[0,-.386],[.236,-.386],[.323,-.243],[.717,-.224],[.851,-.303],[.898,-.272],[.93,-.165],[.93,.165],[.898,.272],[.851,.303],[.717,.224],[.323,.243],[.236,.386],[0,.386]]
 k.mesh(new T.LatheGeometry(rotor.map(([x,y])=>new T.Vector2(x,y)),128),M.orange,O,axle)
 k.cyl(.937,.937,.127,M.cobalt,O,axle)
 for(const d of [-1,1]){
  k.cyl(.941,.941,.034,M.brass,[0,.095*d,0],axle)
  k.ring(.656,.027,M.chrome,[0,.239*d,0],axle)
  k.ring(.853,.032,M.brass,[0,.304*d,0],axle)
  k.cyl(.241,.237,.087,M.dark,[0,.397*d,0],axle)
  k.cyl(.162,.164,.066,M.brass,[0,.484*d,0],axle)
  k.cyl(.141,.141,.154,M.dark,[0,.932*d,0],axle)
  for(let j=0;j<12;j++){
   const phi=j*tau/12
   k.cyl(.07,.07,.032,M.dark,[.519*cos(phi),.245*d,.519*sin(phi)],axle)
  }
 }
}

// A single closed (2,3) torus knot. The colour progression follows arc order
// so that it remains possible to trace the strand at the crossings.
export function mathAlt(k){
 const M=parts(),g=k.group([-.315,.045,0])
 g.rotation.set(.254,-.294,.157)
 class Trefoil extends T.Curve{
  getPoint(u,target=new T.Vector3()){
   const t=tau*u,r=.559*(2+.992*cos(3*t))
   return target.set(r*cos(2*t),r*sin(2*t),.661*sin(3*t))
  }
 }
 const curve=new Trefoil(),n=456,segments=36,r=.334
 const geometry=new T.TubeGeometry(curve,n,r,segments,true)
 const palette=['#0d59f2','#169bff','#04d0cb','#12dca2','#fbda37','#ff7620','#ff3545','#ff307a','#ac47ef','#0d59f2'].map(hex=>new T.Color(hex))
 const colors=[]
 for(let i=0;i<=n;i++){
  const f=(palette.length-1)*i/n,j=Math.min(palette.length-2,Math.floor(f))
  const color=palette[j].clone().lerp(palette[j+1],f-j)
  for(let s=0;s<=segments;s++)colors.push(color.r,color.g,color.b)
 }
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const surface=lacquer('#ffffff',.186,.225)
 surface.vertexColors=true
 k.mesh(geometry,surface,O,g)
 for(let i=0;i<6;i++){
  const t=(i+.295)/6
  for(const d of [-1,0,1]){
   const u=t+.00394*d
   const ring=rim(k,g,r+.001,d===0?.024:.008,d===0?M.brass:M.ice,curve.getPointAt(u).toArray())
   ring.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),curve.getTangentAt(u))
  }
 }
 const pi=k.group([1.326,-.747,.891])
 pi.rotation.set(-.158,.328,-.201)
 const stroke=new T.Shape()
 stroke.moveTo(-.644,.275)
 stroke.bezierCurveTo(-.573,.544,-.461,.606,-.202,.606)
 stroke.lineTo(.636,.606);stroke.lineTo(.583,.371);stroke.lineTo(.327,.371)
 stroke.bezierCurveTo(.255,-.248,.26,-.366,.596,-.24)
 stroke.lineTo(.569,-.405)
 stroke.bezierCurveTo(.372,-.61,.037,-.549,.037,-.224)
 stroke.lineTo(.092,.371);stroke.lineTo(-.178,.371)
 stroke.bezierCurveTo(-.177,.019,-.218,-.487,-.366,-.501)
 stroke.bezierCurveTo(-.497,-.532,-.627,-.41,-.515,-.257)
 stroke.bezierCurveTo(-.399,-.087,-.369,.052,-.349,.359)
 stroke.bezierCurveTo(-.415,.359,-.461,.351,-.547,.221)
 stroke.closePath()
 const geo=new T.ExtrudeGeometry(stroke,{depth:.219,bevelThickness:.036,bevelSize:.027,bevelSegments:4,curveSegments:18})
 k.mesh(geo,M.amber,O,pi)
 plus(k,[-2.389,-.429,.571],M.mango,.389,-.238)
 k.ball(.124,M.cobalt,[-2.365,.043,.504])
}

// A prism cut in an equilateral section. Dispersion is exaggerated for the cover.
// Each ray crosses both faces according to Snell's law for its illustrative index.
export function physicsAlt(k){
 const M=parts(),g=k.group([0,0,0])
 g.rotation.set(.083,-.283,.067)
 const beta=PI/6,alpha=17*PI/180,H=1.733,B=-.924,half=(H-B)*Math.tan(beta),depth=.879
 const tri=[[-half,B],[half,B],[0,H]],entry=[(.192-H)*Math.tan(beta),.192,0]
 const shape=new T.Shape(tri.map(([x,y])=>new T.Vector2(x,y)))
 const glass=new T.MeshPhysicalMaterial({color:'#a1e7ff',metalness:.015,roughness:.127,clearcoat:1,clearcoatRoughness:.058,
  transparent:true,opacity:.315,side:T.DoubleSide,depthWrite:false})
 const prism=new T.ExtrudeGeometry(shape,{depth:2*depth,bevelSegments:4,bevelSize:.039,bevelThickness:.052})
 k.mesh(prism,glass,[0,0,-depth],g)
 const glint=lacquer('#3bbaf7',.33,.145)
 for(const z of [-depth,depth])for(let i=0;i<3;i++){
  const a=[...tri[i],z],b=[...tri[(i+1)%3],z]
  k.rod(a,b,.027,z<0?M.azure:glint,g)
  k.ball(.036,M.ice,a,g)
  if(z>0){
   k.rod([...tri[i],-z],a,.029,glint,g)
   k.rod([a[0]*.949,a[1]*.949,z+.035],[b[0]*.949,b[1]*.949,z+.035],.009,M.ice,g)
  }
 }
 const direction=new T.Vector3(cos(alpha),sin(alpha),0),A=new T.Vector3(...entry)
 const lamp=k.group(A.clone().addScaledVector(direction,-.941).toArray(),g)
 lamp.rotation.z=alpha-PI/2
 const barrel=(rt,rb,h,m,y)=>k.cyl(rt,rb,h,m,[0,y,0],lamp)
 barrel(.273,.273,.737,M.orange,-.602)
 barrel(.297,.297,.11,M.dark,-.949)
 barrel(.301,.301,.047,M.brass,-.879)
 for(let j=0;j<7;j++)barrel(.281,.281,.028,j===3?M.mango:M.coral,-.766+j*.061)
 barrel(.385,.272,.241,M.cobalt,-.289)
 barrel(.384,.384,.14,M.dark,-.116)
 barrel(.406,.406,.052,M.chrome,-.053)
 barrel(.37,.37,.045,M.azure,-.013)
 barrel(.305,.305,.04,M.mango,.025)
 barrel(.248,.248,.032,k.basic('#fff8c7'),.055)
 for(let i=0;i<14;i++){
  const q=i*tau/14
  const groove=k.soft([.027,.097,.064],M.azure,[.383*cos(q),-.115,.383*sin(q)],lamp,.012)
  groove.rotation.y=-q
 }
 const active=lamp.localToWorld(new T.Vector3(0,.071,0))
 const start=g.worldToLocal(active)
 k.rod(start.toArray(),entry,.061,k.basic('#fff6c4'),g)
 k.rod(start.toArray(),entry,.092,k.mat('#ffb121',.32,.16,.128),g)
 function beam(a,b,r0,r1,m){
  const delta=b.clone().sub(a)
  const o=k.cyl(r1,r0,delta.length(),m,a.clone().lerp(b,.5).toArray(),g)
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize())
 }
 const spectrum=['#ff283c','#ff7a00','#ffcf05','#36cf59','#00cde3','#2367ff','#9e4eff']
 for(let i=0;i<spectrum.length;i++){
  const n=1.448+i*.0331
  const slope=Math.asin(Math.sin(alpha+beta)/n)-beta
  const length=((H-entry[1])*Math.tan(beta)-entry[0])/(cos(slope)+sin(slope)*Math.tan(beta))
  const exit=A.clone().addScaledVector(new T.Vector3(cos(slope),sin(slope),0),length)
  const turn=beta-Math.asin(n*Math.sin(beta-slope))
  const end=exit.clone().addScaledVector(new T.Vector3(cos(turn),sin(turn),0),2.094)
  const color=k.basic(spectrum[i])
  beam(A,exit,.014,.022,color)
  beam(exit,end,.021,.063,color)
  k.ball(.063,color,end.toArray(),g)
 }
 const glintAt=(x,y,z,r,m)=>{
  const gem=k.group([x,y,z],g)
  for(const sign of [-1,1]){
   k.cyl(sign===1?0:.255*r,sign===1?.255*r:0,r,m,[0,sign*.5*r,0],gem)
   k.cyl(sign===1?0:.247*r,sign===1?.247*r:0,.724*r,m,[sign*.362*r,0,0],gem).rotation.z=-PI/2
  }
 }
 glintAt(-1.601,1.051,.461,.23,M.mango)
 glintAt(-1.29,1.31,.657,.108,M.peony)
 glintAt(1.286,.793,.493,.172,M.mint)
}

