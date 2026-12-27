// Extract the actual selection tree. A part may be a selectable assembly,
// one mesh, or a particular instance in a row of bolts or fan blades.
import * as T from 'three'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {makeKit,dispose} from '../src/primitives.js'
import {enumerate,bounds} from '../src/parts.js'
import {exhibits,getExhibit} from '../src/showcase.js'
import {csv} from './quality.mjs'

// The offline data audit uses real Three geometry. Paint on the nameplate
// and the three light sprites is immaterial here. The browser suite renders
// the same scenes with real textures and verifies the production controls.
export function geometryCanvas(){
 const old=globalThis.document
 const noop=()=>{},gradient=()=>({addColorStop:noop})
 const context={fillRect:noop,fillText:noop,save:noop,restore:noop,translate:noop,transform:noop,
  createLinearGradient:gradient,createRadialGradient:gradient}
 globalThis.document={createElement(type){assert.equal(type,'canvas');return {getContext:()=>context}}}
 return ()=>{if(old)globalThis.document=old;else delete globalThis.document}
}
export async function inspectScene(entry,mode=entry.alt||'cut'){
 const config=await getExhibit(entry),k=makeKit(),values=[...entry.value]
 if(entry.id==='turbofan')values[2]=mode==='shell'?0:174
 const engine=config.build(k,values,0,true)
 if(entry.id==='turbofan')engine.setFlow(mode==='flow')
 else engine.setMode(mode)
 engine.split(0);engine.advanceAt(config.start);k.flush?.()
 k.root.updateMatrixWorld(true)
 const {list,find}=enumerate(k.root,config.parts)
 return {k,config,engine,list,find,scene:new T.Scene()}
}
const kinds={piece:'部件或总成',bolt:'螺钉或螺栓',washer:'垫圈或垫片',nut:'螺母'}
export async function partsLedger(){
 const rows=[['展品编号','展品','初始视图','本视图编号','名称','系统','类别','同名序号','同名总数','用途与简化','课堂入口','人工复核人','复核意见']]
 const summary=[],extra=[],restore=geometryCanvas()
 try{
  for(const entry of exhibits){
   for(const full of (entry.id==='turbofan'?[false,true]:[false])){
    const mode=full?'shell':entry.alt||'cut'
    const {k,list}=await inspectScene(entry,mode)
    const group=full?extra:rows
    const seen=new Set(),counts={}
    const label=entry.modes[['cut','flow','shell'].indexOf(mode)]
    for(const p of list){
     const box=bounds(p),size=box.getSize(new T.Vector3())
     assert(!seen.has(p.key)&&p.name&&p.group&&p.description,p.key)
     assert(!box.isEmpty()&&Number.isFinite(size.length())&&size.length()>0,p.key)
     assert.equal(p.outward.length,3);assert(p.outward.every(Number.isFinite))
     seen.add(p.key);counts[p.kind]=(counts[p.kind]||0)+1
     group.push([entry.id,entry.name,label,p.code,p.name,p.group,kinds[p.kind]||p.kind,p.order,p.total,p.description,
      'lab.html#'+entry.id+'/'+p.code+(full?'/shell':''),'',''])
    }
    if(!full)summary.push([entry.name,list.length,counts.bolt||0,counts.washer||0,counts.nut||0])
    dispose(k.root)
   }
  }
 }finally{restore()}
 const total=rows.length-1
 const md=['# 教学拆件索引','',
 '七个实验室初始清单合计 '+total+' 个可选择条目。一个条目可能是一颗螺钉、一片叶片或一个完整子总成。子总成和它内部的独立条目均可选中，计数包含这种层级关系。','',
 '[初始清单与逐项复核栏](./零件核对表.csv)　[涡扇完整机匣清单](./涡扇外观核对表.csv)','',
 '| 展品 | 可选条目 | 螺栓或螺钉 | 垫圈或垫片 | 螺母 |','| --- | ---: | ---: | ---: | ---: |',
 ...summary.map(r=>'| '+r.join(' | ')+' |'),'',
 '从构建目录打开表中的课堂入口即可单独观察。编号只对当前版本与当前机匣剖角有效。涡扇切换至外观时会重新生成完整机匣，单列表格包含同一台设备上已出现的部分，不能与初始清单相加。','',
 '分解距离与顺序为教学展示设计。未模拟实际螺纹配合、设计公差、预紧力、受热变形和拆装工艺。结构选取与技术资料见每课知识档案。人工核对记录应另存，重新生成会更新空白表格。',''].join('\n')
 console.table(summary)
 return {'零件核对表.csv':csv(rows),'涡扇外观核对表.csv':csv([rows[0],...extra]),'拆件索引.md':md}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const files=await partsLedger()
 for(const [name,data] of Object.entries(files)){
  const path=new URL('../docs/'+name,import.meta.url)
  if(process.argv.includes('--write'))fs.writeFileSync(path,data)
  if(process.argv.includes('--strict'))assert.equal(fs.readFileSync(path,'utf8')===data,true,'请更新 '+name)
 }
}
