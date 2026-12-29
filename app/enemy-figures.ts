import * as THREE from 'three';
import {STAIRS} from './annex.ts';
import {castInSlices,Figure,type Being,type Design} from './figures/figure.ts';
import {composeFinish} from './material-finish.ts';
import {FloorShade,type Print} from './enemy-shade.ts';
import type {Preferences} from './preferences.ts';
import type {GroundHeight} from './relief.ts';
import type {Enemies} from './shrine-gameplay.ts';
import {crawls} from './structures/crouch.ts';
import {leapHeight} from './structures/ride.ts';
import {surfaceTag} from './surface-tag.ts';
import {SurfaceLibrary} from './surface-library.ts';
import {HIGH_STAIRS} from './vertical-layout.ts';

/** Whether a floor position can be seen from where the visitor stands. */
export type Sees=(x:number,z:number,floor:number)=>boolean;
export type EnemyLook={
 /** The body of a kind. Two worlds may dress one kind differently. */
 design:(kind:string)=>Design;
 /** The light every surface of the world receives. */
 finish:(material:THREE.MeshStandardMaterial)=>void;
 /** Share of the finest shape; phones take fewer triangles. */
 detail?:number;
 /** Metres that the picture adds to the flat floor of the rules. */
 ground?:GroundHeight;
 /** Metres of what is laid over the ground floor in rooms; the ground does not know of it. */
 mats?:(x:number,z:number)=>number;
 /** Share of a bent back that a place asks for, 0 to 1. */
 low?:(x:number,z:number,facing:number)=>number;
 /** Kinds that enter later and must be complete before they do. */
 later?:readonly string[];
};
type Body={figure:Figure;echo:THREE.SkinnedMesh;id:number;kind:string;/** Clock of its last step, and whether it was drawn then. */at:number;drawn:boolean;/** How far its back is bent. */bend:number;/** Thickness of the mat it stands on, eased: a body does not hop over an edge as a foot does. */laid:number;/** Feet that can be seen: their bones, how high these are at rest, and where they stand now. */soles:readonly {bone:number;rest:number}[];prints:Print[]};
/** Nearer than this a body stays although a corner hides it: a lamp may throw its shadow into view. */
const SHADE=16,ARRIVE=4;
/** Who is hidden and farther away than this walks by a slower clock: nobody can tell, and it is soon enough for his feet. */
const REMOTE=40,REMOTE_STEP=110;
/** How readily a back bends before a lintel and straightens behind it, a second. */
const BOW=8,/** The same for the step onto a mat. */ONTO=12;
/** Real stairs. The rules climb a ramp, the eye sees steps whose edges lie one rise above it. */
const STEPS=24,FLIGHTS=[...STAIRS.map(s=>({...s,low:0,high:4.8})),...HIGH_STAIRS.map(s=>({...s,low:4.8,high:9.6}))].map(s=>({...s,depth:(s.maxZ-s.minZ)/STEPS,rise:(s.high-s.low)/STEPS}));
/** The flight at a point for somebody at this height, or a pace before and behind it. */
const flightAt=(x:number,z:number,floor:number,pace=0)=>{for(let i=0;i<FLIGHTS.length;i++){const f=FLIGHTS[i];if(x>=f.minX&&x<=f.maxX&&z>=f.minZ-pace&&z<=f.maxZ+pace&&floor>f.low-.02&&floor<f.high+.02)return f;}return null;};
/** Height of the step under a foot whose owner stands at `floor`. */
export function treadHeight(x:number,z:number,floor:number){
 const f=flightAt(x,z,floor,1);if(!f)return floor;
 return z<f.minZ?f.low:z>f.maxZ?f.high:f.low+Math.min(STEPS,Math.floor((z-f.minZ)/f.depth)+1)*f.rise;
}
/** Height at which a body goes up: midway between the ramp and the edges, so that neither foot has to reach far. */
export function bodyHeight(x:number,z:number,floor:number){const f=flightAt(x,z,floor);return f?floor+f.rise/2*Math.min(1,(z-f.minZ)/f.depth,(f.maxZ-z)/f.depth):floor;}
/** The torch falls off with the square of the distance: whoever stands an arm away would be a white hole without a face. For
 * beings its beam grows more gently from ALIKE metres inwards, as if the eye got used to it. It is held back before it falls
 * on them, so that folds, sockets and shadows keep their full depth. The torch is the one cone that starts at the eye. */
const ALIKE='7.0',GENTLE='1.35',BEAM='getSpotLightInfo( spotLight, geometryPosition, directLight );';
/** Mirrors, gilding and white paper must not outdo the lanterns and be given a halo: above SHY light is pressed together and
 * never reaches WHITE. Where a triangle is seen exactly on edge its relief has no direction, and a single such point would be
 * smeared into a hole in the whole picture. */
