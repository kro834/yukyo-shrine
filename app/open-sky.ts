import * as THREE from 'three';
import type {GraphicsQuality} from './preferences.ts';
import type {StageId} from './stage-profile.ts';
import {skyNoise} from './sky-noise.ts';
export {skyNoise} from './sky-noise.ts';

/** What hangs over a place: strength of its moon and the light left overhead. A place without an entry has a roof. */
const OPEN:Partial<Record<StageId,{moon:number;zenith:string;stars:number}>>={
 shrine:{moon:.6,zenith:'#0a1226',stars:1},outer:{moon:.9,zenith:'#0c1a38',stars:1.25},parallel:{moon:.6,zenith:'#141a34',stars:.8},
 mountain:{moon:.9,zenith:'#16243a',stars:.9},error:{moon:.15,zenith:'#160709',stars:.25},
 // Only over the yards between the tents: every alley of the circus has a cloth above it.
 circus:{moon:.5,zenith:'#120f1e',stars:.6},
};
/** Toward the moon: low in the north-west, so that open lanes get long, raking light. */
export const MOON=new THREE.Vector3(-.187,.438,-.879).normalize();
/** Share of the moonlight the thickest cloud takes. */
export const CLOUD_DIM=.65;
/** Seconds until the drift repeats exactly: every speed below is a whole number of tiles in this time. */
const CLOUD_LOOP=20000;
/** Seconds of drift that lie behind when a night begins. At 0 a thick cloud stands before the moon for a minute; from here on none comes for six and a half, and no thick one for ten. */
export const FIRST_SKY=6080;
/** The noise as the graphics card reads it. */
export function skyTexture(data=skyNoise()):THREE.DataTexture{
 const side=Math.sqrt(data.length/4),t=new THREE.DataTexture(data as Uint8Array<ArrayBuffer>,side,side,THREE.RGBAFormat,THREE.UnsignedByteType);
 t.name='sky-noise';t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
const smooth=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** Night over the open cells: moon, stars and drifting cloud in one triangle behind everything. It is drawn after the
 * opaque scene and leaves depth alone, so it costs only the pixels that really show sky and never receives contact shade. */
export class OpenSky{
 readonly mesh:THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>;
 /** For the scene's moonlight; clouds and a new moon are already taken out. */
 readonly moon={direction:MOON.clone(),color:new THREE.Color('#8FA3BD'),intensity:0};
 private readonly place:{moon:number;zenith:string;stars:number}|undefined;private readonly noise:THREE.Texture;
 constructor(o:{noise:THREE.Texture;stage:StageId}){
  this.noise=o.noise;const place=this.place=OPEN[o.stage];this.moon.intensity=place?.moon??0;
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,1,3,-1,1,-1,3,1]),3));
  const material=new THREE.ShaderMaterial({depthWrite:false,depthTest:true,defines:{SKY_FULL:1},uniforms:{cloud:{value:o.noise},moonAt:{value:new THREE.Vector4(MOON.x,MOON.y,MOON.z,1)},moonColor:{value:new THREE.Color('#e6eefb')},horizon:{value:new THREE.Color()},zenith:{value:new THREE.Color(place?.zenith??'#000000')},clock:{value:0},stars:{value:place?.stars??0}},
   // The view ray comes from the projection itself, so mirrors and other cameras see their own sky.
   vertexShader:'varying vec3 ray;\nvoid main(){ray=vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.0)*mat3(viewMatrix);gl_Position=vec4(position.xy,1.0,1.0);}',
   fragmentShader:DOME});
  material.name='open-sky';this.mesh=new THREE.Mesh(geometry,material);this.mesh.name='open-sky';this.mesh.frustumCulled=false;this.mesh.renderOrder=1000;this.mesh.castShadow=this.mesh.receiveShadow=false;this.mesh.visible=false;
 }
 configure(q:GraphicsQuality){const m=this.mesh.material,full=q==='low'?0:1;if(m.defines.SKY_FULL!==full){m.defines.SKY_FULL=full;m.needsUpdate=true;}}
 /** `fog` is what distance fades to: the sky meets the land in that colour. */
 update(seconds:number,fog:THREE.Color,o:{newmoon:boolean;visible:boolean}){
  const place=this.place;this.mesh.visible=o.visible&&!!place;if(!place)return;
  const t=Number.isFinite(seconds)?((seconds%CLOUD_LOOP)+CLOUD_LOOP)%CLOUD_LOOP:0,u=this.mesh.material.uniforms;
  u.clock.value=t;(u.horizon.value as THREE.Color).copy(fog);(u.moonAt.value as THREE.Vector4).w=o.newmoon?0:1;u.stars.value=place.stars*(o.newmoon?1.6:1);
  this.moon.intensity=o.newmoon?0:place.moon*(1-CLOUD_DIM*this.cloudAt(MOON,t));
 }
 /** The cloud in front of a direction, by the same arithmetic as the picture. */
 private cloudAt(d:THREE.Vector3,t:number){
  const x=d.x/(d.y+.16),z=d.z/(d.y+.16),n=this.read(x*.055+t*.0011,z*.055+t*.0004,0)*.62+this.read(x*.17-t*.0017,z*.17+t*.0006,1)*.38;return smooth(.44,.72,n)*smooth(0,.16,d.y);
 }
 private read(u:number,v:number,channel:number){
  const image=this.noise.image as {data?:ArrayLike<number>;width:number;height:number}|undefined;if(!image?.data)return .5;const {data,width,height}=image;
  const x=u*width-.5,y=v*height-.5,i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,x0=((i%width)+width)%width,x1=(x0+1)%width,y0=((j%height)+height)%height,y1=(y0+1)%height;
  return ((data[(y0*width+x0)*4+channel]*(1-a)+data[(y0*width+x1)*4+channel]*a)*(1-b)+(data[(y1*width+x0)*4+channel]*(1-a)+data[(y1*width+x1)*4+channel]*a)*b)/255;
 }
 dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
