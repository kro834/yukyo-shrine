/** Rules per kind of mask that are neither its body nor its senses table. */
/** Homes 0–11. Upstairs repeats what the ground already teaches, so all eight ground homes are different beings. */
export const ROSTER=['normal','listener','watcher','listener','danger','stalker','fox','watcher','mire','warden','normal','pilgrim'] as const satisfies readonly string[];
/** Below a 9.2 m/s sprint for everyone, but no longer the same number for everyone. */
export const CHASE_CAP:Readonly<Record<string,number>>={danger:8.9,stalker:8.9,pilgrim:8.9,crusher:8.9,errorWeep:8.9,fox:8.8,normal:8.7,parallax:8.7,errorWatch:8.6,listener:8.3,watcher:8.0,mire:7.6,warden:7.3,hotelStaff:2.3,hotelGuest:2.05};
/** Metres at which a visitor behind a mask is seen all the same; metres of path a guard strays from its post. */
export const BEHIND=3,LEASH=44;
const LAMP_EYED=new Set(['mire','errorWatch']),LOSE_SIGHT=.65,LOSE_LAMP=.25;
export const lampEyed=(kind:string)=>LAMP_EYED.has(kind);
/** Eyes that live on the visitor's own lamp close almost with it. */
export function loseSightSeconds(kind:string,torch:boolean):number{return !torch&&LAMP_EYED.has(kind)?LOSE_LAMP:LOSE_SIGHT;}
/** `area` is the district's pace, `difficulty` the stage's and mode's. An unknown kind has no ceiling. */
export function chaseSpeed(kind:string,base:number,area:number,difficulty:number):number{
 return Math.min(Object.hasOwn(CHASE_CAP,kind)?CHASE_CAP[kind]:Infinity,base*Math.max(.9,area)*difficulty);
}
