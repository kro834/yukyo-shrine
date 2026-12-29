import type * as THREE from 'three';
import {ALL,NX,NZ,PX,PZ} from '../static-batch.ts';
import {DIR,type Dir} from '../corridor-plans.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';

const side=(x:number,z:number)=>x>0?PX:x<0?NX:z>0?PZ:NZ;
/** One side of a cell as somebody sees it who stands in the middle and looks out: `t` metres to the right, `y` up from the
 * floor, `u` outwards. The edge of the cell is at u 2. Call `kit.stand` or `kit.level` before anything is written. */
export function edgeFrame(kit:Kit,cx:number,cz:number,dir:Dir){
  const [dx,dz]=DIR[dir],x=cx*4,z=cz*4,rx=-dz||0,rz=dx,yaw=Math.atan2(-dx,-dz);
  const point=(t:number,u:number):[x:number,z:number]=>[x+rx*t+dx*u,z+rz*t+dz*u];
  return {
    kit,cx,cz,dir,dx,dz,yaw,point,
    /** The faces of a box for `box(…,faces)`: towards the room, away from it, and its two ends. PY and NY stay what they are. */
    IN:side(-dx,-dz),OUT:side(dx,dz),RIGHT:side(rx,rz),LEFT:side(-rx||0,-rz||0),
    /** A box `w` along the edge, `h` high, `d` through it. */
    box(t:number,y:number,u:number,w:number,h:number,d:number,key:MaterialKey,faces=ALL){const [px,pz]=point(t,u);kit.box(px,y,pz,dx?d:w,h,dx?w:d,key,faces);},
    cylinder(t:number,y:number,u:number,r:number,h:number,key:MaterialKey,below=r){const [px,pz]=point(t,u);kit.cylinder(px,y,pz,r,h,key,below);},
    /** Upright boards whose good side looks into the room, or out of it. */
    boards(t:number,u:number,width:number,bottom:number,top:number,pitch:number,variation:number,key:MaterialKey='wood',outside=false){const [px,pz]=point(t,u),s=outside?1:-1;kit.boards(px,pz,dx*s||0,dz*s||0,width,bottom,top,pitch,variation,key);},
    /** Any geometry, modelled as one looks at it from the room: x to the right, y up, −z outwards. It is turned and moved in place. */
    put(g:THREE.BufferGeometry,key:MaterialKey){kit.add(g.rotateY(yaw).translate(x,0,z),key);},
    lantern(t:number,y:number,u:number,large=false,power?:number){const [px,pz]=point(t,u);kit.lantern(px,y,pz,large,power);},
    fixture(t:number,y:number,u:number,color?:string,shadowDrop=0,power?:number){const [px,pz]=point(t,u);kit.fixture(px,y,pz,color,kit.floor,shadowDrop,power);},
    /** Collision of a thing that stands here. */
    block(t:number,u:number,w:number,d:number,maxY=3.4){const [px,pz]=point(t,u);kit.block(px,pz,dx?d:w,dx?w:d,maxY);},
  };
}
export type EdgeFrame=ReturnType<typeof edgeFrame>;
