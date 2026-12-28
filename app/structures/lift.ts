import {SPRINT_SPEED} from '../movement.ts';
import type {Dir,Placed,Plan,Rule,RuleContext,Shape,StructureCue,StructurePlan} from './types.ts';

/** Cells are 4 m; every shape speaks of metres from the middle of its cell. */
const SIZE=4,HALF=SIZE/2,QUARTER=Math.PI/2,FLAT:Shape={k:'flat',h:0};
/** Unit steps east, south, west, north. Two tables instead of pairs: this file is asked by every body in every frame. */
const EAST=[1,0,-1,0],SOUTH=[0,1,0,-1];
const share=(t:number)=>t<0?0:t>1?1:t;

/** Drawn height of the floor. `u`,`v`: metres from the middle of the cell; `U`,`W`: from the middle of the footprint, for
 * the shapes that run over several cells. */
export function height(s:Shape,u:number,v:number,U:number,W:number):number{
  if(s.k==='flat')return s.h;
  if(s.k==='ramp')return s.h0+(s.h1-s.h0)*share((u*EAST[s.to]+v*SOUTH[s.to]+HALF)/SIZE);
  if(s.k==='arch'){const t=share(Math.abs(s.axis?W:U)*2/s.length);return s.crest*(1-t*t);}
  if(s.k==='hip')return s.eave+s.pitch*Math.max(0,Math.min(s.half-Math.abs(U-s.cx),s.half-Math.abs(W-s.cz)));
  // A stair winds about the corner its two open sides share: equal angle, equal rise, so both edges are level lines.
  const ax=EAST[s.from],az=SOUTH[s.from],bx=EAST[s.to],bz=SOUTH[s.to],du=u-HALF*(ax+bx),dv=v-HALF*(az+bz);
  return s.h0+(s.h1-s.h0)*share(Math.atan2(-du*ax-dv*az,-du*bx-dv*bz)/QUARTER);
}

export const columns=(plan:Plan)=>plan.rows.reduce((n,row)=>Math.max(n,row.length),0);
/** The shape under one walked cell; null for body, for nothing and outside. */
export function shapeAt(plan:Plan,i:number,j:number):Shape|null{
  const mark=plan.rows[j]?.[i];return mark==='o'||mark==='v'?plan.lifts[i+','+j]??FLAT:null;
}
/** Height in the structure's own metres: what a kind builds its boards on and what its tests walk over. */
export function planLift(plan:Plan):(U:number,W:number)=>number|null{
  const w=columns(plan),h=plan.rows.length,shapes=Array.from({length:w*h},(_,n)=>shapeAt(plan,n%w,Math.floor(n/w)));
  return (U,W)=>{
    const i=Math.round(U/SIZE+(w-1)/2),j=Math.round(W/SIZE+(h-1)/2),s=i>=0&&j>=0&&i<w&&j<h?shapes[j*w+i]:null;
    return s?height(s,U-(i-(w-1)/2)*SIZE,W-(j-(h-1)/2)*SIZE,U,W):null;
  };
}
/** A direction of the plan as the world sees it: mirrored first, then turned. */
export const turned=(to:Dir,turn:number):Dir=>((turn>=4&&!(to&1)?to+2:to)+turn&3) as Dir;

/** One function for floor, camera, figures, items, lamps and flash. Null means "no structure here, ask the ground".
 * Stepping cells answer 0 themselves: the ground under them is the water of the moat, not the planks. */
export function createStructureLift(plan:Pick<StructurePlan,'placed'>):(x:number,z:number)=>number|null{
  type Tile={x:number;z:number;shape:Shape;lot:Lot;midU:number;midW:number};
  const tiles:Tile[]=plan.placed.flatMap(p=>{
    const own=lot(p),midU=(columns(p.plan)-1)/2,midW=(p.plan.rows.length-1)/2,tile=(x:number,z:number,shape:Shape,i=0,j=0):Tile=>({x,z,shape,lot:own,midU:(i-midU)*SIZE,midW:(j-midW)*SIZE});
    // A dressed room stands on the ground the house gave it and answers only where its plan says something of its own.
    const floor=p.cells.flatMap(c=>{const s=c.floor?shapeAt(p.plan,c.i,c.j):null;return s&&(p.kind!=='grand'||s!==FLAT)?[tile(c.x,c.z,s,c.i,c.j)]:[];});
    return [...floor,...p.mouths.flatMap(m=>m.stub.map(([x,z])=>tile(x,z,FLAT)))];
  });
  if(!tiles.length)return ()=>null;
  const x1=Math.min(...tiles.map(t=>t.x)),z1=Math.min(...tiles.map(t=>t.z)),w=Math.max(...tiles.map(t=>t.x))-x1+1,d=Math.max(...tiles.map(t=>t.z))-z1+1,owner=new Int16Array(w*d);
  tiles.forEach((t,n)=>{owner[(t.z-z1)*w+t.x-x1]=n+1;});
  return (x,z)=>{
    const i=Math.round(x/SIZE)-x1,j=Math.round(z/SIZE)-z1;if(!(i>=0&&j>=0&&i<w&&j<d))return null;
    const n=owner[j*w+i]-1;if(n<0)return null;
    const t=tiles[n],s=t.shape;if(s.k==='flat')return s.h;
    const o=t.lot,dx=x-o.x,dz=z-o.z,U=(o.cos*dx+o.sin*dz)*o.flip,W=o.cos*dz-o.sin*dx;
    return height(s,U-t.midU,W-t.midW,U,W);
  };
}
type Lot={x:number;z:number;cos:number;sin:number;flip:1|-1};
const lot=(p:Placed):Lot=>({x:p.centre.x,z:p.centre.z,cos:EAST[p.turn&3],sin:SOUTH[p.turn&3],flip:p.turn>=4?-1:1});

