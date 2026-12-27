// One graph per discipline. Node and Webpack share the same lazy registry.
export const experimentPacks={
 machine:()=>import(/* webpackChunkName: "workshop-machine" */ './machine-lab.js'),
 apparatus:()=>import(/* webpackChunkName: "workshop-apparatus" */ './apparatus-lab.js'),
 landscape:()=>import(/* webpackChunkName: "workshop-landscape" */ './nature-lab.js'),
 instrument:()=>import(/* webpackChunkName: "workshop-instrument" */ './instrument-lab.js'),
 energy:()=>import(/* webpackChunkName: "workshop-energy" */ './energy-campus.js'),
 element:()=>import(/* webpackChunkName: "workshop-element" */ './element-lab.js'),
 phenomena:()=>import(/* webpackChunkName: "workshop-phenomena" */ './phenomena.js')
}
export const groups={
 machine:{title:'机械与建造',caption:'观察啮合与传动',color:'#2455ab'},
 apparatus:{title:'经典物理',caption:'让公式落到仪器刻度上',color:'#b44b17'},
 landscape:{title:'地球与自然',caption:'用模型探索身边的变化',color:'#0c8077'},
 phenomena:{title:'现象与守恒',caption:'从波峰的位置到电子去向',color:'#006dbc'},
 instrument:{title:'精密仪器',caption:'从读一格刻度开始',color:'#4a58cb'},
 energy:{title:'能源与城市',caption:'追踪水、热与电的去向',color:'#007d79'},
 element:{title:'元素与结构',caption:'从原子序数读到周期趋势',color:'#9246a7'}
}
export async function loadExperiment(summary){
 const mod=await experimentPacks[summary.group]()
 const match=mod.experiments.find(x=>x.id===summary.id)
 if(!match)throw Error('实验目录与模型版本不一致')
 return match
}
