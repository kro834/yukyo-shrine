import * as THREE from 'three';
import {composeFinish} from './material-finish.ts';
import {LAMP_CONE} from './fixture-shadow.ts';
import {LAMP_SOFTNESS,OPEN_BOARDS,type LampField,type Region} from './lamp-field.ts';
import {NIGHT_BOUNDS,NIGHT_LIGHT as N} from './open-air.ts';

/** Uniforms shared by every material of a world. */
export type LampFieldUniforms={lampField:{value:THREE.DataArrayTexture};lampTint:{value:THREE.DataArrayTexture};/** Trodden lines and the glow of paper shades, see `LampField.notes`. */lampNotes:{value:THREE.DataArrayTexture};lampGrid:{value:THREE.Vector4};
 /** Gain, the share of the light that comes back from walls and floors, what a dark-adapted eye makes out close by, and how brightly all shades glow. */lampMix:{value:THREE.Vector4};
 /** The lamp that is drawn as a real, shadow-casting light at the moment, and how much of it. */lampOwner:{value:THREE.Vector4};
 /** What the hour does to the colour of every lamp at once. */lampTone:{value:THREE.Vector3};
 /** Faint light of the open sky. */lampSky:{value:THREE.Color};
 /** Seconds and depth of the hotel's slow voltage sag. */lampSag:{value:THREE.Vector2};
 /** Where the flashlight's beam lands, how wide the lit patch is (in square metres), and the light it throws back. */torchSpot:{value:THREE.Vector4};torchSpotColor:{value:THREE.Color};
 /** Lamps whose reflection runs along the floor: place and presence, light, and how many of them count. */streakLamp:{value:THREE.Vector4[]};streakColor:{value:THREE.Color[]};streakCount:{value:number}};
/** The arrays are always this long: what a quality level uses is a number, not another shader. */
export const STREAK_SLOTS=8;
const empty=(type:THREE.TextureDataType,data:Uint16Array|Uint8Array,format:THREE.PixelFormat=THREE.RGBAFormat)=>{const t=new THREE.DataArrayTexture(data as Uint16Array<ArrayBuffer>,1,1,1);t.type=type;t.format=format;t.unpackAlignment=1;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;};
export function lampFieldUniforms():LampFieldUniforms{return {lampField:{value:empty(THREE.HalfFloatType,new Uint16Array(4))},lampTint:{value:empty(THREE.UnsignedByteType,new Uint8Array(4))},lampNotes:{value:empty(THREE.UnsignedByteType,new Uint8Array([255,255]),THREE.RGFormat)},lampGrid:{value:new THREE.Vector4(0,0,1,1)},
 lampMix:{value:new THREE.Vector4(0,.2,0,1)},lampOwner:{value:new THREE.Vector4(0,-99,0,0)},lampTone:{value:new THREE.Vector3(1,1,1)},lampSky:{value:new THREE.Color(0,0,0)},lampSag:{value:new THREE.Vector2(0,0)},
 torchSpot:{value:new THREE.Vector4(0,-99,0,1)},torchSpotColor:{value:new THREE.Color(0,0,0)},streakLamp:{value:Array.from({length:STREAK_SLOTS},()=>new THREE.Vector4())},streakColor:{value:Array.from({length:STREAK_SLOTS},()=>new THREE.Color(0,0,0))},streakCount:{value:0}};}
