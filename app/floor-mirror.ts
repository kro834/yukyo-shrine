import * as THREE from 'three';
import {composeFinish} from './material-finish.ts';
import type {GraphicsQuality} from './preferences.ts';
import type {StageId} from './stage-profile.ts';

/** How a floor answers light: an even polish, and standing water in its hollows. */
export type FloorSheen={polish:number;blur:number;puddles:number};
export const FLOOR_SHEEN:Record<string,FloorSheen>={
 planks:{polish:.62,blur:2.6,puddles:0},hotelOak:{polish:.6,blur:2.4,puddles:0},tile:{polish:.8,blur:1.4,puddles:0},parallelTiles:{polish:.8,blur:1.6,puddles:0},
 pavement:{polish:.34,blur:3,puddles:.43},wetPavement:{polish:.8,blur:1.4,puddles:.62},stone:{polish:.3,blur:3,puddles:.36},concrete:{polish:.24,blur:3.2,puddles:.37},rock:{polish:.12,blur:3.4,puddles:.37},pool:{polish:1,blur:.6,puddles:0},earth:{polish:0,blur:3,puddles:.34},
};
/** What the ground cells of a place are paved with. Everything without an entry is boards, carpet or bare paint. */
const HOUSE:Record<string,string>={yokocho:'pavement',cave:'rock',field:'earth',factory:'concrete',cistern:'concrete',bath:'tile',stone:'stone',hall:'planks',passage:'planks',shop:'planks'};
const PAVED:Partial<Record<StageId,Record<string,string>>>={
 orchestra:{hall:'concrete',passage:'concrete',stone:'concrete',factory:'concrete',bath:'concrete',cistern:'concrete',cave:'concrete',field:'concrete',shop:'planks',yokocho:'planks'},
 circus:{},parallel:{bath:'parallelTiles',cistern:'parallelTiles',factory:'concrete',yokocho:'concrete',cave:'concrete',field:'earth',shop:'planks'},
 ultrareal:{hall:'parallelTiles',bath:'parallelTiles',cistern:'parallelTiles',factory:'parallelTiles',field:'parallelTiles'},
};
/** Whether the floor deserves a picture of its own this frame: a second look at the whole scene. Lamps alone are drawn by
 * their streaks at a fraction of the price, so High spends it only on standing water. `near` lists cells in sight. */
export function mirrorWanted(q:GraphicsQuality,stage:StageId,near:Iterable<{kind:string;distance:number}>):boolean{
 // A mountain side is no plane.
 if(stage==='mountain')return false;if(q==='ultra')return true;if(q!=='high')return false;
 const paved=PAVED[stage]??HOUSE;for(const c of near)if(c.distance<=WET_REACH&&(FLOOR_SHEEN[paved[c.kind]]?.puddles??0)>0)return true;return false;
}
export const WET_REACH=12;
export type FloorMirrorUniforms={floorMirror:{value:THREE.Texture};floorMatrix:{value:THREE.Matrix4};/** Floor height, strength, and picture height in texels. */floorPlane:{value:THREE.Vector3}};
export function floorMirrorUniforms():FloorMirrorUniforms{const t=new THREE.DataTexture(new Uint8Array(4),1,1);t.needsUpdate=true;return {floorMirror:{value:t},floorMatrix:{value:new THREE.Matrix4()},floorPlane:{value:new THREE.Vector3(0,0,1)}};}

