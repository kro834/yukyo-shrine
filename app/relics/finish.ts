import * as THREE from 'three';
import {composeFinish} from '../material-finish.ts';
/** One program for every antique; phones compile a short variant of it instead. Order on a material: relicFinish, then
 * finiteFixture, then lampFieldFinish, the `lit` of a stage. */
/** Shared by every relic of a page. */
export type RelicShared={relicPaint:{value:THREE.Texture|null};/** colour of the lamps this stage hangs */relicTint:{value:THREE.Color};/** near, far, from, to: how much of the analytic night is seen at a distance */relicGain:{value:THREE.Vector4};/** metres covered by one drawing-buffer pixel at 1 m */relicPixel:{value:number};relicTime:{value:number};/** world.eyes, 0-1: how far the visitor's eyes are used to the dark. Only the beads answer it */relicEyes:{value:number}};
export const relicShared=():RelicShared=>({relicPaint:{value:null},relicTint:{value:new THREE.Color(1,.79,.53)},relicGain:{value:new THREE.Vector4(.42,1,2.5,14)},relicPixel:{value:.0019},relicTime:{value:0},relicEyes:{value:1}});
export const RELIC_TINT={shrine:[1,.79,.53],abyss:[1,.79,.53],orchestra:[1,.79,.53],circus:[1,.79,.53],error:[1,.79,.53],parallel:[1,.79,.53],ultrareal:[1,.79,.53],outer:[.62,.74,1],mountain:[.62,.74,1]} as const;
export const relicPixel=(fovDegrees:number,bufferHeight:number)=>2*Math.tan(fovDegrees*Math.PI/360)/bufferHeight;
/** Own numbers of one material: burn 0-1 (ward), call 0|1 (a drop of light runs down the cord), held (direct light scale, 1 = the torch as it is, but less of it within 4 m, where white paper would lose its writing: .06 in the hand = what the same thing would receive 1.4 m away). */
export type RelicOwn={relicBurn:{value:number};relicCall:{value:number};relicHeld:{value:number};/** xyz + size: position * w + xyz = metres of the standard object. (0,0,0,1) except on the altar (offeredBead) */relicRest:{value:THREE.Vector4}};
/** Direct light on a thing 34 cm from the lens, as a share of the torch's own: always what 1.4 m away would receive from 42 cd. */
export const heldLight=(torchCandela:number)=>2.52/Math.max(16,torchCandela);
export function relicMaterial(shared:RelicShared,o:{phone?:boolean;burn?:number;call?:number;held?:number;rest?:readonly [number,number,number,number];/** own near share of the analytic night: .85 on the altar, where the thing is meant to be looked at */gain?:number;lit?:(m:THREE.MeshStandardMaterial)=>void}={}){
 // Blending is on only for the upper half of a cord; every other pixel is opaque and writes depth.
 const m=new THREE.MeshStandardMaterial({roughness:1,transparent:true,depthWrite:true}),own:RelicOwn={relicBurn:{value:o.burn??0},relicCall:{value:o.call??0},relicHeld:{value:o.held??1},relicRest:{value:new THREE.Vector4(...(o.rest??[0,0,0,1]))}};m.name='relic';m.userData.own=own;m.userData.surface={lampGain:0};
 relicFinish(m,{...shared,...own,...(o.gain===undefined?{}:{relicGain:{value:new THREE.Vector4(o.gain,1,2.5,14)}})},!!o.phone);o.lit?.(m);return m;
}
export function relicFinish(m:THREE.MeshStandardMaterial,u:RelicShared&RelicOwn,phone=false){
 composeFinish(m,phone?'relic-v1-phone':'relic-v1',shader=>{Object.assign(shader.uniforms,u);
 shader.vertexShader=`attribute vec4 tone;attribute vec4 trait;attribute vec4 aux;uniform float relicPixel;uniform vec4 relicRest;
varying vec4 vTone;varying vec4 vTrait;varying vec4 vAux;varying vec3 vRest;varying vec3 vFar;varying vec2 vPaint;varying vec2 vTurn;
`+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 if(aux.x>10.5){float s=length(modelMatrix[1].xyz);
  // The hanging line has one length in the world, however large the object below it is drawn.
  if(aux.z<99.0)transformed.y=aux.z+(position.y-aux.z)/s;
  float away=-(modelViewMatrix*vec4(transformed,1.0)).z;transformed+=normal*max(0.0,.72*relicPixel*away*mix(.6,1.0,trait.w)/s-aux.y);}
 vTone=tone;vTrait=trait;vAux=aux;vRest=position*relicRest.w+relicRest.xyz;vPaint=uv;
#ifdef USE_INSTANCING
 vTurn=instanceMatrix[0].xz;vFar=(modelMatrix*instanceMatrix*vec4(transformed,1.0)).xyz;
#else
 vTurn=vec2(1.0,0.0);vFar=(modelMatrix*vec4(transformed,1.0)).xyz;
#endif`);
 shader.fragmentShader=(phone?'#define RELIC_PHONE\n':'')+`varying vec4 vTone;varying vec4 vTrait;varying vec4 vAux;varying vec3 vRest;varying vec3 vFar;varying vec2 vPaint;
varying vec2 vTurn;
// The offered beads are instances that turn about the upright axis only; everything else has (1,0) here.
mat3 relicOwn(){vec2 a=normalize(vTurn);return mat3(a.x,0.0,a.y,0.0,1.0,0.0,-a.y,0.0,a.x);}
uniform mat4 modelMatrix;uniform sampler2D relicPaint;uniform vec3 relicTint;uniform vec4 relicGain;uniform float relicBurn;uniform float relicCall;uniform float relicHeld;uniform float relicTime;uniform float relicEyes;
float rh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float rn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(rh(i),rh(i+vec3(1,0,0)),f.x),mix(rh(i+vec3(0,1,0)),rh(i+vec3(1,1,0)),f.x),f.y),mix(mix(rh(i+vec3(0,0,1)),rh(i+vec3(1,0,1)),f.x),mix(rh(i+vec3(0,1,1)),rh(i+vec3(1,1,1)),f.x),f.y),f.z);}
#ifdef RELIC_PHONE
#define FINE(p) .5
#else
#define FINE(p) rn(p)
#endif
vec3 rdent(vec3 at,vec3 n,float h){vec3 a=dFdx(at),b=dFdy(at),r=cross(b,n),t=cross(n,a);float d=dot(a,r);return normalize(abs(d)*n-sign(d)*(dFdx(h)*r+dFdy(h)*t));}
vec3 rdent2(vec3 at,vec3 n,vec2 s){vec3 a=dFdx(at),b=dFdy(at),r=cross(b,n),t=cross(n,a);float d=dot(a,r);return normalize(abs(d)*n-sign(d)*(s.x*r+s.y*t));}
vec4 relicTap(vec2 at,vec2 dx,vec2 dy){return textureGrad(relicPaint,at,dx,dy);}
// Relief from the sheet: forward differences per pixel, so cast lines stay crisp instead of stepping in 2 by 2 blocks.
vec2 relicSlope(vec2 at,vec2 dx,vec2 dy,out float h){h=relicTap(at,dx,dy).g;return vec2(relicTap(at+dx,dx,dy).g,relicTap(at+dy,dx,dy).g)-h;}
// The night as every polished thing sees it: four paper lamps round the horizon, a cold ceiling, a warm floor.
vec3 relicNight(vec3 d){float a=atan(d.x,d.z)*.6366198+.18,f=abs(fract(a)-.5),lamp=smoothstep(.19,.12,f)*smoothstep(-.12,-.03,d.y)*smoothstep(.56,.40,d.y);
 return relicTint*lamp*(.82+.18*cos(d.y*46.0))*1.25+vec3(.050,.062,.084)*smoothstep(.15,1.0,d.y)+relicTint*vec3(.080,.066,.057)*smoothstep(.05,-.7,d.y)+vec3(.012,.014,.018);}
#ifndef RELIC_PHONE
// Seed bubbles, .4 to 1.6 mm: distance from the refracted ray to a jittered centre in each cell it crosses. They only darken.
float relicBubbles(vec3 p,vec3 r,float len){float sum=0.0;for(int k=0;k<4;k++){vec3 q=(p+r*len*(float(k)+.5)*.25)/.021,c=floor(q);float h=rh(c+3.7);if(h<.76)continue;vec3 w=c+.5+.32*(vec3(rh(c+1.3),rh(c+5.1),rh(c+9.7))*2.0-1.0)-q;float d=length(w-r*dot(w,r))/mix(.010,.038,pow(fract(h*17.0),2.5));sum+=smoothstep(1.0,.75,d)*smoothstep(.30,.9,d);}return sum;}
// What the mirror sees within 4 m: the corridor behind the visitor, with nobody in it.
vec3 relicCorridor(vec3 p,vec3 d){bool alongX=abs(d.x)>abs(d.z);vec3 q=alongX?p.zyx:p,e=alongX?d.zyx:d;e=sign(e)*max(abs(e),1e-4);float tx=(sign(e.x)*1.7-q.x)/e.x,ty=((e.y>0.0?2.9:0.0)-q.y)/e.y,t=min(tx,ty),z=q.z+e.z*t,x=q.x+e.x*t,y=q.y+e.y*t;
 float bay=abs(fract(z/1.8)-.5),lampZ=(fract(z/7.2+.35)-.5)*7.2,glow=1.6/(1.0+lampZ*lampZ*.55+(y-2.4)*(y-2.4)*.5);bool wall=tx<ty;
 vec3 c=wall?(y<.9?vec3(.085,.040,.020):vec3(.20,.135,.075)):(e.y>0.0?vec3(.05,.028,.016):vec3(.16,.080,.038));
 if(wall)c*=mix(.30,1.0,smoothstep(.455,.44,bay))*mix(.35,1.0,smoothstep(.02,.05,abs(y-.9)));else if(e.y<0.0)c*=.75+.25*step(.04,abs(fract(x*2.2)-.5)*2.0);
 if(!wall&&e.y>0.0&&abs(x)<.32&&abs(lampZ)<.42)return relicTint*1.6*exp(-t*.05);
 return c*glow*relicTint*exp(-t*.045)+vec3(.010,.011,.014);}
#endif
`+shader.fragmentShader
 .replace('#include <map_fragment>',`
 int kind=int(vAux.x+.5);float ring=length(vAux.zw),fade=vTrait.w;if(ring<1.0||fade<.02)discard;
 vec3 toEye=normalize(cameraPosition-vFar);float far_=length(cameraPosition-vFar),px=length(fwidth(vRest)),near=1.0-smoothstep(.0012,.005,px),ao=vTone.a,dent=0.0,worn=0.0,char_=0.0,ember=0.0;
 vec2 dpx=dFdx(vPaint),dpy=dFdy(vPaint),slope=vec2(0.0);vec3 base=vTone.rgb*vTone.rgb;float rough=vTrait.x,metal=vTrait.y;
 if(kind==5||kind==6){
  base*=relicTap(vPaint,dpx,dpy).rgb;
  float fibre=FINE(vRest*vec3(210.0,900.0,210.0))*.5+FINE(vRest*vec3(900.0,190.0,500.0))*.5;base*=1.0+vTrait.z*(fibre-.5)*(kind==5?.16:.42)*near;dent=(fibre-.5)*.00028*vTrait.z*near;
  if(kind==5&&relicBurn>0.0){float edge=min(vPaint.x*4.129,1.0-vPaint.x*4.129)*.9,b=rn(vRest*vec3(34.0,26.0,34.0))*.46+rn(vRest*120.0)*.16+(vRest.y+.135)*3.1+edge*.10,cut=relicBurn*1.45;
   if(b<cut)discard;char_=smoothstep(cut+.26,cut+.05,b);ember=smoothstep(cut+.040,cut,b)*smoothstep(0.0,.03,relicBurn);base=mix(base,vec3(.012,.008,.006),char_*.96);}
 }else if(kind==3){
  // Fire-gilt casting, like a horse fitting from a mound: polished head and rim, 4 mm ring-and-dot marks sparsely along the back of the rim, a field sunk .9 mm and punched with 3 mm grains.
  float c=cos(vPaint.x*6.2831853),body=step(.005,vAux.y),field=body*smoothstep(.80,.72,abs(c))*smoothstep(2.7,3.1,ring)*smoothstep(.020,.030,vAux.y),fine=field*(1.0-smoothstep(.0005,.0013,px));
  worn=smoothstep(.48,.90,rn(vRest*24.0)*.65+rn(vRest*150.0)*.35);float bole=smoothstep(.90,1.0,abs(c))*smoothstep(.42,.62,rn(vRest*46.0+4.0));
  vec2 g=vRest.xy*2094.0;float grain=(cos(g.x)+cos(g.x*.5+g.y*.866)+cos(g.x*.5-g.y*.866))*.2222+.3333;
  dent=-.0009*field+.00042*fine*grain;base*=mix(1.0,mix(.46,.26+.62*grain*grain,fine),field);
  if(body>.5&&c>.80){vec2 mark=vec2((fract(vAux.y/.0230)-.5)*.0230,(c-.905)*vPaint.y);float d=length(mark),cut=max(smoothstep(.00080,.0002,abs(d-.0020)),smoothstep(.0009,.0003,d))*(1.0-smoothstep(.0012,.0030,px));dent-=.00040*cut;base*=1.0-.62*cut;}
  base=mix(base,vec3(.095,.040,.016),.55*worn*(.4+.6*field));base=mix(base,vec3(.15,.030,.012),.75*bole);
  rough=mix(mix(.34,.60,field),.66,worn*.8);metal=mix(1.0,.55,max(worn*.7,bole));
 }else if(kind==4||kind==9||kind==8){
  float patina=smoothstep(.34,.84,rn(vRest*58.0)*.45+rn(vRest*210.0)*.35+rn(vRest*19.0)*.20),h=0.0,cavity=.10;
  if(kind==8){slope=relicSlope(vec2(1.0-vPaint.x*.5,.5+vPaint.y*.5),vec2(-dpx.x,dpx.y)*.5,vec2(-dpy.x,dpy.y)*.5,h)*.0030;cavity=1.0-smoothstep(.02,.40,h);patina=clamp(patina+.75*cavity,0.0,1.0);}
  if(kind==9){float s=abs(vRest.z),eye=length(vec3(abs(vRest.x)-.0525,vRest.y+.0145,vRest.z));float slot=min(vRest.y<-.012?s-.0026:9.0,eye-.0088);if(slot<0.0)discard;
   if(vPaint.y>.10&&vPaint.y<.45){slope=-relicSlope(vec2(fract(vPaint.x*2.0)*.5,.1875-.125*(vPaint.y-.10)/.35),vec2(dpx.x,-dpx.y*.357),vec2(dpy.x,-dpy.y*.357),h)*.0011;}dent=-.0012*smoothstep(.0045,.0,slot);cavity=max(h,.7*smoothstep(.40,.47,vPaint.y)*smoothstep(.54,.47,vPaint.y));patina=clamp(patina*.55+h*.75+.55*smoothstep(.40,.47,vPaint.y)*smoothstep(.54,.47,vPaint.y),0.0,1.0);}
  worn=patina;base=mix(base*vec3(1.25,1.15,1.0),vec3(.030,.026,.017),patina*.72);base=mix(base,vec3(.060,.150,.112),smoothstep(.48,.80,FINE(vRest*820.0+2.0))*smoothstep(.40,.72,rn(vRest*34.0+6.0))*cavity*.55);rough=mix(rough,.78,patina);metal=mix(1.0,.25,patina);dent+=FINE(vRest*300.0)*.00012*near;
 }else if(kind==7){float spot=smoothstep(.66,.90,rn(vRest*46.0)*.55+rn(vRest*190.0)*.45),rim=smoothstep(.092,.1065,length(vRest.xy)+.007*rn(vRest*52.0));worn=clamp(spot*.8+rim,0.0,1.0);base=mix(base,vec3(.040,.032,.018),worn*.9);rough=mix(.09,.95,worn);metal=1.0-.5*worn;
 }else if(kind==0||kind==11){float f=FINE(vRest*vec3(820.0,300.0,820.0));base*=1.0+vTrait.z*(f-.5)*.6*near;if(kind==11)base*=mix(.30,1.0,fade);}
 diffuseColor=vec4(base,fade*opacity);`)
 .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(rough,.05,1.0);').replace('#include <metalnessmap_fragment>','float metalnessFactor=metal;')
 .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 float bore=0.0;
 if(kind==1){float cut=1.0;for(int i=0;i<3;i++){float a=1.75+(float(i)-1.0)*.62;vec2 e=vec2(cos(a),sin(a));cut=min(cut,abs(dot(vAux.zw,vec2(-e.y,e.x)))+(dot(vAux.zw,e)<1.2?9.0:0.0));}dent-=.0017*smoothstep(.62,.0,cut)*smoothstep(8.0,5.0,ring);ao*=1.0-.50*smoothstep(.45,.0,cut)*smoothstep(8.0,5.0,ring);
  // One old chip on the shoulder of the tail.
  float chip=length((vRest-vec3(.0535,-.0400,.0080))*vec3(1.0,1.25,1.0));dent-=.0024*smoothstep(.0120,.0,chip);}
 if(kind==1||kind==2||kind==3){dent-=.0022*smoothstep(1.7,1.0,ring);ao*=mix(.45,1.0,smoothstep(1.0,1.55,ring));bore=smoothstep(2.6,1.1,ring)*(.35+.65*rn(vRest*190.0));}
 if(kind==1||kind==2){float pit=smoothstep(.78,.92,rn(vRest*150.0))*near;rough=mix(rough,.5,pit);if(kind==2)rough+=.10*smoothstep(.70,.86,FINE(vec3(dot(vRest,vec3(700.0,260.0,90.0)),dot(vRest,vec3(-30.0,95.0,40.0)),3.0)))*near;roughnessFactor=clamp(rough+.10*rn(vRest*24.0)+.34*bore,.05,1.0);}
 normal=rdent(-vViewPosition,normal,dent);if(slope!=vec2(0.0))normal=rdent2(-vViewPosition,normal,slope);diffuseColor.rgb*=ao;`)
 .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n float shut=smoothstep(0.0,.75,ao)*(kind==2?.55:kind==7?1.0-.88*worn:1.0);/* The torch would else light the stains of the mirror brighter than its glass. */material.specularColor*=shut;material.specularColorBlended*=shut;')
 .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n float beam=relicHeld<1.0?relicHeld:mix(.42,1.0,smoothstep(.7,4.0,far_));reflectedLight.directDiffuse*=beam;reflectedLight.directSpecular*=beam;')
 .replace('#include <emissivemap_fragment>',`
 // The rim never mirrors more than half of a lamp: far away it is one pixel wide and would glitter.
 vec3 wn=inverseTransformDirection(normal,viewMatrix),seen=relicNight(reflect(-toEye,wn));float cosine=clamp(dot(wn,toEye),0.0,1.0),fres=min(.55,pow(1.0-cosine,5.0)),gain=mix(relicGain.x,relicGain.y,smoothstep(relicGain.z,relicGain.w,far_));if(kind>0&&kind<4)gain*=mix(.62,1.0,relicEyes);
 if(kind==1||kind==2){
  mat3 turn=mat3(modelMatrix)*relicOwn();vec3 rw=refract(-toEye,wn,.66),ro=normalize(rw*turn),no=normalize(wn*turn);
  // On the outline a sample can lie beside its triangle; a negative thickness there would flare up as a white dot.
  float len=2.0*max(0.0,vAux.y)*(.35+.65*abs(dot(ro,no)))*1.15;vec3 through=relicNight(normalize(rw+vec3(0.0,.12,0.0)))*1.25+vec3(.105,.11,.12);
  if(kind==1){float swirl=rn(vRest*vec3(26.0,26.0,60.0)+ro*len*22.0),fine=FINE((vRest+ro*len*.4)*vec3(95.0,40.0,95.0));vec3 T=exp(-vec3(118.0,44.0,10.0)*len*(.55+.72*swirl+.24*fine));float bubbles=0.0;
#ifndef RELIC_PHONE
   if(near>.01)bubbles=relicBubbles(vRest,ro,len)*near;
#endif
   vec3 inner=T*through*.98*(1.0-.5*bubbles)+vec3(.002,.013,.058)*(.25+.75*swirl)*(1.0-T.b*.5);totalEmissiveRadiance+=inner*gain*ao*(1.0-.45*bore);diffuseColor.rgb=diffuseColor.rgb*vec3(.05,.09,.13)+vec3(.085,.105,.125)*bore*ao;}
  else{
   // Three tight packs of unequal hairlines round a centre outside the stone: they cross the outline and die away.
   vec3 q=vRest+ro*len*.16;float f=length((q-vec3(-.074,.052,.010))*vec3(1.0,.86,1.25))+rn(q*21.0)*.013+rn(q*64.0)*.0034;
   float pack=max(exp(-pow(abs(f-.070)/.0050,2.0)),max(exp(-pow(abs(f-.104)/.0034,2.0)),.8*exp(-pow(abs(f-.139)/.0060,2.0)))),hair=smoothstep(.50,.66,rn(vec3(f*1150.0,1.5,2.5)))*.7+smoothstep(.56,.70,rn(vec3(f*2300.0,7.5,4.5)))*.4,mask=smoothstep(.36,.62,rn(vRest*17.0+8.0));
   float milk=clamp(pack*(.62+1.15*hair),0.0,1.0)*mix(.34,1.0,mask)*.70,core=smoothstep(.0045,.017,vAux.y);vec3 T=exp(-vec3(15.0,120.0,215.0)*len*(.85+.75*core));
   vec3 inner=T*through*.62*(1.0-.5*milk)+mix(vec3(.052,.0038,.0018),vec3(.17,.075,.042),milk)*(.55+.45*rn(vRest*38.0));totalEmissiveRadiance+=inner*gain*ao*(1.0-.4*bore);diffuseColor.rgb=mix(mix(vec3(.20,.020,.007),vec3(.105,.0065,.0035),core),vec3(.46,.23,.13),milk)*ao*.55+vec3(.07,.045,.035)*bore*ao;}
  totalEmissiveRadiance+=seen*(.043+.957*fres)*gain*1.5*(1.0-roughnessFactor)*ao;
 }else if(kind==7){vec3 back=reflect(-toEye,normalize(wn+mat3(modelMatrix)*vec3(vRest.xy,0.0)*3.4)),image=relicTint*mix(vec3(.026,.024,.024),vec3(.105,.095,.085),smoothstep(-.5,.45,back.y));
#ifndef RELIC_PHONE
  if(far_<4.0)image=mix(relicCorridor(vFar-modelMatrix[3].xyz+vec3(.45,1.35,0.0),back),image,smoothstep(2.6,4.0,far_));
#endif
  float line=smoothstep(.86,.9,FINE(vec3(vRest.x*900.0+vRest.y*140.0,vRest.y*18.0,1.0)))*near;totalEmissiveRadiance+=image*vec3(.98,.95,.82)*(1.0-.86*worn)*(1.0-.25*line)*gain*2.6;diffuseColor.rgb*=mix(.35,.08,worn);
 }else if(kind==3||kind==4||kind==8||kind==9)totalEmissiveRadiance+=seen*mix(diffuseColor.rgb,vec3(1.0),fres*.5)*metalnessFactor*(1.0-roughnessFactor*.75)*gain*(kind==3?1.3:2.6)*ao*ao+(kind==3?base*.070*gain*ao:vec3(0.0));
 else if(kind==5||kind==6)totalEmissiveRadiance+=diffuseColor.rgb*(relicNight(-wn)*.20+relicNight(wn)*.16+.055*ao)*gain*(kind==6?.55:1.0)*(1.0-char_)+vec3(1.0,.27,.045)*ember*3.2;
 else if(kind==11){float drop=0.0;if(relicCall>0.0&&vAux.z<99.0){float q=1.0-fract(relicTime/6.5+modelMatrix[3].x*.37)*5.909;if(q>0.0)drop=3.0*relicCall*exp(-pow(abs(vPaint.y-q)*16.0,2.0));}totalEmissiveRadiance+=diffuseColor.rgb*(relicNight(wn)*.14+.050)*gain*(1.0+drop)+relicTint*drop*.035*fade;}
 else totalEmissiveRadiance+=diffuseColor.rgb*(relicNight(wn)*.12+.035)*gain+seen*(.04+.96*fres)*(1.0-roughnessFactor)*(1.0-roughnessFactor)*gain*.8*ao;`);
 });
}
