// Projected anchors and label boxes use CSS pixels. Measure to the nearest
// edge of the text, so a long name doesn't push its leader farther away.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const directions=[[1,0],[-1,0],[0,-1],[0,1],[1,-1],[-1,-1],[1,1],[-1,1]]

export function obstacles(parent,selector){
 const base=parent.getBoundingClientRect()
 const result=[]
 for(const el of parent.parentElement.querySelectorAll(selector)){
  const r=el.getBoundingClientRect()
  if(r.width&&r.height)result.push({left:r.left-base.left,right:r.right-base.left,top:r.top-base.top,bottom:r.bottom-base.top})
 }
 return result
}

// Prefer the outside of the dial. A fixed viewport margin makes a watch
// label drift hundreds of pixels away when the camera zooms out.
export function handLabel(item,hubX,hubY,radius,width,clear){
 const dx=item.x-hubX,dy=item.y-hubY
 item.pin=[dx,dy]
 const reach=Math.hypot(dx,dy)
 const rim=reach*1.77/radius
 item.gap=clamp(rim-reach+6,width<530?12:18,width<530?39:68)
 for(let i=0;i<=12;i++)clear.push({x:hubX+dx*i/10,y:hubY+dy*i/10})
}

export function layoutLabels(items,width,height,{blocked=[],clear=[],gap=width<530?9:13,top=5,bottom=height-5}={}){
 const boxes=blocked.slice()
 const limit=width<530?72:90
 for(const p of items){
  const {x,y,w,h}=p
  if(w>width-10||h>bottom-top){p.box=undefined;continue}
  const distance=p.gap??gap
  // Existing, model-specific pins are direction preferences, not lengths.
  const dx=p.pin?.[0]??(x-width/2),dy=p.pin?.[1]??(y-(top+bottom)/2)
  const length=Math.hypot(dx,dy)||1
  let best,score=Infinity
  function tryBox(l,t,side){
   const left=clamp(l,5,width-w-5),right=left+w
   const upper=clamp(t,top,bottom-h),lower=upper+h
   const endX=clamp(x,left,right),endY=clamp(y,upper,lower)
   const reach=Math.hypot(x-endX,y-endY)
   if(reach<6||reach>limit)return
   const vx=left+w/2-x,vy=upper+h/2-y
   const align=(vx*dx+vy*dy)/(Math.hypot(vx,vy)*length)
   // A small hysteresis lets an orbiting point keep its side at diagonals.
   let cost=Math.abs(reach-distance)+(1-align)*12+(side===p.side?-5:0)
   if(cost>=score)return
   for(const b of boxes)if(left<b.right+4&&right>b.left-4&&upper<b.bottom+4&&lower>b.top-4)return
   for(const a of items)if(a.x>left-6&&a.x<right+6&&a.y>upper-6&&a.y<lower+6)return
   for(const a of clear)if(a.x>left-3&&a.x<right+3&&a.y>upper-3&&a.y<lower+3){cost+=52;break}
   if(cost>=score)return
   score=cost
   best={left,right,top:upper,bottom:lower,endX,endY,side}
  }
  const ring=d=>{
   for(let i=0;i<directions.length;i++){
    const [sx,sy]=directions[i]
    const offset=sx&&sy?d*Math.SQRT1_2:d
    tryBox(x-w/2+sx*(w/2+offset),y-h/2+sy*(h/2+offset),i)
   }
  }
  ring(distance)
  if(score>7){
   // Slide along the neighbouring text/control first, before growing the line.
   for(const b of boxes){
    for(const l of [x-w-distance,x-w/2,x+distance]){
     tryBox(l,b.top-h-5,8)
     tryBox(l,b.bottom+5,9)
    }
    tryBox(b.left-w-5,y-h/2,10)
    tryBox(b.right+5,y-h/2,11)
   }
  }
  if(score>17)ring(distance+15)
  if(score>34)ring(distance+32)
  if(!best){
   // A point under a toolbar should not look for free space across the
   // whole screen. Retry locally on the next frame when it moves back.
   const maxY=Math.min(bottom-h,y+limit),maxX=Math.min(width-w-5,x+limit)
   for(let t=Math.max(top,y-h-limit);t<=maxY;t+=6)
    for(let l=Math.max(5,x-w-limit);l<=maxX;l+=10)tryBox(l,t,12)
  }
  p.box=best
  if(best){p.side=best.side;boxes.push(best)}
 }
}
