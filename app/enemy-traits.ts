import {SPRINT_SPEED} from './movement.ts';
export const EXTRA_ENEMY_PROFILES={
 hotelStaff:{sight:24,nearSight:2,cone:.48,chase:2.3,patrol:1.05,hearing:46},
 hotelGuest:{sight:19,nearSight:2,cone:.42,chase:2.05,patrol:.85,hearing:34},
 parallax:{sight:72,nearSight:4,cone:-.15,chase:8.7,patrol:3.3,hearing:170},
 crusher:{sight:60,nearSight:4,cone:.05,chase:8.9,patrol:3.4,hearing:155},
 mire:{sight:60,nearSight:3,cone:-.35,chase:7.4,patrol:2.7,hearing:35},
 warden:{sight:12,nearSight:2,cone:.55,chase:7.2,patrol:2.8,hearing:185},
 fox:{sight:38,nearSight:3.5,cone:.1,chase:8.2,patrol:3.4,hearing:84},
 pilgrim:{sight:32,nearSight:4,cone:.15,chase:8.8,patrol:3.1,hearing:102},
 errorWatch:{sight:76,nearSight:2.5,cone:.20,chase:8.4,patrol:2.9,hearing:32},
 errorWeep:{sight:18,nearSight:2,cone:.35,chase:8.9,patrol:3.1,hearing:205},
 hatred:{sight:1e6,nearSight:1e6,cone:-1,chase:8.7,patrol:8.7,hearing:1e6},
 wrath:{sight:1e6,nearSight:1e6,cone:-1,chase:16.2,patrol:3.2,hearing:1e6},
} as const;
export type FinaleKind='hatred'|'wrath';
export const isFinale=(kind:string):kind is FinaleKind=>kind==='hatred'||kind==='wrath';
export const ENEMY_NAMES={hotelStaff:'夜勤の係員',hotelGuest:'帰らない宿泊者',parallax:'継ぎ目を渡る者',crusher:'圧壊',mire:'泥這い',warden:'鐘守',fox:'狐面の影',pilgrim:'枯枝の巡礼',errorWatch:'逆面',errorWeep:'哭面',hatred:'憎悪',wrath:'憤怒'} as const;
export const FINALE_BALANCE={
 hatred:{startSpeed:8.7,maximumSpeed:11.4,pressureSeconds:18,predictionSeconds:.8,predictionMetres:5,replan:.18,doorDelay:.18},
 wrath:{windupSeconds:.7,rushSeconds:1.35,recoverySeconds:1,windupSpeed:1.1,rushSpeed:16.2,recoverySpeed:5.4,replan:.16,doorDelay:.12},
} as const;
export function hatredPressure(time:number){return Math.max(0,Math.min(1,time/FINALE_BALANCE.hatred.pressureSeconds));}
/** This active-chase clock is shared by movement and the visible boss telegraph. */
export function finalePhase(kind:string,time:number):'pressure'|'windup'|'rush'|'recover'{
 if(kind!=='wrath')return 'pressure';
 const b=FINALE_BALANCE.wrath,phase=(Math.max(0,time)+1e-9)%(b.windupSeconds+b.rushSeconds+b.recoverySeconds);
 return phase<b.windupSeconds?'windup':phase<b.windupSeconds+b.rushSeconds?'rush':'recover';
}
/** Finale difficulty has a fixed ceiling, without red-area or pressure multipliers. */
export function finaleSpeed(kind:FinaleKind,time:number,difficulty=1){
 const h=FINALE_BALANCE.hatred,w=FINALE_BALANCE.wrath,phase=finalePhase(kind,time);
 const speed=kind==='hatred'?h.startSpeed+(h.maximumSpeed-h.startSpeed)*hatredPressure(time):phase==='windup'?w.windupSpeed:phase==='rush'?w.rushSpeed:w.recoverySpeed;
 return speed*Math.max(.85,Math.min(1.2,difficulty));
}
/** The fastest the final pursuer ever moves: hatred at full pressure, wrath mid-rush. */
export function finalePeakSpeed(kind:FinaleKind,difficulty=1){const d=Math.max(.85,Math.min(1.2,difficulty));return (kind==='hatred'?FINALE_BALANCE.hatred.maximumSpeed:FINALE_BALANCE.wrath.rushSpeed)*d;}
/** Inside the altar ring the pursuer's peak stays below a sprinting visitor. Hatred never pauses
 * for breath as wrath does, so the ring has to hold it back harder for the same chance. */
