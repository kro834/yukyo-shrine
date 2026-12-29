/** Scripted visitors for whole nights. They have what a player has: the picture (`Eyes`), what the page tells them (`w`), the map they
 * have drawn themselves (`Sheet`), and a body. Everything they decide comes from that and from one seeded stream of their own. */
import {HALF,SPAN,cellIndex} from '../app/ink-map.ts';
import {octant} from '../app/districts.ts';
import type {Position} from '../app/movement.ts';
import {seededRandom} from '../app/seeded-random.ts';
import type {WorldCue} from '../app/world-cues.ts';
import {Feet,apart,toward,turn} from './night-feet.ts';
import {Last} from './night-last.ts';
import {Flood,Sheet,cellOf,middle,type Floor,type Opening} from './night-sheet.ts';
import {Eyes,type Sighting,type World} from './night-world.ts';
export type Character='careful'|'typical'|'runner';
export const CHARACTERS:readonly Character[]=['careful','typical','runner'];
/** What makes one of them: seconds until he understands, metres from which a mask worries him, how much of the way he runs, and when he
 * reaches for his tools. `heeds`: metres he walks for what a flame has told him. `misses`: how often he leaves a room or passes a thing without having looked. */
export const TRAITS={
 careful:{startle:.4,wary:26,hide:9,runs:0,flash:9,stop:5.5,aim:.12,shuts:1,reads:.9,misses:.03,curious:.35,lanterns:1,bank:2,tools:.95,red:false,heeds:110},
 typical:{startle:.65,wary:16,hide:5,runs:.33,flash:7.5,stop:3.6,aim:.3,shuts:.75,reads:.35,misses:.15,curious:.6,lanterns:.8,bank:3,tools:.7,red:true,heeds:90},
 runner:{startle:.5,wary:8,hide:1,runs:.85,flash:6.5,stop:2.8,aim:.35,shuts:.2,reads:0,misses:.3,curious:.15,lanterns:.35,bank:9,tools:.35,red:true,heeds:45},
} as const;
export type Seen=Sighting&{/** when last, when first in this meeting, and from how far */at:number;since:number;first:number;/** metres nearer than a second ago */nearing:number;was:number;wasAt:number};
type Errand={kind:'bead'|'bundle'|'thing'|'lantern'|'door'|'way'|'altar'|'gold'|'stairs'|'plate'|'away'|'stroll'|'comb';route:number[];end:Position|null;score:number;key:string;floor:Floor;run?:boolean;/** what is still to be looked at in a building */about?:Position[];/** of a lantern */kana?:string};
export type Use='flash'|'stop'|'ward'|'bell'|'mirror';
const PURSUED=new Set(['chase','startle','trace']);
export class Visitor{
 readonly world:World;readonly who:Character;readonly eyes:Eyes;readonly feet:Feet;readonly sheet:Sheet;readonly traits;readonly random:()=>number;
 /** In a word what he is doing, for whoever reads the log. */
 mood='look';light=true;t=0;readonly seen=new Map<number,Seen>();readonly inView:Sighting[]=[];
 readonly used:Record<Use,number>={flash:0,stop:0,ward:0,bell:0,mirror:0};readonly entered=new Set<string>();machines=0;lanterns=0;shut=0;readonly plates=new Set<string>();
 readonly mine=new Flood();readonly theirs=new Flood();private readonly last:Last;
 private errand:Errand|null=null;private wait=0;private spin=0;private startled=0;private fleeing=false;private safeFor=9;private hiding=0;private calmUntil=0;private halt=0;private toss:number|null=null;private aiming=-1;private glance=0;private glanceAt=0;private glanceTo=0;private raised=0;private raisedAt=-9;
 private readonly refused=new Map<string,number>();private readonly stumbles=new Map<string,number>();private readonly machineAt=new Map<string,number>();private readonly kana=new Map<number,string>();private readonly told=new Map<string,{colour:string;count:number|null;lean:number|null}>();
 private here:Floor=0;private cell=-1;private room=0;private rethink=0;private wardAt=-9;private duck=0;private rode=0;private kindle=0;private scan=0;private readFor=0;private readKey='';private dodged=0;private willing=true;/** How much he expects behind the paper beside a red or gold lantern, 0 to 1: what he has met there so far. */private luck=.5;private besides='';/** The crossing whose flame sent him on, until he has made the next one speak. */private sent:string|null=null;/** Where red lies in the lanes, the sheet shows him all of them at once: those he has not looked down yet. */private comb=new Set<number>();private combed='';private moved=0;private readonly pace:Position={x:0,z:0};private paceAt=0;private strodeAt=0;private pacing=0;/** Where he came from, when he hides. */private watchful=0;private blockedAt=-9;private climb:Position|null=null;private flash:boolean;
 constructor(world:World,who:Character,seed:number,flash=true){
  this.world=world;this.who=who;this.traits=TRAITS[who];this.flash=flash;this.eyes=new Eyes(world);this.feet=new Feet(world,this.eyes);this.sheet=new Sheet(()=>world.w.mapSource()!);
  this.random=seededRandom((Math.imul(seed,7919)^0xabc^who.length*0x51d)>>>0);this.last=new Last(this);
 }
 get p():Position{return this.world.camera.position;}
 /** The room he stands in, by storey and number, as `entered` keeps it. */
 get inRoom():string|null{return this.room?this.here+':'+this.room:null;}
 /** What he is about, in more words: for the list of stands. */
 get doing(){const e=this.errand,n=e?.route[0],m=n===undefined?e?.end:middle(n);return this.mood+(e?` ${e.kind} ${e.route.length} cells`+(m?` to ${m.x.toFixed(0)},${m.z.toFixed(0)}`:''):'')+(this.feet.stuck>.3?' held':'');}

