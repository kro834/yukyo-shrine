export type ThreatState='quiet'|'hidden'|'noticed'|'search'|'chase'|'frozen'|'stunned';
export type ThreatStatus={chasing:boolean;searching:boolean;hidden:boolean;frozen:boolean;stunned?:boolean;finale?:boolean;distance?:number;noticed?:number;remembered?:number};
const noticedLevel=(status:ThreatStatus)=>Number.isFinite(status.noticed)?Math.max(0,Math.min(1,status.noticed!)):0;
/** `remembered` (1 → 0) is the aftermath of a pursuit whose mask is out of sight: danger without a distance. */
const REMEMBERED=.3,CALMING=2.5,CALM=.01;
const rememberedLevel=(status:ThreatStatus)=>Number.isFinite(status.remembered)?REMEMBERED*Math.max(0,Math.min(1,status.remembered!)):0;
/** The bar shows present danger, never time spent exploring or nearby idle foes.
 * A filling 気配 gauge is a foe that already senses the visitor, so it shows faintly. */
export function threatTarget(status:ThreatStatus){
 if(status.frozen||status.stunned)return 0;
 const memory=status.chasing?0:rememberedLevel(status);
 if(!status.chasing&&!status.searching)return Math.max(memory,.28*noticedLevel(status));
 if(memory>0&&status.distance===undefined)return Math.max(memory,.28*noticedLevel(status));
 const distance=status.distance===undefined?0:Number.isFinite(status.distance)?Math.max(0,status.distance):Infinity;
 if(!Number.isFinite(distance))return memory;
 return status.chasing?.12+.88/(1+(distance/14)**1.7):Math.max(memory,.45*Math.exp(-distance/20));
}
export class RunProgress {
 elapsed=0;deaths=0;pickups=0;stuns=0;freezes=0;escapes=0;hunts=0;pressure=0;
 state:ThreatState='quiet';private wasChased=false;private safeFor=0;private threatened=false;
 lastPickup:'blue'|'red'|'gold'|null=null;
 step(dt:number,status:ThreatStatus){
  const delta=Number.isFinite(dt)?Math.max(0,Math.min(.15,dt)):0;
  this.elapsed+=delta;
  const target=threatTarget(status);
  // A close pursuer fills the bar urgently; searches build gently. Frame-time
  // smoothing prevents jumps when the nearest threat changes. What the visitor
  // did themselves (time stop, flash) ends it at once, and so does a glance that
  // came to nothing; a hunt that is merely gone ebbs away, or the bar would
  // announce the very moment of safety.
  if(status.chasing||status.searching||rememberedLevel(status)>0)this.threatened=true;
  if(status.frozen||status.stunned)this.calm();
  else if(target===0){this.pressure*=this.threatened?Math.exp(-delta/CALMING):0;if(this.pressure<CALM)this.calm();}
  else if(delta>0){
   const seconds=target<this.pressure?status.chasing||!this.threatened?.20:CALMING:status.chasing?.12+.20*(1-target):.48;
   this.pressure+=(target-this.pressure)*(-Math.expm1(-delta/seconds));
   if(Math.abs(this.pressure-target)<.0001)this.pressure=target;
   this.pressure=Math.max(0,Math.min(1,this.pressure));
  }
  if(status.finale){this.wasChased=false;this.safeFor=0;}else if(status.chasing){this.wasChased=true;this.safeFor=0;}else if(this.wasChased&&!status.frozen&&!status.stunned){this.safeFor+=delta;if(this.safeFor>=2){this.escapes++;this.wasChased=false;this.safeFor=0;}}
  this.state=status.frozen?'frozen':status.stunned?'stunned':status.chasing?'chase':status.searching?'search':noticedLevel(status)>0?'noticed':status.hidden?'hidden':'quiet';
 }
 private calm(){this.pressure=0;this.threatened=false;}
 pickup(color:'blue'|'red'|'gold'){this.pickups++;this.lastPickup=color;}
 /** Whatever hunted the visitor is no longer there: a capture, the last pursuer that takes the place of all others, another night. */
 settle(){this.calm();this.wasChased=false;this.safeFor=0;this.state='quiet';}
 defeated(){this.deaths++;this.settle();}
 snapshot(){return {elapsed:Math.floor(this.elapsed),deaths:this.deaths,pickups:this.pickups,stuns:this.stuns,freezes:this.freezes,escapes:this.escapes,hunts:this.hunts,pressure:this.pressure,state:this.state,lastPickup:this.lastPickup};}
}
export const formatRunTime=(seconds:number)=>Math.floor(seconds/60).toString().padStart(2,'0')+':'+Math.floor(seconds%60).toString().padStart(2,'0');
