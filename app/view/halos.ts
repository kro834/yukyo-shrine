import * as THREE from 'three';
import type {LampFieldUniforms} from '../lamp-field-finish.ts';
import {lampHaloFinish} from '../lamp-finish.ts';
import type {GraphicsQuality} from '../preferences.ts';

/** A soft round glow in the colour of a flame. */
export function lampGlow(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const ctx=canvas.getContext('2d')!,fall=ctx.createRadialGradient(32,32,0,32,32,32);
  fall.addColorStop(0,'rgba(255,178,78,.36)');fall.addColorStop(.3,'rgba(255,112,31,.10)');fall.addColorStop(1,'rgba(255,100,20,0)');ctx.fillStyle=fall;ctx.fillRect(0,0,64,64);
  return new THREE.CanvasTexture(canvas);
}
/** Stands in for the glow of the lens where a device cannot draw in high range: one sprite in front of every paper shade,
 * which breathes and dies with its lamp. */
export function lampHalos(scene:THREE.Scene,shades:readonly THREE.Vector3[],glow:THREE.Texture,uniforms:LampFieldUniforms,groundLayer:number|null){
  const material=new THREE.PointsMaterial({map:glow,color:'#ffffff',size:1.1,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}),geometry=new THREE.BufferGeometry().setFromPoints([...shades]);
  lampHaloFinish(material,uniforms,groundLayer);scene.add(new THREE.Points(geometry,material));
  return {configure(quality:GraphicsQuality){material.opacity=quality==='low'?.26:.12;},dispose(){geometry.dispose();material.dispose();}};
}
