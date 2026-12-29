import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {agedFinish} from './surface-finish.ts';
import {fusumaPaperFinish} from './fusuma-paper.ts';
import {SurfaceLibrary} from './surface-library.ts';
import {composeFinish} from './material-finish.ts';
import {surfaceUV} from './surface-uv.ts';
import {chamferedBox} from './chamfered-box.ts';
import {slidingDoorLeaf} from './sliding-door-leaf.ts';
import {upgradeBlenderGeometry} from './blender-geometry.ts';
import type {DoorSpec} from './shrine-layout.ts';
import type {GraphicsQuality} from './preferences.ts';

export type DoorLook='paper'|'gothic'|'modern';
export type DoorState={spec:DoorSpec;progress:number};
type Sees=(x:number,z:number,floor:number)=>boolean;
/** How far an open leaf has slid into its wall, and how low the plain modern doorway sits. */
const TRAVEL=3.02,MODERN=.86;
/** A handle is a hand wide, yet has more triangles than the rest of its door: beyond these metres nobody misses it. */
const PULL_TO=16;
/** The damp hem of a wall asks for the height in the world; for an instance that takes its own matrix. */
const AGED='vec4(transformed,1.0)';
const photo=(name:string)=>({normal:`/materials/${name}_nor_gl.jpg`,roughness:`/materials/${name}_rough.jpg`});

/** Every sliding door of a stage in four draws: paper, wood, pull and the frame around them. Only doors in sight are
 * packed into the instances, and a matrix is written only when a door comes into view, leaves it or moves. `lift` is the
 * height of the ground where it is not flat. */
