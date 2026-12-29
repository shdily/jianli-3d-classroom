import assert from 'node:assert/strict'
import {geometryCanvas,inspectScene} from '../scripts/parts.mjs'
import {exhibits} from '../src/showcase.js'
import {dispose} from '../src/primitives.js'

const restore=geometryCanvas()
async function inspect(id,mode,check){
 const {list,k,engine}=await inspectScene(exhibits.find(e=>e.id===id),mode)
 const part=(code,name,group,meaning)=>{
  const p=list.find(item=>item.code===code)
  assert.equal(p?.name,name,id+' '+code)
  assert.equal(p.group,group)
  assert.match(p.description,meaning)
  return p
 }
 try{check(part,list,engine)}finally{dispose(k.root)}
}
try{
 await inspect('piston','cut',(part,list,engine)=>{
  assert.equal(list.length,270)
  part('P114','放油孔密封螺钉','油底壳',/螺塞/)
  part('P115','放油孔密封平垫圈','油底壳',/放油孔.*密封.*渗漏/)
  part('P238','正时带','正时传动',/凸轮轴/)
  const wheel=part('P239','附件主动带轮','发电机',/曲轴.*带动附件传动带.*发电机带轮/)
  assert.equal(wheel.node.parent,engine.power.timing)
  const bolt=part('P240','附件主动带轮中心螺钉','发电机',/内六角/)
  const washer=part('P241','附件主动带轮中心平垫圈','发电机',/分散接触压力/)
  for(const p of [bolt,washer])assert.equal(p.node.parent,wheel.node)
  part('P249','附件传动带','发电机',/曲轴.*发电机/)
 })
 await inspect('edrive','cut',(part,list,engine)=>{
  const housing=part('P001','电机主壳','电机壳体',/固定定子.*散热筋/)
  const cut=part('P020','机壳剖切区','电机壳体',/剖面.*气隙.*整机/)
  const lid=part('P021','电机端盖','电机壳体',/支承轴承外圈.*静止/)
  assert.equal(new Set([housing,cut,lid].map(p=>p.description)).size,3)
  assert.equal(cut.node.visible,false)
  engine.setMode('shell')
  assert.equal(cut.node.visible,true)
 })
 for(const [mode,first,count] of [['cut',456,21],['shell',623,39]]){
  await inspect('turbofan',mode,(part,list)=>{
   const name='高压压气机第 6 级静叶'
   assert.equal(list.filter(p=>p.name===name).length,count)
   for(let i=0;i<count;i++){
    const p=part('P'+(first+i),name,'轴流压气机',/末级.*进入燃烧室/)
    assert.doesNotMatch(p.description,/后一级/)
   }
   part('P'+(first-1),'高压压气机第 5 级静叶','轴流压气机',/后一级/)
  })
 }
 console.log('发动机附件和密封垫、电驱壳体三件、涡扇剖面和外观末级静叶说明通过')
}finally{restore()}
