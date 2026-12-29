import type {Position} from './movement.ts';
import type {PlayMode} from './play-mode.ts';
import {SUSPECT_AT} from './notice.ts';
/** 追われ方: a chase has a beginning, a middle and an end. It stands and shows
 * itself, runs on past the corner where it lost you, looks about, gives up. */
export type MannerRules={startle:number;startleNear:number;startleMax:number;tracePace:number;traceHops:number;traceMax:number;look:number;searchFloor:number;giveup:number;/** Seconds after giving up in which mere noise does not call it back. */weary:number;/** Seconds for which it goes after noise without ever sensing anybody. */follow:number;/** Seconds after losing sight in which steps still lead it on. */keen:number;/** Seconds after it has come to from a flash or a ward in which it still finds nobody. */dazed:number};
/** What the mode decides of it. In a nightmare a mask follows farther round the corners than anywhere, but it lets go almost as in a hard night: with
 * short breath nobody outruns one that never tires. */
export const MANNER:Readonly<Record<PlayMode,{startle:number;traceHops:number;weary:number;follow:number;keen:number;dazed:number}>>={gallery:{startle:.55,traceHops:1,weary:60,follow:24,keen:3,dazed:6},normal:{startle:.55,traceHops:2,weary:60,follow:24,keen:3,dazed:6},hard:{startle:.4,traceHops:3,weary:35,follow:35,keen:9,dazed:4},nightmare:{startle:.4,traceHops:4,weary:30,follow:40,keen:11,dazed:4}};
export function mannerRules(mode:PlayMode):MannerRules{return {startleNear:.09,startleMax:1.1,tracePace:.9,traceMax:5,look:1.4,searchFloor:9,giveup:2,...MANNER[mode]};}
/** Metres within which a pose is held longer, because a chase from there would otherwise be over at once. */
const CLOSE=8;
/** A mask that lost you less than this long ago does not introduce itself again. */
export const RESTARTLE=3,STARTLE_TURN=8,SWEEP=50*Math.PI/180,LEAVE={near:48,far:90,aside:30} as const;
const SEEN_EVERY=.1,SEEN_KEPT=6,EPSILON=1e-9;
export const startleSeconds=(r:MannerRules,distance:number):number=>Math.min(r.startleMax,r.startle+r.startleNear*Math.max(0,CLOSE-(Number.isFinite(distance)?Math.max(0,distance):CLOSE)));
/** `searched` counts the seconds of the search alone, so that a long trace does not eat it. */
export type Manner={phase:'none'|'startle'|'trace'|'look'|'giveup';left:number;hops:number;lostAt:number;chased:boolean;searched?:number;spentAt?:number;seen:readonly {x:number;z:number;t:number}[]};
export function freshManner():Manner{return {phase:'none',left:0,hops:0,lostAt:-Infinity,chased:false,searched:0,seen:[]};}
type Sample={x:number;z:number;t:number};
/** Patrol or search turns into a chase. */
export function mannerSpotted(m:Manner,r:MannerRules,clock:number,distance:number):void{
 const known=clock-m.lostAt<RESTARTLE;
 m.phase=known?'none':'startle';m.left=known?0:startleSeconds(r,distance);m.hops=0;m.chased=true;m.searched=0;(m.seen as Sample[]).length=0;
}
export function mannerSeen(m:Manner,at:Position,clock:number):void{
 const seen=m.seen as Sample[],last=seen[seen.length-1];
 if(!Number.isFinite(at.x)||!Number.isFinite(at.z)||last&&clock-last.t<SEEN_EVERY-EPSILON)return;
 // The oldest sample becomes the newest: a chase of a minute allocates six of them.
 const next=seen.length<SEEN_KEPT?{x:0,z:0,t:0}:seen.shift()!;
 next.x=at.x;next.z=at.z;next.t=clock;seen.push(next);
}
/** Chase turns into patrol because sight broke; a stun is not a loss, it starts afresh. */
export function mannerLost(m:Manner,r:MannerRules,clock:number):void{m.phase='trace';m.left=r.traceMax;m.hops=r.traceHops;m.lostAt=clock;m.chased=true;m.searched=0;}
/** It stands on the point it was walking to. After 'hop' ask `traceHop`; if that knows no way on, set `hops` to 0 and ask again. */
export function mannerArrived(m:Manner,r:MannerRules):'hop'|'look'|'none'{
 if(m.phase==='trace'&&m.hops>0){m.hops--;return 'hop';}
 if(!m.chased)return 'none';
 m.phase='look';m.left=r.look;return 'look';
}
/** The search still owes the visitor time, even if its branches are used up. */
export const mannerSearching=(m:Manner,r:MannerRules):boolean=>m.phase==='trace'||m.chased&&(m.searched??0)<r.searchFloor;
export function mannerSpent(m:Manner,r:MannerRules,clock=-Infinity):void{if(!m.chased||m.phase==='giveup')return;m.phase='giveup';m.spentAt=clock;m.left=r.giveup;m.chased=false;(m.seen as Sample[]).length=0;}
/** It has walked after a noise for nothing: tired of it as after a hunt, but without the pose. */
export function mannerTired(m:Manner,clock:number):void{m.spentAt=clock;}
/** Without this the mask that has just turned away is the nearest one to the very next running step, and every escape
 * ends in the same mask coming back. It still sees, and the bell still calls it. */
