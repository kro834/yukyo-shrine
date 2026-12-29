import {atOnce} from './build-progress.ts';
import {DIR,band,type At,type CorridorPlan,type PlanCell} from './corridor-plans.ts';
import type {Relief} from './relief.ts';
import type {Placed} from './structures/types.ts';
/** What the night reaches: moonlight over water and boards, and the rail from which one looks at something in a garden. */
const SPAN=128,EDGE=46,at=(x:number,z:number)=>(x+64)*SPAN+z+64,STEP=[SPAN,-SPAN,1,-1] as const;
/** Where masks stop when something falls into a garden: the nearest cell behind an open rail of the same garden. The open
 * country of 外縁 has only a low fence: where it borders on the garden its cells count as well. Any cell of it does for lowered
 * land, and for a garden without either. Null everywhere else. */
export function railNear(plan:Pick<CorridorPlan,'gardens'|'edges'>&Partial<Pick<CorridorPlan,'lowered'|'cells'>>,x:number,z:number):At|null{
 const cx=Math.round(x/4),cz=Math.round(z/4),garden=plan.gardens.find(g=>g.cells.some(([u,v])=>u===cx&&v===cz));if(!garden&&!plan.lowered?.some(c=>c.x===cx&&c.z===cz))return null;
 let best:At|null=null,least=Infinity;const near=(u:number,v:number)=>{const d=Math.hypot(u*4-x,v*4-z);if(d<least){least=d;best=[u,v];}};
 if(garden)for(const e of plan.edges)if(e.garden===garden.id&&e.bay==='rail')near(e.x,e.z);
 if(!plan.lowered?.length)return best;
 const beside=(c:PlanCell)=>!!garden?.cells.some(([u,v])=>Math.abs(u-c.x)+Math.abs(v-c.z)===1),land=(plan.cells??[]).filter(c=>c.section==='land');
 for(const c of land)if(beside(c))near(c.x,c.z);if(!best)for(const c of land)near(c.x,c.z);return best;
}
/** `x`,`y`,`z` point to the moon of open-sky.ts. A garden keeps `sky` of its light in shadow; under a roof the sky alone falls off over one cell from `inner`.
 * `lip` and `eaves` are the height and the reach of the hood over a gallery's rail, `hallLip` and `hallEaves` those of a hall. */
export const NIGHT_LIGHT={x:-.187,y:.438,z:-.879,sky:.45,inner:.35,reach:4,rail:1.1,eaves:.9,lip:2.75,hallEaves:.35,hallLip:4.3,house:4.2,grove:7,lane:4.15,lattice:3,ridge:1.2,deck:9.4} as const;
/** The night over one point. The moon stands over it from `low` to `high`, two heights in metres of the world: below `low` a
 * rail or a roof far off covers it, above `high` the eaves overhead do. `sky` is the share of the open sky, moon aside. */
export type NightAt={low:number;high:number;sky:number};
export type Night={/** Whether the night reaches into this cell at all. */asked(cx:number,cz:number):boolean;/** Nobody walks there: the mass of a house, a grove. */solid(cx:number,cz:number):boolean;read(x:number,z:number,out:NightAt):NightAt;/** Light on the floor there, moon and sky together. */floor(x:number,z:number):number};
/** Heights no point of the world reaches: nothing in the way, and never the moon. */
export const NIGHT_BOUNDS={least:-.6,most:20,indoors:2.9} as const;
/** What the ray needs to know beyond the plan: lanes without a ceiling, walls between two cells, upper decks, towers and halls in the gardens. */
export type NightHouse={open?(cx:number,cz:number):boolean;wall?(cx:number,cz:number,dir:0|1|2|3):boolean;deck?(cx:number,cz:number):boolean;structures?:readonly Pick<Placed,'kind'|'top'|'level'|'cells'>[]};
/** Water, posts and a roof high up: the night comes in from all sides. Every other structure is a house that keeps it out and throws a shadow. */
const AIRY=new Set(['court','taiko','shoro']);
/** How much of the moon and of the whole night reaches a point `y` metres high. */
export const moonAt=(n:NightAt,y:number)=>y>n.low&&y<n.high?1:0;
export const nightShare=(n:NightAt,y:number)=>n.sky>=1?moonAt(n,y)?1:NIGHT_LIGHT.sky:n.sky>0?Math.min(1,n.sky+moonAt(n,y)*(1-NIGHT_LIGHT.inner)):0;
/** One ray per question, from the ground towards the moon, cell by cell. It asks how high one would have to stand to see
 * the moon instead of whether one sees it from the floor, so a single answer holds for boards, walls and whoever walks there. */
