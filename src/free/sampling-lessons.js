// Source, peak, phase, low-pass filter, sample rate and bit depth.
// The references describe the principles. All numerical predictions use
// this bench's phases, clock, observation interval and quantizer convention.
const sampling=['麻省理工学院 · 奥本海姆《信号与系统》第 16 讲，采样与混叠','https://ocw.mit.edu/courses/res-6-007-signals-and-systems-spring-2011/8708ec068ebdea2c4ee2f38fad39fb83_MITRES_6_007S11_lec16.pdf']
const boundary=['斯坦福大学 ENGR 76 第 11 讲 · 临界采样时的波峰与过零点','https://web.stanford.edu/class/engr76/lectures/lecture11_slides.pdf#page=4']
const filters=['Analog Devices · Walt Kester，MT-002，奈奎斯特准则与抗混叠滤波','https://www.analog.com/media/en/training-seminars/tutorials/mt-002.pdf']
const resolution=['Analog Devices · Walt Kester，MT-001，理想模数转换器的量化误差','https://www.analog.com/media/en/training-seminars/tutorials/MT-001.pdf']
const clipping=['Analog Devices《模拟对话》第 99 期问答 · 超量程标志与数据有效性','https://www.analog.com/en/resources/analog-dialogue/raqs/raq-issue-99.html']

