import * as THREE from 'three';
import {PARS_END} from './lamp-field-finish.ts';
import {LEAF_CUT,LEAF_QUARTERS,leafPicture,type LeafKind} from './leaf-picture.ts';
import {composeFinish} from './material-finish.ts';
import {FIRST_SKY} from './open-sky.ts';
import {skyNoise} from './sky-noise.ts';
import type {BoxUV} from './static-batch.ts';

/** The one picture that ground, water and sky of the gardens share: the cloud field of open-sky.ts in half its size, so
 * that the clouds in the water are those overhead. Its smaller versions average out by themselves, nothing shimmers. */
const NOISE_SIDE=128;let cloud:Uint8Array|undefined;
const smooth=(t:THREE.DataTexture,name:string)=>{t.name=name;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;};
const noiseTexture=()=>{const t=new THREE.DataTexture((cloud??=skyNoise(NOISE_SIDE)) as Uint8Array<ArrayBuffer>,NOISE_SIDE,NOISE_SIDE);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;t.anisotropy=4;return smooth(t,'garden-noise');};
const leafTexture=()=>{
  const levels=leafPicture(),{data,width,height}=levels[0],t=new THREE.DataTexture(data as Uint8Array<ArrayBuffer>,width,height);
  // Made by hand: the card's own averaging would thin every crown out with distance until nothing passed the alpha test.
  t.mipmaps=levels as unknown as THREE.DataTexture['mipmaps'];t.generateMipmaps=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=2;return smooth(t,'garden-leaves');
};
/** The five surfaces that only the gardens have. */
export const createGardenMaterials=()=>({
  moss:new THREE.MeshStandardMaterial({color:'#ffffff',roughness:1}),
  gravel:new THREE.MeshStandardMaterial({color:'#ffffff',roughness:1}),
  pond:new THREE.MeshStandardMaterial({color:'#05080c',roughness:.12}),
  foliage:new THREE.MeshStandardMaterial({color:'#ffffff',map:leafTexture(),alphaTest:LEAF_CUT,roughness:.95,side:THREE.DoubleSide}),
  sign:new THREE.MeshStandardMaterial({color:'#b9a57e',roughness:.9}),
});
/** Keeps the smaller versions of one quarter from borrowing leaves of the next. */
const INSET=1/250;
/** One upright card of leaves for the material `foliage`, its lower edge at height 0. Only bamboo moves in the wind. */
export function leafCard(kind:LeafKind,width:number,height:number):THREE.BufferGeometry{
  const g=new THREE.PlaneGeometry(width,height).translate(0,height/2,0),uv=g.getAttribute('uv'),[u,v]=LEAF_QUARTERS[kind],span=.5-2*INSET;
  for(let i=0;i<uv.count;i++)uv.setXY(i,u+INSET+uv.getX(i)*span,v+INSET+uv.getY(i)*span);
  g.userData.surfaceUV='authored';return g;
}
export type GardenMaterials=ReturnType<typeof createGardenMaterials>;
/** Scale of the ground pictures, in the language of the building kit. */
export const GARDEN_UV:Partial<Record<keyof GardenMaterials,BoxUV>>={moss:{scale:1/2.4},gravel:{scale:1/2.4}};
/** The farthest that the top of a bamboo is carried, in metres. */
export const SWAY=.12;
/** Shaders of their own. `clock.value` counts seconds and stands still while time does. `plain` is for phones: the water
 * asks the lamp map once instead of twice and has two waves fewer. */
export function finishGardenMaterials(mats:GardenMaterials,clock:{value:number},{plain=false}:{plain?:boolean}={}){
  const noise={value:noiseTexture()};mats.pond.addEventListener('dispose',()=>noise.value.dispose());
  for(const [material,kind] of [[mats.moss,0],[mats.gravel,1]] as const)soilFinish(material,kind,noise);
  pondFinish(mats.pond,clock,noise,plain);foliageFinish(mats.foliage,clock);
}
type Shader=Parameters<THREE.Material['onBeforeCompile']>[0];
const put=(shader:Shader,stage:'vertexShader'|'fragmentShader',at:string,text:string)=>{if(!shader[stage].includes(at))throw new Error('three shader changed: '+at);shader[stage]=shader[stage].replace(at,text);};
/** Where a pixel lies in the world. */
const AT='cameraPosition+(vec4(-vViewPosition,0.0)*viewMatrix).xyz';

