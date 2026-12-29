import {atOnce} from './build-progress.ts';
import {circusWallHeight} from './circus-enclosure.ts';
import {DIR,adopt,buildingAt,key,raiseCorridors,type CorridorPlan,type PlanCell} from './corridor-plans.ts';
import {assignErrorRooms} from './error-stage.ts';
import {NEW_HORROR_AREAS} from './horror-areas.ts';
import {prepareHotelLayout} from './hotel-layout.ts';
import {raiseEnvelope} from './layout-envelope.ts';
import {prepareMountainLayout} from './mountain-plan.ts';
import {assignOrchestraRooms} from './orchestra-layout.ts';
import {assignOuterAreas} from './outer-areas.ts';
import {raiseOuterLandforms} from './outer-landform-plan.ts';
import {assignParallelRooms,parallelHeight} from './parallel-world.ts';
import {mountainHeight} from './mountain-terrain.ts';
import {gateFrames,planMovers} from './movers.ts';
import {UPSTAIRS,groundLift,raiseRelief,type GroundHeight,type Hill} from './relief.ts';
import {seededRandom} from './seeded-random.ts';
import {SPAWN,type Cell,type Room} from './shrine-layout.ts';
import {STAGES,sectorConnections,type StageId} from './stage-profile.ts';
import {raiseStructurePlan} from './structures/index.ts';
import {createStructureLift} from './structures/lift.ts';
import {SECOND_DECK} from './vertical-layout.ts';
/** One of the 25 places of a world: its square, what it is made of, and the drawing (`form`, `turn`) that stands on it. */
export type Sector={id:string;row:number;col:number;x1:number;x2:number;z1:number;z2:number;kind:Cell['kind'];rotation:number;variant:number;form:string;turn:number;name:string};
/** Triangles all structures of a world may have together. */
const STRUCTURE_BUDGET=36000;
const underDeck=(x:number,z:number)=>SECOND_DECK.grid.has(key(x,z));
/** So many places are tried between two frames: one or two thousandths of a second. */
const TRIES=2000;
/** Gives 25 places their kinds, so many of each as the stage wants. Most houses are done after a hundred tries; a stage with
 * many halls may need a quarter of a million, so the search keeps its own list of what is still open at each place and can
 * stop anywhere. Every new arrival at a place mixes the kinds that are left once. */
function* arrangeKinds(counts:Readonly<Partial<Record<Cell['kind'],number>>>,mix:<T>(input:readonly T[])=>T[]):Generator<undefined,Cell['kind'][]>{
  const names=Object.keys(counts) as Cell['kind'][],left=names.map(name=>counts[name]!),hall=names.indexOf('hall');
  const kinds:number[]=[],open:(number[]|undefined)[]=[];let tries=0;
  for(let at=0;at<25;){
    // The two places of the great stair stay halls; everywhere else no two neighbours are alike.
    const stair=at===12||at===13;let choices=open[at];
    if(choices){if(!stair)left[kinds[at]]++;}
    else{
      if(++tries%TRIES===0)yield;
      if(stair)choices=[hall];else{choices=[];for(let k=0;k<left.length;k++)if(left[k]>0)choices.push(k);choices=mix(choices);}
      open[at]=choices;
    }
    const next=choices.findIndex(k=>!(at%5&&at!==13&&kinds[at-1]===k||at>=5&&kinds[at-5]===k));
    if(next<0){open[at]=undefined;if(--at<0)throw new Error('Cannot arrange stage sectors');continue;}
    kinds[at]=choices[next];choices.splice(0,next+1);if(!stair)left[kinds[at]]--;at++;
  }
  return kinds.map(k=>names[k]);
}
/** Which kind of place lies where, which of them are joined and which have a fourth room. The room themes and the rooms with
 * a bead follow from the same stream, so nothing may be drawn in between. */
