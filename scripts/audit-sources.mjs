// Source inventory, independent of a build. Keep citations (including page
// anchors) separate from the documents checked over the network.
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {BlockList,isIPv4} from 'node:net'
import {networkInterfaces} from 'node:os'
import {Resolver} from 'node:dns'
import {get} from 'node:https'
import {catalog,sources,stageOf} from '../src/library.js'
import {activities} from '../src/activities.js'
import {benches,levels,loadBench} from '../src/free-catalog.js'
import {experiments} from './workshops.mjs'
import {registered,text,sourceUrl} from './quality.mjs'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const {values:args}=parseArgs({options:{
 online:{type:'boolean'},limit:{type:'string'},offset:{type:'string'},refresh:{type:'boolean'},
 json:{type:'boolean'},help:{type:'boolean',short:'h'}
}})
if(args.help){
 console.log([
  'node scripts/audit-sources.mjs [--json] [--online [--limit=12] [--offset=0] [--refresh]]',
  '默认离线，只读。--json 输出完整出处、关联编号及待查原因。缺失或格式错误返回非零状态。',
  '--online 分批抽查公开教材和学术站点，每批 1 至 20 个文档，优先不同主机。偏移量从 0 起算。',
  '并发上限 3，单次 8 秒。缓存位于 .cache/，可达结果保存 24 小时，其他结果 30 分钟。--refresh 跳过缓存。',
  '不跟随跳转，仅检查响应开头。状态码、访问限制和超时需复核。未核对页码、正文和结论。'
 ].join('\n'))
 process.exit(0)
}
const limit=Number(args.limit??12),offset=Number(args.offset??0)
if(!args.online&&(args.limit!=null||args.offset!=null||args.refresh))throw Error('抽查参数需与 --online 一起使用')
if(!Number.isInteger(limit)||limit<1||limit>20||!Number.isSafeInteger(offset)||offset<0)throw Error('请检查 --limit (1–20) 和 --offset (≥0)')

// New hosts require review. Never follow redirects to CDNs or login pages.
const approved=new Set(`
 openstax.org assets.openstax.org nrich.maths.org www.amsi.org.au amsi.org.au calc.amsi.org.au
 www.acs.org highschoolenergy.acs.org mathworld.wolfram.com arxiv.org goldbook.iupac.org iupac.org
 www.bipm.org www.ncetm.org.uk tasks.illustrativemathematics.org www.mathlearningcenter.org
 mathinsight.org phys.libretexts.org interactivetextbooks.tudelft.nl www.csfieldguide.org.nz
 jyt.hunan.gov.cn www.moe.gov.cn hudong.moe.gov.cn szteacher.suzhou.edu.cn www.cma.gov.cn
 education.nsw.gov.au www.phys.unsw.edu.au newt.phys.unsw.edu.au blogs.esa.int voyages.sdss.org
 science.nasa.gov spaceplace.nasa.gov pumas.nasa.gov starchild.gsfc.nasa.gov ntrs.nasa.gov
 www.nasa.gov sealevel.nasa.gov www.grc.nasa.gov www1.grc.nasa.gov oceanservice.noaa.gov
 cdn.oceanservice.noaa.gov oceanexplorer.noaa.gov www.gml.noaa.gov physics.nist.gov xlinux.nist.gov
 nvlpubs.nist.gov www.nist.gov pubs.usgs.gov www.usgs.gov earthquake.usgs.gov ngmdb.usgs.gov
 www.nhlbi.nih.gov www.nidcd.nih.gov www.energy.gov www.nps.gov forecast.weather.gov research.fs.usda.gov
 academics.uccs.edu ai.stanford.edu algs4.cs.princeton.edu astro.unl.edu astronomy.nmsu.edu
 boxsand.physics.oregonstate.edu chartasg.people.charleston.edu collegeofsanmateo.edu connectedmath.msu.edu
 courses.cs.vt.edu courses.ems.psu.edu courses.washington.edu cs50.harvard.edu cwoer.ccbcmd.edu
 casa.colorado.edu dbauer.physics.ucla.edu engineering.purdue.edu everydaymath.uchicago.edu faculty.chas.uni.edu
 galileoandeinstein.phys.virginia.edu hedberg.ccnysites.cuny.edu hub.wsu.edu labs.phys.utk.edu
 labs.physics.msstate.edu labs.plb.ucdavis.edu lecdem.physics.umd.edu live.ocw.mit.edu lwlin.me.berkeley.edu
 math.mit.edu mechref.engr.illinois.edu modernrobotics.northwestern.edu ndsf.whoi.edu nmu.edu ocw.mit.edu
 pages.physics.ua.edu people.ohio.edu people.uncw.edu pergatory.mit.edu physics.bgsu.edu physics.case.edu
 physics.wooster.edu physicsx.erau.edu public.csusm.edu scholars.nova.edu scholarworks.indianapolis.iu.edu
 science.valenciacollege.edu sciencedemonstrations.fas.harvard.edu sibor.physics.tamu.edu site.uvm.edu
 sites.math.rutgers.edu sites.warnercnr.colostate.edu teachersinstitute.yale.edu timan.cs.illinois.edu
 uwispace.sta.uwi.edu vfs.umd.edu visionbook.mit.edu viterbi-web.usc.edu vnav.mit.edu web.extension.illinois.edu
 web.mit.edu web.pa.msu.edu web.physics.utah.edu wonders.physics.wisc.edu wp.optics.arizona.edu
 www-personal.umd.umich.edu www.andrews.edu www.bu.edu www.ccny.cuny.edu www.clemson.edu www.concord.edu
 www.cs.cmu.edu www.cs.colostate.edu www.csun.edu www.csusm.edu www.eg.bucknell.edu www.exploratorium.edu
 www.faculty.fairfield.edu www.iit.edu www.iris.edu www.isu.edu www.math.lamar.edu www.me.psu.edu
 www.msudenver.edu www.nitt.edu www.ocw.mit.edu www.open.edu www.princeton.edu www.uwsp.edu
 www.webvision.pitt.edu www.whoi.edu
`.trim().split(/\s+/))

