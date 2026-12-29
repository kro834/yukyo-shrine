import * as THREE from 'three';
import {CircusRuntime} from '../app/circus-runtime.ts';
import {MirrorInventory} from '../app/mirror-inventory.ts';
import {MINE_SPEED} from '../app/mountain-plan.ts';
import type {StageId} from '../app/stage-profile.ts';
import {createRules} from '../app/world-rules.ts';
import {raisedPlace} from './raised-place.ts';
/** The real place and the real rules of a run in it, without the picture: what a whole night needs that nobody looks at. */
export function raisedRun(stage:StageId,seed:number){
  const place=raisedPlace(stage,seed),{circusPlan,enemies,mirrorPickups}=place,camera=new THREE.PerspectiveCamera(),torch={visible:true};camera.rotation.order='YXZ';
  const circus=circusPlan&&new CircusRuntime(circusPlan,stage==='mountain'?{maxSpeed:MINE_SPEED,acceleration:8,braking:10}:undefined);
  const {surface,view}=createRules({...place,camera,mirrors:new MirrorInventory(mirrorPickups),torch,circus});
  return {place,w:surface,view,camera,torch,enemies,stops:enemies.patrolTargets};
}
export type RaisedRun=ReturnType<typeof raisedRun>;
