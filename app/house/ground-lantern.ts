import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import {boulder,set} from './court-shapes.ts';
import {WATER,WET,dealt} from './ground-plan.ts';
/** 石灯籠: lower than a rail, always on the northern rim of its garden. Whoever has noticed that has a compass. */
export const FLAME=.72;const PLINTHS=0x7d3a55;
/** What the same lantern is cut from in each house. */
const stoneOf=(kit:Kit):MaterialKey=>kit.hotel?'parallelPaint':kit.gothic?'concrete':kit.circus?'circusIvoryPaint':kit.stage==='abyss'?'rock':'pavement';
/** Six-sided, with sharp edges, as a mason leaves it: [radius, height] from below. */
function hewn(profile:readonly (readonly [number,number])[],sides:number,turn=0){const g=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),sides).rotateY(turn).toNonIndexed();g.computeVertexNormals();return g;}
/** The stone, and the four windows in which the flame shows. Both around x 0, z 0, standing on y 0. */
export function stoneLantern(plain:boolean){
  const parts=[
    hewn(plain?[[.23,-.05],[.21,.08],[.09,.13],[.08,.44],[.2,.54],[.2,.57],[.12,.57]]:[[.25,-.05],[.25,.05],[.2,.1],[.1,.13],[.082,.17],[.078,.3],[.088,.31],[.088,.35],[.078,.36],[.082,.43],[.19,.53],[.205,.54],[.205,.57],[.12,.57]],6),
    hewn([[.125,.57],[.125,.76]],6),
    hewn(plain?[[.31,.75],[.3,.79],[.07,.87],[.055,.9],[0,.95]]:[[.12,.755],[.315,.765],[.325,.8],[.2,.825],[.11,.86],[.06,.875],[.035,.885],[.055,.905],[.045,.93],[0,.95]],6)];
  const stone=mergeGeometries(parts)!;parts.forEach(g=>g.dispose());
  const windows:THREE.BufferGeometry[]=[],apothem=.125*Math.cos(Math.PI/6);
  for(const k of [0,1,2,3,4,5]){if(k%3===1&&!plain)continue;windows.push(new THREE.PlaneGeometry(.076,.115).translate(0,.665,apothem+.004).rotateY((k+.5)*Math.PI/3));}
  const light=mergeGeometries(windows)!;windows.forEach(g=>g.dispose());return {stone,light};
}
/** Where the lantern of a garden stands, metres. */
export const lanternPlace=([x,z]:readonly [number,number],wet:boolean)=>({x:x*4,z:z*4-2+(wet?.95:1.42)});
export function* raiseLanterns(kit:Kit):Generator<void>{
  const {layout}=kit,made=stoneLantern(kit.mobile),random=dealt(kit,PLINTHS),key=stoneOf(kit);
  for(const g of layout.plan.gardens){
    if(!g.lamp||(layout.structures?.at(g.lamp[0],g.lamp[1])??-1)>=0)continue;const wet=WET.has(g.motif),{x,z}=lanternPlace(g.lamp,wet||g.motif==='shaft'||g.motif==='well');
    kit.level(layout.relief.gardens[g.id].ground);kit.air='garden';
    kit.add(set(made.stone.clone(),x,0,z),key);kit.add(set(made.light.clone(),x,0,z),kit.hotel?'coolLight':'light');
    // In the water it stands on a stone that somebody sank there for it.
    if(wet)kit.add(set(boulder(.8,-WATER+.03,.72,random,kit.mobile?6:9,2),x,WATER,z,random()*6),kit.stage==='abyss'?'rock':'stone');
    kit.air=null;kit.fixture(x,FLAME,z,kit.hotel?'#cfe0e2':undefined,kit.floor,0,3.5);yield;
  }
  made.stone.dispose();made.light.dispose();
}
