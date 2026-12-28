import * as THREE from 'three';
import {cast,Figure,type Being,type Design} from './figures/figure.ts';
import type {Ground} from './figures/stride.ts';
import type {Preferences} from './preferences.ts';
import type {Enemies} from './shrine-gameplay.ts';
import {surfaceTag} from './surface-tag.ts';
import {SurfaceLibrary} from './surface-library.ts';

/** Whether a floor position can be seen from where the visitor stands. */
export type Sees=(x:number,z:number,floor:number)=>boolean;
export type EnemyLook={
 /** The body of a kind. Two worlds may dress one kind differently. */
 design:(kind:string)=>Design;
 /** The light every surface of the world receives. */
 finish:(material:THREE.MeshStandardMaterial)=>void;
 /** Share of the finest shape; phones take fewer triangles. */
 detail?:number;
 /** Height of the ground under a foot, where floors are not level. */
 ground?:Ground;
 /** Kinds that enter later and must be complete before they do. */
 later?:readonly string[];
};
/** Nearer than this a body stays although a corner hides it: a lamp may throw its shadow into view. */
const SHADE=16,ARRIVE=4;
/** Bodies of everything that hunts. Yields after each shape, because modelling one takes a noticeable moment. */
export function* raiseEnemies(scene:THREE.Scene,enemies:Enemies,look:EnemyLook){
 const aura=new THREE.MeshBasicMaterial({name:'enemy-echo',color:'#a7c4c0',transparent:true,opacity:.23,depthWrite:false,depthTest:false,fog:false});
 const bodies=new Map<string,{figure:Figure;echo:THREE.SkinnedMesh;id:number}>(),count=new Map<string,number>(),key=(id:number,kind:string)=>id+':'+kind;
 let enabled=true,stage:THREE.Camera|undefined;
 const add=(id:number,kind:string)=>{
  const nth=count.get(kind)??0,design=look.design(kind);count.set(kind,nth+1);
  const figure=new Figure('horror-'+kind,design,cast(kind,design,look.detail??1,nth),nth),body={figure,echo:figure.echo(aura),id};
  figure.root.visible=false;scene.add(figure.root);bodies.set(key(id,kind),body);return body;
 };
 for(const e of enemies.actors){add(e.id,e.kind);yield 'figure';}
 for(const kind of look.later??[]){add(12,kind);yield 'figure';}
 const all=[...bodies.values()],materials=all.map(b=>b.figure.material);
 // Every body has a material of its own for its own presence; all of them share one program.
 const surfaces=new SurfaceLibrary(materials,4);surfaces.preserveBaseFinish(...materials);
 surfaces.setLightingFinish(material=>{look.finish(material);surfaceTag(material,0);});
 surfaces.add('/materials/textile/rough_linen_diff_1k.jpg',materials,{normal:'/materials/textile/rough_linen_nor_gl_1k.jpg',roughness:'/materials/textile/rough_linen_rough_1k.jpg',normalStrength:.5,preserveFinish:true,lowSize:256});
 const show=(value:boolean)=>{for(const b of all)b.figure.root.visible=value;};
 return {
  get arrived(){return surfaces.arrived;},
  setQuality(quality:Preferences['quality']){surfaces.setQuality(quality);},
  /** Stands one of every figure in front of the camera during `draw`, so that nothing about them is new later on. */
  rehearse(camera:THREE.Camera,draw:()=>void){stage=camera;try{draw();}finally{stage=undefined;show(false);for(const b of all)b.echo.visible=false;}},
  /** Runs `draw` with every actor hidden, for passes that must not capture a moving figure. */
  withoutActors(draw:()=>void){const shown=all.filter(b=>b.figure.root.visible);for(const b of shown)b.figure.root.visible=false;try{draw();}finally{for(const b of shown)b.figure.root.visible=true;}},
  setEnabled(value:boolean){enabled=value;if(!value)show(false);},
  update(time:number,viewer?:{x:number;z:number},range=125,reveal=false,sees:Sees=()=>true){
   if(stage){all.forEach((b,i)=>{const r=b.figure.root;r.visible=b.echo.visible=true;b.figure.uniforms.presence.value=1;r.position.set((i%5-2)*.5,-1.4,-3-(i/5|0)).applyMatrix4(stage!.matrixWorld);});return;}
   show(false);if(!enabled)return;
   for(const e of enemies.actors as Being[]){
    const b=bodies.get(key(e.id,e.kind));if(!b)continue;
    const away=viewer?Math.hypot(e.position.x-viewer.x,e.position.z-viewer.z):0,ring=enemies.ring;
    e.inRing=!!ring&&Math.hypot(e.position.x-ring.center.x,e.position.z-ring.center.z)<ring.radius;
    const drawn=(e.wakeIn??0)<ARRIVE&&away<range&&(reveal||away<SHADE||sees(e.position.x,e.position.z,e.floor));
    // Hidden ones keep their footsteps and clocks, so that nobody replays a whole journey on coming back into view.
    b.figure.animate(e,time,drawn,look.ground);b.figure.root.visible=drawn;b.echo.visible=reveal;
   }
  },
  dispose(){surfaces.dispose();aura.dispose();for(const b of all){b.figure.root.removeFromParent();b.figure.mesh.geometry.dispose();b.figure.dispose();}},
 };
}
export type EnemyBodies=ReturnType<typeof raiseEnemies> extends Generator<unknown,infer R>?R:never;