/** Wet and polished floors: puddles flatten the stone, and the room is seen upside down in both. */
export function floorSheen(material:THREE.MeshStandardMaterial,uniforms:FloorMirrorUniforms,mirror:boolean){
 const sheen=FLOOR_SHEEN[material.name];if(!sheen)return false;const f=(v:number)=>v.toFixed(3);
 return composeFinish(material,'floor-sheen-v4-'+(mirror?'m':'d')+[sheen.polish,sheen.blur,sheen.puddles].join('-'),shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <common>',`#include <common>
uniform sampler2D floorMirror;uniform mat4 floorMatrix;uniform vec3 floorPlane;
// Where the mirror shows the lamps themselves, their computed reflections step back.
#undef LAMP_STREAK_KEEP
#define LAMP_STREAK_KEEP ${mirror?'(1.0-floorUp*floorPlane.y)':'1.0'}
float floorHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float floorPatch(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(floorHash(i),floorHash(i+vec2(1,0)),f.x),mix(floorHash(i+vec2(0,1)),floorHash(i+vec2(1,1)),f.x),f.y);}`)
   .replace('#include <clearcoat_normal_fragment_begin>',`#include <clearcoat_normal_fragment_begin>
 vec3 floorAt=cameraPosition+(vec4(-vViewPosition,0.0)*viewMatrix).xyz;
 float floorUp=smoothstep(.97,.995,(vec4(nonPerturbedNormal,0.0)*viewMatrix).y),floorWet=0.0;
 ${sheen.puddles>0?`vec2 floorStep=fwidth(floorAt.xz);if(floorUp>0.0){
  float pool=floorPatch(floorAt.xz*.31)*.62+floorPatch(floorAt.xz*.83+7.3)*.27+floorPatch(floorAt.xz*2.9)*.11;
  // Water gathers where the stone already lies low.
  pool+=.06*(1.0-diffuseColor.g);
  // The stone round a puddle is soaked: dark, and dull still. The water itself begins within two hands, for whatever lies between
  // dull and mirror catches every lamp in the room and would draw a glowing line round the puddle.
  float damp=floorUp*smoothstep(${f(1-sheen.puddles-.07)},${f(1-sheen.puddles+.04)},pool),shore=.016+.45*max(floorStep.x,floorStep.y);
  floorWet=floorUp*smoothstep(0.0,shore,pool-${f(1-sheen.puddles+.03)});
  diffuseColor.rgb*=mix(1.0,.55,damp)*mix(1.0,mix(.68,.42,floorPlane.y),floorWet);roughnessFactor=mix(roughnessFactor,.07,floorWet*floorWet);normal=normalize(mix(normal,nonPerturbedNormal,max(damp*.5,floorWet*.98)));
 }`:''}
 ${sheen.polish>0?`roughnessFactor=mix(roughnessFactor,roughnessFactor*${f(1-sheen.polish*.55)},floorUp);`:''}`);
  // The map knows one lamp a place, standing between the real ones. Where the water shows the room itself, that lamp must not shine back
  // from it as well: a second picture of something that is not there. Nor may the last hair of the shore shine, for the reason above.
  if(sheen.puddles>0)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
 {float still=max(1.0-smoothstep(0.0,.08,floorWet),smoothstep(.95,1.0,floorWet))*(1.0-${mirror?'.9*floorWet*floorPlane.y':'0.0'});material.specularColor*=still;material.specularColorBlended*=still;material.specularF90*=still;}`);
  // Without a picture of the room water would be a hole in the floor. At a flat angle it shows the haze at the end of the view.
  if(sheen.puddles>0)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
#ifdef USE_FOG
 outgoingLight+=fogColor*(floorWet*(1.0-floorPlane.y)*(.08+1.3*pow(1.0-clamp(dot(nonPerturbedNormal,normalize(vViewPosition)),0.0,1.0),4.0)));
#endif
#include <opaque_fragment>`);
  if(mirror)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`{
  float held=floorUp*floorPlane.y*(1.0-smoothstep(.10,.22,abs(floorAt.y-floorPlane.x)));
  if(held>0.0){
   vec4 seen=floorMatrix*vec4(floorAt.x,floorPlane.x,floorAt.z,1.0);vec3 toEye=normalize(vViewPosition);
   vec2 bend=((vec4(normal-nonPerturbedNormal,0.0)*viewMatrix).xz)*(1.0-floorWet)*.055;vec2 at=seen.xy/seen.w+bend;
   float gloss=mix(${f(sheen.polish)},1.0,floorWet),blur=mix(${f(sheen.blur)},.4,floorWet),grazing=pow(1.0-clamp(dot(nonPerturbedNormal,toEye),0.0,1.0),5.0),reach=(.02+.05*(1.0-floorWet))*floorPlane.z*.00095;
   // A rough floor smears what stands on it toward the viewer.
   vec3 image=textureLod(floorMirror,at,blur).rgb*.4+textureLod(floorMirror,at+vec2(0.0,reach),blur+.5).rgb*.33+textureLod(floorMirror,at-vec2(0.0,reach*.7),blur+.5).rgb*.27;
   outgoingLight+=image*held*gloss*(.035+.72*grazing);
  }
 }
#include <opaque_fragment>`);
 });
}

