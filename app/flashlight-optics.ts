import * as THREE from 'three';

/** What a cheap reflector throws on a wall: a hot core, one uneven ring where the bulb misses the focus, and a broad
 * spill, all behind slightly dusty glass. `r` is the distance from the axis, 1 at the edge of the cone. */
export function beamProfile(u:number,v:number){
 const r=Math.hypot(u,v),r2=r*r,t=Math.atan2(v,u);
 const dust=Math.max(0,.55*Math.sin(u*7.1+1.7*Math.sin(v*5.3))+.45*Math.sin(v*11.7-u*3.9+.8));
 return (.60*Math.exp(-26*r2)+.09*Math.exp(-(((r-.43)/.07)**2))*(1+.25*Math.cos(3*t+.6))+.31*Math.exp(-1.6*r2))*(1-.06*dust);
}
/** Angular reflector profile. Distance attenuation and the outer cone still belong to the real spot light.
 * This is a linear light-transmission map, not a colour or surface texture. */
export function createFlashlightOptics(){
 const size=256,data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const value=Math.round(255*Math.min(1,beamProfile((x+.5)/size*2-1,(y+.5)/size*2-1))),offset=(y*size+x)*4;
  data[offset]=data[offset+1]=data[offset+2]=value;data[offset+3]=255;
 }
 const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat,THREE.UnsignedByteType);
 texture.name='flashlight-reflector-profile';texture.colorSpace=THREE.NoColorSpace;
 texture.minFilter=texture.magFilter=THREE.LinearFilter;
 texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;texture.generateMipmaps=false;texture.needsUpdate=true;
 return texture;
}
