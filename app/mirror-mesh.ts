import type * as THREE from 'three';
import type {MirrorPickup} from './mirror-inventory.ts';
import type {Relics} from './relics/relics.ts';
/** Cast bronze hand mirrors on their cords. `relics.step` moves them. */
export function createMirrorMeshes(scene:THREE.Scene,pickups:MirrorPickup[],relics:Relics){
 const meshes=pickups.map(p=>relics.hang(scene,'mirror-pickup','mirror','mirror',p));
 return {update(){},dispose(){for(const m of meshes)m.removeFromParent();}};
}
