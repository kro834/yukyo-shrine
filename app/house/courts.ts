import {buildGate} from './rooms.ts';
import type {Kit} from '../build-kit.ts';

export type Cloister=Kit['layout']['courts'][number];
/** Colonnade, lantern canopy and inlays of a broad hall. */
export function buildCloister(kit:Kit,court:Cloister){
  const {box,cylinder,block,lantern}=kit;
  const cx=court.x*4,cz=court.z*4;
  for(const side of [-1,1]){
    for(let z=cz-court.rz*4+2;z<=cz+court.rz*4-2;z+=8){
      const x=cx+side*(court.rx*4-1.7);
      cylinder(x,court.h/2,z,.25,court.h,'red');cylinder(x,.15,z,.36,.3,'stone');block(x,z,.75,.75);
      lantern(x-side*.8,3.4,z,true);
    }
    box(cx+side*7,.02,cz,.12,.02,(court.rz*2+1)*4,'gold');
    box(cx,.02,cz+side*7,(court.rx*2+1)*4,.02,.12,'gold');
    buildGate(kit,cx,cz+side*(court.rz*4-1),5.8,4.8);
  }
  for(const side of [-1,1])for(let j=-1;j<=1;j++)lantern(cx+side*9,court.h-1.3,cz+j*5,true);
}

export function buildPaddies({layout,box}:Kit){
  for(const p of layout.paddies){const x=(p.x1+p.x2)*2,z=(p.z1+p.z2)*2,w=(p.x2-p.x1+1)*4,d=(p.z2-p.z1+1)*4;box(x,-.04,z,w,.035,d,'water');}
}
