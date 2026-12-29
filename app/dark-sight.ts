import {hypot2} from './spatial.ts';
import type {Bead} from './magatama.ts';
import type {Position} from './movement.ts';
import type {DoorSpec} from './shrine-layout.ts';
import type {Colour} from './districts.ts';

/** Darkness as a tool: eyes that have grown used to it see a bead's light seep through the paper of its room. */
export const DARK={adapt:1.5,dazzle:.15,full:7,none:10,readEyes:.9,readSeconds:.6,capacity:96} as const;
const VIEW=.5,AJAR=.3,CODE:Readonly<Record<Colour,number>>={blue:0,red:1,gold:2};
type Room={x1:number;x2:number;z1:number;z2:number;/** Height of its storey; the ground floor when absent. */floor?:number};
/** The two rooms of the first storey, to be appended to the layout's own, which end at the ground floor. */
export const UPPER_ROOMS:readonly Room[]=[{x1:15,x2:17,z1:1,z2:3,floor:4.8},{x1:18,x2:20,z1:1,z2:3,floor:4.8}];
/** How far the eyes have opened, 0–1. */
export class NightEyes{
 level=0;
 step(dt:number,dark:boolean){if(dt>0)this.level=Math.max(0,Math.min(1,this.level+(dark?dt/DARK.adapt:-dt/DARK.dazzle)));return this.level;}
 reset(){this.level=0;}
}
/** A door as dark-adapted eyes know it. `sides` are the rooms north or west and south or east of it, −1 for a corridor. */
export type GlowDoor={index:number;id:string;rooms:readonly number[];floor:number;x:number;z:number;alongX:boolean;phase:number;sides?:readonly [number,number]};
const holds=(r:Room,x:number,z:number,floor:number)=>Math.abs((r.floor??0)-floor)<1&&x>=r.x1*4-2&&x<=r.x2*4+2&&z>=r.z1*4-2&&z<=r.z2*4+2;
/** `index` is the place in `doors`; doors that lead into no room are left out. */
export function glowDoors(doors:readonly DoorSpec[],rooms:readonly Room[]):GlowDoor[]{
 const out:GlowDoor[]=[];
 doors.forEach((d,index)=>{
  const floor=d.floor??0,side=(s:number)=>rooms.findIndex(r=>holds(r,d.x+(d.alongX?0:s),d.z+(d.alongX?s:0),floor)),a=side(-1),b=side(1);
  // Where one wide room lies on both sides, the opening is not an entrance.
  if(a===b)return;
  out.push({index,id:d.id,rooms:[a,b].filter(i=>i>=0),floor,x:d.x,z:d.z,alongX:d.alongX,phase:((Math.imul(Math.round(d.x),73856093)^Math.imul(Math.round(d.z),19349663))>>>0)%628/100,sides:[a,b]});
 });
 return out;
}
/** Which rooms hold a bead that can be picked up now. Several in one room: the rarest colour shows. */
export function roomBeads(beads:readonly Bead[],rooms:readonly Room[]):ReadonlyMap<number,Colour>{
 const out=new Map<number,Colour>();
 for(const b of beads){
  if(b.collected||b.offered)continue;const i=rooms.findIndex(r=>holds(r,b.position.x,b.position.z,b.floor));if(i<0)continue;
  const old=out.get(i);if(!old||CODE[b.color]>CODE[old])out.set(i,b.color);
 }
 return out;
}
/** The room behind a door as seen from where the visitor stands. From inside a room its own doors tell of the neighbour. */
function behind(d:GlowDoor,p:Position){return d.sides?d.sides[(d.alongX?p.z<d.z:p.x<d.x)?1:0]:d.rooms[0]??-1;}
/** Triples of index into `doors`' own numbering, colour 0 blue, 1 red, 2 gold, and strength. Returns how many. */
export function doorGlow(doors:readonly GlowDoor[],beads:ReadonlyMap<number,Colour>,player:Position,floor:number,eyes:number,open:(index:number)=>number,out:Float32Array):number{
 if(!(eyes>0)||!beads.size)return 0;const limit=Math.min(DARK.capacity,Math.floor(out.length/3));let n=0;
 for(const d of doors){
  const dx=d.x-player.x,dz=d.z-player.z;if(!(dx*dx+dz*dz<DARK.none*DARK.none)||Math.abs(d.floor-floor)>=1)continue;
  const colour=beads.get(behind(d,player));if(!colour)continue;
  const strength=Math.min(1,eyes)*Math.min(1,(DARK.none-hypot2(dx,dz))/(DARK.none-DARK.full))*(1-Math.min(1,Math.max(0,open(d.index))/AJAR));if(!(strength>0))continue;
  if(n>=limit)break;out[n*3]=d.index;out[n*3+1]=CODE[colour];out[n*3+2]=strength;n++;
 }
 return n;
}
/** Turns looking at a door in the dark into knowledge about the room behind it, once for every answer. */
export class DoorReader{
 private readonly held=new Map<number,number>();private readonly told=new Map<number,Colour|null>();private readonly now=new Set<number>();
 /** `clear` is asked for a line that ends just before the leaf. With `open` given, doors that stand open are not read. */
 step(dt:number,player:Position,yaw:number,floor:number,eyes:number,doors:readonly GlowDoor[],beads:ReadonlyMap<number,Colour>,clear:(a:Position,b:Position)=>boolean,open?:(index:number)=>number):readonly {room:number;colour:Colour|null}[]{
  if(!(eyes>=DARK.readEyes)){if(this.held.size)this.held.clear();return SILENT;}
  let out:{room:number;colour:Colour|null}[]|null=null;const now=this.now;now.clear();
  for(const d of doors){
   const dx=d.x-player.x,dz=d.z-player.z,far=hypot2(dx,dz);if(!(far<=DARK.full)||Math.abs(d.floor-floor)>=1)continue;
   const room=behind(d,player);if(room<0||now.has(room)||this.told.has(room)&&this.told.get(room)===(beads.get(room)??null))continue;
   if(-Math.sin(yaw)*dx-Math.cos(yaw)*dz<VIEW*far||open&&open(d.index)>=AJAR)continue;
   const s=(d.alongX?player.z<d.z:player.x<d.x)?-.35:.35;if(clear(player,{x:d.x+(d.alongX?0:s),z:d.z+(d.alongX?s:0)}))now.add(room);
  }
  for(const room of this.held.keys())if(!now.has(room))this.held.delete(room);
  if(dt>0)for(const room of now){
   const seconds=(this.held.get(room)??0)+dt;if(seconds<DARK.readSeconds-1e-9){this.held.set(room,seconds);continue;}
   const colour=beads.get(room)??null;this.held.delete(room);this.told.set(room,colour);(out??=[]).push({room,colour});
  }
  return out??SILENT;
 }
 reset(){this.held.clear();this.told.clear();}
}
const SILENT:readonly {room:number;colour:Colour|null}[]=[];
