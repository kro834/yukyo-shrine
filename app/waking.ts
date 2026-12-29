import {hypot2} from './spatial.ts';
import type {Position} from './movement.ts';
import type {PlayMode} from './play-mode.ts';
/** Metres: from the capture, from every awake home (and what that may fall to), an open line to a home, path to the bundle. */
export const WAKING={capture:24,home:48,relaxed:[36,24],line:110,bundle:[40,160],blue:12} as const;
export type WakingInput={nodes:readonly Position[];capture:Position;homes:readonly Position[];bundle:Position|null;walk:(p:Position)=>number;clear:(a:Position,b:Position)=>boolean;blue:(p:Position)=>boolean;free:(p:Position)=>boolean};
/** The last night knows only one direction. Shares of the way that was still left, in the order of the captures in a row; the last goes on
 * for whoever is caught still more often. A band this wide leaves room for a draw, and nearer than `least` it would be no way any more.
 * `detour`: he comes to beside the way that he would have run, not at the other end of the house as far from the altar. `mask`: those of the house go home for the few seconds until the pursuer is back, and nobody is laid down before their feet. */
export const HOMEWARD={normal:[1,1,.65,.45],hard:[1,1,.75],nightmare:[1],band:.3,least:[36,64],mask:32,detour:24} as const;
export type Homeward={/** metres of path to the altar */walk:(p:Position)=>number;/** what was left of them, the least so far */left:number;/** metres of path from where he was caught; null on another storey */reach:((p:Position)=>number)|null;/** captures in a row, this one included */times:number;mode:PlayMode};
export function homewardBand({left,times,mode}:Pick<Homeward,'left'|'times'|'mode'>):[number,number]{
 const shares=HOMEWARD[mode==='gallery'?'normal':mode],share=shares[Math.min(shares.length,Math.max(1,times))-1],far=Math.max(HOMEWARD.least[1],Number.isFinite(left)?left*share:0);
 return [far>HOMEWARD.least[1]?Math.max(HOMEWARD.least[0],far*(1-HOMEWARD.band)):HOMEWARD.least[0],far];
}
const apart=(a:Position,b:Position)=>hypot2(a.x-b.x,a.z-b.z);
/** Room to stand and open lines are the dear questions: so many points are asked at most before a rule falls. */
export const PROBES=72;
/** One of the list that passes, begun at the drawn place and spread over the whole of it. */
function probe(list:readonly Position[],roll:number,passes:(p:Position)=>boolean):Position|null{
 const n=list.length;if(!n)return null;
 let stride=Math.max(1,Math.round(n*.618));while(gcd(stride,n)>1)stride++;
 for(let k=0,i=Math.min(n-1,Math.max(0,Math.floor(roll*n)));k<Math.min(n,PROBES);k++,i=(i+stride)%n)if(passes(list[i]))return list[i];
 return null;
}
const gcd=(a:number,b:number):number=>b?gcd(b,a%b):a;
/** Where a captured visitor wakes; `roll` is the one number that the night draws for it. When no point meets every rule they fall away one by
 * one: the bundle's distance, the open line to a home, then 48 → 36 → 24 m, then simply the farthest node. In the last night there is
 * `home`, and only the way there counts. */
export function wakingPoint(i:WakingInput&{home?:Homeward|null},roll:number):Position{
 const clearOf=(home:number)=>i.nodes.filter(p=>apart(p,i.capture)>=WAKING.capture&&!i.homes.some(h=>apart(p,h)<home)),stands=i.free;
 if(i.home){
  const [near,far]=homewardBand(i.home),{walk}=i.home,ways=i.nodes.filter(p=>{const d=walk(p);return d>=near&&d<=far;});
  const calm=ways.filter(p=>!i.homes.some(h=>apart(p,h)<HOMEWARD.mask)),{reach}=i.home,whole=walk(i.capture),own=reach&&whole<Infinity?calm.filter(p=>reach(p)+walk(p)<=whole+HOMEWARD.detour):[];
  const at=probe(own.filter(p=>apart(p,i.capture)>=WAKING.capture),roll,stands)??probe(own,roll,stands)??probe(calm,roll,stands)??probe(ways,roll,stands);if(at)return at;
 }
 const hidden=(p:Position)=>stands(p)&&!i.homes.some(h=>apart(p,h)<WAKING.line&&i.clear(p,h)),wide=clearOf(WAKING.home);
 const from=(list:readonly Position[],passes:(p:Position)=>boolean)=>{const blue=list.filter(i.blue);return (blue.length>=WAKING.blue?probe(blue,roll,passes):null)??probe(list,roll,passes);};
 const inReach=(p:Position)=>{const d=i.walk(p);return d>=WAKING.bundle[0]&&d<=WAKING.bundle[1];};
 let at=(i.bundle?from(wide.filter(inReach),hidden):null)??from(wide,hidden)??from(wide,stands);
 for(const home of WAKING.relaxed)at??=from(clearOf(home),stands);
 if(at)return at;
 const pool=i.nodes.some(stands)?i.nodes.filter(stands):i.nodes;
 return pool.length?pool.reduce((a,b)=>apart(b,i.capture)>apart(a,i.capture)?b:a):{x:i.capture.x,z:i.capture.z};
}
/** The same rules as a list of all points that meet them. */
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
