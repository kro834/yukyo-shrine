import {atOnce} from './build-progress.ts';
import {DIR,type Garden,type GardenBack,type GardenEdge} from './corridor-plans.ts';
import type {Cell,DoorSpec as Door,Room,Wall} from './shrine-layout.ts';
/** Walls, doors and linings around a layout, in linear time; a layout without sections and gardens gets what it always got. */
export type Box={minX:number;maxX:number;minZ:number;maxZ:number;minY?:number;maxY?:number};
export type Narrow={x:number;z:number;alongX:boolean;/** Underside of its ceiling. */h:number};
/** Rail towards a garden: boarded to the floor, so a crouching body disappears behind it. */
export const RAIL={height:1.1,half:.18} as const;
/** Top of the low bank between a moat and lowered land: no obstacle to anything. */
export const DYKE=.1;
const LINED=new Set(['passage','hall','stone','yokocho']);
/** Which cells get the inner lining that leaves 2.72 m. Layouts without sections keep today's rule. */
const lined=(c:Cell)=>c.section?c.kind!=='cave'&&c.kind!=='field'&&(c.section==='lane'||c.section==='low'&&LINED.has(c.kind)):c.kind==='passage'||c.kind==='yokocho';
const cell=(x:number,z:number)=>(x+64)*128+z+64,/** An edge between two cells, by its middle in half cells. */edge=(x:number,z:number,dx:number,dz:number)=>(2*x+dx+128)*256+2*z+dz+128;
/** Cells between two frames. */
const ROW=400;
type Envelope={walls:Wall[];doors:Door[];obstacles:Box[];narrows:Narrow[];/** Far sides of the gardens. */backs:Wall[]};
/** All of it at once. */
export const encloseLayout=(...ask:Parameters<typeof raiseEnvelope>):Envelope=>atOnce(raiseEnvelope(...ask));
/** A few hundred cells at a time: every `yield` is a point where the browser may draw a frame. */
export function* raiseEnvelope(grid:ReadonlyMap<string,Cell>,rooms:readonly Room[],paddies:readonly {x1:number;x2:number;z1:number;z2:number}[]=[],openFields=false,garden?:{gardens:readonly Garden[];edges:readonly GardenEdge[];backs:readonly GardenBack[]},
 /** False between two neighbouring cells that somebody else keeps apart (a building of `adopt`): no way leads across, and no wall is made here either, because he brings his own. */joined?:(ax:number,az:number,bx:number,bz:number)=>boolean):Generator<void,Envelope>{
 let done=0;
 const walls:Wall[]=[],obstacles:Box[]=[],present=new Uint8Array(128*128),taken=new Uint8Array(1<<16),bays=new Map<number,GardenEdge>(),behind=new Int16Array(128*128).fill(-1),has=(x:number,z:number)=>present[cell(x,z)]===1,way=(x:number,z:number,dx:number,dz:number)=>has(x+dx,z+dz)&&(!joined||joined(x,z,x+dx,z+dz));
 for(const c of grid.values())present[cell(c.x,c.z)]=1;
 for(const e of garden?.edges??[])bays.set(edge(e.x,e.z,DIR[e.dir][0],DIR[e.dir][1]),e);for(const g of garden?.gardens??[])for(const [x,z] of g.cells)behind[cell(x,z)]=g.id;
 const solid=(x:number,z:number,alongX:boolean,maxY?:number)=>obstacles.push({minX:x-(alongX?2:RAIL.half),maxX:x+(alongX?2:RAIL.half),minZ:z-(alongX?RAIL.half:2),maxZ:z+(alongX?RAIL.half:2),...maxY===undefined?{}:{maxY}});
 yield;
 // Whoever laid a `structure` cell closes its sides himself.
 for(const c of grid.values()){if(++done%ROW===0)yield;if(c.section!=='structure')for(const [dx,dz] of DIR){
  if(has(c.x+dx,c.z+dz))continue;
  const x=c.x*4+dx*2,z=c.z*4+dz*2,alongX=!!dz,at=edge(c.x,c.z,dx,dz),bay=bays.get(at),paddy=c.kind==='field'&&paddies.some(p=>c.x+dx>=p.x1&&c.x+dx<=p.x2&&c.z+dz>=p.z1&&c.z+dz<=p.z2);
  const h=bay?.bay==='rail'?RAIL.height:paddy?.48:openFields&&c.kind==='field'&&(!c.section||c.section==='land')?1.25:c.h,g=behind[cell(c.x+dx,c.z+dz)];
  walls.push({x,z,alongX,h,insideX:-dx||0,insideZ:-dz||0,kind:c.kind,...bay?{open:bay.bay}:{},...g<0?{}:{garden:g}});taken[at]=1;solid(x,z,alongX,h);
 }}
 yield;
 // One door on every side of a room that meets a corridor, at the middle.
 const openings=new Map<number,Door>();
 for(const r of rooms)for(const [dx,dz] of DIR){
  let best:{x:number;z:number;off:number;at:number}|null=null;
  for(let x=dx>0?r.x2:r.x1;x<=(dx<0?r.x1:r.x2);x++)for(let z=dz>0?r.z2:r.z1;z<=(dz<0?r.z1:r.z2);z++){if(!way(x,z,dx,dz))continue;const off=dx?Math.abs(z-(r.z1+r.z2)/2):Math.abs(x-(r.x1+r.x2)/2);if(!best||off<best.off)best={x:x*4+dx*2,z:z*4+dz*2,off,at:edge(x,z,dx,dz)};}
  if(!best)continue;const old=openings.get(best.at);
  if(old){if(!old.rooms!.includes(r.id))old.rooms!.push(r.id);}else openings.set(best.at,{id:'door-'+best.x+','+best.z,x:best.x,z:best.z,alongX:!!dz,room:r.id,rooms:[r.id]});
 }
 yield;
 for(const r of rooms)for(let x=r.x1;x<=r.x2;x++)for(let z=r.z1;z<=r.z2;z++)for(const [dx,dz] of DIR){
  const nx=x+dx,nz=z+dz;if(nx>=r.x1&&nx<=r.x2&&nz>=r.z1&&nz<=r.z2||!way(x,z,dx,dz))continue;
  const wx=x*4+dx*2,wz=z*4+dz*2,at=edge(x,z,dx,dz);if(taken[at]||openings.has(at))continue;
  walls.push({x:wx,z:wz,alongX:!!dz,h:r.h,insideX:-dx||0,insideZ:-dz||0,twoSided:true});taken[at]=1;solid(wx,wz,!!dz);
 }
 yield;const narrows:Narrow[]=[];
 for(const c of grid.values()){
  if(!lined(c))continue;const e=way(c.x,c.z,1,0),w=way(c.x,c.z,-1,0),s=way(c.x,c.z,0,1),n=way(c.x,c.z,0,-1);if(!(e&&w&&!s&&!n||s&&n&&!e&&!w))continue;
  const x=c.x*4,z=c.z*4;narrows.push({x,z,alongX:e,h:c.section?Math.min(3,c.h):3});
  for(const sign of [-1,1])obstacles.push(e?{minX:x-2,maxX:x+2,minZ:z+sign*1.68-.32,maxZ:z+sign*1.68+.32}:{minX:x+sign*1.68-.32,maxX:x+sign*1.68+.32,minZ:z-2,maxZ:z+2});
 }
 // The far sides of the gardens: walls to the eye, to lamps and to a thrown bell. Neighbouring bays make one box.
 yield;const backs:Wall[]=[],lines=new Map<string,number[]>();
 for(const b of garden?.backs??[]){const [dx,dz]=DIR[b.dir],x=b.x*4+dx*2,z=b.z*4+dz*2,alongX=!!dz;backs.push({x,z,alongX,h:b.dyke?DYKE:3,insideX:-dx||0,insideZ:-dz||0,garden:b.garden,...b.dyke?{open:'rail' as const}:{}});if(b.dyke)continue;const k=(alongX?'x':'z')+(alongX?z:x);let l=lines.get(k);if(!l)lines.set(k,l=[]);l.push(alongX?x:z);}
 for(const [k,l] of lines){const alongX=k[0]==='x',c=+k.slice(1),v=[...new Set(l)].sort((a,b)=>a-b);for(let i=0;i<v.length;i++){const a=v[i]-2;while(v[i+1]===v[i]+4)i++;const b=v[i]+2;obstacles.push(alongX?{minX:a,maxX:b,minZ:c-RAIL.half,maxZ:c+RAIL.half}:{minX:c-RAIL.half,maxX:c+RAIL.half,minZ:a,maxZ:b});}}
 return {walls,doors:[...openings.values()],obstacles,narrows,backs};
}
