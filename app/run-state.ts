import {hypot2} from './spatial.ts';
import type * as THREE from 'three';
import type {CircusPlan} from './circus-types.ts';
import type {CircusRuntime} from './circus-runtime.ts';
import type {HotelElevator} from './hotel-elevator.ts';
import type {ItemPickup} from './item-bag.ts';
import type {Bead} from './magatama.ts';
import type {MirrorInventory} from './mirror-inventory.ts';
import type {MoverRuntime} from './mover-motion.ts';
import type {Obstacle,Position} from './movement.ts';
import type {NotePickup} from './note-mesh.ts';
import {NO_PACT,type PactEffects} from './pacts.ts';
import type {PlayMode} from './play-mode.ts';
import {Posture} from './posture.ts';
import {NEUTRAL_OMEN,type OmenParams} from './run-omens.ts';
import type {createSectorLayout} from './sector-layout.ts';
import type {RunStructures} from './run-structures.ts';
import type {ShrineGoal} from './shrine-goal.ts';
import type {Doors,Enemies,Enemy} from './shrine-gameplay.ts';
import type {StageId} from './stage-profile.ts';
import type {StructurePlan} from './structures/types.ts';
import type {Search,Signals} from './world-contract.ts';
import type {CueQueue} from './world-cues.ts';

/** What the builder leaves behind for a run: the house, its people and its things. None of it is replaced during a run. */
export type Place={
  stage:StageId;seed:number;camera:THREE.PerspectiveCamera;layout:ReturnType<typeof createSectorLayout>;
  /** Boxes that never move, by storey. `enemyWalls` adds the stairs, which the masks climb by themselves. */
  obstacles:Obstacle[];upperFixed:Obstacle[];thirdFixed:Obstacle[];enemyWalls:Obstacle[];
  doors:Doors;enemies:Enemies;pursuer:Enemy;goal:ShrineGoal;
  beads:Bead[];notes:NotePickup[];itemPickups:ItemPickup[];mirrors:MirrorInventory;
  torch:{readonly visible:boolean};elevator?:HotelElevator;circus?:CircusRuntime;circusPlan?:CircusPlan;
  /** The stream that chose altar, gold and mirrors; the finale and the place of waking go on drawing from it. */
  random:()=>number;placeName:(p:Position,elevation:number)=>string;
  search:Search;signals:Signals;cues:CueQueue;
  /** What stands in the house beside its rooms, and how high its floors are drawn; null where there is none. */
  structures?:StructurePlan;raised:(x:number,z:number)=>number|null;
  /** Lamps that a structure turns up and down. */
  house?:{readonly lamps:readonly {readonly power?:number}[];readonly namedLamps:ReadonlyMap<string,readonly number[]>};
  /** What moves in the structures and answers a hand; the rules add it themselves. */
  works?:RunStructures;
  /** Moon doors, bell gates and blinds in motion; the rules add them as well. */
  movers?:MoverRuntime;
};
/** This moment, as all parts of a run see it. One object, changed in place; the part named with a field is the only one
 * that writes it. */
export type Moment={
  /** The run itself. `awake`: the masks live in this step, for it is no gallery and time is running. */
  mode:PlayMode;omen:OmenParams;awake:boolean;/** seconds of it that have passed */seconds:number;
  /** Body and rides: the height of the floor under the visitor. Ground: what stands in their way there. */
  elevation:number;walls:Obstacle[];readonly posture:Posture;
  /** Threat: somebody is after the visitor, and how many masks may follow a noise at the same time. */
  hunted:boolean;hearers:number;
  /** Altar: what the pacts have changed. */
  fx:PactEffects;
};
export const createMoment=():Moment=>({mode:'normal',omen:NEUTRAL_OMEN,awake:false,seconds:0,elevation:0,walls:[],posture:new Posture(),hunted:false,hearers:0,fx:NO_PACT});
/** On the lift or the cart, or in the air: the legs, the hands and the bell have to wait. */
export const riding=({elevator,circus,works}:Pick<Place,'elevator'|'circus'|'works'>)=>!!elevator?.riding||!!circus?.riding||!!works?.riding;
/** Metres over the ground, whatever the storeys. */
export const apart=(a:Position,b:Position)=>hypot2(a.x-b.x,a.z-b.z);
