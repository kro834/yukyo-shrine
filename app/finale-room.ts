import {DIR,key,type CorridorPlan,type PlanRoom} from './corridor-plans.ts';
import {octant} from './districts.ts';
import type {Placed} from './structures/types.ts';
/** The room of the last run: far enough to be a run, near enough to be won, and with the fewest corners on the way. */
export const FINALE={near:25,far:45,choices:3,turn:4,door:3,/** What a cell of a room costs on the way home. With the price of a corridor half to four fifths of the ways led through other rooms, with this one none, and they are at most 2 % longer. */room:12,/** A cell where one crawls, wades or treads a drum. */slow:5} as const;
/** The cell in front of which a night begins. */
export const START='0,3';
/** What the choice needs to know of a room. */
type Place=Pick<PlanRoom,'x1'|'x2'|'z1'|'z2'>;
/** False between two neighbouring cells that a building of `adopt` keeps apart. */
export type Joined=(ax:number,az:number,bx:number,bz:number)=>boolean;
const SPAN=128,at=(x:number,z:number)=>(x+64)*SPAN+z+64,STEP=[SPAN,-SPAN,1,-1] as const,name=(i:number)=>key((i>>7)-64,(i&127)-64),NEVER=1<<30;
/** Cheapest walk from one cell to every other: one per cell, four per corner, three per door. A state is a cell and the direction in which it was entered. */
export function walk(plan:CorridorPlan,doors:readonly {x:number;z:number;alongX:boolean}[],from:string,joined?:Joined){
 const cells=SPAN*SPAN,place=new Uint8Array(cells),door=new Uint8Array(cells*4),cost=new Int32Array(cells*5).fill(NEVER),back=new Int32Array(cells*5).fill(-1),steps=new Int16Array(cells*5),turns=new Int16Array(cells*5),best=new Int32Array(cells).fill(-1),buckets:number[][]=[];
 for(const c of plan.cells)place[at(c.x,c.z)]=c.section==='room'?2:1;
 for(const d of doors){const [a,b]=d.alongX?[at(d.x/4,(d.z-2)/4),at(d.x/4,(d.z+2)/4)]:[at((d.x-2)/4,d.z/4),at((d.x+2)/4,d.z/4)];door[a*4+(d.alongX?2:0)]=door[b*4+(d.alongX?3:1)]=1;}
 const [x0,z0]=from.split(',').map(Number),start=at(x0,z0)*5;cost[start]=0;buckets[0]=[start];
 for(let c=0;c<buckets.length;c++)for(const s of buckets[c]??[]){if(cost[s]!==c)continue;const i=Math.floor(s/5),came=s%5-1;if(best[i]<0)best[i]=s;
  for(let d=0;d<4;d++){const n=i+STEP[d];if(!place[n]||joined&&!joined((i>>7)-64,(i&127)-64,(n>>7)-64,(n&127)-64))continue;const wall=place[i]!==place[n],through=wall&&door[i*4+d]===1;if(wall&&!through)continue;
   const turn=came>=0&&came!==d,next=c+1+(turn?FINALE.turn:0)+(through?FINALE.door:0),m=n*5+d+1;if(cost[m]<=next)continue;cost[m]=next;back[m]=s;steps[m]=steps[s]+1;turns[m]=turns[s]+ +turn;(buckets[next]??=[]).push(m);}}
 return {to(cell:string){const [x,z]=cell.split(',').map(Number),s=best[at(x,z)];if(s<0)return null;return {cells:steps[s],turns:turns[s],/** Built only for the one that is chosen. */get path(){const path:string[]=[];for(let p=s;p>=0;p=back[p])path.push(name(Math.floor(p/5)));return path.reverse();}};}};
}
export const centre=(r:Place)=>key(Math.floor((r.x1+r.x2)/2),Math.floor((r.z1+r.z2)/2));
/** One number of the night's own stream decides among the straightest; a band that is empty widens on both sides. */
export function chooseAltar<R extends Place>(plan:CorridorPlan,rooms:readonly R[],doors:readonly {x:number;z:number;alongX:boolean}[],roll:number,from=START,joined?:Joined){
 const field=walk(plan,doors,from,joined),all=rooms.flatMap(room=>{const way=field.to(centre(room));return way?[{room,way}]:[];});
 for(let slack=0;;slack+=5){const near=all.filter(v=>v.way.cells>=FINALE.near-slack&&v.way.cells<=FINALE.far+slack);if(near.length<Math.min(FINALE.choices,all.length))continue;
  near.sort((a,b)=>a.way.turns/a.way.cells-b.way.turns/b.way.cells||a.way.cells-b.way.cells);const {room,way}=near[Math.floor(roll*Math.min(FINALE.choices,near.length))];return {room,cells:way.cells,turns:way.turns,path:way.path,choices:near.length,slack};}
}
/** For every cell the next one on the way to the altar: short, and with few corners. Costs fall at every step, so the way always ends. `price` is what it costs to enter a cell, a whole number from 1; `homePrice` knows it for a house. */
export function homeTree(graph:ReadonlyMap<string,readonly string[]>,altarCell:string,turn:number=FINALE.turn,price?:(cell:string)=>number):Map<string,string|null>{
 const out=new Map<string,string|null>();if(!graph.size)return out;
 // The altar may fill its own cell: the walk then ends at the nearest cell one can stand in.
 if(!graph.has(altarCell)){const [ax,az]=altarCell.split(',').map(Number);let near=Infinity,root=altarCell;for(const k of graph.keys()){const [x,z]=k.split(',').map(Number),d=Math.hypot(x-ax,z-az);if(d<near){near=d;root=k;}}altarCell=root;}
 out.set(altarCell,null);const names=[...graph.keys()],number=new Map(names.map((k,i)=>[k,i])),home=number.get(altarCell)!;
 const xs=new Int16Array(names.length),zs=new Int16Array(names.length);names.forEach((k,i)=>{const c=k.indexOf(',');xs[i]=+k.slice(0,c);zs[i]=+k.slice(c+1);});
 const cost=new Int32Array(names.length*5).fill(NEVER),known=new Uint8Array(names.length),links=names.map(k=>graph.get(k)!.map(n=>number.get(n)).filter((n):n is number=>n!==undefined)),toll=price?Int32Array.from(names,price):null,buckets:number[][]=[[home*5]];cost[home*5]=0;known[home]=1;
 // Walked backwards from the altar: a state is a cell and the direction in which one leaves it.
 for(let c=0;c<buckets.length;c++)for(const s of buckets[c]??[]){if(cost[s]!==c)continue;const i=Math.floor(s/5),leave=s%5-1;
  for(const f of links[i]){if(f===home)continue;const d=xs[i]>xs[f]?0:xs[i]<xs[f]?1:zs[i]>zs[f]?2:3,n=c+(toll?toll[i]:1)+(leave>=0&&leave!==d?turn:0),m=f*5+d+1;if(cost[m]<=n)continue;cost[m]=n;(buckets[n]??=[]).push(m);}
  if(leave>=0&&!known[i]){known[i]=1;out.set(names[i],key(xs[i]+DIR[leave][0],zs[i]+DIR[leave][1]));}}
 return out;
}
/** What a cell costs on the way home: nobody is led through a stranger's room, or on hands and knees if there is another way. */
export function homePrice(rooms:readonly Place[],placed:readonly Pick<Placed,'plan'|'box'>[]=[]):(cell:string)=>number{
 const prices=new Map<string,number>();
 for(const p of placed)for(const zone of p.plan.zones)if(zone.kind==='low'||zone.kind==='wade')for(const [minX,minZ,maxX,maxZ] of zone.rects){
  const b=p.box({minX,minZ,maxX,maxZ});for(let x=Math.round(b.minX/4);x<=Math.round(b.maxX/4);x++)for(let z=Math.round(b.minZ/4);z<=Math.round(b.maxZ/4);z++)if(b.minX<x*4+2&&b.maxX>x*4-2&&b.minZ<z*4+2&&b.maxZ>z*4-2)prices.set(key(x,z),FINALE.slow);
 }
 for(const r of rooms)for(let x=r.x1;x<=r.x2;x++)for(let z=r.z1;z<=r.z2;z++)prices.set(key(x,z),FINALE.room);
 return cell=>prices.get(cell)??1;
}
const place=(cell:string)=>{const [x,z]=cell.split(',').map(Number);return {x:x*4,z:z*4};};
/** Which way to walk from a cell, as an octant. A few cells ahead: the very next one would hide a turn just behind the
 * crossing, the altar itself would point through walls. */
export function homeLean(tree:ReadonlyMap<string,string|null>,cell:string,steps=5):number|null{
 let at=cell;for(let i=0;i<steps;i++){const next=tree.get(at);if(!next)break;at=next;}
 return at===cell?null:octant(place(cell),place(at));
}
