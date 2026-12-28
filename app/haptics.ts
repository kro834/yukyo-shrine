import type {Device} from './input-device.ts';
import type {StructureCue} from './structures/types.ts';
import type {WorldCue} from './world-cues.ts';
/** Milliseconds and strengths 0–1. `vibrate` is the same event for a phone motor, which only knows on and off. */
export type Pulse={at:number;ms:number;strong:number;weak:number};
export type Pattern={rank:0|1|2|3|4;pulses:readonly Pulse[];vibrate?:readonly number[]};
const p=(at:number,ms:number,strong:number,weak:number):Pulse=>({at,ms,strong,weak});
const TOLL={gap:2200,most:3};
const PATTERNS={
 slide:{rank:1,pulses:[p(0,90,0,.22)],vibrate:[18]},
 shoulder:{rank:3,pulses:[p(0,130,.75,.45),p(150,60,.25,.2)],vibrate:[45]},
 slam:{rank:3,pulses:[p(0,110,.55,.25)],vibrate:[35]},
 lantern:{rank:1,pulses:[p(0,120,.1,.4)],vibrate:[20]},
 blue:{rank:2,pulses:[p(0,60,0,.35)],vibrate:[18,60,30]},
 red:{rank:2,pulses:[p(0,60,.15,.4),p(150,60,.15,.4)],vibrate:[18,60,30]},
 gold:{rank:2,pulses:[p(0,60,0,.2),p(100,60,.1,.35),p(200,140,.2,.5)],vibrate:[18,60,30]},
 find:{rank:1,pulses:[p(0,45,0,.25)],vibrate:[20]},
 offer:{rank:2,pulses:[p(0,160,.3,.5)],vibrate:[30,70,60]},
 unlock:{rank:2,pulses:[p(0,160,.3,.5),p(240,260,.7,.5)],vibrate:[30,70,60]},
 flash:{rank:3,pulses:[p(0,180,.8,.9)],vibrate:[26]},
 stop:{rank:3,pulses:[p(0,320,.6,.1)],vibrate:[26]},
 resume:{rank:1,pulses:[p(0,120,.3,.3)]},
 chase:{rank:3,pulses:[p(0,110,.85,.35),p(200,110,.85,.35)],vibrate:[45,60,80]},
 escaped:{rank:1,pulses:[p(0,240,0,.2)]},
 caught:{rank:4,pulses:[p(0,700,1,.8)],vibrate:[160,70,320]},
 warning:{rank:2,pulses:[p(0,400,.3,.05)],vibrate:[40,180,40]},
 breath:{rank:3,pulses:[p(0,300,.5,.3)],vibrate:[60]},
 turn:{rank:1,pulses:[p(0,500,.3,.08)],vibrate:[40]},
 thud:{rank:3,pulses:[p(0,140,.7,.3)],vibrate:[35]},
 gate:{rank:3,pulses:[p(0,500,.6,.6)]},
 clear:{rank:4,pulses:[p(0,300,.5,.4),p(300,300,.3,.3),p(600,300,.15,.2)],vibrate:[60,90,60,90,160]},
} as const satisfies Record<string,Pattern>;
/** Weight that starts, catches or falls under the visitor's own hands or feet. */
const MACHINES:Partial<Record<StructureCue,Pattern>>={'drum-turn':PATTERNS.turn,'drum-pawl':PATTERNS.slam,log:PATTERNS.thud,splash:PATTERNS.thud,'hoist-up':PATTERNS.turn,'hoist-crash':PATTERNS.thud};
/** Metres to which that goes through the body. */
const TOUCH=3;
/** One pulse per stroke, as far apart as the bell rings them. */
const toll=(count:number):Pattern=>{
 const strokes=Math.max(1,Math.min(TOLL.most,Math.floor(count)||1));
 return {rank:2,pulses:Array.from({length:strokes},(_,i)=>p(i*TOLL.gap,600,.7,.1)),vibrate:Array.from({length:strokes*2-1},(_,i)=>i%2?TOLL.gap-90:90)};
};
/** The hand only repeats what the screen or the speaker already told. Nothing starts from a mask the visitor has not noticed,
 * and a flash feels the same whether it struck or not. The switch is exhaustive on purpose: a new cue does not compile without a decision. */
