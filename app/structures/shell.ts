import type {Obstacle} from '../movement.ts';
import type {SightWall} from '../sightlines.ts';
import type {StageId} from '../stage-profile.ts';
import {closed,DIR,opposite,SIZE} from './plan.ts';
import {turned} from './lift.ts';
import type {CellAt,Dir,Edge,Placed,StructurePlan} from './types.ts';

/** World cells −64…63 as one number, as the corridor plans count them. */
export const SPAN=128,cellCode=(x:number,z:number)=>(x+64)*SPAN+z+64;
export const inSpan=(x:number,z:number)=>x>=-64&&x<64&&z>=-64&&z<64;
/** Half the thickness of anything that closes an edge: the same as the walls of the house. */
const HALF=.18,FLOOR=16,WALL_TOP=3.4,RAIL_TOP=.95;
/** Height of a passage cell without a room above it. */
const STRUCTURE_HEIGHT=3.5;
/** An existing room keeps its own cells, walls and doors: it is dressed, not added. */
export const isRoom=(p:Placed)=>p.kind==='grand';

/** What layout, collision, sight and placing have to know of a set of structures. Pure: no world is asked. */
export function assemble(placed:readonly Placed[],{stage,seed,tris=0}:{stage:StageId;seed:number;tris?:number}):StructurePlan{
  const owner=new Int16Array(SPAN*SPAN),/** Bits 0–3: the sides one can walk through; bit 4: floor of a structure. */open=new Uint8Array(SPAN*SPAN),kept=new Uint8Array(SPAN*SPAN);
  const cells:{x:number;z:number;h:number;structure:number}[]=[],boxes:Obstacle[]=[],walls:SightWall[]=[];
  const lay=(x:number,z:number,structure:number)=>{open[cellCode(x,z)]|=FLOOR;cells.push({x,z,h:STRUCTURE_HEIGHT,structure});};
  const link=([x,z]:CellAt,d:Dir)=>{const [dx,dz]=DIR[d];open[cellCode(x,z)]|=1<<d;open[cellCode(x+dx,z+dz)]|=1<<opposite(d);};
  placed.forEach((p,n)=>{
    for(const c of p.cells){owner[cellCode(c.x,c.z)]=n+1;if(c.floor&&!isRoom(p))lay(c.x,c.z,n);}
    for(const m of p.mouths){link(m.cell,m.to);for(const s of m.stub){owner[cellCode(...s)]=n+1;lay(s[0],s[1],n);link(s,m.to);}}
  });
  const walkable=(x:number,z:number)=>(open[cellCode(x,z)]&FLOOR)!==0;
  const close=(x:number,z:number,d:Dir,edge:Edge)=>{
    const [dx,dz]=DIR[d],alongX=dz!==0,px=x*SIZE+dx*SIZE/2,pz=z*SIZE+dz*SIZE/2,w=alongX?SIZE/2:HALF,h=alongX?HALF:SIZE/2;
    boxes.push({minX:px-w,maxX:px+w,minZ:pz-h,maxZ:pz+h,maxY:edge==='wall'?WALL_TOP:RAIL_TOP});if(edge==='wall')walls.push({x:px,z:pz,alongX});
  };
  placed.forEach((p,n)=>{
    boxes.push(...p.plan.boxes.map(p.box));reserve(p,kept);if(isRoom(p))return;
    const shut=closed(p.plan),at=new Map(p.cells.map(c=>[c.i+','+c.j,c])),sideways=[0,1,2,3] as const,massive=new Map<string,boolean>();
    for(const c of p.cells)if(c.floor)for(const to of sideways){
      const d=turned(to,p.turn),k=(c.i+DIR[to][0])+','+(c.j+DIR[to][1]),next=at.get(k);
      if(next?.floor){
        const edge=shut.get(c.i+','+c.j+'|'+k);if(!edge)link([c.x,c.z],d);else if(to<2)close(c.x,c.z,d,edge);
      }else if(!(open[cellCode(c.x,c.z)]&1<<d)){
        const edge=p.plan.outer(c.i,c.j,to);close(c.x,c.z,d,edge);if(next)massive.set(k,edge==='wall'&&massive.get(k)!==false);
      }
    }
    // A body behind walls stops a mask's eye and a thrown bell as well; water behind a rail does not.
    for(const [k,solid] of massive){const c=at.get(k)!;if(solid)boxes.push({minX:c.x*SIZE-2,maxX:c.x*SIZE+2,minZ:c.z*SIZE-2,maxZ:c.z*SIZE+2,maxY:WALL_TOP});}
    for(const [x,z] of p.mouths.flatMap(m=>m.stub))for(const d of sideways)if(!(open[cellCode(x,z)]&1<<d)){
      const [dx,dz]=DIR[d];
      // Two stepping cells side by side are one landing.
      if(walkable(x+dx,z+dz)&&owner[cellCode(x+dx,z+dz)]===n+1&&p.mouths.some(m=>m.stub.some(s=>s[0]===x+dx&&s[1]===z+dz)))link([x,z],d);else close(x,z,d,'rail');
    }
  });
  return {stage,seed,placed,cells,tris,boxes,walls,
    joined(ax,az,bx,bz){
      if(!inSpan(ax,az)||!inSpan(bx,bz))return true;
      const a=open[cellCode(ax,az)],b=open[cellCode(bx,bz)];if(!((a|b)&FLOOR))return true;
      const d=bx>ax?0:bz>az?1:bx<ax?2:3;return (!(a&FLOOR)||(a&1<<d)!==0)&&(!(b&FLOOR)||(b&1<<(d+2&3))!==0);
    },
    reserved:(x,z)=>inSpan(x,z)&&kept[cellCode(x,z)]===1,
    at:(x,z)=>inSpan(x,z)?owner[cellCode(x,z)]-1:-1};
}
/** Cells where nothing may be laid down, wake or live: crouching cells, water, landings, gates, alcoves and what the plan names. */
function reserve(p:Placed,kept:Uint8Array){
  const covers=(o:Obstacle,x:number,z:number,by:number)=>Math.min(o.maxX,x+2)-Math.max(o.minX,x-2)>by&&Math.min(o.maxZ,z+2)-Math.max(o.minZ,z-2)>by;
  const areas=p.plan.zones.filter(z=>z.kind==='low'||z.kind==='wade'||z.kind==='reserved').flatMap(z=>z.rects.map(([minX,minZ,maxX,maxZ])=>p.box({minX,minZ,maxX,maxZ}))),gates=[...p.plan.gates.flat(),...p.plan.crawl??[]].map(p.box);
  const landing=p.plan.drop&&p.point(p.plan.drop.to[0],p.plan.drop.to[1]);
  for(const c of p.cells){
    const x=c.x*SIZE,z=c.z*SIZE;
    if(p.plan.need===1||p.plan.rows[c.j][c.i]==='v'||landing&&Math.abs(landing.x-x)<=2&&Math.abs(landing.z-z)<=2
      ||areas.some(o=>covers(o,x,z,1.9))||gates.some(o=>covers(o,x,z,.3)))kept[cellCode(c.x,c.z)]=1;
  }
}
