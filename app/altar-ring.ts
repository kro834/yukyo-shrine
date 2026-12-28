import type {Obstacle,Position} from './movement.ts';

/** Nine candles on the floor count the rite down for somebody who looks outward and cannot watch the gate. */
export const RING={count:9,first:-110,step:27.5,far:6.2,near:2.8,radius:7};
/** Free air a candle needs, and how much of a room's edge belongs to its walls. */
export const RING_MARGIN=.35,WALL_DEPTH=.12;
const INWARD=.3,ROOM_CELL=4,SWERVE=[0,4,-4,8,-8,12,-12];
export type RingRoom={x1:number;x2:number;z1:number;z2:number};
/** Where a bearing from the altar leads: 0° is north, away from the gate, and east counts positive. */
export function ringPoint(altar:Position,degrees:number,radius:number):Position{const a=degrees*Math.PI/180;return {x:altar.x+Math.sin(a)*radius,z:altar.z-Math.cos(a)*radius};}
/** A test for `ringSpots`: nothing solid within `margin`. */
export const ringClear=(walls:readonly Obstacle[],margin=RING_MARGIN)=>(p:Position)=>!walls.some(w=>(w.minY??0)<1&&Math.hypot(Math.max(w.minX-p.x,0,p.x-w.maxX),Math.max(w.minZ-p.z,0,p.z-w.maxZ))<margin);
/** One place per bearing, as far out as the room allows (`room` in cells, as in the layout). A bearing that is blocked all
 * the way yields a few degrees, never enough to pass its neighbour; the count is a clock, so it is always nine. */
export function ringSpots(altar:Position,room:RingRoom,clear:(p:Position)=>boolean):Position[]{
 const edge=ROOM_CELL/2-RING_MARGIN-WALL_DEPTH,inside=(p:Position)=>p.x>=room.x1*ROOM_CELL-edge&&p.x<=room.x2*ROOM_CELL+edge&&p.z>=room.z1*ROOM_CELL-edge&&p.z<=room.z2*ROOM_CELL+edge;
 return Array.from({length:RING.count},(_,i)=>{
  const bearing=RING.first+i*RING.step;
  for(const swerve of SWERVE)for(let k=0;;k++){
   const radius=Math.max(RING.near,RING.far-k*INWARD),p=ringPoint(altar,bearing+swerve,radius);
   if(inside(p)&&clear(p))return p;if(radius<=RING.near)break;
  }
  return ringPoint(altar,bearing,RING.near);
 });
}
/** How many candles still burn. `rite` is null when no rite is asked for or it is over: a gate that opened without one
 * keeps its lights, one that was earned has used them up. */
export function candlesLit(unlocked:boolean,rite:number|null,riteSeconds:number){
 if(!unlocked)return 0;const need=Number.isFinite(riteSeconds)?Math.max(0,riteSeconds):0;
 if(rite===null||!Number.isFinite(rite))return need>0?0:RING.count;
 return need>0?Math.max(0,RING.count-Math.floor(Math.max(0,rite)/(need/RING.count)+1e-9)):RING.count;
}
/** The rite is held in three breaths. */
export const breathOf=(rite:number,riteSeconds:number)=>riteSeconds>0?Math.min(3,Math.floor(rite/(riteSeconds/3)+1e-9)):0;
