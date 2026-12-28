import * as THREE from 'three';
import {composeFinish} from './material-finish.ts';
import {linear} from './stage-look.ts';
import type {StageId} from './stage-profile.ts';

/** Paint over the photograph: what the grain is tinted with, how much of the photograph's own colour is taken out first,
 * and how much lighter it becomes. The photographs of plaster and of timber are equally dark and equally orange (red to
 * blue 3.8 and 4.6 in linear light), so neither a lamp nor a tint alone could tell the two apart. */
export type Tone=readonly [tint:string,grey:number,lift?:number];
export const TONES:Record<StageId,Readonly<Record<string,Tone>>>={
 shrine:{plaster:['#D6D2C6',.35],wood:['#D9D5CA',.42],dark:['#96928A',.55],planks:['#C6B9A8',.35]},
 abyss:{rock:['#C4C4C0',.45]},
 outer:{plaster:['#CFCCC4',.45],wood:['#C9C7C0',.60],dark:['#96928A',.60]},
 orchestra:{stone:['#B4B0B0',.20]},
 circus:{wood:['#B4B4B0',.50],planks:['#B0A89C',.50]},
 error:{plaster:['#D8D6D2',.85],wood:['#8C3430',.60],dark:['#8C8A88',.90],planks:['#B8B4B0',.85]},
 parallel:{parallelPaint:['#C0C4BC',.20],parallelTiles:['#C8CCC4',.30]},
 mountain:{rock:['#C0C0BC',.50],dark:['#A8A49C',.60],wood:['#A8A49C',.60]},
 ultrareal:{hotelOak:['#B8ACA0',.30],parallelCeiling:['#E0DCD4',.30]},
};
/** Rec. 709 luminance, in linear light. */
const Y='vec3(.2126,.7152,.0722)';
/** Gives a photographed surface the colour the stage's table asks for. The tone replaces `material.color`, which the
 * surface library rewrites whenever a picture arrives. False when the stage leaves this material as it is. */
export function materialTone(material:THREE.MeshStandardMaterial,stage:StageId,name:string):boolean{
 const table=TONES[stage],tone=table&&Object.hasOwn(table,name)?table[name]:undefined;if(!tone)return false;
 // A uniform rather than constants: all toned surfaces of one build share a program.
 const [tint,grey,lift=1]=tone,[r,g,b]=linear(tint),value=new THREE.Vector4(r*lift,g*lift,b*lift,grey);
 return composeFinish(material,'tone',shader=>{
  shader.uniforms.surfaceTone={value};
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <common>','#include <common>\nuniform vec4 surfaceTone;')
   .replace('#include <map_fragment>',`diffuseColor.rgb=vec3(1.0);\n#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,${Y})),surfaceTone.w)*surfaceTone.rgb;`);
 });
}
