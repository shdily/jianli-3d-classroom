import * as T from 'three'
// Only assemblies with a fixed base opt in. Measure once after the first
// update, so parameter-dependent bases keep contact throughout playback.
export function supportHeight(k){
 if(k.groundY!==undefined)return k.groundY
 if(!k.grounded)return -2.22
 k.root.updateWorldMatrix(true,true)
 const box=new T.Box3(),m=new T.Matrix4(),instance=new T.Matrix4()
 let lowest=Infinity
 k.root.traverseVisible(o=>{
  if(!o.isMesh||!o.layers.isEnabled(0)||o.material?.opacity<.27)return
  const geometry=o.geometry
  if(!geometry.boundingBox)geometry.computeBoundingBox()
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh){
    o.getMatrixAt(i,instance)
    m.multiplyMatrices(o.matrixWorld,instance)
   }
   box.copy(geometry.boundingBox).applyMatrix4(o.isInstancedMesh?m:o.matrixWorld)
   lowest=Math.min(lowest,box.min.y)
  }
 })
 // The shadow plane sits .01 above the floor. Keep it just below the base.
 k.groundY=Number.isFinite(lowest)?lowest-.012:-2.22
 return k.groundY
}

// A soft footprint on a seamless surface. Render depth once per lesson/pose,
// blur in separable passes, then composite below the apparatus. The shadow
// is a visual cue, never a physical light ray in the optics lessons.
export function createFootprint(scene,renderer,redraw){
 const size=12,n=288
 const make=()=>new T.WebGLRenderTarget(n,n,{depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
 const mask=make(),tmp=make()
 const camera=new T.OrthographicCamera(-6,6,6,-6,.01,10)
 camera.position.set(0,-2.38,0);camera.up.set(0,0,-1);camera.lookAt(0,0,0);camera.updateMatrixWorld()
 const shade=new T.ShaderMaterial({
  uniforms:{floorY:{value:-2.22}},
  vertexShader:`
   uniform float floorY;
   void main(){
    vec4 p=vec4(position,1.);
    #ifdef USE_INSTANCING
     p=instanceMatrix*p;
    #endif
    p=modelMatrix*p;
    float y=max(0.,p.y-floorY);
    gl_Position=vec4((p.x+.22*y)/6.,(-p.z+.14*y)/6.,y*.22-.98,1.);
   }`,
  fragmentShader:`void main(){
   float alpha=.89*exp(-gl_FragCoord.z*7.)+.22*exp(-gl_FragCoord.z*3.);
   gl_FragColor=vec4(alpha,alpha,alpha,1.);
  }`,side:T.DoubleSide
 })
 const pass=new T.Scene()
 const blur=new T.ShaderMaterial({
  uniforms:{m:{value:mask.texture},axis:{value:new T.Vector2()}},
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;uniform sampler2D m;uniform vec2 axis;
   void main(){
    float a=0.,w=0.;
    for(int i=-10;i<=10;i++){float f=float(i),k=exp(-f*f/31.);a+=texture2D(m,v+f*axis).r*k;w+=k;}
    gl_FragColor=vec4(a/w,a/w,a/w,1.);
   }`,depthWrite:false,depthTest:false
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),blur);quad.frustumCulled=false;pass.add(quad)
 const plane=new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({
  color:'#312e2a',alphaMap:mask.texture,transparent:true,opacity:.47,depthWrite:false,side:T.DoubleSide,fog:false
 }))
 plane.rotation.x=-Math.PI/2;plane.position.y=-2.21;plane.renderOrder=-12;scene.add(plane)
 // A diffuse pool of warm light makes depth visible without a horizon seam.
 const pool=new T.Mesh(new T.PlaneGeometry(46,46),new T.ShaderMaterial({
  vertexShader:`varying vec2 pt;void main(){pt=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 pt;
  float n(vec2 v){return fract(sin(dot(v,vec2(41.,289.)))*27453.17);}
  void main(){
   vec2 p=pt+vec2(.87,.07);
   float cone=exp(-.037*p.x*p.x-.066*p.y*p.y);
   float band=.014*n(floor(vec2(3.*p.x,124.*p.y+3.*sin(p.x))));
   float a=clamp(cone*(.52+band+.014*n(gl_FragCoord.xy)),0.,1.);
   vec3 col=mix(vec3(.76,.35,.11),vec3(1.,.734,.415),cone);
   gl_FragColor=vec4(col,a);
  }`,transparent:true,depthWrite:false,side:T.DoubleSide
 }))
 pool.rotation.x=-Math.PI/2;pool.position.y=-2.23;pool.renderOrder=-13;scene.add(pool)
 let last=null,prev=0,pose=-1,pending
 return (k,t,u,pitch,theme)=>{
  const ground=supportHeight(k)
  shade.uniforms.floorY.value=ground
  plane.position.y=ground+.01;pool.position.y=ground-.01
  pool.visible=pitch>.035&&theme==='amber'
  plane.visible=pitch>.035
  if(!plane.visible||k===last&&(!k.ticks.length||pose===u))return
  if(k===last&&t-prev<95){
   // If the user stops scrubbing in this interval the last pose still
   // needs its shadow. Coalesce requests until the next permitted pass.
   if(!pending&&redraw)pending=setTimeout(()=>{pending=null;redraw()},Math.ceil(95-(t-prev)))
   return
  }
  if(pending){clearTimeout(pending);pending=null}
  last=k;prev=t;pose=u
  const restore=[]
  k.root.traverseVisible(o=>{
   if(o.isSprite||o.isPoints||o.isLine||o.material?.opacity<.27||(o.material?.isShaderMaterial&&o.material.transparent)){
    restore.push(o);o.visible=false
   }
  })
  plane.visible=false;pool.visible=false
  scene.overrideMaterial=shade
  renderer.setRenderTarget(mask)
  renderer.render(scene,camera)
  scene.overrideMaterial=null
  for(const o of restore)o.visible=true
  blur.uniforms.axis.value.set(1/n,0);blur.uniforms.m.value=mask.texture
  renderer.setRenderTarget(tmp);renderer.render(pass,camera)
  blur.uniforms.axis.value.set(0,1/n);blur.uniforms.m.value=tmp.texture
  renderer.setRenderTarget(mask);renderer.render(pass,camera)
  renderer.setRenderTarget(null);plane.visible=true;pool.visible=theme==='amber'
 }
}
