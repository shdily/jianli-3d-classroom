// node tests/fit24-commonbase.mjs
import assert from 'node:assert/strict'
import {Box3,Matrix4,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {proofsModels} from '../src/proofs-models.js'
import {lessonSheet} from '../src/lesson-parts.js'

const cases={
 commonbase:[[2,3],[3,4],[5,5],[6,3],[6,7]],
 fracproduct:[[1,1],[3,2],[4,3]],
 squaregap:[[4,1],[4,3],[6,2],[7,1],[7,3]],
 completequad:[[1,4],[1,20],[2,12],[3,4],[3,20]]
}
const bounds=o=>new Box3().setFromObject(o,true)
const meshBox=o=>new Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(o.matrixWorld)
const center=o=>new Vector3().setFromMatrixPosition(o.matrixWorld)
function instance(o,i){
 const m=new Matrix4()
 o.getMatrixAt(i,m)
 return new Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(m.premultiply(o.matrixWorld))
}
let frames=0,groups=0,grips=0,maxError=0,minCursorGap=Infinity
const near=(x,y)=>{
 maxError=Math.max(maxError,Math.abs(x-y))
 assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
}
for(const [id,params] of Object.entries(cases))for(const [a,b] of params)for(let s=0;s<4;s++){
 const k=makeKit(),nodes=[]
 proofsModels[id](k,[a,b],s)
 k.root.traverse(o=>nodes.push(o))
 const named=n=>k.root.getObjectByName(n)
 const parts=n=>nodes.filter(o=>o.userData.assembly?.name===n)
 const part=n=>parts(n)[0]
 for(const t of [0,.001,.01,.05,.125,.29,.5,.729,.933,1,.5,0]){
  k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true);frames++
  // Include moving markers even after their drag binding is removed.
  for(const g of nodes.filter(o=>o.isGroup&&o.children[3]?.material?.visible===false)){
   const [seat,trim,dome]=g.children,front=meshBox(seat).max.z
   near(front,meshBox(trim).min.z);near(front,meshBox(dome).min.z);grips++
  }
  if(id==='commonbase'){
   const rail=part('通分对照尺'),ticks=parts('公共单位刻度').find(o=>o.isInstancedMesh)
   const cells=part('公共刻度带').children[2].children
   assert.equal(ticks.count,cells.length+1)
   for(let i=0;i<ticks.count;i++){
    const tick=instance(ticks,i)
    near(tick.min.z,meshBox(rail).max.z)
    if(i)near((tick.getCenter(new Vector3()).x+instance(ticks,i-1).getCenter(new Vector3()).x)/2,center(cells[i-1]).x)
   }
   for(const row of [0,1]){
    const [seat,,,,tongue]=named('fraction-'+row).children
    near(meshBox(seat).min.z,meshBox(tongue).max.z)
   }
  }
  if(id==='fracproduct'){
   const frame=meshBox(part('整张纸的边框'))
   for(const columns of [true,false]){
    const marks=part(columns?'五列分界刻度':'四行分界刻度'),axis=columns?'x':'y'
    const bar=meshBox(part(columns?'选列标尺':'选行标尺'))
    assert.equal(marks.count,columns?6:5)
    for(let j=0;j<marks.count;j++){
     const tick=instance(marks,j),v=tick.getCenter(new Vector3())[axis]
     if(columns)near(tick.min.y,frame.max.y)
     else near(tick.max.x,frame.min.x)
     near(tick.max.z,bar.min.z)
     if(!j)near(v,bar.min[axis])
     if(j===(columns?a:b))near(v,bar.max[axis])
     if(j){
      const cell=named(columns?'cell-'+(j-1)+'-0':'cell-0-'+(j-1))
      near((v+instance(marks,j-1).getCenter(new Vector3())[axis])/2,center(cell)[axis])
     }
    }
   }
  }
  if(id==='squaregap'){
   const [base,strip]=parts('两块的等长边')
   for(const marks of [base,strip]){
    assert.equal(marks.count,2*(a-b))
    const face=meshBox(marks.parent)
    for(let j=0;j<marks.count;j++){
     const tick=instance(marks,j)
     if(j%2)near(tick.min.z,face.max.z)
     else near(tick.max.z,face.min.z)
    }
   }
   if(s===3||s===2&&t===1)for(let j=0;j<2*(a-b);j++){
    near(instance(base,j).getCenter(new Vector3()).y,instance(strip,2*(a-b)-1-j).getCenter(new Vector3()).y)
   }
   if(s===3){
    const face=meshBox(base.parent),width=meshBox(part('拼后宽度线'))
    near(face.min.y,width.min.y);near(face.max.y,width.max.y)
    for(const node of named('large-edge').children)if(node.material?.visible)assert(width.max.x<meshBox(node).min.x)
   }
  }
  if(id==='completequad'){
   const board=part('配方拼图底板')
   const tiles=[named('x-square'),part('上方一次项拼片'),part('右侧一次项拼片'),named('filled-corner')]
   for(const [i,tile] of tiles.entries()){
    const seat=board.children[i]
    for(const key of ['x','y'])near(center(seat)[key],center(tile)[key])
    near(meshBox(seat).min.z,meshBox(board).max.z)
   }
   if(s<3){
    const markers=parts('右边数值刻度')
    for(const tick of markers)near(meshBox(tick).min.z,meshBox(part('等式右边调节尺')).max.z)
    near(meshBox(markers[b-4]).max.z,bounds(named('right-side')).min.z)
   }else{
    const [left,right]=nodes.filter(o=>o.name==='测量光标')
    assert.equal(left.visible,right.visible)
    if(t){
     assert(left.visible)
     const gap=bounds(right).min.x-bounds(left).max.x
     assert(gap>0);minCursorGap=Math.min(minCursorGap,gap)
    }
   }
  }
  if(t===.29){
   const sheet=lessonSheet(k,{id})
   assert(sheet.list.every(item=>item.note&&item.diameter>0))
   if(id==='commonbase'&&s>=2)for(const [color,denom] of [['蓝',a],['橙',b]]){
    const row=sheet.list.find(o=>o.name==='通分后的'+color+'格')
    assert.equal(row.body.children.length,named('unit-total').userData.count/denom)
   }
   groups+=sheet.list.length;sheet.dispose()
  }
 }
 dispose(k.root)
}
assert(grips>0&&Number.isFinite(minCursorGap))
console.log('commonbase fracproduct squaregap completequad',{frames,grips,groups,maxError,minCursorGap})
