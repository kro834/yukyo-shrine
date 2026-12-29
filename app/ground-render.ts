import type * as THREE from 'three';
import {eyeLift,followFloor} from './eye-lift.ts';
import {UPSTAIRS,type GroundHeight,type Relief} from './relief.ts';

/** How the land lies: what the picture adds to the flat floor that the game thinks in. */
export type Land={
  relief:Relief;
  /** The land itself, terraces and slopes: what walls, lamps and the pads of buildings stand on. */
  land:GroundHeight;
  /** The land and the raised floors built on it: what everybody and everything stands on. */
  ground:GroundHeight;
  /** Raised floors alone; null where there is none. */
  raised:(x:number,z:number)=>number|null;
};
const CELL=4;
/** The house thinks flat, the picture does not: `raise` puts everything that stands somewhere onto its ground for one
 * picture, `lower` puts it back to the last bit, so no height ever adds up and nothing the rules read has moved. Whatever
 * carries its heights already says so in `userData`, and what is held before the eye goes with it; instanced things, points and the sky are placed by their owners. */
export function createGroundRender(scene:THREE.Scene,camera:THREE.Camera,beam:THREE.SpotLight,{relief,land,ground,raised}:Land,grid:{has(key:string):boolean}){
  const moved:THREE.Object3D[]=[],from:number[]=[];
  const put=(o:THREE.Object3D,by:number)=>{moved.push(o);from.push(o.position.y);o.position.y+=by;o.updateMatrix();o.updateMatrixWorld(true);};
  const lower=()=>{for(let i=moved.length-1;i>=0;i--){const o=moved[i];o.position.y=from[i];o.updateMatrix();o.updateMatrixWorld(true);}moved.length=from.length=0;};
  const floored=(x:number,z:number)=>grid.has(Math.round(x/CELL)+','+Math.round(z/CELL));
  const follow=followFloor(raised);
  /** The ground under the eye, evened out where a slope begins and ends. */
  const eye=(x:number,z:number,floor=0)=>floor>=UPSTAIRS?ground(x,z,floor):(relief.flat?land(x,z,floor):eyeLift(relief,floored,x,z))+follow(x,z);
  /** `upstairs`: the visitor belongs to an upper storey, or something carries him there. His height alone does not tell: who
   * is thrown over the end of a bridge flies high, and is still of the ground storey. */
  return {lower,eye,raise(upstairs=false){
    if(moved.length)lower();let held:THREE.Object3D|null=null;
    for(const o of scene.children){
      const kind=o as THREE.Object3D&{isLight?:boolean;isInstancedMesh?:boolean;isPoints?:boolean;isHemisphereLight?:boolean;isDirectionalLight?:boolean};
      if(!o.visible||!o.matrixAutoUpdate||o===camera||o===beam||o===beam.target||o.userData.mountainTerrain||o.userData.mountainLifted||kind.isInstancedMesh||kind.isPoints||kind.isHemisphereLight||kind.isDirectionalLight)continue;
      if(o.userData.held){held=o;continue;}
      // A lamp hangs from its building; only bodies and things stand on the floors in it. A bare object is where a lamp points.
      const {x,y,z}=o.position,by=(o.userData.lift as number|undefined)??(kind.isLight||o.type==='Object3D'?land:ground)(x,z,y);if(by)put(o,by);
    }
    const {x,z}=camera.position,by=upstairs?ground(x,z,UPSTAIRS):eye(x,z);if(by){put(camera,by);put(beam,by);put(beam.target,by);if(held)put(held,by);}
  }};
}
export type GroundRender=ReturnType<typeof createGroundRender>;
