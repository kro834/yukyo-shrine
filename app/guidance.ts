import type {HandPart,HudState} from './hud-store.ts';
import type {PlayMode} from './play-mode.ts';
import type {CaptureCause} from './capture-cause.ts';
import {LESSONS,type LessonId} from './kokoroe.ts';
/** 手ほどき: thirteen things worth saying once, each at the moment it can be used, and never again once it was done. */
export type HintId='move'|'look'|'run'|'lantern'|'dark'|'map'|'hide'|'bell'|'offer'|'tool'|'gates'|'chase'|'last';
/** `tried`: what of the changing hints is spent: the ways out of a chase already used, the last ones already introduced, the reminders of the way home. */
export type GuidanceStore={v:1;learned:HintId[];shown:Partial<Record<HintId,number>>;lived:LessonId[];causes:Partial<Record<CaptureCause,number>>;nights:number;tried:string[]};
export const GUIDANCE_KEY='yukyo-guidance-v1';
/** Sums (`walked`, `ran`, `turned`, `used`) count from the start of the run; `burst` and `stop` mean ready; `door`: a leaf stands
 * within reach to be shut behind you; `blueDoor`: an unentered door of a blue district within 7 m; `bellDistance`: metres to the
 * warned spot, null when it lies on another floor; `swapped`: he has just seen the bell change a gate over; `topRank`: rank of the line now shown at the top, −1 for none. */
export type Signals={walked:number;ran:number;turned:number;moving:boolean;torch:boolean;eyes:number;threat:HudState['threat'];notice:number;pressure:number;finale:'hatred'|'wrath'|null;rite:boolean;burst:boolean;stop:boolean;bells:number;wards:number;door:boolean;altar:number;held:{blue:number;red:number;gold:number};offered:number;bell:'calm'|'warning'|'hunt'|'lull';bellDistance:number|null;lantern:boolean;lanternRead:boolean;blueDoor:boolean;inked:number;noticeCue:boolean;swapped?:boolean;topRank:number;used:Readonly<Record<'lantern'|'map'|'light'|'burst'|'stop'|'item'|'ward'|'offer'|'door',number>>};
type Used=Signals['used'];
const CLEAR=24,NOTICED=.15,QUIET=.02,LESSON_TIMES=2,NIGHT_SECONDS=60;
const NO_USE:Used={lantern:0,map:0,light:0,burst:0,stop:0,item:0,ward:0,offer:0,door:0};
/** What the engine remembers of the run, and of the hint that stands now. */
type Memory={t:number;still:number;chase:number;cue:number;noticed:number;shownFor:number;ranAt:number;usedAt:Used};
type Hint={id:HintId;tier:1|2|3;times:number;seconds:number;
 /** Done without being told counts as learned. */
 silent?:boolean;
 /** Useless a few seconds later: skips the pause between hints and takes the place of a patient one. */
 urgent?:boolean;
 gallery?:boolean;
 when:(s:Signals,m:Memory)=>boolean;done:(s:Signals,m:Memory)=>boolean;text:(s:Signals)=>string};