function documentURL(raw){
 if(!/^https:\/\/[^/?#@\\]+(?:[/?#]|$)/i.test(raw)||/[\s\\<>"\x00-\x1f\x7f]/.test(raw))throw Error('要求完整 HTTPS 链接')
 const url=new URL(raw),host=url.hostname
 if(url.port||url.username||url.password||isIPv4(host)||host.length>253||
  !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)||
  /\.(?:localhost|local|internal|home|lan|invalid|test|example|onion)$/.test(host)||
  /(^|\.)example\.(?:com|org|net)$/.test(host))throw Error('要求公开域名、标准端口和无凭据的链接')
 if(/[\x00-\x1f\x7f]/.test(decodeURIComponent(raw)))throw Error('链接包含控制字符')
 if(/^#page=/i.test(url.hash)&&!/^#page=[1-9]\d*(?:&|$)/i.test(url.hash))throw Error('页码应为正整数')
 url.hash=''
 return url
}

const documents=new Map(),citations=new Set(),byName=new Map(),counts={},errors=[],notes=[]
function add(kind,stage,id,title,refs){
 const owner={kind,stage,id,title}
 const count=counts[kind]??={entries:0,citations:0}
 count.entries++
 if(!Array.isArray(refs)||!refs.length){errors.push({...owner,reason:'缺少来源'});return}
 for(const [i,ref] of refs.entries()){
  count.citations++
  try{
   if(!Array.isArray(ref))throw Error('缺少资料篇名和链接')
   const name=text(ref[0]),url=sourceUrl(ref[1],id)
   const {href,hostname:host,pathname}=documentURL(url)
   if(!documents.has(href))documents.set(href,{url:href,host,eligible:approved.has(host),uses:[]})
   documents.get(href).uses.push({...owner,name,url})
   citations.add(url)
   if(!byName.has(name))byName.set(name,new Set())
   byName.get(name).add(href)
   if(pathname==='/')notes.push({...owner,url,reason:'请确认是否应定位到具体资料'})
   const section=name.match(/§\s*(\d+)\.(\d+)/)
   if(host==='openstax.org'&&section&&!pathname.includes('/pages/'+section[1]+'-'+section[2]+'-'))
    notes.push({...owner,name,url,reason:'篇名标注小节，链接未直接定位到该小节'})
  }catch(e){errors.push({...owner,index:i+1,reason:e.message})}
 }
}
const evidence=await registered('evidence','evidence')
const primaryRefs=new Set(['moe'])
for(const {grade,id,title,ref} of catalog){
 const stage=stageOf(grade)
 add('课程',stage,id,title,[sources[ref]])
 primaryRefs.add(ref)
 if(grade<=9)add('课标',stage,id,title,[sources.moe])
 if(evidence[id])add('技术依据',stage,id,title,evidence[id].sources)
}
for(const [key,ref] of Object.entries(sources))if(!primaryRefs.has(key))add('其他登记资料',null,key,null,[ref])
const courses=new Map(catalog.map(c=>[c.id,stageOf(c.grade)]))
for(const x of activities)add('探究',courses.get(x.course),x.id,x.title,[x.source])
for(const x of experiments)add('定量实验',x.stage,x.id,x.name,x.sources)
for(const [key,{level}] of Object.entries(benches)){
 const {lab,investigations,guide}=await loadBench(key),stage=levels[level]
 add('自由实验台',stage,key,lab.title,[lab.source])
 if(guide)add('装置分步讲解',stage,key,guide.title,[guide.source])
 for(const x of investigations)add('自由实验任务',stage,x.id,x.title,[x.source])
}
for(const [name,links] of byName)if(links.size>1){
 const urls=[...links],uses=urls.flatMap(url=>documents.get(url).uses.filter(u=>u.name===name))
 notes.push({name,ids:uses.map(u=>u.id),urls,reason:'同名资料指向不同文档，请确认版次'})
}

// Resolve directly in the socket's lookup hook, and pass only a checked
// IPv4 address to connect. No second lookup, IPv6 fallback or shared agent.
const blocked=new BlockList()
for(const cidr of [
 '0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8','169.254.0.0/16','172.16.0.0/12',
 '192.0.0.0/24','192.0.2.0/24','192.88.99.0/24','192.168.0.0/16','198.18.0.0/15',
 '198.51.100.0/24','203.0.113.0/24','224.0.0.0/3'
]){
 const [address,bits]=cidr.split('/')
 blocked.addSubnet(address,Number(bits))
}
function publicLookup(host,_options,done){
 const refuse=()=>done(Object.assign(Error('目标未获许可'),{code:'BLOCKED'}))
 if(!approved.has(host))return refuse()
 const resolver=new Resolver({timeout:3000,tries:1})
 resolver.resolve4(host+'.',(error,addresses)=>{
  if(error)return done(error)
  if(!addresses.length||addresses.some(ip=>!isIPv4(ip)||blocked.check(ip)))return refuse()
  done(null,addresses[0],4)
 })
}

function classify(status,head,url){
 if([401,403,407,429,451].includes(status)||/cf-chl-|challenge-platform|<title[^>]*>\s*(?:Just a moment|Access denied|Attention Required|Captcha|Robot Check|安全验证|访问验证)/i.test(head))return '访问受限'
 if(status>=300&&status<400)return '跳转待查'
 if([404,410].includes(status))return '疑似缺页'
 if(status<200||status>=300)return '响应异常'
 if(!head.trim()||/<title[^>]*>[^<]*(?:page not found|\b404\b|页面不存在|网页不存在|sign in|log in)/i.test(head))return '页面待查'
 if(/\.pdf(?:\?|$)/i.test(url)&&!head.includes('%PDF-'))return '文件类型待查'
 return '收到内容'
}
function check(url){
 return new Promise(resolve=>{
  const failure=e=>resolve({result:e.code==='BLOCKED'?'已拦截':'网络未确认',code:e.code??e.name})
  const req=get(url,{
   agent:false,family:4,lookup:publicLookup,signal:AbortSignal.timeout(8000),rejectUnauthorized:true,
   headers:{'User-Agent':'Jianli-Classroom-Source-Check/1.0','Accept-Encoding':'identity'}
  },res=>{
   const status=res.statusCode
   let head=Buffer.alloc(0)
   const finish=()=>{
    resolve({status,result:classify(status,head.toString(),url)})
    res.destroy()
   }
   res.once('error',failure)
   res.once('end',finish)
   res.on('data',chunk=>{
    head=Buffer.concat([head,chunk.subarray(0,8192-head.length)])
    if(head.length===8192)finish()
   })
  })
  req.once('error',failure)
 })
}

function byHost(docs){
 const groups=new Map()
 for(const doc of docs){
  if(!groups.has(doc.host))groups.set(doc.host,[])
  groups.get(doc.host).push(doc)
 }
 return [...groups.values()]
}
const docs=[...documents.values()],eligible=docs.filter(d=>d.eligible)
const summary={counts,uniqueLinks:citations.size,documents:docs.length,hosts:new Set(docs.map(x=>x.host)).size,
 eligible:eligible.length,offlineErrors:errors.length,review:notes.length}
if(args.online){
 for(const {address,cidr} of Object.values(networkInterfaces()).flat()){
  if(isIPv4(address))blocked.addSubnet(address,Number(cidr?.split('/')[1]??32))
 }
 // Take one per host before sampling a second document from any host.
 const queue=[]
 for(const group of byHost(eligible))
  group.forEach((doc,i)=>(queue[i]??=[]).push(doc))
 const sample=queue.flat().slice(offset,offset+limit)
 if(!sample.length)throw Error('偏移量超出可抽查的文档数 '+eligible.length)
 const file='.cache/audit-sources-v1.json'
 const cache=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{}
 let cached=0
 const groups=byHost(sample)
 async function worker(){
  while(groups.length){
   const group=groups.shift()
   let sent=false
   for(const doc of group){
    const old=cache[doc.url],age=Date.now()-Date.parse(old?.checked)
    if(!args.refresh&&age>=0&&age<(old?.result==='收到内容'?1440:30)*60000){
     doc.online={...old,cached:true}
     cached++
     continue
    }
    if(sent)await new Promise(done=>setTimeout(done,1000))
    const response=await check(doc.url)
    sent=true
    doc.online=cache[doc.url]={...response,checked:new Date().toISOString()}
   }
  }
 }
 await Promise.all(Array.from({length:Math.min(3,groups.length)},worker))
 if(cached!==sample.length){
  fs.mkdirSync('.cache',{recursive:true})
  const temp=file+'.'+process.pid+'.tmp'
  fs.writeFileSync(temp,JSON.stringify(cache,null,2)+'\n')
  fs.renameSync(temp,file)
 }
 const results={}
 for(const {online:{result}} of sample)results[result]=(results[result]??0)+1
 summary.online={sample:sample.length,hosts:new Set(sample.map(d=>d.host)).size,cached,results}
}
const scope='统计引用关系。同一资料可被多次引用，页码和锚点仅在请求时合并。未核对正文、页码或教学结论。'
if(args.json)console.log(JSON.stringify({scope,summary,errors,notes,documents:docs},null,2))
else{
 console.log(scope)
 for(const [kind,s] of Object.entries(counts))console.log(kind,s.entries+' 项，'+s.citations+' 条引用')
 console.log('含锚点去重 '+summary.uniqueLinks+' 条，合并为 '+docs.length+' 个文档，来自 '+summary.hosts+' 个主机，其中 '+eligible.length+' 个文档可抽查。')
 console.log('离线错误 '+errors.length+' 项，建议复核 '+notes.length+' 项。')
 for(const item of [...errors,...notes])console.log(item.reason,item.id??item.ids?.join(','),item.name??'',item.url??item.urls?.join(' ')??'')
 if(args.online){
  const {sample,hosts,cached,results}=summary.online
  console.log('抽查 '+hosts+' 个主机的 '+sample+' 个文档，命中缓存 '+cached+' 个。受限、跳转、疑似缺页及网络异常均需复核。')
  console.log(Object.entries(results).map(([result,n])=>result+' '+n).join('，'))
  for(const {online:o,url,uses} of docs)if(o){
   const ids=uses.slice(0,3).map(u=>u.id).join(',')+(uses.length>3?' 等 '+uses.length+' 条引用':'')
   console.log(o.result,o.status??o.code,o.cached?'缓存':'实测',ids,url)
  }
 }
}
if(errors.length)process.exitCode=1
