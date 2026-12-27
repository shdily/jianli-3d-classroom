// Decorative sculptures are intentionally stylized. They do not supply
// measurements for exercises. All scenes are built from local geometry.
import * as T from 'three'
import {makeKit,dispose,texture} from './primitives.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {biology,chemistry,biologyAlt,chemistryAlt} from './covers/living.js'
import {earth,engineering,earthAlt,engineeringAlt} from './covers/systems.js'
import {math,physics,mathAlt,physicsAlt} from './covers/formal.js'
const models={math,physics,chemistry,biology,engineering,earth,mathAlt,physicsAlt,chemistryAlt,biologyAlt,engineeringAlt,earthAlt}
export function subjectStudio(canvas){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 renderer.setSize(1080,750,false);renderer.setClearColor(0xffffff,0)
 renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=1.015
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-2.963,2.963,2.058,-2.058,.1,38)
 camera.position.set(0,.982,10);camera.lookAt(0,-.18,0)
 const pm=new T.PMREMGenerator(renderer),room=new RoomEnvironment()
 const env=pm.fromScene(room,.027);scene.environment=env.texture;scene.environmentIntensity=.72
 room.dispose();pm.dispose()
 scene.add(new T.HemisphereLight(0xfffcff,0xabbcdb,.86))
 for(const [x,y,z,c,i] of [[-3,5,3,0xfffeff,1.73],[1,3,-4,0xddecff,2.55],[3,-3,3,0xc8ddff,.59]]){
  const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l)
 }
 const shade=texture(256,256,ctx=>{
  const g=ctx.createRadialGradient(128,128,1,128,128,128)
  g.addColorStop(0,'rgba(26,45,78,.20)');g.addColorStop(.6,'rgba(45,80,146,.06)');g.addColorStop(1,'rgba(30,45,78,0)')
  ctx.fillStyle=g;ctx.fillRect(0,0,256,256)
 })
 const plane=new T.Mesh(new T.PlaneGeometry(3.73,.549),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}))
 plane.position.set(0,-1.946,0);scene.add(plane)
 return id=>{
  const k=makeKit()
  models[id](k)
  scene.add(k.root)
  const bounds=new T.Box3().setFromObject(k.root,true),center=bounds.getCenter(new T.Vector3())
  const size=bounds.getSize(new T.Vector3()),scale=Math.min(3.346/size.y,4.843/size.x)
  k.root.scale.multiplyScalar(scale);k.root.position.copy(center.multiplyScalar(-scale)).y-=.06
  renderer.render(scene,camera)
  const src=canvas.toDataURL('image/webp',.94).split(',')[1]
  scene.remove(k.root);dispose(k.root)
  return src
 }
}

