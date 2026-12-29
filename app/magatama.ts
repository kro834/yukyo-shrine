import {atOnce} from './build-progress.ts';
import {RADIUS,type Position,type Obstacle} from './movement.ts';
import type {Room,Cell} from './shrine-layout.ts';
import {RED_AREAS} from './area-rules.ts';
import {hypot2,pointHits,segmentHits} from './spatial.ts';
export type Bead={id:string;position:Position;floor:number;collected:boolean;color:'blue'|'red'|'gold';offered:boolean;home:{x:number;z:number;floor:number};dropped?:boolean};
const grown=new WeakMap<Obstacle[],Obstacle[]>();
/** Walls widened by the visitor's body. Several choices follow each other on the same walls: widen and index them once. */
function clearanceOf(walls:Obstacle[]){
 let wide=grown.get(walls);if(!wide||wide.length!==walls.length)grown.set(walls,wide=walls.map(o=>({minX:o.minX-RADIUS,maxX:o.maxX+RADIUS,minZ:o.minZ-RADIUS,maxZ:o.maxZ+RADIUS})));
 return wide;
}
/** One number per place: thousands of nodes are looked up by it, and as text that took longer than the walls between them. */
const spot=(x:number,z:number)=>x*65536+z;
type NodeTable=ReadonlyMap<number,Position>;
const tableOf=(nodes:Iterable<Position>):NodeTable=>{const at=new Map<number,Position>();for(const p of nodes)at.set(spot(p.x,p.z),p);return at;};
/** Candidates that are looked at between two frames. */
const AT_A_TIME=150;
const CARDINAL=[[1,0],[-1,0],[0,1],[0,-1]] as const,DIAGONAL=[[1,1],[1,-1],[-1,1],[-1,-1]] as const;
type Pool={list:readonly {position:Position;weight:number}[];total:number};
/** The places worth hiding something in, all of them free of walls, and how much each weighs: more, if it is seen from many sides. */
function* poolOf(places:readonly Position[],nodeAt:NodeTable,walls:Obstacle[]):Generator<void,Pool>{
 const clearance=clearanceOf(walls),scored:{position:Position;approaches:number;weight:number}[]=[];
 const visible=(p:Position,directions:readonly (readonly [number,number])[])=>{let count=0;for(const [dx,dz] of directions){const from=nodeAt.get(spot(p.x+dx*4,p.z+dz*4));if(from&&!segmentHits(clearance,p.x,p.z,from.x,from.z))count++;}return count;};
 for(const position of places){
  const approaches=visible(position,CARDINAL),shortViews=visible(position,DIAGONAL);
  scored.push({position,approaches,weight:1+approaches*.20+shortViews*.08});if(scored.length%AT_A_TIME===0)yield;
 }
 if(!scored.length)throw new Error('No accessible readable magatama location');
 const open=scored.filter(p=>p.approaches>=2);
 // A sparse area keeps its varied original choices instead of collapsing to
 // the sole junction. Broad areas can discard their least visible dead ends.
 const list=open.length>=Math.min(4,scored.length)?open:scored;return {list,total:list.reduce((sum,p)=>sum+p.weight,0)};
}
/** One random sample. */
function drawn({list,total}:Pool,random:()=>number):Position{
 let draw=Math.max(0,Math.min(1,random()))*total;for(const candidate of list){draw-=candidate.weight;if(draw<0)return {...candidate.position};}
 return {...list[list.length-1].position};
}
const standable=(walls:Obstacle[])=>(p:Position)=>!pointHits(walls,p.x,p.z,.85);
/** Keep the caller's area and random choice, preferring places visible from
 * several nearby walk nodes over blind pockets. Navigation nodes use 4 m cells.
 * One random sample is consumed; never move a bead outside its candidate set.
 */
export const chooseReadableMagatama=(candidates:readonly Position[],nodes:Iterable<Position>,walls:Obstacle[],random:()=>number):Position=>
 drawn(atOnce(poolOf(candidates.filter(standable(walls)),tableOf(nodes),walls)),random);
/** `holding`: the rooms that hide one, where somebody has thought about it; otherwise those that say so themselves. */
export function placeMagatama(rooms:Room[],walls:Obstacle[],upperWalls:Obstacle[],holding=rooms.filter(r=>r.bead??!r.id.startsWith('expansion-'))):Bead[]{
  const spaces=[...holding.map(r=>({id:r.id,x1:r.x1*4+1,x2:r.x2*4-1,z1:r.z1*4+1,z2:r.z2*4-1,floor:0})),
    {id:'upper-a',x1:60,x2:68,z1:4,z2:12,floor:4.8},{id:'upper-b',x1:72,x2:80,z1:4,z2:12,floor:4.8}];
  return spaces.map(r=>{
    const candidates:Position[]=[];
    for(let x=r.x1;x<=r.x2;x+=1)for(let z=r.z1;z<=r.z2;z+=1)candidates.push({x,z});
    const cx=(r.x1+r.x2)/2,cz=(r.z1+r.z2)/2;
    candidates.sort((a,b)=>hypot2(a.x-cx,a.z-cz)-hypot2(b.x-cx,b.z-cz));
    const position=candidates.find(p=>!pointHits(r.floor?upperWalls:walls,p.x,p.z,.8));
    if(!position)throw new Error('No accessible magatama location: '+r.id);
    return {id:r.id,position,floor:r.floor,collected:false,color:'blue' as const,offered:false,home:{...position,floor:r.floor}};
  });
}
/** Hands dealt at most before the best of them has to do. */
const HANDS=200;
/** One red bead in every red kind of place. `strays` says by how many metres six places miss what the night wants of them: then the same
 * stream deals another hand. Every `yield` is a point where the browser may draw a frame. */
