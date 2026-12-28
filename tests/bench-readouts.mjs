// Use the actual model faces and camera transforms, with CSS-size estimates
// for the labels. Browser checks cover the final font metrics and controls.
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene,Vector3} from 'three'
import {experiments} from '../scripts/workshops.mjs'
import {dispose} from '../src/primitives.js'
import {visibleLineage} from '../src/museum.js'
import {BenchView} from '../src/bench-view.js'
import {defaults} from '../src/experiment-data.js'

const ctx=new Proxy({measureText:t=>({width:String(t).length*12})},{get:(o,p)=>o[p]||(()=>({addColorStop(){}}))})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const target={
 'apparatus-photometer':[3,'照度差 / 照度和'],
 'apparatus-spring':[1,'伸长量','作用力'],
 'apparatus-atwood':[3,'左侧','右侧'],
 'apparatus-compass':[2,'磁针北端','磁北分量','线圈分量'],
 'apparatus-resonance':[3,'水面','位移图'],
 'instrument-scope':[2,'输入信号'],
 'instrument-balance':[2,'105 g'],
 'instrument-micrometer':[2,'第 17 格']
}
const dot={setAttribute(){}},pt=new Vector3()
let states=0,labels=0,readings=0
for(const [id,[shot,...expected]] of Object.entries(target)){
 const exp=experiments.find(e=>e.id===id)
 const view=Object.assign(Object.create(BenchView.prototype),{
  scene:new Scene(),camera:new PerspectiveCamera(32,1,.04,240),focus:new Vector3(),frameTime:0,tags:true
 })
 view.present(exp,id==='instrument-balance'?[100,10,1]:defaults(exp))
 try{
  const {k}=view
  assert.ok(k.readouts?.length,id)
  if(id==='instrument-balance'){
   const signs=k.readouts.filter(o=>o.parent.name.startsWith('weight-'))
   assert.equal(signs.length,10)
  }
  view.overlay={}
  view.leaders=k.labels.map(()=>({g:{style:{}},line:dot,dot}))
  for(const [w,h] of [[330,241],[360,261],[400,288],[792,422]]){
   view.dimensions=[w,h];view.camera.aspect=w/h
   view.nodes=k.labels.map(l=>({style:{},offsetWidth:21+Math.round([...l.text].reduce((s,c)=>s+(c.charCodeAt(0)>127?1:.55),0)*(w<580?11:12)),offsetHeight:w<580?23:25}))
   for(const i of [0,shot]){
    view.look(i,true);view.sample(0);k.flush?.();k.root.updateMatrixWorld(true);view.aim();view.placeLabels()
    const tags=k.labels.filter((l,j)=>!view.nodes[j].hidden)
    if(i)for(const text of expected)assert.ok(tags.some(l=>l.text===text),id+' '+w+' '+text)
    for(const l of tags)assert.ok(Math.hypot(l.x-l.box.endX,l.y-l.box.endY)<=(w<530?72:90)+1e-5,id)
    for(const mark of k.readouts){
     if(!visibleLineage(mark))continue
     const g=mark.geometry
     if(!g.boundingBox)g.computeBoundingBox()
     g.boundingBox.getCenter(pt).applyMatrix4(mark.matrixWorld).project(view.camera)
     if(Math.max(Math.abs(pt.x),Math.abs(pt.y),Math.abs(pt.z))>=1)continue
     const x=(1+pt.x)*w/2,y=(1-pt.y)*h/2
     for(const {text,box:b} of tags)assert.ok(x<b.left||x>b.right||y<b.top||y>b.bottom,id+' '+w+' '+text+' 遮挡读数')
     readings++
    }
    labels+=tags.length;states++
   }
  }
 }finally{view.model.dispose?.();dispose(view.k.root)}
}
console.log({states,labels,readings})