const quiet=(s:Signals)=>s.threat==='none'&&s.notice<QUIET&&(s.bell==='calm'||s.bell==='lull')&&!s.finale;
const never=()=>false;
/** Steps of two metres: the number is read while walking, and each step is one render. */
const metresLeft=(d:number)=>Math.max(2,Math.ceil((CLEAR-d)/2)*2);
/** The ways out of a chase, best first. The flash waits for a pursuer close enough to be hit. During the rite nobody is told to leave the ring. */
const ESCAPES:readonly {key:string;when:(s:Signals,m:Memory)=>boolean;done:(s:Signals,m:Memory)=>boolean;text:string}[]=[
 {key:'burst',when:s=>s.burst&&s.pressure>=.72,done:(s,m)=>s.used.burst>m.usedAt.burst,text:'振り向いて [burst] 閃光を浴びせろ'},
 {key:'door',when:s=>s.door&&!s.rite,done:(s,m)=>s.used.door>m.usedAt.door,text:'襖を抜けて [use] 閉めろ'},
 {key:'stop',when:(s,m)=>s.stop&&m.chase>=3&&!s.rite,done:(s,m)=>s.used.stop>m.usedAt.stop,text:'[timeStop] 時を止めて離れろ'},
 {key:'ward',when:s=>s.wards>0,done:(s,m)=>s.used.ward>m.usedAt.ward,text:'[item] 御札を足元に置け'},
 {key:'run',when:s=>!s.rite,done:(s,m)=>s.ran-m.ranAt>=6,text:'[sprint] 角を曲がれ'},
];
const LAST={hatred:'憎悪は、闇でも追ってくる',wrath:'憤怒は突進の後、足が止まる',ring:'輪の中では、影が遅くなる'} as const;
/** Three times in a nightmare the gate on the strip is asked for in vain; then it is known. */
const HOME=['home1','home2','home3'] as const;
/** In the dark the key would light the torch again, so only the second half is said. */
const STILL='止まれ';
/** Order within a tier is the order of urgency. */
const HINTS:readonly Hint[]=[
 {id:'last',tier:3,times:3,seconds:4,when:s=>!!s.finale&&s.topRank<3,done:never,text:s=>LAST[s.rite?'ring':s.finale??'hatred']},
 {id:'chase',tier:3,times:4,seconds:4,when:s=>s.threat==='chase',done:never,text:()=>''},
 {id:'bell',tier:2,times:2,seconds:12,urgent:true,when:s=>s.bell==='warning',done:(s,m)=>s.bellDistance!==null&&s.bellDistance>=CLEAR&&m.shownFor>=2.5,text:s=>s.bellDistance===null?'鐘の余韻。離れろ':s.bellDistance>=CLEAR?'ここなら凌げる':'鐘の余韻。離れろ あと'+metresLeft(s.bellDistance)+'m'},
 // Standing in the dark at a door is how rooms are read; it teaches hiding only when something was looking.
 {id:'hide',tier:2,times:3,seconds:5,silent:true,urgent:true,when:(s,m)=>s.notice>=NOTICED&&s.torch||m.cue>0,done:(s,m)=>m.still>=1.2&&m.noticed>0,text:s=>s.torch?'[light] 消して、止まれ':STILL},
 // The one thing about the house nobody can guess from seeing it once. Told, not taught, and only once ever.
 {id:'gates',tier:2,times:1,seconds:6,when:s=>!!s.swapped&&s.threat==='none',done:never,text:()=>'鐘が鳴るたび、白戸と黒戸は入れ替わる'},
 {id:'lantern',tier:2,times:2,seconds:6,silent:true,when:s=>s.lantern,done:s=>s.used.lantern>0,text:()=>'[use] 火を移せ。炎の数だけ勾玉がある'},
 {id:'dark',tier:2,times:3,seconds:6,when:s=>s.lanternRead&&s.torch&&s.blueDoor,done:s=>s.eyes>=.9&&s.blueDoor,text:()=>'[light] 灯りを消せ。勾玉は襖に滲む'},
 {id:'tool',tier:2,times:2,seconds:5,silent:true,when:s=>(s.threat==='search'||s.threat==='gaze')&&s.bells>0,done:s=>s.used.item>0,text:()=>'[item] 鈴を投げて影をそらせ'},
 {id:'offer',tier:2,times:2,seconds:5,silent:true,when:s=>s.held.blue+s.held.red>0&&s.offered===0&&s.altar<=60&&quiet(s),done:s=>s.used.offer>0,text:()=>'捧げた勾玉は、捕まっても失わない'},
 {id:'map',tier:2,times:2,seconds:6,silent:true,gallery:true,when:s=>s.inked>=40&&quiet(s),done:s=>s.used.map>0,text:()=>'[map] 絵図。歩いた道は墨になる'},
 {id:'move',tier:1,times:Infinity,seconds:Infinity,silent:true,gallery:true,when:(s,m)=>m.t>=1.5&&s.walked<1,done:s=>s.walked>=2,text:()=>'[move] 歩く'},
 {id:'look',tier:1,times:Infinity,seconds:Infinity,silent:true,gallery:true,when:(s,m)=>m.t>=6&&s.turned<.6,done:s=>s.turned>=1.2,text:()=>'[look] 見回す'},
 {id:'run',tier:1,times:2,seconds:6,silent:true,when:(s,m)=>m.t>=20&&s.walked>=40&&s.ran<1&&quiet(s),done:s=>s.ran>=4,text:()=>'[sprint] 走る。足音は影に届く'},
];
const IDS=HINTS.map(h=>h.id),LIVED:Readonly<Record<LessonId,(s:Signals)=>boolean>>={
 bead:s=>s.held.blue+s.held.red+s.held.gold>0,lantern:s=>s.used.lantern>0,light:s=>s.used.light>0,steps:s=>s.ran>=4,
 chase:s=>s.threat==='chase',bell:s=>s.bell!=='calm',offer:s=>s.used.offer>0,last:s=>s.finale!==null,
};
const CAUSES:readonly CaptureCause[]=['light','steps','near','bell','door','fire','hatred','wrath'];
/** Every sentence a hint can show, for the check of the copy. */
export const HINT_TEXTS:readonly string[]=[...ESCAPES.map(e=>e.text),...Object.values(LAST),'鐘の余韻。離れろ あと24m','ここなら凌げる',STILL,...HINTS.filter(h=>h.id!=='chase'&&h.id!=='last'&&h.id!=='bell').map(h=>h.text({torch:true} as Signals))];
/** `[light] 消して、止まれ` → the mark of the button in hand, then the words. */
export function handParts(text:string):HandPart[]{
 return text.split(/\s*\[(\w+)\]\s*/).flatMap((p,i):HandPart[]=>!p?[]:i%2?[{glyph:p as Extract<HandPart,{glyph:unknown}>['glyph']}]:[{text:p}]);
}
const whole=(v:unknown,max=999)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(max,Math.floor(v))):0;
const known=<T extends string>(raw:unknown,all:readonly T[]):T[]=>Array.isArray(raw)?all.filter(id=>raw.includes(id)):[];
const counts=<T extends string>(raw:unknown,all:readonly T[]):Partial<Record<T,number>>=>{
 const v=raw&&typeof raw==='object'?raw as Record<string,unknown>:{},out:Partial<Record<T,number>>={};
 for(const id of all){const n=Object.hasOwn(v,id)?whole(v[id]):0;if(n)out[id]=n;}
 return out;
};
export function sanitizeGuidance(raw:unknown):GuidanceStore{
 const v=raw&&typeof raw==='object'?raw as Record<string,unknown>:{};
 return {v:1,learned:known(v.learned,IDS),shown:counts(v.shown,IDS),lived:known(v.lived,LESSONS.map(l=>l.id)),causes:counts(v.causes,CAUSES),nights:whole(v.nights),tried:known(v.tried,[...ESCAPES.map(e=>e.key),...Object.keys(LAST),...HOME])};
}
/** Who cleared a ranked night before this release knows how to walk and hide, but not what is new. */
export function firstGuidance(raw:unknown,ranked:boolean):GuidanceStore{
 const store=sanitizeGuidance(raw);if(raw||!ranked)return store;
 const fresh=new Set<HintId>(['lantern','dark','map','offer','gates']);
 return {...store,learned:IDS.filter(id=>!fresh.has(id))};
}
export function isFirstNight(s:GuidanceStore,ranked:boolean,mode:PlayMode):boolean{return mode!=='gallery'&&!ranked&&s.nights<2;}
/** The sums of a run, counted from a later moment. */
function since(s:Signals,zero:Pick<Signals,'walked'|'ran'|'turned'|'used'>):Signals{
 const used:Record<keyof Used,number>={...s.used};for(const k in used)used[k as keyof Used]-=zero.used[k as keyof Used];
 return {...s,walked:s.walked-zero.walked,ran:s.ran-zero.ran,turned:s.turned-zero.turned,used};
}
/** Seconds a hint stays after it was obeyed, so that the hand sees it was understood. */
const NOD=.7,SAFE_NOD=1.6;
export class Guidance{
 readonly store:GuidanceStore;private changed=false;
 private readonly gallery:boolean;private readonly wanted:()=>boolean;private zero:Pick<Signals,'walked'|'ran'|'turned'|'used'>|null=null;private afresh=false;
 private m:Memory={t:0,still:0,chase:0,cue:0,noticed:0,shownFor:0,ranAt:0,usedAt:NO_USE};
 private active:{hint:Hint;variant:string|null;text:string|null;nod:number|null}|null=null;
 private since=Infinity;private last=new Map<HintId,number>();private danger=false;private counted=false;
 private out:{id:HintId;parts:HandPart[];done:boolean}|null=null;private said='';
 /** `on` may be a question: the option can be changed behind a pause. */
 constructor(store:GuidanceStore,o:{gallery:boolean;on:boolean|(()=>boolean)}){const {on}=o;this.store=sanitizeGuidance(store);this.gallery=o.gallery;this.wanted=typeof on==='function'?on:()=>on;}
 private get on(){return this.wanted();}
 /** Something worth writing to storage has changed since the last `save`. */
 get dirty():boolean{return this.changed;}
 save():string{this.changed=false;return JSON.stringify(this.store);}
 private add<T>(list:T[],id:T){if(!list.includes(id)){list.push(id);this.changed=true;}}
 private known(id:HintId){return this.store.learned.includes(id);}
 private spent(h:Hint){return this.known(h.id)||(this.store.shown[h.id]??0)>=h.times;}
 /** Whether the hint will say it, so that the top line can stay silent. */
 teaches(id:HintId):boolean{const h=HINTS.find(x=>x.id===id)!;return this.on&&(!this.gallery||!!h.gallery)&&!this.spent(h)&&!(this.danger&&h.tier<3);}
 /** Counts why you were caught; true while the reason is still worth telling. */
 captured(cause:CaptureCause):boolean{const n=(this.store.causes[cause]??0)+1;this.store.causes[cause]=n;this.changed=true;return n<=LESSON_TIMES;}
 /** Whether a way home that the light hides is still worth a word; each yes is one of three. */
 dark():boolean{const next=this.on&&!this.gallery&&HOME.find(k=>!this.store.tried.includes(k));if(next)this.add(this.store.tried,next);return !!next;}
 /** The same as `forget`, for the night that is running: what the hand did before does not count either. */
 relearn():void{Object.assign(this.store,Guidance.forget(this.store));this.active=null;this.last.clear();this.afresh=this.changed=true;}
 /** Options → 手ほどきをもう一度. What was lived through stays lived. */
 static forget(s:GuidanceStore):GuidanceStore{return {...s,learned:[],shown:{},tried:[]};}
 private variant(h:Hint,s:Signals):string|null{
  if(h.id==='chase')return ESCAPES.find(e=>!this.store.tried.includes(e.key)&&e.when(s,this.m))?.key??null;
  if(h.id==='last'){const key=s.rite?'ring':s.finale;return key&&!this.store.tried.includes(key)?key:null;}
  return null;
 }
 private live(h:Hint,s:Signals){
  const m=this.m;
  return !this.spent(h)&&(!this.gallery||!!h.gallery)&&(!this.danger||h.tier===3)&&(h.tier===3||s.topRank<2)&&h.when(s,m)
   &&((h.id!=='chase'&&h.id!=='last')||this.variant(h,s)!==null)
   // The last ones differ from line to line; a way out of a chase needs the twenty seconds to be used at all.
   &&m.t-(this.last.get(h.id)??-Infinity)>=(h.tier===3?h.id==='last'?0:20:60);
 }
 private end(){
  const a=this.active;if(!a)return;
  this.store.shown[a.hint.id]=whole((this.store.shown[a.hint.id]??0)+1);this.changed=true;
  this.last.set(a.hint.id,this.m.t);this.active=null;this.since=0;
 }
 private isDone(s:Signals){const a=this.active!;return a.hint.id==='chase'?ESCAPES.find(e=>e.key===a.variant)!.done(s,this.m):a.hint.done(s,this.m);}
 /** One hint or none. `blocked`: something else has the hand line or the player's eyes; hints wait, learning goes on. */
 step(dt:number,signals:Signals,blocked=false):{id:HintId;parts:HandPart[];done:boolean}|null{
  if(this.afresh){this.afresh=false;const {walked,ran,turned,used}=signals;this.zero={walked,ran,turned,used:{...used}};}
  const s=this.zero?since(signals,this.zero):signals;
  const time=dt>0&&Number.isFinite(dt)?dt:0,m=this.m;
  m.t+=time;m.still=s.moving||s.torch?0:m.still+time;m.chase=s.threat==='chase'?m.chase+time:0;
  m.cue=s.noticeCue?3:Math.max(0,m.cue-time);m.noticed=s.notice>=NOTICED||s.noticeCue?4:Math.max(0,m.noticed-time);
  this.danger=s.threat==='chase'||s.finale!==null;
  if(!this.gallery){
   for(const l of LESSONS)if(LIVED[l.id](s))this.add(this.store.lived,l.id);
   if(!this.counted&&m.t>=NIGHT_SECONDS){this.counted=true;this.store.nights=whole(this.store.nights+1);this.changed=true;}
  }
  for(const h of HINTS)if(h.silent&&this.active?.hint!==h&&!this.known(h.id)&&h.done(s,m))this.add(this.store.learned,h.id);
  if(!this.on||blocked)return null;
  this.since+=time;
  const a=this.active;
  if(a){
   const h=a.hint;m.shownFor+=time;
   if(a.nod!==null){if((a.nod-=time)<=0||this.danger&&h.tier<3)this.end();}
   else if(this.danger&&h.tier<3||h.tier===3&&(!this.danger||h.id==='chase'&&s.threat!=='chase'))this.end();
   else if(m.shownFor>=1&&this.isDone(s)){if(h.id==='chase')this.add(this.store.tried,a.variant!);else this.add(this.store.learned,h.id);a.nod=h.id==='bell'?SAFE_NOD:NOD;}
   else if(m.shownFor>=h.seconds||h.id==='bell'&&s.bell!=='warning')this.end();
   else if(m.shownFor>=1&&HINTS.some(o=>(o.tier>h.tier||o.tier===h.tier&&o.urgent&&!h.urgent)&&this.live(o,s)))this.end();
  }
  if(!this.active){
   const h=HINTS.find(o=>this.live(o,s)&&(o.tier===3||o.urgent||this.since>=(o.tier===2?3:6)));
   if(h){
    const variant=this.variant(h,s);
    // The last ones are told, not taught: nothing the hand could do proves it was read.
    if(h.id==='last')this.add(this.store.tried,variant!);
    this.active={hint:h,variant,text:h.id==='chase'?ESCAPES.find(e=>e.key===variant)!.text:h.id==='bell'?null:h.text(s),nod:null};
    m.shownFor=0;m.ranAt=s.ran;m.usedAt={...s.used};
   }
  }
  const now=this.active;if(!now){this.out=null;this.said='';return null;}
  // Only the bell counts down; every other sentence stands as it was begun.
  const text=now.text??now.hint.text(s),said=now.hint.id+text+(now.nod!==null);
  if(said!==this.said){this.said=said;this.out={id:now.hint.id,parts:handParts(text),done:now.nod!==null};}
  return this.out;
 }
}
