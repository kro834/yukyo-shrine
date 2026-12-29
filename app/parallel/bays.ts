import {DIR,type Dir} from '../corridor-plans.ts';
import {parallelArea,parallelOpen,type ParallelArea} from '../parallel-world.ts';
import type {Kit} from '../build-kit.ts';
import type {Cell,Wall} from '../shrine-layout.ts';

type Layout=Kit['layout'];
export type Edge='open'|'door'|'wall'|'shared'|'rail'|'void';
/** What the plan says about one cell of the parallel house, before anything is built: which special bay it is, which wall
 * bears it, and what every side of it is made of. Read from the layout and the seed alone, so that walls, linings, ceilings
 * and lamps, which are raised at different times, always speak of the same bay. */
export type Bay={
  area:ParallelArea;/** Number of the special bay, or −1 for a quiet one. */special:number;/** Which of the quiet dresses. */quiet:0|1;
  /** The side that bears the special bay and its lamp; −1 where only the ceiling can. */front:Dir|-1;
  /** Hangs the lamp of its stretch. */lit:boolean;edges:readonly Edge[];
  /** 0 along z, 1 along x, −1 where ways meet or end. */run:0|1|-1;lined:boolean;sloping:boolean;room:boolean;
  /** Where a view ends: that wall stays plain, for something else hangs there. */ends:readonly boolean[];
  /** The same for one stretch of three cells: picks small things. */chance:number};
/** How many special bays an area has. Neighbouring stretches never show the same one. */
export const SPECIALS:Readonly<Record<ParallelArea,number>>={office:5,hotel:5,pool:5,station:4,service:4,home:5,arcade:5,bridge:4,garden:4};
/** What is wrong with a house. Always the same kind of thing, wherever one looks. */
export const FAULTS=['number','turned','hinge'] as const;
export type Fault=typeof FAULTS[number];
const BAY_STREAM=0x2b6d31;
const mod=(a:number,n:number)=>((a%n)+n)%n;
/** An even spread of whole numbers over 0…1, without a stream that somebody else's draw could shift. */
export function chance(seed:number,a:number,b=0){let h=Math.imul(a,73856093)^Math.imul(b,19349663)^Math.imul(seed^BAY_STREAM,83492791);h=Math.imul(h^h>>>15,0x2c1b3c6d);h=Math.imul(h^h>>>12,0x297a2d39);return ((h^h>>>15)>>>0)/4294967296;}
export const faultOf=(seed:number):Fault=>FAULTS[Math.floor(chance(seed,1,1)*FAULTS.length)];
/** The number of a door. Where numbers are what is wrong, all doors of the house bear the same. */
export function numberOf(seed:number,x:number,z:number){const own=(faultOf(seed)==='number'?chance(seed,7,3):chance(seed,x,z))*8;return (2+Math.floor(own))*100+1+Math.floor(own*97%17);}
/** The minute at which every clock of the house stands. */
export const minuteOf=(seed:number)=>Math.floor(chance(seed,3,9)*720);
const coprime=(n:number,seed:number)=>{const steps:number[]=[];for(let s=1;s<n;s++){let a=n,b=s;while(b)[a,b]=[b,a%b];if(a===1)steps.push(s);}return steps[Math.floor(chance(seed,n,5)*steps.length)];};

