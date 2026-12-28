// Idealised acoustic models. A4 = 440 Hz and twelve equal semitones per octave.
// The same numbers drive the model, the reading, the challenge and the sound.
const steps=[0,2,4,5,7,9,11,12]
const chromatic=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']
const hz=n=>440*2**((n-69)/12)
const name=n=>chromatic[n%12]+(Math.floor(n/12)-1)
export function barTone(bar,force){
 const n=72+steps[bar-1],frequency=hz(n)
 return {frequency,base:frequency,length:.32*Math.sqrt(hz(72)/frequency),note:name(n),force}
}
export function pipeTone(pipe,mode){
 const n=60+steps[pipe-1],base=hz(n),harmonic=2*mode-1
 return {base,frequency:base*harmonic,length:343/(4*base),harmonic,note:name(n)}
}
export function stringTone(fret,tension){
 const r=2**(fret/12),base=110*Math.sqrt(tension/64),frequency=base*r
 const n=Math.round(69+12*Math.log2(frequency/440))
 return {frequency,base,length:.65/r,note:name(n),cents:Math.round(1200*Math.log2(frequency/hz(n)))}
}
export const instruments={xylophone:barTone,panpipes:pipeTone,guitar:stringTone}
