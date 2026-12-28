import assert from 'node:assert/strict'
import {Box3,Matrix4,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {studioModels} from '../src/studio-models.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const bounds=o=>new Box3().setFromObject(o,true)
const all=(o,key)=>o.getObjectsByProperty('name',key)
const minimum={probe:Infinity,guide:Infinity,finder:Infinity,dice:Infinity}
let frames=0
function check(id,v,step,inspect){
 const k=makeKit()
 try{
  studioModels[id](k,v,step)
  const sample=t=>{
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   frames++
  }
  sample(0)
  inspect(k.root,sample,key=>k.root.getObjectByName(key),k.controls)
 }finally{dispose(k.root)}
}

for(const v of [[1,1],[7,5],[1,5],[7,1],[4,2]])for(let step=0;step<4;step++)
 check('grid',v,step,(root,sample,get,controls)=>{
  const stations=all(root,'station'),probe=get('probe'),dot=get('finder')
  const guides=[get('column-guide'),get('row-guide')].filter(Boolean).map(bounds)
  assert.equal(stations.length,35)
  assert.equal(guides.length,step<2?1:2)
  for(const s of stations){
   const {i,j}=s.userData
   assert.deepEqual(controls.get(get('coordinate-field')).project(s.position.x,s.position.y),{0:i,1:j})
   near(bounds(s.children[0]).max.z,bounds(s.children[2]).min.z)
   assert(bounds(s).max.z<guides[0].min.z)
  }
  if(guides.length===2)minimum.guide=Math.min(minimum.guide,guides[1].min.z-guides[0].max.z)
  for(const t of [0,.25,.499,.5,.75,1,0,1]){
   sample(t)
   const pod=bounds(probe)
   minimum.probe=Math.min(minimum.probe,pod.min.z-guides.at(-1).max.z)
   minimum.finder=Math.min(minimum.finder,bounds(dot).min.z-pod.max.z)
   if(t===1){
    near(probe.position.x,dot.position.x)
    near(probe.position.y,dot.position.y)
   }
  }
 })

for(let n=2;n<=12;n++)check('chance',[n],3,(root,sample,get)=>{
 const table=get('result-back'),examples=all(root,'example'),tiles=all(root,'outcome')
 assert.equal(tiles.length,36)
 assert.equal(examples.length,6-Math.abs(n-7))
 const surface=bounds(table).max.z
 for(const [i,pair] of examples.entries()){
  const [left,right]=pair.children
  minimum.dice=Math.min(minimum.dice,bounds(right).min.x-bounds(left).max.x)
  for(const [index,die] of pair.children.entries()){
   const dots=all(die,'pips')
   assert.deepEqual(dots.map(o=>o.count).sort(),[1,2,3,4,5,6])
   assert.equal(dots[0].count,pair.userData.pair[index])
   for(let j=0;j<6;j+=2)assert.equal(dots[j].count+dots[j+1].count,7)
   const solid=die.children[0].geometry
   solid.computeBoundingBox()
   const radius=solid.boundingBox.max.z
   for(const face of dots)for(let j=0;j<face.count;j++){
    const m=new Matrix4()
    face.getMatrixAt(j,m)
    if(!face.geometry.boundingBox)face.geometry.computeBoundingBox()
    near(face.geometry.boundingBox.clone().applyMatrix4(m).min.z,radius)
   }
  }
  for(const f of [0,.5,.999]){
   sample((i+f)/examples.length)
   const stems=all(root,'key-plunger').filter(o=>o.visible)
   assert.equal(stems.length,1)
   const [stem]=stems,{i:a,j:b}=stem.parent.userData
   assert.deepEqual([a,b],pair.userData.pair)
   near(bounds(stem).min.z,surface)
   near(bounds(stem).max.z,bounds(stem.parent.children[0]).min.z)
  }
 }
})

// Measure the actual piece envelopes, including the layer bands. Pairs
// touching on a common face are allowed, overlapping interiors are not.
for(const v of [[1,9,1],[9,1,9],[1,9,9],[9,9,1],[1,8,2],[3,7,5],[9,9,9],[1,1,1]])
 check('mean',v,2,(root,sample,get)=>{
  const pieces=all(root,'third'),{base,unit,sum}=get('mean').userData
  const sizes=pieces.map(o=>{
   const b=bounds(o)
   near(b.max.y-b.min.y,unit)
   return b.getSize(new Vector3())
  })
  const start=pieces.map(o=>o.position.clone())
  for(let i=0;i<=192;i++){
   sample(i/192)
   for(const [j,o] of pieces.entries()){
    const a=o.position
    assert(a.y>=base+unit/2-1e-7)
    for(let p=0;p<j;p++){
     const b=pieces[p].position
     if(Math.abs(a.y-b.y)>=unit-1e-7)continue
     assert(Math.abs(a.x-b.x)>=(sizes[j].x+sizes[p].x)/2||
      Math.abs(a.z-b.z)>=(sizes[j].z+sizes[p].z)/2,v+' frame '+i)
    }
   }
  }
  for(let j=0;j<3;j++){
   const column=pieces.filter(o=>o.position.x===(j-1)*1.825)
   assert.equal(column.length,sum)
   near(Math.max(...column.map(o=>bounds(o).max.y)),get('mean').position.y)
  }
  sample(0)
  pieces.forEach((o,j)=>near(o.position.distanceTo(start[j]),0))
 })
for(const gap of Object.values(minimum))assert(Number.isFinite(gap)&&gap>0)
console.log('grid chance mean',frames,'frames',minimum)
