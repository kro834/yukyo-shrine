import type {MapSketch,OpenGates} from './map-sketch.ts';
import type {Obstacle} from './movement.ts';
import {segmentHits} from './spatial.ts';
/** 絵図: what the visitor remembers of the house. A storey is a sheet of 4 m cells; a cell is blank, thin (seen, read or copied) or dark (walked). Whoever draws the sheet
 * learns nothing else: there is no word here for a mask, and none may be added. */
type Hue='blue'|'red'|'gold';type Floor=0|1|2;type Rect={x1:number;x2:number;z1:number;z2:number};
/** The ground floor reaches 46 cells from the middle, the decks above it 48 to the south. */
export const SPAN=97,HALF=48;
/** Place of a cell (not of a metre) on the sheet; −1 outside. */
export const cellIndex=(x:number,z:number)=>x>=-HALF&&x<=HALF&&z>=-HALF&&z<=HALF?(z+HALF)*SPAN+x+HALF:-1;
/** The same for a point in metres. */
export const cellAt=(x:number,z:number)=>cellIndex(Math.round(x/4),Math.round(z/4));
export type MapPlan={floor:Floor;/** 0 none, 1 blue, 2 red */cell:Uint8Array;/** walls N1 E2 S4 W8, doors N16 E32 S64 W128 */edge:Uint8Array;/** 0 none, otherwise place in `rooms` + 1 */room:Uint8Array;rooms:readonly Rect[];/** Water, trees, gates and names between the walls. Without it the sheet is drawn as walls alone. */sketch?:MapSketch};
/** N E S W, as the bits of `edge` and the `dir` of a frontier. */
export const STEPS=[[0,-1],[1,0],[0,1],[-1,0]] as const;
/** `cells`, `rooms` in cells, `doors` in metres, `graph` keyed 'x,z' in cells: two neighbours it does not join have a wall between them. A cell the graph does not know (a stair) is open to its
 * neighbours, otherwise it would stand on the sheet as a sealed box. */
export function buildPlan(floor:Floor,cells:readonly {x:number;z:number;kind:string}[],graph:ReadonlyMap<string,readonly string[]>,doors:readonly {x:number;z:number;alongX:boolean}[],rooms:MapPlan['rooms'],red:(kind:string)=>boolean):MapPlan{const work=planWork(floor,cells,graph,doors,rooms,red);for(;;){const s=work.next();if(s.done)return s.value;}}
/** The same a few milliseconds at a time. */
export function* planWork(floor:Floor,cells:readonly {x:number;z:number;kind:string}[],graph:ReadonlyMap<string,readonly string[]>,doors:readonly {x:number;z:number;alongX:boolean}[],rooms:MapPlan['rooms'],red:(kind:string)=>boolean,slice=600):Generator<void,MapPlan>{
 const n=SPAN*SPAN,cell=new Uint8Array(n),edge=new Uint8Array(n),room=new Uint8Array(n);
 for(const c of cells){const i=cellIndex(c.x,c.z);if(i>=0)cell[i]=red(c.kind)?2:1;}
 rooms.forEach((r,k)=>{for(let x=r.x1;x<=r.x2;x++)for(let z=r.z1;z<=r.z2;z++){const i=cellIndex(x,z);if(i>=0&&cell[i])room[i]=k+1;}});
 let done=0;for(const c of cells){
  if(++done%slice===0)yield;const i=cellIndex(c.x,c.z);if(i<0)continue;const own=graph.get(c.x+','+c.z);
  STEPS.forEach(([dx,dz],d)=>{const j=cellIndex(c.x+dx,c.z+dz),to=(c.x+dx)+','+(c.z+dz);if(j<0||!cell[j]||own&&graph.has(to)&&!own.includes(to))edge[i]|=1<<d;});
 }
 for(const d of doors){
  const a=cellAt(d.alongX?d.x:d.x-2,d.alongX?d.z-2:d.z),b=cellAt(d.alongX?d.x:d.x+2,d.alongX?d.z+2:d.z);if(a<0||b<0||!cell[a]||!cell[b])continue;
  // A doorway is never a wall, whatever stands in it at the moment.
  edge[a]=edge[a]&~(d.alongX?4:2)|(d.alongX?64:32);edge[b]=edge[b]&~(d.alongX?1:8)|(d.alongX?16:128);
 }
 return {floor,cell,edge,room,rooms};
}
/** Which neighbouring cells of a storey a body can walk between, given its walls in metres. For the sheet, so without furniture and without the masks' detours round stairs. */
export function walkGraph(cells:readonly {x:number;z:number}[],walls:Obstacle[]):Map<string,string[]>{const work=walkWays(cells,walls);for(;;){const s=work.next();if(s.done)return s.value;}}
/** The same a few milliseconds at a time, for a world that is raised behind a picture. A wall between two cells is asked for once: it stands there from both sides. */
export function* walkWays(cells:readonly {x:number;z:number}[],walls:Obstacle[],slice=400):Generator<void,Map<string,string[]>>{
 const ways=new Map<string,string[]>(cells.map(c=>[c.x+','+c.z,[]]));let n=0;
 for(const {x,z} of cells){
  const here=x+','+z,own=ways.get(here)!;for(const [dx,dz] of [STEPS[1],STEPS[2]]){const there=(x+dx)+','+(z+dz),other=ways.get(there);if(other&&!segmentHits(walls,x*4,z*4,(x+dx)*4,(z+dz)*4)){own.push(there);other.push(here);}}
  if(++n%slice===0)yield;
 }
 return ways;
}
/** What a lantern copies onto the sheet: the corridors of its district and every way out of it as far as the next district. `own` names the district whose ground a cell is, −1 for the ground in
 * between. Works for any plan: only cells, walls and that question count. */
