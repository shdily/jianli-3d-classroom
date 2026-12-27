# 见理 3D · 互动课堂

见理 3D 是一个持续扩展的**开源三维互动学习平台**。从分子的空间结构到行星的运行轨迹，你可以在浏览器里转动模型、改变条件、对照读数，亲手验证自己的猜想。

学生可以离线探索，教师可以跨学科编排课单，开发者可以用 Three.js 构建新的模型与实验。

开发快照 **0.2.0-dev.1** 已接入 218 节课、26 项定量实验和 7 个工程拆件台。进入「知识目录」按年级、专题、器材或公式检索。课程和模型由 AI 辅助生成，可能不准确。可在具体内容旁提交纠错，独立离线版会导出含所附证明的文件。见[换机接续记录](docs/开发进度.md)和[学科覆盖范围](docs/学科覆盖与教材映射.md)。

**[下载开发快照](https://github.com/shdily/jianli-3d-classroom/raw/main/downloads/jianli-3d-classroom-0.2.0-dev.1.zip)**　·　**[下载上一版离线课堂包](https://github.com/shdily/jianli-3d-classroom/raw/main/downloads/jianli-3d-classroom-0.1.0.zip)**　·　[浏览课程与参考资料](docs/核对索引.md)　·　[教学示例与课单](examples/使用示例.md)　·　[参与开发](docs/开发与审校.md)

<p align="center">
  <img src="art/show-watch.webp" width="680" alt="机械腕表机芯，透过表盘可以看到指针、齿轮、摆轮与游丝">
</p>

## 分针转一圈，时针为什么只走一大格？

在「工程实验室」打开[机械腕表机芯](src/horology-models.js)，切到「传动」视图。从分针下方的金色齿轮出发，沿着轮系找到时针。每经过一次外啮合，转动方向就会改变。

进入「互动讲解」，让分针走完一圈，记下时针转过的角度。现在增加跨轮的齿数，其他条件保持不变。时针还会走到原来那条刻度线吗？

## 从剖面看结构，从运动看原理

在首页选择模型，进入拆件台，试着转动整机、移出零件，再把它装回原位。切换到互动讲解，可以改变条件、比较读数。点击下方的模型名称可查看对应的建模源码。

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="art/show-turbofan.webp" alt="涡扇发动机剖面中的风扇、压气机、燃烧室和涡轮">
      <br><strong><a href="src/propulsion-models.js">涡扇发动机</a> · 空气都经过燃烧室吗？</strong>
      <br>切到气流视图，从风扇向后追踪，找出绕过核心机的那股空气。
    </td>
    <td width="50%" valign="top">
      <img src="art/show-drone.webp" alt="四旋翼科考无人机的旋翼、桨毂和机载相机">
      <br><strong><a href="src/aerial-models.js">四旋翼无人机</a> · 机身为什么不会跟着转？</strong>
      <br>从上方比较相邻旋翼的转向。进入偏航课，试着让两组反扭矩恰好抵消。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="art/show-piston.webp" alt="直列四缸发动机剖面，活塞通过连杆连接曲轴">
      <br><strong><a href="src/motor-models.js">直列四缸发动机</a> · 直线运动怎样变成旋转？</strong>
      <br>选「单缸剖视」，慢慢拖动曲轴转角。盯住同一根连杆的两端，比较它们的轨迹。
    </td>
    <td width="50%" valign="top">
      <img src="art/show-edrive.webp" alt="汽车电驱总成的定子绕组、转子、减速齿轮和输出轴">
      <br><strong><a href="src/drive-models.js">汽车电驱总成</a> · 转得慢，转矩就更大吗？</strong>
      <br>沿电机轴找到减速齿轮。保持电机转速不变，比较不同减速比下的输出转速与转矩。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="art/show-submarine.webp" alt="深海载人潜水器的球形耐压舱、机械臂和双推进器">
      <br><strong><a href="src/abyss-models.js">深海潜水器</a> · 谁在承受水压？</strong>
      <br>移开外罩，找到乘员所在的球形耐压舱。增加下潜深度，比较舱内外的压差。
    </td>
    <td width="50%" valign="top">
      <img src="art/show-station.webp" alt="环形空间站的旋转居住环、中央轴舱与太阳翼">
      <br><strong><a href="src/orbital-models.js">环形空间站</a> · 脚下的支撑感从哪里来？</strong>
      <br>从中央轴舱找到居住环。保持半径不变，把转速加倍，看看向心加速度变为原来的几倍。
    </td>
  </tr>
</table>

[查看拆件索引](docs/拆件索引.md)　·　[了解三维场景如何渲染](src/museum.js)　·　[查看零件选择与拆装逻辑](src/parts.js)

## 把同一种观察方法带到不同学科

<p align="center">
  <img src="art/subject-math.webp" width="24%" alt="圆规、量角器与几何体">
  <img src="art/subject-chemistry-alt.webp" width="24%" alt="晶体结构和装有不同溶液的试管">
  <img src="art/subject-biology-alt.webp" width="24%" alt="蝴蝶与花朵">
  <img src="art/subject-earth.webp" width="24%" alt="地球、卫星与轨道">
</p>

- **移动切面**　把切开球体的平面逐渐移向球心。截面圆什么时候最大？试着在模型里找出推导公式所需的直角三角形。
- **比较结构**　金刚石和石墨都由碳原子构成。转动模型，数一数中心原子直接连接的邻居，看看它们是否在同一平面上。
- **追踪路径**　从花药出发，跟着花粉找到柱头。花粉如果只落在花瓣上，算完成传粉了吗？
- **对照时间**　行星经过近点和远点时，在相同时间里走过的弧长不同。它与恒星的连线扫过的面积呢？

新问题可以发展成新的模型、实验或跨学科课单。欢迎从[设计说明](docs/设计说明.md)了解一节课如何从提出问题走到验证与解释。

## 在课堂里使用

完整解压顶部的离线课堂包，保留同级的 `assets` 和 `art` 文件夹，用支持 WebGL 2 的浏览器打开 `index.html`。无需注册或部署服务器。GitHub 的 **Code → Download ZIP** 提供项目源码。

1. **备课**　导入[「转动的秘密」课单](examples/转动的秘密·课单.json)，把圆、正弦曲线、齿轮、发动机和空间站串成一条探索路线。
2. **发出任务**　在「课堂任务」中选择「打开任务或复核报告」，导入[摩天轮任务](examples/摩天轮上的正弦曲线·任务.json)。让学生先画出高度随时间变化的曲线，再拖动座舱核对。
3. **复核报告**　学生导出观察报告，教师在本机批量导入，复核参数和答案，阅读学生对现象的解释。

课单、笔记和学习记录保存在当前浏览器。换设备或清除数据前请导出需要的内容。分享报告建议使用代号。外部参考链接需要联网，语音朗读取决于设备支持。

## 从源码运行

使用 Node.js 18.17 或更高版本和 npm。第一次安装依赖需要联网或本机缓存。构建使用 Webpack 和 esbuild，三维场景由 Three.js 绘制。

```sh
git clone https://github.com/shdily/jianli-3d-classroom.git
cd jianli-3d-classroom
npm ci
npm run build
```

打开 `dist/index.html` 即可。若浏览器限制本地文件，可在项目根目录用 Python 3 启动静态服务。

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

打开[首页](http://127.0.0.1:8080/)、[摩天轮](http://127.0.0.1:8080/lesson.html#sine)或[发动机拆件台](http://127.0.0.1:8080/lab.html#piston)。静态部署时复制整个 `dist/` 目录的内容，运行时无需第三方 CDN。

| 命令 | 用途 |
| --- | --- |
| `npm run check` | 检查课程注册、参数组合、讲解、挑战与资料字段 |
| `npm test` | 重新构建，在离线浏览器中检查课程、拆件台和课堂任务 |
| `npm run test:all` | 增加各学科模型、档案一致性和打包范围检查 |
| `npm run pack:local` | 将已有构建和公开源码分别打成 ZIP，详见[本地打包](docs/本地打包.md) |

浏览器测试和封面渲染需要本机安装 Google Chrome。可通过 `CHROME_CHANNEL` 指定 Playwright 支持的其他已安装通道。

## 参与项目

欢迎在 [Issues](https://github.com/shdily/jianli-3d-classroom/issues) 提交纠错、实验想法或兼容性问题。请写明课程名或课号、操作步骤、参数、实际结果与预期结果。涉及学科内容时请附依据。截图和报告请先去掉学生个人信息。

想贡献代码或课程，可以从[设计说明](docs/设计说明.md)、[开发与审校](docs/开发与审校.md)和[课程档案](docs/课程档案.json)开始。

这是教学试用版。模型比例、动画速度和拆件距离可能为演示做过调整，不可作为制造、操作或维修依据。自动检查覆盖软件行为，学科内容仍需教师复核。

## 许可

原创前端代码、课程与自制图像采用 [MIT 许可](LICENSE)。外部教材、论文和网站内容保留原有权利。构建产物中的 `THIRD-PARTY.txt` 收录 Three.js、Lucide 和 Webpack 的许可说明。`package.json` 中的 `private` 用于防止误发到 npm。
