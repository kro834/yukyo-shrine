import {upperPartitions} from '../annex.ts';
import {DIR} from '../corridor-plans.ts';
import {raiseHotelSides} from '../hotel/lanes.ts';
import type {Cell} from '../shrine-layout.ts';
import {SECOND_DECK} from '../vertical-layout.ts';
import {BOAT,boatCeiling,covered,seam} from './cells.ts';
import {buildGoods,buildLanes} from './stair-hall-goods.ts';
import {buildHanging} from './stair-hall-hanging.ts';
import {ALL,DOWN_Z,LOW,NX,NY,NZ,PX,PY,PZ,SOFFIT,STAIRS,TOP,U,lookOf,overHole,underFlight,type Kit} from './stair-hall-look.ts';
import {buildFlight} from './stair-hall-flights.ts';
import {buildVoidRoof} from './stair-hall-roof.ts';
import {buildColumns,buildEdges,buildHallLamps,buildNeckGate,buildRailings,buildScreens,buildSoffit,buildUpperWalls} from './stair-hall-shell.ts';

/** 大階段の間. The plan gives it 108 cells under one roof nine metres high and a neck of fifteen under the way to the decks; the
 * upper floor lies over the aisles and is open in the middle. */
export const hallCell=(c:Pick<Cell,'x'|'z'|'section'>)=>c.section==='stair'&&c.x>=12&&c.x<=23&&c.z>=0&&c.z<=13;
const neck=(c:Pick<Cell,'z'>)=>c.z>=9;
/** Ground floor and ceiling of one cell of it, and the wall over a mouth that is lower than the hall. */
export function buildHallCell(kit:Kit,c:Cell){
  const {box,layout}=kit,L=lookOf(kit),x=c.x*4,z=c.z*4,own=neck(c)?LOW:TOP;
  if(!underFlight(c.x,c.z))if(kit.mountain)box(x,-.19,z,4,.38,4,L.floor,PY);else box(x,-.14,z,4,.28,4,L.floor,PY);
  if(neck(c)){box(x,LOW+.03,z,4,.06,4,L.lid,NY);box(x,LOW-.08,z,3.8,.16,.14,L.beam,DOWN_Z);}
  else if(!overHole(c.x,c.z)){box(x,TOP+.12,z,4,.24,4,L.lid,NY|PY);box(x,TOP-.10,z,4,.20,.18,L.beam,DOWN_Z);if(!kit.mobile)box(x,TOP-.05,z+2,4,.10,.10,L.beam,DOWN_Z);}
  // The hotel dresses its walls cell by cell.
  if(kit.hotel)raiseHotelSides(kit,c.x,c.z);
  DIR.forEach(([dx,dz])=>{
    const n=layout.grid.get((c.x+dx)+','+(c.z+dz));if(!n||hallCell(n))return;
    const from=covered(kit,n)?seam(kit,n)+(boatCeiling(kit,n)?BOAT.plate-.04:0):Math.min(n.h,4.2),low=Math.min(from,own),high=Math.max(from,own);if(high-low<.03)return;
    const X=x+dx*1.86,Z=z+dz*1.86;box(X,(low+high)/2,Z,dx?.28:4,high-low,dx?4:.28,L.wall,ALL&~PY&~(dx?PZ|NZ:PX|NX));
    if(from<own){box(x+dx*1.68,low+.138,z+dz*1.68,dx?.16:4,.30,dx?4:.16,L.edge,ALL&~(dx?PZ|NZ:PX|NX));for(const s of [-1,1])box(x+(dx?dx*1.72:s*1.88),low/2,z+(dx?s*1.88:dz*1.72),.22,low,.22,L.beam,PX|NX|PZ|NZ);}
  });
}
/** Everything of the hall that spans more than a cell, and its gallery. Called once. */
export function* raiseStairHall(kit:Kit){
  const L=lookOf(kit),held={ground:kit.ground,floor:kit.floor};kit.level(0);kit.ground=false;kit.floor=U;
  yield* gallery(kit);buildPaperRooms(kit);yield;kit.floor=0;
  buildLanes(kit,L);yield;yield* buildSoffit(kit,L);yield;buildEdges(kit,L);yield;buildColumns(kit,L);yield;
  yield* buildRailings(kit,L);yield;yield* buildScreens(kit,L,upperPartitions);yield* buildUpperWalls(kit,L);yield;
  for(const s of STAIRS)yield* buildFlight(kit,L,s);
  yield* buildVoidRoof(kit,L);yield* buildHanging(kit,L);
  buildNeckGate(kit,L);yield;yield* buildGoods(kit,L);yield* buildHallLamps(kit,L);yield;
  kit.ground=held.ground;kit.floor=held.floor;
}
/** The boards of the gallery. The first cell of the way to the decks brings its own. */
function* gallery(kit:Kit){
  const L=lookOf(kit);for(let z=0;z<=8;z++){for(let x=12;x<=23;x++)if(!overHole(x,z)&&!underFlight(x,z)&&!SECOND_DECK.grid.has(x+','+z))kit.box(x*4,U-(U-SOFFIT)/2,z*4,4,U-SOFFIT,4,L.upper,PY|NY);yield;}
}
/** Mats, a chest and the large lamp in both paper rooms. */
function buildPaperRooms(kit:Kit){
  const L=lookOf(kit);for(const x of [64,76]){
    for(let dx=-4;dx<=4;dx+=2)for(const z of [4,8,12])kit.box(x+dx,U+.018,z,1.95,.036,3.95,'tatami');
    kit.lantern(x,U+2.1,8,true,9);kit.box(x,(U+2.7+TOP)/2,8,.03,TOP-U-2.7,.03,L.cap,PX|NX|PZ|NZ);
  }
}
