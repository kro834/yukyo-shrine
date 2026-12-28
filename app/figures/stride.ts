/** Footsteps placed in the world. A foot that carries weight stays exactly where it landed while the body moves over it,
 * then swings to where it will be needed next. The timing comes only from how far the being really travelled. */
export type Walk={/** Full left-right cycles per second at a speed in m/s. */cadence:(speed:number)=>number;/** Share of a cycle that each foot spends on the ground. */duty:(speed:number)=>number;lift:(speed:number)=>number;
 /** How far ahead of or behind its home a loaded foot may be. */reach:number;/** Heel rise before leaving, radians. */roll?:number;
 /** Flurry and glide: after this many footfalls the feet stay up, trailing behind, for `glide` seconds while the hands carry the body on. */flurry?:number;glide?:(speed:number)=>number};
export type FootHome={x:number;z:number;/** Offset within the cycle, 0…1. */phase:number};
export type Footfall={x:number;y:number;z:number;/** Positive lifts the heel. */pitch:number;/** 1 while it bears weight. */load:number;/** How much the pelvis has to answer to this foot: 1 on the ground, easing out and in over a step. */bear:number};
type Track=Footfall&{wx:number;wz:number;fx:number;fz:number;swing:number;time:number;armed:boolean;/** Height of the ground under the foot, and under the place it left; `hang` is its height above that in a glide. */gy:number;fy:number;hang:number};
/** Height of the ground at a point, for stairs and slopes; the same measure as the traveller's `floor`. */
export type Ground=(x:number,z:number)=>number;
export type Traveller={position?:{x:number;z:number};floor?:number;facing?:number;brain:{mode:string}};
const TAU=Math.PI*2,smooth=(t:number)=>t*t*(3-2*t);
export const WALK:Walk={cadence:v=>Math.min(2.5,.75+.22*v),duty:v=>Math.max(.32,.62-.045*v),lift:v=>.05+.018*v,reach:.37,roll:.55};

