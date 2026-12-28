// A gallery entry is small. Its builder and complete geometry arrive only
// after the learner asks for that particular exhibit.
export const exhibits=[
 {id:'piston',name:'直列四缸发动机',short:'汽车发动机',subject:'汽车工程',value:[1800,1],pose:[-.425,.171],height:5.29,width:6.88,alt:'cut',start:.44,
 prompt:'四个活塞轮流做功，曲轴为什么能连续转动？打开缸体，跟随连杆看往复运动如何变成旋转。',
 modes:['剖面','曲轴','整机'],load:()=>import(/* webpackChunkName: "model-motor" */ './motor-models.js'),builder:'buildMotor',courses:['piston','crank','valves','firing']},
 {id:'edrive',name:'汽车电驱总成',short:'汽车电驱',subject:'电气工程',value:[3000,3],pose:[.548,.183],height:5.12,width:8.42,start:.3,
 prompt:'电机高速转动，输出轴为什么转得更慢？观察绕组、转子和齿轮间的动力传递。',
 modes:['剖面','传动','整机'],load:()=>import(/* webpackChunkName: "model-drive" */ './drive-models.js'),builder:'buildDrive'},
 {id:'drone',name:'四旋翼无人机',short:'无人机',subject:'飞行力学',value:[1,0],pose:[-.36,.48],height:4.66,width:8.45,alt:'shell',start:.32,
 prompt:'四副旋翼一起转，机身为什么不会跟着打转？从结构、悬停到姿态变化，逐步观察受力。',
 modes:['结构','气流','整机'],load:()=>import(/* webpackChunkName: "model-aerial" */ './aerial-models.js'),builder:'buildDrone',courses:['drone','hover','attitude','yaw']},
 {id:'watch',name:'机械腕表机芯',short:'机械机芯',subject:'精密机械',value:[12,48],pose:[.28,.19],height:7.58,width:7.94,alt:'shell',coverMode:'cut',start:32,
 prompt:'一枚腕表怎样把发条的能量变成有节奏的指针运动？穿过表盘，沿轮系找到擒纵与摆轮。',
 modes:['机芯','传动','整表'],load:()=>import(/* webpackChunkName: "model-horology" */ './horology-models.js'),builder:'buildWatch'},
 {id:'station',name:'环形空间站',short:'空间站',subject:'航天工程',value:[100,2],pose:[-.75,.208],height:5.84,width:9.81,start:.22,airborne:true,
 prompt:'当一座城市开始旋转，人能在太空中站稳吗？走进环形居住舱，看看脚下的支撑感从何而来。',
 modes:['全景','舱环','接驳'],load:()=>import(/* webpackChunkName: "model-orbital" */ './orbital-models.js'),builder:'orbitalCampus'},
 {id:'submarine',name:'深海载人潜水器',short:'深海潜水器',subject:'海洋工程',value:[3000,0],pose:[-.34,.195],height:4.82,width:8.26,start:.126,airborne:true,
 prompt:'海面之下，水越深，舱壁承受的压差有多大？打开外罩，找到保护乘员的球形耐压舱。',
 modes:['剖视','流向','外观'],load:()=>import(/* webpackChunkName: "model-abyss" */ './abyss-models.js'),builder:'buildSubmarine'},
 {id:'turbofan',name:'涡扇发动机',short:'航空发动机',subject:'航空动力',value:[30,5,180],pose:[-.635,.254],height:5.33,width:8.74,start:.45,
 prompt:'一股空气，两条路径。剖开机匣，跟着气流穿过风扇、压气机和涡轮，找出推力从哪里来。',
 modes:['剖面','气流','外观'],load:()=>import(/* webpackChunkName: "model-propulsion" */ './propulsion-models.js'),builder:'buildEngine'}
]
export const availableExhibits=catalog=>exhibits.filter(x=>x.load&&catalog.some(c=>c.id===x.id))
export const exhibitFor=id=>exhibits.find(x=>x.id===id)
export const sceneUrl=id=>'./art/show-'+id+'.webp'
export async function getExhibit(item){
 const lib=await item.load()
 return {...item,build:lib[item.builder],parts:lib.parts||{}}
}

