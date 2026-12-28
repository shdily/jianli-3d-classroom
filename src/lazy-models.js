// Webpack turns each import into a separate classic script. It also works
// when a teacher opens the unzipped classroom directly with file://.
const packs={
 music:()=>import(/* webpackChunkName: "model-music" */ './music-models.js'),
 proofs:()=>import(/* webpackChunkName: "model-proofs" */ './proofs-models.js'),
 spectrum:()=>import(/* webpackChunkName: "model-spectrum" */ './spectrum-models.js'),
 cosmos:()=>import(/* webpackChunkName: "model-cosmos" */ './cosmos-models.js'),
 changes:()=>import(/* webpackChunkName: "model-changes" */ './changes-models.js'),
 combustion:()=>import(/* webpackChunkName: "model-combustion" */ './combustion-models.js'),
 foundations:()=>import(/* webpackChunkName: "model-foundations" */ './foundations-models.js'),
 aerial:()=>import(/* webpackChunkName: "model-aerial" */ './aerial-models.js'),
 drive:()=>import(/* webpackChunkName: "model-drive" */ './drive-models.js'),
 horology:()=>import(/* webpackChunkName: "model-horology" */ './horology-models.js'),
 motor:()=>import(/* webpackChunkName: "model-motor" */ './motor-models.js'),
 abyss:()=>import(/* webpackChunkName: "model-abyss" */ './abyss-models.js'),
 orbital:()=>import(/* webpackChunkName: "model-orbital" */ './orbital-models.js'),
 atelier:()=>import(/* webpackChunkName: "model-atelier" */ './atelier-models.js'),
 kepler:()=>import(/* webpackChunkName: "model-kepler" */ './kepler-models.js'),
 math:()=>import(/* webpackChunkName: "model-math" */ './math-models.js'),
 studio:()=>import(/* webpackChunkName: "model-studio" */ './studio-models.js'),
 science:()=>import(/* webpackChunkName: "model-science" */ './science-models.js'),
 nature:()=>import(/* webpackChunkName: "model-nature" */ './nature-models.js'),
 life:()=>import(/* webpackChunkName: "model-life" */ './life-models.js'),
 computing:()=>import(/* webpackChunkName: "model-computing" */ './computing-models.js'),
 college:()=>import(/* webpackChunkName: "model-college" */ './college-models.js'),
 advanced:()=>import(/* webpackChunkName: "model-advanced" */ './advanced-models.js'),
 atlas:()=>import(/* webpackChunkName: "model-atlas" */ './atlas-models.js'),
 academy:()=>import(/* webpackChunkName: "model-academy" */ './academy-models.js'),
 biosphere:()=>import(/* webpackChunkName: "model-biosphere" */ './biosphere-models.js'),
 bridgeworks:()=>import(/* webpackChunkName: "model-bridgeworks" */ './bridgeworks-models.js'),
 propulsion:()=>import(/* webpackChunkName: "model-propulsion" */ './propulsion-models.js'),
}
export const loadedModels=Object.create(null)
export const assemblyNotes=Object.create(null)
const pending=new Map()
export async function loadModel(id){
 const key=__MODEL_PACKS__[id]
 if(!packs[key])throw Error('找不到课程模型 '+id)
 if(!pending.has(key))pending.set(key,packs[key]().then(m=>{
  const models=m[key+'Models']
  Object.assign(loadedModels,models)
  if(m.parts)for(const id of Object.keys(models))assemblyNotes[id]=m.parts
 }).catch(e=>{pending.delete(key);throw e}))
 await pending.get(key)
 if(!loadedModels[id])throw Error('课程编号与模型包不匹配')
}

