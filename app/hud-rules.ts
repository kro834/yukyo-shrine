import type {Device} from './input-device.ts';
import type {PlayMode} from './play-mode.ts';
import type {HudState} from './hud-store.ts';
import {wrapAngle} from './hud-motion.ts';
/** What stands on the screen, decided in one place: nothing speaks unless something changed. */
const PARTS=['strip','beads','beadsDim','goal','place','eye','dock','dockDim','stamina','incense','stairs','station'] as const;
export type HudPart=(typeof PARTS)[number];
const BITS=Object.fromEntries(PARTS.map((p,i)=>[p,1<<i])) as Readonly<Record<HudPart,number>>;
export const hudBit=(p:HudPart):number=>BITS[p];
/** Seconds and metres: how long each part stays after its news, and how near a thing must be to be named. */
export const SHOW={beads:10,altar:16,goal:6,place:4,placeGap:8,dock:4,notice:.02,stamina:.98,incenseLead:45,incense:4,stairs:12,station:24} as const;
export type HudInput={
 full:boolean;device:Device;mode:PlayMode;threat:HudState['threat'];finale:boolean;rite:boolean;unlocked:boolean;mapOpen:boolean;altar:number;
 ages:{goal:number;beads:number;place:number;incense:number;dock:number};
 night:'calm'|'warning'|'hunt'|'lull';warningIn:number;stamina:number;notice:number;
 /** Metres to the nearest one, absent when there is none to show. */
 stairs?:number;station?:number;
};
export function hudView(i:HudInput):number{
 let v=BITS.strip;const {ages,full}=i,gallery=i.mode==='gallery',chase=i.threat==='chase',show=(p:HudPart,on:boolean)=>{if(on)v|=BITS[p];};
 show('stairs',i.stairs!==undefined&&(full||i.stairs<=SHOW.stairs));
 show('station',i.station!==undefined&&(full||i.station<=SHOW.station));
 show('place',full||!chase&&ages.place<SHOW.place);
 // Nothing hunts, rings or is offered there, so nothing else has anything to say.
 if(gallery)return full?v|BITS.goal:v;
 const bright=full||ages.beads<SHOW.beads||i.altar<=SHOW.altar||i.mapOpen;
 show('beads',bright);show('beadsDim',!bright&&!chase);
 // The rite's seconds and the way through the gate stay readable while the last one runs behind you.
 show('goal',full||i.rite||i.unlocked||!chase&&(i.finale||ages.goal<SHOW.goal));
 show('eye',!chase&&i.threat!=='held'&&(i.notice>=SHOW.notice||i.threat==='search'));
 const ringing=i.night==='warning'||i.night==='hunt';
 if(i.device!=='touch'){
  const awake=full||ages.dock<SHOW.dock||i.threat!=='none'||ringing||i.finale;
  show('dock',awake);show('dockDim',!awake);
 }
 show('stamina',full||i.stamina<SHOW.stamina);
 // The clock is out of reach once the last one has woken: there is no next bell to burn towards.
 show('incense',!i.finale&&(full||ringing||i.warningIn<=SHOW.incenseLead||ages.incense<SHOW.incense));
 return v;
}
const HALF=Math.PI/2;
/** Where a bearing stands on a strip that shows ±90°. Beyond it the mark waits at the nearer end. */
export function stripX(angle:number,width:number):{x:number;edge:-1|0|1}{
 const a=wrapAngle(angle);
 return a<-HALF-1e-9?{x:0,edge:-1}:a>HALF+1e-9?{x:width,edge:1}:{x:Math.max(0,Math.min(width,(.5+a/Math.PI)*width)),edge:0};
}
/** Behind the back the nearer end changes with every step, so within ten degrees of it a mark stays at the end where it waits. */
const BACK=Math.PI*17/18;
export function stripHeld(angle:number,width:number,before:-1|0|1):{x:number;edge:-1|0|1}{
 const at=stripX(angle,width);
 return before&&at.edge===-before&&Math.abs(wrapAngle(angle))>BACK?{x:before>0?width:0,edge:before}:at;
}
/** Whether a seal was used between two looks at it. What a capture takes away was not used. */
export type SealLook={name:string;busy:boolean;count:number|null};
export const sealUsed=(before:SealLook,now:SealLook,caught:boolean)=>before.name===now.name&&!caught&&(now.count===null?now.busy&&!before.busy:now.count<(before.count??0));
/** Seconds since each watched value last changed; Infinity while nothing has. */
export class Ages{
 private entries=new Map<string,{value:unknown;age:number;told?:unknown}>();
 /** `quiet`: the first value is where things stand, not news. */
 touch(key:string,value:unknown,quiet=false):void{
  const e=this.entries.get(key);
  if(!e)this.entries.set(key,{value,age:quiet?Infinity:0});
  else if(!Object.is(e.value,value)){e.value=value;e.age=0;}
 }
 step(dt:number):void{const time=dt>0&&Number.isFinite(dt)?dt:0;if(time)for(const e of this.entries.values())e.age+=time;}
 age(key:string):number{return this.entries.get(key)?.age??Infinity;}
 /** What `key` was announced with, for the `seconds` in which it is being read; afterwards whatever holds now. */
 told<T>(key:string,now:T,seconds:number):T{
  const e=this.entries.get(key);if(!e||e.age>=seconds)return now;
  if(e.age===0||e.told===undefined)e.told=now;
  return e.told as T;
 }
 reset():void{this.entries.clear();}
}
