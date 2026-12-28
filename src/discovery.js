// Human synonyms supplement course metadata. No query leaves the page.
const names={
 '音乐 乐器 音高 音色 基频 演奏 声学':'xylophone panpipes guitar',
 '打击乐 敲击 木琴 响度 波节':'xylophone',
 '吹管乐 管乐 排箫 空气柱 共振 谐波':'panpipes',
 '弦乐 吉他 频率 品位 十二平均律 八度':'guitar',
 '正弦 三角函数 sin 正弦函数 y=sinx y=asinx 周期 摩天轮':'sine',
 '余弦 余弦定理 cos 三角函数':'cosine',
 '直角三角形 勾股 pythagoras a²+b²=c²':'pythagoras',
 '圆面积 S=πr² 圆周率 C=2πr':'circle',
 '圆柱 体积 v=πr²h 等积':'cylinder',
 '双曲线 反比例函数 y=k/x':'inverse',
 '斜率 一次函数 y=kx+b':'line',
 '一元二次函数 y=ax²+bx+c 顶点 抛物线':'parabola',
 '概率 随机 机会':'chance binomial normalcurve',
 '复平面 虚数 i²=-1':'argand',
 '导数 求导 微积分 变化率':'derivative tangentplane',
 '定积分 体积 旋转体':'disks',
 '细胞器 细胞核 细胞质':'plant animal',
 '物质运输 选择透过性 磷脂双分子层 细胞膜':'membrane',
 '气体交换 呼吸系统 肺泡':'lungs',
 '有氧呼吸 呼吸作用 线粒体 ATP':'respiration',
 '叶绿体 叶绿素 光合作用':'chloroplast leaf stomata',
 '血液循环 心脏 心室 心房':'heart',
 '生物多样性 生态系统 群落 食物网':'diversity population productivity ecosystem',
 '肌肉 肱二头肌 骨骼肌 收缩':'sarcomere elbow',
 '牛顿第二定律 F=ma 合力':'incline',
 '匀速直线运动 路程 v=s/t':'speed',
 '重力势能 mgh 动能 mv²/2 机械能守恒':'coaster',
 '杠杆 平衡 力臂 力矩':'lever instrument-balance',
 '浮力 阿基米德原理 排水法':'buoyancy submarine displacement',
 '电路 电压 电阻 欧姆定律 U=IR I=U/R V=IR':'ohm series parallel circuit',
 '焦耳损耗 电流 电能输送 高压输电':'energy-line',
 '温度 热平衡 比热容 量热器 热量守恒 冷热水混合':'heatcap thermal-calorimeter',
 '热力学 理想气体 pV=nRT 玻意耳定律 等温变化':'boyle gas-piston gaswork',
 '火电厂 蒸汽 汽轮机 热机 锅炉 朗肯循环':'energy-cycle',
 '水电站 水力发电 水轮机 水库 大坝':'energy-hydro',
 '电动机 电机 汽车 马达':'edrive',
 '内燃机 四缸 四冲程 汽车发动机 汽缸 活塞':'piston crank firing valves',
 '飞机 发动机 喷气式 涡轮机':'turbofan',
 '无人机 飞控 旋翼 航空':'drone hover attitude yaw',
 '空间站 太空 航天 卫星':'station orbit',
 '水分子 H2O':'water',
 '二氧化碳 CO2':'co2',
 '甲烷 CH4':'methane',
 '乙烷 C2H6 共价键 构象':'ethane',
 '食盐 NaCl 氯化钠 离子晶体':'salt',
 '原子结构 元素周期表 周期律 轨道 价电子':'shells element-atlas element-shells element-ionization',
 '酸碱度 氢离子 pH':'phscale',
 '铁 铜 氧化还原 Fe Cu 离子反应':'redox-ledger',
 '凸透镜 成像 放大镜 光学':'lens instrument-microscope',
 '光的干涉 衍射 光谱 分光':'grating twoslit instrument-spectrometer',
 '地球自转 公转 昼夜':'earth seasons timezone',
 '信息技术 信息科技 计算机 二进制 数据编码':'binary pixel runlength logic voxels',
 '计算机 编程 算法 数据结构':'stack bubble tree shortest growth'
}
export const purpose={lesson:'学原理',experiment:'定量实验',lab:'拆结构',inquiry:'模型探究',studio:'自由实验'}
export const stages=['大学','高中','初中','小学']
const otherGrades=['','一年级','二年级','三年级','四年级','五年级','六年级','初一','初二','初三','高一','高二','高三']
export function normalizeTerm(v){
 return String(v??'').normalize('NFKC').toLowerCase().replace(/π/g,'pi').replace(/[·×⋅*^\s，、。？?「」《》_]/g,'').replace(/[–−]/g,'-')
}
const extra={}
for(const [phrase,list] of Object.entries(names))for(const id of list.split(' '))extra[id]=(extra[id]||'')+' '+phrase
export function createIndex(domains,experiments,exhibits,words,practice={inquiry:[],studio:[]}){
 const all=[],lessons={}
 for(const domain of domains)for(const topic of domain.topics)for(const c of topic.lessons){
  const terms=words[c.id]?.terms||[]
  const row={...c,kind:'lesson',domain:domain.id,area:domain.name,topic:topic.id,section:topic.name,
   terms,more:[words[c.id]?.words,otherGrades[c.grade]],img:c.id,url:'./lesson.html#'+c.id}
  lessons[c.id]=row;all.push(row)
 }
 for(const c of experiments){
  const first=lessons[c.related[0]]
  const assigned=({instrument:'physics',apparatus:'physics',energy:'engineering',element:'chemistry','redox-ledger':'chemistry','gas-piston':'physics','ripple-basin':'physics'})[c.id]||
    ({machine:'engineering',instrument:'physics',apparatus:'physics',energy:'engineering',element:'chemistry'})[c.group]||first.domain
  const area=domains.find(x=>x.id===assigned)
  const texts=c.related.map(id=>lessons[id]?.title)
  all.push({...c,kind:'experiment',title:c.name,domain:assigned,area:area.name,section:c.field,topic:'exp-'+c.field,
   grade:0,gradeLabel:c.stage,subject:c.field,terms:texts,more:[...texts,first.subject],img:'exp-'+c.id,url:'./experiment.html#'+c.id})
 }
 for(const c of exhibits){
  const linked=lessons[c.id]
  all.push({...linked,title:c.name,subject:c.subject,kind:'lab',section:linked.section,question:c.prompt,
   more:[...linked.more,...(c.courses||[]).map(id=>lessons[id]?.title),'拆解 机构 零件 螺钉 工程实验室'],
   img:'show-'+c.id,url:'./lab.html#'+c.id})
 }
 for(const [id,course,title,question,variable] of practice.inquiry){
  const c=lessons[course]
  all.push({...c,id,title,question,kind:'inquiry',terms:[variable,c.title],more:[...c.terms,otherGrades[c.grade],'实验 对照'],
   url:'./lesson.html?activity='+id+'#'+course})
 }
 const studioRows=[]
 for(const [bench,stage,section,slots,questions] of practice.studio){
  const domain=['hoist','transient','belt','sampling'].includes(bench)?'engineering':'physics'
  const area=domains.find(d=>d.id===domain).name
  for(const [order,[id,title,question,index]] of questions.entries()){
   studioRows.push({id,title,question,kind:'studio',stage,grade:0,gradeLabel:stage,domain,area,section,order,
    subject:'自由实验室',topic:'bench-'+bench,bench,terms:[slots[index],section],more:[...slots,'自由搭配 器材 对照'],
    url:'#experiments/free/'+bench+'?task='+id})
  }
 }
 // Offer a first experiment on each apparatus before its follow-up trials.
 all.push(...studioRows.sort((a,b)=>a.order-b.order))
 const rows=all.map(x=>{
  const headline=normalizeTerm(x.title),words=normalizeTerm(x.terms.join(' '))
  const topic=normalizeTerm([x.subject,x.area,x.section,x.stage,x.gradeLabel,purpose[x.kind],x.kind==='experiment'?'实验仪器':''].join(' '))
  const expansion=normalizeTerm(extra[x.kind==='inquiry'?x.img:x.id])
  const content=normalizeTerm([x.id,x.question,...x.more].join(' '))
  return {...x,headline,words,topicText:topic,expansion,content}
 })
 return rows.sort((a,b)=>stages.indexOf(a.stage)-stages.indexOf(b.stage)||b.grade-a.grade)
}
export function searchIndex(rows,{query='',kind='',domain='',stage='',grade='',topic='',order='desc'}={}){
 const tokens=query.normalize('NFKC').trim().split(/[\s，,、]+/).map(normalizeTerm).filter(Boolean)
 const ranked=[]
 for(const row of rows){
  if((stage&&row.stage!==stage)||(kind&&row.kind!==kind)||(domain&&row.domain!==domain)||(topic&&row.topic!==topic)||(grade&&row.gradeLabel!==grade))continue
  let score=0,ok=true
  for(const term of tokens){
   if(term===row.headline)score+=120
   else if(row.headline.includes(term))score+=55
   else if(row.words.includes(term))score+=28
   else if(row.topicText.includes(term))score+=22
   else if(row.expansion.includes(term))score+=15
   else if(row.content.includes(term))score+=7
   else{ok=false;break}
  }
  if(ok)ranked.push({row,score})
 }
 return ranked.sort((a,b)=>b.score-a.score||(order==='asc'?-1:1)*(stages.indexOf(a.row.stage)-stages.indexOf(b.row.stage)||b.row.grade-a.row.grade)).map(r=>r.row)
}