/** Keeps the graphics card's copy of a lamp field in step with doors opening and lamps dying. */
export function lampFieldTextures(u:LampFieldUniforms,field:LampField,gain=1){
 const {width,height,layers}=field,tune=<T extends THREE.Texture>(t:T,type:THREE.TextureDataType,format:THREE.PixelFormat)=>{t.type=type;t.format=format;t.unpackAlignment=1;return t;};
 const make=(source:Uint16Array|Uint8Array,type:THREE.TextureDataType,depth:number,format:THREE.PixelFormat=THREE.RGBAFormat)=>{const t=tune(new THREE.DataArrayTexture(source as Uint16Array<ArrayBuffer>,width,height,depth),type,format);t.minFilter=t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;t.generateMipmaps=false;t.needsUpdate=true;return t;};
 u.lampField.value.dispose();u.lampTint.value.dispose();u.lampNotes.value.dispose();
 const light=u.lampField.value=make(field.light,THREE.HalfFloatType,layers+(field.liftLayer===null?0:1)),tint=u.lampTint.value=make(field.tint,THREE.UnsignedByteType,layers),notes=u.lampNotes.value=make(field.notes,THREE.UnsignedByteType,layers,THREE.RGFormat);
 u.lampGrid.value.set(field.minX,field.minZ,1/field.metres[0],1/field.metres[1]);u.lampMix.value.x=gain;
 // Never uploaded themselves: they only hand three the arrays to copy a patch from.
 const patch=(t:THREE.DataArrayTexture)=>tune(new THREE.DataTexture(t.image.data as Uint16Array<ArrayBuffer>,width,height),t.type,t.format as THREE.PixelFormat),pair=(t:THREE.DataArrayTexture)=>[patch(t),t] as const,lamps=[pair(light),pair(tint)],marks=[pair(notes)],box=new THREE.Box3(),to=new THREE.Vector3();
 const send=(renderer:THREE.WebGLRenderer,list:Region[],pairs:typeof lamps)=>{for(const r of list){box.min.set(r.x1,r.z1,r.layer);box.max.set(r.x2,r.z2,r.layer+1);to.set(r.x1,r.z1,r.layer);for(const [from,texture] of pairs)renderer.copyTextureToTexture(from,texture,box,to);}list.length=0;};
 return {
  /** Sends the changed patches. */
  update(renderer:THREE.WebGLRenderer){send(renderer,field.dirty,lamps);send(renderer,field.dirtyNotes,marks);},
  dispose(){light.dispose();tint.dispose();notes.dispose();},
 };
}
/** Which storey of the map a point belongs to, counted from the ground beneath it. `lift` is the map's layer that holds
 * the height of that ground, or null where every floor is flat. Needs `lampField` and `lampGrid`. */
export const lampLevelGLSL=(lift:number|null)=>`float lampGround(vec3 p){return ${lift===null?'0.0':`textureLod(lampField,vec3((p.xz-lampGrid.xy)*lampGrid.zw,${lift.toFixed(1)}),0.0).r`};}
float lampStorey(float above){return step(4.62,above)+step(9.42,above);}
float lampLevel(vec3 p){return lampStorey(p.y-lampGround(p));}
`;
const begin=THREE.ShaderChunk.lights_fragment_begin;
const direct='RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
/** The same district voltage curve as `hotelVoltage`, evaluated where the lamp hangs. */
export const SAG=`float lampVoltage(vec3 at){float s=abs(floor((at.x+2.)/16.)+floor((at.z+2.)/16.)*7.+floor(at.y/4.8)*13.),t=mod(lampSag.x+s*17.31,76.);return 1.-lampSag.y*.84*smoothstep(0.,1.6,t)*(1.-smoothstep(4.,6.8,t));}\n`;
/** How much stronger the moon shines on a house with gardens than on open country, and on what lies under its eaves: boards
 * are three times darker than gravel, clouds and the low moon take most of it away, and a lantern always hangs beside them.
 * There it is bluer as well, because brown wood turns the colour of the moon into grey. Chosen by pictures under a cloud that left
 * .40 of the light (garden 2, boards 15 22 34), written here for the clear moon under which a night begins. `bridge` is wood under
 * the open sky: out there the whole deck shines, and with the strength of the patches indoors it would outshine every lamp. */
const MOON={garden:'0.8',boards:'vec3(6.0,8.8,13.6)',bridge:'vec3(2.8,4.0,6.0)'};
/** Metres of height over which the edge of a moon shadow fades, on the bright side of it: moonlight that only grazes the boards
 * would lie along a wall as a pale line. Every roof is a box to the map; a softer edge hides its corners. Less than the depth of
 * `NIGHT_BOUNDS.least`, or open ground would never be fully lit. */
const DUSK='.45';
/** Metres that a ray towards the moon climbs and drifts west for every metre it goes north. */
const CLIMB=N.y/-N.z,DRIFT=N.x/N.z,HIGH=(lip:number,eaves:number)=>(lip-eaves*CLIMB).toFixed(3);
/** The cell a surface belongs to is the one it looks into. The rock of a cave bulges up to half a metre behind the border of its cell, and there
 * a hand's width before the surface is still the hill: read from that, the ground lay metres lower, the lamp was looked for on the storey above,
 * and black patches with an edge as if cut out lay on walls and vaults. */
