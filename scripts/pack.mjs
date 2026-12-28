// Build local archives exclusively from public inputs. No generic directory
// copy, no shell command, no extraction into the source tree and no network.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {deflateRawSync} from 'node:zlib'

const root=fileURLToPath(new URL('../',import.meta.url))
const names=['见理3D·互动课堂','见理3D·开源三维前端']
const marker=Buffer.from('jianli3d-local-public-v1')
const byName=(a,b)=>a<b?-1:a>b?1:0
const fail=message=>{throw new Error(message)}
const project=relative=>path.join(root,...relative.split('/'))
const isInside=(parent,value)=>{
 const d=path.relative(parent,value)
 return !d||(!d.startsWith('..'+path.sep)&&d!=='..'&&!path.isAbsolute(d))
}
const clean=name=>name&&!name.startsWith('.')&&!/[\\/:*?"<>|\x00-\x1f]/.test(name)&&!name.endsWith(' ')
const excluded=name=>/(?:^|[_.-])(?:admin|agent|backend|credentials?|database|dashboard|env|host|inbox|internal|metrics|private|secrets?|server|storage|token)(?:[_.-]|$)|后台|密钥|私有|内部|用户数据|个人信息|运营|服务器|备份/i.test(name)
const publicDirs=[
 ['src',/^[a-z0-9][a-z0-9-]*\.(?:js|css|html)$/i],
 ['src/covers',/^[a-z0-9][a-z0-9-]*\.js$/i],
 ['src/evidence',/^[a-z0-9][a-z0-9-]*\.js$/i],
 ['src/activities',/^[a-z0-9][a-z0-9-]*\.js$/i],
 ['src/free',/^[a-z0-9][a-z0-9-]*\.js$/i],
 ['src/guides',/^[a-z0-9][a-z0-9-]*\.js$/i],
 ['scripts',/^[a-z0-9][a-z0-9-]*\.mjs$/i],
 ['tests',/^[a-z0-9][a-z0-9-]*\.mjs$/i],
 ['docs',/^[\p{L}\p{N} _·-]+\.(?:md|csv|json|jpg)$/u],
 ['examples',/^[\p{L}\p{N} _·-]+\.(?:md|json)$/u]
]
const fixed=['package.json','package-lock.json','README.md','LICENSE','.gitignore']
const required=['src/index.html','src/lesson.html','src/lab.html','src/experiment.html','src/showcase.js','src/subjects.js',
 'scripts/build.mjs','scripts/pack.mjs','docs/本地打包.md','tests/pack.mjs']
const entries=['index.html','lesson.html','lab.html','experiment.html']

function regular(relative,folder=false){
 const stat=fs.lstatSync(project(relative),{throwIfNoEntry:false})
 return !!stat&&!stat.isSymbolicLink()&&(folder?stat.isDirectory():stat.isFile()&&stat.nlink===1)
}
function contents(relative){
 const parent=relative.split('/').slice(0,-1)
 for(let n=1;n<=parent.length;n++)if(!regular(parent.slice(0,n).join('/'),true))fail('无效目录 '+relative)
 if(!regular(relative))fail('缺少独立的公开文件 '+relative)
 const bytes=fs.readFileSync(project(relative))
 if(!bytes.length)fail('空文件 '+relative)
 const image=/\.(?:jpg|webp)$/.test(relative)
 if(relative.endsWith('.webp')&&(bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP'))fail('不是 WebP 图片 '+relative)
 if(relative.endsWith('.jpg')&&bytes.readUInt16BE(0)!==0xffd8)fail('不是 JPEG 图片 '+relative)
 if(!image){
  const text=new TextDecoder('utf8',{fatal:true}).decode(bytes)
  // A local path or credential must not be copied into a public archive.
  const local=/(?:^|[\s("'=])(?:file:\/{3}(?:Users|home|private|Volumes)\/|\/(?:Users|home|Volumes|private\/var|var\/folders|tmp)\/[^\s]+|[a-z]:[\\/]+Users[\\/])/im
  const secret=/-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----|\b(?:sk-[A-Za-z0-9_-]{24,}|ghp_[a-zA-Z0-9]{30,})\b/
  const service=/(?:\/api\/(?:event|feedback|overview)\b|jianli\.metrics\.|(?:["'])\/host\.js|\/private\/(?:storage|server)\/|SQLite format 3)/
  if(text.includes('\x00')||local.test(text)||secret.test(text)||(/^(?:dist|src)\//.test(relative)&&service.test(text)))fail('请先清除本机路径、敏感内容或服务依赖 '+relative)
 }
 return bytes
}

function sourceFiles(){
 const files=new Map()
 for(const name of fixed)files.set(name,contents(name))
 for(const [dir,pattern] of publicDirs){
  if(!regular(dir,true)){
   if(dir==='examples'&&!fs.existsSync(project(dir)))continue
   fail('缺少公开目录或目录是链接 '+dir)
  }
  for(const name of fs.readdirSync(project(dir))){
   const key=dir+'/'+name
   if(clean(name)&&!excluded(name)&&pattern.test(name)&&regular(key))files.set(key,contents(key))
  }
 }
 for(const name of required)if(!files.has(name))fail('缺少源码文件 '+name)
 return files
}

// Only the current HTML entry scripts and their referenced Webpack chunks
// belong to this build. A matching extension or a plausible hash is not enough.
function runtimeFiles(source){
 const files=new Map()
 const include=relative=>{
  if(!files.has(relative))files.set(relative,contents('dist/'+relative))
  return files.get(relative).toString('utf8')
 }
 const script=name=>{
  if(!/^[a-zA-Z0-9_-]+\.[a-f0-9]{10}\.js$/.test(name)||excluded(name))fail('未知脚本名 '+name)
  return include('assets/'+name)
 }
 for(const page of entries){
  const html=include(page)
  if(!html.includes("connect-src 'none'")||!html.includes('<!--HOST-->'))fail('请使用未注入服务的静态页面 '+page)
  const entry=page==='index.html'?'home':page.slice(0,-5)
  if(!html.includes('./assets/'+entry+'.css'))fail('缺少页面样式 '+page)
  include('assets/'+entry+'.css')
  let found=false
  for(const [,name] of html.matchAll(/<script\b[^>]*\bsrc=["']\.\/assets\/([^"']+)["']/g)){
   const js=script(name)
   if(!name.startsWith(entry+'.'))continue
   found=true
   const maps=[...js.matchAll(/\.u=[\w$]+=>\(?\{([^{}]+)\}[^{};]{1,46}\{([^{}]+)\}\[[\w$]+\]\+["']\.js["']/g)]
   if(maps.length!==1)fail('分包映射发生变化，请核对当前构建格式 '+name)
   const [,labels,hashes]=maps[0]
   const labelsById=new Map([...labels.matchAll(/(\d+):"([a-zA-Z0-9_-]+)"/g)].map(([,id,label])=>[id,label]))
   const active=[...hashes.matchAll(/(\d+):"([a-f0-9]{10})"/g)]
   if(!active.length||active.length!==hashes.split(',').length)fail('不完整的分包记录 '+name)
   for(const [,id,hash] of active)script((labelsById.get(id)||id)+'.'+hash+'.js')
  }
  if(!found)fail('缺少页面入口 '+entry)
 }
 include('THIRD-PARTY.txt')
 const catalog=JSON.parse(include('catalog.json'))
 if(!Array.isArray(catalog)||!catalog.length)fail('无效的课程目录')
 const ids=new Set()
 for(const c of catalog){
  if(typeof c.id!=='string'||!/^[a-z][a-z0-9_-]*$/i.test(c.id)||excluded(c.id)||ids.has(c.id))fail('课号无效或重复')
  ids.add(c.id)
 }
 const pictures=new Set(ids)
 const experiments=JSON.parse(include('experiments.json'))
 if(!Array.isArray(experiments)||!experiments.length)fail('缺少独立实验目录')
 for(const c of experiments){
  if(typeof c.id!=='string'||!/^[a-z][a-z0-9-]{1,55}$/.test(c.id)||excluded(c.id)||ids.has(c.id))fail('实验编号无效或重复')
  pictures.add('exp-'+c.id)
  ids.add(c.id)
 }
 const exhibits=[...source.get('src/showcase.js').toString().matchAll(/^\s*\{id:'([a-zA-Z0-9_-]+)',name:/gm)]
 if(!exhibits.length)fail('没有可识别的机械展品')
 for(const [,id] of exhibits){
  if(!ids.has(id))fail('展品未在课程目录登记 '+id)
  pictures.add('show-'+id)
  pictures.add('motion-'+id)
 }
 for(const slug of ['math','physics','chemistry','biology','engineering','earth']){
  pictures.add('subject-'+slug)
  pictures.add('subject-'+slug+'-alt')
 }
 for(const slug of pictures){
  const key='art/'+slug+'.webp',original=contents(key),copy=contents('dist/'+key)
  if(!copy.equals(original))fail('图片与构建不一致，请重新构建 '+key)
  files.set(key,copy);source.set(key,original)
 }
 return files
}


// ZIP32 files with UTF-8 names. Every entry is relative to one public root.
// Fixed DOS timestamps and Unix modes avoid leaking host details. No ZIP64
// extension is needed at classroom scale, so oversized outputs fail explicitly.
const crcTable=Array.from({length:256},(_,i)=>{
 let value=i
 for(let n=0;n<8;n++)value=(value>>>1)^(value&1?0xedb88320:0)
 return value>>>0
})
function crc32(bytes){
 let crc=0xffffffff
 for(const b of bytes)crc=(crc>>>8)^crcTable[(crc^b)&255]
 return (~crc)>>>0
}
function archive(label,files){
 const chunks=[],central=[]
 let offset=0
 const records=new Map([[label+'/',Buffer.alloc(0)]])
 for(const name of [...files.keys()].sort(byName)){
  const parts=name.split('/')
  for(let i=1;i<parts.length;i++)records.set(label+'/'+parts.slice(0,i).join('/')+'/',Buffer.alloc(0))
  records.set(label+'/'+name,files.get(name))
 }
 if(records.size>=65535)fail('文件过多，超出 ZIP32 限制')
 for(const [key,data] of records){
  const name=Buffer.from(key,'utf8'),dir=key.endsWith('/')
  const body=dir||/\.(?:jpg|webp)$/.test(key)?data:deflateRawSync(data,{level:8})
  if(name.length>65535||data.length>=0xffffffff||body.length+offset+30+name.length>=0xffffffff)fail('超出 ZIP32 限制')
  const header=Buffer.alloc(30)
  header.writeUInt32LE(0x04034b50)
  header.writeUInt16LE(20,4)
  header.writeUInt16LE(0x0800,6)
  header.writeUInt16LE(body===data?0:8,8)
  header.writeUInt16LE(0x21,12)
  header.writeUInt32LE(crc32(data),14)
  header.writeUInt32LE(body.length,18)
  header.writeUInt32LE(data.length,22)
  header.writeUInt16LE(name.length,26)
  const record=Buffer.alloc(46)
  record.writeUInt32LE(0x02014b50)
  record.writeUInt16LE(0x0314,4)
  header.copy(record,6,4)
  record.writeUInt32LE((dir?0o40755:0o100644)*65536+(dir?16:0),38)
  record.writeUInt32LE(offset,42)
  chunks.push(header,name,body)
  central.push(record,name)
  offset+=header.length+name.length+body.length
 }
 const tail=Buffer.alloc(22),size=central.reduce((n,item)=>n+item.length,0)
 if(offset+size>=0xffffffff)fail('压缩包过大')
 tail.writeUInt32LE(0x06054b50)
 tail.writeUInt16LE(records.size,8);tail.writeUInt16LE(records.size,10)
 tail.writeUInt32LE(size,12);tail.writeUInt32LE(offset,16)
 tail.writeUInt16LE(marker.length,20)
 return Buffer.concat([...chunks,...central,tail,marker])
}
function run(args){
 if(args.length===1&&['-h','--help'].includes(args[0])){
  console.log('npm run pack:local -- [--out 输出目录]')
  return
 }
 if(args.length===1&&args[0].startsWith('--out='))args=['--out',args[0].slice(6)]
 if(args.length&&!(args.length===2&&args[0]==='--out'&&args[1]?.trim()))fail('用法  npm run pack:local -- --out 输出目录')
 const out=args.length?path.resolve(args[1]):path.resolve(root,'../deliverables')
 // Only after validation do we create an output folder. Nothing from it is
 // ever read as a source or added recursively to a subsequent export.
 const source=sourceFiles(),runtime=runtimeFiles(source)
 const sets=[runtime,source]
 const bundles=sets.map((files,i)=>archive(names[i],files))
 if(isInside(root,out))fail('请指定 classroom 以外的输出目录')
 let closest=out
 while(!fs.existsSync(closest)&&closest!==path.dirname(closest))closest=path.dirname(closest)
 const actual=path.resolve(fs.realpathSync(closest),path.relative(closest,out))
 if(isInside(root,actual))fail('输出路径指向项目内的目录')
 fs.mkdirSync(out,{recursive:true})
 const files=names.map(name=>path.join(out,name+'.zip'))
 for(const [i,dest] of files.entries()){
  const st=fs.lstatSync(dest,{throwIfNoEntry:false})
  if(!st)continue
  if(!st.isFile()||st.nlink!==1)fail('输出位置存在链接或目录 '+names[i])
  const data=fs.readFileSync(dest)
  if(!data.subarray(-marker.length).equals(marker))fail('同名文件并非本工具生成，请更换输出目录 '+names[i])
 }
 const temp=fs.mkdtempSync(path.join(out,'.jianli-'))
 try{
  const staged=bundles.map((data,i)=>{
   const file=path.join(temp,i+'.zip')
   fs.writeFileSync(file,data,{flag:'wx'})
   return file
  })
  for(const [i,file] of staged.entries())fs.renameSync(file,files[i])
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
 for(const [i,file] of files.entries())console.log(file+'　'+sets[i].size+' 个文件　'+(bundles[i].length/1048576).toFixed(2)+' MiB')
}
try{run(process.argv.slice(2))}catch(error){
 console.error('未完成导出。'+error.message)
 process.exitCode=1
}

