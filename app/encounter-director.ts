import type {Position} from './movement.ts';
import {ATTENTION} from './attention.ts';
import {floorBand} from './vertical-layout.ts';
/** 緩急. After a long quiet it sends one mask that is awake anyway past the
 * places the visitor was in a while ago, and after an encounter it sends the
 * others away. It never spawns, never draws, never knows where the visitor is
 * now: only the 24 m district they stood in 12 and 24 live seconds ago. */
export type Tempo={first:number;quiet:number;second:number;glimpse:number;escape:number;capture:number;near:number;far:number;/** Masks that may answer noise at once: at any time, while one is after the visitor, and in the calm that follows. */hearers:number;hunting:number;resting:number};
export const TEMPO:Readonly<Record<'normal'|'hard'|'nightmare',Tempo>>={
 normal:{first:35,quiet:35,second:12,glimpse:25,escape:45,capture:45,near:32,far:170,hearers:ATTENTION.normal,hunting:1,resting:0},
 hard:{first:28,quiet:22,second:10,glimpse:14,escape:30,capture:35,near:32,far:180,hearers:ATTENTION.hard,hunting:2,resting:1},
 nightmare:{first:20,quiet:12,second:8,glimpse:8,escape:20,capture:25,near:28,far:190,hearers:ATTENTION.nightmare,hunting:4,resting:1},
};
/** Order pace, held only while farther than SWEEP_NEAR from the stop: nobody ever sees a patrol hurry. */
export const SWEEP_PACE=4.6,SWEEP_NEAR=24;
export const DIRECTOR={sector:24,late:12,later:24,cross:56,lead:36,ahead:32,own:.08,min:12,max:72,bright:12,level:.15,stray:80,moved:40,life:150,overdue:2,/** Metres by which a mask that was met lately counts as farther away: somebody else should come. */stale:90,glimpse:1,clear:2,awayFrom:60,/** Seconds of a calm after which it looks again who is coming near. */watch:6,awayTo:72,awayWalk:140} as const;
export type DirectorMask={id:number;position:Position;floor:number;free:boolean;arrived:boolean;/** It has just had enough of the visitor. */weary?:boolean};
export type DirectorStop={id:string;point:Position;floor:number;visits:number};
/** `contact`: a mask notices the visitor or hunts them. `sighted`: one merely stands in clear line within 28 m,
 * which counts after a second in all. `held`: bell and rides, during which the beats wait. */