const RING:Readonly<Record<FinaleKind,number>>={hatred:.45,wrath:.6};
export const ringScale=(kind:FinaleKind,difficulty=1)=>Math.min(RING[kind],.97*SPRINT_SPEED/finalePeakSpeed(kind,difficulty));
/** In the hotel the visitor runs with .48 of his pace (run-body.ts); the last pursuer keeps a little more of its own, or nobody there would ever
 * hear it gain. */
export const HUMAN_PACE=.52;
/** Seconds a flash holds a finale pursuer; and its haste while the visitor stands in the ring and it is still farther from the altar than this. */
export const FINALE_STUN=4,RITE_CALL=1.6,RITE_CALL_BEYOND=20;
/** Hatred counts as near within `close` metres, or in clear line within `sight`. */
export const HATRED_CLOCK={cruise:6,close:14,sight:40,gather:2,hold:1.5,fade:1.5} as const;
export const hatredNear=(distance:number,clear:boolean)=>distance<HATRED_CLOCK.close||clear&&distance<HATRED_CLOCK.sight;
/** 憎悪's pressure lives on closeness: it cruises just above a sprint until it has you near, and loses its
 * breath again once you have really broken the line. A clock that only ever rises ends every finale the same way. */
export function stepHatredClock(time:number,near:boolean,unseenFor:number,dt:number):number{
 const c=HATRED_CLOCK,top=FINALE_BALANCE.hatred.pressureSeconds,clock=Number.isFinite(time)?Math.max(0,Math.min(top,time)):0;
 if(!Number.isFinite(dt)||dt<=0)return clock;
 if(near)return Math.min(top,clock+dt);
 if(clock<c.cruise)return Math.min(c.cruise,clock+c.gather*dt);
 // Only the part of the step after the grace counts, so the clock does not depend on the frame rate.
 return Math.max(c.cruise,clock-c.fade*(unseenFor>c.hold?Math.min(dt,unseenFor-c.hold):0));
}
/** Integrate phase boundaries, so a frame ending at rush onset cannot steal
 * movement from the advertised windup or shorten the recovery interval. */
export function finaleDistance(kind:FinaleKind,time:number,dt:number,difficulty=1){
 const integral=(elapsed:number)=>{
  const t=Math.max(0,elapsed);
  if(kind==='hatred'){
   const b=FINALE_BALANCE.hatred,ramp=Math.min(t,b.pressureSeconds),gain=b.maximumSpeed-b.startSpeed;
   return b.startSpeed*t+gain*ramp*ramp/(2*b.pressureSeconds)+gain*Math.max(0,t-b.pressureSeconds);
  }
  const b=FINALE_BALANCE.wrath,cycle=b.windupSeconds+b.rushSeconds+b.recoverySeconds,cycles=Math.floor(t/cycle),phase=t-cycles*cycle;
  return cycles*(b.windupSeconds*b.windupSpeed+b.rushSeconds*b.rushSpeed+b.recoverySeconds*b.recoverySpeed)
   +Math.min(phase,b.windupSeconds)*b.windupSpeed
   +Math.max(0,Math.min(phase-b.windupSeconds,b.rushSeconds))*b.rushSpeed
   +Math.max(0,phase-b.windupSeconds-b.rushSeconds)*b.recoverySpeed;
 };
 return Math.max(0,integral(time+Math.max(0,dt))-integral(time))*Math.max(.85,Math.min(1.2,difficulty));
}
/** A short lead, never a navigation shortcut. The caller validates it against walls. */
export function hatredIntercept(player:{x:number;z:number},velocity:{x:number;z:number},time:number,distance:number){
 const b=FINALE_BALANCE.hatred,horizon=Math.min(.4+(b.predictionSeconds-.4)*hatredPressure(time),Math.max(0,distance-2)/11.4);
 const speed=Math.hypot(velocity.x,velocity.z),scale=Math.min(horizon,b.predictionMetres/Math.max(speed,.001));
 return {x:player.x+velocity.x*scale,z:player.z+velocity.z*scale};
}
export function rushPhase(time:number){const phase=Math.max(0,time)%3.6;return phase<.65?'windup':phase<1.75?'rush':'recover';}
export function traitSpeed(kind:string,chasing:boolean,time:number,base:number){
 if(kind==='crusher'&&chasing){const phase=Math.max(0,time)%5.2;return phase<1.3?.8:phase<2.5?12.4:3.0;}
 if(isFinale(kind))return finaleSpeed(kind,time);
 if((kind!=='pilgrim'&&kind!=='errorWeep')||!chasing)return base;
 return rushPhase(time)==='windup'?.6:rushPhase(time)==='rush'?Math.min(8.9,base):3.2;
}
