/** Milliseconds: how long play must run smoothly before a step up, and how long to leave a machine
 * alone that shrinking does not help. */
const WAIT=8000,LONGEST=60000,REST=60000,TIERS=3,STEP=.05;
/** Keeps 60 fps by shrinking the 3D picture first and dropping passes second: the floor mirror, then the steps of the
 * air, then the size of the glow. Never reallocates, never hunts, and stops trying when shrinking does not help
 * (CPU-bound machine, 30 Hz panel, battery saver). */
export class FrameGovernor{
 scale=1;tier=0;private readonly min:number;private ms=0;private n=0;
 private smooth=0;private wait=WAIT;private hold=0;private rest=REST;private sinceUp=1e9;private raisedTier=false;
 /** The last slow mean, how often a step down changed nothing, and where this descent began. */
 private before=0;private futile=0;private origin={mean:0,scale:1};
 constructor(min=.7){this.min=min;}
 /** `calm` is false while something hunts the player: a sharper picture is no use then, and a stutter is a death. */
 observe(ms:number,active=true,calm=true){
  if(!active||!(ms<=250)||ms<1){this.ms=this.n=this.smooth=0;return false;}
  this.ms+=ms;this.n++;this.hold=Math.max(0,this.hold-ms);this.sinceUp+=ms;if(this.ms<600)return false;
  const mean=this.ms/this.n,span=this.ms,scale=this.scale,tier=this.tier;this.ms=this.n=0;
  if(mean>21){this.smooth=0;if(!this.hold)this.lower(mean);}
  else{
   this.before=this.futile=0;if(mean<=17.4)this.smooth+=span;
   if(calm&&this.smooth>=this.wait&&(scale<1||tier>0)){
    // A step that lasted earns back some trust, so one crowded room does not slow the way up for the rest of the night.
    if(this.sinceUp<1e9)this.wait=Math.max(WAIT,this.wait*.75);
    this.smooth=this.sinceUp=0;this.raisedTier=tier>0;if(tier>0)this.tier--;else this.scale=Math.min(1,scale+STEP);
   }
  }
  return this.scale!==scale||this.tier!==tier;
 }
 private lower(mean:number){
  // The last step up was too much: take back just that one and ask less often.
  if(this.sinceUp<3000){this.wait=Math.min(LONGEST,this.wait*2);this.sinceUp=1e9;if(this.raisedTier)this.tier++;else this.scale=Math.max(this.min,this.scale-STEP);return;}
  if(!this.before)this.origin={mean,scale:this.scale};
  this.futile=this.before&&mean>this.before*.96?this.futile+1:0;this.before=mean;
  if(this.futile>=2){
   this.futile=this.before=0;this.hold=this.rest;this.rest=Math.min(REST*10,this.rest*2);this.tier=Math.max(0,this.tier-2);
   // Nothing gained since full size: the picture is not what holds this machine up. Otherwise what was gained stays.
   if(this.origin.scale>=.9&&mean>this.origin.mean*.92){this.scale=Math.max(this.scale,.9);this.tier=0;}
  }
  else if(this.scale>this.min)this.scale=Math.max(this.min,this.scale-(mean>30?.15:.08));
  else this.tier=Math.min(TIERS,this.tier+1);
 }
}