export const createNight=(plan:CorridorPlan,relief:Pick<Relief,'lift'|'gardens'>,house:NightHouse={}):Night=>atOnce(raiseNight(plan,relief,house));
/** The same, a few rows of cells at a time. */
export function* raiseNight(plan:CorridorPlan,relief:Pick<Relief,'lift'|'gardens'>,house:NightHouse={}):Generator<void,Night>{
 const L=NIGHT_LIGHT,flat=Math.hypot(L.x,L.z),hx=L.x/flat,hz=L.z/flat,climb=L.y/flat,cells:(PlanCell|undefined)[]=new Array(SPAN*SPAN),top=new Float32Array(SPAN*SPAN).fill(-Infinity),floor=new Float32Array(SPAN*SPAN),bare=new Uint8Array(SPAN*SPAN),rail=new Uint8Array(SPAN*SPAN),lattice=new Uint8Array(SPAN*SPAN),garden=new Int16Array(SPAN*SPAN).fill(-1),body=new Uint8Array(SPAN*SPAN);
 const country=new Set(plan.lowered.map(c=>at(c.x,c.z)));for(const c of plan.cells)cells[at(c.x,c.z)]=c;for(const g of plan.gardens)for(const [x,z] of g.cells)garden[at(x,z)]=g.id;for(const e of plan.edges)(e.bay==='rail'?rail:lattice)[at(e.x,e.z)]|=1<<e.dir;
 let highest:number=L.grove;
 for(let x=-EDGE;x<=EDGE;x++){if(x%16===0)yield;for(let z=-EDGE;z<=EDGE;z++){const i=at(x,z),c=cells[i];floor[i]=relief.lift(x*4,z*4);bare[i]=garden[i]>=0&&plan.gardens[garden[i]].sky||c&&(c.sky||house.open?.(x,z))||country.has(i)&&!house.deck?.(x,z)?1:0;if(bare[i])continue;
  top[i]=garden[i]>=0||house.deck?.(x,z)?L.deck:c?floor[i]+c.h+.24:band(x)&&band(z)?L.grove:L.house;highest=Math.max(highest,top[i]);}}yield;
 for(const s of house.structures??[])if(!AIRY.has(s.kind))for(const c of s.cells){const i=at(c.x,c.z);bare[i]=0;body[i]=1;top[i]=(s.level??0)+s.top;highest=Math.max(highest,top[i]);}
 // The ray runs north and a little west: only two of the four sides are ever crossed.
 const dx=hx>0?0:1,dz=hz>0?2:3,own:NightAt={low:0,high:0,sky:0};
 /** No way out for the ray; what lies on top of the roof still stands in the night, and no beam or lantern below the ceiling does. */
 const shut=(out:NightAt,i:number)=>{out.low=floor[i]+Math.max(NIGHT_BOUNDS.indoors,cells[i]?.h??0);out.high=-Infinity;};
 const ray=(x:number,z:number,out:NightAt)=>{
  let cx=Math.round(x/4),cz=Math.round(z/4),i=at(cx,cz),inside=!bare[i],low=-Infinity,s=0;out.high=Infinity;
  let sx=((cx+(hx>0?.5:-.5))*4-x)/hx,sz=((cz+(hz>0?.5:-.5))*4-z)/hz;
  for(let n=0;n<40;n++){
   const d=sx<sz?dx:dz,u=i+STEP[d],c=cells[i],next=cells[u];s=Math.min(sx,sz);
   if(inside){
    if(next&&!bare[u]){if(house.wall?house.wall(cx,cz,d as 1|3):(c!.section==='room')!==(next.section==='room')){shut(out,i);return;}}
    else{
     if(!(rail[i]>>d&1)||!bare[u]){shut(out,i);return;}
     const hall=c!.section==='hall';low=floor[i]+L.rail-s*climb;out.high=floor[i]+(hall?L.hallLip:L.lip)-(s+(hall?L.hallEaves:L.eaves)/Math.abs(d<2?hx:hz))*climb;inside=false;
    }
   }else{
    // Rails and lattices stand on the floor of the cell they belong to, whichever side the ray comes from.
    const back=d^1,mine=rail[i]>>d&1,theirs=rail[u]>>back&1;if(mine||theirs)low=Math.max(low,(mine?floor[i]:floor[u])+L.rail-s*climb);
    if(lattice[i]>>d&1||lattice[u]>>back&1)low=Math.max(low,(lattice[i]>>d&1?floor[i]:floor[u])+L.lattice-s*climb);
    if(c&&next&&house.wall?.(cx,cz,d as 1|3))low=Math.max(low,floor[i]+L.lane-s*climb);
   }
   if(d===dx)sx+=4/Math.abs(hx);else sz+=4/Math.abs(hz);
   cx+=DIR[d][0];cz+=DIR[d][1];i=u;if(Math.abs(cx)>EDGE||Math.abs(cz)>EDGE)break;
   if(!inside&&!bare[i]){
    // The eaves where the ray comes in, and the ridge over the middle of its way, as far as it crosses the cell at all.
    const run=Math.min(sx,sz)-s;low=Math.max(low,top[i]-s*climb,cells[i]&&!body[i]?top[i]+L.ridge*Math.min(1,run/3)-(s+run/2)*climb:-Infinity);
   }
   if(highest+L.ridge-s*climb<=low)break;
  }
  out.low=low;
 };
 const asked=(cx:number,cz:number)=>{const i=at(cx,cz);if(bare[i])return true;const c=cells[i];if(!c||c.section==='room'||!rail[i])return false;for(let d=0;d<4;d++)if(rail[i]>>d&1&&bare[i+STEP[d]])return true;return false;};
 const read=(x:number,z:number,out:NightAt)=>{
  const cx=Math.round(x/4),cz=Math.round(z/4),i=at(cx,cz);if(!asked(cx,cz)){out.low=body[i]||garden[i]>=0||house.deck?.(cx,cz)?Infinity:floor[i]+Math.max(NIGHT_BOUNDS.indoors,cells[i]?.h??0);out.high=-Infinity;out.sky=0;return out;}ray(x,z,out);if(bare[i]){out.sky=1;return out;}
  let v=0;for(let d=0;d<4;d++){if(!(rail[i]>>d&1)||!bare[i+STEP[d]])continue;const off=2-(d<2?(x-cx*4)*DIR[d][0]:(z-cz*4)*DIR[d][1]);v=Math.max(v,L.inner*(1-Math.min(1,off/L.reach))**2);}
  out.sky=v;return out;
 };
 return {asked,solid(cx,cz){const i=at(cx,cz);return !cells[i]&&garden[i]<0;},read,floor(x,z){return nightShare(read(x,z,own),relief.lift(x,z)+.02);}};
}
/** Share of the night's light on the ground at a point in metres, for the alpha of the lamp map: moon and sky together, 0 indoors. */
export function createOpenness(plan:CorridorPlan,relief:Pick<Relief,'lift'|'gardens'>,house?:NightHouse):(x:number,z:number)=>number{return createNight(plan,relief,house).floor;}
