import type {CaptureCause} from './capture-cause.ts';
import {BEAD_REQUIREMENTS} from './goal-rules.ts';
import {Guidance,type GuidanceStore,type Signals} from './guidance.ts';
import type {MotionBus} from './hud-motion.ts';
import {Ages} from './hud-rules.ts';
import {fillMotion,sampleHud,type HudWorld} from './hud-sample.ts';
import type {HudState,Store} from './hud-store.ts';
import type {Device} from './input-device.ts';
import {DARK_HOME,NoticeQueue,REPLY,REPLY_SECONDS,caughtLines,lessonNotice,noticesFor,replyFor,type NoticeContext,type ReplyId} from './notices.ts';
import {PACTS} from './pacts.ts';
import type {Preferences} from './preferences.ts';
import type {WorldCue} from './world-cues.ts';
/** What only the world knows and only a hint needs. */
export type HintFacts=Pick<Signals,'eyes'|'pressure'|'door'|'bellDistance'|'lantern'|'lanternRead'|'blueDoor'|'inked'>;
export type LoopWorld=HudWorld&{hintFacts():HintFacts};
type Counted=keyof Signals['used'];
/** The overlay of a capture stands for 3.2 s; a press may end it once it has been seen. */
const SAMPLE=.1,CAUGHT=3.2,SEEN=.8,NOTE=6,INTRO=4;
/** One night of the interface: takes the cues of the world, decides what is said, and fills the store and the motion frame. */
export class HudLoop{
 readonly guidance:Guidance;
 private readonly ages=new Ages();private readonly queue:NoticeQueue;private readonly store:Store<HudState>;private readonly bus:MotionBus;private prefs:()=>Preferences;
 private due=0;private hand=0;private caught=0;/** The note just found, and the seconds its card still lies open. */private slip:{id:string;clue:string|null;left:number}|null=null;private intro=INTRO;private lesson:CaptureCause|null=null;
 private finales=0;private tolls:number;private lit:boolean;private gold=false;private warningIn=Infinity;private cue=false;
 private walked=0;private ran=0;private turned=0;private yaw=NaN;private moving=false;private mapOpen=false;private hidden=false;
 private readonly used:Record<Counted,number>={lantern:0,map:0,light:0,burst:0,stop:0,item:0,ward:0,offer:0,door:0};
 constructor(store:Store<HudState>,bus:MotionBus,guidance:GuidanceStore,o:{gallery:boolean;prefs:()=>Preferences;startTolls?:number}){
  this.store=store;this.bus=bus;this.prefs=o.prefs;this.guidance=new Guidance(guidance,{gallery:o.gallery,on:()=>o.prefs().hints});
  this.queue=new NoticeQueue(()=>o.prefs().textScale);this.tolls=o.startTolls??0;this.lit=guidance.lived.includes('lantern');
  store.set({notice:null,hand:null,caught:null,note:null,intro:true});
 }
 /** A press the world cannot report: the map was opened, the torch switched, a door used. */
 did(what:'map'|'light'|'door'){this.used[what]++;}
 reply(id:ReplyId){this.hand=REPLY_SECONDS;this.store.set({hand:{kind:'reply',parts:[{text:REPLY[id]}],done:false}});}
 /** Right after `world.step`, with every cue it left behind. */
 cues(batch:readonly WorldCue[],w:LoopWorld,reward:'bell'|'ward'|null=null){
  if(!batch.length)return;
  const c=w.collection(),gallery=w.playMode==='gallery';let pact:string|null=null,firstGold=false;
  for(const b of batch)switch(b.kind){
   case 'finale':this.finales++;this.hand=0;break; // whatever was answered before is out of date
   case 'bell':if(b.beat==='toll')this.tolls++;break;
   case 'lantern':this.used.lantern++;break;
   case 'offer':this.used.offer++;break;
   case 'burst':this.used.burst++;break;
   case 'time-stop':this.used.stop++;break;
   case 'item':if(b.action==='throw')this.used.item++;else if(b.action==='place')this.used.ward++;break;
   case 'gold-touch':firstGold=!this.gold;this.gold=true;break;
   case 'pact':if(b.id)pact=PACTS[b.id].name;break;
   case 'notice':this.cue=true;break;
   case 'note':this.slip={id:b.id,clue:b.clue??null,left:NOTE};break;
  }
  const moved=w.nightStatus().warningIn-this.warningIn,context:NoticeContext={finales:this.finales,tolls:this.tolls,reward,unlocked:c.unlocked,gallery,pactName:pact,
   first:{fire:!this.lit,gold:firstGold&&!c.gold},bellMoved:Number.isFinite(moved)?moved:0,
   // Behind the open map no hint is seen, so there the line at the top must say it.
   bellTaught:!this.mapOpen&&this.guidance.teaches('bell'),
   left:{blue:Math.max(0,BEAD_REQUIREMENTS.blue-c.blueOffered),red:Math.max(0,BEAD_REQUIREMENTS.red-c.redOffered)}};
  if(batch.some(b=>b.kind==='lantern'))this.lit=true;
  const danger=w.known().state==='chase'||w.finale!==null;
  for(const n of noticesFor(batch,context))if(!danger||n.key!=='fire')this.queue.push(n,danger);
  if(danger)this.queue.forget('fire');
  const answer=replyFor(batch,context);if(answer)this.reply(answer);
 }
 /** Together with the world's capture. */
 capture(r:{dropped:boolean|number;scattered:boolean|number;items:boolean;cause:CaptureCause}){
  this.queue.reset();this.caught=CAUGHT;this.hand=this.intro=0;this.slip=null;this.lesson=this.guidance.captured(r.cause)?r.cause:null;
  this.store.set({caught:caughtLines(r),notice:null,hand:null,note:null,intro:false});
 }
 /** Any press ends the overlay early; true when it did, so that the press is spent. */
 dismiss():boolean{if(!(this.caught>0)||this.caught>CAUGHT-SEEN)return false;this.caught=0;this.uncover();return true;}
 private uncover(){this.store.set({caught:null});if(this.lesson)this.queue.push(lessonNotice(this.lesson));this.lesson=null;}
 /** Every frame of play: after the camera has moved, before the picture is drawn. `dt` 0 while nothing steps. */
 frame(dt:number,w:LoopWorld,view:{yaw:number;x:number;z:number},o:{device:Device;mapOpen:boolean;metres:number}){
  // One broken number would stay in every clock and sum: the overlay of a capture would never leave.
  if(!(dt>0))dt=0;const metres=o.metres>0?o.metres:0;
  this.mapOpen=o.mapOpen;this.moving=metres>.3*dt&&dt>0;this.walked+=metres;if(w.running)this.ran+=metres;
  const turn=Math.abs(view.yaw-this.yaw);if(turn>0)this.turned+=Math.min(turn,Math.PI*2-turn);this.yaw=view.yaw;
  this.ages.step(dt);this.due-=dt;
  if(this.intro>0&&((this.intro-=dt)<=0||o.mapOpen)){this.intro=0;this.store.set({intro:false});} // the map lies where the name of the place stands
  if(this.caught>0&&(this.caught-=dt)<=0)this.uncover();
  if(this.hand>0&&(this.hand-=dt)<=0)this.store.set({hand:null});
  if(this.due<=0){this.due=SAMPLE;this.remind(w);this.store.set(sampleHud(w,{device:o.device,ages:this.ages,mapOpen:o.mapOpen,prefs:this.prefs()}));}
  // One thing to read at a time: lines wait while a card lies open, and the card waits while danger is told or the map is read.
  const quiet=this.caught<=0,card=quiet&&!o.mapOpen&&!this.queue.urgent?this.slip:null;if(card&&(card.left-=dt)<=0)this.slip=null;
  const notice=quiet&&!card?this.queue.step(dt):null,hint=this.guidance.step(dt,this.signals(w,notice?.rank??-1),this.hand>0||!!card||!quiet||o.mapOpen);
  this.store.set({note:card&&{id:card.id,clue:card.clue},notice:notice&&{key:notice.key,rank:notice.rank,text:notice.text},...this.hand>0?{}:{hand:hint&&{kind:'hint',parts:hint.parts,done:hint.done}}});
  this.cue=false;this.warningIn=w.nightStatus().warningIn;
  fillMotion(this.bus.frame,w,view);this.bus.emit();
 }
 /** Something is carried home and the strip shows no gate, because the light is on. */
 private remind(w:LoopWorld){
  if(w.playMode!=='nightmare')return;
  const c=w.collection(),hidden=w.lit&&(c.unlocked||c.blue+c.red+c.gold>0);
  if(hidden&&!this.hidden&&w.known().state!=='chase'&&w.finale===null){if(this.guidance.dark())this.queue.push(DARK_HOME);this.hidden=true;}
  else if(!hidden)this.hidden=false;
 }
 private signals(w:LoopWorld,topRank:number):Signals{
  const c=w.collection(),a=w.abilities(),s=this.store.get();
  return {...w.hintFacts(),walked:this.walked,ran:this.ran,turned:this.turned,moving:this.moving,torch:w.lit,threat:s.threat,notice:w.noticeLevel(),finale:w.finale,rite:w.riteStatus()!==null,
   burst:a.burst.left<=0&&!a.burst.struck,stop:a.stop.left<=0&&a.stop.active<=0,bells:a.bell,wards:a.ward,altar:w.marks().torii?.distance??Infinity,
   held:{blue:c.blue,red:c.red,gold:c.gold},offered:c.blueOffered+c.redOffered,bell:w.nightStatus().state,noticeCue:this.cue,topRank,used:this.used};
 }
}
