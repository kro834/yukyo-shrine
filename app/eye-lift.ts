import type {Relief} from './relief.ts';
/** Metres of way over which the eye takes up a change of slope on a raised floor. */
export const FOLLOW=.3;
/** Metres in one picture that no stair makes: over the end of a stage, through the air, back on the ground. */
const CLIFF=.6,/** Metres of way in one picture that nobody walks. */AWAY=1.5;
/** The raised floor as the eye rides over it: it follows by the way that is walked, not by the clock, so that a stair feels
 * alike at twenty and at a hundred and forty-four pictures a second and nothing moves under somebody who stands still. It
 * looks at no neighbour, so what lies behind a rail never pulls it. */
export function followFloor(raised:(x:number,z:number)=>number|null){
 let px=NaN,pz=NaN,last=0,lag=0;
 return (x:number,z:number)=>{
  const way=Math.hypot(x-px,z-pz);if(way===0)return last-lag;
  const h=raised(x,z)??0;
  if(!(way<AWAY)||Math.abs(h-last)>CLIFF)lag=0;else{const steady=(h-last)/way*FOLLOW;lag=steady+(lag-steady)*Math.exp(-way/FOLLOW);}
  px=x;pz=z;last=h;return h-lag;
 };
}
/** How far the eye stands above its flat height: the ground, evened out along the climb so that no kink at the edge of a cell is felt. Looks only along the slope and only over floor, so a rail or a wall beside the visitor never pulls it down.
 * Goes into app/ground-render.ts. `floor` answers whether there is floor at a point given in metres. */
export const EVEN=1.2;
export function eyeLift(relief:Pick<Relief,'lift'>,floor:(x:number,z:number)=>boolean,x:number,z:number):number{
 const here=relief.lift(x,z),bend=(dx:number,dz:number)=>{let sum=0;for(const s of [-1,-.75,-.5,-.25,.25,.5,.75,1]){const a=x+dx*s*EVEN,b=z+dz*s*EVEN;sum+=floor(a,b)?relief.lift(a,b)-here:0;}return sum/8;};
 return here+bend(1,0)+bend(0,1);
}