/** How much of his pace a body keeps on a slope, up or down: nothing is lost up to 30 %, 28 % at the steepest stair. */
export function slopePace(rise:number,run:number):number{
  const slope=Math.abs(run)>1e-6?Math.abs(rise/run):0;return slope>.3?1/(1+1.1*(slope-.3)):1;
}
/** Metres a second at which the eyes of a runner may rise or sink; close to the newel of a stair nothing else would hold them. */
const LIFT_PACE=4;
/** Steps of a runner at 144, 45 and 20 pictures a second. The steepest of them counts: a mean over the longest one would
 * let him off the last hand's breadth of a stair at full speed. */
const AHEAD=[.06,.2,.46];
/** Metres behind the feet that still count: the eyes ride a stair out softly, and must not be carried on at a sprint while they do. */
const BEHIND=.3;
function steepest(lift:(x:number,z:number)=>number|null,here:number,x:number,z:number,u:number,v:number):number{
  let slope=0;for(let i=0;i<AHEAD.length;i++){const s=AHEAD[i],there=lift(x+u*s,z+v*s);if(there!==null)slope=Math.max(slope,Math.abs(there-here)/s);}return slope;
}
/** The same for somebody who is about to go towards (`dx`,`dz`), a vector of any length. Ahead, not the step just taken,
 * so that pace and stamina of one step agree. */
export function paceAhead(lift:(x:number,z:number)=>number|null,x:number,z:number,dx:number,dz:number):number{
  const l=Math.hypot(dx,dz);if(l<1e-6)return 1;
  const here=lift(x,z);if(here===null)return 1;const u=dx/l,v=dz/l;
  // A wall turns a step aside, along x or along z alone: on a stair that winds, those ways may be the steeper ones.
  const back=lift(x-u*BEHIND,z-v*BEHIND),slope=Math.max(back===null?0:Math.abs(here-back)/BEHIND,steepest(lift,here,x,z,u,v),Math.abs(u)*steepest(lift,here,x,z,Math.sign(u),0),Math.abs(v)*steepest(lift,here,x,z,0,Math.sign(v)));
  return Math.min(slopePace(slope,1),LIFT_PACE/(SPRINT_SPEED*Math.max(slope,1e-6)));
}

/** Slower than this one is crouching, and a crouched foot is set down without a sound. A guess for a caller who does not
 * say `crouched`: the guests of the hotel stroll at the pace at which others crouch. */
const SOFT=2.2,/** Metres in one step that are no way at all. */STILL=.002;
/** A floor that answers to steps: `cue` once per stride of a visitor on foot, and twice at once on a `loose` spot. */
export function sounding(p:Placed,ctx:Pick<RuleContext,'cue'>&{crouched?:()=>boolean},cue:StructureCue,stride:number,loose:readonly (readonly [u:number,v:number])[]=[]):Rule{
  const lift=planLift(p.plan);let x=NaN,z=NaN,walked=0,on=-1;
  return {state:()=>0,reset(){x=z=NaN;walked=0;on=-1;},step(dt,at,floor){
    const way=Math.hypot(at.x-x,at.z-z);x=at.x;z=at.z;
    // Without a clock there is no pace to guess from: in stopped time only a caller who knows the posture hears steps.
    const afoot=ctx.crouched?!ctx.crouched()&&way>STILL:dt>0&&way>SOFT*dt;
    // Not there yet, set down by a ride, or on the storey above.
    if(!afoot||way>1.5||floor>.5)return null;
    const l=p.local(x,z);if(lift(l.x,l.z)===null){on=-1;return null;}
    let spot=-1;for(let i=0;i<loose.length;i++)if((l.x-loose[i][0])**2+(l.z-loose[i][1])**2<.36)spot=i;
    if(spot>=0&&spot!==on){ctx.cue(cue,at);ctx.cue(cue,at);walked=0;}
    else if((walked+=way)>=stride){walked=0;ctx.cue(cue,at);}
    on=spot;return null;
  }};
}
