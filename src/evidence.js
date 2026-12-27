import {esc,icon} from './ui.js'
const groups={
 combustion:()=>import(/* webpackChunkName: "evidence-combustion" */ './evidence/combustion.js'),
 mechanical:()=>import(/* webpackChunkName: "evidence-mechanics" */ './evidence/mechanical.js'),
 aerial:()=>import(/* webpackChunkName: "evidence-aerial" */ './evidence/aerial.js'),
 horology:()=>import(/* webpackChunkName: "evidence-horology" */ './evidence/horology.js'),
 drive:()=>import(/* webpackChunkName: "evidence-drive" */ './evidence/drive.js'),
 abyss:()=>import(/* webpackChunkName: "evidence-abyss" */ './evidence/abyss.js')
}
export async function detailFor(id){
 const pack=__MODEL_PACKS__[id]
 const load=groups[pack]||(['piston','station','turbofan'].includes(id)&&groups.mechanical)
 return load?(await load()).evidence[id]:null
}
export function evidenceHTML(entry){
 if(!entry)return ''
 const {scope,sources,assembly}=entry
 return '<section class="evidence"><h3>结构说明与模型范围</h3><p>'+esc(scope)+'</p>'+
 (assembly||[]).map(([name,body])=>'<h3>'+esc(name)+'</h3><p>'+esc(body)+'</p>').join('')+
 '<h3>技术依据与延伸阅读</h3>'+sources.map(([title,link,note])=>'<p><a href="'+esc(link)+'" rel="noopener noreferrer" target="_blank">'+esc(title)+icon('ArrowUpRight')+'</a><br>'+esc(note)+'</p>').join('')+'</section>'
}
