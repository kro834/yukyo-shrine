import * as THREE from 'three';
import {HOTEL_MATERIALS} from './hotel-scenery.ts';
import {PARALLEL_MATERIALS} from './parallel-world.ts';
import {CIRCUS_MATERIALS} from './circus-scenery.ts';
import {circusFabric} from './circus-fabric.ts';
import {circusPaint} from './circus-paint.ts';
import {waterFinish} from './water-finish.ts';
import {bankShoreFinish} from './bank-shore-finish.ts';
import {installBankPathFinish} from './bank-path-finish.ts';
import {outdoorTimberFinish} from './outdoor-timber.ts';
import {reflectedWaterFinish,waterReflectionUniforms} from './outdoor-reflection.ts';
import {agedFinish} from './surface-finish.ts';
import {fabricFinish} from './fabric-finish.ts';
import {terrainFinish} from './terrain-finish.ts';
import {lampFinish} from './lamp-finish.ts';
import {createGardenMaterials,finishGardenMaterials} from './garden-materials.ts';

/** Every shared surface of a place with its own finish. Photographs are added later by the surface library. */
export function createWorldMaterials(reflections:boolean,plain=false){
  const mats={
    ...Object.fromEntries(Object.entries(HOTEL_MATERIALS).map(([key,p])=>[key,new THREE.MeshStandardMaterial(p)])) as Record<keyof typeof HOTEL_MATERIALS,THREE.MeshStandardMaterial>,
    parallelPaint:new THREE.MeshStandardMaterial(PARALLEL_MATERIALS.parallelPaint),
    parallelCarpet:new THREE.MeshStandardMaterial(PARALLEL_MATERIALS.parallelCarpet),
    parallelVelvet:new THREE.MeshStandardMaterial(PARALLEL_MATERIALS.parallelVelvet),
    parallelTiles:new THREE.MeshStandardMaterial(PARALLEL_MATERIALS.parallelTiles),
    parallelBlue:new THREE.MeshStandardMaterial(PARALLEL_MATERIALS.parallelBlue),
    parallelCeiling:new THREE.MeshStandardMaterial(PARALLEL_MATERIALS.parallelCeiling),
    parallelWindow:new THREE.MeshStandardMaterial(PARALLEL_MATERIALS.parallelWindow),
    parallelGreen:new THREE.MeshStandardMaterial(PARALLEL_MATERIALS.parallelGreen),
    circusRed:new THREE.MeshPhysicalMaterial({...CIRCUS_MATERIALS.circusRed,sheen:.35,sheenColor:0xb37277,sheenRoughness:1}),
    circusIvory:new THREE.MeshPhysicalMaterial({...CIRCUS_MATERIALS.circusIvory,sheen:.35,sheenColor:0xd7cbb2,sheenRoughness:1}),
    circusDark:new THREE.MeshStandardMaterial(CIRCUS_MATERIALS.circusDark),
    circusPaint:new THREE.MeshStandardMaterial(CIRCUS_MATERIALS.circusPaint),
    circusIvoryPaint:new THREE.MeshStandardMaterial(CIRCUS_MATERIALS.circusIvoryPaint),
    circusMetal:new THREE.MeshStandardMaterial(CIRCUS_MATERIALS.circusMetal),
    circusBrass:new THREE.MeshStandardMaterial(CIRCUS_MATERIALS.circusBrass),
    circusGlow:new THREE.MeshStandardMaterial(CIRCUS_MATERIALS.circusGlow),
    /** Painted signs and bills of the big top, cut out of one picture (house/big-top-bills.ts). */
    circusBill:new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.93,metalness:0,alphaTest:.5}),
    wood:new THREE.MeshStandardMaterial({color:'#685044',roughness:.9,metalness:0}),
    planks:new THREE.MeshStandardMaterial({color:'#d0bdaa',roughness:1,metalness:0}),
    dark:new THREE.MeshStandardMaterial({color:'#796b5f',roughness:.84}),
    red:new THREE.MeshStandardMaterial({color:'#4e241e',roughness:.74,metalness:0}),
    gold:new THREE.MeshStandardMaterial({color:'#b7934c',metalness:.72,roughness:.3}),
    plaster:new THREE.MeshStandardMaterial({color:'#836244',roughness:.97}),
    washiLit:new THREE.MeshStandardMaterial({color:'#b58e58',emissive:'#c27b35',emissiveIntensity:.32,roughness:.96}),
    paper:new THREE.MeshStandardMaterial({color:'#999487',emissive:'#908b70',emissiveIntensity:.015,roughness:1}),
    pavement:new THREE.MeshStandardMaterial({color:'#a0a19a',roughness:1,metalness:0}),
    stone:new THREE.MeshStandardMaterial({color:'#404747',roughness:.38,metalness:.15}),
    black:new THREE.MeshStandardMaterial({color:'#0b1011',roughness:.78}),
    light:new THREE.MeshStandardMaterial({color:'#b2a188',emissive:'#ffdbab',emissiveIntensity:1.35,roughness:.94}),
    rope:new THREE.MeshStandardMaterial({color:'#b19d78',roughness:1}),
    tatami:new THREE.MeshStandardMaterial({color:'#727253',roughness:.95}),
    tatamiTrim:new THREE.MeshStandardMaterial({color:'#243421',roughness:1}),
    linen:new THREE.MeshStandardMaterial({color:'#8f8570',roughness:1}),
    concrete:new THREE.MeshStandardMaterial({color:'#454946',roughness:.94}),
    concreteWall:new THREE.MeshStandardMaterial({color:'#b4b6ad',roughness:1}),
    civicPaint:new THREE.MeshStandardMaterial({color:'#414b47',roughness:.76,metalness:.04}),
    civicEnamel:new THREE.MeshStandardMaterial({color:'#a0a99e',roughness:.54,metalness:.04}),
    civicGlass:new THREE.MeshPhysicalMaterial({color:'#b6c5c0',roughness:.29,metalness:0,transparent:true,opacity:.23}),
    rust:new THREE.MeshStandardMaterial({color:'#713d27',roughness:.85,metalness:.4}),
    steel:new THREE.MeshStandardMaterial({color:'#29393c',roughness:.56,metalness:.8}),
    tile:new THREE.MeshStandardMaterial({color:'#829791',roughness:.32,metalness:0}),
    water:new THREE.MeshStandardMaterial({color:'#0b2224',roughness:.16,metalness:0}),
    coolLight:new THREE.MeshStandardMaterial({color:'#a1b3af',emissive:'#d7e6df',emissiveIntensity:1.2,roughness:.64}),
    vermilion:new THREE.MeshStandardMaterial({color:'#8e2a1a',roughness:.46}),
    candyRed:new THREE.MeshStandardMaterial({color:'#b83b38',roughness:.42}),
    candyYellow:new THREE.MeshStandardMaterial({color:'#d8af49',roughness:.48}),
    candyBlue:new THREE.MeshStandardMaterial({color:'#438eac',roughness:.38}),
    candyPink:new THREE.MeshStandardMaterial({color:'#b86a8c',roughness:.45}),
    glass:new THREE.MeshPhysicalMaterial({color:'#80a99e',roughness:.12,metalness:0,transparent:true,opacity:.55}),
    rock:new THREE.MeshStandardMaterial({color:'#525b59',roughness:.91}),
    earth:new THREE.MeshStandardMaterial({color:'#443d2b',roughness:1}),
    bank:new THREE.MeshStandardMaterial({color:'#b0b8a4',roughness:1}),
    roofMetal:new THREE.MeshStandardMaterial({color:'#616e6a',roughness:.88,metalness:.12}),
    outdoorTimber:new THREE.MeshStandardMaterial({color:'#b3b4ad',roughness:.98,vertexColors:true}),
    pottery:new THREE.MeshPhysicalMaterial({color:'#637066',roughness:.42,metalness:0,ior:1.48,clearcoat:.8,clearcoatRoughness:.23}),
    grass:new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.94,vertexColors:true,side:THREE.DoubleSide}),
    ...createGardenMaterials(),
  };
  for(const [name,material] of Object.entries(mats))material.name=name;
  agedFinish(mats.wood,'wood');agedFinish(mats.dark,'wood');agedFinish(mats.paper,'paper');agedFinish(mats.plaster,'plaster');agedFinish(mats.tatami,'tatami');
  fabricFinish(mats.tatamiTrim,false,true);mats.tatamiTrim.color.set('#243421');
  fabricFinish(mats.linen,false,true);mats.linen.color.set('#8f8570');
  agedFinish(mats.concreteWall,'plaster');agedFinish(mats.civicPaint,'lacquer');agedFinish(mats.civicEnamel,'lacquer');
  agedFinish(mats.red,'lacquer');agedFinish(mats.tile,'tile');agedFinish(mats.planks,'wood');agedFinish(mats.pavement,'stone');
  terrainFinish(mats.earth);terrainFinish(mats.rock);terrainFinish(mats.bank);bankShoreFinish(mats.bank);
  const syncBankPath=installBankPathFinish(mats.bank,mats.earth);
  const waterClock={value:0};waterFinish(mats.water,waterClock);finishGardenMaterials(mats,waterClock,{plain});
  const waterReflection=waterReflectionUniforms();
  if(reflections)reflectedWaterFinish(mats.water,waterReflection);
  lampFinish(mats.light,'paper');lampFinish(mats.washiLit,'paper');lampFinish(mats.coolLight,'diffuser');
  lampFinish(mats.circusGlow,'diffuser');
  for(const m of [mats.circusRed,mats.circusIvory])circusFabric(m);
  outdoorTimberFinish(mats.outdoorTimber);
  agedFinish(mats.circusDark,'wood');agedFinish(mats.circusMetal,'lacquer');
  circusPaint(mats.circusPaint);
  agedFinish(mats.circusIvoryPaint,'lacquer');
  return {mats,waterClock,waterReflection,syncBankPath};
}
export type WorldMaterials=ReturnType<typeof createWorldMaterials>['mats'];
export type MaterialKey=keyof WorldMaterials;