 // ---- What he sees and hears
 private watch(){
  const {seen,t}=this;this.eyes.masks(this.inView);
  for(const s of this.inView){
   const old=seen.get(s.id),fresh=!old||t-old.at>12,m:Seen=fresh?{...s,at:t,since:t,first:s.distance,nearing:0,was:s.distance,wasAt:t}:old;
   if(!fresh){if(t-m.wasAt>=1){m.nearing=m.was-s.distance;m.was=s.distance;m.wasAt=t;}Object.assign(m,s);m.at=t;}
   seen.set(s.id,m);
  }
  // The hand mirror shows them all, through walls.
  if(this.world.w.abilities().mirror.active>0)for(const e of this.world.w.enemyDirections()){
   if(e.level!=='same')continue;const q=this.along(e.angle,e.distance),old=seen.get(e.id),m:Seen=old??{id:e.id,x:q.x,z:q.z,floor:0,distance:e.distance,read:'patrol',at:t,since:t,first:e.distance,nearing:0,was:e.distance,wasAt:t};
   m.x=q.x;m.z=q.z;m.distance=e.distance;m.at=t;m.read=e.dormant?'sleep':e.stunned?'stunned':e.chasing?'chase':'patrol';seen.set(e.id,m);
  }
 }
 /** The point that lies `angle` to the right of the view and so many metres away. */
 along(angle:number,distance:number):Position{const a=this.world.camera.rotation.y-angle;return {x:this.p.x-Math.sin(a)*distance,z:this.p.z-Math.cos(a)*distance};}
 hear(cues:readonly WorldCue[]){
  for(const c of cues){
   if(c.kind==='bell'&&c.beat==='toll')this.sheet.forget();
   else if(c.kind==='say'&&c.line.includes('屈めば'))this.duck=this.t+7;
   else if(c.kind==='lantern'){this.lanterns++;this.sent=c.count===0&&c.lean!==null?c.kana:null;if(c.colour!=='blue'&&c.count>0&&(c.colour==='gold'?this.who==='runner':this.traits.red))this.spread(c.kana);}
   if((c.kind==='note'||c.kind==='mirror-pickup'||c.kind==='item'&&c.action==='pickup')&&this.besides&&this.besides===this.inRoom){this.luck=Math.min(1,this.luck+.35);this.besides='';}
   if(c.kind==='pickup'&&c.color!=='blue')this.comb.clear();
   if(c.kind==='pickup'||c.kind==='recover'||c.kind==='note'||c.kind==='mirror-pickup'||c.kind==='item'&&c.action==='pickup'){if(!this.fleeing)this.errand=null;}
   else if(c.kind==='door'&&!c.open&&this.fleeing)this.shut++;
  }
 }
 /** He wakes somewhere else, with empty hands and nothing left of his plan. */
 caught(){this.errand=null;this.seen.clear();this.inView.length=0;this.fleeing=false;this.toss=null;this.startled=this.hiding=this.wait=this.spin=this.halt=this.kindle=this.scan=this.readFor=0;this.aiming=-1;this.moved=0;this.safeFor=9;this.calmUntil=0;this.climb=null;this.feet.dropped();this.last.reset();this.wait=1.2;}

 // ---- One moment
 act(dt:number){
  const {w,torch}=this.world;this.t+=dt;this.sheet.time=this.t;this.watch();this.locate();
  const turned=w.takeTurn();if(turned)this.world.camera.rotation.y=turn(this.world.camera.rotation.y+turned);
  if(w.pact().ask)this.bargain();
  w.hold(false);this.light=true;
  if(w.riding){this.mood='ride';this.feet.rest(dt);this.errand=null;this.climb=null;if((this.rode+=dt)>25){w.press();this.rode=0;}torch.visible=true;return;}
  this.rode=0;
  if(w.finale){this.mood='last';this.last.act(dt);}else if(!this.threatened(dt))this.calm(dt);
  torch.visible=this.light;
 }
 private locate(){
  const {w}=this.world,at=w.place();this.here=at.floor;const c=cellOf(this.p);if(c===this.cell)return;this.cell=c;if(at.floor===0)for(const i of this.comb){const m=middle(i);if(apart(m,this.p)<10&&this.eyes.clear(this.p,m))this.comb.delete(i);}if(at.floor===0)this.kana.set(c,at.kana);
  const known=this.told.get(at.kana);if(!known)this.told.set(at.kana,{colour:at.colour,count:null,lean:null});
  const n=this.sheet.ink(this.here).plan.room[c];if(this.besides&&this.here+':'+n!==this.besides){this.luck=Math.max(0,this.luck-.2);this.besides='';}
  if(n&&n!==this.room){const key=this.here+':'+n;if(at.floor===0&&(at.colour!=='blue'||this.lamp(at.kana)?.count===0)&&!this.entered.has(key))this.besides=key;if(!this.entered.has(key)){this.entered.add(key);if(this.random()>=this.traits.misses)this.spin=1.1+this.random()*.8;}}this.room=n;
 }
 /** The altar asks: he takes the first card or none. */
 private bargain(){const pact=this.world.w.pact();pact.answer(this.who==='runner'||this.random()<.3?null:pact.ask!.cards[0].id);}
 use(kind:Use):boolean{
  const {w}=this.world,a=w.abilities();let done=false;
  if(kind==='flash')done=this.flash&&a.burst.left<=0&&!a.burst.struck&&w.burst()!==null;
  else if(kind==='stop')done=a.stop.left<=0&&a.stop.active<=0&&w.stopTime();
  else if(kind==='mirror')done=a.mirror.count>0&&a.mirror.active<=0&&w.useMirror();
  else if(a[kind]>0){const r=w.useItem(kind);done=r==='thrown'||r==='placed';}
  if(done)this.used[kind]++;return done;
 }

