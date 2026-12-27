import {read,save} from './ui.js'
export const levels=['大学','高中','初中','小学']
export const isLevel=value=>value==='全部'||levels.includes(value)
export function preferredLevel(fallback='全部'){
 const v=read('level',null)
 return isLevel(v)?v:fallback
}
export function chooseLevel(value){
 if(isLevel(value))save('level',value)
 return value
}