type Survey={bays:Map<string,Bay>;walls:Map<string,Wall>;doors:Set<string>;lined:Map<string,boolean>;ends:Set<string>};
const surveys=new WeakMap<object,Survey>();
function survey(layout:Layout):Survey{
  let s=surveys.get(layout);if(s)return s;
  s={bays:new Map(),walls:new Map(layout.walls.map(w=>[w.x+','+w.z,w])),doors:new Set(layout.doors.map(d=>d.x+','+d.z)),lined:new Map(layout.narrows.map(n=>[Math.round(n.x/4)+','+Math.round(n.z/4),n.alongX])),ends:new Set(layout.plan.ends.map(e=>e.x+','+e.z+','+e.dir))};
  surveys.set(layout,s);return s;
}
export const wallAt=(layout:Layout,x:number,z:number,dir:Dir)=>survey(layout).walls.get((x*4+DIR[dir][0]*2)+','+(z*4+DIR[dir][1]*2));
export const isLined=(layout:Layout,x:number,z:number)=>survey(layout).lined.has(x+','+z);
/** Whether an inner lining stands before this side of the cell. */
export const linedAt=(layout:Layout,x:number,z:number,dir:Dir)=>{const along=survey(layout).lined.get(x+','+z);return along!==undefined&&(along?dir>=2:dir<2);};
/** Nothing of the house stands in this square: the mass behind a wall, into which a recess may reach. */
export const hollow=(layout:Layout,x:number,z:number)=>!layout.grid.has(x+','+z)&&!layout.plan.gardens.some(g=>g.cells.some(([a,b])=>a===x&&b===z))&&layout.structures.at(x,z)<0;
function edgeOf(layout:Layout,c:Cell,dir:Dir):Edge{
  const [dx,dz]=DIR[dir],s=survey(layout),at=(c.x*4+dx*2)+','+(c.z*4+dz*2);
  if(s.doors.has(at))return 'door';const w=s.walls.get(at);if(w)return w.twoSided?'shared':parallelOpen(c.kind)?'rail':'wall';
  return layout.grid.has((c.x+dx)+','+(c.z+dz))?'open':'void';
}
export function bayAt(layout:Layout,seed:number,c:Cell):Bay{
  const s=survey(layout),k=c.x+','+c.z,known=s.bays.get(k);if(known)return known;
  const area=parallelArea(c.kind),edges=DIR.map((_,d)=>edgeOf(layout,c,d as Dir)),through=(a:number,b:number)=>edges[a]==='open'&&edges[b]==='open',shut=(a:number,b:number)=>edges[a]!=='open'&&edges[b]!=='open';
  const run=through(0,1)&&shut(2,3)?1:through(2,3)&&shut(0,1)?0:-1,plane=layout.relief.plane(c.x,c.z),sloping=Math.abs(plane(c.x*4+2,c.z*4)-plane(c.x*4-2,c.z*4))+Math.abs(plane(c.x*4,c.z*4+2)-plane(c.x*4,c.z*4-2))>.02;
  // Cells of one diagonal belong together: whichever way a lane runs, every third cell of it is a special one, and that is
  // the very cell to which the plan gives a lamp.
  const line=c.x+c.z,stretch=Math.floor(line/3),n=SPECIALS[area],room=c.section==='room',special=mod(line,3)===0&&!room?mod(Math.floor(chance(seed,n,11)*n)+stretch*coprime(n,seed),n):-1;
  const ends=edges.map((_,d)=>s.ends.has(k+','+d)),first=chance(seed,stretch,Math.floor((c.x-c.z)/9))<.5?0:1,order=([0,1,2,3] as Dir[]).map(d=>(first?d^1:d) as Dir);
  const bears=(e:Edge)=>order.find(d=>edges[d]===e&&!ends[d]),front=bears('wall')??bears('rail')??bears('shared')??-1;
  const bay:Bay={area,special,quiet:mod(line,3)===1?0:1,front:special>=0||c.lamp===true?front:-1,lit:c.lamp===true,edges,run,lined:s.lined.has(k),sloping,room,ends,chance:chance(seed,c.x,c.z)};
  s.bays.set(k,bay);return bay;
}
/** Whether a wall runs on in its own plane beyond its end at −t or +t. If not, a post ends its rails and its dado. */
export function runsOn(layout:Layout,x:number,z:number,dir:Dir,side:-1|1):boolean{
  // To the right of somebody who looks out: (−dz, dx).
  const [dx,dz]=DIR[dir],sx=-dz*side,sz=dx*side,here=layout.grid.get(x+','+z),next=layout.grid.get((x+sx)+','+(z+sz));
  const corner=survey(layout).walls.has((x*4+sx*2)+','+(z*4+sz*2));if(corner)return true;
  if(!next||!here||parallelArea(next.kind)!==parallelArea(here.kind)||isLined(layout,x,z)!==isLined(layout,x+sx,z+sz))return false;
  return !!wallAt(layout,x+sx,z+sz,dir);
}
