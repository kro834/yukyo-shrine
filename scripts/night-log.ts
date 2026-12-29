/** The book of a night: an onlooker who knows everything, tells the visitor nothing and changes nothing. */
import type {WorldCue} from '../app/world-cues.ts';
import type {Position} from '../app/movement.ts';
import {enemyRead} from '../app/enemy-manner.ts';
import {segmentHits} from '../app/spatial.ts';
import type {Enemy} from '../app/shrine-gameplay.ts';
import {CHARACTERS,Visitor,type Character,type Use} from './night-visitor.ts';
import {DT,raise,type World} from './night-world.ts';
import {apart} from './night-feet.ts';
import {Hunts,Stands,type Beginning,type Ending,type Hunt,type Look,type Standing} from './night-hunts.ts';
import {Finds,type Found} from './night-finds.ts';
/** Metres up to which a mask counts as met. */
const MET=28;
/** Meetings with less than so many seconds between them are one to whoever lives through them. */
const APART=20;
export type Moment={t:number;x:number;z:number;floor:number;mood:string;known:string;/** nearest three masks, seen or not */masks:{id:number;x:number;z:number;d:number;mode:string;seen:boolean;first:number|null}[]};
export type Capture={t:number;last:boolean;x:number;z:number;by:number|null;kind:string;cause:string;/** metres from which this mask was first seen in this meeting, and seconds before */seenFrom:number|null;seenBefore:number|null;hands:string;near:{doors:number;lanterns:number;bridges:number;structures:string[]};film:Moment[]};
export type Stop={t:number;seconds:number;x:number;z:number;floor:number;/** what he was about meanwhile */mood:string};
export type Row={kind:'night';t:number;cut:boolean;clear:number|null;first:number|null;sight:number|null;encounters:number;/** the length of every hunt, from the first mask that shows itself to the last that lets go */chases:number[];hunts:Hunt[];/** share of the night with somebody behind him */hunted:number;/** the same mask again within 30 s */again:{t:number;id:number;after:number;how:Ending}[];/** which kinds he met */kinds:string[];/** times a mask that sensed him within the last two seconds came within a metre and passed */brushed:number;/** masks that stood 20 s and longer without being held */standing:Standing[];captures:number;last:number;tolls:number;rooms:number;lanterns:number;/** longest stretch without a mask, a sound of the house or a find, and that without a mask or a bell */longest:number;hush:number;empty:number;converging:number;metres:number;used:Record<Use,number>;machines:number;doors:number;beats:number|null;stops:Stop[];caught:Capture[];ms:number;ready:number|null;bead:number|null;final:number|null;/** what was found, and what was opened in vain */found:Found};
/** What is news to a visitor who hears or finds it. His own feet and hands, and what only repeats itself, are none. */
const news=(c:WorldCue)=>c.kind==='bell'||c.kind==='pickup'||c.kind==='mirror-pickup'||c.kind==='note'||c.kind==='recover'||c.kind==='lantern'||c.kind==='offer'||c.kind==='pact'||c.kind==='item'&&c.action==='pickup'||c.kind==='notice'||c.kind==='chase'||c.kind==='lamp'||c.kind==='mechanism'||c.kind==='structure'||c.kind==='finale'||c.kind==='rite';
export class Night{
 readonly world:World;readonly visitor:Visitor;readonly finds=new Finds();t=0;over=false;readonly caught:Capture[]=[];readonly hunts=new Hunts();readonly standing=new Stands();readonly stops:Stop[]=[];/** What happened, a line for each: to be read like a story. */readonly story:string[]=[];
 private readonly looks:Look[]=[];private readonly lost=new Map<number,Ending>();private readonly sensed=new Map<number,number>();private readonly close=new Set<number>();private brushed=0;private worked=-99;private machines=0;private readonly beheld=new Map<number,number>();private flashes=0;private flashAt=-99;private stillAt=-99;
 private readonly film:Moment[]=[];private filmAt=0;private second=0;private together=0;private quiet=0;private longest=0;private hush=0;private hushes=0;private hushed=0;private met=-99;private encounters=0;
 private sight:number|null=null;private first:number|null=null;private bead:number|null=null;private ready:number|null=null;private final:number|null=null;private bells=0;private anchor:Position&{t:number;floor:number;mood:string[]};private ms=0;private last=0;
 /** What the visitor and everybody else does, folded into one number: equal for equal nights. */
 hash=0x811c9dc5;cues:readonly WorldCue[]=[];
 constructor(world:World,who:Character,flash=true,salt=world.seed){this.world=world;this.visitor=new Visitor(world,who,salt,flash);this.anchor={x:world.camera.position.x,z:world.camera.position.z,t:0,floor:0,mood:[]};}
 private fold(n:number){this.hash=Math.imul(this.hash^(Math.round(n*1000)|0),16777619)>>>0;}
 step():boolean{
  const {world:{w,camera,enemies,rules},visitor:v}=this,p=camera.position;
  v.act(DT);const c0=process.cpuUsage();const caught=w.step(DT),c=process.cpuUsage(c0);this.ms+=(c.user+c.system)/1000;this.t+=DT;const {t}=this;
  const cues=this.cues=w.drainCues();v.hear(cues);
  this.fold(p.x);this.fold(p.z);for(const e of enemies.actors){this.fold(e.position.x);this.fold(e.position.z);}this.fold(cues.length);
  if(caught){this.seize(p);v.caught();this.anchor={x:p.x,z:p.z,t,floor:0,mood:[]};}
  const chase=w.known().state==='chase';this.follow(cues,caught);
  const seen=v.inView.length>0,near=v.inView.some(s=>s.distance<=MET),contact=near||chase;
  if(seen)this.sight??=t;if(contact){this.first??=t;if(t-this.met>=APART)this.encounters++;this.met=t;}
  for(const c of cues){if(c.kind==='pickup')this.bead??=t;if(c.kind==='finale')this.final??=t;if(c.kind==='bell'&&c.beat==='toll'&&this.final===null)this.bells++;}
  if(this.final!==null)this.ready??=t;
  this.finds.step({t,p,floor:rules.view.elevation,metres:v.feet.metres,rooms:v.entered,machines:v.machines,room:v.inRoom,over:this.final!==null},cues);
  const loud=contact||cues.some(news);if(loud){this.longest=Math.max(this.longest,this.quiet);this.quiet=0;}else this.quiet+=DT;
  if(contact||cues.some(c=>c.kind==='bell')){if(this.hush>=90)this.hushed+=this.hush;this.hushes=Math.max(this.hushes,this.hush);this.hush=0;}else this.hush+=DT;
  if((this.second+=DT)>=1){this.second=0;let n=0;for(const e of enemies.actors)if(!e.dormant&&e.floor<.5&&(e.investigate||e.brain.mode==='chase'))n++;if(n>=4)this.together++;}
  if((this.filmAt-=DT)<=0){this.filmAt=.5;this.film.push(this.shot(p));if(this.film.length>41)this.film.shift();}
  this.linger(p,rules.view.elevation);
  return this.over=!!w.completed;
 }
 private say(line:string){const m=this.world.camera.position;this.story.push(`${Math.floor(this.t/60)}:${(this.t%60).toFixed(1).padStart(4,'0')} (${m.x.toFixed(0)}, ${m.z.toFixed(0)}) ${line}`);}
 /** What had set a mask on its way when it found him. */
 private origin(e:Enemy):Beginning{return (e.hunting??0)>0?'toll':e.investigate?e.heard??'called':e.manner?.chased?'search':e.order?'sent':'round';}
 /** What stands between a mask and the visitor in the moment in which it loses him. */
 private between(e:Enemy):Ending{
  const {world:{w,camera:{position:p},enemies,rules,place}}=this,{t}=this,floor=rules.view.elevation;
  if(t-this.worked<8||w.riding)return 'structure';if(t-this.stillAt<4)return 'stop';if(Math.abs(e.floor-floor)>=1)return 'stairs';if(e.heard==='bell')return 'bell';
  if(segmentHits(place.doors.blockers(floor>2.4?4.8:0),e.position.x,e.position.z,p.x,p.z))return 'door';
  if(floor<1&&segmentHits(rules.houseMovers.walls as never,e.position.x,e.position.z,p.x,p.z))return 'structure';
  return enemies.playerExposure<=0||!this.visitor.light?'dark':'outrun';
 }
 /** Who hunts him, how it began, how it ends. */
 private follow(cues:readonly WorldCue[],caught:boolean){
  const {world:{w,enemies,rules,camera:{position:p}},visitor:v,t,looks,hunts}=this;
  if(v.machines>this.machines){this.machines=v.machines;this.worked=t;}if(v.used.flash>this.flashes){this.flashes=v.used.flash;this.flashAt=t;}if(w.abilities().stop.active>0)this.stillAt=t;
  looks.length=0;const stand:{id:number;kind:string;x:number;z:number;floor:number;what:string}[]=[],was=hunts.all.length,now=hunts.now,more=hunts.again.length;
  for(const e of enemies.actors){
   if((e.wakeIn??0)>0)continue;const read=enemyRead(e),sight=v.inView.find(s=>s.id===e.id),d=Math.hypot(e.position.x-p.x,e.position.z-p.z),same=Math.abs(e.floor-rules.view.elevation)<1;
   if(e.dormant&&!this.sensed.has(e.id))continue;
   if(read==='chase'||read==='startle')this.lost.delete(e.id);else if(!this.lost.has(e.id)&&this.sensed.has(e.id))this.lost.set(e.id,read==='stunned'||read==='sleep'?t-this.flashAt<1?'flash':'ward':this.between(e));
   if(read==='chase'&&e.brain.lostFor===0||read==='startle')this.sensed.set(e.id,t);
   if(same&&d<1&&t-(this.sensed.get(e.id)??-99)<2&&read!=='stunned'&&read!=='sleep'&&!caught){if(!this.close.has(e.id)){this.close.add(e.id);}}else if(this.close.delete(e.id)&&!caught&&read!=='stunned'&&read!=='sleep'){this.brushed++;this.say(`#${e.id} ${e.kind} passes within a metre and does not take him (${read})`);}
   looks.push({id:e.id,kind:e.kind,read,met:!!sight&&sight.distance<=MET&&!e.dormant,metres:d,lit:e.alertSource!=='dark',from:this.origins.get(e.id)??'round',why:this.lost.get(e.id)??'outrun'});
   if(read!=='chase'&&read!=='startle'&&read!=='trace')this.origins.set(e.id,this.origin(e));
   stand.push({id:e.id,kind:e.kind,x:e.position.x,z:e.position.z,floor:e.floor,what:read==='stunned'||read==='sleep'?'held':read+(e.stand?':'+e.stand.why:'')+(e.order?' sent':'')+(e.leash?' leash':'')});
   if(sight&&!e.dormant){if(t-(this.beheld.get(e.id)??-99)>APART)this.say(`sees #${e.id} ${e.kind} at ${sight.distance.toFixed(0)} m, ${read}${e.order?', sent':''}`);this.beheld.set(e.id,t);}
  }
  hunts.step(t,DT,looks,caught);this.standing.step(t,stand);
  const h=hunts.all.at(-1);
  if(hunts.all.length>was&&h)this.say(`HUNT ${hunts.all.length}: #${h.ids[0]} ${h.kinds[0]} from ${h.metres.toFixed(0)} m, ${h.lit?'in the light':'felt in the dark'}, ${h.unseen?'he does not see it':'before his eyes'}, brought by ${h.from}`);
  else if(h&&!now&&hunts.now)this.say(`the hunt goes on (${h.kinds.join(', ')})`);
  if(h&&now&&!hunts.now)this.say(`the hunt ends after ${(h.end-h.t).toFixed(0)} s: ${h.how}`);
  if(hunts.again.length>more){const a=hunts.again.at(-1)!;this.say(`the same mask #${a.id} again, ${a.after.toFixed(1)} s after ${a.how}`);}
  for(const c of cues)if(news(c)&&c.kind!=='chase')this.say(c.kind+('beat' in c?' '+c.beat:'')+('color' in c?' '+c.color:'')+('action' in c?' '+c.action:'')+('act' in c?' '+c.act:'')+('name' in c?' '+c.name:'')+(c.kind==='mechanism'&&c.house?' '+c.house.what:''));
  if(caught)this.say('CAUGHT');
 }
 private readonly origins=new Map<number,Beginning>();
 /** This moment as the film keeps it. */
 shot(p:Position=this.world.camera.position):Moment{
  const {world:{w,enemies,rules},visitor:v}=this,at=enemies.actors.filter(e=>!e.dormant&&!((e.wakeIn??0)>0)&&Math.abs(e.floor-rules.view.elevation)<2).map(e=>({id:e.id,x:+e.position.x.toFixed(1),z:+e.position.z.toFixed(1),d:+apart(e.position,p).toFixed(1),mode:e.brain.mode as string,seen:v.inView.some(s=>s.id===e.id),first:v.seen.get(e.id)?.first??null})).sort((a,b)=>a.d-b.d).slice(0,3);
  return {t:+this.t.toFixed(1),x:+p.x.toFixed(1),z:+p.z.toFixed(1),floor:+rules.view.elevation.toFixed(1),mood:v.mood,known:w.known().state,masks:at};
 }
 /** Written down when it has already happened: the visitor stands elsewhere, so the place is that of the last picture of the film. */
 private seize(p:Position){
  const {world:{w,place},visitor:v,film}=this,here=film.at(-1)??this.shot(p),by=here.masks[0]??null,known=by&&v.seen.get(by.id),a=w.abilities(),within=(q:Position,m:number)=>apart(q,here)<m,r=w.captureReport(),plan=place.layout.plan;
  this.caught.push({t:+this.t.toFixed(1),last:this.final!==null,x:here.x,z:here.z,by:by?.id??null,kind:by?place.enemies.actors.find(e=>e.id===by.id)?.kind??'':'',cause:r?.cause??'',seenFrom:known?+known.first.toFixed(1):null,seenBefore:known?+(this.t-known.since).toFixed(1):null,
   hands:`flash ${a.burst.left<=0?'ready':a.burst.left.toFixed(0)+' s'}, stop ${a.stop.left<=0?'ready':a.stop.left.toFixed(0)+' s'}, ward ${a.ward}, bell ${a.bell}, mirror ${a.mirror.count}`,
   near:{doors:place.doors.states.filter(d=>within(d.spec,14)).length,lanterns:place.search.sites.filter(s=>within(s.corner,14)).length,bridges:plan.bridges.filter(b=>b.cells.some(([x,z]:readonly [number,number])=>within({x:x*4,z:z*4},20))).length,structures:(place.structures?.placed??[]).filter(s=>within(s.centre,24)).map(s=>s.kind)},film:[...film]});
  film.length=0;
 }
 private linger(p:Position,floor:number){
  const {anchor:a,t}=this;
  if(Math.hypot(p.x-a.x,p.z-a.z)>1.5||Math.abs(floor-a.floor)>1){if(t-a.t>=15)this.stops.push({t:+a.t.toFixed(1),seconds:+(t-a.t).toFixed(1),x:+a.x.toFixed(1),z:+a.z.toFixed(1),floor:a.floor,mood:a.mood.join(', ')});a.x=p.x;a.z=p.z;a.t=t;a.floor=floor;a.mood.length=0;}
  const {doing}=this.visitor;if(a.mood.length<8&&!a.mood.includes(doing))a.mood.push(doing);
 }
 row(cut:boolean):Row{
  const {t,visitor:v,world}=this,{captures,last}={captures:this.caught.filter(c=>!c.last).length,last:this.caught.filter(c=>c.last).length},a=this.anchor,stops=[...this.stops,...t-a.t>=15?[{t:+a.t.toFixed(1),seconds:+(t-a.t).toFixed(1),x:+a.x.toFixed(1),z:+a.z.toFixed(1),floor:a.floor,mood:a.mood.join(', ')}]:[]];
  const beats=(world.rules as {beats?:{count?:number}}).beats?.count??null,hushed=this.hushed+(this.hush>=90?this.hush:0);
  return {kind:'night',t:+t.toFixed(1),cut,clear:this.over?+t.toFixed(1):null,first:this.first,sight:this.sight,encounters:this.encounters,chases:this.hunts.all.map(c=>+(c.end-c.t).toFixed(1)),hunts:this.hunts.all.map(h=>({...h,t:+h.t.toFixed(1),end:+h.end.toFixed(1),run:+h.run.toFixed(1),metres:+h.metres.toFixed(1),rest:h.rest===null?null:+h.rest.toFixed(1)})),hunted:this.hunts.all.reduce((a,h)=>a+h.run,0)/Math.max(1,t),again:[...this.hunts.again],kinds:[...this.hunts.kinds],brushed:this.brushed,standing:[...this.standing.all],captures,last,tolls:this.bells,rooms:v.entered.size,lanterns:v.lanterns,longest:+Math.max(this.longest,this.quiet).toFixed(1),hush:+Math.max(this.hushes,this.hush).toFixed(1),empty:hushed/Math.max(1,t),converging:this.together/Math.max(1,t),metres:Math.round(v.feet.metres),used:{...v.used},machines:v.machines,doors:v.shut,beats,stops,caught:this.caught,ms:Math.round(this.ms),ready:this.ready,bead:this.bead,final:this.final,found:this.finds.result(t)};
 }
}
export {CHARACTERS,DT,raise,type Character,type World};
