import type {Relief} from './relief.ts';
/** How far the eye stands above its flat height: the ground, evened out along the climb so that no kink at the edge of a cell is felt. Looks only along the slope and only over floor, so a rail or a wall beside the visitor never pulls it down.
 * Goes into app/ground-render.ts. `floor` answers whether there is floor at a point given in metres. */
export const EVEN=1.2;
export function eyeLift(relief:Pick<Relief,'lift'>,floor:(x:number,z:number)=>boolean,x:number,z:number):number{
 const here=relief.lift(x,z),bend=(dx:number,dz:number)=>{let sum=0;for(const s of [-1,-.75,-.5,-.25,.25,.5,.75,1]){const a=x+dx*s*EVEN,b=z+dz*s*EVEN;sum+=floor(a,b)?relief.lift(a,b)-here:0;}return sum/8;};
 return here+bend(1,0)+bend(0,1);
}
