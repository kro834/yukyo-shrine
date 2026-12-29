import type {MeshStandardMaterial} from 'three';
import {EDGE_SPAN} from './static-batch.ts';
import {composeFinish} from './material-finish.ts';

/** What an exposed arris looks like once decades of hands, feet and damp have been at it. */
export type EdgeWear={radius:number;tone:readonly [number,number,number];amount:number;rough:number};
const TIMBER:EdgeWear={radius:.007,tone:[1.34,1.25,1.14],amount:.55,rough:-.10};
export const EDGE_WEAR:Record<string,EdgeWear>={
 wood:TIMBER,dark:TIMBER,planks:{...TIMBER,radius:.003,amount:.35},hotelOak:TIMBER,circusDark:TIMBER,
 red:{radius:.008,tone:[1.9,2.1,2.0],amount:.7,rough:.16},
 concrete:{radius:.012,tone:[1.22,1.22,1.2],amount:.5,rough:.04},concreteWall:{radius:.012,tone:[1.18,1.18,1.16],amount:.45,rough:.04},stone:{radius:.012,tone:[1.25,1.25,1.25],amount:.5,rough:.12},
 plaster:{radius:.006,tone:[.8,.78,.74],amount:.4,rough:0},paper:{radius:.004,tone:[.82,.78,.7],amount:.4,rough:0},
 steel:{radius:.005,tone:[1.9,1.85,1.8],amount:.6,rough:-.12},rust:{radius:.005,tone:[.7,.62,.58],amount:.6,rough:.05},gold:{radius:.004,tone:[1.3,1.25,1.15],amount:.5,rough:-.08},
};
const PLAIN_WEAR:EdgeWear={radius:.005,tone:[1.1,1.1,1.1],amount:.25,rough:0};
const glsl=(v:number)=>v.toFixed(4);

/** Rounded arrises, worn corners and the dark joints between boards, resolved per pixel from the outline that
 * StaticBatch writes. It replaces bevel geometry (96 vertices a beam, 20 a floorboard) and is gone before it is thinner than
 * a pixel: a worn arris that is only hit now and then is a row of white dashes along every beam. Meshes without the attribute read zero and are left alone. */
export function edgeFinish(material:MeshStandardMaterial){
 const known=EDGE_WEAR[material.name],wear=known??PLAIN_WEAR;
 composeFinish(material,'edge-v2-'+(known?material.name:'plain'),shader=>{
  shader.vertexShader='attribute vec4 aEdge;\nattribute vec4 aBox;\n#define PIECE_MARK aBox.w\nvarying vec4 vEdge;\nflat varying vec3 vBox;\nvarying vec3 vBoxWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvEdge=aEdge;vBox=floor(aBox.xyz*255.0+.5);vBoxWorld=transformed;');
  shader.fragmentShader=`varying vec4 vEdge;
flat varying vec3 vBox;
varying vec3 vBoxWorld;
float boxHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float boxNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(boxHash(i),boxHash(i+vec2(1.0,0.0)),f.x),mix(boxHash(i+vec2(0.0,1.0)),boxHash(i+vec2(1.0)),f.x),f.y);}
`+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float boxRough=0.0;vec2 boxBend=vec2(0.0);
   if(vBox.x>.5){
    vec2 boxAt=vEdge.xy*${glsl(EDGE_SPAN)},boxHalf=vEdge.zw*${glsl(EDGE_SPAN)},boxPixel=max(fwidth(boxAt),vec2(1e-5)),boxGap=max(boxHalf-abs(boxAt),vec2(0.0));
    float boxSeed=vBox.z/255.0;
    // Every piece of joinery has its own tone, so a wall no longer reads as one printed sheet.
    diffuseColor.rgb*=.93+.14*boxSeed;boxRough+=.10*(boxSeed-.5);
    if(vBox.x>1.5){
     vec2 width=max(vec2(.0016),boxPixel*.6),line=(1.0-smoothstep(width-.5*boxPixel,width+.5*boxPixel,boxGap))*(.0016/width);
     float joint=max(line.x,line.y),shade=1.0-smoothstep(0.0,.012,min(boxGap.x,boxGap.y));
     diffuseColor.rgb*=(1.0-.86*joint)*(1.0-.16*shade*shade*(1.0-smoothstep(.004,.02,max(boxPixel.x,boxPixel.y))));boxRough+=.3*joint;
    }else{
     float radius=min(${glsl(wear.radius)},.22*min(boxHalf.x,boxHalf.y));
     vec2 near=clamp(1.0-boxGap/radius,0.0,1.0)*(1.0-smoothstep(vec2(.35),vec2(1.0),boxPixel/radius));
     boxBend=near*near*sign(boxAt);
     vec2 along=vBoxWorld.xz*7.0+vBoxWorld.y*vec2(5.3,6.1);
     float scuff=boxNoise(along)*.65+boxNoise(along*4.7)*.35,reach=1.0-smoothstep(0.0,radius*(1.2+2.6*scuff),min(boxGap.x,boxGap.y)),footprint=1.0-smoothstep(.45,1.5,max(boxPixel.x,boxPixel.y)/radius);
     float worn=reach*smoothstep(.38,.72,scuff)*footprint*${glsl(wear.amount)};
     diffuseColor.rgb*=mix(vec3(1.0),vec3(${wear.tone.map(glsl).join(',')}),worn);boxRough+=${glsl(wear.rough)}*worn;
    }
   }`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+boxRough,.06,1.0);')
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   if(boxBend.x!=0.0||boxBend.y!=0.0){vec3 boxA=vBox.y<.5?viewMatrix[1].xyz:viewMatrix[0].xyz,boxC=vBox.y>1.5?viewMatrix[1].xyz:viewMatrix[2].xyz;normal=normalize(normal+(boxA*boxBend.x+boxC*boxBend.y)*.95);}`);
 });
}
