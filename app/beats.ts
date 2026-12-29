import {DIR,key,stairSide,type At,type CorridorPlan,type Dir,type PlanCell} from './corridor-plans.ts';
import type {Relief} from './relief.ts';
import type {Position} from './movement.ts';
/** 立ち姿: one place per landmark where a mask may be seen without being met. Geometry only; who goes there, and whether, is decided by the enemies. */
export type BeatKind='rim'|'level'|'landing'|'above'|'pillar';
export type Beat={building:number;kind:BeatKind;/** From here the figure is in full view. */watch:At;/** Here it stands, twelve metres away or more. */stand:At;/** One step to here and it is out of sight. */leave:At;metres:number};
export const BEAT:Readonly<Record<string,BeatKind>>={nakaniwa:'rim',soro:'level',hashigakari:'landing',noboriro:'above',ohiroma:'pillar'},BEAT_REACH={near:12,far:30} as const;
const EYE=1.68,FACE=1.9;
/** Cells between two places of one landmark. */
const APART=2.5;
/** Can a person in one cell see a person in another: straight over rails and water, never through a wall, a lattice, a door or the ground. */
export function planSight(plan:CorridorPlan,relief?:Pick<Relief,'blocked'>){
 const garden=new Set([...plan.gardens.flatMap(g=>g.cells.map(([x,z])=>key(x,z))),...plan.lowered.map(c=>key(c.x,c.z))]),rail=new Set(plan.edges.filter(e=>e.bay==='rail').map(e=>key(e.x,e.z)+'|'+e.dir)),way=(x:number,z:number)=>{const c=plan.grid.get(key(x,z));return !!c&&c.section!=='room';};
 const passes=(x:number,z:number,d:Dir)=>{const u=x+DIR[d][0],v=z+DIR[d][1],a=way(x,z),b=way(u,v);if(a&&b)return true;if(a)return rail.has(key(x,z)+'|'+d);if(b)return rail.has(key(u,v)+'|'+(d^1));return garden.has(key(x,z))&&garden.has(key(u,v));};
 return (a:At,b:At)=>{
  let [x,z]=a;const dx=b[0]-x,dz=b[1]-z,sx=Math.sign(dx),sz=Math.sign(dz),tx=dx?1/Math.abs(dx):Infinity,tz=dz?1/Math.abs(dz):Infinity;let nx=tx/2,nz=tz/2;
  while(x!==b[0]||z!==b[1]){
   // Through a corner only if both ways round it are open.
   if(Math.abs(nx-nz)<1e-9){if(!passes(x,z,sx>0?0:1)||!passes(x,z,sz>0?2:3)||!passes(x+sx,z,sz>0?2:3)||!passes(x,z+sz,sx>0?0:1))return false;x+=sx;z+=sz;nx+=tx;nz+=tz;}
   else if(nx<nz){if(!passes(x,z,sx>0?0:1))return false;x+=sx;nx+=tx;}else{if(!passes(x,z,sz>0?2:3))return false;z+=sz;nz+=tz;}
  }
  return !relief?.blocked(a[0]*4,a[1]*4,EYE,b[0]*4,b[1]*4,FACE);};
}
/** One building at a question. The search is drawn out over many short steps (`search`), because the hardest building costs a whole frame.
 * `joined`: whether one can really walk from one cell to its neighbour. */
