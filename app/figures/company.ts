import type {Design} from './figure.ts';
import {ROSTER} from '../enemy-rules.ts';
import type {StageId} from '../stage-profile.ts';
import {normal} from './kinds/normal.ts';
import {danger} from './kinds/danger.ts';
import {listener} from './kinds/listener.ts';
import {watcher} from './kinds/watcher.ts';
import {stalker} from './kinds/stalker.ts';
import {mire} from './kinds/mire.ts';
import {fox} from './kinds/fox.ts';
import {pilgrim} from './kinds/pilgrim.ts';
import {warden} from './kinds/warden.ts';
import {parallax} from './kinds/parallax.ts';
import {crusher} from './kinds/crusher.ts';
import {errorWatch} from './kinds/errorWatch.ts';
import {errorWeep} from './kinds/errorWeep.ts';
import {hatred} from './kinds/hatred.ts';
import {wrath} from './kinds/wrath.ts';
import {hotelStaff} from './kinds/hotelStaff.ts';
import {hotelGuest} from './kinds/hotelGuest.ts';
import {hatredHotel} from './kinds/hatredHotel.ts';
import {wrathHotel} from './kinds/wrathHotel.ts';

/** Everybody who may hunt in the house. */
const COMPANY={normal,danger,listener,watcher,stalker,mire,fox,pilgrim,warden,parallax,crusher,errorWatch,errorWeep,hatred,wrath,hotelStaff,hotelGuest} satisfies Record<string,Design>;
export type EnemyKind=keyof typeof COMPANY;
/** In the hotel even the two of the finale are people of the house. */
const IN_THE_HOTEL:Partial<Record<EnemyKind,Design>>={hatred:hatredHotel,wrath:wrathHotel};
export const bodyOf=(hotel:boolean)=>(kind:string):Design=>hotel&&IN_THE_HOTEL[kind as EnemyKind]||COMPANY[kind as EnemyKind];
/** Who walks in a place that does not take everybody, as `placement.ts` engages them. */
const ENGAGED:Partial<Record<StageId,readonly EnemyKind[]>>={ultrareal:['hotelStaff','hotelGuest'],error:['errorWatch','errorWeep'],parallel:['parallax','crusher','parallax','warden']};
/** Everybody a place will show, the two of the finale last, and the how manieth of its kind each one is: whoever models them before the
 * night is chosen needs no more than that. A wrong answer here would cost only the time it was meant to save. */
export function companyOf(stage:StageId):readonly {kind:EnemyKind;nth:number}[]{
 const met=new Map<EnemyKind,number>(),some=ENGAGED[stage]??ROSTER;
 return [...ROSTER.map((_,id)=>some[id%some.length]),'hatred' as const,'wrath' as const].map(kind=>{const nth=met.get(kind)??0;met.set(kind,nth+1);return {kind,nth};});
}
