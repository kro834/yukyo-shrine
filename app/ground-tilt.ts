import * as THREE from 'three';
import type {GroundHeight} from './relief.ts';
const UP=new THREE.Vector3(0,1,0),normal=new THREE.Vector3(),/** Metres to either side that are felt for the slope. */REACH=.4,/** Steeper than any way through the house: the rim of a raised floor, and not a slope. */RIM=1.1;
/** How something flat lies on the floor there: turned out of the level into the slope. */
export function lieOn(out:THREE.Quaternion,ground:GroundHeight|undefined,x:number,z:number,floor=0){
 if(!ground)return out.identity();
 const slope=(dx:number,dz:number)=>{const s=(ground(x+dx*REACH,z+dz*REACH,floor)-ground(x-dx*REACH,z-dz*REACH,floor))/(2*REACH);return Math.abs(s)>RIM?0:s;};
 return out.setFromUnitVectors(UP,normal.set(-slope(1,0),1,-slope(0,1)).normalize());
}
