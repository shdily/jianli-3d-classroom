// Serial workers avoid overlapping WebGL contexts while switching suites.
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const quick=['entry','mechanisms','levels','browser','labs','classroom']
const full=process.argv.includes('--full')
const run=args=>{
 console.log('▶ '+args.join(' '))
 const result=spawnSync(process.execPath,args,{stdio:'inherit'})
 if(result.error)throw result.error
 if(result.status!==0)process.exit(result.status||1)
}
const tests=fs.readdirSync('tests').filter(f=>f.endsWith('.mjs')).map(f=>f.slice(0,-4))
const selected=full?[...tests.filter(f=>!quick.includes(f)&&f!=='pack').sort(),...quick,'pack']:quick
run(['scripts/check.mjs',...(full?['--strict']:[])])
if(full){
 run(['scripts/parts.mjs','--strict'])
 run(['scripts/coverage.mjs','--strict'])
}
run(['scripts/build.mjs'])
for(const test of selected)run(['tests/'+test+'.mjs'])
console.log('全部通过 · '+selected.length+' 个独立测试脚本')
