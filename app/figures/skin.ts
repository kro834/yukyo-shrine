import * as THREE from 'three';
import {composeFinish} from '../material-finish.ts';

/** Per-figure values that change while it lives. */
export type FigureUniforms={presence:{value:number};ember:{value:number};shed:{value:number};/** 0 leaves out the finest relief, for slow devices. */fine:{value:number}};
/** Value noise. Every call costs eight hashes: a picture filled by one body asks for two of them at a cloth, three at lacquer or
 * wood, and one less without `fine`. */
const NOISE=`float figureHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float figureNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
 return mix(mix(mix(figureHash(i),figureHash(i+vec3(1,0,0)),f.x),mix(figureHash(i+vec3(0,1,0)),figureHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(figureHash(i+vec3(0,0,1)),figureHash(i+vec3(1,0,1)),f.x),mix(figureHash(i+vec3(0,1,1)),figureHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
/** What is white about a being is the first to come and the last to go. */
const DISSOLVE=`
 if(figurePresence<1.0){
  float figureDark=1.0-smoothstep(.22,.42,dot(vTone.rgb*vTone.rgb,vec3(.2126,.7152,.0722))),figureHere=max(0.0,mix(figurePresence/.45,(figurePresence-.45)/.55,figureDark));
  if(figureNoise(vRest*vec3(19.0,6.5,19.0))*.72+figureNoise(vRest*61.0)*.28>=figureHere*1.12)discard;
 }`;
/** Slips of paper: x-100 is the share of shedding at which this one lets go. It drops back and down and is gone, in the upright
 * space of the figure, whichever way the bone it was pasted to is turned. */
const SHED=`
if(uv.x>99.5){float loose=clamp((figureShed-floor(uv.x-100.0)/63.0)*51.0,0.0,1.0);transformed+=vec3(0.0,-.25*loose*loose,-.50*loose);if(loose>=1.0)transformed=vec3(0.0,1.3,0.0);}`;
/** Values of a vertex. Between the samples of an edge pixel they may not run on beyond the triangle: `centroid`. */
const VALUES='centroid varying vec4 vTone;\nvarying vec3 vRest;\n';
const chunk=(name:'normal_fragment_maps',from:string,to:string)=>{const text=THREE.ShaderChunk[name];if(!text.includes(from))throw new Error('three '+name+' changed');return text.replace(from,to);};
/** One material for a whole figure: cloth, skin, lacquer, hair, straw, wood and metal are told apart by vertex values that
 * `Sculpt` bakes (see `Stuff`). The photographed linen maps only show where a surface is woven. */
export function figureFinish(material:THREE.MeshStandardMaterial,uniforms:FigureUniforms){
 composeFinish(material,'figure-v4',shader=>{
  shader.uniforms.figurePresence=uniforms.presence;shader.uniforms.figureEmber=uniforms.ember;shader.uniforms.figureShed=uniforms.shed;shader.uniforms.figureFine=uniforms.fine;
  shader.vertexShader='attribute vec4 tone;\nattribute vec4 trait;\n'+VALUES+'centroid varying vec4 vTrait;\nvarying vec3 vSlip;\nuniform float figureShed;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
vTone=tone;vTrait=trait;vRest=position;vSlip=vec3(-1.0);
if(uv.x>99.5)vSlip=vec3(fract(uv.x),fract(uv.y),floor(uv.y));`).replace('#include <skinning_vertex>','#include <skinning_vertex>'+SHED);
  shader.fragmentShader=VALUES+`centroid varying vec4 vTrait;
varying vec3 vSlip;
uniform float figureFine;
uniform float figurePresence;
uniform float figureEmber;
vec3 figureDent(vec3 at,vec3 n,float h){vec3 a=dFdx(at),b=dFdy(at),r=cross(b,n),t=cross(n,a);float d=dot(a,r);vec3 m=abs(d)*n-sign(d)*(dFdx(h)*r+dFdy(h)*t);float l=dot(m,m);return l>1e-26?m*inversesqrt(l):n;}
// Wanders slowly by about one either way: what bends the lines of the noises below, for the price of two sines.
float figureWander(vec3 p){return sin(dot(p,vec3(7.1,4.3,6.7)))*.6+sin(dot(p,vec3(-3.9,8.9,5.3))+1.7)*.4;}
`+NOISE+shader.fragmentShader
   .replace('#include <map_fragment>',DISSOLVE+`
 float figurePixel=length(fwidth(vRest)),figureGrain=vTrait.w,figureCrack=0.0,figureStreak=0.0;
 diffuseColor.rgb*=vTone.rgb*vTone.rgb;
 if(vSlip.x>=0.0&&figurePixel<.012){
  // A name nobody can read, three smears of a brush, and one thick stroke through it.
  float hand=floor(vSlip.z+.5),row=(vSlip.y-.22)/.19,inkEdge=max(.05,fwidth(vSlip.x)*2.0),name=step(0.0,row)*step(row,3.0)*(1.0-smoothstep(.20,.30,abs(vSlip.x-.5)))*(1.0-smoothstep(.30,.46,abs(fract(row)-.5)))*smoothstep(.40,.40+inkEdge*2.5,figureNoise(vec3(vSlip.x*6.5+hand*5.3,row*3.6+hand*2.1,hand+.5)));
  float strike=step(.14,vSlip.y)*step(vSlip.y,.86)*(1.0-smoothstep(.055,.055+inkEdge,abs(vSlip.x-.5-(vSlip.y-.5)*(.10+.04*mod(hand,5.0)))));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.0123,.0097,.0086),max(name*.85,strike)*(1.0-smoothstep(.007,.012,figurePixel)));
 }
 #ifdef USE_MAP
  // The linen photograph supplies weave and stains around its own mean, never the colour of the cloth.
  diffuseColor.rgb*=mix(1.0,dot(texture2D(map,vMapUv).rgb,vec3(.30,.59,.11))*2.15,vTrait.z*.85);
 #endif
 if(figureGrain>.02&&figurePixel<.02){
  float near=1.0-smoothstep(.004,.02,figurePixel);
  figureStreak=(figureNoise(vRest*vec3(150.0,17.0,150.0))-.5)*near;
  if(figureGrain>.45){
   float web=abs(figureNoise(vRest*vec3(27.0,19.0,27.0)+figureWander(vRest*9.0)*.25)-.5),fine=figureFine>.5?abs(figureNoise(vRest*vec3(74.0,52.0,74.0)+7.3)-.5):1.0;
   figureCrack=near*smoothstep(.45,.8,figureGrain)*max(1.0-smoothstep(.0,.018+figurePixel*3.0,web),.55*(1.0-smoothstep(.0,.028+figurePixel*7.0,fine)));
  }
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
 // The bottom of a crease is round: a sharp one is drawn on pale cloth as a thin closed line, like the heights on a map.
 float figureRise=-figureCrack*.0007*(1.0-smoothstep(.0007,.0016,figurePixel));
 if(figurePixel<.03&&vTrait.z>.01){float q=figureNoise(vRest*vec3(13.0,7.0,13.0)+figureWander(vRest)+1.0)-.5,crease=sqrt(q*q+.004)*2.0;if(figureFine>.5)crease+=.35*figureNoise(vRest*vec3(41.0,29.0,41.0));figureRise+=vTrait.z*crease*.0085*(1.0-smoothstep(.008,.03,figurePixel));}
 normal=figureDent(-vViewPosition,normal,figureRise);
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
/** Shadows of one figure: what has fallen off it or is not there yet throws none. All of them share one program, which is made
 * when the first figure is seen by a lamp. */
export function figureShadow(uniforms:FigureUniforms){
 const material=new THREE.MeshDepthMaterial();material.name='figure-shadow';material.customProgramCacheKey=()=>'figure-shadow-v1';
 material.onBeforeCompile=shader=>{
  shader.uniforms.figurePresence=uniforms.presence;shader.uniforms.figureShed=uniforms.shed;
  shader.vertexShader='attribute vec4 tone;\nuniform float figureShed;\n'+VALUES+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTone=tone;vRest=position;').replace('#include <skinning_vertex>','#include <skinning_vertex>'+SHED);
  shader.fragmentShader='uniform float figurePresence;\n'+VALUES+NOISE+shader.fragmentShader.replace('#include <map_fragment>',DISSOLVE);
 };
 return material;
}
/** The materials of one figure. Copies made for other figures share their programs. */
export function figureMaterial(){
 const uniforms:FigureUniforms={presence:{value:1},ember:{value:0},shed:{value:0},fine:{value:1}},material=new THREE.MeshStandardMaterial({name:'figure',color:'#ffffff',roughness:1,metalness:0,side:THREE.DoubleSide});
 material.shadowSide=THREE.BackSide;figureFinish(material,uniforms);return {material,uniforms,shadow:figureShadow(uniforms)};
}