export function createDoorLeaves(scene:THREE.Scene,states:readonly DoorState[],look:DoorLook,finish:(material:THREE.MeshStandardMaterial)=>void,lift?:(x:number,z:number,floor?:number)=>number){
 const gothic=look==='gothic',modern=look==='modern';
 const wood=new THREE.MeshStandardMaterial({color:'#251914',roughness:.88,vertexColors:true}),paper=new THREE.MeshStandardMaterial({color:gothic?'#716658':'#b7af9b',roughness:.97,vertexColors:true});
 // The stage paints by name.
 wood.name='wood';paper.name='paper';
 agedFinish(paper,modern?'plaster':gothic?'wood':'paper');if(look==='paper')fusumaPaperFinish(paper);
 composeFinish(paper,'instanced-height-v1',shader=>{shader.vertexShader=shader.vertexShader.replace(AGED,'instanceMatrix*vec4(transformed,1.0)');});
 const metal=new THREE.MeshStandardMaterial({color:gothic?'#55524b':'#5e5141',metalness:.72,roughness:.48,vertexColors:true});
 const surfaces=new SurfaceLibrary([wood,paper],4),planks='/materials/wood_planks_diff.jpg';surfaces.setLightingFinish(finish);if(!gothic)surfaces.preserveBaseFinish(paper);
 if(modern){wood.color.set('#788388');surfaces.add('/materials/urban/concrete_wall_007_diff_1k.jpg',[paper,wood],{tint:'#a0aaa8',normal:'/materials/urban/concrete_wall_007_nor_gl_1k.jpg',roughness:'/materials/urban/concrete_wall_007_rough_1k.jpg',normalStrength:.16,lowSize:256});}
 else{
  surfaces.add(planks,[wood],{tint:gothic?'#837563':'#d9d0c2',...photo('wood_planks'),normalStrength:.65,ultra:{full:'/materials/ultra/wood_planks_diff_2k.jpg',normal:'/materials/ultra/wood_planks_nor_gl_2k.jpg',roughness:'/materials/ultra/wood_planks_rough_2k.jpg'}});
  if(gothic)surfaces.add(planks,[paper],{tint:'#716658',...photo('wood_planks'),normalStrength:.5,preserveFinish:true});
  else surfaces.add('/materials/interior/decrepit_wallpaper/decrepit_wallpaper_diff_1k.jpg',[paper],{tint:'#d7cdb9',normal:'/materials/interior/decrepit_wallpaper/decrepit_wallpaper_nor_gl_1k.jpg',roughness:'/materials/interior/decrepit_wallpaper/decrepit_wallpaper_rough_1k.jpg',normalStrength:.35,lowSize:256});
 }
 const posts=([[-1.76,1.7,0,.48,3.4,.36],[1.76,1.7,0,.48,3.4,.36],[0,3.17,0,4,.48,.34],[0,.035,0,4,.07,.35]] as const).map(([x,y,z,w,h,d])=>{const g=chamferedBox(w,h,d).translate(x,y,z);surfaceUV(g,.38,'timber-photo');return g;});
 const frame=mergeGeometries(posts)!;for(const g of posts)g.dispose();if(modern)frame.scale(1,MODERN,1);
 frame.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(frame.getAttribute('position').count*3).fill(1),3));
 const {paperGeometry,leafWoodGeometry,pullGeometry}=slidingDoorLeaf(gothic);if(!gothic)upgradeBlenderGeometry(pullGeometry,'/models/error/pull.glb');

 const instanced=(geometry:THREE.BufferGeometry,material:THREE.Material,name:string)=>{
  const mesh=new THREE.InstancedMesh(geometry,material,Math.max(1,states.length));mesh.name=name;mesh.count=0;mesh.visible=false;mesh.castShadow=mesh.receiveShadow=true;
  // The instances are picked by sight already, and they stand all around the viewer: one box around them culls nothing.
  mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // The mountain lifts foreign instances once and for all; these carry the height of the ground themselves.
  mesh.userData.mountainTerrain=true;scene.add(mesh);return mesh;
 };
 const leaves=[instanced(paperGeometry,paper,'fusuma-paper'),instanced(leafWoodGeometry,wood,'fusuma-wood')],pulls=instanced(pullGeometry,metal,'fusuma-pull'),frames=instanced(frame,wood,'fusuma-frames'),all=[...leaves,pulls,frames];
 // It lies in a hollow of the leaf and throws no shadow of its own.
 pulls.castShadow=false;
 // Behind the paper lies the board of the leaf, as large as the leaf: its shadow is the shadow of both.
 leaves[0].castShadow=false;
 const places=states.map(({spec:d})=>new THREE.Matrix4().makeRotationY(d.alongX?0:Math.PI/2).setPosition(d.x,(d.floor??0)+(lift?.(d.x,d.z,d.floor)??0),d.z)),leaf=new THREE.Matrix4();
 /** What is packed by one rule: parts that slide, parts that stay, and which door every slot shows how far open. */
 const row=(sliding:THREE.InstancedMesh[],still:THREE.InstancedMesh[],to:number)=>({sliding,still,to,shown:new Int32Array(states.length).fill(-1),slid:new Float64Array(states.length).fill(NaN),count:0});
 const doors=row(leaves,[frames],Infinity),handles=row([pulls],[],PULL_TO);let rehearsing=false;
 const pack=(r:typeof doors,viewer:{x:number;z:number}|null,range:number,sees:Sees|null)=>{
  let n=0,placed=false,moved=false;
  for(let i=0;i<states.length;i++){
   const {spec:d,progress}=states[i];if(viewer&&!(Math.hypot(d.x-viewer.x,d.z-viewer.z)<Math.min(range,r.to)&&sees!(d.x,d.z,d.floor??0)))continue;
   const slot=n++;
   if(r.shown[slot]!==i){r.shown[slot]=i;r.slid[slot]=NaN;placed=true;for(const mesh of r.still)mesh.setMatrixAt(slot,places[i]);}
   if(r.slid[slot]!==progress){r.slid[slot]=progress;moved=true;leaf.makeScale(1,modern?MODERN:1,1);leaf.elements[12]=progress*TRAVEL;leaf.premultiply(places[i]);for(const mesh of r.sliding)mesh.setMatrixAt(slot,leaf);}
  }
  // A ray cast against the instances would otherwise use the sphere around the previous ones.
  if(placed)for(const mesh of r.still){mesh.instanceMatrix.needsUpdate=true;mesh.boundingSphere=null;}
  if(moved)for(const mesh of r.sliding){mesh.instanceMatrix.needsUpdate=true;mesh.boundingSphere=null;}
  if(n!==r.count){r.count=n;for(const mesh of [...r.sliding,...r.still]){mesh.count=n;mesh.visible=n>0;mesh.boundingSphere=null;}}
 };
 const place=(viewer:{x:number;z:number}|null,range:number,sees:Sees|null)=>{pack(doors,viewer,range,sees);pack(handles,viewer,range,sees);};
 return {
  setQuality(quality:GraphicsQuality){surfaces.setQuality(quality);},
  /** Settles when no picture of the doors is on its way. */
  get arrived(){return surfaces.arrived;},
  update(viewer:{x:number;z:number},range:number,sees:Sees){if(!rehearsing)place(viewer,range,sees);},
  /** Shows every door during `draw`, so that their shaders exist even where the night begins without a door in sight. */
  rehearse(draw:()=>void){rehearsing=true;place(null,0,null);try{draw();}finally{rehearsing=false;}},
  get visible(){return doors.count;},
  dispose(){surfaces.dispose();for(const mesh of all){mesh.removeFromParent();mesh.dispose();mesh.geometry.dispose();}for(const m of [wood,paper,metal])m.dispose();},
 };
}
