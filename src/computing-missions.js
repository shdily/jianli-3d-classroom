import {rgbCode,bitsOf,output,contents,bubbleState,traversal,routes,work} from './computing.js'

export const computingMissions={
 pixel:{
  prompt:'把右侧像素调成纯青。红通道为零，另外两个通道都要达到最大值。',
  hint:'三个灯柱分别表示红、绿、蓝。点击灯柱可在四个档位间循环。',
  test:v=>rgbCode(v).join(',')==='0,255,255',
  why:'把红、绿、蓝分别调到 0、3、3 档，得到 RGB (0, 255, 255)。'
 },
 binary:{
  prompt:'只点亮三盏灯，表示十进制数 21。',
  hint:'先选不超过 21 的最大位权，再看看还差多少。',
  test:([n])=>n===21&&bitsOf(n).reduce((s,x)=>s+x,0)===3,
  why:'16、4、1 三盏灯相加恰好为 21，对应五位二进制数 10101。'
 },
 logic:{
  prompt:'让两个输入都亮着，输出灯却熄灭。能找到合适的逻辑门吗？',
  hint:'两个输入都为一时，与门和或门的输出都是一。再看看第三种门。',
  test:([a,b,g])=>a===1&&b===1&&output(a,b,g)===0,
  why:'只有异或门在两个输入都是 1 时输出 0，它要求两路输入互不相同。'
 },
 stack:{
  prompt:'让 2 号成为下一块能拿到的积木。停在取走它之前。',
  hint:'把挡在它上面的积木依次移走，注意已取出的数量。',
  test:([n])=>contents(n).at(-1)===2,
  why:'依次弹出 5、4、3 号后，栈中只剩下 1、2 号，2 号正好在栈顶。'
 },
 bubble:{
  prompt:'让第一轮比较刚好结束，最右边的塔已经确定，下一轮还没开始。',
  hint:'第一轮从第 1、2 座塔开始，一直比到第 4、5 座塔。',
  test:([n])=>bubbleState(n).fixed===1&&bubbleState(n).next===0,
  why:'第一轮比较 4 次，最大值 5 到达末尾。顺序暂为 1、4、2、3、5。'
 },
 tree:{
  prompt:'把访问位置调到第 4 个，让当前访问的节点恰好是根节点。',
  hint:'根的左子树有三个节点。哪种遍历在处理完左子树之后马上访问根？',
  test:([m,j])=>j===4&&traversal(m)[j-1]===1,
  why:'用中序遍历，前三个访问的是 4、2、5 号，然后轮到根节点 1。'
 },
 shortest:{
  prompt:'让三条路线同时成为最短路，从 A 到 D 的用时完全相等。',
  hint:'先算不受滑块影响的 ABD。另两条路线都要用同样长的时间。',
  test:([x,y])=>routes(x,y).best.length===3,
  why:'B 到 C 用 2 分钟，A 到 C 用 4 分钟时，三条路线都需要 6 分钟。'
 },
 growth:{
  prompt:'让三层循环刚好比双层循环多执行 100 次基本操作。',
  hint:'比较立方体与一整层的方块数。拿走一层，剩下的数量是 n² × (n − 1)。',
  test:([n])=>work(n)[2]-work(n)[1]===100,
  why:'每层执行 5 次时，三层共 125 次，双层共 25 次。差值正好为 100。'
 }
}