export type DirectorInput={dt:number;player:Position;floor:number;chase:boolean;contact:boolean;sighted?:boolean;held:boolean;masks:readonly DirectorMask[];stops:readonly DirectorStop[];field:(from:Position,floor:number)=>(p:Position)=>number;lit:(p:Position,floor:number)=>number};
/** stop null = released; pace 0 = the mask's own walk. */
export type Order={mask:number;stop:string|null;pace:number};
/** The stop of a mask that plays a 立ち姿: it is borrowed (`lend`), and until it has walked off the director has no say over it. */
export const BEAT_ORDER='beat';
type Sweep={mask:number;stop:DirectorStop|null;crossing:boolean;left:number};
type Trail={x:number;z:number;floor:number;known:boolean};
const NONE:readonly Order[]=Object.freeze([]),KEEP=DIRECTOR.later+1;
const band=(floor:number)=>floorBand(floor),centre=(v:number)=>Math.floor(v/DIRECTOR.sector)*DIRECTOR.sector+DIRECTOR.sector/2;
const sectorKey=(p:Position,floor:number)=>(Math.round(band(floor)/4.8)*64+Math.floor(p.x/DIRECTOR.sector)+32)*64+Math.floor(p.z/DIRECTOR.sector)+32;
const far=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z);
export class EncounterDirector{
 private phase:'quiet'|'contact'|'relief'='quiet';
 private quiet=0;private left=0;private clearFor=0;private sightedFor=0;private chased=false;private met=false;private rest=0;private live=0;private since=0;private round=0;private lent=false;
 private readonly trail:Trail[]=Array.from({length:KEEP},()=>({x:0,z:0,floor:0,known:false}));private head=0;
 private readonly been=new Set<number>();
 /** Who has been sent away in this calm. */private readonly gone=new Set<number>();private watched=0;
 private readonly sweeps:Sweep[]=[0,1].map(()=>({mask:-1,stop:null,crossing:false,left:0}));
 private readonly notBefore:number;private readonly pace:number;private readonly reach:number;private readonly probe={x:0,z:0};
 private way:{goal:DirectorStop;floor:number;path:(p:Position)=>number}|null=null;
 constructor(private readonly tempo:Tempo,o:{firstBeat?:number;pace?:number;reach?:number}={}){
  this.notBefore=Math.max(0,o.firstBeat??0);this.pace=Math.max(.5,o.pace??SWEEP_PACE);this.reach=o.reach??tempo.far;
 }
 get state(){return this.phase;}
 /** Before the first beat of the night nobody listens yet. What is left of a calm holds even while somebody is in sight: the noise of a flight must not fetch the next one. */
 get hearers(){const {first,hearers,hunting,resting}=this.tempo;return this.phase==='contact'&&this.chased?hunting:this.phase!=='quiet'&&this.left>0||this.live<first&&!this.met?resting:hearers;}
 private ago(seconds:number){const t=this.trail[(this.head-1-seconds+KEEP*2)%KEEP];return t.known?t:null;}
 private forget(){for(const t of this.trail)t.known=false;this.been.clear();this.since=0;}
 private drop(s:Sweep){s.mask=-1;s.stop=null;s.crossing=false;s.left=0;}
 /** A glimpse on the way out never shortens the calm that a capture or an escape has earned. */
 private relieve(seconds:number){this.phase='relief';this.left=Math.max(seconds,this.left);this.quiet=0;this.clearFor=0;this.sightedFor=0;this.chased=false;this.met=true;}
 step(i:DirectorInput):readonly Order[]{
  const dt=Number.isFinite(i.dt)?Math.max(0,i.dt):0;if(dt<=0)return NONE;
  const tick=this.remember(dt,i.player,i.floor);
  // Full after a second: a long look must not have to be paid back before the encounter can end.
  this.sightedFor=i.sighted?Math.min(DIRECTOR.glimpse,this.sightedFor+dt):Math.max(0,this.sightedFor-dt);if(!i.held&&this.phase!=='quiet')this.left-=dt;
  if(i.chase||i.contact||this.sightedFor>=DIRECTOR.glimpse-1e-9){this.phase='contact';this.clearFor=0;this.chased||=i.chase;return NONE;}
  if(this.phase==='contact'){
   this.clearFor+=dt;if(this.clearFor<DIRECTOR.clear)return NONE;
   const chased=this.chased;this.relieve(chased?this.tempo.escape:this.tempo.glimpse);if(chased)this.rest=this.tempo.escape;
   this.gone.clear();this.watched=0;return this.disperse(i);
  }
  if(i.held)return NONE;
  if(this.phase==='relief'){if(this.left<=0){this.phase='quiet';this.quiet=this.left=0;return NONE;}
   // The rounds of the others lead somebody by all the time: a calm in which the next one looks round the corner is none.
   if(tick&&++this.watched>=DIRECTOR.watch){this.watched=0;return this.disperse(i);}return NONE;}
  this.quiet+=dt;let orders:Order[]|null=null;
  if(this.lent){for(const s of this.sweeps)if(s.mask>=0){(orders??=[]).push({mask:s.mask,stop:null,pace:0});this.drop(s);}return orders??NONE;}
  const a=this.ago(DIRECTOR.late);if(!a)return NONE;
  for(const s of this.sweeps)if(s.mask>=0){
   s.left-=dt;const mask=this.find(i.masks,s.mask);
   if(!mask||!mask.free||s.left<=0||band(mask.floor)!==band(a.floor)){(orders??=[]).push({mask:s.mask,stop:null,pace:0});this.drop(s);continue;}
   const next=this.onward(s,mask,a,i);
   if(next&&next!==s.stop){s.stop=next;(orders??=[]).push({mask:s.mask,stop:next.id,pace:this.pace});}
   // Nowhere else to go: better an ordinary patrol than a mask that treads on one spot.
   else if(mask.arrived){(orders??=[]).push({mask:s.mask,stop:null,pace:0});this.drop(s);}
  }
  if(tick){const sent=this.send(a,i);if(sent)(orders??=[]).push(sent);}
  return orders??NONE;
 }
 /** Live seconds of calm the bell owes after an escape; asked once per relief. */
 restFor(){const seconds=this.rest;this.rest=0;return seconds;}
 /** 立ち姿: this mask goes in place of the next sweep, whether it was on one or not; until null is said nobody else is sent after the visitor. */
 lend(mask:number|null){this.lent=mask!==null;if(this.lent)for(const s of this.sweeps)if(s.mask===mask)this.drop(s);}
 /** 立ち姿: somebody stood there and was seen, however far away. That is an encounter, and what follows it is calm. */
 glimpsed(){if(this.phase==='quiet'){this.phase='contact';this.clearFor=0;}}
 /** The bell keeps its own calm after a capture, so nothing is handed to it here. */
 captured(extra=0){for(const s of this.sweeps)this.drop(s);this.forget();this.gone.clear();this.watched=0;this.rest=0;this.relieve(this.tempo.capture+(Number.isFinite(extra)?Math.max(0,extra):0));}
 reset(){for(const s of this.sweeps)this.drop(s);this.forget();this.gone.clear();this.watched=0;this.phase='quiet';this.quiet=this.left=this.clearFor=this.sightedFor=this.rest=this.live=0;this.round=0;this.chased=this.met=this.lent=false;this.way=null;}
 private find(masks:readonly DirectorMask[],id:number){for(const m of masks)if(m.id===id)return m;return null;}
 /** One district centre per live second; true on the frame that wrote one. */
 private remember(dt:number,player:Position,floor:number){
  // More seconds than the trail holds would only write the same place over itself.
  this.live+=dt;this.since=Math.min(KEEP,this.since+dt);let wrote=false;
  while(this.since>=1-1e-9){
   this.since-=1;const t=this.trail[this.head];this.head=(this.head+1)%KEEP;t.x=centre(player.x);t.z=centre(player.z);t.floor=band(floor);t.known=Number.isFinite(player.x+player.z);wrote=true;
   const a=this.ago(DIRECTOR.late);if(a)this.been.add(sectorKey(a,a.floor));
  }
  return wrote;
 }
 private nearest(stops:readonly DirectorStop[],a:Trail){let best:DirectorStop|null=null,d=Infinity;for(const s of stops)if(band(s.floor)===a.floor){const e=far(s.point,a);if(e<d||e===d&&best&&s.id<best.id){best=s;d=e;}}return best;}
 /** The next leg of a mask already under way, or null to walk on. */
 private onward(s:Sweep,mask:DirectorMask,a:Trail,i:DirectorInput):DirectorStop|null{
  const away=far(mask.position,a)>DIRECTOR.cross,strayed=far(s.stop!.point,a);let next:DirectorStop|null=null;
  if(away){if(!mask.arrived&&strayed<=(s.crossing?DIRECTOR.stray:DIRECTOR.moved))return null;next=this.nearest(i.stops,a);s.crossing=false;}
  else{
   if(s.crossing&&!mask.arrived&&strayed<=DIRECTOR.stray)return null;
   const back=s.crossing&&mask.arrived?this.nearest(i.stops,a):null;
   next=back&&back!==s.stop?back:this.crossing(mask,a,i)??this.nearest(i.stops,a);s.crossing=true;
  }
  return next;
 }
 private crossing(mask:DirectorMask,a:Trail,i:DirectorInput):DirectorStop|null{
  const b=this.ago(DIRECTOR.later),hx=b&&b.floor===a.floor?a.x-b.x:0,hz=b&&b.floor===a.floor?a.z-b.z:0,h=Math.hypot(hx,hz);let best:DirectorStop|null=null,least=Infinity;
  for(const s of i.stops){
   if(band(s.floor)!==a.floor||this.been.has(sectorKey(s.point,s.floor))||this.sweeps.some(o=>o.mask!==mask.id&&o.stop===s))continue;
   const dx=s.point.x-a.x,dz=s.point.z-a.z,d=Math.hypot(dx,dz);if(d<DIRECTOR.min||d>DIRECTOR.max)continue;
   const base=Math.abs(d-DIRECTOR.lead)-(h?DIRECTOR.ahead*(dx*hx+dz*hz)/(d*h):0)+DIRECTOR.own*far(s.point,mask.position);
   // Sampling the lamps costs more than the rest together: only where the light could decide.
   if(base-DIRECTOR.bright>=least)continue;
   const score=base-(this.crossesLight(mask.position,s.point,a.floor,i.lit)?DIRECTOR.bright:0);
   if(score<least||score===least&&best&&s.id<best.id){best=s;least=score;}
  }
  return best;
 }
 private crossesLight(from:Position,to:Position,floor:number,lit:DirectorInput['lit']){
  const n=Math.max(1,Math.ceil(far(from,to)/4)),p=this.probe;
  for(let k=1;k<=n;k++){p.x=from.x+(to.x-from.x)*k/n;p.z=from.z+(to.z-from.z)*k/n;if(lit(p,floor)>=DIRECTOR.level)return true;}
  return false;
 }
 /** Leaves when the walk ends on the beat: the date is kept by arrival. */
 private send(a:Trail,i:DirectorInput):Order|null{
  const [one,two]=this.sweeps,alone=one.mask<0&&two.mask<0,slot=one.mask<0?one:two;
  if(slot.mask>=0)return null;
  const beat=alone?this.met?this.tempo.quiet:this.tempo.first:this.round,due=Math.max(beat+(alone?0:this.tempo.second)-this.quiet,this.notBefore-this.live);
  if(due>(alone?Math.max(0,this.reach-DIRECTOR.cross)/this.pace:0))return null;
  const goal=this.nearest(i.stops,a);if(!goal)return null;
  // The visitor stays in one district for many seconds and the house does not move: one search of the graph per goal.
  if(this.way?.goal!==goal||this.way.floor!==a.floor)this.way={goal,floor:a.floor,path:i.field(goal.point,a.floor)};
  const reach=this.reach+Math.max(0,this.quiet-beat)*DIRECTOR.overdue;let best:DirectorMask|null=null,least=Infinity,dearest=Infinity;
  for(const m of i.masks){
   if(!m.free||m.id===one.mask||m.id===two.mask||band(m.floor)!==a.floor||far(m.position,a)<this.tempo.near)continue;
   const d=this.way.path(m.position);if(d>reach)continue;const cost=d+(m.weary?DIRECTOR.stale:0);if(cost<dearest||cost===dearest&&best&&m.id<best.id){best=m;least=d;dearest=cost;}
  }
  if(!best||alone&&Math.max(0,least-DIRECTOR.cross)/this.pace<due)return null;
  // The second follows the first as it really comes, or two would arrive together whenever the first had to wait.
  if(alone)this.round=Math.max(beat,this.quiet+Math.max(0,least-DIRECTOR.cross)/this.pace);
  this.met=true;slot.mask=best.id;slot.stop=goal;slot.crossing=false;slot.left=DIRECTOR.life;
  return {mask:best.id,stop:goal.id,pace:this.pace};
 }
 /** The end of an encounter: whoever is still near is sent well away, by its own pace. */
 private disperse(i:DirectorInput):readonly Order[]{
  const orders:Order[]=[],a=this.ago(DIRECTOR.late),taken=new Set<DirectorStop>();
  for(const m of i.masks){
   const sweeping=this.sweeps.find(s=>s.mask===m.id);let stop:DirectorStop|null=null;
   if(a&&m.free&&!(this.gone.has(m.id)&&!m.arrived)&&band(m.floor)===a.floor&&far(m.position,a)<DIRECTOR.awayFrom)for(const s of i.stops){
    if(taken.has(s)||band(s.floor)!==a.floor||far(s.point,a)<=DIRECTOR.awayTo||far(s.point,m.position)>=DIRECTOR.awayWalk)continue;
    if(!stop||s.visits<stop.visits||s.visits===stop.visits&&far(s.point,m.position)<far(stop.point,m.position))stop=s;
   }
   if(stop){taken.add(stop);this.gone.add(m.id);orders.push({mask:m.id,stop:stop.id,pace:0});}else if(sweeping)orders.push({mask:m.id,stop:null,pace:0});
  }
  for(const s of this.sweeps)this.drop(s);
  return orders;
 }
}
/** What the director may know of a mask. The records are kept, so a step allocates nothing. */
type Actor={id:number;position:Position;floor:number;homeFloor:number;dormant?:boolean;alert?:number;hunting?:number;wakeTurn?:number;investigate:unknown;brain:{mode:string};manner?:{phase:string;spentAt?:number}|null;order?:{arrived?:boolean;stop?:string}|null};
/** Awake, on its own storey and with nothing on its mind: only such a mask may be sent anywhere. The guard never is. */
export const atEase=(e:Actor,guard:number)=>e.id!==guard&&!e.dormant&&e.brain.mode==='patrol'&&!e.investigate&&!(e.hunting??0)&&!(e.wakeTurn??0)&&(e.alert??0)<.2&&(!e.manner||e.manner.phase==='none')&&Math.abs(e.floor-e.homeFloor)<.3;
/** `since`: a mask that had enough of the visitor after this moment is weary. */
export function directorMasks(actors:readonly Actor[],guard:number,into:DirectorMask[],since=Infinity):DirectorMask[]{
 into.length=Math.min(into.length,actors.length);
 for(let k=0;k<actors.length;k++){
  const e=actors[k],m=into[k]??={id:e.id,position:e.position,floor:e.floor,free:false,arrived:false};
  m.id=e.id;m.position=e.position;m.floor=e.floor;m.arrived=!!e.order?.arrived;m.weary=(e.manner?.spentAt??-Infinity)>since;
  m.free=e.order?.stop!==BEAT_ORDER&&atEase(e,guard);
 }
 return into;
}
