import * as THREE from 'three';
import {stairRails,upperDoors} from './annex.ts';
import {assetPath} from './asset-path.ts';
import {BuildProgress} from './build-progress.ts';
import {createCircusPlan} from './circus-plan.ts';
import {CircusRuntime} from './circus-runtime.ts';
import {START,chooseAltar} from './finale-room.ts';
import {raiseHouse,type House} from './house/raise.ts';
import {HotelElevator} from './hotel-elevator.ts';
import {hotelLiftBlockers} from './hotel-layout.ts';
import {MirrorInventory} from './mirror-inventory.ts';
import {MINE_SPEED,createMountainPlan} from './mountain-plan.ts';
import {createPlaceNames} from './place-names.ts';
import {placeEverything} from './placement.ts';
import {raiseSectorLayout} from './sector-layout.ts';
import {seededRandom} from './seeded-random.ts';
import {ShrineGoal} from './shrine-goal.ts';
import {Doors} from './shrine-gameplay.ts';
import type {StageId} from './stage-profile.ts';
import {Torch} from './torch.ts';
import {maskPace} from './structures/crouch.ts';
import {fallHeight} from './structures/ride.ts';
import type {Signals} from './world-contract.ts';
import {CueQueue} from './world-cues.ts';
import {breath,shown} from './warm-up.ts';
import {createRules} from './world-rules.ts';
import {raiseSearch} from './world-search.ts';
import {openStage,raiseView,type Stage} from './world-view.ts';
/** Several parts of one world as a single object; getters stay getters. */
const joined=<A extends object,B extends object,C extends object>(a:A,b:B,c:C)=>Object.defineProperties({},{...Object.getOwnPropertyDescriptors(a),...Object.getOwnPropertyDescriptors(b),...Object.getOwnPropertyDescriptors(c)}) as A&B&C;
/** The place as such, before anybody plays in it: the plan, the house on it, who walks there and what lies about, and what
 * can be found out in the dark. */
export function* raisePlace({stage,scene,budget,offline,lit}:Stage,seed:number){
  const mountain=stage==='mountain',hotel=stage==='ultrareal';
  yield;const layout=yield* raiseSectorLayout(seed,stage),doors=new Doors([...layout.doors,...upperDoors].map(d=>hotel?{...d,opening:1.35}:d)),obstacles=[...layout.obstacles,...doors.frames,...stairRails];
  yield 'start';
  const elevator=hotel?new HotelElevator():undefined,circusPlan=mountain?createMountainPlan(layout):stage==='circus'?createCircusPlan(seed,layout):undefined;
  // One stream for the whole run: it chooses the altar's room, then gold, mirrors, the finale and the places of waking.
  const random=seededRandom(seed^0x918237),altarRooms=layout.expansionAreas.filter(r=>!r.bead&&r.x2-r.x1===2&&r.z2-r.z1===2),altarRoom=chooseAltar(layout.plan,altarRooms,layout.doors,random(),START,layout.structures.joined).room;
  const goal=new ShrineGoal({x:(altarRoom.x1+altarRoom.x2)*2,z:(altarRoom.z1+altarRoom.z2)*2-15.5},.7);
  const {structures}=layout,house=yield* raiseHouse({stage,seed,scene,layout,obstacles,mobile:budget.mobile,offline,altarRoomId:altarRoom.id,lit,circusPlan,elevator,structures});
  obstacles.push(...goal.walls,...(hotel?hotelLiftBlockers():[]));let whole=false;
  try{
    const things=yield* placeEverything({stage,seed,layout,doors,obstacles,goal,random});
    const signals:Signals={},cues=new CueQueue(),placeName=createPlaceNames(stage,layout);
    const {raised}=layout;if(structures){const {enemies}=things;enemies.paceAt=maskPace(structures,raised);enemies.aloft=e=>{const f=enemies.flights.get(e.id);return f&&f.clock>f.wait?fallHeight(raised(f.from.x,f.from.z)??0,raised(f.to.x,f.to.z)??0,f.clock-f.wait,f.seconds)-(raised(e.position.x,e.position.z)??0):0;};}
    const search=yield* raiseSearch({...things,stage,seed,layout,doors,goal,circusPlan,lamps:house.lamps,namedLamps:house.namedLamps,obstacles,placeName,signals,cues});
    whole=true;return {...things,structures,raised,stage,seed,layout,doors,obstacles,elevator,circusPlan,random,goal,house,placeName,signals,cues,search};
  }finally{if(!whole)vacate(house);}
}
/** Models that are still on their way to a house nobody will enter must not arrive. */
function vacate({hotelBeds,scannedProps,shrubs}:House){for(const late of [hotelBeds,scannedProps,shrubs])late.dispose();}
/** Takes down a world that was called off half-way. Nothing of it was drawn yet, so the graphics card only holds the picture
 * that surfaces reflect; the canvas gives its context back at once. */
