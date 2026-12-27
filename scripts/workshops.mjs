import {experimentPacks,groups} from '../src/experiment-packs.js'
import {catalog} from '../src/library.js'
const ranks=['大学','高中','初中','小学']
export const experiments=[],cards=[]
const names=new Set(catalog.map(x=>x.id))
for(const [group,load] of Object.entries(experimentPacks)){
 if(!groups[group])throw Error('实验分组未定义 '+group)
 const set=(await load()).experiments
 for(const x of set){
  const {id,name,field,stage,question,related}=x
  if(!/^[a-z][a-z0-9-]{1,55}$/.test(id)||names.has(id)||!ranks.includes(stage))throw Error('实验编号或学段无效 '+id)
  if(!related?.length||related.some(course=>!catalog.some(c=>c.id===course)))throw Error('关联课程无效 '+id+' '+related)
  names.add(id);experiments.push(x)
  cards.push({id,group,name,field,stage,question,related})
 }
}
cards.sort((a,b)=>ranks.indexOf(a.stage)-ranks.indexOf(b.stage))
export const summaries=cards.map(({id,name:title,field:subject,stage})=>({id,title,subject,stage}))
