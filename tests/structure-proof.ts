// What placing promises about a whole world, measured on its raised obstacles: used by structures-system.test.ts.
import {RADIUS,type Obstacle} from '../app/movement.ts';
import {combineObstacles,pointHits,segmentHits} from '../app/spatial.ts';
import {cellCode,SPAN} from '../app/structures/shell.ts';
import {DIR} from '../app/structures/plan.ts';
import type {StructurePlan} from '../app/structures/types.ts';

type Grid=ReadonlyMap<string,{x:number;z:number}>;
const STEP=[SPAN,1,-SPAN,-1];
/** The paths of the masks: cell centres a body can stand on, and the straight ways between neighbours. Bit d: a way to side d. */
export function ways(grid:Grid,obstacles:Obstacle[]):Uint8Array{
 const node=new Uint8Array(SPAN*SPAN),out=new Uint8Array(SPAN*SPAN);
 for(const c of grid.values())if(!pointHits(obstacles,c.x*4,c.z*4,RADIUS))node[cellCode(c.x,c.z)]=16;
 for(const c of grid.values()){const i=cellCode(c.x,c.z);if(!node[i])continue;out[i]|=16;for(let d=0;d<2;d++)if(node[i+STEP[d]]&&!segmentHits(obstacles,c.x*4,c.z*4,(c.x+DIR[d][0])*4,(c.z+DIR[d][1])*4)){out[i]|=1<<d;out[i+STEP[d]]|=1<<d+2;}}
 return out;
}
export function reached(g:Uint8Array,from:number){const met=new Uint8Array(g.length),queue=[from];met[from]=1;for(const i of queue)for(let d=0;d<4;d++)if(g[i]>>d&1&&!met[i+STEP[d]]){met[i+STEP[d]]=1;queue.push(i+STEP[d]);}return met;}
const degree=(g:Uint8Array,i:number)=>(g[i]&1)+(g[i]>>1&1)+(g[i]>>2&1)+(g[i]>>3&1);
const name=(i:number)=>((i>>7)-64)+','+((i&127)-64);
/** `before`: the same world without structures; `after`: with them, its obstacles without gates. */
export function prove(plan:StructurePlan,before:{grid:Grid;obstacles:Obstacle[]},after:{grid:Grid;obstacles:Obstacle[]},spawn:number){
 const g0=ways(before.grid,before.obstacles),r0=reached(g0,spawn),states=Math.max(1,...plan.placed.map(p=>p.plan.gates.length)),bad:string[]=[];
 const landing=new Set(plan.placed.filter(p=>p.plan.drop).map(p=>{const q=p.point(...p.plan.drop!.to);return cellCode(Math.round(q.x/4),Math.round(q.z/4));}));
 const edge=new Set(plan.placed.filter(p=>p.plan.drop).map(p=>{const [x,z,d]=p.plan.drop!.edge,q=p.point(x-DIR[d][0]*.5,z-DIR[d][1]*.5);return cellCode(Math.round(q.x/4),Math.round(q.z/4));}));
 for(let s=0;s<states;s++){
  const gates=plan.placed.flatMap(p=>(p.plan.gates[s]??p.plan.gates[0]??[]).map(p.box)),turning=plan.placed.some(p=>p.plan.gates.length>2&&s>1),g=ways(after.grid,combineObstacles(after.obstacles,gates)),r=reached(g,spawn);
  for(let i=0;i<g.length;i++){
   const at=plan.at((i>>7)-64,(i&127)-64),own=at>=0&&after.grid.has(name(i))&&!before.grid.has(name(i));
   if((g0[i]&15&~g[i])&&!own)bad.push('way lost at '+name(i));
   // While the drum turns nobody reaches its middle: the one state that lasts 1.2 s.
   if(own&&!(g[i]&16))bad.push(plan.placed[at].kind+' node blocked '+name(i));
   if(r0[i]&&!r[i])bad.push('cut off '+name(i));
   if(own&&!r[i]&&!turning)bad.push(plan.placed[at].kind+' unreached '+name(i)+' state '+s);
   if(s===0&&own&&plan.placed[at].plan.need>1&&!plan.placed[at].plan.gates.length&&degree(g,i)+(landing.has(i)?1:0)+(edge.has(i)?1:0)<2)bad.push(plan.placed[at].kind+' dead end '+name(i));
   if(s===0&&r0[i]&&degree(g0,i)>1&&degree(g,i)<2)bad.push('new dead end '+name(i));
  }
 }
 return [...new Set(bad)];
}

/** A garden town of straight lanes, for placing without a generator: courts of 5 × 5 round the start, of 8 × 8 elsewhere. */
export function town(){
 const lines=[-39,-30,-21,-12,-3,3,12,21,30,39],on=new Set(lines),grid=new Map<string,{x:number;z:number;h:number;kind:string;section:string}>(),at=(v:number)=>lines.findIndex(l=>l>v);
 for(let x=-39;x<=39;x++)for(let z=-39;z<=39;z++)if(on.has(x)||on.has(z))grid.set(x+','+z,{x,z,h:3,kind:'passage',section:'lane'});
 const inner=(x:number,z:number)=>Math.abs(x)<39&&Math.abs(z)<39&&!on.has(x)&&!on.has(z);
 return {grid,free:inner,garden:(x:number,z:number)=>inner(x,z)?at(x)*20+at(z):-1};
}
/** The plainest envelope: a wall wherever a cell of the grid has no neighbour it is joined with. Structures close their own sides. */
export function enclose(grid:Grid,plan?:StructurePlan):Obstacle[]{
 const out:Obstacle[]=[];
 for(const c of grid.values())if(!plan||plan.at(c.x,c.z)<0)for(const [dx,dz] of DIR){
  if(grid.has((c.x+dx)+','+(c.z+dz))&&(!plan||plan.joined(c.x,c.z,c.x+dx,c.z+dz)))continue;
  const x=c.x*4+dx*2,z=c.z*4+dz*2;out.push({minX:x-(dz?2:.18),maxX:x+(dz?2:.18),minZ:z-(dz?.18:2),maxZ:z+(dz?.18:2)});
 }
 return out;
}
