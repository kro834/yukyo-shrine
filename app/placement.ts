import {STAIRS,UPPER_HEIGHT,stairRails,upperBarriers,upperPartitions} from './annex.ts';
import {LEASH} from './enemy-rules.ts';
import {guardPost} from './guard-post.ts';
import {hotelLiftBlockers} from './hotel-layout.ts';
import {SLOW,beadRooms,dealFinds,findPlaces,goldLies,lanes,redStrays} from './find-places.ts';
import type {ItemPickup} from './item-bag.ts';
import {LORE} from './lore.ts';
import {chooseReadableMagatama,placeMagatama,raiseRedMagatama} from './magatama.ts';
import type {MirrorPickup} from './mirror-inventory.ts';
import type {Obstacle,Position} from './movement.ts';
import {gatedCells,landingOf} from './movers.ts';
import type {NotePickup} from './note-mesh.ts';
import type {createSectorLayout} from './sector-layout.ts';
import {seededRandom} from './seeded-random.ts';
import type {ShrineGoal} from './shrine-goal.ts';
import {Enemies,raiseWays,type Doors} from './shrine-gameplay.ts';
import {SPAWN} from './shrine-layout.ts';
import {pointHits} from './spatial.ts';
import type {StageId} from './stage-profile.ts';
import {SECOND_DECK,THIRD_DECK,deckFurnitureWalls,highCaps,highRails} from './vertical-layout.ts';
/** Who walks a stage, where it is not the usual company. */
const COMPANY:Partial<Record<StageId,ConstructorParameters<typeof Enemies>[2]>>={ultrareal:['hotelStaff','hotelGuest'],error:['errorWatch','errorWeep'],parallel:['parallax','crusher','parallax','warden']};
export type PlacementSite={stage:StageId;seed:number;layout:ReturnType<typeof createSectorLayout>;doors:Doors;obstacles:Obstacle[];goal:ShrineGoal;
  /** The run's own stream: gold, mirrors, the finale and the places of waking are drawn from it in this order. */
  random:()=>number};
