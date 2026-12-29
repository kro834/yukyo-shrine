import * as THREE from 'three';
import {SurfaceLibrary} from './surface-library.ts';
import {edgeFinish} from './edge-finish.ts';
import {floorSheen,type FloorMirrorUniforms} from './floor-mirror.ts';
import type {LampFieldUniforms} from './lamp-field-finish.ts';
import {materialTone} from './material-tone.ts';
import {mountainAtmosphere} from './mountain-atmosphere.ts';
import {stageLook} from './stage-look.ts';
import type {StageId} from './stage-profile.ts';
import {surfaceTag} from './surface-tag.ts';
import type {WorldMaterials} from './world-materials.ts';
import {wornFloor} from './worn-floor.ts';

/** Photographs, tints and roughness of every shared surface, and the light finishes that go on top of whatever the
 * photographs change. */
export function dressSurfaces({stage,mats,anisotropy,mobile,lit,lampUniforms,floorUniforms}:{stage:StageId;mats:WorldMaterials;anisotropy:number;mobile:boolean;lit:(material:THREE.MeshStandardMaterial)=>void;lampUniforms:LampFieldUniforms;floorUniforms:FloorMirrorUniforms}){
  const gothic=stage==='orchestra',circus=stage==='circus',parallel=stage==='parallel',mountain=stage==='mountain',hotel=stage==='ultrareal';
  const surfaces=new SurfaceLibrary(Object.values(mats),anisotropy);
  // Paper burns in the colour of the lamp behind it.
  for(const shade of [mats.light,mats.washiLit])shade.emissive.set(stageLook(stage).lamp).lerp(new THREE.Color('#ffffff'),.35);
  if(parallel||hotel){
    const textile='/materials/parallel/dirty_carpet',tile='/materials/parallel/interior_tiles';
    for(const [root,targets,normalStrength] of [[textile,[mats.parallelCarpet,mats.parallelVelvet],.75],[tile,[mats.parallelTiles],.6]] as const)surfaces.add(root+'_diff_1k.jpg',[...targets],{normal:root+'_nor_gl_1k.jpg',roughness:root+'_rough_1k.jpg',normalStrength,lowSize:256,ultra:{full:root+'_diff_2k.jpg',normal:root+'_nor_gl_2k.jpg',roughness:root+'_rough_2k.jpg'}});
    if(hotel){
      // Fine continuous plaster avoids repeating concrete panel seams in a guest room.
      surfaces.add('/materials/clay_plaster_diff.jpg',[mats.parallelPaint,mats.parallelCeiling],{normal:'/materials/clay_plaster_nor_gl.jpg',roughness:'/materials/clay_plaster_rough.jpg',normalStrength:.08,lowSize:256,ultra:{full:'/materials/ultra/clay_plaster_diff_2k.jpg',normal:'/materials/ultra/clay_plaster_nor_gl_2k.jpg',roughness:'/materials/ultra/clay_plaster_rough_2k.jpg'}});
    }else surfaces.add('/materials/urban/concrete_wall_007_diff_1k.jpg',[mats.parallelPaint,mats.parallelCeiling],{normal:'/materials/urban/concrete_wall_007_nor_gl_1k.jpg',roughness:'/materials/urban/concrete_wall_007_rough_1k.jpg',normalStrength:.25,lowSize:256});
  }
  // Paint first, because everything after it reads the finished colour; the mark that tells the glow where lamps are, last.
  // Every finish keeps out of a material that already has it, so this may run again whenever a picture arrives.
  surfaces.setLightingFinish(material=>{
    materialTone(material,stage,material.name);lit(material);floorSheen(material,floorUniforms,!mobile);wornFloor(material,lampUniforms);edgeFinish(material);
    if(mountain&&material===mats.rock)mountainAtmosphere(material);
    surfaceTag(material);
  });
  // These have no photograph of their own, or are nothing without their finish: they keep it even where detail is dear.
  surfaces.preserveBaseFinish(mats.water,mats.tile,mats.light,mats.washiLit,mats.coolLight,mats.circusGlow,mats.circusRed,mats.circusIvory,mats.tatamiTrim,mats.linen,mats.outdoorTimber,mats.moss,mats.gravel,mats.pond,mats.foliage,mats.sign);
  if(hotel)surfaces.preserveBaseFinish(mats.hotelBulb,mats.hotelLampShade);
  const linenTargets=hotel?[mats.hotelLinen,mats.hotelShade,mats.hotelLampShade]:circus?[mats.circusRed,mats.circusIvory]:gothic?[mats.linen]:[mats.tatamiTrim,mats.linen];
  if(linenTargets.length)surfaces.add('/materials/textile/rough_linen_diff_1k.jpg',linenTargets,{normal:'/materials/textile/rough_linen_nor_gl_1k.jpg',roughness:'/materials/textile/rough_linen_rough_1k.jpg',repeat:[1/.2707081393,1/.2712999880],normalStrength:.4,preserveFinish:true,lowSize:256,ultra:{full:'/materials/textile/rough_linen_diff_2k.jpg',normal:'/materials/textile/rough_linen_nor_gl_2k.jpg',roughness:'/materials/textile/rough_linen_rough_2k.jpg'}});
  surfaces.add('/cedar.webp',[mats.red],{bump:.003,tint:gothic?'#462129':undefined});
  surfaces.add('/weathered-concrete.webp',[mats.stone],{bump:.014,tint:'#aaa9a2'});
  surfaces.add('/rusted-steel.webp',[mats.steel],{bump:.008,tint:stage==='abyss'?'#8e9693':'#aab4b2'});
  const photographic=(id:string,targets:THREE.MeshStandardMaterial[],tint:string|undefined,preserveFinish=false,normalStrength=1)=>surfaces.add('/materials/'+id+'_diff.jpg',targets,{tint,normal:'/materials/'+id+'_nor_gl.jpg',roughness:'/materials/'+id+'_rough.jpg',preserveFinish,normalStrength,ultra:['wood_planks','clay_plaster','rust_coarse_01','cobblestone_floor_001'].includes(id)?{full:'/materials/ultra/'+id+'_diff_2k.jpg',normal:'/materials/ultra/'+id+'_nor_gl_2k.jpg',roughness:'/materials/ultra/'+id+'_rough_2k.jpg'}:undefined});
  mats.planks.color.set('#d8c5ad');mats.wood.color.set('#d9d0c2');mats.dark.color.set('#afa596');
  photographic('wood_planks',[mats.planks,mats.wood,mats.dark,mats.outdoorTimber],gothic?'#847d74':undefined,true,.65);
  photographic('rock_face_03',[mats.rock],'#b6b2a7',true,.8);
  mats.plaster.color.set('#c8b49b');photographic('clay_plaster',[mats.plaster,mats.pottery],undefined,true,.6);
  const interior=(id:string,targets:THREE.MeshStandardMaterial[],normalStrength:number,tint:string)=>surfaces.add('/materials/interior/'+id+'/'+id+'_diff_1k.jpg',targets,{tint,normal:'/materials/interior/'+id+'/'+id+'_nor_gl_1k.jpg',roughness:'/materials/interior/'+id+'/'+id+'_rough_1k.jpg',normalStrength,lowSize:256});
  interior('decrepit_wallpaper',[mats.paper],.35,'#d7cdb9');
  interior('tatami_mat',[mats.tatami],.45,'#d2c8a7');
  mats.rust.color.set(stage==='abyss'?'#74685f':'#d0b8a3');photographic('rust_coarse_01',[mats.rust,mats.roofMetal],undefined,false,.7);
  // The jars of the old shops are the glass of medicine bottles, not of a window.
  if(!parallel&&!mountain&&!hotel){mats.glass.color.set('#41392a');mats.glass.opacity=.55;}
  mats.pavement.color.set('#9caaa4');
  photographic('cobblestone_floor_001',[mats.pavement],undefined,true,.9);
  photographic('concrete_floor_worn_001',[mats.concrete],gothic?'#898893':'#c1c1b7',false,.7);
  const wallRoot='/materials/urban/concrete_wall_007';
  if(!gothic)surfaces.add(wallRoot+'_diff_1k.jpg',[mats.concreteWall],{tint:'#b4b6ad',normal:wallRoot+'_nor_gl_1k.jpg',roughness:wallRoot+'_rough_1k.jpg',normalStrength:.65,preserveFinish:true,ultra:{full:wallRoot+'_diff_2k.jpg',normal:wallRoot+'_nor_gl_2k.jpg',roughness:wallRoot+'_rough_2k.jpg'}});
  surfaces.add('/materials/outer/grass_path_2_diff_1k.jpg',[mats.earth],{tint:'#a4a38c',normal:'/materials/outer/grass_path_2_nor_gl_1k.jpg',roughness:'/materials/outer/grass_path_2_rough_1k.jpg',normalStrength:.7,preserveFinish:true});
  if(stage==='outer')surfaces.add('/materials/bank/aerial_grass_rock_diff_1k.jpg',[mats.bank],{normal:'/materials/bank/aerial_grass_rock_nor_gl_1k.jpg',roughness:'/materials/bank/aerial_grass_rock_rough_1k.jpg',normalStrength:.8,preserveFinish:true,lowSize:256,repeat:[.2,.2],ultra:{full:'/materials/bank/aerial_grass_rock_diff_2k.jpg',normal:'/materials/bank/aerial_grass_rock_nor_gl_2k.jpg',roughness:'/materials/bank/aerial_grass_rock_rough_2k.jpg'}});
  if(hotel){const timber='/materials/hotel/dark_wood';surfaces.add(timber+'_diff_1k.webp',[mats.hotelOak],{normal:timber+'_nor_gl_1k.webp',roughness:timber+'_rough_1k.webp',normalStrength:.28,lowSize:256,ultra:{full:timber+'_diff_2k.webp',normal:timber+'_nor_gl_2k.webp',roughness:timber+'_rough_2k.webp'}});mats.parallelPaint.color.set('#8e8c82');mats.parallelVelvet.color.set('#62615a');mats.parallelCarpet.color.set('#837f73');mats.parallelTiles.color.set('#b8b8ac');mats.hotelOak.roughness=.52;}
  mats.concrete.roughness=1;mats.stone.roughness=.78;mats.stone.metalness=0;
  mats.rock.roughness=1;mats.plaster.roughness=1;mats.rust.roughness=1;mats.rust.metalness=0;mats.steel.roughness=.7;mats.steel.metalness=.25;
  return surfaces;
}
