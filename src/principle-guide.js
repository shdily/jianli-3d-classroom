import {normalize} from './courses.js'
import {cards} from './principle-cards.js'

// Validate the proposed comparison against the same rules as the controls.
// E.g. the number of selected slices cannot exceed the current denominator.
export function comparisonFor(course,values){
 const {index,landmark}=cards[course.id]
 const p=course.params[index]
 const a=normalize(course,values)
 const x=a[index]
 const candidates=[landmark,x+p.step,x-p.step,p.min,p.max]
 for(const candidate of candidates){
  if(!Number.isFinite(candidate))continue
  const b=[...a]
  b[index]=candidate
  const adjusted=normalize(course,b)
  if(adjusted[index]!==x&&adjusted.every((v,i)=>i===index||v===a[i]))return {a,b:adjusted,index}
 }
 throw Error('缺少可操作的单变量对照 '+course.id)
}

export function principleGuide(course,values=[],step=0){
 const {focus,explain,question}=cards[course.id]
 const {a,b,index}=comparisonFor(course,values)
 const {label,unit}=course.params[index]
 const show=x=>x+(/^[A-Za-zΩμ×]/.test(unit)?' ':'')+unit
 return {
  observe:focus[step]+'。',
  explain,
  check:'把「'+label+'」从 '+show(a[index])+' 调到 '+show(b[index])+'。'+question
 }
}
