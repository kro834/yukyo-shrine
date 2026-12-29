import * as THREE from 'three';
import {ringClear,ringSpots} from '../altar-ring.ts';
import {createBurstFan} from '../burst-fan.ts';
import {createCrossingLanterns} from '../crossing-lantern-mesh.ts';
import {createDoorGlow} from '../door-glow-mesh.ts';
import {createDoorLeaves,type DoorLook} from '../door-leaves.ts';
import {raiseGoalMeshes} from '../goal-mesh.ts';
import {hotelDoors} from '../hotel-doors.ts';
import type {House} from '../house/raise.ts';
import {materialTone} from '../material-tone.ts';
import type {Obstacle} from '../movement.ts';
import type {Relics} from '../relics/relics.ts';
import type {createSectorLayout} from '../sector-layout.ts';
import type {Doors} from '../shrine-gameplay.ts';
import {GOAL,type ShrineGoal} from '../shrine-goal.ts';
import type {StageId} from '../stage-profile.ts';
import {surfaceTag} from '../surface-tag.ts';
import type {RulesView,Search,Signals} from '../world-contract.ts';
import type {Sees} from './outlook.ts';
import type {Stage} from './stage.ts';

type Layout=ReturnType<typeof createSectorLayout>;
const DOOR_LOOK:Partial<Record<StageId,DoorLook>>={orchestra:'gothic',parallel:'modern',mountain:'modern'};
/** Offered beads leave the hand one after the other: where the hand is, seen from the eye, and the seconds between two. */
const HAND=new THREE.Vector3(0,-.35,-.6),ONE_BY_ONE=.12;
/** Sliding leaves everywhere, hinged ones in the hotel. */
export function createDoors({scene,stage,lit,lift}:Stage,doors:Doors,{mats}:House){
  if(stage==='ultrareal')return {...hotelDoors(scene,doors,mats.parallelPaint,mats.hotelOak,mats.hotelBrass,lift),arrived:Promise.resolve(),rehearse:(draw:()=>void)=>draw()};
  const look=DOOR_LOOK[stage]??'paper';
  // The timber of a door is the timber of its house; concrete keeps its own colour.
  return createDoorLeaves(scene,doors.states,look,m=>{if(look!=='modern')materialTone(m,stage,m.name);lit(m);surfaceTag(m);},lift);
}
/** The room of the rite: altar, gate and the nine candles around them. */
export function* createRite({open,layout,goal,now,signals,walls,relics}:{/** The real beads for the altar; plain ones hang there without it. */relics?:Relics;open:Stage;layout:Layout;goal:ShrineGoal;now:RulesView;signals:Signals;walls:readonly Obstacle[]}){
  const {scene,look,lit,lift,camera}=open,{altar}=goal,room=layout.expansionAreas.find(r=>altar.x>r.x1*4-2&&altar.x<r.x2*4+2&&altar.z>r.z1*4-2&&altar.z<r.z2*4+2)!;
  let still=false;const spots=ringSpots(altar,room,ringClear(walls)),hand=new THREE.Vector3();
  const meshes=yield* raiseGoalMeshes(scene,goal,{spots,look,lessMotion:()=>still,finish:lit,height:room.h,ground:lift,bead:relics?.offered});
  signals.offered=(had,used)=>{
    let n=0;hand.copy(HAND).applyQuaternion(camera.quaternion).add(camera.position);
    for(const colour of ['blue','red','gold'] as const)for(let i=0;i<used[colour];i++)meshes.offer(colour,had[colour]+i,hand,now.environmentTime/1000+ONE_BY_ONE*n++);
  };
  return {
    /** With `lessMotion` no candle flickers. */
    step(sees:Sees,lessMotion:boolean){
      // In the open nothing stands before it, but from here on the haze lets a thousandth through: fifty thousand triangles that nobody can see.
      still=lessMotion;meshes.show(Math.hypot(altar.x-camera.position.x,altar.z-camera.position.z)<2.6/look.density&&(sees(altar.x,altar.z,0)||spots.some(p=>sees(p.x,p.z,0))||sees(goal.offset.x,goal.offset.z+GOAL.z,0)));
      meshes.update(now.altar(),now.environmentTime/1000);
    },
    dispose:meshes.dispose,
  };
}
/** Light that belongs to no lamp: crossing lanterns with their flames, beads that shine through closed doors, and the flash on
 * the floor. */
export function createSigns({open,now,search}:{open:Stage;now:RulesView;search:Search}){
  const {scene,stage,camera,lit,lift}=open,{sites,glow}=search;
  const lanterns=createCrossingLanterns(scene,sites,{finish:m=>{lit(m);surfaceTag(m);},lift}),fan=createBurstFan(scene,lift);
  const doors=createDoorGlow(scene,glow.doors,stage!=='ultrareal'&&!DOOR_LOOK[stage],{width:stage==='ultrareal'?1.25:2.9,lift});
  let clock=0;
  return {
    flash(soft:boolean){fan.fire(camera.position,camera.rotation.y,now.elevation,clock,soft);},
    /** The flash runs on the clock of the picture: it must not hang in the air while the time of the place stands still. */
    step(time:number,sees:Sees){clock=time/1000;const seconds=now.environmentTime/1000;lanterns.update(search.lanterns,seconds,sees);doors.update(glow.data,glow.count,seconds);fan.update(clock);},
    dispose(){lanterns.dispose();doors.dispose();fan.dispose();},
  };
}
