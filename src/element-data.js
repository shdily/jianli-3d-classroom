// Element symbols and international names keyed by Z, checked against the
// IUPAC Commission on Isotopic Abundances and Atomic Weights, 2024 table.
// https://ciaaw.org/atomic-weights.htm
// https://www.nist.gov/pml/periodic-table-elements
// The two detached rows keep their period. A bridge between groups 2 and 4
// does not assign fifteen elements to group 3 or decide its membership.
const rows=`
 H 氢 hydrogen
 He 氦 helium
 Li 锂 lithium
 Be 铍 beryllium
 B 硼 boron
 C 碳 carbon
 N 氮 nitrogen
 O 氧 oxygen
 F 氟 fluorine
 Ne 氖 neon
 Na 钠 sodium
 Mg 镁 magnesium
 Al 铝 aluminium
 Si 硅 silicon
 P 磷 phosphorus
 S 硫 sulfur
 Cl 氯 chlorine
 Ar 氩 argon
 K 钾 potassium
 Ca 钙 calcium
 Sc 钪 scandium
 Ti 钛 titanium
 V 钒 vanadium
 Cr 铬 chromium
 Mn 锰 manganese
 Fe 铁 iron
 Co 钴 cobalt
 Ni 镍 nickel
 Cu 铜 copper
 Zn 锌 zinc
 Ga 镓 gallium
 Ge 锗 germanium
 As 砷 arsenic
 Se 硒 selenium
 Br 溴 bromine
 Kr 氪 krypton
 Rb 铷 rubidium
 Sr 锶 strontium
 Y 钇 yttrium
 Zr 锆 zirconium
 Nb 铌 niobium
 Mo 钼 molybdenum
 Tc 锝 technetium
 Ru 钌 ruthenium
 Rh 铑 rhodium
 Pd 钯 palladium
 Ag 银 silver
 Cd 镉 cadmium
 In 铟 indium
 Sn 锡 tin
 Sb 锑 antimony
 Te 碲 tellurium
 I 碘 iodine
 Xe 氙 xenon
 Cs 铯 caesium
 Ba 钡 barium
 La 镧 lanthanum
 Ce 铈 cerium
 Pr 镨 praseodymium
 Nd 钕 neodymium
 Pm 钷 promethium
 Sm 钐 samarium
 Eu 铕 europium
 Gd 钆 gadolinium
 Tb 铽 terbium
 Dy 镝 dysprosium
 Ho 钬 holmium
 Er 铒 erbium
 Tm 铥 thulium
 Yb 镱 ytterbium
 Lu 镥 lutetium
 Hf 铪 hafnium
 Ta 钽 tantalum
 W 钨 tungsten
 Re 铼 rhenium
 Os 锇 osmium
 Ir 铱 iridium
 Pt 铂 platinum
 Au 金 gold
 Hg 汞 mercury
 Tl 铊 thallium
 Pb 铅 lead
 Bi 铋 bismuth
 Po 钋 polonium
 At 砹 astatine
 Rn 氡 radon
 Fr 钫 francium
 Ra 镭 radium
 Ac 锕 actinium
 Th 钍 thorium
 Pa 镤 protactinium
 U 铀 uranium
 Np 镎 neptunium
 Pu 钚 plutonium
 Am 镅 americium
 Cm 锔 curium
 Bk 锫 berkelium
 Cf 锎 californium
 Es 锿 einsteinium
 Fm 镄 fermium
 Md 钔 mendelevium
 No 锘 nobelium
 Lr 铹 lawrencium
 Rf 𬬻 rutherfordium
 Db 𬭊 dubnium
 Sg 𬭳 seaborgium
 Bh 𬭛 bohrium
 Hs 𬭶 hassium
 Mt 鿏 meitnerium
 Ds 𫟼 darmstadtium
 Rg 𬬭 roentgenium
 Cn 鿔 copernicium
 Nh 鿭 nihonium
 Fl 𫓧 flerovium
 Mc 镆 moscovium
 Lv 𫟷 livermorium
 Ts 鿬 tennessine
 Og 鿫 oganesson
`.trim().split('\n')
export const periodEnds=[2,10,18,36,54,86,118]
export const elements=rows.map((row,i)=>{
 const [symbol,zh,name]=row.trim().split(' ')
 const z=i+1,period=periodEnds.findIndex(end=>z<=end)+1
 const inPeriod=z-(periodEnds[period-2]||0)
 const series=period>=6&&inPeriod>=3&&inPeriod<=17?(period===6?'镧系':'锕系'):''
 const group=series?null:inPeriod===1||inPeriod===2&&period>1?inPeriod:18-(periodEnds[period-1]-z)
 return Object.freeze({z,symbol,zh,name,period,inPeriod,group,series})
})
export const element=z=>elements[z-1]
export const sameFamily=(a,b)=>a.series?a.series===b.series:a.group===b.group

// NIST ASD 5.12, H I … Ca I, first ionization energies (eV).
// Keep source precision for all comparisons. The parenthesized H value in
// ASD is theoretical. Digits in the UI are rounded for display only.
export const firstIE=[
 13.598434599702, 24.587389011, 5.391714996, 9.322699, 8.298019,
 11.260288, 14.53413, 13.618055, 17.42282, 21.564541,
 5.13907696, 7.646236, 5.985769, 8.15168, 10.486686,
 10.3600167, 12.967633, 15.7596119, 4.34066373, 6.113154921
]
export const nistASD=['NIST 原子光谱数据库 5.12 · 中性原子基态与电离能（eV）','https://physics.nist.gov/cgi-bin/ASD/ie.pl?at_num_out=on&e_out=0&el_name_out=on&format=0&level_out=on&order=0&shells_out=on&sp_name_out=on&spectra=H-Ds+I&submit=Retrieve+Data&units=1']
export const periodicity=['OpenStax · Chemistry 2e §6.5 等电子粒子及电离能的周期性','https://openstax.org/books/chemistry-2e/pages/6-5-periodic-variations-in-element-properties']

// Restrict the Aufbau and Hund diagrams to the specified examples. Do not
// extrapolate this ordering to arbitrary ions or the transition elements.
export const subshells=['1s','2s','2p','3s','3p','4s']
export function occupation(n){
 if(!Number.isInteger(n)||n<1||n>20)throw RangeError('只支持选定的 1 到 20 电子体系')
 let left=n
 const shells=[0,0,0,0]
 const orbitals=subshells.map(label=>{
  const layer=Number(label[0]),width=label.endsWith('s')?1:3
  const occupied=Math.min(2*width,left)
  left-=occupied
  shells[layer-1]+=occupied
  const slots=Array.from({length:width},(_,j)=>Number(j<occupied)+Number(j+width<occupied))
  return {label,layer,occupied,slots}
 })
 const unpaired=orbitals.flatMap(o=>o.slots).filter(v=>v===1).length
 return {shells,orbitals,unpaired}
}

const ions=[[9,-1],[11,1],[12,2],[13,3],[17,-1],[19,1],[20,2],[3,1]]
function species(z,charge){
 const a=element(z),n=z-charge
 const sign=charge>0?'⁺':charge<0?'⁻':''
 const notation=a.symbol+(['','','²','³'][Math.abs(charge)])+sign
 return {...a,charge,n,notation,...occupation(n)}
}
export const particles=[...elements.slice(0,20).map(a=>species(a.z,0)),...ions.map(([z,q])=>species(z,q))]
export const countWithin=energy=>firstIE.filter(v=>v<=energy).length