export function hapticFor(cue:WorldCue):Pattern|null{
 switch(cue.kind){
  case 'door':return PATTERNS[cue.force??'slide'];
  case 'lantern':return PATTERNS.lantern;
  case 'pickup':return PATTERNS[cue.color];
  case 'mirror-pickup':case 'note':case 'recover':return PATTERNS.find;
  case 'item':return cue.action==='pickup'?PATTERNS.find:null; // the ring of a bell and the flare of a ward happen out there, not in the hand
  case 'offer':return cue.unlocked&&!cue.surplus?PATTERNS.unlock:PATTERNS.offer;
  case 'burst':return PATTERNS.flash;
  case 'time-stop':return PATTERNS.stop;
  case 'time-resume':return PATTERNS.resume;
  case 'chase':return PATTERNS.chase;
  case 'escape':return PATTERNS.escaped;
  case 'caught':return PATTERNS.caught;
  case 'clear':return PATTERNS.clear;
  case 'bell':return cue.beat==='warning'?PATTERNS.warning:cue.beat==='toll'?toll(cue.count):null;
  case 'breath':return PATTERNS.breath;
  case 'rite':return cue.beat==='complete'?PATTERNS.gate:null;
  case 'structure':return cue.distance<TOUCH?MACHINES[cue.name]??null:null;
  case 'step':case 'notice':case 'purify':case 'lamp':return null;
  // Already felt through another pulse of the same moment, or only a sentence on the screen.
  case 'mechanism':case 'mirror':case 'finale':case 'homeward':case 'pact':case 'gold-touch':case 'say':return null;
  default:{const undecided:never=cue;return undecided;}
 }
}
const TOUCHES={press:[12],petal:[10],run:[16],deny:[12,50,12]} as const;
/** On-time allowed in any two seconds. The heartbeat gets only half of it, so that a door or a flash in a chase still lands in full. */
export const DUTY={window:2,limit:.4,heart:.2} as const;
/** The strength at which every number above is exactly what the motor gets on a phone. */
const NORMAL=.7,PAUSE=500;
type Shot={at:number;ms:number;on:number;rank:number;strong:number;weak:number;times:number[]|null};
/** One motor, one voice. Seconds. A new effect cancels the old one in every browser, so each pulse is sent at its own time. */
export class HapticPlayer{
 strength=NORMAL;private hand:Device='kbm';
 private queue:Shot[]=[];private until=0;private rank=-1;private spent:{at:number;on:number;ms:number}[]=[];private beatAt=0;
 private readonly out:{rumble(ms:number,strong:number,weak:number):void;vibrate(times:number[]):void;stop():void};
 constructor(out:{rumble(ms:number,strong:number,weak:number):void;vibrate(times:number[]):void;stop():void}){this.out=out;}
 get device():Device{return this.hand;}
 set device(next:Device){if(next===this.hand)return;this.stop();this.hand=next;}
 play(pattern:Pattern|null,now:number){
  if(!pattern||!this.ready(now))return;
  const shots=this.hand==='pad'?pattern.pulses.map(q=>({at:now+q.at/1000,ms:q.ms,on:q.ms,rank:pattern.rank,strong:q.strong*this.strength,weak:q.weak*this.strength,times:null})):pattern.vibrate?this.buzzes(pattern.vibrate,pattern.rank,now):[];
  this.offer(shots,pattern.rank,now);
 }
 touch(id:'press'|'petal'|'run'|'deny',now:number){if(this.hand==='touch'&&this.ready(now))this.offer(this.buzzes(TOUCHES[id],0,now),0,now);}
 /** Call it every frame of a known chase with the result of heartbeat(), and not at all otherwise. */
 beat(level:number,bpm:number,now:number){
  if(!(bpm>0)||!(level>0)||!this.ready(now)||now<this.beatAt)return;
  this.beatAt=now+60/Math.max(30,Math.min(200,bpm));
  const strong=(.18+.42*Math.min(1,level))*this.strength,lub=Math.round(10+14*Math.min(1,level));
  this.offer(this.hand==='pad'?[{at:now,ms:50,on:50,rank:0,strong,weak:0,times:null},{at:now+.2,ms:30,on:30,rank:0,strong:strong*.6,weak:0,times:null}]:this.buzzes([lub,90,Math.round(lub*.65)],0,now),0,now);
 }
 step(now:number){while(this.queue.length&&this.queue[0].at<=now+1e-6)this.fire(this.queue.shift()!,now);}
 stop(){const busy=this.queue.length>0||this.until>0;this.queue.length=this.spent.length=0;this.until=this.beatAt=0;this.rank=-1;if(busy)this.out.stop();}
 private ready(now:number){return this.hand!=='kbm'&&this.strength>0&&Number.isFinite(now);}
 /** Times of one phone pattern, cut where it pauses long enough for something else to be felt. */
 private buzzes(times:readonly number[],rank:number,now:number):Shot[]{
  const out:Shot[]=[],k=this.strength/NORMAL;let at=now,open:Shot|null=null;
  times.forEach((v,i)=>{
   if(i%2){if(v>=PAUSE)open=null;else if(open){open.times!.push(v);open.ms+=v;}at+=v/1000;return;}
   const on=Math.max(10,Math.min(400,Math.round(v*k)));
   if(!open){open={at,ms:0,on:0,rank,strong:0,weak:0,times:[]};out.push(open);}
   open.times!.push(on);open.ms+=on;open.on+=on;at+=v/1000;
  });
  return out;
 }
 private offer(shots:Shot[],rank:number,now:number){
  if(!shots.length)return;
  const last=shots[shots.length-1],end=last.at+last.ms/1000;
  // Between two strokes of a toll there is room for a door; under or right beside a stronger pulse there is none.
  if(this.rank>rank&&this.until>now||this.queue.some(q=>q.rank>rank&&q.at<end&&q.at-now<PAUSE/1000))return;
  this.queue=this.queue.filter(q=>q.rank>rank);
  this.queue.push(...shots);this.queue.sort((a,b)=>a.at-b.at);this.step(now);
 }
 private fire(s:Shot,now:number){
  this.spent=this.spent.filter(q=>q.at+q.ms/1000>now-DUTY.window);
  let {ms,on}=s;
  if(s.rank<4){
   const used=this.spent.reduce((sum,q)=>sum+q.on,0),left=DUTY.window*1000*(s.rank?DUTY.limit:DUTY.heart)-used;
   if(on>left){if(s.times||s.rank<2||left<40)return;ms=on=left;}
  }
  this.spent.push({at:now,on,ms});this.until=now+ms/1000;this.rank=s.rank;
  if(s.times)this.out.vibrate(s.times);else this.out.rumble(ms,Math.min(1,s.strong),Math.min(1,s.weak));
 }
}