export function districtCells(plan:MapPlan,district:number,own:(x:number,z:number)=>number):{cells:number[];linked:number[]}{
 const cells:number[]=[],linked=new Set<number>(),done=new Uint8Array(plan.cell.length);
 for(let i=0;i<plan.cell.length;i++)if(plan.cell[i]&&!plan.room[i]&&own(i%SPAN-HALF,(i/SPAN|0)-HALF)===district){done[i]=1;cells.push(i);}
 for(let k=0;k<cells.length;k++){
  const i=cells[k],x=i%SPAN-HALF,z=(i/SPAN|0)-HALF;
  for(let d=0;d<4;d++){
   const j=cellIndex(x+STEPS[d][0],z+STEPS[d][1]);if(j<0||done[j]||plan.edge[i]&(17<<d)||plan.room[j])continue;
   const to=own(x+STEPS[d][0],z+STEPS[d][1]);if(to>=0){if(to!==district)linked.add(to);continue;}
   done[j]=1;cells.push(j);
  }
 }
 return {cells,linked:[...linked].sort((a,b)=>a-b)};
}

export type Frontier={x:number;z:number;dir:0|1|2|3};
/** The ink on one storey's sheet. It only ever gets darker. */
export class Ink{
 readonly plan:MapPlan;readonly level:Uint8Array;readonly glows:ReadonlyMap<number,Hue>;
 private readonly lit=new Map<number,Hue>();/** 0 unknown, 1 read in the dark, 2 entered */private readonly rooms:Uint8Array;
 /** Cells with any ink, in the order they got it. */private readonly inked:number[]=[];
 private dirty:number[]=[];private count=0;private walked=0;private edgeOf=-1;private edgeList:readonly Frontier[]=[];
 constructor(plan:MapPlan){this.plan=plan;this.level=new Uint8Array(plan.cell.length);this.rooms=new Uint8Array(plan.rooms.length);this.glows=this.lit;}
 get revision(){return this.count;}
 get walkedRooms(){return this.walked;}
 private mark(i:number,level:number){if(i<0||!this.plan.cell[i]||this.level[i]>=level)return;if(!this.level[i])this.inked.push(i);this.level[i]=level;this.dirty.push(i);this.count++;}
 private fill(room:number,level:number){const r=this.plan.rooms[room];for(let z=r.z1;z<=r.z2;z++)for(let x=r.x1;x<=r.x2;x++){const i=cellIndex(x,z);if(i>=0&&this.plan.room[i]===room+1)this.mark(i,level);}}
 private enter(room:number){if(this.rooms[room]===2)return false;this.rooms[room]=2;this.walked++;this.fill(room,2);return true;}
 private dim(room:number){if(this.lit.delete(room))this.count++;}
 /** The visitor stands in cell (x, z) and sees `sight` cells down each of the four corridors. `open` is asked for the doors on the way, by their place in metres (that of the DoorSpec). Call
  * it when the cell, the storey, the torch or a door nearby has changed. */
 visit(x:number,z:number,sight:number,open:(edge:{x:number;z:number;alongX:boolean})=>boolean):{changed:boolean;entered:number|null}{
  const before=this.count,here=cellIndex(x,z);if(here<0||!this.plan.cell[here])return {changed:false,entered:null};
  this.mark(here,2);const own=this.plan.room[here]-1;let entered:number|null=null;
  // Inside, the bead itself is in view or gone: the sheen on the paper has said what it had to say.
  if(own>=0){if(this.enter(own))entered=own;this.dim(own);}
  for(let d=0;d<4;d++){
   const [dx,dz]=STEPS[d];let i=here,cx=x,cz=z;
   for(let s=0;s<sight;s++){
    const e=this.plan.edge[i];if(e&(1<<d)||e&(16<<d)&&!open({x:cx*4+dx*2,z:cz*4+dz*2,alongX:!!dz}))break;
    cx+=dx;cz+=dz;i=cellIndex(cx,cz);this.mark(i,1);
   }
  }
  return {changed:this.count!==before,entered};
 }
 /** A lantern hands its district over. */
 copy(cells:Iterable<number>){for(const i of cells)this.mark(i,1);}
 /** A room was read through its paper. `null`: nothing glows there, or no longer. */
 readRoom(room:number,colour:Hue|null){
  if(!this.plan.rooms[room])return;
  if(!this.rooms[room]){this.rooms[room]=1;this.count++;}
  this.fill(room,1);
  if(!colour)this.dim(room);else if(this.lit.get(room)!==colour){this.lit.set(room,colour);this.count++;}
 }
 /** The gallery's sheet is finished from the start. */
 all(){this.plan.rooms.forEach((_,k)=>this.enter(k));for(let i=0;i<this.level.length;i++)this.mark(i,2);}
 /** Every opening behind which the sheet still has nothing to say. A room looked into through a door that stands open keeps its mark until somebody enters or reads it; a room that was only read does
  * not betray where its other doors lead. */
 frontier():readonly Frontier[]{
  if(this.edgeOf===this.count)return this.edgeList;
  const out:Frontier[]=[],{edge,room}=this.plan;
  for(const i of this.inked){
   const own=room[i];if(own&&this.rooms[own-1]!==2)continue;
   const x=i%SPAN-HALF,z=(i/SPAN|0)-HALF;
   for(let d=0;d<4;d++){if(edge[i]&(1<<d))continue;const j=cellIndex(x+STEPS[d][0],z+STEPS[d][1]),to=room[j];if(!this.level[j]||to&&to!==own&&!this.rooms[to-1])out.push({x,z,dir:d as 0|1|2|3});}
  }
  this.edgeOf=this.count;return this.edgeList=out;
 }
 /** Cells whose ink changed since the last call. */
 takeDirty():readonly number[]{const d=this.dirty;if(d.length)this.dirty=[];return d;}
}
/** One mark per opening, not one per cell: openings side by side on the same wall count as one. In cells. */
export function openings(list:readonly Frontier[]):{x:number;z:number;dir:0|1|2|3}[]{
 const has=new Set(list.map(f=>f.x+','+f.z+','+f.dir)),out:{x:number;z:number;dir:0|1|2|3}[]=[];
 for(const f of list){
  // Along the wall: east for an opening to the north or south, south for the others.
  const ax=f.dir%2?0:1,az=1-ax;if(has.has((f.x-ax)+','+(f.z-az)+','+f.dir))continue;
  let n=1;while(has.has((f.x+ax*n)+','+(f.z+az*n)+','+f.dir))n++;
  out.push({x:f.x+ax*(n-1)/2,z:f.z+az*(n-1)/2,dir:f.dir});
 }
 return out;
}
/** Where the sheet shows them, just beyond the edge. A room nobody has entered is one thing left to see however many doors it has, and so is the place where sight ended however many ways it has: one mark
 * in the middle of them. In cells. */
