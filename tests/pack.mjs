// This is a black-box check. It exercises a temporary copy and reads both
// ZIP directories independently. No package is written to the working tree.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {inflateRawSync} from 'node:zlib'

const root=fileURLToPath(new URL('../',import.meta.url))
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'jianli-zip-'))
const sandbox=path.join(temp,'public'),out=path.join(temp,'delivery with spaces')
const names=['见理3D·互动课堂','见理3D·开源三维前端']
const get=name=>path.join(sandbox,name)
function execute(args,ok=true){
 const run=spawnSync(process.execPath,['scripts/pack.mjs',...args],{cwd:sandbox,encoding:'utf8'})
 if(run.error)throw run.error
 assert.equal(run.status,ok?0:1,run.stdout+run.stderr)
 return run.stdout+run.stderr
}
function write(name,text){
 fs.mkdirSync(path.dirname(get(name)),{recursive:true})
 fs.writeFileSync(get(name),text)
}
function openZip(file,label){
 const bytes=fs.readFileSync(file)
 const eocd=bytes.lastIndexOf(Buffer.from([0x50,0x4b,0x05,0x06]))
 assert.ok(eocd>0)
 assert.equal(eocd+22+bytes.readUInt16LE(eocd+20),bytes.length)
 let cursor=bytes.readUInt32LE(eocd+16)
 const count=bytes.readUInt16LE(eocd+10)
 const entries=new Map()
 for(let i=0;i<count;i++){
  assert.equal(bytes.readUInt32LE(cursor),0x02014b50)
  assert.ok(bytes.readUInt16LE(cursor+8)&0x800)
  const size=bytes.readUInt16LE(cursor+28)
  const key=bytes.toString('utf8',cursor+46,cursor+46+size)
  const start=bytes.readUInt32LE(cursor+42)
  assert.equal(bytes.readUInt32LE(start),0x04034b50)
  assert.equal(bytes.toString('utf8',start+30,start+30+size),key)
  assert.ok(key.startsWith(label+'/'))
  assert.ok(!key.includes('..')&&!key.includes('\\'))
  const relative=key.slice(label.length+1)
  if(!key.endsWith('/')){
   const offset=start+30+size+bytes.readUInt16LE(start+28)
   const data=bytes.subarray(offset,offset+bytes.readUInt32LE(cursor+20))
   const decoded=bytes.readUInt16LE(cursor+10)===8?inflateRawSync(data):data
   assert.equal(decoded.length,bytes.readUInt32LE(cursor+24))
   assert.ok(!entries.has(relative))
   entries.set(relative,decoded)
  }
  cursor+=46+size+bytes.readUInt16LE(cursor+30)+bytes.readUInt16LE(cursor+32)
 }
 assert.equal(cursor,eocd)
 return entries
}
try{
 fs.mkdirSync(sandbox)
 for(const file of ['package.json','package-lock.json','.gitignore','LICENSE','README.md']){
  const src=path.join(root,file)
  if(fs.existsSync(src))fs.copyFileSync(src,get(file))
  else if(['README.md','LICENSE'].includes(file))write(file,'Public archive integration fixture')
  else assert.fail('缺少 '+file)
 }
 // Take only public, flat project folders into the throw-away fixture. No
 // dependency directory, repository metadata or adjacent project is copied.
 for(const folder of ['src','src/covers','src/evidence','src/guides','src/activities','src/free','tests','scripts','docs','examples','art','dist','dist/assets','dist/art']){
  const src=path.join(root,folder)
  if(!fs.existsSync(src))continue
  assert.ok(fs.lstatSync(src).isDirectory())
  fs.mkdirSync(get(folder),{recursive:true})
  for(const item of fs.readdirSync(src,{withFileTypes:true})){
   if(!item.isFile()||item.name.startsWith('.'))continue
   if(!/\.(?:js|mjs|css|html|md|txt|json|csv|jpg|webp)$/.test(item.name))continue
   fs.copyFileSync(path.join(src,item.name),get(folder+'/'+item.name))
  }
 }
 const excluded=['.env','.git/HEAD','.cache/assets/foo.js','node_modules/extra/index.js',
  'src/backend/server.js','src/admin.js','src/.ignored.js','tests/.notes.mjs',
  'art/unlisted.webp','scripts/side.zip','docs/私有账本.csv','docs/db.sqlite3','docs/extra/readme.md',
  'dist/unknown.html','dist/assets/old.0123456789.js','dist/assets/unused.js.map','dist/art/unlisted.webp']
 for(const file of excluded)write(file,'This must stay in the test fixture')
 write('examples/样例.json','{"topic":"数形结合"}')
 write('docs/核对记录.csv','章节,序号\n示例,1\n')
 write('docs/核对记录.json','[]')
 const outside=path.join(temp,'outside.txt')
 fs.writeFileSync(outside,'outside')
 // Windows without Developer Mode can create directory junctions but
 // rejects file symlinks. Still test a real reparse point on that host.
 let fileSymlinks=true
 try{fs.symlinkSync(outside,get('src/fake.js'))}
 catch(e){
  if(process.platform!=='win32'||e.code!=='EPERM')throw e
  fileSymlinks=false
  const external=path.join(temp,'unlisted')
  fs.mkdirSync(external)
  fs.writeFileSync(path.join(external,'sample.js'),'outside')
  fs.symlinkSync(external,get('src/fake.js'),'junction')
  assert(fs.lstatSync(get('src/fake.js')).isSymbolicLink())
  console.log('Windows 无文件符号链接权限，改测目录联接及文件硬链接。')
 }
 fs.linkSync(outside,get('docs/extra.md'))
 execute(['--out',out])
 const zip=i=>path.join(out,names[i]+'.zip')
 const [runtime,source]=names.map((label,i)=>openZip(zip(i),label))
 for(const [key,data] of runtime){
  assert.match(key,/^(?:(?:index|lesson|lab|experiment)\.html|THIRD-PARTY\.txt|(?:catalog|experiments)\.json|art\/[\w-]+\.webp|assets\/(?:[\w-]+\.[a-f0-9]{10}\.js|(?:home|lesson|lab|experiment)\.css))$/)
  assert.deepEqual(data,fs.readFileSync(get('dist/'+key)))
 }
 for(const [key,data] of source){
  assert.match(key,/^(?:(?:src|scripts|tests|docs|examples|art)\/|package(?:-lock)?\.json$|\.gitignore$|README\.md$|LICENSE$)/)
  assert.deepEqual(data,fs.readFileSync(get(key)))
 }
 for(const item of [...excluded,'src/fake.js','docs/extra.md']){
  assert.equal(source.has(item),false,item)
  assert.equal(runtime.has(item.replace(/^dist\//,'')),false,item)
 }
 for(const key of ['src/free/primary.js','src/free/pipes-lessons.js','src/hero-start.js','src/activities.js','src/activities/primary.js','src/activities/middle.js','src/activities/high.js','src/activities/college.js','src/studio-reflections.js','src/studio-reflections-data.js','src/drive-models.js','src/guides/drive.js','src/evidence/drive.js','scripts/pack.mjs',
  'docs/核对记录.csv','docs/核对记录.json','docs/本地打包.md','tests/pack.mjs','examples/样例.json','LICENSE','.gitignore']){
  assert.ok(source.has(key),key)
 }
 const ids=JSON.parse(runtime.get('catalog.json').toString())
 for(const {id} of ids)assert.ok(runtime.has('art/'+id+'.webp'),id)
 const art=[...runtime.keys()].filter(k=>k.startsWith('art/'))
 assert.equal(art.filter(k=>k.includes('subject-')).length,12)
 assert.equal(art.filter(k=>k.endsWith('-alt.webp')).length,6)
 assert.ok(art.includes('art/motion-watch.webp'))
 assert.ok(art.includes('art/show-edrive.webp')&&art.includes('art/show-drone.webp'))
 for(const key of art)assert.deepEqual(runtime.get(key),source.get(key))
 for(const {id} of JSON.parse(runtime.get('experiments.json').toString()))assert.ok(runtime.has('art/exp-'+id+'.webp'),id)
 for(const file of ['index.html','lesson.html','lab.html','experiment.html']){
  const html=runtime.get(file).toString()
  assert.ok(html.includes("connect-src 'none'"))
  for(const [,key] of html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g))assert.ok(runtime.has(key))
 }
 const previous=[fs.readFileSync(zip(0)),fs.readFileSync(zip(1))]
 execute(['--out='+out])
 for(const i of [0,1])assert.deepEqual(fs.readFileSync(zip(i)),previous[i])
 execute([])
 for(const i of [0,1])assert.deepEqual(fs.readFileSync(path.join(temp,'deliverables',names[i]+'.zip')),previous[i])
 const keep=path.join(temp,'keep')
 fs.mkdirSync(keep)
 fs.writeFileSync(path.join(keep,names[1]+'.zip'),'unrelated')
 execute(['--out',keep],false)
 assert.equal(fs.readFileSync(path.join(keep,names[1]+'.zip'),'utf8'),'unrelated')
 assert.equal(fs.existsSync(path.join(keep,names[0]+'.zip')),false)
 execute(['--out',get('src')],false)
 const opened='dist/art/edrive.webp'
 fs.unlinkSync(get(opened))
 execute(['--out',out],false)
 if(fileSymlinks)fs.symlinkSync(get('art/edrive.webp'),get(opened))
 else fs.linkSync(get('art/edrive.webp'),get(opened))
 execute(['--out',out],false)
 fs.unlinkSync(get(opened))
 fs.copyFileSync(get('art/edrive.webp'),get(opened))
 write('docs/路径检查.md',['','Users','test-only','test.txt'].join('/'))
 execute(['--out',out],false)
 fs.unlinkSync(get('docs/路径检查.md'))
 fs.unlinkSync(get('LICENSE'))
 execute(['--out',out],false)
 for(const i of [0,1])assert.deepEqual(fs.readFileSync(zip(i)),previous[i])
 assert.equal(fs.readFileSync(outside,'utf8'),'outside')
 console.log('打包通过，隔离副本含 '+ids.length+' 课、'+art.length+' 幅图。静态入口、白名单、越界链接、重复压缩与原文件保护均已验证。')
}finally{fs.rmSync(temp,{recursive:true,force:true})}

