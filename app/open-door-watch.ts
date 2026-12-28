import type {Position} from './movement.ts';
export const OPEN_DOOR={seconds:8,away:8,reach:60} as const;
type Watched={at:Position;floor:number;open:number;called:boolean};
export type DoorCall={at:Position;floor:number};
const NONE:readonly DoorCall[]=[];
/** The price of 閂: a door the visitor left open behind them gives them away, once per opening. */
export class OpenDoorWatch{
 private doors=new Map<string,Watched>();
 /** A second report of the same opening must not restart its clock. */
 opened(id:string,at:Position,floor:number){if(!this.doors.has(id))this.doors.set(id,{at:{x:at.x,z:at.z},floor,open:0,called:false});}
 closed(id:string){this.doors.delete(id);}
 step(liveDt:number,player:Position,floor:number):readonly DoorCall[]{
  if(!(liveDt>0)||!Number.isFinite(liveDt)||!this.doors.size)return NONE;
  let calls:DoorCall[]|null=null;
  for(const d of this.doors.values()){
   if(d.called)continue;
   d.open+=liveDt;
   // Standing by an open door is not leaving it open: the call waits until the visitor has gone.
   if(d.open<OPEN_DOOR.seconds-1e-6||!(Math.abs(floor-d.floor)>=1||Math.hypot(player.x-d.at.x,player.z-d.at.z)>=OPEN_DOOR.away))continue;
   d.called=true;(calls??=[]).push({at:{...d.at},floor:d.floor});
  }
  return calls??NONE;
 }
 reset(){this.doors.clear();}
}
/** Options for Enemies.hear: one mask looks at the door, briefly. `search` is difficulty.search. */
export function openDoorHear(budget:number,search:number):{radius:()=>number;limit:1;budget:number;cause:'door';sameFloor:true;branches:1;search:(e:unknown,d:number)=>number}{
 return {radius:()=>OPEN_DOOR.reach,limit:1,budget,cause:'door',sameFloor:true,branches:1,search:(_e,d)=>Math.max(16,d/3.3+10)*search};
}
