import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {spectrumModels} from '../src/spectrum-models.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const box=o=>new Box3().setFromObject(o,true)
const middle=o=>box(o).getCenter(new Vector3())
const minimum={}
let frames=0
function gap(name,value){
 assert(value>1e-5,name+' '+value)
 minimum[name]=Math.min(minimum[name]??Infinity,value)
}
function vertices(o,i){
 const m=new Matrix4(),p=o.geometry.attributes.position
 if(o.isInstancedMesh)o.getMatrixAt(i,m)
 m.premultiply(o.matrixWorld)
 return Array.from({length:p.count},(_,j)=>new Vector3().fromBufferAttribute(p,j).applyMatrix4(m))
}
function check(id,params,step,fn){
 const k=makeKit(),nodes=[]
 try{
  spectrumModels[id](k,params,step)
  k.root.traverse(o=>nodes.push(o))
  const tick=t=>{k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true);frames++}
  tick(0)
  fn({part:name=>nodes.filter(o=>o.userData.assembly?.name===name),tick,k})
 }finally{dispose(k.root)}
}

for(const a of [2,9])for(const b of [2,9])for(let step=0;step<4;step++){
 check('logscale',[a,b],step,({part,tick,k})=>{
  const cursor=k.root.getObjectByName('cursor'),[glass,index]=cursor.children
  const pivot=part('滑尺起点')[0],frame=part('平移导轨与尺座')
  const rails=frame.filter(o=>o.geometry.type==='CylinderGeometry'&&!o.isInstancedMesh)
  const shoes=cursor.children.filter(o=>o.geometry?.type==='ExtrudeGeometry'&&box(o).min.z<0)
  assert.equal(rails.length,2);assert.equal(shoes.length,2)
  near(box(index).max.z,box(glass).min.z)
  for(const [scale,engraving] of [['上方滑尺','滑尺刻度'],['下方固定尺','固定尺刻度']]){
   const face=part(scale)[0].children.find(o=>o.geometry?.parameters?.height>.7)
   const marks=part(engraving),z=box(face).max.z
   const ticks=[]
   for(const mark of marks){
    if(mark.isLineSegments){
     const points=vertices(mark)
     for(let i=0;i<points.length;i+=2)ticks.push(new Box3().setFromPoints(points.slice(i,i+2)))
    }else if(mark.geometry.type==='BoxGeometry'){
     for(let j=0;j<(mark.count??1);j++){
      const bounds=new Box3().setFromPoints(vertices(mark,j))
      near(bounds.min.z,z);ticks.push(bounds)
     }
    }
    gap('index over marks',box(index).min.z-box(mark).max.z)
   }
   assert.equal(ticks.length,scale==='上方滑尺'?91:181)
   ticks.sort((u,v)=>u.min.x-v.min.x)
   for(const [j,t] of ticks.entries()){
    if(j)gap('adjacent graduations',t.min.x-ticks[j-1].max.x)
    const value=j<=90?1+j/10:j-80
    near(t.getCenter(new Vector3()).x,face.parent.position.x+3.061*Math.log10(value))
    // The rounded rim cannot support a mark beyond the flat of the scale.
    for(const p of [t.min,t.max]){
     const hit=new Raycaster(new Vector3(p.x,p.y,1),new Vector3(0,0,-1)).intersectObject(face)[0]
     near(hit.point.z,z)
    }
   }
  }
  const [yaw,pitch]=k.pose,eye=new Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(14.7)
  for(const t of [0,.01,.18,.5,.82,.99,1,.35,0]){
   tick(t)
   if(!cursor.visible)continue
   for(const rail of rails){
    const centre=middle(rail),shoe=shoes.find(o=>Math.sign(o.position.y)===Math.sign(centre.y))
    const range=box(rail),bounds=box(shoe)
    gap('rail ends',Math.min(bounds.min.x-range.min.x,range.max.x-bounds.max.x))
    // Probe the bore along the shaft and across its facets, including
    // mid-chord points, so an uncut or off-centre shoe cannot pass.
    centre.x=range.min.x
    assert.equal(new Raycaster(centre,new Vector3(1,0,0)).intersectObject(shoe).length,0)
    centre.x=middle(shoe).x
    for(let i=0;i<48;i++){
     const q=(i+.001)*Math.PI/24
     const hit=new Raycaster(centre,new Vector3(0,Math.cos(q),Math.sin(q))).intersectObject(shoe)[0]
     gap('rail bore',hit.distance-(range.max.z-range.min.z)/2)
    }
   }
   if(!t){
    const ray=new Raycaster(eye,middle(pivot).sub(eye).normalize())
    assert(ray.intersectObject(pivot).length)
    assert.equal(ray.intersectObject(cursor).length,0)
   }
   if(step===3||step===2&&t===1)near(middle(index).x,3.061*(Math.log10(a*b)-1))
  }
 })
}

for(const d of [30,50,80])for(let A=30;A<=75;A+=5)for(let step=0;step<4;step++){
 check('sinerule',[d,A],step,({part,k,tick})=>{
  const {a,b,c}=k.root.getObjectByName('survey').userData
  const signal=part('测线追踪点')[0],flag=part('对岸目标旗')
  const tripod=part('测点三脚架'),scopes=part('测角仪镜筒')
  assert.equal(tripod.length,3);assert.equal(scopes.length,2)
  for(const g of tripod){
   const [legs,pads]=g.children.filter(o=>o.isInstancedMesh)
   const head=g.children.find(o=>o.geometry?.type==='CylinderGeometry'&&!o.isInstancedMesh&&o.geometry.parameters.radiusBottom>.115)
   for(let i=0;i<3;i++){
    const foot=new Box3().setFromPoints(vertices(pads,i))
    for(const p of vertices(legs,i)){
     if(p.y>foot.max.y+.1)near(p.y,box(head).min.y)
     else{
      near(p.y,foot.max.y)
      const centre=foot.getCenter(new Vector3())
      gap('pad edge',pads.geometry.parameters.radiusTop*Math.cos(Math.PI/12)-Math.hypot(p.x-centre.x,p.z-centre.z))
     }
    }
   }
  }
  for(const scope of scopes){
   const axis=new Vector3(1,0,0).transformDirection(scope.matrixWorld)
   const lens=middle(scope.children[2])
   const target=new Vector3(c[0],middle(flag[1]).y,c[2])
   near(axis.dot(target.sub(lens).normalize()),1)
   const mount=scope.parent.children.filter(o=>o.geometry?.type==='CylinderGeometry'&&!o.isInstancedMesh)
   near(box(scope.children[0]).min.y,Math.max(...mount.map(o=>box(o).max.y)))
  }
  const top=Math.max(...[...scopes,...flag].map(o=>box(o).max.y))
  for(const t of [0,.02,.15,.5,.85,.98,1,.3,0]){
   tick(t)
   const p=new Vector3(...(step===1?b:a)).lerp(new Vector3(...(step===0?b:c)),t*t*(3-2*t))
   near(middle(signal).distanceTo(p),0)
   gap('signal over instruments',box(signal).min.y-top)
  }
 })
}
console.log({frames,minimum})
