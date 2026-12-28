// Fisher–Yates shuffle with a persisted remainder. Interacting with the
// camera, picking another stage or returning from a lesson never advances it.
export function nextModel(ids,previous,lastSeen,random=Math.random){
 if(!ids.length)return {id:'',remaining:[]}
 let remaining=Array.isArray(previous?.remaining)&&previous.key===ids.join(' ')?previous.remaining.filter(x=>ids.includes(x)):[]
 if(!remaining.length||remaining.length!==new Set(remaining).size){
  remaining=ids.slice()
  for(let i=remaining.length-1;i>0;i--){
   const j=Math.floor(random()*(i+1))
   ;[remaining[i],remaining[j]]=[remaining[j],remaining[i]]
  }
 }
 // The first visit opens on the watch. Retain the shuffled order of the
 // other exhibits and of every subsequent round.
 if(!previous&&!lastSeen&&remaining.includes('watch')){
  remaining.unshift(...remaining.splice(remaining.indexOf('watch'),1))
 }
 const avoid=lastSeen||previous?.id
 if(remaining.length>1&&remaining[0]===avoid){
  const pos=1+Math.floor(random()*(remaining.length-1))
  ;[remaining[0],remaining[pos]]=[remaining[pos],remaining[0]]
 }
 const id=remaining.shift()
 return {id,remaining,key:ids.join(' ')}
}
