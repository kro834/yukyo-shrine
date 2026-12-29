import type {PlayMode} from './play-mode.ts';
/** How many masks may walk toward noise at once. Without a ceiling one running
 * step in a red district calls eight of them, and every hunt feels the same. */
export const ATTENTION:Readonly<Record<PlayMode,number>>={gallery:0,normal:2,hard:3,nightmare:4};
export type NoiseCause='steps'|'door'|'fire'|'bell'|'machine';
/** `least`: whoever stands nearer lets it be, or they would be there before the reading is read: at the pace of an errand that is six seconds of way. */
export const FIRE={reach:120,least:34,phase:[1,1.2,1.45] as const,branches:1};
/** Time to walk there at 3.3 m/s and to look round for ten seconds. */
const patience=(search:number)=>{const k=Number.isFinite(search)?Math.max(0,search):1;return (_:unknown,d:number)=>Math.max(16,d/3.3+10)*k;};
const places=(budget:number)=>Number.isFinite(budget)?Math.max(0,Math.floor(budget)):0;
/** A running step, a burst door. Without its own patience a mask would comb the spot for over a minute, and with it
 * hold one of the few places long after the noise is forgotten. */
export function noiseHear(cause:'steps'|'door',budget:number,search:number,scale=1):{scale:number;budget:number;cause:'steps'|'door';search:(e:unknown,d:number)=>number}{
 return {scale:Number.isFinite(scale)?Math.max(0,scale):1,budget:places(budget),cause,search:patience(search)};
}
/** A drum, a leap, a rope that catches: everybody within `radius` hears it, whatever their ears, and the nearest `limit` come. */
export function machineHear(radius:number,limit:number,budget:number,search:number):{radius:()=>number;limit:number;budget:number;cause:'machine';sameFloor:true;search:(e:unknown,d:number)=>number}{
 return {radius:()=>radius,limit,budget:places(budget),cause:'machine',sameFloor:true,search:patience(search)};
}
/** Whoever answers a lantern needs time to arrive: the search outlasts the walk at 3.3 m/s by ten seconds. */
export function fireHear(phase:0|1|2,budget:number,search:number):{radius:(e:{kind:string})=>number;least:number;limit:1;budget:number;cause:'fire';sameFloor:true;branches:number;search:(e:unknown,d:number)=>number}{
 const reach=FIRE.reach*FIRE.phase[phase];
 // The weeping mask hears and never sees: a flame means nothing to it.
 return {radius:e=>e.kind==='errorWeep'?0:reach,least:FIRE.least,limit:1,budget:places(budget),cause:'fire',sameFloor:true,branches:FIRE.branches,search:patience(search)};
}
