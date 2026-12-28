import {Matrix4,MathUtils} from 'three'

// A sheet freezes its meshes, including instance transforms. Build a small
// surface sample once in the pivot's coordinates. For each of three views
// retain both extremes along every occupied line of sight.
const samples=new WeakMap()
function surface(item){
 const cached=samples.get(item)
 if(cached)return cached
 const bins=40,stride=bins*bins,scale=bins/item.diameter
 const points=new Float64Array(6*stride*3).fill(NaN)
 const bin=v=>MathUtils.clamp(Math.floor(v*scale+bins/2),0,bins-1)
 function keep(slot,axis,x,y,z,value){
  for(let i=slot*6;i<=slot*6+3;i+=3){
   const old=points[i+axis]
   if(i===slot*6?old<=value:old>=value)continue
   points[i]=x;points[i+1]=y;points[i+2]=z
  }
 }
 function collect(geometry,matrix){
  const p=geometry.attributes.position,e=matrix.elements
  const {start,count}=geometry.drawRange
  const ids=geometry.index
  const indexed=ids&&(start>0||count<ids.count)
  const end=Math.min(indexed?ids.count:p.count,start+count)
  for(let j=start;j<end;j++){
   const i=indexed?ids.getX(j):j
   const a=p.getX(i),b=p.getY(i),c=p.getZ(i)
   const x=e[0]*a+e[4]*b+e[8]*c+e[12]
   const y=e[1]*a+e[5]*b+e[9]*c+e[13]
   const z=e[2]*a+e[6]*b+e[10]*c+e[14]
   const u=bin(x),v=bin(y),w=bin(z)
   keep(v*bins+w,0,x,y,z,x)
   keep(stride+w*bins+u,1,x,y,z,y)
   keep(2*stride+u*bins+v,2,x,y,z,z)
  }
 }
 const {body}=item,instance=new Matrix4(),local=new Matrix4()
 body.updateMatrix()
 for(const node of body.children){
  local.multiplyMatrices(body.matrix,node.matrix)
  if(node.isInstancedMesh){
   for(let i=0;i<node.count;i++){
    node.getMatrixAt(i,instance)
    collect(node.geometry,instance.premultiply(local))
   }
  }else collect(node.geometry,local)
 }
 let n=0
 for(let i=0;i<points.length;i+=3)if(Number.isFinite(points[i])){
  points[n++]=points[i];points[n++]=points[i+1];points[n++]=points[i+2]
 }
 const result=points.slice(0,n)
 samples.set(item,result)
 return result
}

// AssemblySheet uses an axis-aligned orthographic camera in CSS pixels.
// The bottom corner of a rotated box can be far below the actual part,
// especially for a thin rod. Use the sampled surface for placement.
export function partCaption(sheet,index,width,height){
 const {x,y,w,h,foot}=sheet.cells[index],item=sheet.list[index]
 const p=surface(item)
 item.pivot.updateWorldMatrix(true,false)
 const e=item.pivot.matrixWorld.elements
 let bottom=-Infinity,left=Infinity,right=-Infinity
 for(let i=0;i<p.length;i+=3){
  const a=p[i],b=p[i+1],c=p[i+2]
  const sy=sheet.height/2-(e[1]*a+e[5]*b+e[9]*c+e[13])
  const sx=sheet.width/2+e[0]*a+e[4]*b+e[8]*c+e[12]
  bottom=Math.max(bottom,sy)
  // Two shallow supporting lines keep the caption centred under a flat
  // edge and move it smoothly towards the low end as the part tilts.
  left=Math.min(left,sx-4*sy)
  right=Math.max(right,sx+4*sy)
 }
 const margin=Math.max(0,(w-width)/2)
 const labelX=Number.isFinite(bottom)?MathUtils.clamp(x,left+4*bottom,right-4*bottom):x
 const labelY=Number.isFinite(bottom)?bottom+6+height/2:y+(h-foot)/2
 return {left:MathUtils.clamp(labelX,x-margin,x+margin),top:MathUtils.clamp(labelY,y-(h-height)/2,y+(h-height)/2)}
}
