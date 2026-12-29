// The seating face is z=0 and +z points toward the head. These proportions
// are illustrative; pitches and socket sizes are not a fastener specification.
import * as T from 'three'
export function markPiece(object,part,outward,assemblyNote,kind='piece'){
 Object.assign(object.userData,{part,outward,assemblyNote,kind})
 return object
}
const tau=Math.PI*2
function turned(profiles,segments=24){
 const positions=[],triangles=[]
 for(let j=0;j<profiles.length;j++){
  const [r,z,hex]=profiles[j]
  for(let i=0;i<segments;i++){
   const a=i*tau/segments
   const radial=hex?r*Math.cos(Math.PI/6)/Math.cos((i%(segments/6))*tau/segments-Math.PI/6):r
   positions.push(radial*Math.cos(a),radial*Math.sin(a),z)
   if(j){
    const b=j*segments+i,c=j*segments+(i+1)%segments
    triangles.push(b-segments,c-segments,b,b,c-segments,c)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setIndex(triangles)
 g.computeVertexNormals()
 return g
}
function boltShape(quality){
 // A recessed hex socket, beveled cap and one continuous helical thread.
 const body=turned([[0,-3.7],[.316,-3.7],[.437,-3.56],[.437,-.48],[.55,-.37],[.55,0],[.89,0],[1,.095],[1,.878],[.9,.978],[.568,.978,true],[.49,.906,true],[.49,.472,true],[.408,.42,true],[0,.42]],24*quality)
 const v=Array.from(body.attributes.position.array),idx=Array.from(body.index.array)
 const rings=10*16*quality
 for(let i=0;i<=rings;i++){
  const t=i/rings,a=t*tau*10
  const crest=.436+.132*Math.min(1,t*16,(1-t)*16),start=v.length/3
  for(const [r,d] of [[.416,-.144],[crest,-.024],[crest,.024],[.416,.144]])v.push(r*Math.cos(a),r*Math.sin(a),-3.435+2.805*t+d)
  if(i)for(let k=start;k<start+3;k++)idx.push(k-4,k,k-3,k,k+1,k-3)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(v,3))
 g.setIndex(idx);g.computeVertexNormals()
 body.dispose()
 return g
}
export function fastenerKit(k,defaultHead,washerFinish,quality=1){
 const bolt=boltShape(quality)
 const ring=turned([[.631,.008],[1.194,.008],[1.227,.041],[1.227,.143],[1.194,.176],[.631,.176],[.61,.15],[.61,.037],[.631,.008]],24*quality)
 const normal=new T.Vector3(0,0,1)
 return (parent,p,r,axis,name,head=defaultHead,washer=true,note,washerNote)=>{
  const v=new T.Vector3(...axis).normalize()
  const make=(g,mat,lift,label,info,kind)=>{
   const mesh=k.mesh(g,mat,p,parent)
   mesh.position.addScaledVector(v,lift*r)
   mesh.scale.setScalar(r)
   mesh.quaternion.setFromUnitVectors(normal,v)
   return markPiece(mesh,label,v.toArray(),info,kind)
  }
  const cap=make(bolt,head,washer?.176:0,name+'螺钉',note||'内六角孔传递拧紧力矩。螺纹与配合内螺纹连接，拧紧后螺钉受拉、接合面受压。模型只展示位置与方向。','bolt')
  if(washer)make(ring,washerFinish,0,name+'平垫圈',washerNote||'中心通孔给螺杆让位，平面贴在头部与座面之间，用来分散接触压力。单靠平垫圈不能保证防松。','washer')
  return cap
 }
}