/** The scene as the floor sees it: the same cells, from below, at a fraction of the size. */
export class FloorMirror{
 readonly camera=new THREE.PerspectiveCamera();
 private readonly target:THREE.WebGLRenderTarget;private readonly blank:THREE.Texture;private readonly plane=new THREE.Plane();private readonly up=new THREE.Vector3();private readonly clip=new THREE.Vector4();private readonly q=new THREE.Vector4();private readonly size=new THREE.Vector2();
 private readonly bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
 readonly uniforms:FloorMirrorUniforms;
 constructor(uniforms:FloorMirrorUniforms){
  this.uniforms=uniforms;this.blank=uniforms.floorMirror.value;
  this.target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true});
  this.camera.matrixAutoUpdate=false;
 }
 resize(renderer:THREE.WebGLRenderer,scale:number){const {x,y}=renderer.getDrawingBufferSize(this.size);this.target.setSize(Math.max(1,Math.round(x*scale)),Math.max(1,Math.round(y*scale)));}
 /** Must run before the main pass; leaves the shadow maps up to date for it. */
 render(renderer:THREE.WebGLRenderer,scene:THREE.Scene,viewer:THREE.PerspectiveCamera,level:number,strength:number,hidden:readonly THREE.Object3D[]){
  const {camera,uniforms,target}=this;viewer.updateMatrixWorld();
  // Reflect the eye: same lens, position and axes mirrored in y, handedness restored by flipping the picture's x.
  const e=viewer.matrixWorld.elements,m=camera.matrixWorld.elements;
  m[0]=-e[0];m[1]=e[1];m[2]=-e[2];m[3]=0;m[4]=e[4];m[5]=-e[5];m[6]=e[6];m[7]=0;m[8]=e[8];m[9]=-e[9];m[10]=e[10];m[11]=0;m[12]=e[12];m[13]=2*level-e[13];m[14]=e[14];m[15]=1;
  camera.matrix.copy(camera.matrixWorld);camera.matrixWorldInverse.copy(camera.matrixWorld).invert();camera.layers.mask=viewer.layers.mask;
  camera.near=viewer.near;camera.far=viewer.far;camera.projectionMatrix.copy(viewer.projectionMatrix);
  uniforms.floorMatrix.value.copy(this.bias).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
  // Nothing below the floor may show: tilt the near plane onto it.
  this.plane.set(this.up.set(0,1,0),-(level+.012)).applyMatrix4(camera.matrixWorldInverse);
  const c=this.clip.set(this.plane.normal.x,this.plane.normal.y,this.plane.normal.z,this.plane.constant),p=camera.projectionMatrix.elements,q=this.q;
  q.set((Math.sign(c.x)+p[8])/p[0],(Math.sign(c.y)+p[9])/p[5],-1,(1+p[10])/p[14]);c.multiplyScalar(2/c.dot(q));p[2]=c.x;p[6]=c.y;p[10]=c.z+1;p[14]=c.w;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  const shown=hidden.filter(o=>o.visible),autoClear=renderer.autoClear;for(const o of shown)o.visible=false;
  uniforms.floorMirror.value=this.blank;uniforms.floorPlane.value.set(level,0,target.height);
  try{renderer.autoClear=true;renderer.setRenderTarget(target);renderer.render(scene,camera);}
  finally{renderer.setRenderTarget(null);renderer.autoClear=autoClear;for(const o of shown)o.visible=true;}
  uniforms.floorMirror.value=target.texture;uniforms.floorPlane.value.y=strength;
 }
 off(){this.uniforms.floorMirror.value=this.blank;this.uniforms.floorPlane.value.y=0;}
 dispose(){this.target.dispose();this.blank.dispose();}
}