const ROOM='floor(cell+lampFace.xz*.06)';
/** Between a garden and a roof the map would mix two grounds, up to three metres apart, and the first hand of boards behind
 * a rail would lie in moonlight. So the last quarter of a metre before the border of a cell is read from within that cell. Only
 * the height of a ground that climbs evenly from one cell into the next keeps the mixture, or lamplight would step on every slope. */
const OWN_CELL=(lift:number)=>`{vec2 cells=.25/lampGrid.zw,cell=(lampFrom.xz-lampGrid.xy)*.25,rim=.5*cells/vec2(textureSize(lampField,0).xy),off=.5-abs(fract(cell)-.5);lampBrink=4.0*min(off.x,off.y);if(any(lessThan(off,rim))){vec2 room=${ROOM};vec4 own=textureLod(lampField,vec3((room+clamp(cell-room,rim,1.0-rim))/cells,${lift.toFixed(1)}),0.0);lampEarth=vec4(abs(own.r-lampEarth.r)<.13?lampEarth.r:own.r,own.gba);}}`;
/** The map ends no texel at a wall: the last hand of floor before it, and whatever stands in that hand, mixed in the light of the room
 * behind. In a dark room that was a bright hair along every skirting, corner post and door frame. Within one room the light never leaps
 * by half from one texel to the next, so where the far side of a border is that much brighter, a wall stands on it, and the place is
 * read from within its own cell. A darker neighbour may stay: it only draws a soft shade into the corner. */
const OWN_ROOM=`{vec2 cells=.25/lampGrid.zw,cell=(lampFrom.xz-lampGrid.xy)*.25,rim=.5*cells/vec2(textureSize(lampField,0).xy),off=.5-abs(fract(cell)-.5);
  if(any(lessThan(off,rim))){
   vec2 room=${ROOM};vec3 homeUv=vec3((room+clamp(cell-room,rim,1.0-rim))/cells,lampUv.z);vec4 home=textureLod(lampField,homeUv,0.0);
   // What arrives there from a lamp two metres and more above the texel; where no lamp reaches, nothing over nearly nothing.
   float here=lampSample.w*lampSample.w*lampSample.w/(dot(lampSample.xyz,lampSample.xyz)+4.0*lampSample.w*lampSample.w+1e-9),there=home.w*home.w*home.w/(dot(home.xyz,home.xyz)+4.0*home.w*home.w+1e-9);
   if(here>there*1.12+1e-5){float leap=smoothstep(1.12,1.3,here/max(there,1e-7));lampSample=mix(lampSample,home,leap);lampHue=vec4(mix(lampHue.rgb,textureLod(lampTint,homeUv,0.0).rgb,leap),lampHue.a);}
  }
 }`;
/** Moon and open sky at a surface, from what `LampField.light` says about the ground below it: over the rail, under the
 * eaves and between the posts, at the height where the surface is. What faces the sky from the top of a roof lies outside. */
