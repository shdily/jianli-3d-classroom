import assert from 'node:assert/strict'
import {Box3,Vector3,PerspectiveCamera} from 'three'
import {atelierModels} from '../src/atelier-models.js'
import {makeKit,dispose} from '../src/primitives.js'

// Compare the inner edge of the flat scale with the curved glass at the
// same x, including the part below the waterline where they used to cross.
globalThis.matchMedia=()=>({matches:true})
const {Stage}=await import('../src/stage.js')
let scales=0,views=0
for(const w of [40,50,60])for(const v of [10,15,20,25])for(const step of [0,1,2,3]){
 const k=makeKit()
 k.glow=(p,c,r,parent)=>k.group(p,parent)
 try{
  atelierModels.displacement(k,[w,v],step)
  k.root.updateMatrixWorld(true)
  for(const i of [0,1]){
   const water=k.root.getObjectByName('level-'+i),g=water.parent
   const glass=g.children.find(o=>o.geometry?.parameters?.openEnded)
   const plate=g.children.find(o=>o.geometry?.constructor.name==='RoundedBoxGeometry')
   const bounds=o=>new Box3().setFromObject(o,true).translate(g.position.clone().negate())
   const panel=bounds(plate)
   const radius=glass.geometry.parameters.radiusTop
   const nearest=panel.distanceToPoint(new Vector3(0,water.position.y,0))
   assert(nearest>radius,`scale at radius ${nearest} intersects glass at ${radius}`)
   const ticks=g.children.filter(o=>o.geometry?.constructor.name==='BoxGeometry')
   const numbers=g.children.filter(o=>o.geometry?.constructor.name==='BufferGeometry')
   assert.equal(ticks.length,21)
   assert.equal(numbers.length,6)
   for(const o of [...ticks,...numbers])assert(bounds(o).min.z>panel.max.z)
   const level=ticks[(i?w+v:w)/5]
   assert(Math.abs(level.position.y-bounds(water).max.y)<1e-6)
   scales++
  }
  // A label can miss every other label and still cover the very tick it
  // describes. Project the visible part of that tick with the lesson camera.
  for(const [wpx,h,dock] of [[292,370,126],[362,410,126],[924,480,128]]){
   const camera=new PerspectiveCamera(30,1,.1,65)
   const stage={k,course:{id:'displacement'},w:wpx,h,dock,camera,pose:k.pose,target:k.pose,
    pan:[0,0],labels:{},labelObstacles:[{left:10,top:10,right:wpx-10,bottom:47}],
    updateGizmo(){},footprint(){},renderer:{render(){}},u:.5}
   for(const [i,label] of k.labels.entries()){
    const style={setProperty(){}}
    label.el={style,firstChild:{textContent:label.text,style,offsetWidth:(i===2?77:86)+(wpx>530?17:0),offsetHeight:27}}
   }
   Stage.prototype.draw.call(stage,0)
   Stage.prototype.locate.call(stage)
   for(const label of k.labels){
    assert(label.box,'标注缺失 '+label.text)
    const b=label.box
    for(const i of [0,1]){
     const water=k.root.getObjectByName('level-'+i)
     for(const x of [-.98,-.85,-.65,-.47,-.35]){
      const p=water.parent.localToWorld(new Vector3(x,2*water.position.y,.781)).project(camera)
      const px=(1+p.x)*wpx/2,py=(1-p.y)*h/2
      assert(px<b.left||px>b.right||py<b.top||py>b.bottom,
       [w,v,step,wpx,label.text,'遮挡量筒刻度',i].join(' '))
     }
    }
   }
   views++
  }
 }finally{dispose(k.root)}
}
console.log('量筒刻度底板与筒壁分离，长短刻线、数字和水位对齐通过',scales,'标注避开读数',views)
