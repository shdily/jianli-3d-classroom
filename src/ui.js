import {createElement,Menu,MessageSquarePlus,Rotate3D,Layers3,Move3D,BookOpenText,Activity,Home,Heart,MousePointer2,Maximize2,Sparkle,LibraryBig,Palette,Plus,Minus,Focus,Route,BookMarked,SlidersHorizontal,Lightbulb,Copy,Trash2,Sparkles,ChevronDown,History,Settings2,FileText,Tags,Box,RotateCcw,Play,Pause,VolumeX,Volume2,Captions,Maximize,Minimize,BookOpenCheck,ListOrdered,CircleCheckBig,NotebookPen,ChevronLeft,ChevronRight,ArrowRight,ArrowUpRight,X,Check,Search,Atom,Orbit,Shapes,Sprout,FlaskConical,Globe,Download,Upload,Camera,FolderOpen,GraduationCap,Shuffle,CircleHelp,ClipboardCheck,RefreshCcw,BookOpen} from 'lucide'
const icons={Menu,MessageSquarePlus,Rotate3D,Layers3,Move3D,BookOpenText,Activity,Home,Heart,MousePointer2,Maximize2,Sparkle,LibraryBig,Palette,Plus,Minus,Focus,Route,BookMarked,SlidersHorizontal,Lightbulb,Copy,Trash2,Sparkles,ChevronDown,History,Settings2,FileText,Tags,Box,RotateCcw,Play,Pause,VolumeX,Volume2,Captions,Maximize,Minimize,BookOpenCheck,ListOrdered,CircleCheckBig,NotebookPen,ChevronLeft,ChevronRight,ArrowRight,ArrowUpRight,X,Check,Search,Atom,Orbit,Shapes,Sprout,FlaskConical,Globe,Download,Upload,Camera,FolderOpen,GraduationCap,Shuffle,CircleHelp,ClipboardCheck,RefreshCcw,BookOpen}
export const $=(s,el=document)=>el.querySelector(s), $$=(s,el=document)=>[...el.querySelectorAll(s)]
export const icon=name=>createElement(icons[name],{class:'icon','aria-hidden':'true'}).outerHTML
export const esc=s=>String(s).replace(/[&<>"]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[x]))
export const num=x=>String(x).padStart(2,'0')
export function drawIcons(){$$('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon))}
let notice
export function toast(text){
 const el=$('#toast');el.textContent=text;el.hidden=false;clearTimeout(notice)
 notice=setTimeout(()=>el.hidden=true,2900)
}
export function download(name,data,type='application/json'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([typeof data==='string'?data:JSON.stringify(data,null,2)],{type}))
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
export function read(key,fallback){try{return JSON.parse(localStorage.getItem('jl3.'+key))??fallback}catch{return fallback}}
export function save(key,value){try{localStorage.setItem('jl3.'+key,JSON.stringify(value))}catch{toast('浏览器未开放本机存储，当前记录仅在本次打开时可见。')}}