const NIGHT=`
 if(lampMix.x>0.0&&lampEarth.a>=0.0){
  // The map is read a little off the surface; along the ray to the moon that place lies higher or lower.
  float nightY=lampAt.y-lampLow+${(.36*CLIMB).toFixed(4)}*-lampFace.z,nightTop=step(max(${NIGHT_BOUNDS.indoors.toFixed(1)},lampEarth.g),nightY)*smoothstep(.2,.3,lampFace.y);
  lampAir=max(lampEarth.a,nightTop);lampMoon=smoothstep(0.0,${DUSK},nightY-lampEarth.g)*max(nightTop,smoothstep(0.0,${DUSK},lampEarth.b-nightY));
  // Between a rail and the hood over it the moon sometimes finds a slit of a hand's width. On the boards that is a pale line, not light.
  lampMoon*=max(nightTop,smoothstep(.3,.8,lampEarth.b-lampEarth.g));
  if(lampMoon>0.0&&lampAir<.9){
   float back=mod(lampFrom.z+2.0,4.0),rise=lampEarth.b+back*${CLIMB.toFixed(4)};
   if(min(abs(rise-${HIGH(N.lip,N.eaves)}),abs(rise-${HIGH(N.hallLip,N.hallEaves)}))<.15){float post=abs(mod(lampAt.x-(lampAt.z-lampFrom.z+back)*${DRIFT.toFixed(4)},2.0)-1.0);lampMoon*=smoothstep(.07-back*.008,.09+back*.012,post);}
  }
  lampOpen=min(1.0,${N.sky}*lampAir+${(1-N.sky).toFixed(2)}*lampMoon);lampSilver=mix(mix(${MOON.boards},${MOON.bridge},smoothstep(.35,.7,lampAir)),vec3(${MOON.garden}),smoothstep(${(OPEN_BOARDS+.01).toFixed(2)},.99,lampAir));
  // Posts, window frames and the ends of planks stand on the border of their cell and look along it. They are garden wood like the
  // face beside them; with the strength of the boards inside each of them was a white line one pixel wide.
  if(abs(lampFace.y)<.5)lampSilver=mix(vec3(${MOON.garden}),lampSilver,smoothstep(.12,.26,lampBrink));
 }`;
/** A lamp under a roof reaches the garden over the sill of a window or a rail, and the map knows no heights. Close to the house what
 * stands upright lies in the shadow of the wall below that sill: there the lamp is seen steeper than .66 in 1, or one metre and a half
 * lower at the edge of its own cell. Where a stage has no night the map says −1 instead of a share of the sky, and the lamp's own
 * openness tells whether it hangs under a roof: on a mountain none does. */
