import {STAIRS,UPPER_HEIGHT,stairRails,upperBarriers,upperPartitions} from './annex.ts';
import {LEASH} from './enemy-rules.ts';
import {guardPost} from './guard-post.ts';
import {hotelLiftBlockers} from './hotel-layout.ts';
import {placeItemPickups} from './item-bag.ts';
import {LORE,placeNotes} from './lore.ts';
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
  const beads=placeMagatama(layout.rooms,obstacles,upperFixed);
  yield 'blue beads';
  const reds=(cells:typeof layout.cells)=>raiseRedMagatama(cells,halls,obstacles,seededRandom(seed^0x5231)),red=yield* reds(layout.cells);
  // Only what would lie on such a bridge moves. Were its cells left out from the beginning, the same number would point to another place
  // in every red kind that has one, and no house would hold the beads it held.
  if(red.some(b=>gated(b.position))){const aside=yield* reds(layout.cells.filter(c=>!shuts.has(c.x+','+c.z)));red.forEach((b,i)=>{if(gated(b.position))red[i]=aside[i];});}
  beads.push(...red);
  yield 'red beads';
  const goldPoints=halls.filter(p=>layout.grid.get(Math.round(p.x/4)+','+Math.round(p.z/4))?.kind==='yokocho'&&!pointHits(obstacles,p.x,p.z,1)),freeGold=goldPoints.filter(p=>!gated(p));
  if(!freeGold.length)throw new Error('No accessible gold location');
  // One number, asked twice where the first answer lies on such a bridge.
  const lot=random(),choose=(points:Position[])=>chooseReadableMagatama(points,halls,obstacles,()=>lot),first=choose(goldPoints),goldPosition=gated(first)?choose(freeGold):first;
  yield 'gold';
  // The strongest walker keeps the gold: near enough to be met there, never on top of it. Where no such post exists it
  // starts at the far end of the gold alleys.
  const pursuer=enemies.actors.find(e=>e.kind==='danger')??enemies.actors.find(e=>e.kind==='errorWeep'&&e.homeFloor===0)??enemies.actors[0],fromSpawn=(p:Position)=>Math.hypot(p.x-SPAWN.x,p.z-SPAWN.z);
  const home=guardPost(goldPosition,new Map([...enemies.nodes].filter(([k])=>!shuts.has(k))),enemies.pathsTo(goldPosition),SPAWN,goal.altar)??freeGold.reduce((a,b)=>fromSpawn(a)>fromSpawn(b)?a:b);
  pursuer.home={...home};pursuer.position={...home};pursuer.leash={home:pursuer.home,metres:LEASH};
  beads.push({id:'gold-yokocho',position:goldPosition,floor:0,color:'gold',collected:false,offered:false,home:{...goldPosition,floor:0}});
  enemies.addPatrolTargets([...beads.map(b=>({id:'room:'+b.id,position:b.position,floor:b.floor})),...layout.expansionAreas.map(r=>({id:r.id,position:{x:(r.x1+r.x2)*2,z:(r.z1+r.z2)*2},floor:0}))]);
  yield 'post';
  const mirrorPoints=enemies.patrolTargets.filter(t=>t.floor>0||Math.hypot(t.point.x-goal.altar.x,t.point.z-goal.altar.z)>8).map(t=>({...t,random:random()})).sort((a,b)=>a.random-b.random);
  const mirrorPickups:MirrorPickup[]=[];
  for(const floor of [0,4.8,9.6])for(const t of mirrorPoints.filter(t=>Math.abs(t.floor-floor)<.3)){
    if(mirrorPickups.filter(p=>p.floor===floor).length>=4)break;
    if(mirrorPickups.some(p=>p.floor===floor&&Math.hypot(p.position.x-t.point.x,p.position.z-t.point.z)<15))continue;
    mirrorPickups.push({id:'mirror-'+mirrorPickups.length,position:{...t.point},floor,collected:false});
  }
  yield 'mirrors';
  const taken=[{position:SPAWN,floor:0,radius:16},{position:goal.altar,floor:0,radius:10},...beads.map(b=>({position:b.position,floor:b.floor,radius:5})),...mirrorPickups.map(m=>({position:m.position,floor:m.floor,radius:6}))];
  const noteSites=placeNotes(enemies.patrolTargets,taken,seededRandom(seed^0x4e07e5),LORE[stage].notes.length);
  const notes:NotePickup[]=noteSites.map((site,i)=>({id:LORE[stage].notes[i].id,position:site.point,floor:site.floor,collected:false}));
  yield 'notes';
  // Tools: a bell to move patrols before they see you, a ward to turn a chase into a doorway trap.
  const itemPickups=placeItemPickups(enemies.patrolTargets,[...taken,...noteSites.map(n=>({position:n.point,floor:n.floor,radius:5}))],seededRandom(seed^0x1e3a),4);
  yield 'items';
  return {enemies,enemyWalls,pursuer,upperFixed,thirdFixed,beads,mirrorPickups,notes,itemPickups};
}
export type Placement=ReturnType<typeof placeEverything> extends Generator<unknown,infer P>?P:never;
