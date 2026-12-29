import {HIGH_STAIRS,deckContains} from './vertical-layout.ts';
import type {Obstacle,Position} from './movement.ts';
import type {DoorSpec} from './shrine-layout.ts';
export const UPPER_HEIGHT=4.8;
export const ANNEX={minX:46,maxX:94,minZ:-2,maxZ:34};
export const STAIRS=[{minX:50,maxX:54,minZ:6,maxZ:26},{minX:86,maxX:90,minZ:6,maxZ:26}];
export const upperDoors:DoorSpec[]=[58,70,82].map((x,i)=>({id:'upper-'+i,x,z:8,alongX:false,room:i===2?'upper-b':'upper-a',floor:UPPER_HEIGHT}));
export const upperPartitions:Obstacle[]=[
  {minX:57.85,maxX:82.15,minZ:1.85,maxZ:2.15},
  {minX:57.85,maxX:82.15,minZ:13.85,maxZ:14.15},
  ...[58,70,82].flatMap(x=>[{minX:x-.15,maxX:x+.15,minZ:2,maxZ:6},{minX:x-.15,maxX:x+.15,minZ:10,maxZ:14}]),
];
/** 吹抜け: where the upper floor is open and the great hall goes on up to its roof. Its north edge is the wall of the paper rooms; the
 * stairs arrive on the gallery south of it, from which the way to the decks leaves at (80, 30). */
export const VOID={minX:58,maxX:82,minZ:14,maxZ:26};
export const overVoid=(p:Position)=>p.x>VOID.minX&&p.x<VOID.maxX&&p.z>VOID.minZ&&p.z<VOID.maxZ;
/** The same in cells of the house. */
export const VOID_CELLS=Array.from({length:18},(_,i)=>({x:15+i%6,z:4+Math.floor(i/6)}));
/** Height over the upper floor of the rail round it: a body ends there, an eye and a thrown bell pass over it. */
export const VOID_RAIL=1.1;
export const voidRails:Obstacle[]=[
  {minX:VOID.minX-.1,maxX:VOID.minX+.1,minZ:VOID.minZ,maxZ:VOID.maxZ},{minX:VOID.maxX-.1,maxX:VOID.maxX+.1,minZ:VOID.minZ,maxZ:VOID.maxZ},
  {minX:VOID.minX-.1,maxX:VOID.maxX+.1,minZ:VOID.maxZ-.1,maxZ:VOID.maxZ+.1},
].map(o=>({...o,minY:UPPER_HEIGHT,maxY:UPPER_HEIGHT+VOID_RAIL}));
export const stairRails:Obstacle[]=STAIRS.flatMap(s=>[s.minX,s.maxX].map(x=>({minX:x-.1,maxX:x+.1,minZ:s.minZ,maxZ:s.maxZ})));
/** What ends the upper floor against the walls of the hall and behind the feet of the stairs. */
export const upperRims:Obstacle[]=[
  {minX:45.8,maxX:46.2,minZ:-2,maxZ:34},{minX:93.8,maxX:94.2,minZ:-2,maxZ:34},
  {minX:46,maxX:94,minZ:-2.2,maxZ:-1.8},{minX:46,maxX:78,minZ:33.8,maxZ:34.2},{minX:82,maxX:94,minZ:33.8,maxZ:34.2},
  ...STAIRS.map(s=>({minX:s.minX,maxX:s.maxX,minZ:s.minZ-.1,maxZ:s.minZ+.1})),
];
export const upperBarriers:Obstacle[]=[...upperRims,...voidRails];
/** Both storeys ask once for every moving body. Avoid making a predicate for each one. */
function stairAt(stairs:readonly Obstacle[],p:Position){
  for(let i=0;i<stairs.length;i++){const s=stairs[i];if(p.x>=s.minX&&p.x<=s.maxX&&p.z>=s.minZ&&p.z<=s.maxZ)return s;}
}
export function floorHeightAt(p:Position,previous:number){
  const high=previous>=4.5&&stairAt(HIGH_STAIRS,p);
  if(high)return 4.8+(p.z-high.minZ)/(high.maxZ-high.minZ)*4.8;
  if(previous>=9.3&&deckContains(p,2))return 9.6;
  if(previous>=4.5&&deckContains(p,1))return 4.8;
  const stair=stairAt(STAIRS,p);
  if(stair)return (p.z-stair.minZ)/(stair.maxZ-stair.minZ)*UPPER_HEIGHT;
  return previous>UPPER_HEIGHT-.3&&p.x>=ANNEX.minX&&p.x<=ANNEX.maxX&&p.z>=ANNEX.minZ&&p.z<=ANNEX.maxZ&&!overVoid(p)?UPPER_HEIGHT:0;
}
