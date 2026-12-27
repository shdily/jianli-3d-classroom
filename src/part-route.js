// Public archive links name a part code. Prefer exact codes over translated
// labels, which can legitimately occur on many separate fasteners.
export function resolvePart(list,key){
 if(!key)return undefined
 return list.find(p=>p.code===key)||list.find(p=>p.key===key)||
   list.find(p=>p.name===key)||list.find(p=>p.group===key)
}