 // ---- Fear
 /** The nearest mask that is after him, as far as he knows where it is. */
 pursuer(within=4):Seen|null{let best:Seen|null=null;for(const s of this.seen.values())if(this.t-s.at<within&&PURSUED.has(s.read)&&Math.abs(s.floor-this.world.rules.view.elevation)<2&&(!best||s.distance<best.distance))best=s;return best;}
 /** What it costs him to enter a cell while he remembers whom he saw where, and where the bell has called them. */
 dearness(edge=14){
  const {w}=this.world,spots=[...this.seen.values()].filter(s=>this.t-s.at<28&&s.read!=='stunned'&&(s.floor<2.4?0:s.floor<7?1:2)===this.here).map(s=>({x:s.x,z:s.z,near:s.read==='sleep'?5:this.t-s.at<12?edge*1.6:edge,steep:s.read==='sleep'?20:4}));
  const n=w.nightStatus(),toll=(n.state==='warning'||n.state==='hunt')&&w.marks().toll,spot=toll?this.along(toll.angle,toll.distance):null,out=!!toll&&toll.distance>27;
  return (i:number)=>{const m=middle(i);let c=0;for(const s of spots){const d=Math.hypot(s.x-m.x,s.z-m.z);if(d<s.near)c+=(s.near-d)*s.steep+(d<4?60:0);}if(spot&&this.here===0&&Math.hypot(spot.x-m.x,spot.z-m.z)<31)c+=out?160:24;return c;};
 }
 private threatened(dt:number):boolean{
  const {w}=this.world,{traits:c,t}=this,known=w.known(),chase=known.state==='chase',n=w.nightStatus();
  if(chase){
   this.safeFor=0;this.hiding=0;
   if(!this.fleeing){
    // First a start, longer when it comes from behind.
    this.startled+=dt;const it=this.pursuer(1);this.mood='startled';
    // Whom he has been watching startles him less.
    const expected=!!it&&(this.t-it.since>1.5||this.hot()!==null);
    if(this.startled<(expected?c.startle*.55:c.startle+(it?0:.35))){this.feet.rest(dt,it?toward(this.p,it):this.world.camera.rotation.y+1.5);return true;}
    this.fleeing=true;this.willing=this.random()<c.tools;this.errand=null;this.rethink=0;this.halt=0;this.kindle=0;if(w.crouching)w.toggleCrouch();
   }
  }else{this.startled=0;this.safeFor+=dt;if(this.fleeing&&this.safeFor>1&&(!this.errand||this.safeFor>3.5)){this.fleeing=false;this.errand=null;this.hiding=c.hide*(.7+this.random()*.6);this.watchful=turn(this.world.camera.rotation.y+Math.PI);}}
  if(this.fleeing){this.toss=null;this.flee(dt);return true;}
  // The bell flies to where he looks: he turns away from the mask first.
  if(this.toss!==null){this.feet.rest(dt,this.toss);if(Math.abs(turn(this.toss-this.world.camera.rotation.y))<.1){this.use('bell');this.toss=null;}return true;}
  const near=this.nearest(),warned=w.noticeLevel()>.4;
  if(near&&(near.read==='chase'||near.distance<3.2)&&near.read!=='sleep'&&this.halt<=0){this.dodge(dt,near,true);return true;}
  if(this.errand?.kind==='away'){this.mood='away';this.light=this.who==='runner';if(this.follow(dt,!!this.errand.run))return true;this.errand=null;
   // Round one corner only, and it comes this way: farther.
   const it=this.hot();if(it&&this.moved<3&&this.shelter(it,known.state==='search'&&this.who!=='careful')){this.moved++;return true;}
   this.moved=0;this.hiding=Math.max(this.hiding,Math.min(4,c.hide*.5));this.watchful=turn(this.world.camera.rotation.y+Math.PI);}
  if(near&&near.read!=='sleep'&&near.distance<c.wary&&(t>this.calmUntil||near.distance<c.wary*.5&&near.nearing>.5||warned)){this.dodge(dt,near,warned);return true;}
  // They look for him, and he knows from where they come.
  if(known.state==='search'&&this.hiding<=0&&this.who!=='runner'){const it=this.hot();if(it&&this.shelter(it,this.who!=='careful')){this.moved=1;return true;}}
  if((n.state==='warning'||n.state==='hunt'&&this.who!=='runner')&&this.here===0){const toll=w.marks().toll;if(toll&&toll.distance<27&&this.leave(this.along(toll.angle,toll.distance),n.left)){this.follow(dt,!!this.errand!.run);return true;}}
  if(this.hiding>0){
   this.hiding-=dt;this.mood='hide';this.light=this.who==='runner';if(this.who==='careful'&&!w.crouching&&this.hiding>2)w.toggleCrouch();
   if(near&&near.distance<10&&near.nearing>.4){this.hiding=0;this.dodge(dt,near,true);return true;}
   const hot=this.hot();this.feet.rest(dt,(hot?toward(this.p,hot):this.watchful)+.9*Math.sin(t*1.7));if(this.hiding<=0||known.state==='none'&&!hot&&this.hiding<c.hide*.3){this.hiding=0;if(w.crouching)w.toggleCrouch();}return true;
  }
  if(w.crouching&&t>this.duck)w.toggleCrouch();
  return false;
 }
 /** Somebody awake who was close to him a few seconds ago and has not been seen to go away. */
 private hot():Seen|null{let best:Seen|null=null,near=18;for(const s of this.seen.values()){const d=apart(this.p,s);if(this.t-s.at<9&&s.nearing>-.5&&s.read!=='sleep'&&s.read!=='stunned'&&Math.abs(s.floor-this.world.rules.view.elevation)<2&&d<near){best=s;near=d;}}return best;}
 private nearest(){let best:Seen|null=null;for(const s of this.inView){const m=this.seen.get(s.id)!;if(s.read!=='stunned'&&(!best||s.distance<best.distance))best=m;}return best;}
 /** A mask that has not found him yet: light out, let it pass, or out of its sight. */
 private dodge(dt:number,it:Seen,urgent:boolean){
  const {w}=this.world;this.mood='wary';this.light=this.who==='runner';this.kindle=0;
  if(this.halt<=0){this.halt=this.who==='careful'?4.5:2.2;if(this.random()<this.traits.tools*.5)this.use('mirror');}
  const coming=it.nearing>.6||it.read==='search'||it.read==='suspect';this.halt-=dt;
  if(urgent||it.distance<7||coming&&it.distance<this.traits.wary*.7||this.halt<=0){
   this.halt=0;this.calmUntil=this.t+7;this.dodged++;
   // Whoever meets the same one again and again sends it elsewhere.
   if(this.dodged%3===2&&this.random()<this.traits.tools&&w.abilities().bell>0&&it.distance>9)this.toss=turn(toward(this.p,it)+1.9);
   if(this.shelter(it,it.distance<9&&this.who!=='careful')&&this.follow(dt,!!this.errand!.run))return;
   this.errand=null;return this.calm(dt);
  }
  this.feet.rest(dt,toward(this.p,it));
 }
 /** The nearest known place that it cannot see from where it stands. */
 private shelter(it:Position,run:boolean){
  const {mine}=this,ink=this.sheet.ink(this.here);mine.run(ink,this.cell,this.dearness(9),this.sheet.shut,160);let best=-1,least=Infinity;const from=Math.min(16,apart(this.p,it));
  for(let i=0;i<mine.price.length;i++){if(!mine.reaches(i)||mine.metres[i]<8||mine.metres[i]>60)continue;const m=middle(i),d=apart(m,it);if(d<14||d<from+5)continue;const s=mine.price[i]-Math.min(40,d)*1.3+(this.sheet.ways(this.here,i)<2?14:0);if(s<least&&!this.eyes.clear(m,it)){best=i;least=s;}}
  if(best<0)return false;this.errand={kind:'away',route:mine.way(best),end:null,score:0,key:'away',floor:this.here,run};return true;
 }
 /** Out of the circle to which the bell calls. */
 private leave(spot:Position,left:number){
  if(this.errand?.kind==='away')return true;const {mine}=this;mine.run(this.sheet.ink(0),this.cell,()=>0,this.sheet.shut);let best=-1,least=Infinity;
  for(let i=0;i<mine.price.length;i++){if(!mine.reaches(i))continue;const d=apart(middle(i),spot);if(d<33)continue;const s=mine.price[i]-Math.min(20,d-33)*.5+(this.sheet.ways(0,i)<2?12:0);if(s<least){best=i;least=s;}}
  if(best<0){const o=this.sheet.openings(0).filter(o=>mine.reaches(o.from)).sort((a,b)=>mine.price[a.from]-apart(middle(a.to),spot)*2-mine.price[b.from]+apart(middle(b.to),spot)*2)[0];if(!o)return false;this.errand={kind:'away',route:[...mine.way(o.from),o.to],end:null,score:0,key:'toll',floor:0,run:this.who!=='careful'};return true;}
  this.errand={kind:'away',route:mine.way(best),end:null,score:0,key:'toll',floor:0,run:mine.metres[best]/3.4>left||this.who==='runner'};return true;
 }
 private flee(dt:number){
  const {w}=this.world,{traits:c}=this;this.mood='flee';const it=this.pursuer(),still=w.abilities().stop.active>0;w.hold(this.random()<c.shuts);
  if(it&&!still&&this.turnsOn(it)&&this.defend(dt,it))return;
  this.rethink-=dt;const ahead=this.barred();if(ahead&&this.rethink<1.1)this.rethink=0;
  if(this.rethink<=0||!this.errand){this.rethink=1.6;if(!this.errand||ahead||it&&it.at===this.t||this.errand.route.length<3)this.refuge(it??this.pursuer(12));}
  const gaze=this.who==='runner'?null:this.overShoulder(dt,it);
  const f=w.focus();if(f?.kind==='mechanism'&&/飛び降りる|つたう/.test(f.detail)&&this.random()<.5){w.press();this.machines++;return;}
  if(!this.errand||!this.follow(dt,true,gaze)){this.errand=null;if(!it)this.feet.rest(dt,turn(this.world.camera.rotation.y+2.4));else{const away=toward(it,this.p),p=this.p,to=[0,.7,-.7,1.4,-1.4].map(a=>({x:p.x-Math.sin(away+a)*4,z:p.z-Math.cos(away+a)*4})).find(q=>this.feet.open(p,q));if(to)this.feet.go([to],.4,true,dt);else{this.last_stand();this.feet.rest(dt,toward(p,it));}}}
 }
 /** A look over the shoulder every few steps: where it was last, or right behind him. */
 overShoulder(dt:number,it:Seen|null):number|null{
  if(this.t>this.glanceAt){
   // The heart tells him how near it is, and he looks round the oftener.
   const near=(this.world.w.known().distance??99)<12;this.glance=.6;this.glanceAt=this.t+(near?1.4:2)+this.random()*(near?.8:1.5);
   this.glanceTo=it&&this.t-it.at<4?toward(this.p,it):turn(this.world.camera.rotation.y+3);
  }
  return (this.glance-=dt)>0?this.glanceTo:null;
 }
 /** Whom he saw a moment ago is close behind him, and the flash is ready: he turns round for it. */
 turnsOn(it:Seen){return it.at===this.t||this.willing&&this.t-it.at<2.5&&it.distance<this.traits.flash&&this.ready();}
 ready(){const {burst}=this.world.w.abilities();return this.flash&&burst.left<=0&&!burst.struck;}
 /** Somebody awake stands where he is running to. */
 private barred(){
  const {route}=this.errand??{route:[]};for(const s of this.inView)if(s.read!=='sleep'&&s.read!=='stunned'&&s.distance<26)for(let k=0;k<Math.min(7,route.length);k++)if(apart(middle(route[k]),s)<7)return true;return false;
 }
 /** Nowhere to go: whatever is left in the hands. */
 private last_stand(){if(!this.use('flash'))if(!this.use('stop'))this.use('ward');}
 /** The tools of the hunted: a ward on the floor behind him, the flash into its face, and if nothing else is left the held breath. */
 defend(dt:number,it:Seen):boolean{
  const {w}=this.world,a=w.abilities(),{traits:c}=this;
  if(a.ward>0&&it.distance>4&&it.distance<15&&this.t-this.wardAt>5){this.wardAt=this.t;if(this.random()<c.tools)this.use('ward');}
  const ready=this.ready();
  if(this.t-this.raisedAt>3)this.raised=0;
  // He raises the lamp while it still comes, or it is upon him before he has aimed; but he does not wait long for one that does not come.
  if(ready&&(it.distance<c.flash||it.distance<c.flash+4&&(this.raised+=dt)<1.2)){
   this.raisedAt=this.t;
   if(this.aiming<0)this.aiming=c.aim+this.random()*.35;this.aiming=Math.max(0,this.aiming-dt);const on=Math.abs(turn(toward(this.p,it)-this.world.camera.rotation.y))<.3;
   if(on&&this.aiming<=0&&it.distance<c.flash){this.aiming=-1;this.use('flash');this.rethink=0;return false;}
   this.feet.rest(dt,toward(this.p,it));return true;
  }
  this.aiming=-1;if(!ready&&it.distance<c.stop&&a.stop.left<=0&&a.stop.active<=0&&this.random()<c.tools*.2)this.use('stop');
  return false;
 }
 /** Where to: far from it by its own feet, by a way that it does not cut off, better through doors, best not into a dead end. */
 refuge(it:Position|null,home?:Position){
  const {mine,theirs,sheet}=this,ink=sheet.ink(this.here),others=[...this.seen.values()].filter(s=>this.t-s.at<6&&s.read!=='stunned'&&Math.abs(s.floor-this.world.rules.view.elevation)<2).map(s=>({m:s,far:apart(this.p,s)>5}));
  const near=(i:number)=>{const m=middle(i);let c=0;for(const o of others){const d=apart(m,o.m);if(d<5&&o.far)return -1;if(d<13)c+=(13-d)*4;}return c;};mine.run(ink,this.cell,near,sheet.shut,520);
  const from=it?this.known(cellOf(it)):-1;if(from>=0)theirs.run(ink,from,()=>0,sheet.shut,520);const yaw=this.world.camera.rotation.y,p=this.p;
  const scored:{i:number;to:number;s:number}[]=[],ahead=(m:Position)=>(-Math.sin(yaw)*(m.x-p.x)-Math.cos(yaw)*(m.z-p.z))/Math.max(1,apart(m,p));
  const worth=(i:number)=>{const m=mine.metres[i],lead=from<0?12*ahead(middle(i)):Math.min(60,(theirs.reaches(i)?theirs.metres[i]:90)-m);return lead+mine.doors[i]*5*this.traits.shuts-Math.abs(m-46)*.25-(home?apart(middle(i),home)*.5:0);};
  for(let i=0;i<mine.price.length;i++)if(mine.reaches(i)&&mine.metres[i]>=16&&mine.metres[i]<=96&&(i*7+this.dodged)%3===0)scored.push({i,to:-1,s:worth(i)-(sheet.ways(this.here,i)<2?20:0)+this.random()*8});
  for(const o of sheet.openings(this.here))if(mine.reaches(o.from)&&mine.metres[o.from]<70)scored.push({i:o.from,to:o.to,s:worth(o.from)+(o.door?-6:9)+this.random()*8});
  scored.sort((a,b)=>b.s-a.s);let pick=scored[0];
  if(from>=0)for(const s of scored.slice(0,40)){let ok=true;for(let i=s.i;i>=0&&mine.back[i]>=0;i=mine.back[i])if(theirs.reaches(i)&&theirs.metres[i]<mine.metres[i]+3){ok=false;break;}if(ok){pick=s;break;}}
  this.errand=pick?{kind:'away',route:[...mine.way(pick.i),...pick.to<0?[]:[pick.to]],end:null,score:pick.s,key:'flee',floor:this.here,run:true}:null;
 }
 /** The nearest cell he knows to one that he may not know. */
 known(i:number){const {level}=this.sheet.ink(this.here);if(i>=0&&level[i])return i;const x=i%SPAN-HALF,z=(i/SPAN|0)-HALF;let best=-1,near=Infinity;for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){const j=cellIndex(x+a,z+b);if(j>=0&&level[j]&&a*a+b*b<near){near=a*a+b*b;best=j;}}return best;}

 // ---- Curiosity
 private calm(dt:number){
  const {w,camera}=this.world,{traits:c}=this;this.mood='look';
  // The careful one saves his light wherever red sleeps, and for a while after he has seen somebody.
  if(this.who==='careful')this.light=w.place().colour==='blue'&&this.t>this.calmUntil+8;
  if(this.wait>0){this.wait-=dt;this.feet.rest(dt,camera.rotation.y+dt*1.5);return;}
  if(this.kindle>0){this.kindle-=dt;this.mood='kindle';this.feet.rest(dt);return;}
  if(this.spin>0){this.spin-=dt;this.mood='room';this.feet.rest(dt,camera.rotation.y+dt*5);if(this.spin<=0)this.errand=null;return;}
  if(this.readFor>0){this.read(dt);return;}
  const f=w.focus();
  if(f?.kind==='gold'&&this.who==='runner'){w.press();return;}
  if(f?.kind==='altar'&&this.holding()>0&&this.errand?.kind==='altar'){w.press();this.errand=null;this.wait=.8;return;}
  if(f?.kind==='mechanism'&&this.tinker(f.detail))return;
  if(f?.kind==='lantern'&&(this.errand?.kind==='lantern'||this.t-(this.refused.get('L'+f.id)??-999)>90)){
   if(this.errand?.kind==='lantern'||this.sent||this.random()<c.lanterns){w.press();this.kindle=1.35;this.errand=null;this.feet.rest(dt);return;}
   this.refused.set('L'+f.id,this.t);
  }
  if((this.rethink-=dt)<=0&&this.errand&&!this.climb){this.rethink=2;if(this.stale(this.errand))this.errand=null;}
  if(!this.errand)this.choose();if(!this.errand){this.feet.rest(dt,camera.rotation.y+dt*2);return;}
  const e=this.errand;this.mood=e.kind;
  if(e.kind==='lantern')this.approach(e);
  if(e.kind==='lantern'&&!e.route.length&&(!e.end||apart(this.p,e.end)<1)){
   // At the crossing: which of its corners is it in?
   if((this.scan+=dt)>2.4){this.scan=0;this.refused.set(e.key,this.t);this.errand=null;return;}this.feet.rest(dt,camera.rotation.y+dt*4);return;
  }
  if(e.kind==='altar'&&!e.route.length&&e.end&&apart(this.p,e.end)<.6){if(!this.feet.look(Math.PI,dt))this.feet.rest(dt,Math.PI);else if((this.scan+=dt)>1.5){this.scan=0;this.refused.set('altar',this.t);this.errand=null;}else this.feet.rest(dt,Math.PI);return;}
  this.scan=0;if(e.kind==='door'&&this.pause(e))return;
  this.pacing+=dt;const run=this.who!=='careful'&&this.pacing%18<18*c.runs&&!(e.kind==='bead'||e.kind==='thing');
  if(!this.follow(dt,run))this.errand=null;
 }
 /** The sheet marks the crossing; the lantern stands in one of its corners, and there he sees it. */
 private approach(e:Errand){
  const {search}=this.world.place;for(const s of search.sites){
   if(s.district.kana!==e.kana||apart(s.corner,this.p)>12)continue;const dx=s.position.x-s.corner.x,dz=s.position.z-s.corner.z,d=Math.hypot(dx,dz)||1,at={x:s.corner.x+dx/d*1.1,z:s.corner.z+dz/d*1.1};
   if(this.eyes.clear(this.p,at)){e.route.length=0;e.end=at;}return;
  }
 }
 /** The lanes that the flame has just drawn onto his sheet. */
 private spread(kana:string){
  const {level,plan}=this.sheet.ink(0),x0=this.cell%SPAN,z0=this.cell/SPAN|0;this.comb.clear();this.combed=kana;
  for(let x=x0-8;x<=x0+8;x++)for(let z=z0-8;z<=z0+8;z++){const i=z*SPAN+x;if(x>=0&&z>=0&&x<SPAN&&z<SPAN&&level[i]===1&&!plan.room[i])this.comb.add(i);}
 }
 holding(){const h=this.world.w.collection();return h.blue+h.red+h.gold;}
 /** Before a paper door in a blue district: light out until the eyes have opened, then see whether it glows. */
 private pause(e:Errand){
  if(e.route.length!==1||this.readKey===e.key||apart(this.p,middle(e.route[0]))>7||this.world.w.place().colour!=='blue')return false;
  this.readKey=e.key;if(this.random()>=this.traits.reads)return false;this.readFor=2.4;return true;
 }
 private read(dt:number){
  this.readFor-=dt;this.light=false;this.mood='read';const e=this.errand;this.feet.rest(dt,e?.route.length?toward(this.p,middle(e.route[0])):null);
  if(this.readFor<=0){const to=e?.route[0]??-1,ink=this.sheet.ink(this.here),n=to>=0?ink.plan.room[to]:0;if(n&&ink.level[to]&&!ink.glows.has(n-1))this.errand=null;}
 }
 /** Something that can be worked lies under the hand. Each once, and again only much later. */
 private tinker(line:string){
  const key=line+':'+Math.round(this.p.x/12)+','+Math.round(this.p.z/12),at=this.machineAt.get(key);if(at!==undefined&&this.t-at<240)return false;this.machineAt.set(key,this.t);
  if(this.random()>=(this.errand?.kind==='plate'?.9:this.traits.curious)||this.who==='careful'&&/撞/.test(line))return false;
  if(this.world.w.press()!=='mechanism')return false;this.machines++;this.errand=null;this.wait=.6;return true;
 }
 private stale(e:Errand){
  if(e.kind==='door'||e.kind==='way'){const to=e.route.at(-1);return to===undefined||!this.sheet.openings(this.here).some(o=>o.to===to)&&!(this.sheet.ink(this.here).plan.room[to]&&!this.entered.has(this.here+':'+this.sheet.ink(this.here).plan.room[to]));}
  if(e.kind==='bead'||e.kind==='thing'||e.kind==='bundle')return !!e.end&&!this.sheet.marks(this.here).some(m=>Math.hypot(m.x-e.end!.x,m.z-e.end!.z)<.5);
  if(e.kind==='comb'){const to=e.route.at(-1);return to!==undefined&&!this.comb.has(to);}
  return false;
 }
 private lamp(kana:string|undefined){return kana===undefined?undefined:this.told.get(kana);}
 /** The next thing worth walking to, from what lanterns, doors, the sheet and his own feet have told him. */
 private choose(){
  const {sheet,mine,here,traits:c}=this,ink=sheet.ink(here),marks=sheet.marks(here),options:Errand[]=[],{w}=this.world;mine.run(ink,this.cell,this.dearness(),sheet.shut);this.rethink=2;
  for(const m of marks)if(m.kind==='lantern')this.told.set(m.kana,{colour:m.colour,count:m.count,lean:m.lean});
  const barred=(key:string,seconds=90)=>{const at=this.refused.get(key);return at!==undefined&&this.t-at<seconds;};
  /** What he sees lying there he does not give up for a minute and a half because he stumbled once. */
  const soon=(key:string)=>Math.min(90,8*(this.stumbles.get(key)??0)**2);
  const add=(kind:Errand['kind'],to:number,end:Position|null,extra:number,key:string,kana?:string)=>{const near=mine.reaches(to)?to:end?this.known(to):-1;if(near<0||!mine.reaches(near)||barred(key,kind==='bead'||kind==='bundle'||kind==='thing'||kind==='gold'?soon(key):90))return;options.push({kind,route:mine.way(near),end,score:mine.price[near]+extra+this.random()*8,key,floor:here,...kana===undefined?{}:{kana}});};
  /** The district in which a cell lies, as far as he has ever been told: that of the last cell on the way there in which he stood. */
  const district=(i:number)=>{for(let k=i;k>=0;k=mine.back[k]){const n=this.kana.get(k);if(n)return n;}return this.kana.get(this.cell);};
  // A flame that counted something still counts for him when he is three crossings further on: he knows it lies there, and behind how many papers it can be.
  const own=this.lamp(this.kana.get(this.cell)),edge=here===0?sheet.openings(0):sheet.openings(here),names=new Map(edge.map(o=>[o,mine.reaches(o.from)?district(o.from):undefined])),papers=new Map<string,number>();
  for(const o of edge){const n=names.get(o);if(n&&o.door)papers.set(n,(papers.get(n)??0)+1);}
  /** By crossing without blue the paper nearest to its lantern. */
  const beside=new Map<string,Opening>();if(here===0)for(const m of marks)if(m.kind==='lantern'&&m.count!==null&&(m.colour!=='blue'||m.count===0)){let near=40;for(const o of edge){const d=apart(middle(o.to),m);if(o.door&&names.get(o)===m.kana&&d<near){near=d;beside.set(m.kana,o);}}}
  /** The crossing the last flame leaned to: the nearest dark one in that eighth of the compass, and every step that brings him nearer. */
  const next=here===0?this.leaning(marks):null,told=marks.find(m=>m.kind==='lantern'&&m.kana===next)??(here===0?this.written(marks):undefined),mark=told??(here===0?this.named(marks):undefined),pull=told?c.heeds:c.heeds*.55,missed=(x:number,z:number)=>c.misses>.1&&((Math.imul(Math.round(x*3),7)^Math.round(z*3))&7)/8<c.misses;
  for(const m of marks){
   const i=cellOf(m),at={x:m.x,z:m.z},key=m.kind+Math.round(m.x*2)+','+Math.round(m.z*2);
   if(m.kind==='bundle')add('bundle',i,at,-70,key);
   else if(m.kind==='bead'&&(m.colour!=='gold'||this.who==='runner'))add(m.colour==='gold'?'gold':'bead',i,at,m.colour==='gold'?-90:c.red||m.colour==='blue'?-50:-20,key);
   else if((m.kind==='tool'||m.kind==='mirror'||m.kind==='note')&&!missed(m.x,m.z))add('thing',i,at,-30,key);
   else if(m.kind==='lantern'&&m.count===null&&!barred('L'+m.kana)&&c.lanterns>.5&&mine.reaches(i))add('lantern',i,at,m===mark?-pull:(this.who==='careful'?-34:-26)+(m.colour==='blue'?-14:m.colour==='gold'&&this.who!=='runner'?22:0),key,m.kana);
   else if(m.kind==='altar'&&this.holding()>=c.bank)add('altar',i,{x:m.x,z:m.z-1},-14*this.holding(),'altar');
   else if(m.kind==='plate'&&!m.used&&this.who!=='runner')add('plate',i,null,this.who==='careful'?6:-8,key);
   else if(m.kind==='stairs'){const up=!!m.up,spent=own&&own.count===0&&own.lean===null;add('stairs',i,at,here===0?spent?0:c.curious>.5?46:70:up?60:34,'stairs'+here+up+Math.round(m.x));}
  }
  for(const [room,hue] of ink.glows){const r=ink.plan.rooms[room];if(this.entered.has(here+':'+(room+1))||hue==='gold'&&this.who!=='runner')continue;const x=r.x1+r.x2>>1,z=r.z1+r.z2>>1;add('door',cellIndex(x,z),null,-45,'R'+here+':'+room);}
  for(const o of edge){
   if(!mine.reaches(o.from))continue;const name=names.get(o),l=this.lamp(name),m=middle(o.to),key='O'+here+':'+o.from+','+o.dir;let extra=o.door?2:12;
   if(l&&here===0){
    if(o.door)extra+=beside.get(name!)===o?44-70*this.luck:l.count===0?80:l.colour==='blue'?0:l.count===null?44:80;else if(l.colour!=='blue'&&c.red)extra-=this.who==='runner'&&l.colour==='gold'?40:4;
    // An empty district is left behind, toward where its flame leans.
    if(l.count===0)extra+=o.door?beside.get(name!)===o?0:60:-6;else if(l.count&&o.door===(l.colour==='blue')&&(l.colour!=='gold'||this.who==='runner'))extra-=c.heeds*(o.door?Math.min(1,l.count/Math.max(1,papers.get(name!)??1)):.6);
    if(mark&&!o.door&&!mine.reaches(cellOf(mark)))extra=Math.min(extra,apart(m,mark)*1.1-pull);
    else if(own?.count===0&&own.lean!==null&&!o.door){const a=own.lean*Math.PI/4,dx=m.x-this.p.x,dz=m.z-this.p.z;extra-=24*(Math.sin(a)*dx-Math.cos(a)*dz)/Math.max(4,Math.hypot(dx,dz));}
   }
   if(barred(key))continue;options.push({kind:o.door?'door':'way',route:[...mine.way(o.from),o.to],end:null,score:mine.price[o.from]+extra+this.random()*8,key,floor:here});
  }
  if(here===0&&this.comb.size&&(this.lamp(this.combed)?.count??0)>0){let to=-1;for(const i of this.comb)if(mine.reaches(i)&&(to<0||mine.price[i]<mine.price[to])&&!barred('C'+i))to=i;if(to>=0)add('comb',to,null,-c.heeds*.7,'C'+to);}
  let best:Errand|null=null;for(const o of options)if(!best||o.score<best.score)best=o;
  if(!best||best.score>420)best=this.stroll()??best;this.errand=best;
 }
 /** The dark lantern to which the flame that sent him leans, if his sheet knows one there. */
 private leaning(marks:ReturnType<Sheet['marks']>):string|null{
  const from=marks.find(m=>m.kind==='lantern'&&m.kana===this.sent);if(from?.kind!=='lantern'||from.count!==0||from.lean===null)return null;
  let best:string|null=null,near=1e9;for(const m of marks)if(m.kind==='lantern'&&m.count===null&&!this.gaveUp(m)&&m.colour===from.colour&&octant(from,m)===from.lean){const d=apart(from,m);if(d<near){near=d;best=m.kana;}}
  if(!best)for(const m of marks)if(m.kind==='lantern'&&m.count===null&&!this.gaveUp(m)){const off=Math.abs(octant(from,m)-from.lean),d=apart(from,m);if((off<2||off>6)&&d<near){near=d;best=m.kana;}}
  return best;
 }
 /** The nearest dark crossing of a colour he wants whose name the sheet already knows. */
 private named(marks:ReturnType<Sheet['marks']>){
  let best:(typeof marks)[number]|undefined,near=110;for(const m of marks)if(m.kind==='lantern'&&m.count===null&&(m.colour==='blue'||(m.colour==='red'?this.traits.red:this.who==='runner'))&&!this.gaveUp(m)){const d=apart(this.p,m);if(d<near){near=d;best=m;}}return best;
 }
 /** What was scribbled into the margin of a note: a district that he has not asked yet, if he wants its colour at all. */
 private written(marks:ReturnType<Sheet['marks']>){
  let best:(typeof marks)[number]|undefined,near=1e9;for(const m of marks)if(m.kind==='clue'&&(m.colour==='red'?this.traits.red:this.who==='runner')&&(this.lamp(m.kana)?.count??null)===null&&!this.gaveUp(m)){const d=apart(this.p,m);if(d<near){near=d;best=m;}}return best;
 }
 private gaveUp(m:Position){const at=this.refused.get('lantern'+Math.round(m.x*2)+','+Math.round(m.z*2));return at!==undefined&&this.t-at<90;}
 /** Nothing left that he knows of: back over old ground, where a gate may have opened meanwhile. */
 private stroll():Errand|null{
  const {mine}=this,far:number[]=[];for(let i=0;i<mine.price.length;i++)if(mine.reaches(i)&&mine.metres[i]>28)far.push(i);this.refused.clear();if(far.length<3){this.sheet.forget();if(!far.length)return null;}
  const to=far[Math.floor(this.random()*far.length)];return {kind:'stroll',route:mine.way(to),end:null,score:0,key:'stroll',floor:this.here};
 }

 // ---- Legs
 /** A stretch of the errand. False when it is over, whether he got there or not. */
 follow(dt:number,run:boolean,gaze:number|null=null):boolean{
  const e=this.errand!,{route}=e,p=this.p;if(this.climb)return this.flight(dt);
  if(e.floor!==this.here)return false;
  while(route.length&&(this.cell===route[0]&&route.length>1||(route.length>1||!e.end)&&apart(p,middle(route[0]))<1.5))route.shift();
  // He may already have come farther than the next cell.
  for(let k=Math.min(3,route.length-1);k>0;k--)if(route[k]===this.cell){route.splice(0,k);break;}
  if(e.kind==='plate'&&!route.length&&(!e.end||apart(p,e.end)<.5)){e.about??=this.inside();if(e.about.length){e.end=e.about.shift()!;return true;}}
  if(!route.length&&(!e.end||apart(p,e.end)<(e.kind==='lantern'||e.kind==='altar'?.45:e.kind==='stairs'?.9:.5))){
   if(e.kind==='stairs'){const m=this.sheet.marks(this.here).find(m=>m.kind==='stairs'&&Math.hypot(m.x-e.end!.x,m.z-e.end!.z)<.5);this.refused.set(e.key,this.t+60);if(m?.kind==='stairs'){this.climb={x:m.x,z:m.z+(m.up?22:-22)};this.blockedAt=this.t;return true;}}
   else if(e.kind!=='lantern'&&e.kind!=='altar')this.refused.set(e.key,this.t);
   return e.kind==='lantern'||e.kind==='altar';
  }
  const way=[...route.slice(0,4).map(middle),...route.length<4&&e.end?[e.end]:[]],stray=run?0:(this.who==='careful'?.45:.3)*Math.sin(this.t*1.1);
  // A point that cannot be reached to the inch would otherwise keep him standing beside it.
  if(apart(p,this.pace)>.6||this.t-this.strodeAt>.12){this.pace.x=p.x;this.pace.z=p.z;this.paceAt=this.t;}else if(this.t-this.paceAt>2.2){this.paceAt=this.t;return this.balked(e,dt);}
  this.strodeAt=this.t;
  if(this.feet.go(way,e.end&&route.length<2?.4:1.2,run,dt,gaze,stray)&&this.feet.stuck<1.1)return true;
  return this.balked(e,dt);
 }
 /** Round the floor of the building he has come to: whatever can be worked there hangs or stands somewhere on it. */
 private inside():Position[]{
  const {structures}=this.world.place.layout,n=structures.at(Math.round(this.p.x/4),Math.round(this.p.z/4)),left=n<0?[]:structures.placed[n].cells.filter(c=>c.floor).map(c=>({x:c.x*4,z:c.z*4})),out:Position[]=[];
  for(let at:Position=this.p;left.length&&out.length<7;){left.sort((a,b)=>apart(a,at)-apart(b,at));at=left.shift()!;out.push(at);}return out;
 }
 /** Something that was not on the sheet stands in the way. */
 private balked(e:Errand,dt:number){
  const {w}=this.world,{route}=e;this.feet.dropped();this.feet.rest(dt);
  if(this.t<this.duck&&!w.crouching){w.toggleCrouch();return true;}
  const to=route[0];if(to!==undefined&&to!==this.cell){for(let d=0;d<4;d++)if(this.cell+[-SPAN,1,SPAN,-1][d]===to)this.sheet.close(this.cell,d,75);
   // Not the next cell: the side by which the way enters it is the one that he cannot get to.
   for(let d=0;d<4;d++){const from=to-[-SPAN,1,SPAN,-1][d];if(this.mine.back[to]===from)this.sheet.close(from,d,75);}}
  this.refused.set(e.key,this.t);this.stumbles.set(e.key,(this.stumbles.get(e.key)??0)+1);return false;
 }
 private flight(dt:number){
  const to=this.climb!,before=this.here;this.mood='stairs';const p=this.p,ok=this.feet.go([{x:to.x,z:Math.abs(to.z-p.z)>3?p.z+Math.sign(to.z-p.z)*3:to.z}],.5,false,dt);
  if(!ok||this.feet.stuck>1.5||this.t-this.blockedAt>16||apart(p,to)<4.5||before!==this.errand?.floor&&this.sheet.ink(before).level[this.cell]&&Math.abs(this.world.rules.view.elevation-[0,4.8,9.6][before])<.02){this.climb=null;this.errand=null;}
  return true;
 }
}
