import {unit} from './workshop-units.js'

// Attach descriptions after packing. Each fixed support mesh keeps its own
// transform, and joints can carry a more specific assembly than their parent.
export function assemblies(k,support,...components){
 for(const [nodes,name,note] of components){
  for(const node of [].concat(nodes))unit(node,name,note)
 }
 for(const node of k.root.children){
  if(!node.userData.assembly&&(node.isGroup||node.geometry))unit(node,...support)
 }
}