export const mannerWeary=(m:Manner|null|undefined,r:MannerRules|null,clock:number):boolean=>!!m&&!!r&&(m.phase==='giveup'||clock-(m.spentAt??-Infinity)<r.weary);
/** Standing masks open no doors either. */
export const mannerStands=(m:Manner|null|undefined):boolean=>!!m&&(m.phase==='startle'||m.phase==='look'||m.phase==='giveup');
export type MannerStep={hold:boolean;face:boolean;sweep:number;deaf:boolean;pace:number|null};
const out:MannerStep={hold:false,face:false,sweep:0,deaf:false,pace:null};
/** The returned object is reused by the next call: read it, do not keep it. */
export function stepManner(m:Manner,r:MannerRules,dt:number):MannerStep{
 const time=Number.isFinite(dt)?Math.max(0,dt):0,phase=m.phase;
 out.hold=mannerStands(m);out.face=phase==='startle';out.deaf=phase==='giveup';out.pace=phase==='trace'?r.tracePace:null;
 // One slow look to either side and back to the middle, where the next walk begins.
 out.sweep=phase==='look'?SWEEP*Math.sin((1-Math.max(0,Math.min(1,m.left/Math.max(EPSILON,r.look))))*Math.PI*2):0;
 if(m.chased&&(phase==='look'||phase==='none'))m.searched=(m.searched??0)+time;
 if(phase!=='none'){m.left=Math.max(0,m.left-time);if(m.left<=EPSILON){m.left=0;m.phase='none';m.hops=0;}}
 return out;
}
/** Unit vector of the way you ran while it still saw you, or null if you stood. */
export function heading(m:Manner):Position|null{
 const a=m.seen[0],b=m.seen[m.seen.length-1];if(!a||!b)return null;
 const x=b.x-a.x,z=b.z-a.z,length=Math.hypot(x,z);return length>.3?{x:x/length,z:z/length}:null;
}
/** One cell on along `toward`, two where the corridor runs on; null at a dead end or a corner it cannot guess. */
export function traceHop(from:string,toward:Position|null,nodes:ReadonlyMap<string,Position>,graph:ReadonlyMap<string,readonly string[]>):Position|null{
 if(!toward)return null;
 const ahead=(key:string,least:number)=>{
  const at=nodes.get(key);let best:string|null=null,cosine=least;if(!at)return null;
  for(const next of graph.get(key)??[]){const p=nodes.get(next);if(!p)continue;const dx=p.x-at.x,dz=p.z-at.z,c=(dx*toward.x+dz*toward.z)/Math.max(.1,Math.hypot(dx,dz));if(c>cosine){cosine=c;best=next;}}
  return best;
 };
 const first=ahead(from,.3);if(!first)return null;
 const p=nodes.get(ahead(first,.6)??first)!;return {x:p.x,z:p.z};
}
/** Where a mask goes that has given up: well away from the spot, but not across the whole house. `from`: the visitor. A mask knows nothing of
 * where he is now, but if chance led it after him once more he would take it for the same hunt: it turns to the other side while there is one. */
export function leaveStop<T extends {point:Position;floor:number;visits:number}>(stops:readonly T[],at:Position,floor:number,from?:Position):T|null{
 if(from){const near=Math.hypot(at.x-from.x,at.z-from.z)+LEAVE.aside,other=stops.filter(s=>Math.hypot(s.point.x-from.x,s.point.z-from.z)>=near),best=other.length?leaveStop(other,at,floor):null;if(best)return best;}
 let best:T|null=null,bestDistance=Infinity;
 for(const s of stops){
  if(Math.abs(s.floor-floor)>=.3)continue;const d=Math.hypot(s.point.x-at.x,s.point.z-at.z);if(d<LEAVE.near||d>LEAVE.far)continue;
  if(!best||s.visits<best.visits||s.visits===best.visits&&d<bestDistance){best=s;bestDistance=d;}
 }
 return best;
}
export type EnemyRead='sleep'|'patrol'|'suspect'|'startle'|'chase'|'trace'|'look'|'search'|'giveup'|'stunned';
/** What a mask is doing, for its pose and for what the visitor may be told.
 * `trail`: a mask that follows without having shown itself hunts nobody yet. */
export function enemyRead(e:{dormant?:boolean;alert?:number;investigate:unknown;brain:{mode:string};manner?:Manner|null;trail?:number}):EnemyRead{
 const phase=e.manner?.phase;
 if(e.dormant)return 'sleep';
 if(e.brain.mode==='stunned')return 'stunned';
 if(e.brain.mode==='chase')return (e.trail??0)>0?'suspect':phase==='startle'?'startle':'chase';
 if(phase==='trace'||phase==='giveup')return phase;
 if((e.alert??0)>=SUSPECT_AT)return 'suspect';
 return phase==='look'?'look':e.investigate?'search':'patrol';
}
