import {DIR,band,type At,type CorridorPlan,type PlanCell} from './corridor-plans.ts';
import type {Relief} from './relief.ts';
/** What the night reaches: moonlight over water and boards, and the rail from which one looks at something in a garden. */
const SPAN=128,at=(x:number,z:number)=>(x+64)*SPAN+z+64,STEP=[SPAN,-SPAN,1,-1] as const;
/** Where masks stop when something falls into a garden: the nearest cell behind an open rail of the same garden. Null outside the gardens. */
export function railNear(plan:CorridorPlan,x:number,z:number):At|null{
 const cx=Math.round(x/4),cz=Math.round(z/4),garden=plan.gardens.find(g=>g.cells.some(([u,v])=>u===cx&&v===cz));if(!garden)return null;let best:At|null=null,least=Infinity;
 for(const e of plan.edges)if(e.garden===garden.id&&e.bay==='rail'){const d=Math.hypot(e.x*4-x,e.z*4-z);if(d<least){least=d;best=[e.x,e.z];}}return best;
}
/** `x`,`y`,`z` point to the moon of open-sky.ts. A garden keeps `sky` of its light in shadow; under a roof the sky alone falls off over one cell from `inner`. */
export const NIGHT_LIGHT={x:-.187,y:.438,z:-.879,sky:.45,inner:.35,reach:4,rail:1.1,eaves:.9,lip:2.75,house:4.2,grove:7} as const;
/** Share of the night's light on the ground at a point in metres, for the alpha of the lamp map: moon and sky together, 0 indoors.
 * One ray per question, from the floor towards the moon, cell by cell: over rails, under eaves, against roofs and trees. */
export function createOpenness(plan:CorridorPlan,relief:Pick<Relief,'lift'|'gardens'>):(x:number,z:number)=>number{
 const L=NIGHT_LIGHT,flat=Math.hypot(L.x,L.z),hx=L.x/flat,hz=L.z/flat,climb=L.y/flat,cells:(PlanCell|undefined)[]=new Array(SPAN*SPAN),garden=new Int16Array(SPAN*SPAN).fill(-1),top=new Float32Array(SPAN*SPAN).fill(-Infinity),bare=new Uint8Array(SPAN*SPAN),rail=new Uint8Array(SPAN*SPAN);
 for(const c of plan.cells)cells[at(c.x,c.z)]=c;for(const g of plan.gardens)for(const [x,z] of g.cells)garden[at(x,z)]=g.id;for(const e of plan.edges)if(e.bay==='rail')rail[at(e.x,e.z)]|=1<<e.dir;
 for(let x=-46;x<=46;x++)for(let z=-46;z<=46;z++){const i=at(x,z),c=cells[i];bare[i]=garden[i]>=0&&plan.gardens[garden[i]].sky||c?.sky?1:0;if(bare[i])continue;top[i]=c?relief.lift(x*4,z*4)+c.h+.24:garden[i]>=0?Infinity:band(x)&&band(z)?L.grove:L.house;}
 // The ray runs north and a little west: only two of the four sides are ever crossed.
 const dx=hx>0?0:1,dz=hz>0?2:3;
 const lit=(x:number,z:number):boolean=>{let cx=Math.round(x/4),cz=Math.round(z/4),i=at(cx,cz),inside=!bare[i];const y0=relief.lift(x,z)+.02;
  let sx=((cx+(hx>0?.5:-.5))*4-x)/hx,sz=((cz+(hz>0?.5:-.5))*4-z)/hz;
  for(let n=0;n<24;n++){const d=sx<sz?dx:dz,s=Math.min(sx,sz),y=y0+s*climb,c=cells[i];
   // Leaving a walkable cell: above its rail, and under the lip of its roof if it has one.
   if(c&&(inside||bare[i])){const u=i+STEP[d],floor=relief.lift(cx*4,cz*4);if(cells[u]&&(inside?!bare[u]:true)){if(inside&&(y>floor+Math.min(c.h,cells[u]!.h)||(c.section==='room')!==(cells[u]!.section==='room')))return false;}
    else if(!(rail[i]>>d&1)||y<floor+L.rail||inside&&y+L.eaves/Math.abs(d<2?hx:hz)*climb>floor+L.lip)return false;else inside=false;}
   cx+=DIR[d][0];cz+=DIR[d][1];i+=STEP[d];if(Math.abs(cx)>46||Math.abs(cz)>46||y>14)return true;if(!inside&&y<top[i])return false;
   if(d===dx)sx+=4/Math.abs(hx);else sz+=4/Math.abs(hz);}
  return true;};
 return (x,z)=>{const cx=Math.round(x/4),cz=Math.round(z/4),i=at(cx,cz);if(bare[i])return lit(x,z)?1:L.sky;const c=cells[i];if(!c||c.section==='room'||!rail[i])return 0;let v=0;
  for(let d=0;d<4;d++){if(!(rail[i]>>d&1)||!bare[i+STEP[d]])continue;const off=2-(d<2?(x-cx*4)*DIR[d][0]:(z-cz*4)*DIR[d][1]);v=Math.max(v,L.inner*(1-Math.min(1,off/L.reach))**2);}
  return v?Math.min(1,v+(lit(x,z)?1-L.inner:0)):0;};
}
