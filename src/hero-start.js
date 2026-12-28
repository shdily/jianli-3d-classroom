import {nextModel} from './rotation.js'
import {coverCopy,preview} from './hero-cover.js'

// Runs ahead of the catalog, icons and WebGL. Deep links load none of these
// scene-specific resources. Do not advance the cover deck until home mounts.
if(!location.hash||location.hash==='#home'){
 const items=__OPENING_SCENES__
 let last
 try{last=JSON.parse(localStorage.getItem('jl3.coverRoll'))}catch{}
 const roll=nextModel(items.map(x=>x.id),last)
 const index=items.findIndex(x=>x.id===roll.id)
 const item=items[index]
 const host=document.querySelector('#heroViewport')
 host.openingRoll=roll
 preview(item)
 coverCopy(item,index,items.length)
 if(location.protocol!=='file:'){
  for(const file of new Set([...__VIEWER_ASSETS__,...item.files])){
   const hint=document.createElement('link')
   hint.rel='preload'
   hint.as='script'
   hint.href='./assets/'+file
   document.head.append(hint)
  }
 }
}