const SILL=(lift:number)=>`if(lampAir>.9&&lampFace.y<.5){float steep=lampVector.y-.66*max(abs(lampVector.x),abs(lampVector.z));if(steep>-.2){vec2 hangs=(lampPlace.xz-lampGrid.xy)*lampGrid.zw;float roof=textureLod(lampField,vec3(hangs,${lift.toFixed(1)}),0.0).a;if((roof<0.0?textureLod(lampTint,vec3(hangs,0.0),0.0).a:roof)<.5)lampLit*=1.0-.9*smoothstep(-.2,.2,steep);}}`;
function lightLoop(sag:boolean,lift:number|null){
 // Most lights miss most pixels: skip the reflection model where a light contributes nothing.
 let chunk=begin.split(direct).join('if ( directLight.visible ) { '+direct+' }');
 const must=(from:string,to:string)=>{if(!chunk.includes(from))throw new Error('three light chunk changed: '+from.slice(0,60));chunk=chunk.replace(from,to);};
 // A joint or a rounded arris can bend a normal past the eye. No surface one sees looks away from it. `lampLean` is how far a pixel
 // still faces the way its surface does: the narrow streak of a far lamp on a normal that points anywhere is one white pixel, and
 // a row of them ran along every seam of a floor.
 must('normalize( vViewPosition );','normalize( vViewPosition );float lampTurned=dot(geometryNormal,geometryViewDir);if(lampTurned<.08)geometryNormal=normalize(geometryNormal+geometryViewDir*(.08-lampTurned));float lampLean=dot(geometryNormal,nonPerturbedNormal);');
 must('IncidentLight directLight;',`IncidentLight directLight;
 vec3 lampAt=cameraPosition+(vec4(geometryPosition,0.0)*viewMatrix).xyz,lampFace=(vec4(nonPerturbedNormal,0.0)*viewMatrix).xyz,lampFrom=lampAt+lampFace*.36;
 // Read on the lit side of the surface, never inside the wall it belongs to.
 ${lift===null?'float lampLow=0.0;':`float lampBrink=2.0;vec4 lampEarth=textureLod(lampField,vec3((lampFrom.xz-lampGrid.xy)*lampGrid.zw,${lift.toFixed(1)}),0.0);${OWN_CELL(lift)}float lampLow=lampEarth.r;`}vec3 lampUv=vec3((lampFrom.xz-lampGrid.xy)*lampGrid.zw,lampStorey(lampFrom.y-lampLow));
 vec4 lampSample=textureLod(lampField,lampUv,0.0),lampHue=textureLod(lampTint,lampUv,0.0);${OWN_ROOM}
 float lampOpen=lampMix.x>0.0?lampHue.a:1.0,lampLit=lampSample.w*lampMix.x,lampMoon=lampOpen,lampAir=lampOpen;vec3 lampBounce=vec3(0.0),lampSilver=vec3(1.0);${lift===null?'':NIGHT}
 if(lampLit>.0005){
  vec3 lampOffset=lampSample.xyz/lampSample.w,lampPlace=vec3(lampFrom.x+lampOffset.x,lampLow+lampUv.z*4.8+lampOffset.z,lampFrom.z+lampOffset.y),lampVector=lampPlace-lampAt;
  ${lift===null?'':SILL(lift)}
  ${sag?'lampLit*=lampVoltage(lampPlace);':''}
  // One lamp nearby is drawn as a real light with shadows; the map steps back around it, but only within that light's
  // cone, or the walls beside the lamp would darken as one walks up to it.
  vec3 lampUnder=lampOwner.xyz-vec3(0.0,${LAMP_CONE.drop.toFixed(2)},0.0)-lampAt;float lampCone=smoothstep(${Math.cos(LAMP_CONE.angle).toFixed(4)},${Math.cos(LAMP_CONE.angle*(1-LAMP_CONE.penumbra)).toFixed(4)},lampUnder.y*inversesqrt(dot(lampUnder,lampUnder)+1e-4));
  float lampSquare=dot(lampVector,lampVector),lampShare=1.0-lampOwner.w*lampCone*(1.0-smoothstep(.8,3.0,distance(lampPlace,lampOwner.xyz)));vec3 lampColor=lampHue.rgb*lampHue.rgb*lampTone*lampLit;
  lampBounce=lampColor*lampMix.y/(lampSquare+5.0);
  directLight.direction=normalize((viewMatrix*vec4(lampVector,0.0)).xyz);directLight.color=lampColor*lampShare/(lampSquare+${(LAMP_SOFTNESS**2).toFixed(4)});directLight.visible=true;
  ${direct}
 }
 // Far lamps run along a smooth floor toward the eye. The map already draws the ones close to the surface.
 if(lampFace.y>.72&&material.roughness<.68){
  PhysicalMaterial lampFloor=material;lampFloor.roughness=max(material.roughness,.22);float lampGloss=(1.0-smoothstep(.52,.68,material.roughness))*LAMP_STREAK_KEEP;
  for(int i=0;i<streakCount;i++){
   vec3 to=streakLamp[i].xyz-lampAt;float r2=dot(to,to),far=smoothstep(9.0,49.0,r2)*streakLamp[i].w*lampGloss*smoothstep(.8,.95,lampLean);if(far<.01)continue;
   to*=inversesqrt(r2);${sag?'far*=lampVoltage(streakLamp[i].xyz);':''}
   reflectedLight.directSpecular+=streakColor[i]*lampTone*(lampMix.x*far*max(dot(lampFace,to),0.0)/(r2+${(LAMP_SOFTNESS**2).toFixed(4)}))*BRDF_GGX(normalize((viewMatrix*vec4(to,0.0)).xyz),geometryViewDir,geometryNormal,lampFloor);
  }
 }`);
 // Moonlight only falls where the moon is to be seen.
 must('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight );directLight.color*=lampSilver*lampMoon;directLight.visible=lampMoon>0.0;');
 must('vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );',`vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );irradiance+=lampBounce+lampSky*lampAir*(.55+.45*lampFace.y)+vec3(.60,.80,1.0)*(lampMix.z*(.4+.6*saturate(dot(geometryNormal,geometryViewDir)))/(dot(geometryPosition,geometryPosition)+3.0));
 // What the flashlight hits lights the room around it.
 if(torchSpotColor.g>0.0){vec3 to=torchSpot.xyz-lampAt;float r2=dot(to,to);irradiance+=torchSpotColor*((.3+.7*max(dot(lampFace,to)*inversesqrt(r2+1e-4),0.0))/(r2+torchSpot.w));}`);
 // The flank of a board seen edge-on is one pixel whose place in the world is a guess: it must not bring in light from elsewhere.
 return chunk+`
 {float lampEdge=lampFace.y>.72?1.0:smoothstep(0.0,.03,abs(dot(nonPerturbedNormal,geometryViewDir)));reflectedLight.directDiffuse*=lampEdge;reflectedLight.directSpecular*=lampEdge*smoothstep(.1,.5,lampLean);}`;
}
/** The reflection table has one level, and lights are now evaluated behind branches where derivatives are undefined. */
const table=()=>{const from=/texture2D\( dfgLUT, (vec2\( [\w.]+, \w+ \)) \)/g,chunk=THREE.ShaderChunk.lights_physical_pars_fragment,next=chunk.replace(from,'textureLod( dfgLUT, $1, 0.0 )');if(next.includes('texture2D( dfgLUT')||next===chunk)throw new Error('three light chunk changed: dfgLUT');return next;};
/** Three's bump map ends in nothing divided by nothing where a face is seen exactly edge-on. One such pixel is enough: the
 * floor's picture and the glow around lamps are blurred step by step, and it spreads over half the screen. */
