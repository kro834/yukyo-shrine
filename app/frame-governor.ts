/** Milliseconds. FIRST calm before the first step back up, NEXT between those that follow; PATIENT at least before a step
 * is tried again that was too much, and never longer than LONGEST. A machine that shrinking does not help is left alone
 * for REST, then three times as long, up to an eighth of an hour. */
const FIRST=4000,NEXT=2000,PATIENT=8000,LONGEST=60000,REST=60000,LONG_REST=450000,TIERS=3,STEP=.05,EVEN_LONG=LONGEST*2.5;
/** A verdict needs this much play and at least three frames; right after a step up a shorter look is enough. */
const LOOK=600,GLANCE=300;
/** Mean frame that is too slow, and mean that counts as keeping up, on a screen that shows sixty pictures a second. */
const SLOW=21,KEEPS=17.4,SCREEN=1000/60;
/** One frame longer than this is somebody who looked away. Several in a row are a machine that needs help most of all. */
const AWAY=250,GONE=2000;
/** Above this share of the frame that a descent began with, the picture was never the burden. */
const GAINED=.88,/** How much slower than at the bottom a frame may be that counts as no slower. */EVEN=1.06,
 /** And how much slower before anything is taken away again: at three frames a tenth of a second a few late ones are no trend. */WORSE=1.15,/** From here on the way down begins anew. */MUCH=1.5,
 /** A first step down that leaves more than this share of the frame has cut the wrong thing. */IDLE_CUT=.95,/** So much quicker is a load that has gone, not a lighter room. */FREE=.7;
const hundredths=(v:number)=>Math.round(v*100)/100;
/** Keeps 60 fps by shrinking the 3D picture first and dropping passes second: the floor mirror, then the air, then the
 * glow. Goes down fast, at once where the frames leave no doubt, and judges only at the bottom: what helped is kept, what
 * did not (busy processor, 30 Hz panel, battery saver) is given back whole. A card too slow for 60 fps even there gets back
 * whatever does not cost it the pace it has won. Comes up in steps too small to notice; a step
 * that was too much is tried again ever more rarely, while the way up to it stays quick. */
