import {hypot2} from './spatial.ts';
import type {Position} from './movement.ts';
import type {PlayMode} from './play-mode.ts';
/** Metres: from the capture, from every awake home (and what that may fall to), an open line to a home, path to the bundle. */
export const WAKING={capture:24,home:48,relaxed:[36,24],line:110,bundle:[40,160],blue:12} as const;
export type WakingInput={nodes:readonly Position[];capture:Position;homes:readonly Position[];bundle:Position|null;walk:(p:Position)=>number;clear:(a:Position,b:Position)=>boolean;blue:(p:Position)=>boolean;free:(p:Position)=>boolean};
const apart=(a:Position,b:Position)=>hypot2(a.x-b.x,a.z-b.z);
/** Where a captured visitor may wake; the caller draws once from the list. When no point meets every rule they fall
 * away one by one: the bundle's distance, the open line to a home, then 48 → 36 → 24 m, then simply the farthest node. */
export function wakingPoints(i:WakingInput):Position[]{
 const free=new Map<Position,boolean>(),stands=(p:Position)=>{let ok=free.get(p);if(ok===undefined)free.set(p,ok=i.free(p));return ok;};
 const away=i.nodes.filter(p=>apart(p,i.capture)>=WAKING.capture),clearOf=(home:number)=>away.filter(p=>!i.homes.some(h=>apart(p,h)<home));
 const inReach=(p:Position)=>{const d=i.walk(p);return d>=WAKING.bundle[0]&&d<=WAKING.bundle[1];};
 // Room to stand and open lines are the dear questions, so only points that passed the cheap ones are asked.
 const hidden=(p:Position)=>!i.homes.some(h=>apart(p,h)<WAKING.line&&i.clear(p,h)),wide=clearOf(WAKING.home);
 let points=i.bundle?wide.filter(p=>inReach(p)&&stands(p)&&hidden(p)):[];
 if(!points.length)points=wide.filter(p=>stands(p)&&hidden(p));
 if(!points.length)points=wide.filter(stands);
 for(const home of WAKING.relaxed)if(!points.length)points=clearOf(home).filter(stands);
 if(!points.length){
  const pool=i.nodes.some(stands)?i.nodes.filter(stands):i.nodes;
  return [pool.length?pool.reduce((a,b)=>apart(b,i.capture)>apart(a,i.capture)?b:a):{x:i.capture.x,z:i.capture.z}];
 }
 const blue=points.filter(i.blue);
 return blue.length>=WAKING.blue?blue:points;
}
/** 形代: the visitor stands before the altar, facing it (yaw π), as if they had just offered. */
export const dollWaking=(altar:Position):Position=>({x:altar.x,z:altar.z-1.8});
/** Captures in quick succession earn extra calm, silently; nightmare grants none. */
export class CaptureStreak{
 private last:number|null=null;private count=0;
 /** `liveSeconds`: the run's clock at this capture, not the time since the last one. */
 add(liveSeconds:number,mode:PlayMode){
  const at=Number.isFinite(liveSeconds)?liveSeconds:this.last??0,gap=this.last===null?Infinity:at-this.last;
  // A clock that runs backwards belongs to a new run.
  this.count=gap>=0&&gap<=180?this.count+1:0;this.last=at;
  return mode==='nightmare'?0:Math.min(30,this.count*15);
 }
}
