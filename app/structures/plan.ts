import type {Obstacle,Position} from '../movement.ts';
import type {StageId} from '../stage-profile.ts';
import {columns,turned} from './lift.ts';
import type {CellAt,Dir,Edge,Kind,Mouth,Placed,Plan,Shape} from './types.ts';

/** Steps to the neighbour on each side: east, south, west, north. */
export const DIR=[[1,0],[0,1],[-1,0],[0,-1]] as const;
export const SIZE=4;
/** A box about its middle, in metres of the structure. Bodies stop at it up to `maxY`; from 1.1 m on it also stops eyes. */
export const box=(x:number,z:number,w:number,d:number,maxY=3.4):Obstacle=>({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,maxY});
export const flat=(h:number):Shape=>({k:'flat',h}),ramp=(to:Dir,h0:number,h1:number):Shape=>({k:'ramp',to,h0,h1}),winder=(from:Dir,to:Dir,h0:number,h1:number):Shape=>({k:'winder',from,to,h0,h1});
const wall=():Edge=>'wall';
/** A footprint with everything it does not say set to nothing: any turn and mirror image, walls around, level floor. */
export const plan=(p:Partial<Plan>&Pick<Plan,'rows'|'mouths'|'need'>):Plan=>({stub:1,turns:[0,1,2,3,4,5,6,7],shut:[],outer:wall,lifts:{},boxes:[],gates:[],zones:[],gain:0,...p});

/** Mirrored first, then turned by quarters: the one rule by which every plan is laid into the world. */
export function spin(x:number,z:number,turn:number):[x:number,z:number]{
  if(turn>=4)x=-x;
  switch(turn&3){case 1:return [-z,x];case 2:return [-x,-z];case 3:return [z,-x];default:return [x,z];}
}
export const opposite=(d:Dir):Dir=>(d+2&3) as Dir;
export const walked=(mark:string|undefined)=>mark==='o'||mark==='v';

/** Which mouths of the plan meet a lane, by their number in `plan.mouths`, and over how many stepping cells. */
export type Met={mouth:number;stub:number};
export type Standing={stage:StageId;/** World cell of the plan's (0,0). */x:number;z:number;turn:number;index?:number;/** All of them, without stepping cells, when left out. */met?:readonly Met[];way?:number;sector?:number;name?:string;top?:number};
/** A plan laid down somewhere. Placing calls it for the site it has chosen; tests and the studio may call it for a bare floor. */
export function stand(kind:Pick<Kind,'id'|'name'|'top'>,plan:Plan,{stage,x,z,turn,index=0,met=plan.mouths.map((_,mouth)=>({mouth,stub:0})),way=0,sector=-1,name,top}:Standing):Placed{
  const w=columns(plan),h=plan.rows.length,[mx,mz]=spin((w-1)/2,(h-1)/2,turn),centre={x:(x+mx)*SIZE,z:(z+mz)*SIZE};
  const world=(i:number,j:number):[number,number]=>{const [a,b]=spin(i,j,turn);return [x+a,z+b];};
  const point=(u:number,v:number):Position=>{const [a,b]=spin(u,v,turn);return {x:centre.x+a,z:centre.z+b};};
  // The way back is the same quarter turns the other way round, and the mirror last.
  const local=(px:number,pz:number):Position=>{const [a,b]=spin(px-centre.x,pz-centre.z,(4-(turn&3))&3);return {x:turn>=4?-a:a,z:b};};
  const turnBox=(o:Obstacle):Obstacle=>{const p=point(o.minX,o.minZ),q=point(o.maxX,o.maxZ);return {...o,minX:Math.min(p.x,q.x),maxX:Math.max(p.x,q.x),minZ:Math.min(p.z,q.z),maxZ:Math.max(p.z,q.z)};};
  const mouths=met.map(({mouth,stub})=>{const [i,j,d]=plan.mouths[mouth],to=turned(d,turn),cell=world(i,j),[dx,dz]=DIR[to],along=(n:number):CellAt=>[cell[0]+dx*n,cell[1]+dz*n];return {cell,to,stub:Array.from({length:stub},(_,n)=>along(n+1)),lane:along(stub+1)};});
  const floor=floors(plan,met),cells=plan.rows.flatMap((row,j)=>[...row].flatMap((mark,i)=>{if(mark===' ')return [];const [a,b]=world(i,j);return [{x:a,z:b,i,j,floor:floor.has(i+','+j)}];}));
  return {index,kind:kind.id,plan,name:name??kind.name(stage),x,z,turn,centre,cells,mouths,way,sector,top:top??kind.top,point,local,box:turnBox};
}
/** The walked cells that keep two ways out. A cell whose mouth found no lane becomes body: no structure adds a dead end.
 * A drop counts as a way at both of its ends; one with a single mouth in its plan is an alcove by design. */
function floors(plan:Plan,met:readonly Met[]):Set<string>{
  const open=new Set<string>();plan.rows.forEach((row,j)=>[...row].forEach((mark,i)=>{if(walked(mark))open.add(i+','+j);}));
  if(plan.need<2)return open;
  const shut=closed(plan),extra=new Map<string,number>(),count=(k:string)=>extra.set(k,(extra.get(k)??0)+1);
  for(const m of met){const [i,j]=plan.mouths[m.mouth];count(i+','+j);}
  if(plan.drop){const {edge:[x,z,to],to:[u,v]}=plan.drop;count(cellOf(plan,x-DIR[to][0]*.5,z-DIR[to][1]*.5));count(cellOf(plan,u,v));}
  for(let again=true;again;){again=false;for(const k of open){const [i,j]=k.split(',').map(Number);if((extra.get(k)??0)+DIR.filter(([dx,dz])=>{const n=(i+dx)+','+(j+dz);return open.has(n)&&!shut.has(k+'|'+n);}).length<2){open.delete(k);again=true;}}}
  return open;
}
const cellOf=(plan:Plan,u:number,v:number)=>Math.round(u/SIZE+(columns(plan)-1)/2)+','+Math.round(v/SIZE+(plan.rows.length-1)/2);
/** Pairs of neighbours of one structure with something between them, as "i,j|i,j", both ways round. */
export function closed(plan:Plan):Map<string,Edge>{
  const out=new Map<string,Edge>();for(const [a,b,edge] of plan.shut){out.set(a+'|'+b,edge);out.set(b+'|'+a,edge);}return out;
}
/** The mouths of the plan that are open here, in local cells and directions: where a builder leaves the wall away. */
export function openMouths(p:Placed):readonly Mouth[]{
  return p.plan.mouths.filter(([i,j,to])=>{const d=turned(to,p.turn),c=p.cells.find(c=>c.i===i&&c.j===j)!;return p.mouths.some(m=>m.to===d&&m.cell[0]===c.x&&m.cell[1]===c.z);});
}
/** Is the plan's cell walked here? False for body, and for a cell that lost its lane (`Placed.cells[].floor`). */
export const floorAt=(p:Placed,i:number,j:number)=>p.cells.some(c=>c.i===i&&c.j===j&&c.floor);
