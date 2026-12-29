import * as THREE from 'three';
import type {Cell,Room} from './shrine-layout.ts';
import {drownedTown} from './parallel/below.ts';
import {surfaceUV} from './surface-uv.ts';

export const PARALLEL_AREAS={office:'不在の事務棟',hotel:'午前零時のホテル',pool:'閉館後の屋内プール',service:'配管の臓腑',station:'終点のない地下駅',home:'誰かの帰宅を待つ家',arcade:'裏返った商店街',bridge:'宙吊りの渡り場',garden:'空に置き忘れた庭園'} as const;
export type ParallelArea=keyof typeof PARALLEL_AREAS;
export function parallelArea(kind:string):ParallelArea{return ({hall:'office',passage:'office',stone:'hotel',bath:'pool',factory:'service',cistern:'station',shop:'home',yokocho:'arcade',cave:'bridge',field:'garden'} as Record<string,ParallelArea>)[kind]??'office';}
export const PARALLEL_MATERIALS={
 parallelPaint:{color:'#b4b09d',roughness:.94},parallelCarpet:{color:'#a3976d',roughness:1},parallelVelvet:{color:'#594049',roughness:1},
 parallelTiles:{color:'#b6c4bd',roughness:.28},parallelBlue:{color:'#467d82',roughness:.25},parallelCeiling:{color:'#b4b6ad',roughness:.98},
 parallelWindow:{color:'#758797',emissive:'#425465',emissiveIntensity:.14,roughness:.3,metalness:.25},parallelGreen:{color:'#354d38',roughness:1},
} as const;
export type ParallelMaterial=keyof typeof PARALLEL_MATERIALS|'concrete'|'steel'|'black'|'gold'|'planks'|'wood'|'glass'|'coolLight'|'water'|'earth'|'light'|'pottery'|'pond'|'roofMetal'|'concreteWall';
export type ParallelAdd=(g:THREE.BufferGeometry,m:ParallelMaterial)=>void;
export function parallelHeight(kind:string){const a=parallelArea(kind);return a==='pool'||a==='station'?4.1:a==='office'?2.95:a==='service'?3.3:a==='home'?3.25:3.7;}
export const parallelOpen=(kind:string)=>['bridge','garden'].includes(parallelArea(kind));

export function assignParallelRooms(rooms:Room[],grid:Map<string,Cell>){for(const r of rooms){const c=grid.get(Math.round((r.x1+r.x2)/2)+','+Math.round((r.z1+r.z2)/2));r.themeId='parallel-'+parallelArea(c?.kind??'hall');r.style='stone';r.h=parallelHeight(c?.kind??'hall');}}

/** What lies round the walks: a town under water below them, and over them pieces of houses that have come loose. */
export function buildParallelSkyline(add:ParallelAdd,seed:number){
 drownedTown(add,seed);
 for(let i=0;i<22;i++){
  const a=i*2.399+seed*.03,r=150+(i%4)*19,x=Math.cos(a)*r,z=Math.sin(a)*r,y=19+(i%5)*12,w=8+(i%3)*4;
  const group=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler((i%3-1)*.22,a,(i%4-2)*.17)),new THREE.Vector3(1,1,1));
  const box=(xx:number,yy:number,zz:number,ww:number,hh:number,dd:number,m:ParallelMaterial)=>add(new THREE.BoxGeometry(ww,hh,dd).translate(xx,yy,zz).applyMatrix4(group),m);
  box(0,0,0,w,.5,7,'concrete');box(0,2,3.4,w,4,.2,'parallelPaint');box(-w/2,2,0,.2,4,7,'parallelPaint');box(w/2,2,0,.2,4,7,'parallelPaint');box(0,4.12,0,w+.2,.24,7.2,'steel');
  for(const xx of [-w*.28,w*.28])box(xx,2,3.26,2.4,1.4,.03,'parallelWindow');
 }
}

export function parallelTextureUV(g:THREE.BufferGeometry,m:string){if(!m.startsWith('parallel')||g.userData.surfaceUV==='authored')return;surfaceUV(g,m==='parallelCarpet'||m==='parallelVelvet'?1/.6:m==='parallelTiles'?1/1.9:.5);g.userData.surfaceUV='authored';}
