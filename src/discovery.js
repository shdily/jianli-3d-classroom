// Human synonyms supplement course metadata. No query leaves the page.
const names={
 '音乐 乐器 音高 音色 基频 演奏 声学':'xylophone panpipes guitar',
 '打击乐 敲击 木琴 响度 波节':'xylophone',
 '吹管乐 管乐 排箫 空气柱 共振 谐波':'panpipes',
 '弦乐 吉他 频率 品位 十二平均律 八度':'guitar',
 '拍频 拍振 频率差 声波叠加':'beats',
 '分数 分子 分母 分数条':'fraction commonbase fracproduct',
 '通分 分数加法 异分母相加':'commonbase',
 '正方体 立方体 展开图':'net',
 '时钟 钟表 认识钟表 读钟 时针 分针':'clock',
 '高等数学':'riemannpair arearate taylorcos derivative disks tangentplane doubleint',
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
 '有氧呼吸 细胞呼吸 呼吸作用 线粒体 ATP':'respiration',
 '叶绿体 叶绿素 光合作用':'chloroplast leaf stomata',
 '血液循环 心脏 心室 心房':'heart',
 '生物多样性 生态系统 群落 食物网':'diversity population productivity ecosystem',
 '肌肉 肱二头肌 骨骼肌 收缩':'sarcomere elbow',
 '牛顿第二定律 F=ma 合力':'incline',
 '斜抛运动 抛体运动':'projectile',
 '圆周运动 向心力 向心加速度':'centripetal',
 '电磁感应 感应电动势':'flux emf transformer',
 '变压器 原线圈 副线圈':'transformer',
 '电容器 平行板电容':'capacitor',
 '滑轮组 动滑轮 定滑轮':'pulley',
 '匀速直线运动 路程 v=s/t':'speed',
 '重力势能 mgh 动能 mv²/2 机械能守恒':'coaster',
 '杠杆 平衡 力臂 力矩':'lever instrument-balance',
 '浮力 阿基米德原理 排水法':'buoyancy submarine displacement',
 '电路 电压 电阻 欧姆定律 U=IR I=U/R V=IR':'ohm series parallel',
 '简单电路 电路图 小灯泡 开关':'circuit',
 '焦耳损耗 电流 电能输送 高压输电':'energy-line',
 '温度 热平衡 比热容 量热器 热量守恒 冷热水混合':'heatcap thermal-calorimeter',
 '热力学 理想气体 pV=nRT 玻意耳定律 等温变化':'boyle gas-piston gaswork',
 '火电厂 蒸汽 汽轮机 热机 锅炉 朗肯循环':'energy-cycle',
 '水电站 水力发电 水轮机 水库 大坝':'energy-hydro',
 '电动机 电机 汽车 马达':'edrive',
 '内燃机 四缸 四冲程 汽车发动机 汽缸 活塞':'piston crank firing valves',
 '机械手表 手表 机械表 腕表 表芯 机芯':'watch',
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
// Apparatus IDs and lesson IDs are separate namespaces. For example
// "plates" refers to a capacitor here and to tectonic plates in lessons.
const apparatus={
 p:['physics','杠杆 杠杆平衡 力臂 支点 跷跷板'],
 m:['physics','串联电路 并联电路 电路图 灯泡 欧姆定律 U=IR I=U/R V=IR'],
 h:['physics','凸透镜 凹透镜 透镜成像 焦距 光具座'],
 u:['physics','耦合振动 振子 能量交换 简正模式'],
 pipes:['physics','排箫 空气柱 管乐器 共鸣 音高'],
 float:['physics','浮力 浮沉条件 漂浮 阿基米德原理'],
 collision:['physics','动量守恒 弹性碰撞 非弹性碰撞'],
 polar:['physics','偏振片 检偏器 马吕斯定律'],
 shadow:['physics','光的直线传播 光和影子 影长'],
 hoist:['physics','滑轮组 定滑轮 动滑轮 机械效率'],
 fringe:['physics','杨氏双缝 双缝干涉 光的干涉 明暗条纹'],
 transient:['physics','RC电路 电容充放电 时间常数 示波器'],
 rgb:['physics','RGB 光的三原色 色光混合 三原色'],
 belt:['engineering','带传动 皮带轮 传动比'],
 elastic:['physics','弹簧测力计 弹性势能 胡克定律'],
 sampling:['engineering','信号采样 采样定理 奈奎斯特 混叠'],
 pour:['physics','排水法 测体积 量筒 排水体积'],
 swing:['physics','单摆周期 摆长 摆球'],
 launch:['physics','平抛运动 抛体运动 水平射程'],
 string:['physics','弦波 驻波 波节 波腹 谐波'],
 vernier:['physics','卡尺读数 游标读数 零误差'],
 geartrain:['engineering','齿轮传动 齿轮组 齿轮比 传动比'],
 rheostat:['physics','可变电阻 电路 电阻丝 欧姆定律 U=IR I=U/R V=IR'],
 ramp:['physics','斜面运动 滑动摩擦力 静摩擦力 摩擦系数'],
 michelson:['physics','迈克尔逊干涉仪 迈克尔孙干涉仪 Michelson 光程差'],
 clockwork:['math','时钟 认识钟表 时间计算 钟面 读钟 时分秒'],
 hydraulic:['physics','液压机 液压传动 帕斯卡原理 活塞'],
 plates:['physics','电容 平行板电容器 电介质 电容器充电'],
 selector:['physics','带电粒子 洛伦兹力 正交电磁场 电场 磁场'],
 fractionbar:['math','分数条 分数加法 分数比较 分数大小 通分 等分'],
 reflectionbench:['physics','光的反射 反射定律 平面镜 入射角 反射角'],
 induction:['physics','电磁感应 原线圈 副线圈 变压器 升压 降压'],
 wheatstone:['physics','惠斯登电桥 惠斯通电桥 平衡电桥 电桥平衡 检流计'],
 cuboids:['math','长方体 正方体 立方体 体积 表面积 数方块'],
 mixing:['physics','冷热水混合 混合温度 热平衡 热量守恒 量热器'],
 turntable:['physics','匀速圆周运动 向心力 向心加速度 转盘'],
 beatsbench:['physics','拍频 拍振 声波叠加 两音叠加 频率差'],
 trigbench:['math','螺旋与正弦 正弦函数 余弦函数 三角函数 弹簧 正投影 初相位 值域 sin cos']
}
export const purpose={lesson:'学原理',experiment:'定量实验',lab:'拆结构',inquiry:'模型探究',studio:'自由实验'}
export const stages=['大学','高中','初中','小学']
const otherGrades=['','一年级','二年级','三年级','四年级','五年级','六年级','初一','初二','初三','高一','高二','高三']
export function normalizeTerm(v){
 return String(v??'').normalize('NFKC').toLowerCase().replace(/π/g,'pi').replace(/[·×⋅*^\s,、。?「」《》_]/g,'').replace(/[–−]/g,'-')
}
const extra={}
for(const [phrase,list] of Object.entries(names))for(const id of list.split(' '))extra[id]=(extra[id]||'')+' '+phrase
const difficulty=(a,b)=>stages.indexOf(a.stage)-stages.indexOf(b.stage)||b.grade-a.grade
const fields=items=>items.map(normalizeTerm).join(' ')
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
  const domain=apparatus[bench]?.[0]??'physics'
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
  const headline=normalizeTerm(x.title),words=fields(x.terms)
  const topic=fields([x.subject,x.area,x.section,x.stage,x.gradeLabel,purpose[x.kind],x.kind==='experiment'?'实验仪器':''])
  const aliases=x.bench?apparatus[x.bench]?.[1]:extra[x.kind==='inquiry'?x.img:x.id]
  const expansion=fields((aliases||'').split(' '))
  const content=fields([x.id,x.question,...x.more])
  return {...x,headline,words,topicText:topic,expansion,content}
 })
 return rows.sort(difficulty)
}

