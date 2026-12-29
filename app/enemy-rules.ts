import {SUSPECT_AT} from './notice.ts';
/** Rules per kind of mask that are neither its body nor its senses table. */
/** Homes 0–11. Upstairs repeats what the ground already teaches, so all eight ground homes are different beings. */
export const ROSTER=['normal','listener','watcher','listener','danger','stalker','fox','watcher','mire','warden','normal','pilgrim'] as const satisfies readonly string[];
/** Below a 9.2 m/s sprint for everyone, but no longer the same number for everyone. */
export const CHASE_CAP:Readonly<Record<string,number>>={danger:8.9,stalker:8.9,pilgrim:8.9,crusher:8.9,errorWeep:8.9,fox:8.8,normal:8.7,parallax:8.7,errorWatch:8.6,listener:8.3,watcher:8.0,mire:7.6,warden:7.3,hotelStaff:2.3,hotelGuest:2.05};
/** Metres at which a visitor behind a mask is seen all the same; metres of path a guard strays from its post. */
export const BEHIND=3,LEASH=44;
/** A mask on the hunt that sensed the visitor less than so many seconds ago takes whom it touches, however still and dark they stand. */
export const GRASP={reach:.9,seconds:2} as const;
const LAMP_EYED=new Set(['mire','errorWatch']),LOSE_SIGHT=.65,LOSE_LAMP=.25;
export const lampEyed=(kind:string)=>LAMP_EYED.has(kind);
/** Eyes that live on the visitor's own lamp close almost with it. */
export function loseSightSeconds(kind:string,torch:boolean):number{return !torch&&LAMP_EYED.has(kind)?LOSE_LAMP:LOSE_SIGHT;}
/** `area` is the district's pace, `difficulty` the stage's and mode's. An unknown kind has no ceiling. */
export function chaseSpeed(kind:string,base:number,area:number,difficulty:number):number{
 return Math.min(Object.hasOwn(CHASE_CAP,kind)?CHASE_CAP[kind]:Infinity,base*Math.max(.9,area)*difficulty);
}
// ---- What a body shows on its own account. All of it follows from the clock and the number of the being; nothing is drawn by lot.
/** It stands still for a reason of its own. `whole` is what the pose measures its beats by. */
export type Stand={why:'listen'|'heard'|'signal'|'landed'|'stop';left:number;whole:number};
export const STAND={listen:2,heard:.6,signal:1.2,landed:.8,staff:1.6} as const;
/** The call of 遠見の厨子: metres it carries, seconds the two that follow it search, seconds until it stands still for one again. */
export const SIGNAL={radius:72,search:18,again:8} as const;
/** 狐面の影: seconds it dips before it swings out, metres from which on it does so, seconds from one swing to the next. */
export const DIP=.30,SWING={least:5,rest:.8} as const;
/** 継ぎ目を渡る者 (seconds to its next rift, and at least after it has shown itself), 鐘守 on the way to a noise, 聞き耳 on its round, 遠見の厨子 while it knows of nobody. */
export const RIFT_COOLDOWN=12.5,RIFT_SHOWN=3,WARDEN_PACE=5.5,LISTENER_PACE=1.35,SWEEP_CONE=.80;
/** Metres above the floor. Two look from below: furniture that hides a crouched visitor from them hides them from the flash. */
export const eyeHeight=(kind:string)=>kind==='mire'?.52:kind==='stalker'?.60:2.05;
export const flashHeights=(kind:string)=>kind==='mire'?[.22,.42,.58]:kind==='stalker'?[.25,.50,.72]:undefined;
type Point={x:number;z:number};
type Shown={id:number;kind:string;facing:number;position:Point;brain:{mode:string;lastSeen:Point|null};investigate:unknown;order?:{arrived:boolean}|null;alert?:number;alertSource?:string;suspect?:Point|null;planIn:number;flankPoint:Point|null;gaze?:number;stand?:Stand|null;dip?:number;swings?:number;rushYaw?:number|null;seenLow?:boolean};
/** Struck, asleep or put back: nothing it was showing goes on. */
export function foldUp(e:Shown):void{e.gaze=0;e.stand=null;e.dip=-1;e.rushYaw=null;e.seenLow=false;}
/** A suspicion, a noise, an order or a call ends a stand, but not the call for help or the landing: those are played to their end. */
export function breakStand(e:Shown):void{if(e.stand&&e.stand.why!=='signal'&&e.stand.why!=='landed')e.stand=null;}
/** The side changes with every swing that is over, whatever ended it, even before he had come out of the dip. */
export function swingOver(e:Shown):void{e.flankPoint=null;e.dip=-1;e.swings=(e.swings??0)+1;e.planIn=Math.max(e.planIn,SWING.rest);}
/** 聞き耳 walks five seconds and listens for two, each at a moment of its own; it turns the other ear every time. */
const PERIOD=7,TURNED=.4,rounds=(clock:number,id:number)=>clock/PERIOD+id/6;
/** Seconds it still listens, 0 while it walks. */
export function listening(clock:number,id:number):number{const r=rounds(clock,id),left=(1-r+Math.floor(r))*PERIOD;return left<=STAND.listen?left:0;}
export const listenerRound=(e:Shown,phase?:string):boolean=>e.kind==='listener'&&e.brain.mode==='patrol'&&!e.investigate&&(!e.order||e.order.arrived)&&(e.alert??0)<SUSPECT_AT&&(phase??'none')==='none';
/** On its round it feels less while it walks and more, on all sides, once its head has turned. Factor on its reach of 1.4 (`KIND_DARK`). */
export const earScale=(stand:Stand|null|undefined):number=>stand?.why==='listen'&&stand.left<=stand.whole-TURNED?2/1.4:.8/1.4;
/** 係員 listens at a door for a moment; 宿泊者 stands 9 to 17 s, nine lengths in turn. */
export const stopSeconds=(kind:string,id:number,stops:number):number=>kind==='hotelGuest'?9+(id*5+stops*4)%9:STAND.staff;
/** 圧壊: from the moment nothing moves on it any more to the end of the slide it cannot aim. The beats are those of `traitSpeed`. */
export const rushFixed=(time:number):boolean=>{const beat=Math.max(0,time)%5.2;return beat>=1.15&&beat<2.5;};
/** Radians to which a gaze is drawn aside, and how fast it moves: to a place it noticed, the same in the startle, to an ear, home. */
const GAZE={most:1,drawn:5,startled:10.5,ear:6,home:2.5} as const;
const within=(x:number,most:number)=>Math.max(-most,Math.min(most,x)),toward=(from:number,to:number,most:number)=>from+within(to-from,most);
/** Only two have eyes that go ahead of the body, and only light draws them: a touch in the dark says where to turn, not where to look. */
const drawnTo=(e:Shown,startled:boolean):Point|null=>e.alertSource!=='lit'||e.kind!=='watcher'&&e.kind!=='listener'?null:startled?e.brain.lastSeen:e.brain.mode==='patrol'?e.suspect??null:null;
/** Where the white points beside the body, + to its own left. Sight goes with it; feet, hands and touch stay with `facing`.
 * `sweep` is the look round of the release, which every other kind does with its whole head. */