export class FrameGovernor{
 scale=1;tier=0;private readonly min:number;
 private ms=0;private n=0;private longest=0;private late=0;private away=0;
 /** How long play has kept up since the last step, and how long it has run at a pace that is neither slow nor the screen's. */
 private smooth=0;private even=0;private climbing=false;private sinceUp=Infinity;private paceBefore=0;
 /** The step that was too much, as `rung` counts, and how long to wait before it. */
 private ceiling=Infinity;private patience=PATIENT/2;
 private hold=0;private rest=REST;private verdict=0;
 /** The descent that is going on: its last slow mean, steps in a row that changed nothing, and where it began. */
 private before=0;private futile=0;private doubt=false;private origin={mean:0,scale:1,tier:0};
 /** Mean frame at the bottom where that is still slow but was worth the way; 0 otherwise. */
 private won=0;/** For how long. */private strain=0;
 /** Milliseconds between two pictures of this screen, as frames without a scene tell. */
 private screen=SCREEN;private readonly idle=new Float32Array(24);private idles=0;
 constructor(min=.7){this.min=min;}
 private get slow(){return Math.max(SLOW,this.screen*1.26);}
 private get keeps(){return Math.max(KEEPS,this.screen*1.045);}
 /** Every state between the floor and the whole picture in one row: passes come back first, then the size. */
 private rung(scale:number,tier:number){return tier?-tier:Math.round((scale-this.min)*100);}
 private forget(){this.ms=this.n=this.longest=this.late=0;}
 /** `calm` is false while something hunts the player: a sharper picture is no use then, and a stutter is a death. */
 observe(ms:number,active=true,calm=true){
  if(!active){this.watch(ms);this.smooth=this.even=this.away=0;this.forget();return false;}
  // Two callbacks of one refresh are no frame.
  if(ms>=0&&ms<1)return false;
  if(!(ms>0&&ms<=GONE)||ms>AWAY&&++this.away<3){if(!(ms<=GONE))this.away=0;this.smooth=this.even=0;this.forget();return false;}
  if(ms<=AWAY)this.away=0;
  this.ms+=ms;this.n++;if(ms>this.longest)this.longest=ms;if(ms>this.slow)this.late++;
  this.hold=Math.max(0,this.hold-ms);this.sinceUp+=ms;
  if(this.n<3||this.ms<(this.sinceUp<GLANCE*3?GLANCE:LOOK))return false;
  // One hitch says nothing about the pace, so the longest frame does not count; a few hitches are no reason for a leap.
  const mean=(this.ms-this.longest)/(this.n-1),span=this.ms,crowd=this.late*2>=this.n,{scale,tier}=this;this.forget();
  if(this.won)this.strain+=span;if(mean<=this.slow)this.recover(mean,calm);else if(mean<this.won/EVEN){this.relief(mean<this.won*FREE);this.won=mean;}
  if(mean>Math.max(this.slow,this.won*(this.sinceUp<3000?EVEN:WORSE))){this.smooth=this.even=0;this.climbing=false;this.descend(mean,crowd,calm);}
  else this.keep(mean,span,calm);
  return this.scale!==scale||this.tier!==tier;
 }
 /** Behind a book hardly anything is drawn, so three frames in four show the pace of the screen itself. */
 private watch(ms:number){
  if(!(ms>=1&&ms<=AWAY))return;this.idle[this.idles++]=ms;if(this.idles<this.idle.length)return;
  this.idles=0;const pace=this.idle.sort()[6];
  // Slower than 47 Hz it may as well be a machine that cannot even idle: that one still wants help.
  if(pace<=SLOW)this.screen=pace;
 }
 private descend(mean:number,crowd:boolean,calm:boolean){
  const floor=this.scale<=this.min&&this.tier===TIERS;
  // At the smallest size a pass more or less does not help a card that is slow anyway: the room is heavier, and that is all.
  if(this.sinceUp>=3000&&this.won&&this.scale<=this.min){this.won=mean;return;}
  if(this.sinceUp<3000||this.won&&!floor&&mean<this.won*MUCH){
   // The last step up was too much, and where everything is slow it may take a while to show: take back just that one and ask
   // less often, least of all for a pass that shows when it goes.
   this.ceiling=this.rung(this.scale,this.tier);if(this.sinceUp<Infinity)this.patience=Math.min(this.ceiling>0?LONGEST:this.won?LONG_REST:LONGEST*3,this.patience*2);this.sinceUp=Infinity;
   if(this.tier||this.scale<=this.min)this.tier=Math.min(TIERS,this.tier+1);else this.scale=Math.max(this.min,hundredths(this.scale-STEP));return;
  }
  // A handful of late frames among good ones is a door that opened or a sound that was unpacked: twice in a row it is a pace.
  if(!crowd&&!this.before&&!this.doubt){this.doubt=true;return;}
  // Left alone, unless things have become much worse than they were at the verdict.
  if(this.hold){const worse=mean>this.verdict*1.3;if(!worse||!this.doubt){this.doubt=worse;return;}this.hold=0;}
  const {origin}=this;
  if(!this.before||this.won&&!floor){this.won=0;this.futile=0;origin.mean=mean;origin.scale=this.scale;origin.tier=this.tier;}
  else if(mean>this.before*.96)this.futile++;else this.futile=0;
  this.before=mean;
  if(floor){
   if(this.won||mean<=origin.mean*GAINED||origin.scale<=this.min&&origin.tier===TIERS){this.won=mean;return;}
   // Nothing gained all the way down: the picture is not what holds this machine up.
   this.giveBack(mean,calm);return;
  }
  // Behind a synchronised screen a gain may show only at the last step, so there is no giving up half-way: rather straight on.
  if(this.futile>=2||crowd&&mean>60){this.scale=this.min;this.tier=TIERS;}
  else if(this.scale>this.min)this.scale=Math.max(this.min,crowd&&mean>45?this.min:hundredths(this.scale-(crowd&&mean>30?.15:.08)));
  else this.tier++;
 }
 /** Undoes a descent that was for nothing. That is a step up as well, so it waits for the end of the hunt. */
 private giveBack(mean:number,calm:boolean){
  if(!calm)return;const {origin}=this;
  this.scale=origin.scale;this.tier=origin.tier;this.before=this.futile=0;this.verdict=mean;this.hold=this.rest;this.rest=Math.min(LONG_REST,this.rest*3);
 }
 private recover(mean:number,calm:boolean){
  this.doubt=false;
  // A processor that is just a little too slow slips under the limit by chance: the cut picture had no part in it.
  if(this.before&&mean>this.keeps&&mean>this.origin.mean*IDLE_CUT){this.giveBack(mean,calm);return;}
  this.relief(mean<this.won*GAINED);this.won=this.strain=0;
  this.before=this.futile=0;if(mean<this.screen)this.screen=mean;
 }
 /** Everything was slow for a while and is much quicker now: what failed under that load says nothing any more. */
 private relief(free:boolean){if(this.strain>FIRST*2&&free){this.ceiling=Infinity;this.patience=PATIENT/2;this.strain=0;}}
 private keep(mean:number,span:number,calm:boolean){
  const pace=this.won?this.won*EVEN:this.keeps;
  if(mean>pace){
   // A larger picture took no longer: this is not the card's pace but the screen's, or, slower than any screen, the
   // processor's. That one may change with the next room, so it is not learned; the way up goes on all the same.
   if(this.sinceUp>=GLANCE*3||mean>this.paceBefore*1.02)this.even+=span;else if(mean<=SLOW)this.screen=mean;else this.even=EVEN_LONG-NEXT;
  }
  if(mean<=Math.max(pace,this.keeps)){this.smooth+=span;this.even=0;if(this.smooth>LONGEST)this.rest=REST;}
  if(!calm||this.scale>=1&&!this.tier)return;
  const next=this.tier?this.rung(this.min,this.tier-1):this.rung(this.scale+STEP,0),due=next>=this.ceiling?this.patience:this.climbing?NEXT:FIRST;
  if(this.smooth<due&&this.even<EVEN_LONG)return;
  // A step that lasted earns back some trust, so one crowded room does not slow the way up for the rest of the night.
  if(this.rung(this.scale,this.tier)>=this.ceiling&&!this.won){this.ceiling=Infinity;this.patience=Math.max(PATIENT/2,this.patience/2);}
  this.smooth=this.even=this.sinceUp=0;this.climbing=true;this.paceBefore=mean;
  if(this.tier)this.tier--;else this.scale=Math.min(1,hundredths(this.scale+STEP));
 }
}
