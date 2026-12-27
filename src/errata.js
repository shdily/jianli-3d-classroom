import {$,$$,esc,icon} from './ui.js'

// An attachment is a previewed, flattened set of pixels. Filenames, device
// metadata, location and original image bytes never enter the submission.
const maxPictures=3,maxSide=1440,pixelLimit=1000000
function as64(bytes){
 let text=''
 for(let i=0;i<bytes.length;i+=16384)text+=String.fromCharCode(...bytes.subarray(i,i+16384))
 return btoa(text)
}
export async function flattenEvidence(file){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error('请使用不超过 12 MB 的 JPG、PNG 或 WebP 图片。')
 let image
 try{
  image=await createImageBitmap(file)
  const factor=Math.min(1,maxSide/Math.max(image.width,image.height),Math.sqrt(pixelLimit/(image.width*image.height)))
  const w=Math.max(1,Math.floor(image.width*factor)),h=Math.max(1,Math.floor(image.height*factor))
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h)
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(image,0,0,w,h)
  const pixels=ctx.getImageData(0,0,w,h).data,rgb=new Uint8Array(w*h*3)
  for(let a=0,b=0;a<pixels.length;a+=4){rgb[b++]=pixels[a];rgb[b++]=pixels[a+1];rgb[b++]=pixels[a+2]}
  return {payload:{w,h,rgb:as64(rgb)},preview:canvas.toDataURL('image/png')}
 }catch{throw Error('无法读取图片，请换用清晰的 JPG 或 PNG 截图。')}
 finally{image?.close()}
}
export function proofSection(draft,context,change){
 const root=$('#errataFields')
 root.innerHTML=`<div class="proofLocation" ${context?'':'hidden'}>${icon('Focus')}<span>${esc(context)}</span></div>
  <label class="field">证明或推导（选填）<textarea rows="2" id="proofText" maxlength="2200" placeholder="建议的正确表述、验证步骤，或教材版本、章节和页码"></textarea></label>
  <label class="field">资料链接（选填）<input id="proofURL" type="url" inputmode="url" placeholder="https://…" maxlength="650" autocomplete="off"></label>
  <div class="proofTools"><label class="addProof">${icon('Upload')}添加证明图<input type="file" id="proofFiles" accept="image/png,image/jpeg,image/webp" multiple></label>
  <span>最多 3 张 · 每张 12 MB 以内</span></div><div id="proofPreviews"></div>
  <p class="proofNote">只提交有权分享的资料。请先遮盖姓名、人脸、校名和联系方式。图片会缩放，提交前请检查预览。</p>
  <div class="proofProgress" role="status"></div>`
 const field=$('#proofText'),url=$('#proofURL'),input=$('#proofFiles'),status=$('.proofProgress')
 draft.images??=[]
 field.value=draft.detail||'';url.value=draft.link||''
 function sync(){
  draft.detail=field.value;draft.link=url.value
  if(root.isConnected)change()
 }
 function paint(){
  $('#proofPreviews',root).innerHTML=draft.images.map(({preview,payload:{w,h}},i)=>`<div><img alt="证明图 ${i+1}" src="${preview}"><small>${w} × ${h}</small><button data-remove-image="${i}" title="移除第 ${i+1} 张" aria-label="移除第 ${i+1} 张">${icon('X')}</button></div>`).join('')
  $$('[data-remove-image]',root).forEach(b=>b.onclick=()=>{
   draft.images.splice(+b.dataset.removeImage,1);status.textContent='';paint();sync()
  })
  input.disabled=draft.images.length>=maxPictures||draft.busy
 }
 field.oninput=sync;url.oninput=sync
 input.onchange=async()=>{
  const files=[...input.files]
  input.value=''
  if(!files.length)return
  if(draft.images.length+files.length>maxPictures){status.textContent='合计最多 3 张。请减少选择后再添加。';return}
  draft.busy=true;input.disabled=true;status.textContent='正在本机生成预览…';sync()
  try{
   const images=[]
   for(const file of files)images.push(await flattenEvidence(file))
   draft.images.push(...images)
   status.textContent=''
  }catch(e){status.textContent=e.message}
  finally{draft.busy=false;paint();sync()}
 }
 paint()
 return ()=>{
  if(draft.busy)throw Error('请先等图片预览完成。')
  const link=url.value.trim()
  if(link){
   let parsed
   try{parsed=new URL(link)}catch{}
   if(!parsed||parsed.protocol!=='https:'||parsed.username||parsed.password||!parsed.hostname.includes('.')||link.length>650)throw Error('请填写公开的 HTTPS 资料链接，不要包含登录信息。')
  }
  return {version:__VERSION__,location:context,detail:field.value.trim(),link,pictures:draft.images.map(i=>i.payload)}
 }
}
