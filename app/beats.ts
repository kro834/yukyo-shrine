import {DIR,key,stairSide,type At,type CorridorPlan,type Dir,type PlanCell} from './corridor-plans.ts';
import type {Relief} from './relief.ts';
/** 立ち姿: one place per landmark where a mask may be seen without being met. Geometry only; who goes there, and whether, is decided by the enemies. */
export type BeatKind='rim'|'level'|'landing'|'above'|'pillar';
export type Beat={building:number;kind:BeatKind;/** From here the figure is in full view. */watch:At;/** Here it stands, twelve metres away or more. */stand:At;/** One step to here and it is out of sight. */leave:At;metres:number};
export const BEAT:Readonly<Record<string,BeatKind>>={nakaniwa:'rim',soro:'level',hashigakari:'landing',noboriro:'above',ohiroma:'pillar'},BEAT_REACH={near:12,far:30} as const;
const EYE=1.68,FACE=1.9;
/** Can a person in one cell see a person in another: straight over rails and water, never through a wall, a lattice, a door or the ground. */
export function planSight(plan:CorridorPlan,relief?:Pick<Relief,'blocked'>){
 const garden=new Set(plan.gardens.flatMap(g=>g.cells.map(([x,z])=>key(x,z)))),rail=new Set(plan.edges.filter(e=>e.bay==='rail').map(e=>key(e.x,e.z)+'|'+e.dir)),way=(x:number,z:number)=>{const c=plan.grid.get(key(x,z));return !!c&&c.section!=='room';};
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
/** One building at a question, so that the search fits between two frames of the loading screen. */
export function createBeats(plan:CorridorPlan,relief:Pick<Relief,'blocked'|'lift'>):(building:number)=>Beat|null{
 const sees=planSight(plan,relief),green=new Uint8Array(128*128),walk=(x:number,z:number)=>{const c=plan.grid.get(key(x,z));return !!c&&c.section!=='room'&&!stairSide(x,z);};
 for(const g of plan.gardens)for(const [x,z] of g.cells)green[(x+64)*128+z+64]=1;
 return index=>{const b=plan.buildings[index],kind=BEAT[b.form];if(!kind)return null;
  const cells=plan.cells.filter(c=>c.building===b.index&&c.section!=='room'&&(kind==='landing'||c.section!=='bridge'||c.kind===b.kind)&&walk(c.x,c.z)&&Math.abs(c.x-b.cx)<=8&&Math.abs(c.z-b.cz)<=8);let best:{score:number;beat:Beat}|null=null;
  /** How well a pair tells the story of the place; 0 is no pair at all. */
  const value=(w:PlanCell,s:PlanCell,m:number)=>{
   const ax=Math.abs(w.x-s.x),az=Math.abs(w.z-s.z);
   if(kind==='above'){const up=relief.lift(s.x*4,s.z*4)-relief.lift(w.x*4,w.z*4);return up<.5&&plan.gardens.length?0:1+up*2-Math.abs(m-20)/20;}
   if(kind==='pillar')return w.section==='hall'&&s.section==='hall'?1+m/10+(ax&&az?1:0):0;
   if(kind==='landing')return (w.section==='bridge')===(s.section==='bridge')?0:1+m/20-(ax&&az?.5:0);
   // Over the garden, and for 双廊 a little ahead or behind, as if it kept pace.
   let over=0;const n=Math.max(ax,az);for(let i=1;i<n;i++)over+=green[(Math.round(w.x+(s.x-w.x)*i/n)+64)*128+Math.round(w.z+(s.z-w.z)*i/n)+64];if(!over)return 0;return kind==='level'?(s.section==='bridge'?0:1+over/4-Math.abs(m-15)/10):1+over-(ax&&az?1:0);};
  for(const w of cells)for(const s of cells){const m=Math.hypot(w.x-s.x,w.z-s.z)*4;if(m<BEAT_REACH.near||m>BEAT_REACH.far)continue;const score=value(w,s,m);if(score<=0||best&&score<=best.score)continue;const from=[w.x,w.z] as const,to=[s.x,s.z] as const;if(!sees(from,to))continue;
   const out=DIR.map(([a,c])=>[s.x+a,s.z+c] as const).find(([x,z])=>walk(x,z)&&!sees(from,[x,z]));if(!out)continue;best={score,beat:{building:b.index,kind,watch:from,stand:to,leave:out,metres:Math.round(m*10)/10}};}
  return (best as {beat:Beat}|null)?.beat??null;};
}
export const planBeats=(plan:CorridorPlan,relief:Pick<Relief,'blocked'|'lift'>):Beat[]=>{const of=createBeats(plan,relief);return plan.buildings.flatMap(b=>of(b.index)??[]);};