/** Moss and raked gravel are one program with two halves: a switch costs less than a shader more to build. */
function soilFinish(material:THREE.MeshStandardMaterial,kind:0|1,noise:{value:THREE.Texture}){
  composeFinish(material,'garden-soil-v1',shader=>{
    Object.assign(shader.uniforms,{gardenNoise:noise,gardenSoil:{value:kind}});
    put(shader,'fragmentShader',PARS_END,PARS_END+'\nuniform sampler2D gardenNoise;uniform float gardenSoil;');
    put(shader,'fragmentShader','#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+SOIL);
  });
}
const SOIL=`{
 vec3 soilAt=${AT};vec2 p=soilAt.xz+soilAt.y*vec2(.37,.61);float soilFoot=max(length(dFdx(p)),length(dFdy(p)));
 vec4 wide=texture2D(gardenNoise,p*.09),mid=texture2D(gardenNoise,p*.61+.3),fine=texture2D(gardenNoise,mat2(.83,.56,-.56,.83)*p*3.7)*.6+texture2D(gardenNoise,mat2(.31,-.95,.95,.31)*p*8.9)*.4;
 vec3 bend=vec3(0.0);float grazing=pow(1.0-saturate(dot(normal,normalize(vViewPosition))),3.0);
 if(gardenSoil<.5){
  // Cushions, fresher where it stays damp, brown where feet of snow and sun have been.
  float dry=smoothstep(.46,.78,wide.r*.7+mid.b*.3),lush=smoothstep(.30,.75,mid.r*.55+wide.g*.45);
  vec3 c=mix(vec3(.022,.028,.013),vec3(.058,.066,.026),lush);c=mix(c,vec3(.062,.044,.026),dry*.85);
  c*=.55+.9*fine.r*(.45+.55*mid.g);
  bend=vec3(mid.r-.5,0.0,mid.g-.5)*1.1+vec3(fine.g-.5,0.0,fine.b-.5)*1.5;
  // The fine hairs catch what comes from behind: only seen flat does moss shine.
  diffuseColor.rgb*=c*(1.0+2.2*grazing*(1.0-.6*dry));roughnessFactor=mix(.98,.72,smoothstep(.5,.8,wide.b)*(1.0-dry));
 }else{
  // The rake went along the longest way and once round the border, where the bed ends.
  vec2 cell=fract(soilAt.xz*.25+.5)-.5,edge=2.0-abs(cell)*4.0;float run=soilAt.z+.012*(mid.r-.5),border=0.0;vec3 way=vec3(0.0,0.0,1.0);
  #ifdef LAMP_STREAK_KEEP
   vec2 past=sign(cell)*(edge+.9);
   vec2 rim=step(vec2(.25),abs(vec2(lampGround(soilAt+vec3(past.x,0.0,0.0)),lampGround(soilAt+vec3(0.0,0.0,past.y)))-soilAt.y));
   vec2 off=mix(vec2(9.0),edge,rim);
   float in_=min(off.x,off.y);if(in_<.98){run=in_+.010*(mid.g-.5);way=off.x<off.y?vec3(-sign(cell.x),0.0,0.0):vec3(0.0,0.0,-sign(cell.y));}
   // A deeper furrow parts the two.
   border=1.0-smoothstep(.012,.05,abs(in_-.98));
  #endif
  // One ridge every 19 cm. Where a pixel holds more than half of one, only their mean is left.
  float line=run*(6.2832/.19),seen=1.0-smoothstep(.55,2.0,max(fwidth(soilAt.x),fwidth(soilAt.z))*33.07),slope=cos(line)*.75*seen,low=(.5-.5*sin(line))*seen;
  bend=-way*slope+vec3(fine.g-.5,0.0,fine.b-.5)*1.1;
  vec3 c=vec3(.27,.265,.25)*(.72+.50*wide.r)*(.60+.80*fine.r);c=mix(c,vec3(.085,.085,.070),smoothstep(.60,.80,mid.b*.6+wide.g*.4)*.45);
  diffuseColor.rgb*=c*(1.0-.42*low)*(1.0-.5*border*(1.0-smoothstep(.02,.08,soilFoot)));roughnessFactor=.96;
 }
 normal=normalize(normal+(viewMatrix*vec4(bend,0.0)).xyz*(1.0-smoothstep(.02,.35,soilFoot)*.7));
}`;

/** The hotel's lamps sag with its voltage. Only the key of the lamp field, which is added after this finish, tells of it. */
const SAGS=/lamp-field-v\d+-sag/;
/** Black water. It lights nothing and is lit by nothing; all one sees of it is what stands above it, upside down: the
 * night with its moon, the dark band of the houses, the glow of their walls, and the lamps, drawn out toward the eye. No
 * second look at the scene is taken for that. The lamp map knows for every spot which light arrives there, and its alpha
 * knows where the sky is open: both are asked at the spot over which the mirrored ray passes at the height of a lamp and
 * at the height of a ridge. */
function pondFinish(material:THREE.MeshStandardMaterial,clock:{value:number},noise:{value:THREE.Texture},plain:boolean){
  composeFinish(material,'garden-pond-v7'+(plain?'-plain':''),shader=>{
    Object.assign(shader.uniforms,{gardenNoise:noise,gardenTime:clock});
    put(shader,'fragmentShader',PARS_END,PARS_END+'\n'+(plain?'#define POND_PLAIN\n':'')+(SAGS.test(material.customProgramCacheKey())?'#define POND_BURNS(at) lampVoltage(at)\n':'#define POND_BURNS(at) 1.0\n')+POND_PARS);
    // The common light model must not add its own gloss: it only knows one lamp per spot, and not the right one.
    put(shader,'fragmentShader','#include <normal_fragment_maps>','#include <normal_fragment_maps>\n roughnessFactor=1.0;');
    put(shader,'fragmentShader','#include <opaque_fragment>',' outgoingLight=totalDiffuse+pondMirror();\n#include <opaque_fragment>');
  });
}
const POND_PARS=`uniform sampler2D gardenNoise;uniform float gardenTime;
// Whether this place has a sky: only then does it have a moon, new moon or not. What the map says of the water itself must
// not decide: it changes from one cell to the next, under a deck or in the shadow of a roof, and the edges of the cells
// would be drawn on the water.
#if NUM_DIR_LIGHTS>0
#define POND_NIGHT true
#else
#define POND_NIGHT false
#endif
/** One wave: way and number per metre, pace, slope. What a pixel cannot hold becomes roughness, not sparkle. */
void pondWave(vec2 p,vec2 k,float pace,float steep,inout vec2 slope,inout float rough){
 float a=dot(p,k)-gardenTime*pace,w=fwidth(a),seen=1.0/(1.0+w*w*w);slope+=normalize(k)*(cos(a)*steep*seen);rough+=.5*steep*steep*(1.0-seen);
}
/** How much a lamp at \`to\` shines in the water here: \`core\` squared slopes for its image, \`veil\` for the smear of all the
 * ripples too small to be seen. */
float pondGlint(vec3 to,vec3 eye,vec2 slope,float core,float veil,float share,float far){
 // What hangs lower than the water, on the next terrace down, has no image in it; the mirror of a line of sight that ran
 // straight on to such a lamp would be nothing divided by nothing.
 if(to.y<.02)return 0.0;
 float d2=dot(to,to),d=sqrt(d2);vec3 h=normalize(eye+to/d);vec2 miss=h.xz/max(h.y,.05)+slope;float m=-.5*dot(miss,miss),facing=1.0-clamp(dot(eye,h),0.0,1.0);core+=.02/(d2+1.0);
 float shape=exp(m/core)/core+share*exp(m/veil)/veil,bounce=.06+.94*facing*facing*facing*facing*facing;
 #ifdef FOG_EXP2
  bounce*=exp(-fogDensity*fogDensity*(d2+2.0*far*d));
 #endif
 return shape*bounce*.0398/(max(eye.y,.12)*(d2+1.0));
}
#ifdef LAMP_STREAK_KEEP
/** What the lamp map says about the light at a spot of the far shore: a broad smear of its lamp, and in \`wall\` the light
 * that lies on everything round about. Between two lamps the map names a place in the middle, so it may never draw an image. */
vec3 pondShore(vec2 q,vec3 at,vec3 eye,vec2 slope,float far,inout vec3 wall){
 vec3 uv=vec3((q-lampGrid.xy)*lampGrid.zw,0.0);vec4 s=textureLod(lampField,uv,0.0);float power=s.w*lampMix.x;if(power<.003)return vec3(0.0);
 vec4 hue=textureLod(lampTint,uv,0.0);
 // Rooms behind their walls have lamps too, but whatever opens onto a garden has a little of its sky; under a roof
 // nothing tells the two apart, and all of it is fainter. Only close to a lamp may the map tell: farther off, the
 // shadows of posts and corners would lie on the water like oil.
 vec3 off=s.xyz/s.w;float near=1.0/(1.0+dot(off.xy,off.xy)*.18),seen=near*near*(POND_NIGHT?min(1.0,hue.a*4.0):.45);vec3 place=vec3(q.x+off.x,at.y+.6+off.z,q.y+off.y),light=hue.rgb*hue.rgb*lampTone*(power*seen*POND_BURNS(place));
 wall+=light*(.012/(dot(off,off)+1.0));return light*pondGlint(place-at,eye,slope*.5,.040,.13,.6,far);
}
#endif
vec3 pondMirror(){
 vec3 at=${AT},eye=cameraPosition-at;float far=length(eye);eye/=far;eye.y=max(eye.y,.012);
 // Breaths of air wander over it: here it is a mirror, there it is dull.
 float breath=smoothstep(.34,.72,texture2D(gardenNoise,at.xz*.021+gardenTime*vec2(.0016,-.0011)).b);
 vec2 slope=vec2(0.0),p=at.xz+.35*sin(at.zx*.61)+.10*sin(at.zx*2.3);float rough=.0005+.0009*breath;
 pondWave(p,vec2(1.9,.8),.42,.0050,slope,rough);pondWave(p,vec2(-2.1,4.6),.63,.0070+.006*breath,slope,rough);
 #ifndef POND_PLAIN
  pondWave(p,vec2(14.1,-9.3),1.25,.0080+.014*breath,slope,rough);pondWave(p,vec2(9.0,27.0),1.9,.0060+.018*breath,slope,rough);
 #endif
 vec3 up=normalize(vec3(-slope.x,1.0,-slope.y)),ray=reflect(-eye,up);ray.y=max(ray.y,.02);
 float facing=1.0-clamp(dot(eye,up),0.0,1.0),bounce=.15+.76*facing*facing*facing*facing;
 // Every ripple shows the eye a paler and a darker side, where there is no lamp to draw it too.
 bounce*=1.0+clamp(12.0*dot(slope,eye.xz),-.4,.4);
 // The dark has more light than the sky one sees: what lies about would be told apart by nobody without it.
 vec3 dusk=vec3(.004,.006,.010);
 #ifdef USE_FOG
  dusk=fogColor;
 #endif
 #if NUM_HEMI_LIGHTS>0
  dusk+=mix(hemisphereLights[0].skyColor,vec3(dot(hemisphereLights[0].skyColor,vec3(.3333))),.7)*.045;
 #endif
 // Under a roof there is no pale sky to stand out against, and the walls are all there is to be seen in the water.
 vec3 night=dusk*(1.35-.8*sqrt(ray.y)),moon=vec3(0.0),house=dusk*(POND_NIGHT?.80:1.1),lamps=vec3(0.0);float sky=POND_NIGHT?1.0:0.0;
 #ifdef LAMP_STREAK_KEEP
  // Over the ridges stands the sky, below them the dark of the houses; the underside of a deck hangs as high as a ridge.
  // The ripples may only fray that line: at full strength they toss a spot forty metres off by ten, and the water lies in
  // pale and dark floes. For the same reason the houses are hardly darker than the night over them.
  vec3 calm=mix(vec3(-eye.x,eye.y,-eye.z),ray,.25);float across=min(4.4/max(calm.y,.02),70.0);vec2 ridge=at.xz+calm.xz*across;
  #ifdef FOG_EXP2
   // Far houses drown in the haze, below as above: without it every gap between two roofs would be a hard patch.
   house=mix(dusk*.95,house,exp(-fogDensity*fogDensity*across*across*3.0));
  #endif
  sky*=smoothstep(.22,.42,textureLod(lampTint,vec3((ridge-lampGrid.xy)*lampGrid.zw,0.0),0.0).a);
  // A breath of it and no more: the map changes its lamp from one cell to the next, and stronger than this the seam would be drawn on the water.
  vec2 away=-eye.xz/eye.y;float reach=min(1.0,34.0/(3.1*length(away)+.01));
  away+=slope*6.0;
  #ifdef POND_PLAIN
   lamps=.17*pondShore(at.xz+away*(2.4*reach),at,eye,slope,far,house);
  #else
   lamps=.10*(pondShore(at.xz+away*(3.2*reach),at,eye,slope,far,house)+pondShore(at.xz+away*(1.7*reach),at,eye,slope,far,house));
  #endif
  // The lamps in sight that stand nearest have an image of their own, in the very place where it belongs.
  for(int i=0;i<streakCount;i++)if(streakLamp[i].w>0.0)lamps+=streakColor[i]*lampTone*(lampMix.x*streakLamp[i].w*POND_BURNS(streakLamp[i].xyz)*pondGlint(streakLamp[i].xyz-at,eye,slope,rough,.0085,.45,far));
  // What the flashlight falls on beyond the water stands in it too, as wide and as soft as the lit patch is.
  if(torchSpotColor.g>0.0){vec3 to=torchSpot.xyz-at;lamps+=torchSpotColor*pondGlint(to,eye,slope,rough+.08*torchSpot.w/(dot(to,to)+1.0),.03,.3,far);}
 #endif
 #if NUM_DIR_LIGHTS>0
  vec3 to=inverseTransformDirection(directionalLights[0].direction,viewMatrix),shine=directionalLights[0].color;float m=dot(ray,to);
  float veil=smoothstep(.44,.72,texture2D(gardenNoise,ray.xz/(ray.y+.16)*.055+mod(gardenTime+${FIRST_SKY.toFixed(1)},20000.0)*vec2(.0011,.0004)).r*.62+.19);
  night=mix(night*.9,night*.9+shine*(.014+.10*exp((m-1.0)*30.0)),veil*.86)+shine*(.030*exp((m-1.0)*34.0)+.008*exp((m-1.0)*5.0));
  vec3 h=normalize(eye+to);vec2 miss=h.xz/h.y+slope;float w=.35*rough+.00004,k=dot(miss,miss);
  // Its image, and the broken path that the ripples draw from it toward the eye.
  moon=shine*(exp(-.5*k/w)*.0016/w+.10*exp(-.5*k/.0030));
  // The slopes of the roofs are the palest thing down there.
  house+=shine*(.035*sky*(1.0-sky));
 #endif
 return bounce*mix(house,night,sky)+bounce*moon*sky+lamps;
}
`;

/** Leaves are too thin to have a shaded side. The tops of bamboo swing slowly, each a little later than its neighbour. */
function foliageFinish(material:THREE.MeshStandardMaterial,clock:{value:number}){
  composeFinish(material,'garden-foliage-v1',shader=>{
    shader.uniforms.gardenTime=clock;
    put(shader,'vertexShader','#include <common>','#include <common>\nuniform float gardenTime;varying vec2 leafAt;');
    put(shader,'vertexShader','#include <begin_vertex>',`#include <begin_vertex>
 leafAt=position.xz;
 // Only the quarter with the bamboo, and only its upper end: the foot of the card stays on its culm.
 float leafSway=step(.5,uv.x)*step(uv.y,.5)*uv.y*2.0;
 if(leafSway>0.0){vec2 leafPhase=position.xz*vec2(.31,.23)+position.zx*.17;
  transformed.xz+=leafSway*(sin(gardenTime*vec2(.71,.53)+leafPhase)*.052+sin(gardenTime*vec2(1.63,1.31)+leafPhase*3.1)*.018)*(.55+.45*sin(gardenTime*.13+position.x*.05));}`);
    put(shader,'fragmentShader','#include <common>','#include <common>\nvarying vec2 leafAt;');
    put(shader,'fragmentShader','#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=.78+.30*sin(leafAt.x*1.7+leafAt.y*2.3)*sin(leafAt.y*.9-leafAt.x*.6);');
    // Light that falls on the back shines through, and the crown as a whole is rounder than its cards.
    put(shader,'fragmentShader','#include <normal_fragment_maps>','#include <normal_fragment_maps>\n normal=normalize(normal*.55+(viewMatrix*vec4(0.0,.75,0.0,0.0)).xyz+normalize(vViewPosition)*.25);');
  });
}