const SHY='.55',WHITE='.95';
const tame=(material:THREE.MeshStandardMaterial)=>composeFinish(material,'enemy-tame-v3',shader=>{shader.fragmentShader=shader.fragmentShader
 .replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin)
 .replace(BEAM,BEAM+`if(dot(spotLight.position,spotLight.position)<1.0)directLight.color*=pow(min(1.0,length(geometryPosition)/${ALIKE}),${GENTLE});`)
 .replace('#include <opaque_fragment>',`
 outgoingLight=max(outgoingLight,vec3(0.0));float shyPeak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
 if(!(shyPeak<1e4))outgoingLight=vec3(0.0);else if(shyPeak>${SHY})outgoingLight*=(${SHY}+(${WHITE}-${SHY})*(1.0-exp((${SHY}-shyPeak)/(${WHITE}-${SHY}))))/shyPeak;
 #include <opaque_fragment>`);});
/** Bodies of everything that hunts. Yields after each shape, because modelling one takes a noticeable moment. */
export function* raiseEnemies(scene:THREE.Scene,enemies:Enemies,look:EnemyLook){
 const aura=new THREE.MeshBasicMaterial({name:'enemy-echo',color:'#a7c4c0',transparent:true,opacity:.23,depthWrite:false,depthTest:false,fog:false});
 const all:Body[]=[],count=new Map<string,number>(),lift=look.ground??(()=>0),mats=look.mats??(()=>0);
 let enabled=true,stage:THREE.Camera|undefined,standing=0;
 const add=function*(id:number,kind:string){
  const nth=count.get(kind)??0,design=look.design(kind);count.set(kind,nth+1);
  const shape=yield* castInSlices(kind,design,look.detail??1,nth),figure=new Figure('horror-'+kind,design,shape,nth),{rig}=figure,rays=shape.outline.length/shape.sculpt.names.length;
  // Some walk on legs that are only there to move a skirt: what carries no surface throws no shade.
  const soles=rig.joined().filter(l=>l.name.startsWith('leg')&&[l.lower,l.end].some(bone=>Number.isFinite(shape.outline[bone*rays]))).map(l=>({bone:l.end,rest:rig.rested(l.end).y}));
  // It carries the height of its ground itself: feet, hem and hair have to know it, not only the picture.
  figure.root.visible=false;figure.root.userData.lift=0;scene.add(figure.root);all.push({figure,echo:figure.echo(aura),id,kind,at:-Infinity,drawn:false,bend:0,laid:0,soles,prints:soles.map(()=>({x:0,z:0,y:0}))});
 };
 for(const e of enemies.actors){yield* add(e.id,e.kind);yield 'figure';}
 for(const kind of look.later??[]){yield* add(12,kind);yield 'figure';}
 const shade=new FloorShade(all.length);scene.add(shade.mesh);
 const materials=all.map(b=>b.figure.material),kept:boolean[]=all.map(()=>false);
 // Every body has a material of its own for its own presence; all of them share one program.
 const surfaces=new SurfaceLibrary(materials,4);surfaces.preserveBaseFinish(...materials);
 surfaces.setLightingFinish(material=>{look.finish(material);tame(material);surfaceTag(material,0);});
 surfaces.add('/materials/textile/rough_linen_diff_1k.jpg',materials,{normal:'/materials/textile/rough_linen_nor_gl_1k.jpg',roughness:'/materials/textile/rough_linen_rough_1k.jpg',normalStrength:.5,preserveFinish:true,lowSize:256});
 const hide=()=>{shade.mesh.visible=false;for(let i=0;i<all.length;i++)all[i].figure.root.visible=false;};
 /** Actors and bodies come in the same order all night; only the pair of the finale stands apart. */
 const bodyOf=(e:Being,i:number)=>{const b=all[i];if(b&&b.id===e.id&&b.kind===e.kind)return b;for(let k=0;k<all.length;k++)if(all[k].id===e.id&&all[k].kind===e.kind)return all[k];return null;};
 const land=(x:number,z:number)=>lift(x,z,0),underfoot=(x:number,z:number)=>treadHeight(x,z,standing)+lift(x,z,standing)+(standing<.5?mats(x,z):0);
 /** Where the soles of a being are, above the zero of the world. */
 const height=(e:Being)=>{
  const {x,z}=e.position,f=enemies.flights?.size?enemies.flights.get(e.id):undefined;
  return f&&f.clock>f.wait?leapHeight(land,f.from,f.to,f.clock-f.wait,f.seconds):bodyHeight(x,z,e.floor)+lift(x,z,e.floor);
 };
 /** Whoever is under the store walks bent the whole way; everybody else only while a lintel is near. Those that crawl anyway
  * pass as they are. */
 const stoop=(e:Being)=>e.floor>=.5||crawls(e.kind)?0:enemies.den?.bent(e.id,e.position)?1:look.low?.(e.position.x,e.position.z,e.facing)??0;
 /** The rules know one flat floor. For the length of one call the being is lent the height it is drawn at, so that body,
  * feet and cloth reckon in one measure; nobody else can look meanwhile. */
 const move=(b:Body,e:Being,time:number,drawn:boolean)=>{const flat=standing=e.floor,goal=stoop(e),mat=flat<.5?mats(e.position.x,e.position.z):0,seconds=(time-b.at)/1000,eased=seconds>=0&&seconds<.5;b.bend=eased?goal+(b.bend-goal)*Math.exp(-seconds*BOW):goal;b.laid=eased?mat+(b.laid-mat)*Math.exp(-seconds*ONTO):mat;e.floor=height(e)+b.laid;try{b.figure.animate(e,time,drawn,underfoot,b.bend<.002?0:b.bend);}finally{e.floor=flat;}b.at=time;b.drawn=drawn;
  if(!drawn)return;const {root,uniforms,rig,size}=b.figure,s=Math.sin(root.rotation.y)*size,c=Math.cos(root.rotation.y)*size;
  for(let i=0;i<b.soles.length;i++){const {bone,rest}=b.soles[i],m=rig.frames[bone].elements,p=b.prints[i];p.x=root.position.x+m[12]*c+m[14]*s;p.z=root.position.z-m[12]*s+m[14]*c;p.y=root.position.y+(m[13]-rest)*size;}
  at.x=root.position.x;at.y=root.position.y;at.z=root.position.z;at.yaw=root.rotation.y;at.feet=b.prints;at.presence=uniforms.presence.value;shade.add(at,underfoot);
 };
 const at={feet:[] as readonly Print[],x:0,y:0,z:0,yaw:0,presence:1};
 const pose=()=>{shade.begin();all.forEach((b,i)=>{const r=b.figure.root;r.visible=b.echo.visible=true;b.figure.uniforms.presence.value=1;r.position.set((i%5-2)*.5,-1.4,-3-(i/5|0)).applyMatrix4(stage!.matrixWorld);at.x=r.position.x;at.y=r.position.y;at.z=r.position.z;shade.add(at,()=>at.y);});shade.end();};
 const culled=(value:boolean)=>{for(const b of all)b.figure.mesh.frustumCulled=b.echo.frustumCulled=value;};
 return {
  /** Who moves them, for whoever has to look at one of them. */
  enemies,
  /** The bodies, in the order of the actors, the pair of the finale last. */
  shown:()=>all.map(b=>b.figure),
  /** Settles when no picture of theirs is on its way. */
  get arrived(){return surfaces.arrived;},
  setQuality(quality:Preferences['quality']){surfaces.setQuality(quality);for(const b of all)b.figure.fine(quality!=='low'&&(look.detail??1)===1);},
  /** Stands one of every figure in front of the camera during `draw`, so that nothing about them is new later on. Wherever
   * the ground puts them, each one is drawn. */
  rehearse(camera:THREE.Camera,draw:()=>void){stage=camera;culled(false);try{draw();}finally{stage=undefined;culled(true);hide();for(const b of all){b.echo.visible=b.drawn=false;}}},
  /** Runs `draw` with every actor hidden, for passes that must not capture a moving figure. */
  withoutActors(draw:()=>void){
   const shaded=shade.mesh.visible;shade.mesh.visible=false;
   for(let i=0;i<all.length;i++){const r=all[i].figure.root;kept[i]=r.visible;r.visible=false;}
   try{draw();}finally{shade.mesh.visible=shaded;for(let i=0;i<all.length;i++)all[i].figure.root.visible=kept[i];}
  },
  setEnabled(value:boolean){enabled=value;if(!value)hide();},
  update(time:number,viewer?:{x:number;z:number},range=125,reveal=false,sees:Sees=()=>true){
   if(stage){pose();return;}
   hide();if(!enabled)return;
   const actors=enemies.actors as Being[],{ring}=enemies;shade.begin();
   for(let i=0;i<actors.length;i++){
    const e=actors[i],b=bodyOf(e,i);if(!b)continue;const {x,z}=e.position,away=viewer?Math.hypot(x-viewer.x,z-viewer.z):0;
    const drawn=(e.wakeIn??0)<ARRIVE&&away<range&&(reveal||away<SHADE||sees(x,z,e.floor));
    b.figure.root.visible=drawn;b.echo.visible=reveal;
    if(!drawn&&!b.drawn&&away>REMOTE&&time>=b.at&&time-b.at<REMOTE_STEP)continue;
    e.inRing=!!ring&&Math.hypot(x-ring.center.x,z-ring.center.z)<ring.radius;
    // Hidden ones keep their footsteps and clocks, so that nobody replays a whole journey on coming back into view.
    move(b,e,time,drawn);
   }
   shade.end();
  },
  dispose(){surfaces.dispose();shade.dispose();aura.dispose();for(const b of all){b.figure.root.removeFromParent();b.figure.mesh.geometry.dispose();b.figure.dispose();}},
 };
}
export type EnemyBodies=ReturnType<typeof raiseEnemies> extends Generator<unknown,infer R>?R:never;
