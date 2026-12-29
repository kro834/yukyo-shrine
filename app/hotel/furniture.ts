import * as THREE from 'three';
import {chamferedBox} from '../chamfered-box.ts';
import type {MaterialKey} from '../world-materials.ts';

export type HotelAdd=((g:THREE.BufferGeometry,m:MaterialKey)=>void)&{/** Plain boxes without a geometry of their own. */slab?:(x:number,y:number,z:number,w:number,h:number,d:number,m:MaterialKey)=>void};
export type HotelFixture=(x:number,y:number,z:number,color:string)=>void;
export type HotelBed={x:number;z:number;yaw:number;width:number;/** Height of its floor. */y?:number};
export const box=(add:HotelAdd,x:number,y:number,z:number,w:number,h:number,d:number,m:MaterialKey,round=0)=>!round&&add.slab?add.slab(x,y,z,w,h,d,m):add((round?chamferedBox(w,h,d,round):new THREE.BoxGeometry(w,h,d)).translate(x,y,z),m);
export const turned=(add:HotelAdd,x:number,y:number,z:number,profile:readonly (readonly [number,number])[],m:MaterialKey,sides=14)=>add(new THREE.LatheGeometry(profile.map(([r,v])=>new THREE.Vector2(r,v)),sides).translate(x,y,z),m);
export function hotelLamp(add:HotelAdd,x:number,y:number,z:number,fixture:HotelFixture,floor=0){
  turned(add,x,y,z,[[.115,0],[.11,.025],[.04,.05],[.022,.10],[.055,.17],[.060,.22],[.018,.29],[.012,.46]],'hotelBrass',12);
  add(new THREE.CylinderGeometry(.115,.20,.28,18,1,true).translate(x,y+.50,z),'hotelLampShade');add(new THREE.SphereGeometry(.042,8,6).translate(x,y+.46,z),'hotelBulb');
  fixture(x,y+.35,z-.12,'#e5b786');void floor;
}
export function hotelSofa(add:HotelAdd,x:number,y:number,z:number,w=1.8){
  // Legs keep it off the floor: a black line of shadow is what makes a heavy thing stand.
  for(const s of [-1,1])for(const d of [-.30,.33])box(add,x+s*(w/2-.10),y+.05,z+d,.05,.10,.05,'hotelBrass');box(add,x,y+.19,z,w-.04,.18,.80,'hotelLeather',.03);
  const seats=w>2?3:2,inner=w-.34,each=inner/seats;
  for(let i=0;i<seats;i++){const px=x-inner/2+(i+.5)*each;box(add,px,y+.38,z-.06,each-.012,.20,.64,'hotelLeather',.055);const back=chamferedBox(each-.012,.50,.17,.06).rotateX(.13).translate(px,y+.68,z+.28);add(back,'hotelLeather');}
  for(const s of [-1,1])box(add,x+s*(w/2-.085),y+.43,z,.17,.36,.86,'hotelLeather',.06);box(add,x,y+.56,z+.40,w-.10,.60,.05,'hotelLeather',.02);
}
/** Folded cloth in a pile. */
export function pile(add:HotelAdd,x:number,y:number,z:number,w:number,d:number,n:number,m:MaterialKey='hotelLinen',each=.075){for(let i=0;i<n;i++)box(add,x+(i%2)*.012,y+(i+.5)*each,z-(i%3)*.008,w-(i%2)*.02,each-.008,d,m,.022);}