export function stepGaze(e:Shown,sweep:number,clock:number,phase:string|undefined,dt:number):number{
 const gaze=e.gaze??0,startled=phase==='startle',place=drawnTo(e,startled);
 if(place){const aside=Math.atan2(place.x-e.position.x,place.z-e.position.z)-e.facing;return toward(gaze,within(Math.atan2(Math.sin(aside),Math.cos(aside)),GAZE.most),(startled?GAZE.startled:GAZE.drawn)*dt);}
 if(e.kind==='listener'&&!sweep)return toward(gaze,e.stand?.why==='listen'?(Math.floor(rounds(clock,e.id))%2?-1:1)*Math.PI/2:0,GAZE.ear*dt);
 if(e.kind==='watcher'&&e.brain.mode==='patrol'&&phase!=='trace'&&phase!=='giveup')return (e.alert??0)>0?gaze:toward(gaze,Math.sin(clock*.785+e.id*1.1),GAZE.home*dt);
 return toward(gaze,sweep,(startled?GAZE.startled:sweep?GAZE.drawn:GAZE.home)*dt);
}
/** The body has turned by this much underneath: a gaze that rests on a place stays on it. */
export function keepGaze(e:Shown,turned:number,startled=false):void{if(e.gaze&&drawnTo(e,startled))e.gaze-=turned;}
