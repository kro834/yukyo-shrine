import type {ItemKind} from './item-bag.ts';
import type {Bead} from './magatama.ts';
import type {Obstacle,Position} from './movement.ts';
import {districtAt,districts} from './districts.ts';
import type {createSectorLayout} from './sector-layout.ts';
import type {Room} from './shrine-layout.ts';
import {hypot2,pointHits} from './spatial.ts';
type Layout=ReturnType<typeof createSectorLayout>;
/** A spot worth going to: the room beside a crossing, or the far end of a building one climbs. */
export type FindPlace={point:Position;floor:number;what:'room'|'deck';/** Metres on foot from the first step of the night. */way:number;district:number};
/** Room for a body around whatever lies there, and how near to the middle of a doorway-to-doorway room one looks for it. */
const CLEAR=.85,MARGIN=1;
/** The free spot nearest to the middle of a room, seen from every door of it. Null: furniture takes all of it. */
export function middleOf(r:Pick<Room,'x1'|'x2'|'z1'|'z2'>,walls:Obstacle[]):Position|null{
 const cx=(r.x1+r.x2)*2,cz=(r.z1+r.z2)*2;let best:Position|null=null,near=Infinity;
 for(let x=r.x1*4+MARGIN;x<=r.x2*4-MARGIN;x++)for(let z=r.z1*4+MARGIN;z<=r.z2*4-MARGIN;z++){const d=hypot2(x-cx,z-cz);if(d<near-1e-9&&!pointHits(walls,x,z,CLEAR)){near=d;best={x,z};}}
 return best;
}
/** Metres on foot. `near`: how far from the first step no blue bead lies while the house has another room for it. `first`: the same for red.
 * `round`: the shortest walk that would bring what the altar asks for, from the first step through the beads to the altar; nobody finds it
 * without looking, so a night takes about twice as much. `last`: from any of them to the altar, which is the way of the last night. */
export const LIES={near:96,first:100,round:{least:480,most:720},last:460} as const;
/** The hotel is walked at well under two thirds of the pace of the other places: there every one of these ways is so much shorter. */
export const SLOW=.62;
const inside=(r:Pick<Room,'x1'|'x2'|'z1'|'z2'>,p:Position)=>p.x>=r.x1*4-2&&p.x<=r.x2*4+2&&p.z>=r.z1*4-2&&p.z<=r.z2*4+2;
export type FindSite={layout:Pick<Layout,'sectors'|'rooms'|'plan'|'structures'|'raised'>;walls:Obstacle[];/** Metres of path between a point and any other. */pathsTo:(p:Position)=>(q:Position)=>number;
 nodes:ReadonlyMap<string,Position>;spawn:Position;altar:Position;beads:readonly Bead[];barred:(p:Position)=>boolean};
/** One rule that a visitor can learn: **the paper nearest to a lantern hides something.** In the blue districts that is mostly a bead
 * already, so this looks after the others, where rooms would otherwise all be empty, and after the few blue ones without. Whoever climbs a building
 * finds something at its far end. A district in which the nearest room holds a bead has kept the rule by itself. */