export const investigations=[
 {
  id:'u-sampling-rate',title:'把混叠的慢波移回原频率',
  question:'黄线每秒振荡六次，为什么穿过红点的青线只振荡两次？提高采样率能消除这个差异吗？',
  a:[6,3,0,0,0,0],b:[6,3,0,0,2,0],
  observe:'保持信号源为 6 Hz，不接低通，也不量化。先数一屏内的黄线周期，再按每秒 8 次、16 次分别采样，比较青线的周期数和样本峰峰值。',
  explain:'A 的奈奎斯特频率为 4 Hz。相邻采样间相位前进 3/4 圈，等效于倒转 1/4 圈，所以出现 |6−8| Hz 的慢波。B 的带内上限提高到 8 Hz，6 Hz 进入带内。',
  expected:'A 的等效频率为 2 Hz，B 为 6 Hz。两组样本峰峰值都是 1.6 V，只看振幅会漏掉这次混叠。',
  limit:'结论使用已知的单频源。若真实输入还含有高于 8 Hz 的干扰，当前 B 组采样率仍可能让干扰混入带内。',
  source:filters
 },
 {
  id:'u-sampling-indistinguishable',title:'不同频率留下完全相同的样本',
  question:'在相位已知的条件下，能从八个样本分辨 2 Hz 与 10 Hz 吗？',
  a:[2,3,1,0,0,0],b:[10,3,1,0,0,0],
  observe:'设初相为 30°，每秒取 8 点。分别从头播放，暂停抄下 n=0 至 3 的输出，再看后四点是否重复。切换时对照黄线的周期数。',
  explain:'两输入相差一个采样率。在第 n 个采样时刻，两个正弦的相位只差 2πn。它们在采样点之间走过的路径不同，每个采样时刻的电压却完全一致。',
  expected:'两组都显示 2 Hz，前四点约为 0.4、0.6928、−0.4、−0.6928 V，之后重复。样本峰峰值同为 1.3856 V。',
  limit:'即使延长同一等间隔记录，也无法区分这两个输入。已知输入带宽、改变采样率等额外信息才能打破本例的歧义。',
  source:sampling
 },
 {
  id:'u-sampling-direction',title:'折叠后的相位方向',
  question:'以 4 Hz 为对称中心的两个输入，带内频率相同，过零后的第一点也相同吗？',
  a:[2,3,0,0,0,0],b:[6,3,0,0,0,0],
  observe:'每秒采 8 点，两组都从正弦波的上升过零点开始。观看 n=1 和 n=3 时白圈在零线上方还是下方，再对照等效频率。',
  explain:'A 每步前进 π/2，B 每步前进 3π/2，后者等效于后退 π/2。零初相时 sin(−θ)=−sin θ。折叠频率取了绝对值，单看这个读数会丢失方向信息。',
  expected:'两组均为 2 Hz。n=1 时 A 为 0.8 V，B 为 −0.8 V。n=3 时 A 为 −0.8 V，B 为 0.8 V。',
  limit:'逐点反号依赖所选初相。若两组都从 90° 开始，正、负方向的相位增量会给出相同的余弦序列。',
  source:sampling
 },
 {
  id:'u-sampling-nyquist',title:'奈奎斯特边界上的过零与取峰',
  question:'采样率正好是信号频率两倍时，1 V 峰值的正弦波为什么可能完全消失？',
  a:[4,4,0,0,0,0],b:[4,4,4,0,0,0],
  observe:'固定 4 Hz 输入和每秒 8 次采样。A 从 0° 开始，B 改成 90°。逐点查看红点对应黄线的过零处还是极值处，再读样本峰峰值。',
  explain:'相邻样本只差半周，x[n]=A sin(πn+φ)=(−1)ⁿA sin φ。A 组每次采到零，B 组在正负峰之间交替。记录能确定 A sin φ，却不能同时分离 A 和 φ。',
  expected:'A 的样本峰峰值为 0 V，频率栏为“—”。B 的输出在 1 V 和 −1 V 间交替，峰峰值 2 V，等效频率 4 Hz。',
  limit:'全零序列无法证明源已关闭。若要对任意初相都保留单频信息，采样率应严格高于两倍信号频率。',
  source:boundary
 },
 {
  id:'u-sampling-dc',title:'同相采样产生的直流偏置',
  question:'样本峰峰值为零时，是否意味着每个样本的电压都等于零？',
  a:[8,3,1,0,0,0],b:[8,3,7,0,0,0],
  observe:'让采样时钟与 8 Hz 信号同步。依次选 30°、270° 初相，记录首点和末点的电压、等效频率与样本峰峰值，留意红点整排移动的方向。',
  explain:'相邻样本间经过整整一个周期。每次读得同一电压 0.8 sin φ，样本最大值等于最小值。峰峰值消去了直流分量，不能表示这条水平线离零点有多远。',
  expected:'两组等效频率均为 0 Hz，峰峰值均为 0 V。A 的各点都在 0.4 V，B 的各点都在 −0.8 V。',
  limit:'这里要求频率严格同步且相位稳定。稍有频差，采样相位就会逐次漂移，直流外观可能变成缓慢的振荡。',
  source:sampling
 },
 {
  id:'u-sampling-prefilter',title:'在采样之前拦住带外干扰',
  question:'希望测量 0 至 3 Hz 的信号，怎样防止 7 Hz 干扰在记录里伪装成 1 Hz？',
  a:[7,3,4,0,0,0],b:[7,3,4,1,0,0],
  observe:'只接入 7 Hz 干扰源，每秒采 8 点。先旁路低通，再接入截止频率 3 Hz 的前置低通。确认两组黄线相同，检查红点是否仍在起伏。',
  explain:'旁路时 7 Hz 与带内的 1 Hz 余弦产生同一组样本。采样后才保留 0 至 3 Hz 会连这份干扰一起保留。前置低通先将 7 Hz 成分移除，阻止它折进测量频带。',
  expected:'A 显示 1 Hz，样本峰峰值为 1.6 V。B 的黄线仍有七个周期，样本全零，峰峰值为 0 V，等效频率栏为“—”。',
  limit:'本次只注入干扰，未叠加有用信号。台上的低通为理想模型，真实滤波器要为过渡带和阻带衰减留出余量。',
  source:filters
 },
 {
  id:'u-sampling-extrema',title:'没有混叠也可能漏掉波峰',
  question:'采样率已经足够高，直接用样本的最大值减最小值，能准确读出正弦波的峰峰值吗？',
  a:[2,3,0,0,1,0],b:[2,3,0,0,2,0],
  observe:'输入 2 Hz、峰值 0.8 V 的正弦波，初相置零。分别用每秒 12 次和 16 次采样，找出最靠近第一座波峰的点，比较样本峰峰值与 1.6 V。',
  explain:'A 每个周期取六点，相位每次前进 60°，离峰顶最近的是 60° 和 120°，峰值只读到 0.8 sin 60°。B 每个周期取八点，恰好采到 90° 与 270°。',
  expected:'两组带内等效频率都是 2 Hz。A 的样本峰峰值约为 1.3856 V，低估约 13.4%。B 读到完整的 1.6 V。',
  limit:'这里用离散样本直接找极值。改变初相可使 B 也错过峰顶，已知信号模型时还可以用拟合估计振幅。',
  source:sampling
 },
 {
  id:'u-sampling-resolution',title:'增加两位能把量化误差缩小多少',
  question:'量程保持 ±1 V，量化从两位升到四位，实测最大绝对误差怎样变化？',
  a:[2,3,0,0,2,1],b:[2,3,0,0,2,3],
  observe:'保持每秒 16 次采样。数出两位时的输出电平，暂停在 n=0 和 n=2，核对样本与输出的差。切到四位，再将最大误差与半个量化间隔比较。',
  explain:'两位量化把 2 V 范围分成四档，每档以中点代表。位数增加两位，档数变为十六，档宽缩至四分之一。两次都采到分界点零电压，因此最大误差恰好达到半档。',
  expected:'A 的档宽为 0.5 V，最大绝对误差 0.25 V。B 的档宽为 0.125 V，最大绝对误差 0.0625 V。两组样本峰峰值均为 1.6 V。',
  limit:'半档界限适用于量程内的理想均匀量化。一般有限样本未必恰好命中档位边界，实测最大误差不一定等于上限。',
  source:resolution
 },
 {
  id:'u-sampling-zero-code',title:'零输入为何映到正电平',
  question:'过零采样得到一串零，接上两位量化器后，为什么红点都移到了零线上方？',
  a:[4,4,0,0,0,0],b:[4,4,0,0,0,1],
  observe:'保持临界采样和 0° 初相。A 不量化，B 只接入两位量化器。分别暂停在任意一点，核对青色样本、红色输出、输出峰峰值与误差。',
  explain:'四个等宽区间的中点为 −0.75、−0.25、0.25、0.75 V。零在中间两档的分界上，按本台约定归入 [0, 0.5) V，代表值为 0.25 V。所有样本一起上移，峰峰值不变。',
  expected:'两组的样本和输出峰峰值都为 0 V。A 逐点输出 0 V，B 逐点输出 0.25 V，最大绝对误差也变为 0.25 V。',
  limit:'偏移取决于区间中点和分界归属的约定。带零输出电平的量化器可以把零精确编码。这里的正电平也不能证明输入含有直流分量。',
  source:resolution
 },
 {
  id:'u-sampling-overload',title:'饱和后失效的半档误差界限',
  question:'信号峰值超过转换器量程后，为什么样本峰峰值继续增加而输出峰峰值不变？',
  a:[2,4,4,0,3,3],b:[2,5,4,0,3,3],
  observe:'固定四位量化、每秒 20 次采样和 90° 初相。只把源峰值从 1 V 提到 1.2 V。比较 n=0 与 n=5 的输入输出，再核对样本和输出的峰峰值。',
  explain:'四位时档宽为 0.125 V，正负两端的代表值是 ±0.9375 V。更大的输入仍落在同一端码，峰值处误差从 1−0.9375 V 增至 1.2−0.9375 V。',
  expected:'样本峰峰值从 2 V 增至 2.4 V，输出峰峰值都为 1.875 V。最大绝对误差从 0.0625 V 增至 0.2625 V，已超过半档。',
  limit:'模型按端码饱和，不模拟过载后的恢复时间。只有样本实际越过量程，才能据此判断当次转换超量程。',
  source:clipping
 }
]
