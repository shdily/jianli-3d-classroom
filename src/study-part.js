// Name an object or a set of related objects where the model creates them.
// Keeping the original parent, pivot and node name preserves motion and picking.
export function studyPart(object,name,note){
 const assembly={name,note}
 if(Array.isArray(object)){
  for(const node of object)node.userData.assembly=assembly
 }else object.userData.assembly=assembly
 return object
}