export function* findPlaces({layout,walls,pathsTo,nodes,spawn,altar,beads,barred}:FindSite):Generator<void,FindPlace[]>{
 const plots=districts(layout.sectors),out:FindPlace[]=[],home=pathsTo(spawn),own=plots.map(():Room[]=>[]);
 for(const r of layout.rooms){const c={x:(r.x1+r.x2)*2,z:(r.z1+r.z2)*2};if(!inside(r,altar)&&layout.structures.at(Math.round(c.x/4),Math.round(c.z/4))<0)own[districtAt(plots,c).index].push(r);}
 for(const d of plots){
  const cell=layout.plan.lanterns[d.index];if(!cell||!own[d.index].length)continue;
  const metres=pathsTo({x:cell[0]*4,z:cell[1]*4}),list=own[d.index].map(r=>({r,far:metres({x:Math.round((r.x1+r.x2)/2)*4,z:Math.round((r.z1+r.z2)/2)*4})})).filter(v=>v.far<Infinity).sort((a,b)=>a.far-b.far||a.r.x1-b.r.x1||a.r.z1-b.r.z1);
  for(const {r} of list){
   if(beads.some(b=>!b.floor&&inside(r,b.position)))break;
   const point=middleOf(r,walls);if(!point||barred(point))continue;
   out.push({point,floor:0,what:'room',way:home(point),district:d.index});break;
  }
  yield;
 }
 for(const s of layout.structures.placed){
  const mouths=s.mouths.map(m=>({x:m.cell[0]*4,z:m.cell[1]*4}));let best:Position|null=null,worth=0;
  for(const c of s.cells){
   const p=nodes.get(c.x+','+c.z);if(!c.floor||!p||barred(p)||pointHits(walls,p.x,p.z,CLEAR))continue;
   // As far in as one can go, and rather up than along.
   const w=Math.min(...mouths.map(m=>hypot2(m.x-p.x,m.z-p.z)))+(layout.raised(p.x,p.z)??0)*2;if(w>worth){worth=w;best=p;}
  }
  if(best&&!beads.some(b=>!b.floor&&hypot2(b.position.x-best.x,b.position.z-best.z)<5))out.push({point:{...best},floor:0,what:'deck',way:home(best),district:districtAt(plots,best).index});
 }
 return out;
}
/** The nodes in the open: a red lantern counts what lies in the lanes of its crossing and a gold one what lies in its alleys, so neither may be
 * behind paper, where the page says that blue is. A kind of place that is all rooms keeps them. */
export function lanes(nodes:readonly Position[],{rooms,grid}:Pick<Layout,'rooms'|'grid'>):Position[]{
 const kind=(p:Position)=>grid.get(Math.round(p.x/4)+','+Math.round(p.z/4))?.kind,open=nodes.filter(p=>!rooms.some(r=>inside(r,p))),kinds=new Set(open.map(kind));return [...open,...nodes.filter(p=>!kinds.has(kind(p)))];
}
const over=(n:number,{least,most}:{least:number;most:number})=>Math.max(0,least-n,n-most);
/** Which rooms hide a blue bead. The house has named them; those beside the first step hand theirs to rooms of blue districts that got
 * none, the nearest first, so that a night does not begin with three beads in ten seconds. As many beads as before, whatever happens. */
export function beadRooms({rooms,sectors,structures}:Pick<Layout,'rooms'|'sectors'|'structures'>,way:(p:Position)=>number,altar:Position,pace=1):Room[]{
 const plots=districts(sectors),middle=(r:Room)=>({x:Math.round((r.x1+r.x2)/2)*4,z:Math.round((r.z1+r.z2)/2)*4}),far=new Map(rooms.map(r=>[r,way(middle(r))])),apart=(a:Room,b:Room)=>hypot2((a.x1+a.x2-b.x1-b.x2)*2,(a.z1+a.z2-b.z1-b.z2)*2);
 const holding=rooms.filter(r=>r.bead),spare=rooms.filter(r=>{const p=middle(r);return !r.bead&&!inside(r,altar)&&structures.at(p.x/4,p.z/4)<0&&districtAt(plots,p).colour==='blue'&&far.get(r)!>=LIES.near*pace&&far.get(r)!<Infinity;});
 for(const near of holding.filter(r=>far.get(r)!<LIES.near*pace).sort((a,b)=>far.get(a)!-far.get(b)!)){
  // Into the emptiest corner of what is left.
  const room=(r:Room)=>Math.min(...holding.filter(h=>h!==near).map(h=>apart(h,r)));let to:Room|null=null,most=-1;for(const r of spare){const d=room(r);if(d>most){most=d;to=r;}}
  if(!to)break;holding[holding.indexOf(near)]=to;spare.splice(spare.indexOf(to),1);
 }
 return holding;
}
/** By how many metres six red places miss what a night wants of them; 0 is a good hand. Two of them are enough for the altar, so the
 * two that lie best decide how short the search can be. */
