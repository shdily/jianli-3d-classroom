// Assemblies stay on the model's own transform tree. Multiple roots can
// belong to one unit, e.g. a pipe and the tracer that travels along it.
export function unit(node,name,note){
 node.userData.assembly={name,note}
 return node
}