export class Stride{
 /** Position in the cycle, 0…1. */
 phase=0;speed=0;/** 0 standing, 1 walking or running. */moving=0;/** 0 at 3 m/s, 1 at 8 m/s. */run=0;
 /** Travel direction seen from the body: forward and to its left. */
 ahead=1;aside=0;/** Turn rate, radians per second. */turning=0;dt=0;
 readonly feet:Footfall[];private tracks:Track[];private last:{x:number;z:number;floor:number;time:number;facing:number}|null=null;private vx=0;private vz=0;private next=0;
 readonly homes:readonly FootHome[];readonly walk:Walk;/** Size of the figure: its feet are planted in the world but reported in its own measure. */readonly size:number;
 /** Seconds left of a glide, 0 while the feet work. */gliding=0;private falls=0;
 constructor(homes:readonly FootHome[],walk:Walk=WALK,size=1){this.size=size;this.homes=size===1?homes:homes.map(h=>({x:h.x*size,z:h.z*size,phase:h.phase}));this.walk=walk;this.tracks=homes.map(h=>({x:h.x,y:0,z:h.z,pitch:0,load:1,bear:1,wx:0,wz:0,fx:0,fz:0,swing:-1,time:.3,armed:false,gy:0,fy:0,hang:0}));this.feet=this.tracks;}
 private stand(x:number,z:number,floor:number,facing:number,rise:(x:number,z:number)=>number){this.speed=this.moving=this.run=this.vx=this.vz=this.turning=this.gliding=this.falls=0;const s=Math.sin(facing),c=Math.cos(facing),k=1/this.size;this.tracks.forEach((f,i)=>{const h=this.homes[i];f.wx=x+h.x*c+h.z*s;f.wz=z-h.x*s+h.z*c;f.gy=f.fy=rise(f.wx,f.wz);f.swing=-1;f.x=h.x*k;f.z=h.z*k;f.y=(f.gy-floor)*k;f.pitch=0;f.load=f.bear=1;f.armed=false;});}
 /** `time` is the simulation clock in milliseconds; a repeated value is a pause and changes nothing. */
 sample(e:Traveller,time:number,ground?:Ground){
  const p=e.position,old=this.last,floor=e.floor??0,facing=e.facing??0,size=this.size;
  // A step up or down of more than half a metre is a wall or a drop, not ground for this foot.
  const rise=(x:number,z:number)=>{if(!ground)return floor;const h=ground(x,z);return Math.abs(h-floor)<.5?h:floor;};
  if(!p||!Number.isFinite(p.x+p.z+time)){this.last=null;this.dt=0;return;}
  const dt=old?(time-old.time)/1000:0;this.last={x:p.x,z:p.z,floor,time,facing};this.dt=0;
  if(old&&dt===0)return;
  const dx=old?p.x-old.x:0,dz=old?p.z-old.z:0,distance=Math.hypot(dx,dz);
  // A respawn, a lift ride or a long unseen gap starts from a stand instead of a giant step.
  if(!old||dt<0||dt>.3||Math.abs(floor-old.floor)>.5||distance>Math.max(.6,dt*22)){this.phase=0;this.stand(p.x,p.z,floor,facing,rise);return;}
  this.dt=dt;if(e.brain.mode==='stunned')return;
  const k=1-Math.exp(-dt*14);this.vx+=(dx/dt-this.vx)*k;this.vz+=(dz/dt-this.vz)*k;this.speed=Math.hypot(this.vx,this.vz);
  this.turning+=(Math.atan2(Math.sin(facing-old.facing),Math.cos(facing-old.facing))/dt-this.turning)*k;
  const walking=distance/dt>.04;this.moving+=((walking?Math.min(1,this.speed/.7):0)-this.moving)*k;if(this.moving<.002)this.moving=0;this.run+=(Math.max(0,Math.min(1,(this.speed-3)/5))-this.run)*k;
  const s=Math.sin(facing),c=Math.cos(facing);if(this.speed>.1){this.ahead=(this.vx*s+this.vz*c)/this.speed;this.aside=(this.vx*c-this.vz*s)/this.speed;}
  // A foot that has to leave before its time still lands on its own beat, or both legs would end up hopping together.
  const w=this.walk,duty=w.duty(this.speed),reach=w.reach*size,beat=Math.max(w.cadence(this.speed),this.speed*duty/(2*reach));
  if(!ground)for(const f of this.tracks)f.gy=f.fy=floor;
  if(this.gliding>0){this.glide(p,floor,s,c,dt,duty,walking);return;}
  if(walking)this.phase=(this.phase+dt*beat)%1;
  let up=0;for(const f of this.tracks)if(f.swing>=0)up++;
  this.tracks.forEach((f,i)=>{
   const h=this.homes[i],hx=p.x+h.x*c+h.z*s,hz=p.z-h.x*s+h.z*c,at=(this.phase+h.phase)%1;
   if(f.swing<0){
    if(at<duty)f.armed=true;const off=Math.hypot(f.wx-hx,f.wz-hz);
    if(walking?f.armed&&at>=duty||off>reach*1.35:!up&&off>.045&&(this.next===i||Math.hypot(this.tracks[this.next].wx-p.x-this.homes[this.next].x*c-this.homes[this.next].z*s,this.tracks[this.next].wz-p.z+this.homes[this.next].x*s-this.homes[this.next].z*c)<=.045)){f.swing=0;f.fx=f.wx;f.fz=f.wz;f.fy=f.gy;f.time=walking?Math.max(.5*(1-duty),1-at)/beat:.26;f.armed=false;this.next=(i+1)%this.tracks.length;up++;}
   }
   if(f.swing>=0){
    f.swing=Math.min(1,f.swing+dt/f.time);const rest=(1-f.swing)*f.time+(walking?duty/beat*.5:0),q=smooth(f.swing),lift=walking?w.lift(this.speed):.035;
    f.wx=f.fx+(hx+this.vx*rest-f.fx)*q;f.wz=f.fz+(hz+this.vz*rest-f.fz)*q;if(ground)f.gy=f.fy+(rise(hx+this.vx*rest,hz+this.vz*rest)-f.fy)*q;f.y=f.gy-floor+lift*Math.sin(Math.PI*f.swing**.85);f.pitch=(w.roll??0)*this.moving*(f.swing<.45?1-f.swing/.45:-.45*Math.sin((f.swing-.45)/.55*Math.PI));f.load=0;f.bear=smooth(f.swing<.3?1-f.swing/.3:f.swing>.65?(f.swing-.65)/.35:0);
    if(f.swing>=1){f.swing=-1;f.y=f.gy-floor;f.pitch=0;f.load=f.bear=1;if(walking)this.falls++;}
   }else{f.y=f.gy-floor;f.load=f.bear=1;f.pitch=walking?(w.roll??0)*this.moving*smooth(Math.max(0,Math.min(1,(at/duty-.62)/.38))):f.pitch*Math.exp(-dt*12);}
   this.report(f,p,s,c);
  });
  // The last foot of a flurry is down: both are drawn up and the body slides on.
  if(w.flurry&&walking&&this.falls>=w.flurry){this.falls=0;this.gliding=w.glide?.(this.speed)??0;for(const f of this.tracks){f.fx=f.wx-p.x;f.fz=f.wz-p.z;f.hang=0;f.swing=0;}}
 }
 private report(f:Track,p:{x:number;z:number},s:number,c:number){const k=1/this.size,ox=(f.wx-p.x)*k,oz=(f.wz-p.z)*k;f.x=ox*c-oz*s;f.z=ox*s+oz*c;f.y*=k;}
 /** Both feet hang just above the floor and trail; `fx,fz` hold where they were seen from the body when they left. */
 private glide(p:{x:number;z:number},floor:number,s:number,c:number,dt:number,duty:number,walking:boolean){
  this.gliding=walking?Math.max(0,this.gliding-dt):0;const back=.22*this.size,away=this.speed>.1?1/this.speed:0,k=1-Math.exp(-dt*22);
  this.tracks.forEach((f,i)=>{const h=this.homes[i];f.fx+=(h.x*c+h.z*s-this.vx*away*back-f.fx)*k;f.fz+=(-h.x*s+h.z*c-this.vz*away*back-f.fz)*k;f.hang+=(.02*this.size-f.hang)*k;f.wx=p.x+f.fx;f.wz=p.z+f.fz;f.gy+=(floor-f.gy)*k;f.y=f.gy-floor+f.hang;f.pitch+=(.35-f.pitch)*k;f.load=0;f.bear=0;f.swing=0;this.report(f,p,s,c);});
  if(this.gliding>0)return;
  // They come down one after the other from where they hang, the leading foot first.
  this.phase=(duty+(1-duty)*.35-this.homes[0].phase+2)%1;
  this.tracks.forEach((f,i)=>{const at=(this.phase+this.homes[i].phase)%1;f.fx=f.wx;f.fz=f.wz;f.fy=f.gy;f.swing=at>=duty?(at-duty)/(1-duty):.0;f.time=Math.max(.06,(1-duty)/Math.max(.1,this.walk.cadence(this.speed)));f.armed=false;});
 }
 /** A wave tied to the steps: `times` 1 follows one leg, 2 rises on every step. */
 wave(times=1,shift=0){return Math.sin((this.phase*times+shift)*TAU)*this.moving;}
}
