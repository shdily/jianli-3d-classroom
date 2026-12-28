import {Vector3,TorusGeometry,SphereGeometry} from 'three'

// A moving reading aid, independent of the measured object. It follows the
// lesson clock exactly, so scrubbing never changes a parameter or adds a part.
export function trace(k,point,{parent=k.root,color='#ffe058',radius=.071}={}){
 const cursor=k.group([0,0,0],parent)
 cursor.name='测量光标'
 cursor.userData.helper=true
 k.mesh(new SphereGeometry(radius,14,10),k.basic(color),[0,0,0],cursor)
 k.mesh(new TorusGeometry(radius*1.3,radius*.22,6,22),k.basic('#163449'),[0,0,0],cursor)
 const move=t=>cursor.position.fromArray(point(t))
 move(0);k.tick(move)
 return cursor
}

// Trace a polyline at constant speed. All vertices are in the parent's space.
export function measure(k,points,options){
 const vertices=points.map(p=>new Vector3(...p))
 const edges=[]
 let length=0
 for(let i=1;i<vertices.length;i++){
  const a=vertices[i-1],b=vertices[i],size=a.distanceTo(b)
  if(size>1e-8)edges.push({a,b,size,start:length})
  length+=size
 }
 if(!edges.length)return
 const v=new Vector3()
 return trace(k,t=>{
  const d=t*length
  const {a,b,size,start}=edges.find(e=>d<=e.start+e.size)||edges.at(-1)
  return v.lerpVectors(a,b,(d-start)/size).toArray()
 },options)
}