/** Who walks the house and what lies in it, chosen from the seed alone. Every `yield` lets the browser draw a frame. */
export function* placeEverything({stage,seed,layout,doors,obstacles,goal,random}:PlacementSite){
  const hotel=stage==='ultrareal',lift=hotel?hotelLiftBlockers():[];
  const enemyWalls=[...obstacles,...STAIRS];
  // The first question makes the index of thousands of walls: asked apart, it does not lengthen the next step.
  pointHits(enemyWalls,SPAWN.x,SPAWN.z,0);
  yield 'walls';
  /** Bridges that the bell can shut: whoever wants something there would stand before a gate. */
  const shuts=gatedCells(layout.movers,layout.plan),gated=(p:Position)=>shuts.has(Math.round(p.x/4)+','+Math.round(p.z/4));
  /** Water, low passages, gates and landings: nobody lives there, nothing lies there. */
  const barred=(p:Position)=>gated(p)||layout.structures.reserved(Math.round(p.x/4),Math.round(p.z/4)),house=(p:Position)=>layout.structures.at(Math.round(p.x/4),Math.round(p.z/4))<0;
  const ways=yield* raiseWays(layout.walked,enemyWalls),enemies=new Enemies(layout.walked,enemyWalls,COMPANY[stage],barred,ways),halls=[...enemies.nodes.values()].filter(house);enemies.humanMotion=hotel;enemies.hill=layout.hill;enemies.aside=p=>{const bank=landingOf(layout.movers,layout.plan,p.x,p.z);return bank&&{x:bank[0]*4,z:bank[1]*4};};
  const upperFixed=[...lift,...SECOND_DECK.walls,...deckFurnitureWalls(4.8),...highRails,...upperPartitions,...upperBarriers,...stairRails,...doors.framesFor(UPPER_HEIGHT)];
  const thirdFixed=[...lift,...THIRD_DECK.walls,...deckFurnitureWalls(9.6),...highRails,...highCaps];
  yield 'enemies';
  // Metres of path between any two places, asked of the very net on which the masks walk. The altar is where one stands before it: its body lets nobody look out of its middle.
  const pathsTo=(p:Position)=>enemies.pathsTo(p),fromSpawnOnFoot=pathsTo(SPAWN),before={x:goal.altar.x,z:goal.altar.z-2},toAltar=pathsTo(before),pace=hotel?SLOW:1,open=lanes(halls,layout);
  const beads=placeMagatama(layout.rooms,obstacles,upperFixed,beadRooms(layout,fromSpawnOnFoot,goal.altar,pace));
  yield 'blue beads';
  /** Metres by which six places miss what the night asks of the red ones. */
  const fields=new Map<string,ReturnType<typeof pathsTo>>(),kept=(p:Position)=>{const k=p.x+','+p.z;let f=fields.get(k);if(!f)fields.set(k,f=pathsTo(p));return f;};
  const strays=(places:readonly Position[])=>redStrays(places,fromSpawnOnFoot,toAltar,kept,pace);
  beads.push(...yield* raiseRedMagatama(layout.cells.filter(c=>!shuts.has(c.x+','+c.z)),open,obstacles,seededRandom(seed^0x5231),strays));
  yield 'red beads';
  const goldPoints=open.filter(p=>layout.grid.get(Math.round(p.x/4)+','+Math.round(p.z/4))?.kind==='yokocho'&&!gated(p)&&!pointHits(obstacles,p.x,p.z,1));
  if(!goldPoints.length)throw new Error('No accessible gold location');
  const goldPosition=chooseReadableMagatama(goldLies(goldPoints,fromSpawnOnFoot,toAltar,pace),open,obstacles,random);
  yield 'gold';
  // The strongest walker keeps the gold: near enough to be met there, never on top of it. Where no such post exists it
  // starts at the far end of the gold alleys.
  const pursuer=enemies.actors.find(e=>e.kind==='danger')??enemies.actors.find(e=>e.kind==='errorWeep'&&e.homeFloor===0)??enemies.actors[0],fromSpawn=(p:Position)=>Math.hypot(p.x-SPAWN.x,p.z-SPAWN.z);
  const home=guardPost(goldPosition,new Map([...enemies.nodes].filter(([k])=>!shuts.has(k))),enemies.pathsTo(goldPosition),SPAWN,goal.altar)??goldPoints.reduce((a,b)=>fromSpawn(a)>fromSpawn(b)?a:b);
  pursuer.home={...home};pursuer.position={...home};pursuer.leash={home:pursuer.home,metres:LEASH};
  beads.push({id:'gold-yokocho',position:goldPosition,floor:0,color:'gold',collected:false,offered:false,home:{...goldPosition,floor:0}});
  enemies.addPatrolTargets([...beads.map(b=>({id:'room:'+b.id,position:b.position,floor:b.floor})),...layout.expansionAreas.map(r=>({id:r.id,position:{x:(r.x1+r.x2)*2,z:(r.z1+r.z2)*2},floor:0}))]);
  yield 'post';
  // As many numbers as there are stops, as ever: the last night and the places of waking are drawn from the same stream after them.
  const lots=enemies.patrolTargets.filter(t=>t.floor>0||Math.hypot(t.point.x-goal.altar.x,t.point.z-goal.altar.z)>8).map(t=>({...t,random:random()})).sort((a,b)=>a.random-b.random);
  const places=yield* findPlaces({layout,walls:obstacles,pathsTo,nodes:enemies.nodes,spawn:SPAWN,altar:goal.altar,beads,barred});
  yield 'places';
  const finds=dealFinds(places,lots.filter(t=>t.floor>0).map(t=>({point:t.point,floor:t.floor})),beads,LORE[stage].notes.length,seededRandom(seed^0x4e07e5));
  const mirrorPickups:MirrorPickup[]=finds.mirrors.map((s,i)=>({id:'mirror-'+i,position:{...s.point},floor:s.floor,collected:false}));
  const notes:NotePickup[]=finds.notes.map((s,i)=>({id:LORE[stage].notes[i].id,position:{...s.point},floor:s.floor,collected:false}));
  // Tools: a bell to move patrols before they see you, a ward to turn a chase into a doorway trap.
  const itemPickups:ItemPickup[]=finds.tools.map((s,i)=>({id:'item-'+i,kind:s.kind,position:{...s.point},floor:s.floor,collected:false}));
  yield 'items';
  return {enemies,enemyWalls,pursuer,upperFixed,thirdFixed,beads,mirrorPickups,notes,itemPickups};
}
export type Placement=ReturnType<typeof placeEverything> extends Generator<unknown,infer P>?P:never;
