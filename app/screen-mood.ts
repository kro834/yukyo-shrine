import type {Rgb} from './stage-look.ts';
export type MoodInput={state:'none'|'gaze'|'search'|'chase'|'held'|'stunned';/** How strongly somebody stares, 0..1. */gaze:number;
 /** Metres to the known pursuer; null while nobody can tell. */distance:number|null;
 timeStop:number;gallery:boolean;lessMotion:boolean;softFlash:boolean;/** Dark adaptation, 0..1. */eyes:number;menu:boolean;/** Seconds since the last audible heartbeat. */beatAge:number|null};
/** What the world passes until it speaks the terms above. */
export type EarlierMood={state:string;gaze:number;timeStop:number;gallery:boolean;reducedMotion:boolean;torch:boolean;menu:boolean;beatAge:number|null};
export type MoodOutput={exposure:number;wb:Rgb;sat:number;vignette:number;/** Colour, and its strength in the corners. */edge:[number,number,number,number];ripple:number;menu:number;frozen:boolean};
const CHASE:Rgb=[.545,.149,.110],GAZE:Rgb=[.706,.537,.290];           // #8B261C and #B4894A
/** One swell per audible heartbeat: at a hunted pulse of 144 that is 2.4 a second, far below what may trigger a seizure. */
export const beatPulse=(age:number|null)=>age===null||!(age>=0)?0:Math.exp(-9*age);
/** A flash of the burst lifts the picture by at most .6 EV and is gone within a few frames: the torch does the lighting. */
const FLASH=.5,FLASH_SECONDS=.08,BREATH=.9;
/** Metres below which the next stronger step begins; the edge steps back only a metre further out. */
const NEARER=[16,10,6],STRENGTH=[.10,.18,.27,.36],UNKNOWN=.18,SLACK=1;
export class ChaseSteps{
 private step=-1;
 strength(distance:number|null){
  if(distance===null||!Number.isFinite(distance)){this.step=-1;return UNKNOWN;}
  const near=(slack:number)=>NEARER.filter(limit=>distance<limit+slack).length;
  this.step=this.step<0?near(0):Math.max(near(0),Math.min(this.step,near(SLACK)));return STRENGTH[this.step];
 }
}
const finite=(v:number,low:number,high:number)=>Number.isFinite(v)?Math.min(high,Math.max(low,v)):low,mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const today=(i:MoodInput|EarlierMood):MoodInput=>'eyes'in i?i:{state:i.state==='chase'||i.state==='stunned'?i.state:'none',gaze:i.gaze,distance:null,timeStop:i.timeStop,gallery:i.gallery,lessMotion:i.reducedMotion,softFlash:i.reducedMotion,eyes:i.torch?0:1,menu:i.menu,beatAge:i.beatAge};
/** What the visitor feels, as numbers for the last pass of the picture. Everything hostile stays at the edge; the centre
 * always shows the world as it is. */
export class ScreenMood{
 private chase=0;private gaze=0;private stop=0;private calm=0;private eye=0;private menu=0;private flashAge=9;private flashPower=0;private stopAge=9;private wasStopped=false;private readonly steps=new ChaseSteps();
 flash(hit:boolean){this.flashAge=0;this.flashPower=hit?FLASH:FLASH*.6;}
 step(seconds:number,input:MoodInput|EarlierMood):MoodOutput{
  const i=today(input),dt=finite(seconds,0,1),to=(v:number,target:number,up:number,down:number)=>v+(target-v)*(1-Math.exp(-dt/(target>v?up:down))),hostile=!i.gallery,soft=i.lessMotion||i.softFlash;
  const chasing=hostile&&i.state==='chase',stopped=hostile&&i.timeStop>0,staring=finite(i.gaze,0,1);
  this.chase=to(this.chase,chasing?this.steps.strength(i.distance):0,.12,.40);if(!chasing)this.steps.strength(null);
  // Below .35 nobody has made out the visitor yet, and the screen must not tell.
  this.gaze=to(this.gaze,hostile&&!chasing&&staring>=.35?staring:0,.10,.25);
  this.stop=to(this.stop,stopped?1:0,.06,.17);this.calm=to(this.calm,hostile&&(i.state==='stunned'||i.state==='held')?1:0,.10,.35);
  this.eye=to(this.eye,finite(i.eyes,0,1),.12,.05);this.menu=to(this.menu,i.menu?1:0,.07,.07);
  this.flashAge+=dt;if(stopped&&!this.wasStopped)this.stopAge=0;else this.stopAge+=dt;this.wasStopped=stopped;
  // Colour breathes back in the last two seconds of stopped time.
  const tail=stopped&&i.timeStop<2&&!soft?.18*Math.sin(Math.PI*i.timeStop)**2:0,flash=soft?0:this.flashPower*Math.exp(-((this.flashAge/FLASH_SECONDS)**2));
  const c=this.chase,pulse=soft||i.beatAge===null?.45:beatPulse(i.beatAge),edge:MoodOutput['edge']=c>.004?[...CHASE,c*(.55+.45*pulse)]:[...GAZE,this.gaze*.25];
  const s=this.stop,k=this.calm;
  return {exposure:(1+flash)*mix(1,1.22,this.eye)*mix(1,.92,s)*mix(1,1.06,k),wb:[mix(1,.80,s)*mix(1,.97,k),mix(1,.97,s),mix(1,1.13,s)*mix(1,1.05,k)],sat:1-(.72-tail)*s,vignette:.6*c-.08*k,edge,
   ripple:soft||this.stopAge>BREATH?0:Math.max(.001,this.stopAge/BREATH),menu:this.menu,frozen:stopped};
 }
}
