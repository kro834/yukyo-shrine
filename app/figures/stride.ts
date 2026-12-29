/** Footsteps placed in the world. A foot that carries weight stays exactly where it landed while the body moves over it,
 * then swings to where it will be needed next. The timing comes only from how far the being really travelled. */
export type Walk={/** Full left-right cycles per second at a speed in m/s. */cadence:(speed:number)=>number;/** Share of a cycle that each foot spends on the ground. */duty:(speed:number)=>number;lift:(speed:number)=>number;
 /** How far ahead of or behind its home a loaded foot may be. */reach:number;/** Heel rise before leaving, radians. */roll?:number;
 /** Flurry and glide: after this many footfalls the feet stay up, trailing behind, for `glide` seconds while the hands carry the body on. */flurry?:number;glide?:(speed:number)=>number};
export type FootHome={x:number;z:number;/** Offset within the cycle, 0…1. */phase:number};
export type Footfall={x:number;y:number;z:number;/** Positive lifts the heel. */pitch:number;/** 1 while it bears weight. */load:number;/** How much the pelvis has to answer to this foot: 1 on the ground, easing out and in over a step. */bear:number;
 /** How far through its step it is, 0…1, or -1 on the ground. */readonly swing?:number;/** Height of the ground under it, in the measure of the traveller's `floor`. */readonly gy?:number;/** The same seen from the floor the figure stands on, in the figure's measure: what `y` has of stairs and slopes, and not of the step. */readonly under?:number};
type Track=Footfall&{wx:number;wz:number;fx:number;fz:number;swing:number;/** Seconds the whole step takes. */time:number;/** The ground has carried it since the cycle came round to it. */armed:boolean;/** Height of the ground under the foot, and under the place it left; `hang` is its height above that in a glide. */gy:number;fy:number;hang:number;under:number;
 /** Seconds of travel by which it is set down ahead of its home. */lead:number;/** Pitch with which it left the ground. */left:number;/** Distance from its home when it was last looked at. */off:number};
/** Height of the ground at a point, for stairs and slopes; the same measure as the traveller's `floor`. */
export type Ground=(x:number,z:number)=>number;
export type Traveller={position?:{x:number;z:number};floor?:number;facing?:number;brain:{mode:string}};
/** `Math.hypot` leaves its arguments for the collector at every call. */
export const span=(x:number,y:number)=>Math.sqrt(x*x+y*y);
const TAU=Math.PI*2,clamp=(x:number)=>x<0?0:x>1?1:x,smooth=(t:number)=>t*t*(3-2*t);
/** Where in the cycle a being sets out: one foot leaves at once, the other has half its stance behind it. */
const SETOUT=.32;
/** Whoever halts has both feet down within a quarter of a second: the one in the air comes home, then the other takes one short step. */
const HALT=.09,CLOSE=.11,/** A step while turning on the spot. */SHUFFLE=.26;
/** Farthest a loaded foot may trail or lead, metres from the axis: beyond it feet would come through the walls of a corridor.
 * It leaves one picture before it would. */
const ASTRAY=.48,/** How far a foot in the air may run ahead of its reach. */OVER=.06;
export const WALK:Walk={cadence:v=>Math.min(2.5,.75+.22*v),duty:v=>Math.max(.32,.62-.045*v),lift:v=>.05+.018*v,reach:.37,roll:.55};

