import {SPRINT_SPEED,WALK_SPEED,type Position} from './movement.ts';
/** m/s²: enough mass to feel feet under the camera, little enough that a tap is a step on the very first frame. */
export const GAIT={up:56,down:72,dead:.12,full:.94,push:.5,side:.8,back:.55,glide:1.02} as const;
/** Share of the sprint left when the legs are not pointed forward (z < 0 is ahead). */
export function sprintFactor(x:number,z:number){
 if(!x&&!z||!Number.isFinite(x)||!Number.isFinite(z))return 1;
 const a=Math.abs(Math.atan2(x,-z))*180/Math.PI;
 return a<=60?1:a<=100?1-(1-GAIT.side)*(a-60)/40:a<=135?GAIT.side-(GAIT.side-GAIT.back)*(a-100)/35:GAIT.back;
}
/** Raw left stick → move input. A runner pushes far but rarely to the rim, so half way counts as all of it. */
export function moveStick(x:number,y:number,sprint:boolean):{x:number;z:number}{
 const m=Math.hypot(x,y);
 if(!Number.isFinite(m)||m<=GAIT.dead)return {x:0,z:0};
 const k=sprint&&m>=GAIT.push?1:Math.min(1,(m-GAIT.dead)/(GAIT.full-GAIT.dead));
 return {x:x/m*k+0,z:y/m*k+0};
}
/** View-local velocity (x right, z back) → world, for the doors, which know nothing of views. */
export const worldVelocity=(v:{x:number;z:number},heading:number):Position=>({x:Math.cos(heading)*v.x+Math.sin(heading)*v.z,z:-Math.sin(heading)*v.x+Math.cos(heading)*v.z});
/** The body's velocity in m/s. Kept in view space, so that turning carves instead of skating. */
export class Locomotion{
 private vx=0;private vz=0;
 get speed(){return Math.hypot(this.vx,this.vz);}
 /** Input −1…1, z < 0 ahead. Returns the mean velocity of this step in m/s, view-local, and whether the body is asking to run:
  * still true while a sprint glides out, because the feet are still loud, and while an empty runner keeps the button down, because stamina waits for its release. */
 step(x:number,z:number,sprint:boolean,canRun:boolean,dt:number):{x:number;z:number;sprint:boolean}{
  const t=Number.isFinite(dt)?Math.max(0,dt):0,m=Math.hypot(x,z),ok=Number.isFinite(m),k=ok?1/Math.max(1,m):0,run=sprint&&canRun&&ok&&m>.05;
  const cap=run?SPRINT_SPEED*sprintFactor(x,z):WALK_SPEED,tx=ok?x*k*cap:0,tz=ok?z*k*cap:0;
  if(!canRun)this.duck();
  const ox=this.vx,oz=this.vz,dx=tx-ox,dz=tz-oz,gap=Math.hypot(dx,dz);
  // Share of the step spent changing speed; the rest is travelled at the target. This makes 20 and 144 Hz cover the same ground.
  const change=(tx*ox+tz*oz<ox*ox+oz*oz-1e-9?GAIT.down:GAIT.up)*t,u=gap<=1e-9?0:Math.min(1,gap/Math.max(change,1e-12)),part=gap<=1e-9||change>=gap?1:change/gap;
  this.vx=part===1?tx:ox+dx*part;this.vz=part===1?tz:oz+dz*part;
  const mx=(ox+this.vx)/2*u+this.vx*(1-u),mz=(oz+this.vz)/2*u+this.vz*(1-u);
  return {x:mx+0,z:mz+0,sprint:run||canRun&&Math.hypot(mx,mz)>WALK_SPEED*GAIT.glide||sprint&&!canRun};
 }
 /** The heading jumped by `angle` (left positive); the body flies on in the world as before. */
 turnBy(angle:number){if(!Number.isFinite(angle))return;const c=Math.cos(angle),s=Math.sin(angle),x=c*this.vx-s*this.vz;this.vz=s*this.vx+c*this.vz;this.vx=x;}
 /** Crouching and an empty breath cut a run at once: neither may end in a loud slide. */
 duck(){const v=this.speed;if(v>WALK_SPEED){this.vx*=WALK_SPEED/v;this.vz*=WALK_SPEED/v;}}
 reset(){this.vx=this.vz=0;}
}
