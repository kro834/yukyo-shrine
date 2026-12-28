import * as THREE from 'three';
import {composeFinish} from './material-finish.ts';

/** `userData.surface` of a material. `lampGain` 0 keeps a shining thing from being taken for a lamp. */
export type SurfaceData={lampGain?:number};
const gains=new WeakMap<THREE.Material,{value:number}>();
export const LAMP_TAG=`#include <opaque_fragment>
#ifdef OPAQUE
 gl_FragColor.a=1.0+surfaceLampGain*smoothstep(.15,.60,max(totalEmissiveRadiance.r,max(totalEmissiveRadiance.g,totalEmissiveRadiance.b)));
#endif`;
/** Tells the glow which pixels are lamps: opaque surfaces have no use for alpha, so they carry it there as 1..2. Without
 * the tag white furniture under a lamp glows as much as the lamp. Calling it again only changes the gain. */
export function surfaceTag(material:THREE.MeshStandardMaterial,lampGain?:number):boolean{
 const data=material.userData.surface as SurfaceData|undefined,wanted=lampGain??data?.lampGain??1,gain=Number.isFinite(wanted)?Math.min(1,Math.max(0,wanted)):1;
 material.userData.surface={...data,lampGain:gain};
 let uniform=gains.get(material);if(uniform)uniform.value=gain;else gains.set(material,uniform={value:gain});
 return composeFinish(material,'tag',shader=>{
  shader.uniforms.surfaceLampGain=uniform;
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float surfaceLampGain;').replace('#include <opaque_fragment>',LAMP_TAG);
 });
}
/** Light laid over the picture adds its alpha to what lies beneath, so three's own additive blending would mark a whole
 * sheet of faint glow as a lamp, down to its black corners. This keeps the colours as they are and leaves the tag alone.
 * Whoever wants a flame to count as a lamp blends by hand. True when the material was changed. */
export function sparesTag(material:THREE.Material):boolean{
 if(material.blending!==THREE.AdditiveBlending)return false;
 material.blending=THREE.CustomBlending;material.blendEquation=THREE.AddEquation;material.blendSrc=material.premultipliedAlpha?THREE.OneFactor:THREE.SrcAlphaFactor;material.blendDst=THREE.OneFactor;
 material.blendSrcAlpha=THREE.ZeroFactor;material.blendDstAlpha=THREE.OneFactor;return true;
}
