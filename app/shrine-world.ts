import * as THREE from 'three';
import {stairRails,upperDoors} from './annex.ts';
import {assetPath} from './asset-path.ts';
import {createCircusPlan} from './circus-plan.ts';
import {CircusRuntime} from './circus-runtime.ts';
import {raiseHouse} from './house/raise.ts';
import {HotelElevator} from './hotel-elevator.ts';
import {hotelLiftBlockers} from './hotel-layout.ts';
import {MirrorInventory} from './mirror-inventory.ts';
import {MINE_SPEED,createMountainPlan} from './mountain-plan.ts';
import {mountainHeight} from './mountain-terrain.ts';
import {createPlaceNames} from './place-names.ts';
import {placeEverything} from './placement.ts';
import {createSectorLayout} from './sector-layout.ts';
import {seededRandom} from './seeded-random.ts';
import {ShrineGoal} from './shrine-goal.ts';
import {Doors} from './shrine-gameplay.ts';
import type {StageId} from './stage-profile.ts';
import {Torch} from './torch.ts';
import type {Signals} from './world-contract.ts';
import {CueQueue} from './world-cues.ts';
import {createRules} from './world-rules.ts';
import {raiseSearch} from './world-search.ts';
import {openStage,raiseView} from './world-view.ts';
/** Several parts of one world as a single object; getters stay getters. */
const joined=<A extends object,B extends object,C extends object>(a:A,b:B,c:C)=>Object.defineProperties({},{...Object.getOwnPropertyDescriptors(a),...Object.getOwnPropertyDescriptors(b),...Object.getOwnPropertyDescriptors(c)}) as A&B&C;
/** Builds the place piece by piece: plan, house, people and things, then the rules of a run and the picture of it.
 * Every `yield` is a point where the browser may draw a frame before going on. */
export function* raiseWorld(canvas:HTMLCanvasElement,rendererOverride:THREE.WebGLRenderer|undefined,seed:number,stage:StageId,began?:(renderer:THREE.WebGLRenderer)=>void){
  THREE.DefaultLoadingManager.setURLModifier(url=>assetPath(url));
  const open=openStage(canvas,rendererOverride,stage,began),{scene,camera,renderer,budget,offline,lit}=open,mountain=stage==='mountain',hotel=stage==='ultrareal';
  const layout=createSectorLayout(seed,stage),doors=new Doors([...layout.doors,...upperDoors].map(d=>hotel?{...d,opening:1.35}:d)),obstacles=[...layout.obstacles,...doors.frames,...stairRails];
  yield;
  const elevator=hotel?new HotelElevator():undefined,circusPlan=mountain?createMountainPlan(layout):stage==='circus'?createCircusPlan(seed,layout):undefined;
  const circus=circusPlan?new CircusRuntime(circusPlan,mountain?{maxSpeed:MINE_SPEED,acceleration:8,braking:10}:undefined):undefined;
  // One stream for the whole run: it chooses the altar's room, then gold, mirrors, the finale and the places of waking.
  const random=seededRandom(seed^0x918237),altarRooms=layout.expansionAreas.filter(r=>!r.bead&&r.x2-r.x1===2&&r.z2-r.z1===2),altarRoom=altarRooms[Math.floor(random()*altarRooms.length)];
  const goal=new ShrineGoal({x:(altarRoom.x1+altarRoom.x2)*2,z:(altarRoom.z1+altarRoom.z2)*2-15.5},.7);
  const house=yield* raiseHouse({stage,seed,scene,layout,obstacles,mobile:budget.mobile,offline,altarRoomId:altarRoom.id,lit,circusPlan,elevator});
  obstacles.push(...goal.walls,...(hotel?hotelLiftBlockers():[]));
  const things=yield* placeEverything({stage,seed,layout,doors,obstacles,goal,random});
  const signals:Signals={},cues=new CueQueue(),placeName=createPlaceNames(stage,layout);
  const search=yield* raiseSearch({...things,stage,seed,layout,doors,goal,circusPlan,lamps:house.lamps,obstacles,placeName,signals,cues});
  const torch=new Torch(scene),rules=createRules({...things,search,signals,cues,stage,seed,camera,layout,obstacles,doors,goal,mirrors:new MirrorInventory(things.mirrorPickups),torch,elevator,circus,circusPlan,random,placeName});
  yield 'rules';
  const view=yield* raiseView({...things,search,signals,open,layout,house,rules,doors,goal,torch,circus,elevator});
  return joined({renderer,scene,camera,layout,stage,terrainHeight:mountain?mountainHeight:(_z:number)=>0},rules.surface,view);
}
/** The whole place at once. */
export function createWorld(canvas:HTMLCanvasElement,rendererOverride?:THREE.WebGLRenderer,seed=Math.floor(Math.random()*0xffffffff),stage:StageId='shrine'){
  const work=raiseWorld(canvas,rendererOverride,seed,stage);for(;;){const step=work.next();if(step.done)return step.value;}
}
export type ShrineWorld=ReturnType<typeof createWorld>;
/** The same place, built between frames: the page keeps moving and may change its mind. Resolves to null when cancelled. */
export async function buildWorld(canvas:HTMLCanvasElement,{seed=Math.floor(Math.random()*0xffffffff),stage='shrine' as StageId,cancelled=()=>false,slice=14}:{seed?:number;stage?:StageId;cancelled?:()=>boolean;slice?:number}={}){
  let renderer:THREE.WebGLRenderer|undefined;const work=raiseWorld(canvas,undefined,seed,stage,r=>{renderer=r;});let from=performance.now();
  for(;;){
    const step=work.next();if(step.done)return step.value;if(performance.now()-from<slice)continue;
    await new Promise<void>(resolve=>setTimeout(resolve,0));if(cancelled()){work.return(undefined as never);renderer?.dispose();renderer?.forceContextLoss();return null;}from=performance.now();
  }
}
