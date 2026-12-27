import {groupPoints,caption,format} from './experiment-data.js'
import {esc} from './ui.js'

// A line is only a guide between comparable points. Never connect alternate
// controls or categorical choices, and never imply interpolated measurements.
export function plot(x,rows,values,axis,index){
 const p=x.params[axis],obs=x.measure(values)[index]
 let points=groupPoints(x,rows,values,axis,index)
 const matching=points.filter(d=>d.match).sort((a,b)=>a.x-b.x)
 const domain=[...new Set(points.map(d=>d.x))].sort((a,b)=>a-b)
 const ymin=Math.min(...points.map(d=>d.y)),ymax=Math.max(...points.map(d=>d.y))
 const pad=ymax===ymin?Math.max(1,Math.abs(ymin)*.18):.12*(ymax-ymin)
 const top=ymax+pad,low=ymin-pad
 const min=domain[0],max=domain.at(-1)
 const xs=v=>max===min?215:70+(v-min)/(max-min)*290
 const ys=v=>181-159*(v-low)/(top-low)
 const number=v=>Math.abs(v)>99999||v&&Math.abs(v)<.001?Number(v).toExponential(1):String(+v.toPrecision(4))
 const path=matching.map(d=>xs(d.x)+','+ys(d.y)).join(' ')
 const tickValues=domain.filter((v,i)=>i===0||i===domain.length-1||(!p.options&&i===Math.floor((domain.length-1)/2)&&domain.length>3&&xs(v)>121&&xs(v)<309))
 let svg='<svg viewBox="0 0 390 218" role="img" aria-label="'+esc(p.label+'与'+obs.label+'的关系，精确值见下方记录')+'">'
 for(let i=0;i<5;i++){
  const v=low+(top-low)*i/4,y=ys(v)
  svg+='<line x1="65" x2="369" y1="'+y+'" y2="'+y+'" stroke="#dfe9f4"/><text x="58" y="'+(y+4)+'" text-anchor="end">'+number(v)+'</text>'
 }
 for(const v of tickValues){
  const t=(p.options?caption(p,v):number(v))
  svg+='<text x="'+xs(v)+'" y="204" text-anchor="middle">'+esc(t.length>6?t.slice(0,5)+'…':t)+'</text>'
 }
 if(matching.length>1&&!p.options)svg+='<polyline fill="none" stroke="#5082f6" stroke-width="2.3" points="'+path+'"/>'
 for(const d of points.sort((a,b)=>+a.match- +b.match)){
  svg+='<circle cx="'+xs(d.x)+'" cy="'+ys(d.y)+'" r="'+(d.current?6.4:4.6)+'" fill="'+(d.current?'#fb873a':d.match?'#1c5cea':'#afc0d2')+'" stroke="white" stroke-width="1.4"><title>'+esc(caption(p,d.x)+' · '+format(d.y,obs.digits)+' '+obs.unit)+'</title></circle>'
 }
 return {svg:svg+'</svg>',count:matching.length}
}
