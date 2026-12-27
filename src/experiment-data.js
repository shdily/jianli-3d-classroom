// Numbers travel through the bench as exact slider steps, never as labels.
export const defaults=x=>x.params.map(p=>p.value)
export const stepCount=p=>Math.round((p.max-p.min)/p.step)
export function align(p,v){
 if(!Number.isFinite(v))return p.value
 const step=Math.max(0,Math.min(stepCount(p),Math.round((v-p.min)/p.step)))
 return +(p.min+step*p.step).toPrecision(13)
}
export const validValues=(exp,values)=>Array.isArray(values)&&values.length===exp.params.length&&
 values.every((v,i)=>Number.isFinite(v)&&Math.abs(v-align(exp.params[i],v))<1e-9)
export const format=(v,digits=2)=>Number.isFinite(v)?(Math.abs(v)<.5*10**-digits?0:v).toFixed(digits):'—'
export const caption=(p,v)=>p.options?.[v]??(String(v)+(p.unit?' '+p.unit:''))
export const same=(a,b)=>a?.length===b?.length&&a.every((x,i)=>x===b[i])
export const sameControls=(a,b,axis)=>a.every((x,i)=>i===axis||b[i]===x)
export const groupPoints=(x,rows,values,axis,measurement)=>rows
 .map((v,i)=>({id:i,x:v[axis],y:x.measure(v)[measurement].value,match:sameControls(v,values,axis),current:same(v,values)}))
export function cleanedRows(x,rows){
 const result=[]
 if(Array.isArray(rows))for(const v of rows.slice(-80))if(validValues(x,v)&&!result.some(a=>same(v,a)))result.push(v)
 return result
}
export function sweep(x,vs,axis,n=7){
 const p=x.params[axis],steps=stepCount(p)
 n=Math.max(2,Math.min(n,steps+1))
 return Array.from({length:n},(_,i)=>vs.map((v,j)=>axis===j?align(p,p.min+(p.max-p.min)*i/(n-1)):v))
}
function csvCell(v){
 if(typeof v==='number')return String(v)
 // User-controlled comments and names must never become spreadsheet formulas.
 const t=String(v).replace(/[\u0000-\u001f]/g,' ')
 return '"'+(/^[\s]*[=+@-]/.test(t)?"'":'')+t.replace(/"/g,'""')+'"'
}
const column=x=>x.label+(x.unit?' ('+x.unit+')':'')
export function exportRows(x,rows,version){
 const records=[['实验编号','版本','实验','序号',...x.params.map(column),...x.measure(defaults(x)).map(column),'数据性质','模型范围']]
 for(const [i,v] of rows.entries()){
  const row=[x.id,version,x.name,i+1,...v.map((a,j)=>x.params[j].options?.[a]??a),...x.measure(v).map(m=>m.value),'模型计算值',x.limit]
  records.push(row)
 }
 return '\ufeff'+records.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n'
}
