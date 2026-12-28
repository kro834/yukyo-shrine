import * as THREE from 'three';
import {composeFinish} from '../material-finish.ts';

/** Per-figure values that change while it lives. */
export type FigureUniforms={presence:{value:number};ember:{value:number}};
const chunk=(name:'normal_fragment_maps',from:string,to:string)=>{const text=THREE.ShaderChunk[name];if(!text.includes(from))throw new Error('three '+name+' changed');return text.replace(from,to);};
/** One material for a whole figure: cloth, skin, lacquer, hair, straw, wood and metal are told apart by vertex values that
 * `Sculpt` bakes (see `Stuff`). The photographed linen maps only show where a surface is woven. */
export function figureFinish(material:THREE.MeshStandardMaterial,uniforms:FigureUniforms){
 composeFinish(material,'figure-v2',shader=>{
  shader.uniforms.figurePresence=uniforms.presence;shader.uniforms.figureEmber=uniforms.ember;
  shader.vertexShader='attribute vec4 tone;\nattribute vec4 trait;\nvarying vec4 vTone;\nvarying vec4 vTrait;\nvarying vec3 vRest;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTone=tone;vTrait=trait;vRest=position;');
  shader.fragmentShader=`varying vec4 vTone;
varying vec4 vTrait;
varying vec3 vRest;
uniform float figurePresence;
uniform float figureEmber;
vec3 figureDent(vec3 at,vec3 n,float h){vec3 a=dFdx(at),b=dFdy(at),r=cross(b,n),t=cross(n,a);float d=dot(a,r);return normalize(abs(d)*n-sign(d)*(dFdx(h)*r+dFdy(h)*t));}
float figureHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float figureNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
 return mix(mix(mix(figureHash(i),figureHash(i+vec3(1,0,0)),f.x),mix(figureHash(i+vec3(0,1,0)),figureHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(figureHash(i+vec3(0,0,1)),figureHash(i+vec3(1,0,1)),f.x),mix(figureHash(i+vec3(0,1,1)),figureHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
`+shader.fragmentShader
   .replace('#include <map_fragment>',`
 if(figurePresence<1.0){
  // What is white about a being is the last to come and the first to go.
  float figureLate=smoothstep(.22,.42,dot(vTone.rgb*vTone.rgb,vec3(.2126,.7152,.0722))),figureHere=max(0.0,mix(figurePresence,(figurePresence-.45)/.55,figureLate));
  if(figureNoise(vRest*vec3(19.0,6.5,19.0))*.72+figureNoise(vRest*61.0)*.28>=figureHere*1.12)discard;
 }
 float figurePixel=length(fwidth(vRest)),figureGrain=vTrait.w,figureCrack=0.0,figureStreak=0.0;
 diffuseColor.rgb*=vTone.rgb*vTone.rgb;
 #ifdef USE_MAP
  // The linen photograph supplies weave and stains around its own mean, never the colour of the cloth.
  diffuseColor.rgb*=mix(1.0,dot(texture2D(map,vMapUv).rgb,vec3(.30,.59,.11))*2.15,vTrait.z*.85);
 #endif
 if(figureGrain>.02&&figurePixel<.02){
  float near=1.0-smoothstep(.004,.02,figurePixel);
  figureStreak=(figureNoise(vRest*vec3(150.0,17.0,150.0))-.5)*near;
  float web=abs(figureNoise(vRest*vec3(27.0,19.0,27.0)+figureNoise(vRest*61.0)*.5)-.5),fine=abs(figureNoise(vRest*vec3(74.0,52.0,74.0)+7.3)-.5);
  figureCrack=near*smoothstep(.45,.8,figureGrain)*max(1.0-smoothstep(.0,.018+figurePixel*3.0,web),.55*(1.0-smoothstep(.0,.028+figurePixel*7.0,fine)));
  diffuseColor.rgb*=(1.0+figureStreak*.75*figureGrain)*(1.0-.62*figureCrack);
 }`)
   .replace('#include <roughnessmap_fragment>',`float roughnessFactor=vTrait.x;
 #ifdef USE_ROUGHNESSMAP
  roughnessFactor*=mix(1.0,texture2D(roughnessMap,vRoughnessMapUv).g*1.15,vTrait.z);
 #endif
 roughnessFactor=clamp(roughnessFactor+figureStreak*.35*figureGrain+figureCrack*.4,.05,1.0);`)
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=min(1.0,vTrait.y*2.0),figureHeat=clamp(vTrait.y*2.0-1.0,0.0,1.0);\n if(figureHeat>0.0)metalnessFactor=0.0;')
   .replace('#include <normal_fragment_maps>',chunk('normal_fragment_maps','mapN.xy *= normalScale;','mapN.xy *= normalScale*vTrait.z;')+`
 // Creases a hand's breadth apart for cloth, and the lips of cracks for lacquer and wood.
 if(figurePixel<.03){float crease=abs(figureNoise(vRest*vec3(13.0,7.0,13.0)+figureNoise(vRest*5.0)*2.0)-.5)*2.0+.35*figureNoise(vRest*vec3(41.0,29.0,41.0));normal=figureDent(-vViewPosition,normal,vTrait.z*(crease*.0085)*(1.0-smoothstep(.008,.03,figurePixel))-figureCrack*.0007*(1.0-smoothstep(.0007,.0016,figurePixel)));}
 // Loose fibres catch light at grazing angles, which is what separates dark cloth from the dark behind it.
 float figureGraze=1.0-saturate(abs(dot(normal,normalize(vViewPosition))));
 diffuseColor.rgb*=1.0+vTrait.z*1.5*figureGraze*figureGraze*figureGraze;
 #ifdef DOUBLE_SIDED
  diffuseColor.rgb*=gl_FrontFacing?1.0:.30;
 #endif
 // Baked occlusion also silences reflections, so sockets and hood interiors stay truly black.
 float figureOpen=vTone.a;diffuseColor.rgb*=figureOpen;`)
   .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n material.specularColor*=figureOpen*figureOpen;material.specularColorBlended*=figureOpen*figureOpen;material.specularF90*=figureOpen;')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(1.0,.16,.03)*figureHeat*figureHeat*figureEmber*vTone.a;');
 });
}
/** The material of one figure. Copies made for other figures share its program. */
export function figureMaterial(){
 const uniforms:FigureUniforms={presence:{value:1},ember:{value:.35}},material=new THREE.MeshStandardMaterial({name:'figure',color:'#ffffff',roughness:1,metalness:0,side:THREE.DoubleSide});
 material.shadowSide=THREE.BackSide;figureFinish(material,uniforms);return {material,uniforms};
}
