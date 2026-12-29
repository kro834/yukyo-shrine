import * as THREE from 'three';
import {DIR,type Dir} from '../corridor-plans.ts';
import {ALL,NX,NZ,PX,PY,PZ} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import type {ParallelAdd} from '../parallel-world.ts';
import type {Cell} from '../shrine-layout.ts';
import {chance} from './bays.ts';

/** Metres below the datum at which still water lies under the whole house. The lowest floor stands at −6. */
export const WATER=-9.2;
const OUT=[PX,NX,PZ,NZ] as const;
/** Height of the land under a cell: what goes down from it has to reach that much further. */
const depth=(kit:Kit,c:Cell)=>kit.layout.relief.plane(c.x,c.z)(c.x*4,c.z*4)-WATER+.6;
/** A house does not end at its floor: its walls go down into the water. */
export function footing(kit:Kit,c:Cell,dir:Dir){const [dx,dz]=DIR[dir],d=depth(kit,c);kit.box(c.x*4+dx*2.10,-d/2,c.z*4+dz*2.10,dx?.08:4.2,d,dx?4.2:.08,'concreteWall',OUT[dir]);}
/** Every other cell of a walk stands on two piers with a beam across them. */
export function pier(kit:Kit,c:Cell,along:0|1|-1){
  if((c.x+c.z)&1)return;const d=depth(kit,c),x=c.x*4,z=c.z*4,round=ALL&~PY&~8;
  for(const s of along<0?[0]:[-1,1])kit.box(x+(along===0?s*1.25:0),-d/2-.3,z+(along===1?s*1.25:0),.42,d,.42,'concreteWall',round);
  kit.box(x,-.62,z,along===1?.5:3.5,.36,along===1?3.5:.5,'concrete',ALL&~PY);
}
/** What stands in the water: the roofs of a town as far as one can see, poles whose wires still run from one to the next, and
 * here and there a window that is lit under a gutter. None of it is near enough to be reached. */
export function drownedTown(add:ParallelAdd,seed:number){
  const plane=new THREE.PlaneGeometry(760,760,1,1).rotateX(-Math.PI/2).translate(0,WATER,0);add(plane,'pond');
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,m:Parameters<ParallelAdd>[1])=>add(new THREE.BoxGeometry(w,h,d).rotateY(yaw).translate(x,y,z),m);
  // Roofs in streets that have nothing to do with the walks above them.
  const turn=.32+chance(seed,1,2)*.5,cos=Math.cos(turn),sin=Math.sin(turn);
  for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){
    const roll=chance(seed,i+40,j+40);if(roll<.34)continue;const u=i*15+(roll-.5)*4,v=j*17+(roll*7%1-.5)*5,x=u*cos-v*sin,z=u*sin+v*cos;
    const w=6+roll*4,l=7+(roll*13%1)*5,up=WATER-.5+(roll*29%1)*1.5,rise=1.5+roll*.8;add(roof(w,l,rise).rotateY(-turn).translate(x,up,z),'roofMetal');
    if(up>WATER+.45){box(x,up-.35,z,w-.9,.9,l-.9,-turn,'parallelPaint');if(roll>.88)add(new THREE.PlaneGeometry(.9,.42).translate(0,0,l/2-.44).rotateY(-turn).translate(x,up-.2,z),'light');}
    if(roll*17%1<.30)box(x+3.2*cos,up+rise*.7+.7,z+3.2*sin,.05,2.2,.05,0,'steel');
  }
  // One row of poles leads out of sight. Only their heads look out: the lowest walk hangs three metres over the water.
  for(let i=-9;i<=9;i++){const u=7.2,v=i*21+3,x=u*cos-v*sin,z=u*sin+v*cos;add(new THREE.CylinderGeometry(.12,.15,2.6,6,1,true).translate(x,WATER+1.2,z),'concreteWall');for(const y of [1.55,2.1])box(x,WATER+y,z,1.9,.09,.09,-turn,'steel');}
}
/** A gabled roof over `w` by `l`, its ridge along z. */
function roof(w:number,l:number,rise:number){
  const a=w/2,b=l/2,g=new THREE.BufferGeometry(),p=[[-a,0,-b],[-a,0,b],[0,rise,b],[0,rise,-b],[a,0,-b],[a,0,b]],t=[[0,1,2],[0,2,3],[4,3,2],[4,2,5],[1,5,2],[4,0,3]];
  const out=t.flatMap(q=>q.flatMap(i=>p[i]));g.setAttribute('position',new THREE.Float32BufferAttribute(out,3));g.computeVertexNormals();g.setIndex(Array.from({length:out.length/3},(_,i)=>i));return g;
}
