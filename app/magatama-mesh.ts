import type * as THREE from 'three';
import {lieOn} from './ground-tilt.ts';
import type {Bead} from './magatama.ts';
import type {GroundHeight} from './relief.ts';
import type {Relics} from './relics/relics.ts';
/** How far from its middle a bead lies on the cloth, and how high above the floor: half its thickness and the cloth. */
const ON_CLOTH=.20,HEIGHT={blue:.042,red:.036,gold:.066} as const;
/** Beads that lie farther than this from the cloth belong to another capture. */
const SPREAD=.5;
/** Beads hang on cords; what a capture leaves behind lies together on one spread cloth, under an upright line with paper
 * streamers that can be seen from across a hall. Call `update` after `relics.step`. `ground`: height of the floor at a
 * place, by which the picture lifts every root object; here it only says how the cloth slopes. */
export function createMagatamaMeshes(scene:THREE.Scene,beads:Bead[],relics:Relics,ground?:GroundHeight){
 const meshes=beads.map(b=>relics.hang(scene,'magatama-'+b.id,b.color,b.color,b)),cloth=relics.loose('bundle',relics.material({call:1})),at={x:0,z:0,floor:0};
 cloth.name='item-bundle';cloth.visible=false;scene.add(cloth);let spread=false;
 const lies=(b:Bead)=>!!b.dropped&&!b.collected;
 /** The cloth stays where it was laid while bead after bead is picked up from it, and moves only with a new capture. */
 const place=()=>{
  let n=0,x=0,z=0,floor=0,strange=!spread;
  for(const b of beads)if(lies(b)){n++;x+=b.position.x;z+=b.position.z;floor=b.floor;strange||=b.floor!==at.floor||Math.hypot(b.position.x-at.x,b.position.z-at.z)>SPREAD;}
  spread=n>0;if(spread&&strange){at.x=x/n;at.z=z/n;at.floor=floor;}
 };
 return {
  update(){
   place();cloth.visible=spread&&!!relics.eye?.sees(at.x,at.z,at.floor);if(!cloth.visible)return;
   cloth.position.set(at.x,at.floor,at.z);lieOn(cloth.quaternion,ground,at.x,at.z,at.floor);
   for(let i=0;i<beads.length;i++){
    const b=beads[i],m=meshes[i];if(!lies(b))continue;
    const dx=b.position.x-at.x,dz=b.position.z-at.z,far=Math.hypot(dx,dz),k=far>ON_CLOTH?ON_CLOTH/far:1;
    // Flat side up, leaning a little on the folds, each turned its own way.
    m.scale.setScalar(1);m.rotation.set(-Math.PI/2+.10,i*2.1,0,'YXZ');m.position.set(at.x+dx*k,at.floor+HEIGHT[b.color],at.z+dz*k);
   }
  },
  dispose(){for(const m of [...meshes,cloth])m.removeFromParent();},
 };
}
