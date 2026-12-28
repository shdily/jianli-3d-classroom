import {DataTexture,RGBAFormat,HalfFloatType,CubeUVReflectionMapping,LinearFilter,LinearSRGBColorSpace} from 'three'
import {width,height,encoded} from './studio-reflections-data.js'

// RoomEnvironment is neutral grey. Expand one channel of the prefiltered
// cube to linear HDR RGBA, without compiling PMREM shaders on each visit.
export function studioEnvironment(){
 const bytes=atob(encoded),pixels=new Uint16Array(width*height*4)
 let offset=0,value=0
 for(let i=0;i<bytes.length;i++){
  const byte=bytes.charCodeAt(i)
  let count=1
  if(byte<192)value+=byte-96
  else if(byte===255)value=bytes.charCodeAt(++i)*256+bytes.charCodeAt(++i)
  else count=byte-191
  for(let j=0;j<count;j++){
   pixels[offset++]=value<<3
   pixels[offset++]=value<<3
   pixels[offset++]=value<<3
   pixels[offset++]=0x3c00 // alpha = 1 in binary16
  }
 }
 if(offset!==pixels.length)throw Error('Incomplete studio environment')
 const map=new DataTexture(pixels,width,height,RGBAFormat,HalfFloatType)
 map.mapping=CubeUVReflectionMapping
 map.minFilter=map.magFilter=LinearFilter
 map.colorSpace=LinearSRGBColorSpace
 map.needsUpdate=true
 return map
}