export function signposts(ink:Ink):{x:number;z:number}[]{
 const {plan,level}=ink,out:{x:number;z:number}[]=[],groups=new Map<string,{x:number;z:number}[]>();
 for(const o of openings(ink.frontier())){
  const [dx,dz]=STEPS[o.dir],at={x:o.x+dx*.78,z:o.z+dz*.78},x=Math.floor(o.x),z=Math.floor(o.z),from=cellIndex(x,z),to=cellIndex(x+dx,z+dz),room=to<0?0:plan.room[to],key=room?'room'+room:level[from]===1&&x===o.x&&z===o.z?'end'+from:null;
  if(!key)out.push(at);else{const group=groups.get(key);if(group)group.push(at);else groups.set(key,[at]);}
 }
 for(const g of groups.values())out.push({x:g.reduce((n,d)=>n+d.x,0)/g.length,z:g.reduce((n,d)=>n+d.z,0)/g.length});
 return out;
}

/** Everything the sheet can say besides its ink. x, z in metres. */
export type MapMark={kind:'lantern';x:number;z:number;kana:string;colour:Hue;/** null: its name is known, but it was not lit or is dark again */count:number|null;lean:number|null}
 |{kind:'stairs'|'altar'|'bead'|'tool'|'mirror'|'note'|'bundle'|'station';x:number;z:number;colour?:Hue;up?:boolean}
 |{kind:'toll';x:number;z:number;radius:number}
 /** A building or machine that moves or can be climbed: one kanji. `way`: a leap with no way back, in eighths of the compass. */|{kind:'plate';x:number;z:number;sign:string;/** Somebody has stood on it; until then it is only known of. */used:boolean;way?:number;/** It carries one a storey up (1) or down (−1). */rise?:1|-1;/** 12 rows of 12 signs, # is ink */mark?:readonly string[];name?:string}
 |{kind:'clue';x:number;z:number;kana:string;colour:'red'|'gold'};
