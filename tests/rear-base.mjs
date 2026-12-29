// node tests/rear-base.mjs
import assert from 'node:assert/strict'
import {Box3,Color,FrontSide,Matrix4,Mesh,Raycaster,Vector3} from 'three'
import {proofsModels} from '../src/proofs-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {lessonSheet} from '../src/lesson-parts.js'

let boards=0,marks=0,maxError=0
function near(a,b){
 maxError=Math.max(maxError,Math.abs(a-b))
 assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
}
function verify(print){
 const panel=print.parent,p=print.geometry.attributes.position
 const face=new Box3().setFromBufferAttribute(panel.geometry.attributes.position).applyMatrix4(panel.matrixWorld)
 const matrix=new Matrix4(),cells=[]
 assert.equal(print.material.side,FrontSide)
 assert(print.material.polygonOffset&&print.material.polygonOffsetUnits<0)
 for(let i=0;i<print.count;i++){
  print.getMatrixAt(i,matrix);matrix.premultiply(print.matrixWorld)
  const rect=new Box3().setFromBufferAttribute(p).applyMatrix4(matrix)
  const center=rect.getCenter(new Vector3()),color=new Color()
  print.getColorAt(i,color)
  near(rect.min.z,face.min.z);near(rect.max.z,face.min.z)
  assert(rect.min.x>face.min.x&&rect.max.x<face.max.x&&rect.min.y>face.min.y&&rect.max.y<face.max.y)
  if(!i){
   // Test the rendered triangle winding separately from the disabled pick target.
   const copy=new Mesh(print.geometry,print.material)
   copy.matrixWorld.copy(matrix)
   for(const sign of [-1,1]){
    const ray=new Raycaster(center.clone().add(new Vector3(0,0,sign)),new Vector3(0,0,-sign))
    assert.equal(ray.intersectObject(copy).length>0,sign<0)
    assert.equal(ray.intersectObject(print).length,0)
   }
  }
  cells.push({...center,color:color.getHexString()});marks++
 }
 boards++
 return cells
}
for(const [id,params] of Object.entries({
 commonbase:[[2,3],[3,4],[5,5],[6,3],[6,7]],
 completequad:[[1,4],[2,12],[3,20],[1,20],[3,4]]
}))for(const v of params)for(let s=0;s<4;s++){
 const k=makeKit(),prints=[]
 proofsModels[id](k,v,s)
 k.ticks.forEach(f=>f(.347));k.root.updateMatrixWorld(true)
 k.root.traverse(o=>{if(o.name==='reverse-print')prints.push(o)})
 const cells=prints.map(verify)
 near(k.rearZ,cells[0][0].z)
 const names=()=>{
  const sheet=lessonSheet(k,{id})
  try{return sheet.list.map(p=>p.name)}finally{sheet.dispose()}
 }
 const withPrint=names()
 for(const o of prints)o.visible=false
 assert.deepEqual(names(),withPrint)
 if(id==='commonbase'){
  assert.equal(prints.length,4)
  const {count,a,b,total}=k.root.getObjectByName('unit-total').userData
  const ruler=cells[3]
  assert.equal(ruler.length,count+1)
  for(const row of [0,1]){
   near(cells[row].at(-1).x,ruler[row?b:a].x)
   near(cells[row].at(-1).y,k.labels[row].rearY)
   assert.equal(cells[row].length,v[row]+(s?count:0)+1)
   if(s)for(let j=0;j<count;j++)near(cells[row][v[row]+j].x,(ruler[j].x+ruler[j+1].x)/2)
  }
  if(s>=2){
   near(cells[2].at(-1).x,ruler[total].x)
   for(const [row,start,end] of [[0,0,a],[1,a,total]])for(let j=start;j<end;j++)
    assert.equal(cells[2][j].color,cells[row][0].color)
  }
 }else{
  assert.equal(prints.length,1)
  const [board]=prints,[a]=v
  assert.equal(cells[0].length,(s<2?7:4)+4*(a+1))
  // The diagram is the assembled footprint even while an ax piece is moving.
  const square=k.root.getObjectByName('x-square'),gap=k.root.getObjectByName('filled-corner')
  const xs=[square.position.x,square.position.x,gap.position.x,gap.position.x]
  const ys=[square.position.y,gap.position.y,square.position.y,gap.position.y]
  for(let i=0;i<(s<2?3:4);i++){
   near(cells[0][i].x,xs[i]);near(cells[0][i].y,ys[i]);near(cells[0][i].z,k.rearZ)
  }
  assert.equal(board.parent.userData.assembly.name,'配方拼图底板')
  for(const label of k.labels)if(label.rearZ!==undefined)near(label.rearZ,s===3?.087:.0797)
 }
 dispose(k.root)
}
console.log('commonbase completequad',{boards,marks,maxError})