export class Stride{
 /** Position in the cycle, 0…1. */
 phase=0;speed=0;/** 0 standing, 1 walking or running. */moving=0;/** 0 at 3 m/s, 1 at 8 m/s. */run=0;
 /** Travel direction seen from the body: forward and to its left. */
 ahead=1;aside=0;/** Turn rate, radians per second. */turning=0;/** The clock of this picture, seconds. It runs on while a struck body stands still, though its feet do not. */dt=0;
 readonly feet:Footfall[];private tracks:Track[];private last:{x:number;z:number;floor:number;time:number;facing:number}|null=null;private vx=0;private vz=0;private next=0;/** Seconds since the last picture in which it walked. */private halted=9;
 readonly homes:readonly FootHome[];readonly walk:Walk;/** Size of the figure: its feet are planted in the world but reported in its own measure. */readonly size:number;
 /** Seconds left of a glide, 0 while the feet work. */gliding=0;private falls=0;
 constructor(homes:readonly FootHome[],walk:Walk=WALK,size=1){this.size=size;this.homes=size===1?homes:homes.map(h=>({x:h.x*size,z:h.z*size,phase:h.phase}));this.walk=walk;this.tracks=homes.map(h=>({x:h.x,y:0,z:h.z,pitch:0,load:1,bear:1,wx:0,wz:0,fx:0,fz:0,swing:-1,time:.3,armed:true,gy:0,fy:0,hang:0,under:0,lead:0,left:0,off:0}));this.feet=this.tracks;}
 private stand(x:number,z:number,floor:number,facing:number,ground?:Ground){
  this.phase=0;this.halted=9;this.speed=this.moving=this.run=this.vx=this.vz=this.turning=this.gliding=this.falls=0;const s=Math.sin(facing),c=Math.cos(facing),k=1/this.size;
  for(let i=0;i<this.tracks.length;i++){const f=this.tracks[i],h=this.homes[i];f.wx=x+h.x*c+h.z*s;f.wz=z-h.x*s+h.z*c;f.gy=f.fy=rise(f.wx,f.wz,floor,ground);f.swing=-1;f.x=h.x*k;f.z=h.z*k;f.y=f.under=(f.gy-floor)*k;f.load=f.bear=1;f.armed=true;f.pitch=f.hang=f.lead=f.left=f.off=0;}
 }
 /** Puts every foot back under the body, for a pose that has drawn them in unseen: folded up, buried, or under a skirt. */
 gather(ground?:Ground){const l=this.last;if(l)this.stand(l.x,l.z,l.floor,l.facing,ground);}
 /** `time` is the simulation clock in milliseconds; a repeated value is a pause and changes nothing. */
 sample(e:Traveller,time:number,ground?:Ground){
  const p=e.position,old=this.last,floor=e.floor??0,facing=e.facing??0,size=this.size;
  if(!p||!Number.isFinite(p.x+p.z+time)){this.last=null;this.dt=0;return;}
  if(!old){this.last={x:p.x,z:p.z,floor,time,facing};this.dt=0;this.stand(p.x,p.z,floor,facing,ground);return;}
  const dt=(time-old.time)/1000,dx=p.x-old.x,dz=p.z-old.z,distance=span(dx,dz),climbed=Math.abs(floor-old.floor),turned=facing-old.facing;old.x=p.x;old.z=p.z;old.floor=floor;old.time=time;old.facing=facing;this.dt=0;
  if(dt===0)return;
  // A respawn, a lift ride or a long unseen gap starts from a stand instead of a giant step.
  if(dt<0||dt>.3||climbed>.5||distance>Math.max(.6,dt*22)){this.stand(p.x,p.z,floor,facing,ground);return;}
  this.dt=dt;if(e.brain.mode==='stunned')return;
  const k=1-Math.exp(-dt*14);this.vx+=(dx/dt-this.vx)*k;this.vz+=(dz/dt-this.vz)*k;this.speed=span(this.vx,this.vz);
  this.turning+=(Math.atan2(Math.sin(turned),Math.cos(turned))/dt-this.turning)*k;
  const walking=distance/dt>.04;this.moving+=((walking?Math.min(1,this.speed/.7):0)-this.moving)*k;if(this.moving<.002)this.moving=0;this.run+=(clamp((this.speed-3)/5)-this.run)*k;
  const s=Math.sin(facing),c=Math.cos(facing);if(this.speed>.1){this.ahead=(this.vx*s+this.vz*c)/this.speed;this.aside=(this.vx*c-this.vz*s)/this.speed;}
  // A foot that has to leave before its time still lands on its own beat, or both legs would end up hopping together.
  const w=this.walk,duty=w.duty(this.speed),reach=w.reach*size,beat=Math.max(w.cadence(this.speed),this.speed*duty/(2*reach));
  if(!ground)for(let i=0;i<this.tracks.length;i++){const f=this.tracks[i];f.gy=f.fy=floor;}
  if(this.gliding>0){this.glide(p,floor,s,c,dt,duty,walking);return;}
  // Everything tied to the cycle has faded a moment after a halt, so nobody sees that the next walk begins elsewhere in it.
  if(walking){if(this.halted>.2){this.phase=Math.min(SETOUT,duty*.6);for(const f of this.tracks)f.armed=f.swing<0;}this.phase=(this.phase+dt*beat)%1;this.halted=0;}
  else{
   this.halted+=dt;
   // The first picture of a halt: a foot in the air comes home from where it is, instead of finishing a stride that nobody needs any more.
   if(this.halted===dt)for(const f of this.tracks)if(f.swing>=0){f.fx=f.wx;f.fz=f.wz;f.fy=f.gy;f.hang=f.y*size;f.left=f.pitch;f.swing=0;f.time=HALT;f.lead=0;}
  }
  for(let i=0;i<this.tracks.length;i++){
   const f=this.tracks[i],h=this.homes[i],hx=p.x+h.x*c+h.z*s,hz=p.z-h.x*s+h.z*c,at=(this.phase+h.phase)%1;let off=0;
   if(f.swing<0){
    if(at<duty)f.armed=true;off=span(f.wx-hx,f.wz-hz);
    if(walking?f.armed&&at>=duty||off>reach*1.35||off>reach&&span(f.wx-p.x-this.vx*dt,f.wz-p.z-this.vz*dt)>ASTRAY*size:off>.045&&this.free(i,p,s,c)){
     f.swing=0;f.fx=f.wx;f.fz=f.wz;f.fy=f.gy;f.hang=0;f.left=f.pitch;f.off=off;f.time=walking?Math.max(.5*(1-duty),1-at)/beat:this.halted<.5?CLOSE:SHUFFLE;f.armed=false;f.lead=walking?f.lead:0;this.next=(i+1)%this.tracks.length;}
   }
   if(f.swing>=0)this.step(f,hx,hz,floor,dt,walking,walking?duty/beat*.5:0,ground);
   else{
    // The heel comes up when the time comes, or when the body has gone on so far that the leg could not reach a flat foot.
    const raise=walking?(w.roll??0)*Math.max(f.armed?this.moving*smooth(clamp((at/duty-.62)/.38)):0,smooth(clamp((off/reach-.75)/.45))):0;f.y=f.gy-floor;f.load=f.bear=1;f.pitch=raise>f.pitch?raise:raise+(f.pitch-raise)*Math.exp(-dt*(walking?30:12));}
   this.report(f,p,floor,s,c);
  }
  // The last foot of a flurry is down: both are drawn up and the body slides on.
  if(w.flurry&&walking&&this.falls>=w.flurry){this.falls=0;this.gliding=w.glide?.(this.speed)??0;for(const f of this.tracks){f.fx=f.wx-p.x;f.fz=f.wz-p.z;f.hang=0;f.swing=0;}}
 }
 /** Whether a foot may close up while the body stands: one at a time, and each in its turn unless the others are home already. */
 private free(i:number,p:{x:number;z:number},s:number,c:number){
  for(const f of this.tracks)if(f.swing>=0&&(this.tracks.length<3||f.swing<.5))return false;
  if(this.next===i)return true;const f=this.tracks[this.next],h=this.homes[this.next];return f.swing>=0||span(f.wx-p.x-h.x*c-h.z*s,f.wz-p.z+h.x*s-h.z*c)<=.045;
 }
 /** One picture of a foot in the air. `hx,hz` is its home now, `lead` the seconds of travel it should be set down ahead of it. */
 private step(f:Track,hx:number,hz:number,floor:number,dt:number,walking:boolean,lead:number,ground?:Ground){
  const w=this.walk,size=this.size;
  f.swing=Math.min(1,f.swing+dt/f.time);const left=1-f.swing,q=smooth(f.swing);f.lead=lead+(f.lead-lead)*Math.exp(-dt*30);
  const rest=left*f.time+f.lead,tx=hx+this.vx*rest,tz=hz+this.vz*rest;f.wx=f.fx+(tx-f.fx)*q;f.wz=f.fz+(tz-f.fz)*q;
  // In a run the body has not caught up with the landing place yet, and the foot would hang far out in front of it.
  const ox=f.wx-hx,oz=f.wz-hz,off=span(ox,oz),most=Math.max(w.reach*size,f.off*(1-q));if(off>most){const o=OVER*size,near=(most+o*(1-Math.exp((most-off)/o)))/off;f.wx=hx+ox*near;f.wz=hz+oz*near;}
  if(ground)f.gy=left?f.fy+(rise(tx,tz,floor,ground)-f.fy)*q:rise(f.wx,f.wz,floor,ground);
  const arc=walking?w.lift(this.speed):.035,swung=(w.roll??0)*this.moving*(f.swing<.45?1-f.swing/.45:-.45*Math.sin((f.swing-.45)/.55*Math.PI));
  f.y=f.gy-floor+arc*Math.sin(Math.PI*f.swing**.85)+f.hang*(1-q);f.pitch=f.left+(swung-f.left)*smooth(clamp(f.swing/.3));f.load=0;f.bear=smooth(f.swing<.3?1-f.swing/.3:f.swing>.65?(f.swing-.65)/.35:0);
  if(f.swing>=1){f.swing=-1;f.y=f.gy-floor;f.pitch=f.hang=0;f.load=f.bear=1;if(walking)this.falls++;}
 }
 private report(f:Track,p:{x:number;z:number},floor:number,s:number,c:number){const k=1/this.size,ox=(f.wx-p.x)*k,oz=(f.wz-p.z)*k;f.x=ox*c-oz*s;f.z=ox*s+oz*c;f.y*=k;f.under=(f.gy-floor)*k;}
 /** Both feet hang just above the floor and trail; `fx,fz` hold where they were seen from the body when they left. */
 private glide(p:{x:number;z:number},floor:number,s:number,c:number,dt:number,duty:number,walking:boolean){
  this.gliding=walking?Math.max(0,this.gliding-dt):0;const back=.22*this.size,away=this.speed>.1?1/this.speed:0,k=1-Math.exp(-dt*22);
  for(let i=0;i<this.tracks.length;i++){const f=this.tracks[i],h=this.homes[i];f.fx+=(h.x*c+h.z*s-this.vx*away*back-f.fx)*k;f.fz+=(-h.x*s+h.z*c-this.vz*away*back-f.fz)*k;f.hang+=(.02*this.size-f.hang)*k;f.wx=p.x+f.fx;f.wz=p.z+f.fz;f.gy+=(floor-f.gy)*k;f.y=f.gy-floor+f.hang;f.pitch+=(.35-f.pitch)*k;f.load=0;f.bear=0;f.swing=0;this.report(f,p,floor,s,c);}
  if(this.gliding>0)return;
  // They come down one after the other from where they hang, the leading foot first: each on the beat that is left of its step.
  this.phase=(duty+(1-duty)*.35-this.homes[0].phase+2)%1;const whole=(1-duty)/Math.max(.1,this.walk.cadence(this.speed));
  for(let i=0;i<this.tracks.length;i++){const f=this.tracks[i],at=(this.phase+this.homes[i].phase)%1;f.fx=f.wx;f.fz=f.wz;f.fy=f.gy;f.left=f.pitch;f.off=back;f.lead=0;f.swing=0;f.time=Math.max(.06,at>=duty?(1-at)/(1-duty)*whole:whole);f.armed=false;}
 }
 /** A wave tied to the steps: `times` 1 follows one leg, 2 rises on every step. */
 wave(times=1,shift=0){return Math.sin((this.phase*times+shift)*TAU)*this.moving;}
}
/** Height of the ground for a foot whose owner stands at `floor`. More than half a metre up or down is a wall or a drop, not ground for this foot. */
const rise=(x:number,z:number,floor:number,ground?:Ground)=>{if(!ground)return floor;const h=ground(x,z);return Math.abs(h-floor)<.5?h:floor;};