const relief=()=>{const chunk=THREE.ShaderChunk.bumpmap_pars_fragment,next=chunk.replace('return normalize( abs( fDet ) * surf_norm - vGrad );','vec3 bent = abs( fDet ) * surf_norm - vGrad;return dot( bent, bent ) > 0.0 ? normalize( bent ) : surf_norm;');if(next===chunk)throw new Error('three bump chunk changed: perturbNormalArb');return next;};
/** Finishes are stacked in no fixed order, so what builds on `lampLevel` is declared behind everybody's uniforms. */
export const PARS_END='#include <clipping_planes_pars_fragment>';
/** Reads `LampField.notes` where a surface stands; for materials that carry the lamp field as well. */
export const LAMP_NOTES=`#ifndef LAMP_NOTES
#define LAMP_NOTES
uniform sampler2DArray lampNotes;
vec2 lampNote(vec3 p){return textureLod(lampNotes,vec3((p.xz-lampGrid.xy)*lampGrid.zw,lampLevel(p)),0.0).rg;}
#endif
`;
const patched=new Map<string,string>();let physical:string|undefined,bump:string|undefined;
export type LampFinishOptions={/** The hotel's voltage curve. */sag?:boolean;/** `LampField.liftLayer`. */lift?:number|null};
/** The single lighting model for every material: every lamp through the map, bounced light, open sky, and the reflections
 * of far lamps on floors. */
export function lampFieldFinish(material:THREE.MeshStandardMaterial,uniforms:LampFieldUniforms,{sag=false,lift=null}:LampFinishOptions={}):void{
 composeFinish(material,'lamp-field-v11'+(sag?'-sag':'')+(lift===null?'':'-lift'+lift),shader=>{
  Object.assign(shader.uniforms,uniforms);const kind=sag+'|'+lift;let loop=patched.get(kind);if(!loop)patched.set(kind,loop=lightLoop(sag,lift));
  // A shade finish that ran before this one asks how brightly the lamp inside burns.
  const shade=shader.fragmentShader.includes('LAMP_SHADE');
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <common>',`#include <common>
uniform highp sampler2DArray lampField;
uniform sampler2DArray lampTint;
uniform vec4 lampGrid;
uniform vec4 lampMix;
uniform vec4 lampOwner;
uniform vec3 lampTone;
uniform vec3 lampSky;
uniform vec4 torchSpot;
uniform vec3 torchSpotColor;
uniform vec4 streakLamp[${STREAK_SLOTS}];
uniform vec3 streakColor[${STREAK_SLOTS}];
uniform int streakCount;
#ifndef LAMP_STREAK_KEEP
#define LAMP_STREAK_KEEP 1.0
#endif
${lampLevelGLSL(lift)}${sag?'uniform vec2 lampSag;\n'+SAG:''}`)
   .replace(PARS_END,shade?PARS_END+'\n'+LAMP_NOTES+'#define LAMP_SHADE (lampNote((vec4(-vViewPosition,0.0)*viewMatrix).xyz+cameraPosition).g*lampMix.w)\n':PARS_END)
   .replace('#include <lights_physical_pars_fragment>',physical??=table())
   .replace('#include <bumpmap_pars_fragment>',bump??=relief())
   .replace('#include <lights_fragment_begin>',loop);
 });
}
