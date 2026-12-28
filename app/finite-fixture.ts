import * as THREE from 'three';
import {composeFinish} from './material-finish.ts';

export const FIXTURE_RADIUS=.24;

/** A finite-source approximation for the existing point-light pool. Preserve
 * inverse-square falloff at distance, without the near-field point singularity.
 * Spot lights (player flashlight and the pooled shadow cone) are untouched. */
export function finiteFixture(material:THREE.MeshStandardMaterial){
 composeFinish(material,'finite-fixture-v1',shader=>{
  const pointFalloff='getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay )';
  const finiteFalloff=`getDistanceAttenuation( sqrt( lightDistance * lightDistance + ${FIXTURE_RADIUS*FIXTURE_RADIUS} ), pointLight.distance, pointLight.decay )`;
  const lights=THREE.ShaderChunk.lights_pars_begin.replace(pointFalloff,finiteFalloff);
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_pars_begin>',lights);
 });
}

export function finiteSceneFixtures(scene:THREE.Object3D,finish:(material:THREE.MeshStandardMaterial)=>void=finiteFixture){
 scene.traverse(object=>{const mesh=object as THREE.Mesh;if(!mesh.isMesh)return;
  for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
   if(material instanceof THREE.MeshStandardMaterial)finish(material);
  }
 });
}

/** Keep delayed model completion outside the world factory's large closure.
 * Disposal releases the scene immediately, even before this microtask runs. */
export function pendingFixtureFinish(ready:Promise<void>,scene:THREE.Object3D,finish:(material:THREE.MeshStandardMaterial)=>void=finiteFixture){
 let target:THREE.Object3D|null=scene;
 return {ready:ready.then(()=>{if(target)finiteSceneFixtures(target,finish);target=null;}),cancel(){target=null;}};
}