export function* raiseRedMagatama(cells:readonly Cell[],nodes:Iterable<Position>,walls:Obstacle[],random:()=>number,strays?:(places:readonly Position[])=>number):Generator<void,Bead[]>{
 const kinds=new Map(cells.map(c=>[spot(c.x,c.z),c.kind])),points=[...nodes],nodeAt=tableOf(points),places=new Map<Cell['kind'],Position[]>(RED_AREAS.map(area=>[area,[]])),pools:Pool[]=[];
 for(const p of points){const kind=kinds.get(spot(Math.round(p.x/4),Math.round(p.z/4)));if(kind)places.get(kind)?.push(p);}
 // The first question to a list of walls sorts all of them: asked apart, that does not lengthen the first choice.
 yield;segmentHits(clearanceOf(walls),0,0,0,0);yield;
 for(const area of RED_AREAS){
  const candidates=places.get(area)!.filter(standable(walls));
  if(!candidates.length)throw new Error('No reachable red magatama location: '+area);
  pools.push(yield* poolOf(candidates,nodeAt,walls));yield;
 }
 let best:Position[]=[],least=Infinity;
 for(let hand=0;hand<HANDS&&least>0;hand++){const places=pools.map(p=>drawn(p,random)),off=strays?.(places)??0;if(off<least){least=off;best=places;}yield;}
 return RED_AREAS.map((area,i)=>({id:'red-'+area,position:best[i],floor:0,collected:false,color:'red' as const,offered:false,home:{...best[i],floor:0}}));
}
/** The same at once. */
export const placeRedMagatama=(cells:readonly Cell[],nodes:Iterable<Position>,walls:Obstacle[],random:()=>number)=>atOnce(raiseRedMagatama(cells,nodes,walls,random));
export function beadInventory(beads:Bead[]){return {gold:beads.filter(b=>b.collected&&!b.offered&&b.color==='gold').length,blue:beads.filter(b=>b.collected&&!b.offered&&b.color==='blue').length,red:beads.filter(b=>b.collected&&!b.offered&&b.color==='red').length};}
export function spendBeads(beads:Bead[],used:{blue:number;red:number;gold?:number}){for(const color of ['blue','red','gold'] as const){let left=used[color]??0;for(const b of beads)if(left>0&&b.collected&&!b.offered&&b.color===color){b.offered=true;left--;}}}
/** A captured visitor's held beads fall in a small ring where they stood; the
 * caller supplies a point on walkable floor. Offered beads are never touched. */
export function dropHeld(beads:Bead[],point:Position,floor:number){
 const held=beads.filter(b=>b.collected&&!b.offered);
 held.forEach((b,i)=>{const a=i*Math.PI*2/held.length;b.collected=false;b.dropped=true;b.position={x:point.x+Math.cos(a)*.35,z:point.z+Math.sin(a)*.35};b.floor=floor;});
 return held.length;
}
/** An unrecovered bundle returns to its rooms when the visitor is caught again. */
export function scatterDropped(beads:Bead[]){
 let count=0;for(const b of beads)if(b.dropped&&!b.collected){b.dropped=false;b.position={x:b.home.x,z:b.home.z};b.floor=b.home.floor;count++;}
 return count;
}
/** Beads are taken by walking into them; `take` leaves some for the hand. */
export function collectMagatama(beads:Bead[],player:Position,floor:number,walls:Obstacle[],take?:(b:Bead)=>boolean){
  let count=0;
  for(const b of beads)if(!b.collected&&Math.abs(b.floor-floor)<.5&&hypot2(b.position.x-player.x,b.position.z-player.z)<1.15&&(!take||take(b))&&!segmentHits(walls,player.x,player.z,b.position.x,b.position.z)){b.collected=true;count++;}
  return count;
}
/** The nearest untaken bead of a colour that a hand could reach: roughly ahead, or so close that facing no longer matters. */
export function beadWithin(beads:readonly Bead[],color:Bead['color'],player:Position,yaw:number,floor:number,walls:Obstacle[],reach:number):Bead|null{
  let best:Bead|null=null,nearest=reach;
  for(const b of beads){
    if(b.collected||b.color!==color||!(Math.abs(b.floor-floor)<.5))continue;
    const dx=b.position.x-player.x,dz=b.position.z-player.z,d=hypot2(dx,dz);
    if(!(d<=nearest)||best&&d===nearest||d>=.6&&!((-Math.sin(yaw)*dx-Math.cos(yaw)*dz)/d>=.3)||segmentHits(walls,player.x,player.z,b.position.x,b.position.z))continue;
    best=b;nearest=d;
  }
  return best;
}
