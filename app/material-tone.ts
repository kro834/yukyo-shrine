import * as THREE from 'three';
import {composeFinish} from './material-finish.ts';
import {linear} from './stage-look.ts';
import type {StageId} from './stage-profile.ts';

/** Paint over the photograph: what the grain is tinted with, how much of the photograph's own colour is taken out first,
 * and how much lighter it becomes. The photographs of plaster and of timber are equally dark and equally orange (red to
 * blue 3.8 and 4.6 in linear light), so neither a lamp nor a tint alone could tell the two apart. */
export type Tone=readonly [tint:string,grey:number,lift?:number];
export const TONES:Record<StageId,Readonly<Record<string,Tone>>>={
 shrine:{plaster:['#EAE8DF',.8,1.6],wood:['#CDBFAA',.6],dark:['#8A7E70',.6],planks:['#C4B7A6',.65],rock:['#C8C0B4',.45],paper:['#E6DFCD',.35]},
 abyss:{rock:['#CCD2CE',.7,1.3],wood:['#B8AE9E',.65],dark:['#8A8278',.65],planks:['#B4AA9C',.65],plaster:['#DEE0D8',.8,1.4]},
 outer:{plaster:['#E6E6DE',.82,1.6],wood:['#B8B4AA',.72],dark:['#8A867E',.7],planks:['#B8B0A4',.7],rock:['#C8C0B4',.45],paper:['#E6DFCD',.35]},
 orchestra:{stone:['#B4B0B0',.2],wood:['#8C6A56',.45],dark:['#6E5A50',.5],planks:['#9A8270',.5],plaster:['#C8C0BC',.8,1.4]},
 circus:{wood:['#C4BEB4',.6],planks:['#B8AC9C',.6],dark:['#8E8880',.6],plaster:['#DCD8D0',.8,1.4]},
 error:{plaster:['#DAD8D4',.92,1.6],wood:['#A03C36',.7,1.35],dark:['#7C7A78',.92],planks:['#B0ACA8',.88],paper:['#DAD6CE',.8]},
 parallel:{parallelPaint:['#C0C4BC',.2],parallelTiles:['#C8CCC4',.3],parallelCarpet:['#98A08C',.8,2],parallelVelvet:['#8A4E52',.8,2.2]},
 mountain:{rock:['#C0C0BC',.6],dark:['#A8A49C',.65],wood:['#A8A49C',.65],planks:['#A8A49C',.65]},
 ultrareal:{hotelOak:['#E9D7C7',.77,2.12],parallelCeiling:['#E2E2DC',.88],parallelPaint:['#E4E2D8',.86],parallelCarpet:['#7FA698',.9,2.3],parallelVelvet:['#96504E',.85,2.4]},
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