function abandon({environment,renderer,offline}:Pick<Stage,'renderer'|'offline'>&Partial<Pick<Stage,'environment'>>){environment?.dispose();renderer.dispose();if(!offline)renderer.forceContextLoss();}
/** The picture of the world, and whether its shaders and pictures are being made ready right now. Whoever draws it meanwhile, or lets
 * the visitor walk, makes the page wait for each of them in turn. */
function readied<V extends {prepare(report?:(share:number)=>void):Promise<void>}>(view:V){
  const {prepare}=view;let works=0,share=1,calls=0;
  return Object.defineProperties(view,{
    prepare:{value:async(report?:(share:number)=>void)=>{works++;share=0;const call=++calls;try{
      // In the middle of a night somebody has just pressed something and must see that it was heard; of two presses the later one counts.
      if(call>1){await shown();if(call!==calls)return;}
      await prepare(done=>{share=done;report?.(done);});}finally{works--;}}},
    /** Null when everything is ready, otherwise how far it has come. */preparing:{get:()=>works?share:null,enumerable:true,configurable:true},
  }) as V&{readonly preparing:number|null};
}
/** Builds the place piece by piece, then the rules of a run and the picture of it. Every `yield` is a point where the
 * browser may draw a frame before going on, or where the whole thing may be called off. */
export function* raiseWorld(canvas:HTMLCanvasElement,rendererOverride:THREE.WebGLRenderer|undefined,seed:number,stage:StageId){
  // The function itself: a new one made here would keep the renderer of this world, and with it the world, until the next one.
  THREE.DefaultLoadingManager.setURLModifier(assetPath);
  let begun:THREE.WebGLRenderer|undefined,open:Stage;
  // Even an empty stage may fail, and a page that leaves such contexts behind soon gets no new one.
  try{open=openStage(canvas,rendererOverride,stage,r=>{begun=r;});}catch(error){if(begun)abandon({renderer:begun,offline:!!rendererOverride});throw error;}
  const {scene,camera,renderer}=open,mountain=stage==='mountain';let house:House|undefined,finished=false;
  try{
    const place=yield* raisePlace(open,seed),{circusPlan,mirrorPickups}=place;house=place.house;open.lift=place.layout.land;open.ground=place.layout.ground;
    const circus=circusPlan?new CircusRuntime(circusPlan,mountain?{maxSpeed:MINE_SPEED,acceleration:8,braking:10}:undefined):undefined;
    yield;const torch=new Torch(scene);yield;const rules=createRules({...place,camera,mirrors:new MirrorInventory(mirrorPickups),torch,circus});
    yield 'rules';
    const view=yield* raiseView({...place,house,open,rules,torch,circus});
    finished=true;return joined({renderer,scene,camera,layout:place.layout,stage,ground:place.layout.ground},rules.surface,readied(view));
  }finally{if(!finished){if(house)vacate(house);abandon(open);}}
}
/** The whole place at once. */
export function createWorld(canvas:HTMLCanvasElement,rendererOverride?:THREE.WebGLRenderer,seed=Math.floor(Math.random()*0xffffffff),stage:StageId='shrine'){
  const work=raiseWorld(canvas,rendererOverride,seed,stage);for(;;){const step=work.next();if(step.done)return step.value;}
}
export type ShrineWorld=ReturnType<typeof createWorld>;
type BuildOptions={seed?:number;stage?:StageId;/** Asked between two slices. */cancelled?:()=>boolean;/** Milliseconds of work between two frames. */slice?:number;/** How far the work has come, 0–1, and which part of it is being done. */report?:(share:number,step:string)=>void};
/** The same place, built between frames: the page keeps moving and may change its mind. Resolves to null when cancelled. */
export async function buildWorld(canvas:HTMLCanvasElement,{seed=Math.floor(Math.random()*0xffffffff),stage='shrine',cancelled=()=>false,slice=10,report}:BuildOptions={}){
  const work=raiseWorld(canvas,undefined,seed,stage),progress=new BuildProgress();let from=performance.now();
  // However this ends, a place that is not finished is taken down; for a finished one there is nothing left to do.
  try{
    for(;;){
      const step=work.next();if(step.done){try{report?.(1,progress.part);}catch(error){step.value.dispose();step.value.renderer.forceContextLoss();throw error;}return step.value;}
      progress.step(step.value);if(performance.now()-from<slice)continue;
      report?.(progress.share,progress.part);await breath();
      if(cancelled())return null;from=performance.now();
    }
  }finally{work.return(undefined as never);}
}