/** The sheet asks four times a second and mostly hears the same: then nothing has to be drawn. */
export function sameMarks(a:readonly MapMark[],b:readonly MapMark[]):boolean{
 return a.length===b.length&&a.every((m,i)=>{const p=m as Record<string,unknown>,q=b[i] as Record<string,unknown>;for(const k in p)if(!Object.is(p[k],q[k]))return false;for(const k in q)if(!(k in p))return false;return true;});
}
/** `inks` by storey; `marks` gives a new list every time; `rooms` is the number of rooms of the ground floor; `legible` false: no light falls on the sheet. */
export type MapSource={inks:readonly [Ink,Ink,Ink];marks(floor:Floor):readonly MapMark[];player():{x:number;z:number;yaw:number;floor:Floor};place:string;rooms:number;legible:boolean;/** Which bell gates stand open, as `MoverRuntime.open` says; white on the first evening. */open?:OpenGates};

export type MapThing={id:string;kind:'altar'|'bead'|'tool'|'mirror'|'note'|'station'|'plate';x:number;z:number;floor:number;colour?:Hue;/** plates only */sign?:string;used?:boolean;way?:number;rise?:1|-1;mark?:readonly string[];name?:string;/** Its floor: a house hides its own middle, but not all of itself. */cells?:readonly {x:number;z:number}[]};
export type MapLantern={x:number;z:number;kana:string;colour:Hue};
type Said={count:number|null;lean:number|null};type Point={x:number;z:number};
/** How far a thing is recognised, in metres, and how far off the middle of the view. */
export const NOTICED={plate:40,altar:24,lantern:24,station:16,thing:14,view:.5,feel:2.5} as const;
/** What was seen on the way, beside the ink itself. Things that are gone vanish by themselves: the caller only ever offers those that are still there. */
export class MapMemory{
 private readonly lanterns:readonly MapLantern[];private readonly stairs:readonly (Point&{floor:Floor;up:boolean})[];
 private readonly seen=new Set<string>();private readonly said=new Map<number,Said>();private readonly clues=new Map<string,Extract<MapMark,{kind:'clue'}>>();private warned:Extract<MapMark,{kind:'toll'}>|null=null;private high=0;
 constructor(lanterns:readonly MapLantern[]=[],stairs:readonly (Point&{floor:Floor;up:boolean})[]=[]){this.lanterns=lanterns;this.stairs=stairs;}
 /** A flame answered, now or because a bead was taken. The districts it leads to become known by name. */
 lit(index:number,reading:{count:number;lean:number|null},linked:readonly number[]=[]){if(!this.lanterns[index])return;this.said.set(index,{count:reading.count,lean:reading.lean});for(const i of linked)if(this.lanterns[i]&&!this.said.has(i))this.said.set(i,{count:null,lean:null});}
 /** One glance, a few times a second. `burning` tells of each lantern whether it burns now; one that was put out is only noticed here. */
 look(view:Point&{yaw:number;floor:number},things:Iterable<MapThing>,burning:(index:number)=>boolean,clear:(a:Point,b:Point)=>boolean){
  const ax=-Math.sin(view.yaw),az=-Math.cos(view.yaw),sees=(p:Point,reach:number)=>{const dx=p.x-view.x,dz=p.z-view.z,d=Math.hypot(dx,dz);return d<=reach&&(d<NOTICED.feel||(ax*dx+az*dz)>=NOTICED.view*d)&&clear(view,p);};
  for(const t of things){
   if(this.seen.has(t.id)||Math.abs(t.floor-view.floor)>=1)continue;const far=t.kind==='altar'||t.kind==='station'||t.kind==='plate'?NOTICED[t.kind]:NOTICED.thing;
   if(sees(t,far)||t.cells&&Math.hypot(t.x-view.x,t.z-view.z)<far+12&&t.cells.some(c=>sees({x:c.x*4,z:c.z*4},far)))this.seen.add(t.id);
  }
  if(view.floor<1)this.lanterns.forEach((l,i)=>{const old=this.said.get(i);if(old&&(old.count===null||burning(i))||!sees(l,NOTICED.lantern))return;this.said.set(i,{count:null,lean:null});});
 }
 /** A torn note named this district. */
 clue(index:number,colour:'red'|'gold'){const l=this.lanterns[index];if(l)this.clues.set(index+colour,{kind:'clue',x:l.x,z:l.z,kana:l.kana,colour});}
 /** The spot the bell warns of, and how high it lies; null when that hunt is over. */
 toll(at:Point|null,height=0,radius=24){this.warned=at?{kind:'toll',x:at.x,z:at.z,radius}:null;this.high=height;}
 /** Found out in another way than by looking at it. */
 notice(id:string){this.seen.add(id);}
 knows(id:string){return this.seen.has(id);}
 /** Whether a lantern still speaks here: one that was put out does until it is seen dark. */
 speaks(index:number){return (this.said.get(index)?.count??null)!==null;}
 marks(floor:Floor,ink:Ink,things:Iterable<MapThing>,bundle:(Point&{floor:number})|null=null):MapMark[]{
  const out:MapMark[]=[],storey=(height:number)=>height>7?2:height>2.4?1:0;
  if(this.warned&&storey(this.high)===floor)out.push(this.warned);
  for(const s of this.stairs)if(s.floor===floor&&ink.level[cellAt(s.x,s.z)]>0)out.push({kind:'stairs',x:s.x,z:s.z,up:s.up});
  if(!floor){this.lanterns.forEach((l,i)=>{const s=this.said.get(i);if(s)out.push({kind:'lantern',x:l.x,z:l.z,kana:l.kana,colour:l.colour,count:s.count,lean:s.lean});});for(const c of this.clues.values())out.push(c);}
  for(const t of things)if(storey(t.floor)===floor&&this.seen.has(t.id))out.push(t.kind==='plate'?{kind:'plate',x:t.x,z:t.z,sign:t.sign??'台',used:!!t.used,...t.way===undefined?{}:{way:t.way},...t.rise?{rise:t.rise}:{},...t.mark?{mark:t.mark}:{},...t.name?{name:t.name}:{}}:t.kind==='bead'?{kind:'bead',x:t.x,z:t.z,colour:t.colour}:{kind:t.kind,x:t.x,z:t.z});
  if(bundle&&storey(bundle.floor)===floor)out.push({kind:'bundle',x:bundle.x,z:bundle.z});
  return out;
 }
 reset(){this.seen.clear();this.said.clear();this.clues.clear();this.warned=null;}
}
