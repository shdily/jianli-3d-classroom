import {makeKit,dispose} from './primitives.js'
// Draw both variations in turn on the lesson's existing WebGL context.
// Comparison frames do not update history, progress or the learner's pose.
export function makeComparison(stage,c,sets,index,grab){
 let pending=0,models=[]
 const valid=stage?.course===c&&stage?.k&&stage?.models[c.id]
 if(valid){
  models=sets.map(params=>{
   const k=makeKit()
   stage.models[c.id](k,[...params],index)
   return k
  })
 }
 const request=(u,send)=>{
  cancelAnimationFrame(pending)
  pending=requestAnimationFrame(()=>{
   if(!valid||!models.length||stage.course!==c){send(null,0);send(null,1);return}
   const {k,pose,pan,target,u:position,showLabels}=stage
   stage.pan=[0,0]
   const visible=k.root.visible
   const camera=[...models[0].pose]
   camera[2]=Math.min(camera[2],models[1].pose[2])
   k.root.visible=false;stage.showLabels=false
   try{
    for(const [i,m] of models.entries()){
     stage.scene.add(m.root);stage.k=m;stage.u=u
     stage.change(camera,true)
     send(grab(640).img,i)
     stage.scene.remove(m.root)
    }
   }finally{
    for(const model of models)model.root.removeFromParent()
    k.root.visible=visible;stage.k=k;stage.u=position
    stage.pose=pose;stage.pan=pan;stage.target=target;stage.showLabels=showLabels
    stage.draw(performance.now())
   }
  })
 }
 const clear=()=>{
  cancelAnimationFrame(pending)
  for(const k of models)dispose(k.root)
  models=[]
 }
 return {request,clear}
}