export function redStrays(places:readonly Position[],way:(p:Position)=>number,toAltar:(p:Position)=>number,pathsTo:(p:Position)=>(q:Position)=>number,pace=1):number{
 let off=0;for(const p of places)off+=Math.max(0,LIES.first*pace-way(p))+Math.max(0,toAltar(p)-LIES.last*pace);
 let round=Infinity;places.forEach((p,i)=>{const from=pathsTo(p);places.forEach((q,j)=>{if(i!==j)round=Math.min(round,way(p)+from(q)+toAltar(q));});});
 return off+over(round/pace,LIES.round);
}
/** Where gold may lie: one is enough, so its round is there and back. Where the alleys lie otherwise, those that miss it least. */
export function goldLies(points:readonly Position[],way:(p:Position)=>number,toAltar:(p:Position)=>number,pace=1):Position[]{
 const off=points.map(p=>over((way(p)+toAltar(p))/pace,LIES.round)+Math.max(0,toAltar(p)-LIES.last*pace)),least=Math.min(...off);return points.filter((_,i)=>off[i]<=least+12);
}
type Spot={point:Position;floor:number};
/** Metres between two documents, and between two mirrors upstairs. */
const PAGES=48,MIRRORS=15,/** mirrors on the ground, where people walk, and on each of the upper storeys */BELOW=6,ALOFT=3;
/** What lies in which place. The nearest third of the way holds the first document, a building the second, the far end the third;
 * a mirror hangs in every sixth part of what is left, and bells and wards are dealt between them in pairs, so that a visitor never finds the same
 * thing three times in a row. */
export function dealFinds(places:readonly FindPlace[],aloft:readonly Spot[],beads:readonly Bead[],documents:number,random:()=>number):{notes:Spot[];mirrors:Spot[];tools:(Spot&{kind:ItemKind})[]}{
 const left=[...places].sort((a,b)=>a.way-b.way||a.point.x-b.point.x||a.point.z-b.point.z),notes:FindPlace[]=[],mirrors:Spot[]=[],tools:(Spot&{kind:ItemKind})[]=[],apart=(a:Spot,b:Spot)=>hypot2(a.point.x-b.point.x,a.point.z-b.point.z);
 const third=left.length/3,share=(i:number)=>left.slice(Math.floor(i*third),Math.max(1,Math.ceil((i+1)*third)));
 const wants=[share(0).filter(p=>p.what==='room'),left.filter(p=>p.what==='deck'&&p.way>LIES.near),share(2)];
 for(let i=0;i<documents;i++){
  const free=(list:readonly FindPlace[])=>list.filter(p=>!notes.includes(p)&&notes.every(n=>apart(n,p)>=PAGES)),pool=[free(wants[i%3]),free(left),left.filter(p=>!notes.includes(p))].find(l=>l.length);
  const lot=random();if(pool)notes.push(pool[Math.min(pool.length-1,Math.floor(lot*pool.length))]);
 }
 const rest=left.filter(p=>!notes.includes(p)),part=rest.length/BELOW,hung=new Set(rest.length<BELOW?[]:Array.from({length:BELOW},(_,i)=>{const from=Math.ceil(i*part),to=Math.ceil((i+1)*part);return Math.min(to-1,from+Math.floor(random()*(to-from)));}));
 let bag:ItemKind[]=[];
 rest.forEach((p,i)=>{
  if(hung.has(i)){mirrors.push(p);return;}if(!bag.length)bag=random()<.5?['bell','ward']:['ward','bell'];tools.push({...p,kind:bag.shift()!});
 });
 for(const s of aloft)if(mirrors.filter(m=>m.floor===s.floor).length<ALOFT&&mirrors.every(m=>m.floor!==s.floor||apart(m,s)>=MIRRORS)&&beads.every(b=>Math.abs(b.floor-s.floor)>1||hypot2(b.position.x-s.point.x,b.position.z-s.point.z)>=5))mirrors.push(s);
 return {notes,mirrors,tools};
}