function* drawSectors(seed:number,stage:StageId){
  const profile=STAGES[stage],random=seededRandom(seed^profile.salt);
  const mix=<T>(input:readonly T[])=>{const a=[...input];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  const kinds=yield* arrangeKinds(profile.counts,mix);
  const connections=sectorConnections(random,profile.links),fourRooms=new Set(mix(Array.from({length:25},(_,i)=>i).filter(i=>i!==13)).slice(0,12));
  return {kinds,connections,fourRooms,mix};
}
/** A cell as one number: ten thousand of them are asked about, and joining words for each takes longer than the answer. */
const code=(x:number,z:number)=>(x+64)*128+z+64;
/** What no structure may touch: a bridge with a twin (gates may stand on both), 月見橋 with its hall, the crossings with a
 * lantern except the first one, where the path of the first court ends, and the open country. */
function untouched(plan:CorridorPlan){
  const kept=new Set(plan.lowered.map(c=>code(c.x,c.z))),moon=plan.buildings[7].form==='tsukimichi';
  plan.lanterns.forEach(([x,z],i)=>{if(i!==12)for(const [dx,dz] of [[0,0],...DIR])kept.add(code(x+dx,z+dz));});
  for(const b of plan.bridges)if(b.style==='moon'||b.second||plan.bridges.some(o=>o.second&&o.a===b.a&&o.b===b.b))for(const [x,z] of [...b.cells,b.from,b.to])kept.add(code(x,z));
  for(const c of plan.cells)if(c.section==='land'||moon&&c.building===7)kept.add(code(c.x,c.z));
  return kept;
}
/** Structures stand in gardens and beside lanes. They become part of the plan before any wall is made. */
function* addStructures(plan:CorridorPlan,rooms:readonly Room[],seed:number,stage:StageId){
  const kept=untouched(plan),garden=new Map<number,number>(),floor=new Set<number>();for(const c of plan.grid.values())floor.add(code(c.x,c.z));for(const g of plan.gardens)for(const [x,z] of g.cells)garden.set(code(x,z),g.id);
  // Two cells deep and one to either side, the ground before the rails of a great court stays free.
  const great=new Set(plan.gardens.filter(g=>g.great).map(g=>g.id)),view=new Set<number>();for(const e of plan.edges)if(e.bay==='rail'&&great.has(e.garden))for(const n of [1,2])for(const s of [-1,0,1]){const [dx,dz]=DIR[e.dir];view.add(code(e.x+dx*n+dz*s,e.z+dz*n+dx*s));}
  yield;const structures=yield* raiseStructurePlan({stage,seed,salt:0,grid:plan.grid,free:(x,z)=>!floor.has(code(x,z))&&Math.abs(x)<=46&&Math.abs(z)<=46,rooms,avoid:(x,z)=>kept.has(code(x,z)),garden:(x,z)=>garden.get(code(x,z))??-1,view:(x,z)=>view.has(code(x,z)),spawn:SPAWN,budget:STRUCTURE_BUDGET});
  adopt(plan,structures.cells.map((c):PlanCell=>{const building=buildingAt(c.x,c.z),{kind}=plan.buildings[building];return {x:c.x,z:c.z,h:c.h,kind:kind==='hall'?'passage':kind,section:'structure',building,lamp:false,sky:false};}));
  return structures;
}
type Landform=ReturnType<typeof raiseOuterLandforms<PlanCell>> extends Generator<unknown,infer O extends {regions:unknown[]}>?O['regions'][number]:never;
/** The ground storey of a world: 25 buildings in a dark garden, what stands between them, the walls around all of it and the
 * height of the ground. Every `yield` is a point where the browser may draw a frame. */
export function* raiseSectorLayout(seed=1,stage:StageId='shrine'){
  const {kinds,connections,fourRooms,mix}=yield* drawSectors(seed,stage);let landforms:(Landform&{/** Gardens and dykes close it off: its terrain needs no rim of its own. */moated:true})[]=[];
  yield;const plan=yield* raiseCorridors({seed,salt:STAGES[stage].salt,stage,kinds,connections,fourRooms,deck:underDeck,land:stage==='outer'?function*(cells,fields,rooms){
    const opened=yield* raiseOuterLandforms(cells,fields.map(b=>({id:`sector-${b.row+1}-${b.col+1}`,x1:b.cx-8,x2:b.cx+8,z1:b.cz-8,z2:b.cz+8,kind:'field',rotation:b.index%4})),rooms,c=>underDeck(c.x,c.z));
    landforms=opened.regions.map(r=>({...r,moated:true}));return {grid:opened.grid,lowered:opened.regions.flatMap(r=>r.removed)};
  }:undefined}),grid=plan.grid as Map<string,Cell>;
  yield;const withBead=new Set(mix(plan.rooms.filter(r=>['hall','stone'].includes(kinds[r.building]))).slice(0,13));
  const themes=mix(Array.from({length:87},(_,i)=>({id:'expansion-'+String(i+1).padStart(2,'0'),themeId:i>=57?NEW_HORROR_AREAS[i-57].id:undefined,style:(['tatami','ritual','store','stone'] as const)[i%4]})));
  const rooms=plan.rooms.map((r,i):Room=>({x1:r.x1,x2:r.x2,z1:r.z1,z2:r.z2,...themes[i],bead:withBead.has(r),h:Math.min(4.2,plan.grid.get(key(r.x1,r.z1))!.h)}));
  if(stage==='parallel'){for(const c of grid.values())if(c.h<8)c.h=parallelHeight(c.kind);assignParallelRooms(rooms,grid);}
  if(stage==='mountain')prepareMountainLayout(grid,rooms);
  if(stage==='ultrareal'){
    // The hotel lays its loop around the lift anew; the plan goes on knowing those cells.
    const before=new Map(grid);prepareHotelLayout(grid,rooms);for(const [k,c] of grid){const old=before.get(k);if(old&&old!==c)grid.set(k,Object.assign(old,c));}
  }
  yield;const structures=yield* addStructures(plan,rooms,seed,stage);
  yield;const envelope=yield* raiseEnvelope(grid,rooms,[],stage==='outer',plan,structures.joined);
  if(stage==='ultrareal')for(const d of envelope.doors)d.opening=1.35;
  if(stage==='circus'){
    const byCentre=new Map(envelope.obstacles.map(o=>[((o.minX+o.maxX)/2)+','+((o.minZ+o.maxZ)/2),o]));
    for(const w of envelope.walls)if(!w.open){w.h=circusWallHeight(w,rooms);const o=byCentre.get(w.x+','+w.z);if(o)o.maxY=w.h;}
  }
  yield;const relief=yield* raiseRelief(plan,seed,stage,underDeck);
  yield;assignOuterAreas(rooms,seed,stage);assignOrchestraRooms(rooms,seed,stage);if(stage==='error')assignErrorRooms(rooms,seed);
  const sectors=plan.buildings.map((b):Sector=>({id:`sector-${b.row+1}-${b.col+1}`,row:b.row,col:b.col,x1:b.cx-8,x2:b.cx+8,z1:b.cz-8,z2:b.cz+8,kind:b.kind,rotation:b.turn%4,variant:0,form:b.form,turn:b.turn,name:b.name}));
  yield;const walked=[...grid.values()];
  if(!relief.flat)for(const p of structures.placed){const c=p.cells.find(c=>c.floor);if(c)p.level=relief.lift(c.x*4,c.z*4);}
  // Rules, ways and distances stay flat; these heights are for the picture, for eyes and for a thrown bell.
  const land=groundLift(relief,stage==='mountain'?mountainHeight:undefined),raised=createStructureLift(structures),ground:GroundHeight=(x,z,floor=0)=>land(x,z,floor)+(floor<UPSTAIRS?raised(x,z)??0:0);
  const hill:Hill|null=relief.flat?null:(ax,az,ay,bx,bz,by)=>relief.blocked(ax,az,ay+(raised(ax,az)??0),bx,bz,by+(raised(bx,bz)??0));
  yield;const movers=planMovers(plan,seed,stage);yield;
  // `cells`: what the house builds; `walked`: that and the floors of the structures, for whoever walks, sees or draws a map.
  // `joined`: false between two neighbouring cells that a structure keeps apart.
  return {cells:walked.filter(c=>c.section!=='structure'),walked,grid,joined:structures.joined,...envelope,obstacles:[...envelope.obstacles,...structures.boxes,...gateFrames(movers)],movers,rooms,expansionAreas:rooms,sectors,stages:sectors,stage,connections:plan.connections,landforms,plan,relief,land,raised,ground,/** Whether the ground itself hides one body from another; asked after the walls. */hill,structures,courts:[] as {x:number;z:number;rx:number;rz:number;h:number}[],paddies:[] as {x1:number;x2:number;z1:number;z2:number}[]};
}
export const createSectorLayout=(seed=1,stage:StageId='shrine')=>atOnce(raiseSectorLayout(seed,stage));
export type SectorLayout=ReturnType<typeof createSectorLayout>;
