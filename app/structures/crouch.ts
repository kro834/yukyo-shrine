import {RADIUS,WALK_SPEED,type Obstacle,type Position} from '../movement.ts';
import type {Posture} from '../posture.ts';
import {paceAhead} from './lift.ts';
import type {Placed,StructurePlan} from './types.ts';

/** How fast a mask gets on under a floor it does not fit under, m/s, and by how much its figure is drawn lower there. */
export const LOW_MASK_PACE=1.9,LOW_DROP=1.2;
/** Metres beyond the last lintel at which a visitor may straighten up; from which on a mask bows before a lintel, and at which
 * it has to be down, for a hat goes ahead of the feet and a back follows its wish with a delay. Behind one it rises the same way. */
export const LOW_HOLD=.5,LOW_BEND=2.4;
const BENT_BY=.55;

/** Bounds of one crouching place in the world with its clear height. Plain numbers: masks ask in every step. */
type Low={x1:number;z1:number;x2:number;z2:number;clear:number};
const lowRects=(p:Placed):Low[]=>p.plan.zones.filter(z=>z.kind==='low').flatMap(z=>z.rects.map(([minX,minZ,maxX,maxZ])=>{
  const o=p.box({minX,minZ,maxX,maxZ});return {x1:o.minX,z1:o.minZ,x2:o.maxX,z2:o.maxZ,clear:z.value};}));
function within(list:readonly Low[],x:number,z:number,margin:number){
  let clear=0;for(let i=0;i<list.length;i++){const o=list[i];if(x>o.x1-margin&&x<o.x2+margin&&z>o.z1-margin&&z<o.z2+margin&&(!clear||o.clear<clear))clear=o.clear;}
  return clear;
}

/** Clear height over a point, 0 where one can stand. */
export function lowAt(plan:Pick<StructurePlan,'placed'>):(x:number,z:number)=>number{
  const rects=plan.placed.flatMap(lowRects);return (x,z)=>within(rects,x,z,0);
}

/** Bends the visitor's back wherever a standing body does not fit, and gives him back the posture he came with.
 *
 * `posture` is changed only here; while `forced`, the caller asks it to resolve no sprint (a sprint would stand him up)
 * and sends the crouch key to `toggle`. */
export class LowPassage{
  /** The visitor cannot stand here. */
  forced=false;
  /** Clear height over him, 0 in the open. */
  clear=0;
  private wanted=false;private readonly rects:readonly Low[];private readonly gates:readonly Obstacle[];private readonly heights:readonly number[];private readonly posture:Posture;
  constructor(plan:Pick<StructurePlan,'placed'>,posture:Posture){
    this.posture=posture;this.rects=plan.placed.flatMap(lowRects);
    const barred=plan.placed.flatMap(p=>(p.plan.crawl??[]).map(o=>({box:p.box(o),height:p.plan.zones.find(z=>z.kind==='low')?.value??1})));
    this.gates=barred.map(b=>b.box);this.heights=barred.map(b=>b.height);
  }
  /** After every movement, before the eyes are placed. Returns whether he is held down. */
  step(x:number,z:number):boolean{
    // Under the lintel itself a standing body would be stuck in the bar that keeps standing bodies out: exactly the test
    // of `movePlayer`, so whoever only leans against it from outside is left alone.
    this.clear=within(this.rects,x,z,0)||this.barred(x,z)||(this.forced?within(this.rects,x,z,LOW_HOLD):0);
    const on=this.clear>0,{posture}=this;
    if(on){if(!this.forced)this.wanted=posture.crouching;posture.crouching=true;}else if(this.forced)posture.crouching=this.wanted;
    return this.forced=on;
  }
  /** The velocity he is left with: a run begun outside, or a key held down, carries nobody faster than a walk down there. */
  keep(v:Position):Position{const over=this.forced?Math.hypot(v.x,v.z)/WALK_SPEED:0;return over>1?{x:v.x/over,z:v.z/over}:v;}
  /** The crouch key: under a low floor it only says what to do once there is room. `on`: from a key that is held or let go,
   * which cannot tell from the back that is bent anyway what was asked of it last. Returns whether he crouches now. */
  toggle(on?:boolean){
    const now=this.forced?this.wanted:this.posture.crouching,next=on??!now;
    if(this.forced){this.wanted=next;return true;}
    return next===now?now:this.posture.toggle();
  }
  /** A capture or a new night: whoever wakes stands up. Call after `Posture.reset`. */
  reset(){this.forced=this.wanted=false;this.clear=0;}
  private barred(x:number,z:number){
    for(let i=0;i<this.gates.length;i++){const o=this.gates[i];if(x>o.minX-RADIUS&&x<o.maxX+RADIUS&&z>o.minZ-RADIUS&&z<o.maxZ+RADIUS)return this.heights[i];}
    return 0;
  }
}

/** Where along a line through a point, looking both ways, the nearest crouching place begins; 0 inside, Infinity beside it. */
function ahead(o:Low,x:number,z:number,dx:number,dz:number){
  let lo=-Infinity,hi=Infinity;
  if(Math.abs(dx)<1e-6){if(x<=o.x1||x>=o.x2)return Infinity;}else{const a=(o.x1-x)/dx,b=(o.x2-x)/dx;lo=Math.min(a,b);hi=Math.max(a,b);}
  if(Math.abs(dz)<1e-6){if(z<=o.z1||z>=o.z2)return Infinity;}else{const a=(o.z1-z)/dz,b=(o.z2-z)/dz;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));}
  return lo>=hi?Infinity:lo>0?lo:hi<0?-hi:0;
}
/** Two thirds of a metre high as they are: bent and lowered as well, they would crawl under the ground. */
const CRAWLERS:ReadonlySet<string>=new Set(['mire','stalker']);
/** Whoever goes under a lintel as he is: neither lowered nor bent. */
export const crawls=(kind:string):boolean=>CRAWLERS.has(kind);
/** How low a mask is drawn, 0 upright to 1 bent double. It bends before the lintel it is walking at and rises behind the
 * one it has left; walking along the side of such a place it stays upright. `facing` as in the figures: 0 looks to +z. */
export function lowBend(plan:Pick<StructurePlan,'placed'>):(x:number,z:number,facing:number)=>number{
  const rects=plan.placed.flatMap(lowRects);
  return (x,z,facing)=>{
    let near=LOW_BEND;
    for(let i=0;i<rects.length;i++){const o=rects[i];if(x>o.x1-LOW_BEND&&x<o.x2+LOW_BEND&&z>o.z1-LOW_BEND&&z<o.z2+LOW_BEND)near=Math.min(near,ahead(o,x,z,Math.sin(facing),Math.cos(facing)));}
    const t=Math.min(1,(LOW_BEND-near)/(LOW_BEND-BENT_BY));return t*t*(3-2*t);
  };
}
/** Factor on the pace of a mask that is about to go towards (`dx`,`dz`) at `speed` m/s: uphill as slow as anybody, and
 * never faster than on its knees under a floor. */
export function maskPace(plan:Pick<StructurePlan,'placed'>,lift:(x:number,z:number)=>number|null):(at:Position,dx:number,dz:number,speed:number)=>number{
  const low=lowAt(plan);
  return (at,dx,dz,speed)=>{const slope=paceAhead(lift,at.x,at.z,dx,dz);return low(at.x,at.z)&&speed*slope>LOW_MASK_PACE?LOW_MASK_PACE/speed:slope;};
}