// Consume only recognised prefixes. In particular, 高一 is a grade when
// entered as a filter, and should never match "升高一度" in the question.
const prefixes=[
 ...stages.map(s=>[s,'stage',s]),
 ...Object.entries({数学:'math',物理:'physics',化学:'chemistry',生命科学:'biology',生物:'biology',工程与计算:'engineering',地球与宇宙:'earth'}).map(([s,id])=>[s,'domain',id]),
 ...Object.entries(purpose).map(([id,s])=>[s,'kind',id]),
 ['自由实验室','kind','studio'],['拆解','kind','lab'],['拆件台','kind','lab'],['原理课','kind','lesson']
]
for(let i=1;i<otherGrades.length;i++){
 const label=otherGrades[i]
 prefixes.push([label,'grade',i],[i+'年级','grade',i])
 if(i>=7&&i<=9)prefixes.push(['七八九'[i-7]+'年级','grade',i])
 if(i>=7){
  const year=(i-7)%3+1,stage=i<=9?'初中':'高中'
  prefixes.push([label[0]+year,'grade',i],[stage+label[1]+'年级','grade',i],[stage+year+'年级','grade',i])
 }
}
prefixes.sort((a,b)=>b[0].length-a[0].length)
const shorthand=new Map([['线代','线性代数'],['高数','高等数学'],['牛二','牛顿第二定律']])
function parseQuery(query){
 const text=query.normalize('NFKC').trim().replace(/^(?:请)?(?:帮我找|我?想(?:学习|学|了解|看)|搜索|查找)\s*/,'')
 const filters={},tokens=[]
 for(const raw of text.replace(/\s*([=+/*×^])\s*/g,'$1').split(/[\s,、]+/)){
  let token=normalizeTerm(raw)
  while(token){
   const prefix=prefixes.find(([s])=>token.startsWith(s))
   if(!prefix)break
   const [s,key,value]=prefix
   if(filters[key]&&filters[key]!==value)return null
   filters[key]=value
   token=token.slice(s.length)
  }
  if(token.length>2&&token.endsWith('实验')){
   tokens.push('实验')
   token=token.slice(0,-2)
  }
  if(token)tokens.push(shorthand.get(token)??token)
 }
 const {grade}=filters
 if(grade){
  const stage=grade<=6?'小学':grade<=9?'初中':'高中'
  if(filters.stage&&filters.stage!==stage)return null
  filters.stage=stage
 }
 if(!tokens.length&&!Object.keys(filters).length)return null
 return {filters,tokens}
}
function relevance(row,tokens){
 let score=0
 let apparatusMatch=false
 for(const term of tokens){
  if(term===row.headline)score+=120
  else if(row.headline.startsWith(term))score+=65
  else if(row.headline.includes(term))score+=55
  else if(row.words.includes(term))score+=28
  else if(row.topicText.includes(term))score+=22
  else if(row.expansion.includes(term))score+=15
  else if(row.content.includes(term))score+=7
  else return -1
  if(row.bench&&(row.topicText.includes(term)||row.expansion.includes(term)))apparatusMatch=true
 }
 // A lesson title and one entry per matching apparatus should be visible
 // ahead of the many follow-up questions that inherit the same keywords.
 if(score&&row.kind==='lesson')score+=18
 if(apparatusMatch&&row.order===0)score+=16
 return score
}
export function rankQuery(rows,query='',order='desc'){
 const full=normalizeTerm(query)
 if(!full)return order==='asc'?rows.slice().sort((a,b)=>difficulty(b,a)):rows.slice()
 const parsed=parseQuery(query)
 const ranked=[],fallback=[]
 for(const row of rows){
  // A pasted title may itself contain punctuation, grade or subject names.
  if(row.headline===full){ranked.push({row,score:Infinity});continue}
  if(!parsed)continue
  const {filters:{kind,stage,domain,grade},tokens}=parsed
  if((stage&&row.stage!==stage)||(kind&&row.kind!==kind)||(domain&&row.domain!==domain))continue
  if(grade&&row.grade!==grade&&(row.grade||!tokens.length))continue
  const score=relevance(row,tokens)
  if(score<0)continue
  // An apparatus may have a stage but no grade. Offer it for a specific
  // topic only if this grade has no match, never borrow another grade.
  const group=grade&&!row.grade?fallback:ranked
  group.push({row,score})
 }
 const matches=ranked.length?ranked:fallback
 return matches.sort((a,b)=>b.score-a.score||(order==='asc'?-1:1)*difficulty(a.row,b.row)).map(r=>r.row)
}
export function searchIndex(rows,{query='',kind='',domain='',stage='',grade='',topic='',order='desc'}={}){
 return rankQuery(rows,query,order).filter(r=>(!stage||r.stage===stage)&&(!kind||r.kind===kind)&&
  (!domain||r.domain===domain)&&(!topic||r.topic===topic)&&(!grade||r.gradeLabel===grade))
}