const DOME=`varying vec3 ray;
uniform sampler2D cloud;uniform vec4 moonAt;uniform vec3 horizon,zenith,moonColor;uniform float clock,stars;
float starHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
void main(){
 // Below the horizon, where a pond is all there is, stand the same stars once more.
 vec3 d=normalize(ray);d.y=abs(d.y);float up=max(d.y,0.0),m=dot(d,moonAt.xyz);
 vec3 c=mix(horizon,zenith,pow(up,.42));vec2 uv=d.xz/(up+.16);
 #if SKY_FULL
  float n=texture2D(cloud,uv*.055+clock*vec2(.0011,.0004)).r*.62+texture2D(cloud,uv*.17-clock*vec2(.0017,-.0006)).g*.38;
 #else
  float n=texture2D(cloud,uv*.055+clock*vec2(.0011,.0004)).r*.62+.19;
 #endif
 float veil=smoothstep(.44,.72,n)*smoothstep(0.0,.16,up),disc=smoothstep(.99974,.99982,m)*moonAt.w;
 #if SKY_FULL
  vec3 g=d*150.0,i=floor(g);float h=starHash(i),far=length(g-i-.5);
  // Many faint ones, few bright ones, and all of them pale near the moon.
  float size=fract(h*3571.0);size=.55+4.2*size*size*size*size;
  c+=stars*step(.984,h)*smoothstep(.36,.04,far)*size*(.72+.28*sin(clock*1.3+h*900.0))*smoothstep(.02,.25,up)*(1.0-disc)*(1.0-veil)*(1.0-.7*moonAt.w*exp((m-1.0)*14.0))*mix(vec3(.072,.060,.050),vec3(.048,.060,.080),fract(h*71.0));
 #endif
 float seas=.50+.62*texture2D(cloud,(d.xz-moonAt.xz)*8.0+.37).b;
 c+=moonColor*(disc*seas*(1.0-veil*.93)+moonAt.w*(.060*exp((m-1.0)*420.0)+.012*exp((m-1.0)*34.0)+.0032*exp((m-1.0)*5.0))*(1.0-.6*veil));
 // Thin cloud passes the light on, thick cloud keeps it: the rims shine, most of all beside the moon.
 float thin=veil*(1.0-veil)*4.0;c=mix(c,horizon*.60+zenith*.25+moonColor*moonAt.w*(.0022+(.0060+.055*exp((m-1.0)*30.0))*thin+.018*exp((m-1.0)*42.0)*(1.0-n)),veil*.86);
 // Alpha marks what the lens glow may spread from.
 gl_FragColor=vec4(c,1.0+.35*disc*(1.0-veil));
 // Dark gradients band on eight bits: one step of noise hides it, measured in light until the picture is developed.
 float dither=starHash(vec3(gl_FragCoord.xy,1.0))-.5;
 #ifndef TONE_MAPPING
  gl_FragColor.rgb+=dither*.0006;
 #endif
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #ifdef TONE_MAPPING
  gl_FragColor.rgb+=dither/255.0;
 #endif
}`;
