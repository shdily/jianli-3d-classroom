// Miniature instrument diagrams for search results. These are independent
// of the 3D renderer so opening the catalogue never creates a WebGL context.
const circle=(x,y,r)=>'M'+(x-r)+' '+y+'a'+r+' '+r+' 0 1 0 '+2*r+' 0a'+r+' '+r+' 0 1 0 '+(-2*r)+' 0'
const wheel=(x,y)=>circle(x,y,19)+circle(x,y,4)
function gear(x,n,offset=0){
 const rim=Array.from({length:n*4},(_,i)=>{
  const r=2.5*n+[-4,3,3,-4][i%4]
  const a=(Math.floor(i/4)+offset+[-.31,-.14,.14,.31][i%4])*2*Math.PI/n
  return (x+r*Math.cos(a)).toFixed(1)+' '+(91+r*Math.sin(a)).toFixed(1)
 })
 return 'M'+rim.join('L')+'Z'+circle(x,91,6)
}
const car=(x,y)=>'M'+x+' '+y+'h52v23h-52z'+circle(x+12,y+29,6)+circle(x+40,y+29,6)
const spring='l4 -8 6 16 6 -16 6 16 6 -16 4 8'
const sketches={
 trigbench:['M39 91h166l-8-6m8 6-8 6M47 134V47l-6 8m6-8 6 8M47 91q36-80 72 0t72 0','M47 91q-10-29 12-35C107 43 59 134 95 128S106 54 132 54S125 130 168 128Q193 126 191 91'],
 fractionbar:['M41 53h158v20H41zM80.5 53v20M120 53v20M159.5 53v20M41 120h158M41 113v14m39.5-14v8m39.5-8v14m39.5-14v8m39.5-8v14','M41 84h118.5v21H41zM60.75 84v21m19.75-21v21m19.75-21v21M120 84v21m19.75-21v21'],
 reflectionbench:['M33 125h174v8H33zM120 48v11m0 8v11m0 8v11m0 8v11M95 99q25-24 50 0','M45 50l75 75 75-75M82 87l-3-15m3 15-15-3m91 3 3 15m-3-15-15 3'],
 induction:['M72 48h96v86H72zM86 62h68v58H86zM39 66h21v9h39v9H60v9h39v9H60v14H39','M203 53h-24v13h-38v8h38v8h-38v8h38v8h-38v8h38v8h-38v8h38v7h24'],
 wheatstone:['M49 91l71-45 71 45-71 45zM120 46H41v13m0 65v12h79M34 84h14m-18 10h22M41 94v30m0-65v25',circle(120,91,19)+'M54 91h47m38 0h47M120 102l10-21m-18-1h5'],
 cuboids:['M61 70l59-26 59 26v43l-59 26-59-26zM61 70l59 26 59-26M120 96v43M61 91l59 26 59-26','M90.5 126V83l59-26M149.5 126V83l-59-26'],
 mixing:['M40 48v52h46V48M154 48v52h46V48M63 100v19h31M177 100v19h-31M98 91v44h44V91M112 94V53h12v41','M45 63h36v32H45zM159 76h36v19h-36zM103 106h34v24h-34zM118 68v27'],
 turntable:[circle(120,92,4)+'M35 92a85 33 0 1 1 170 0a85 33 0 1 1-170 0v12a85 33 0 0 0 170 0V92',circle(174,67,8)+'M167 70l-38 18 6-9m-6 9 12 2M163 63l-35-14 12-2m-12 2 6 9'],
 beatsbench:['M31 51h178v80H31zM41 91h158M120 58v66','M41 91q5-54 10 0t10 0q5-36 10 0t10 0q5-14 10 0t10 0q5-38 10 0t10 0q5-54 10 0t10 0q5-38 10 0t10 0q5-14 10 0t10 0q5-42 10 0t10 0'],
 hydraulic:['M44 52v81h152V71M82 52v58h39V71M44 75h38M121 90h75M63 75V55M48 55h30M159 90V67M128 67h62M137 67V47h44v20z','M50 82v44h140V97m-114-15v35h51V97M63 84v22l-6-7m6 7 6-7M159 116V98l-6 7m6-7 6 7'],
 plates:['M77 47v88h8V47zM155 47v88h8V47zM77 91H42v35h18m103-35h35v35h-18M56 69h12m-6-6v12m112-6h12','M95 63h50l-8-6m8 6-8 6M95 91h50l-8-6m8 6-8 6M95 119h50l-8-6m8 6-8 6'],
 selector:['M62 47h115v9H62zM62 126h115v9H62zM188 58v26m0 14v26M77 68l11 11m-11 0 11-11m25 0 11 11m-11 0 11-11m25 0 11 11m-11 0 11-11M77 103l11 11m-11 0 11-11m25 0 11 11m-11 0 11-11m25 0 11 11m-11 0 11-11',circle(34,91,6)+'M40 91h169l-10-7m10 7-10 7M61 91q66 0 99-31'],
 clockwork:[circle(120,91,46)+circle(120,91,4)+'M120 52v6m0 66v6M81 91h6m66 0h6M100 57l2 4m-16 10 4 2m-4 38 4-2m10 16 2-4m38 4-2-4m16-10-4-2m4-38-4 2m-10-16-2 4','M116 89l-16-10m23 9 17-20m-18 27 15 26'],
 geartrain:[gear(48,8)+gear(174,16),'M48 84V80M174 84V65'+gear(101,12,.5)],
 rheostat:['M65 96v23h110V96H65M48 120v-12h17m110 0h17v12M53 65h52m26 0h56'+Array.from({length:12},(_,i)=>'M'+(69+9*i)+' 97l4 21').join(''),
  'M105 52v22h26V52zM118 74v18m-7 -7 7 8 7 -8'+[48,192].map(x=>circle(x,65,5)+circle(x,125,5)).join('')],
 p:['M37 123L202 67M87 137h66M103 137l17 -42 17 42','M49 113l-8 -23 22 -8 8 23zM158 76l-8 -23 22 -8 8 23z'+circle(120,95,4)],
 m:['M105 126H46V61h46M148 61h46v65h-59M74 61v32h18m56 0h18V61','M112 111v30m15 -23v16M92 61h10l9 -8 18 16 9 -8h10M92 93h10l9 -8 18 16 9 -8h10'],
 h:['M31 135H209M85 130V55M175 130V55M85 55l-6 10m6 -10 6 10M85 130l-6 -10m6 10 6 -10','M39 68H85L175 117M39 117H85L175 68M39 92H195'],
 u:['M24 59v74h192V59'+car(43,98)+car(145,98),'M95 110h9'+spring+'h9M24 110h19m154 0h19M47 76h39m-9 -7 9 7 -9 7M193 76h-39m9 -7 -9 7 9 7'],
 pipes:[Array.from({length:6},(_,i)=>'M'+(49+i*25)+' 53v'+(82-9*i)+'h15v-'+(82-9*i)+'Z').join(''),'M40 66h160M40 77h160'],
 float:['M42 57v78h156V57M92 54h56v64H92zM92 69h56','M45 91q11 -7 22 0t22 0m62 0q11 -7 22 0t22 0M120 129V81m-7 8 7 -8 7 8'],
 collision:['M22 128H218'+car(41,93)+car(147,93),'M48 72h44m-9 -7 9 7 -9 7M192 72h-44m9 -7 -9 7 9 7M120 91l-8 13 15 -3 -8 14'],
 polar:[Array.from({length:3},(_,i)=>'M'+(64+i*56)+' 54a13 39 0 1 0 0 78a13 39 0 1 0 0 -78').join(''),'M26 93H214M64 72v42m49 -5 14 -32M168 109l16 -32'],
 shadow:['M40 94v38m-12 0h24M100 86v46M166 54l33 -10v86l-33 10z'+circle(40,94,8),'M50 92l132 -32M50 96l132 23M100 81v23M182 60a8 30 0 1 0 .1 0'],
 hoist:['M51 45h138M151 45v23'+wheel(151,68)+wheel(113,105)+'M113 106v19m-15 0h30v16H98z','M94 46v59a19 19 0 0 0 38 0V68a19 19 0 0 1 38 0v49m-7 -8 7 8 7 -8'],
 fringe:['M32 94h55M88 53v21m0 11v18m0 11v20M191 52v82','M88 79L191 66M88 79L191 118M88 108L191 118M88 108L191 66M201 56v6m0 10v6m0 10v9m0 10v6m0 10v6'],
 transient:['M32 50h176v87H32zM48 63v59h143M118 63v6m0 10v6m0 10v6m0 10v6','M48 118C70 76 97 68 134 68h55'+circle(87,80,4)],
 rgb:[circle(120,73,28)+circle(98,109,28)+circle(142,109,28),'M57 62l13 11M183 62l-13 11M46 102h11m126 0h11'],
 belt:[circle(73,91,30)+circle(73,91,6)+circle(170,91,16)+circle(170,91,5),'M78 56.4l95 13.8a21 21 0 0 1 0 41.6L78 125.6a35 35 0 1 1 0 -69.2zM109 75l18 3 -6 -7'],
 elastic:['M61 46h118M92 46v10m0 38v9m-13 0h26v18H79zM148 46v10m0 56v9m-13 0h26v18h-26z','M92 56l-9 4 18 6 -18 6 18 6 -18 6 18 6 -9 4M148 56l-9 5 18 9 -18 9 18 9 -18 9 18 9 -9 6'],
 pour:['M45 54v81h86V54l20 7M52 70h14m-14 16h9m-9 16h14m-14 16h9M150 95v40h48V95M97 44v48','M48 81h80M84 92h26v26H84zM151 113h45M160 70q16 18 0 18t0 -18z'],
 swing:['M38 48h164M66 48v65M157 48v81M48 113q20 6 38 0M136 129q22 6 42 0','M66 48l25 59M157 48l-33 73'+circle(91,107,9)+circle(124,121,10)],
 launch:['M35 68h42v66H35M28 135h186M94 135v-6m21 6v-6m21 6v-6m21 6v-6m21 6v-6','M76 62q58 0 116 66M80 62v60'+circle(64,62,6)+circle(80,84,4)+circle(147,87,4)+circle(192,128,5)],
 string:['M38 68v50m164-50v50M29 118h18m146 0h18M38 93h164M93 81v24m54-24v24','M38 93q27 -60 55 0t54 0t55 0M38 93q27 60 55 0t54 0t55 0'+circle(120,123,4)],
 vernier:['M34 54h172v26H34zM35 80v24l13 25h5V80M53 79v-13m12 13v-7m12 7v-7m12 7v-13m12 13v-7m12 7v-7m12 7v-13m12 13v-7m12 7v-7m12 7v-13m12 13v-7m12 7v-7','M106 54v-9h12v9M99 80h80v19h-63l-12 30h-5zM107 82v11m11-11v6m11-6v6m11-6v6m11-6v6m11-6v11M59 104h34v24H59z'],
 ramp:['M33 131h174M46 131V54l154 77M151 131q0-12 5-22M102 82l-34-17 11-22 34 17z','M120 68l46 23 -5 -11m5 11 -12 3M59 61l-3 6m18 2 -3 6m18 1 -3 6m18 1 -3 6m18 2 -3 6m18 1 -3 6m18 2 -3 6'],
 michelson:['M38 73h34v20H38zM104 46h32M179 67v32M105 98l30-30M90 133h60','M72 83h107M120 46v76M96 124v6m12-6v6m24-6v6m12-6v6M150 77l6 6 -6 6M114 66l6-6 6 6'],
 sampling:['M36 49v87M36 92h168M36 92q21 -70 42 0t42 0t42 0t42 0',[[50,61],[78,92],[106,123],[134,61],[162,92],[190,123]].map(([x,y])=>'M'+x+' 92V'+y+circle(x,y,4)).join('')]
}
const images=new Map()
export function diagram(bench){
 if(!images.has(bench)){
  const [ink,accent]=sketches[bench]
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 156">'+
   '<rect width="240" height="156" fill="#ebf5fc"/>'+
   '<g stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round" fill="none">'+
   '<path stroke="#17488d" d="'+ink+'"/><path stroke="#00877d" d="'+accent+'"/></g></svg>'
  images.set(bench,'data:image/svg+xml,'+encodeURIComponent(svg))
 }
 return images.get(bench)
}
