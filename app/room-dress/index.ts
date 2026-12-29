import type {Kit} from '../build-kit.ts';
import type {Room} from '../shrine-layout.ts';
import {dressing,type Dressing} from './frame.ts';
import {dressCircusRoom} from './circus.ts';
import {dressMountainRoom} from './mountain.ts';
import {dressOrchestraRoom} from './orchestra.ts';
import {dressParallelRoom} from './parallel.ts';

const HANDS:Partial<Record<Kit['stage'],{dress:(d:Dressing)=>void;/** Metres that the wall itself takes from the room. */rim:number;spare?:number}>>={circus:{dress:dressCircusRoom,rim:.24},mountain:{dress:dressMountainRoom,rim:.24},parallel:{dress:dressParallelRoom,rim:.24},orchestra:{dress:dressOrchestraRoom,rim:.26,/** The ceilings of the concert hall carry a good deal already. */spare:.84}};
/** What the furniture of a room leaves room for: things along its walls, something low in the open, and the traces that lead there.
 * It is built after the furniture, whose boxes it reads, and stops where the room has cost what it may. */
export function dressRoom(kit:Kit,room:Room):number{
  // The one hoard of glazed jars costs by itself what two rooms may, and the organ half a room.
  const hand=HANDS[kit.stage];if(!hand)return 0;const d=dressing(kit,room,{rim:hand.rim,limit:(kit.mobile?kit.circus?1300:1900:12000)*(room.themeId==='orchestra-organ'?.6:hand.spare??1)*(room.themeId==='sealed-jars'?.2:1)}),{ground,roomProps}=kit;
  // Without decks above nothing has to be cut off; on the stage of the concert hall paper is paper and not a red wall.
  kit.ground=ground&&!kit.mountain;kit.roomProps=true;try{hand.dress(d);d.done();}finally{kit.ground=ground;kit.roomProps=roomProps;}return d.spend();
}
