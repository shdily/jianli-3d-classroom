// Source-side registry for Node validation and the build. The browser
// receives the very same rows folded into the corresponding bench chunks.
import {extra as primary} from './free/primary-lab-inquiries.js'
import {extra as middle} from './free/middle-lab-inquiries.js'
import {extra as high} from './free/high-lab-inquiries.js'
import {extra as college} from './free/college-lab-inquiries.js'

export const supplements={}
for(const group of [primary,middle,high,college]){
 for(const [key,rows] of Object.entries(group)){
  if(Object.hasOwn(supplements,key))throw Error('重复的实验台补充题 '+key)
  supplements[key]=()=>rows
 }
}