export function createBeats(plan:CorridorPlan,relief:Pick<Relief,'blocked'|'lift'>,joined:(ax:number,az:number,bx:number,bz:number)=>boolean=()=>true){
 const sees=planSight(plan,relief),green=new Uint8Array(128*128),walk=(x:number,z:number)=>{const c=plan.grid.get(key(x,z));return !!c&&c.section!=='room'&&!stairSide(x,z);};
 for(const g of plan.gardens)for(const [x,z] of g.cells)green[(x+64)*128+z+64]=1;
 /** Its places, the best first. A figure may stand at any of them, whichever the visitor comes to; no two stand side by side. */
 function* search(index:number,many=1):Generator<void,Beat[]>{const b=plan.buildings[index],kind=BEAT[b.form];if(!kind)return [];
  const cells=plan.cells.filter(c=>c.building===b.index&&c.section!=='room'&&(kind==='landing'||c.section!=='bridge'||c.kind===b.kind)&&walk(c.x,c.z)&&Math.abs(c.x-b.cx)<=8&&Math.abs(c.z-b.cz)<=8),best=new Map<PlanCell,{score:number;beat:Beat}>();let top=0;
  /** How well a pair tells the story of the place; 0 is no pair at all. */
  const value=(w:PlanCell,s:PlanCell,m:number)=>{
   const ax=Math.abs(w.x-s.x),az=Math.abs(w.z-s.z);
   if(kind==='above'){const up=relief.lift(s.x*4,s.z*4)-relief.lift(w.x*4,w.z*4);return up<.5&&plan.gardens.length?0:1+up*2-Math.abs(m-20)/20;}
   if(kind==='pillar')return w.section==='hall'&&s.section==='hall'?1+m/10+(ax&&az?1:0):0;
   if(kind==='landing')return (w.section==='bridge')===(s.section==='bridge')?0:1+m/20-(ax&&az?.5:0);
   // Over the garden, and for 双廊 a little ahead or behind, as if it kept pace.
   let over=0;const n=Math.max(ax,az);for(let i=1;i<n;i++)over+=green[(Math.round(w.x+(s.x-w.x)*i/n)+64)*128+Math.round(w.z+(s.z-w.z)*i/n)+64];if(!over)return 0;return kind==='level'?(s.section==='bridge'?0:1+over/4-Math.abs(m-15)/10):1+over-(ax&&az?1:0);};
  for(const w of cells){yield;for(const s of cells){const m=Math.hypot(w.x-s.x,w.z-s.z)*4;if(m<BEAT_REACH.near||m>BEAT_REACH.far)continue;const score=value(w,s,m);if(score<=0||score<=(many>1?best.get(s)?.score??0:top))continue;const from=[w.x,w.z] as const,to=[s.x,s.z] as const;if(!sees(from,to))continue;
   const out=DIR.map(([a,c])=>[s.x+a,s.z+c] as const).find(([x,z])=>walk(x,z)&&joined(s.x,s.z,x,z)&&!sees(from,[x,z]));if(!out)continue;top=Math.max(top,score);/* Of equals the first to get there. */best.delete(s);best.set(s,{score,beat:{building:b.index,kind,watch:from,stand:to,leave:out,metres:Math.round(m*10)/10}});}}
  const list:Beat[]=[];for(const {beat} of [...best.values()].sort((p,q)=>q.score-p.score))if(list.length<many&&list.every(o=>Math.hypot(o.stand[0]-beat.stand[0],o.stand[1]-beat.stand[1])>=APART))list.push(beat);
  return list;}
 return Object.assign((building:number):Beat|null=>finish(search(building))[0]??null,{search});
}
export const finish=<T>(work:Generator<void,T>):T=>{for(;;){const step=work.next();if(step.done)return step.value;}};
export const planBeats=(plan:CorridorPlan,relief:Pick<Relief,'blocked'|'lift'>):Beat[]=>{const of=createBeats(plan,relief);return plan.buildings.flatMap(b=>of(b.index)??[]);};
/** One number per cell of the ground floor, for fields that are asked in every step. */
export const cellAt=(p:Position)=>(Math.round(p.x/4)+64)*128+Math.round(p.z/4)+64;
/** From one cell to its neighbour, in the order of `DIR`. */
export const HOP=[128,-128,1,-1] as const;
/** The masks' own graph of the ground floor: bit d of a cell says that one can walk from it towards `DIR[d]`. */
export function createLinks(graph:ReadonlyMap<string,readonly string[]>){
 const links=new Uint8Array(128*128),index=(k:string)=>{const comma=k.indexOf(',');return (Number(k.slice(0,comma))+64)*128+Number(k.slice(comma+1))+64;};
 for(const [k,ways] of graph){const i=index(k);for(const to of ways){const d=HOP.indexOf(index(to)-i as 1);if(d>=0)links[i]|=1<<d;}}
 return links;
}
/** Cells of way to the nearest of `sources`, −1 where none leads. */
export function cellsTo(links:Uint8Array,sources:readonly number[]):Int16Array{
 const field=new Int16Array(links.length).fill(-1),queue=[...sources];for(const i of sources)field[i]=0;
 for(const i of queue)for(let d=0;d<4;d++){const to=i+HOP[d];if(links[i]&1<<d&&field[to]<0){field[to]=field[i]+1;queue.push(to);}}
 return field;
}
/** A place as it is played. `view`: cells of way to the nearest spot from which the figure is in clear line, 0 being such a spot. `home`: cells of way to the figure. */
export type Scene={beat:Beat;stand:Position;view:Int16Array;home:Int16Array};
/** Farther than this nobody makes out a figure in the night. */
const VIEW_FAR=34;
/** Whether the plan's promise holds in the finished house, and from where the figure can be seen there. `clear` asks the real walls; null when they hide it from the spot it was meant for. */
export function* raiseScene(beat:Beat,links:Uint8Array,nodes:ReadonlyMap<string,Position>,clear:(from:Position,to:Position)=>boolean):Generator<void,Scene|null>{
 const stand={x:beat.stand[0]*4,z:beat.stand[1]*4},watch={x:beat.watch[0]*4,z:beat.watch[1]*4};if(!nodes.has(key(...beat.stand))||!nodes.has(key(...beat.watch))||!clear(watch,stand))return null;
 const spots:number[]=[];let n=0;for(const p of nodes.values()){if(Math.hypot(p.x-stand.x,p.z-stand.z)>VIEW_FAR)continue;if(!(++n%24))yield;if(clear(p,stand))spots.push(cellAt(p));}
 yield;const view=cellsTo(links,spots);yield;return {beat,stand,view,home:cellsTo(links,[cellAt(stand)])};
}
