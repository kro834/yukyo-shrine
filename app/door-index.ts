import {segmentHits} from './spatial.ts';
import type {Obstacle} from './movement.ts';
import type {DoorSpec} from './shrine-layout.ts';
const SIZE=128,HALF=64,METRES=8;
const bin=(v:number)=>{const i=Math.floor(v/METRES)+HALF;return i>0?i>SIZE-1?SIZE-1:i:0;};
/** Doors by the place they stand in. A step asks a dozen times which door a hand could reach, among some two hundred. */
export class DoorIndex{
 /** Doors of bin b are order[first[b]] … order[first[b+1]-1], in the order they were given. */
 private readonly first=new Int32Array(SIZE*SIZE+1);private readonly order:Int32Array;private readonly specs:readonly DoorSpec[];
 /** Half the width a hand may aim at, per door, and the widest of them. */
 private readonly edge:Float64Array;private readonly widest:number;
 constructor(specs:readonly DoorSpec[]){
  this.specs=specs;this.order=new Int32Array(specs.length);this.edge=Float64Array.from(specs,d=>d.opening?d.opening/2-.08:1.25);this.widest=this.edge.reduce((a,b)=>Math.max(a,b),0);
  const at=specs.map(d=>bin(d.x)*SIZE+bin(d.z));
  for(const b of at)this.first[b+1]++;for(let b=0;b<SIZE*SIZE;b++)this.first[b+1]+=this.first[b];
  const next=this.first.slice();at.forEach((b,i)=>{this.order[next[b]++]=i;});
 }
 /** The door a person at (x,z) looking along `yaw` would touch: nearest by its closest point, ahead unless within arm's
  * length, with nothing in between. −1 for none; of two equally near ones the first given. */
 nearest(x:number,z:number,yaw:number,walls:Obstacle[],floor=0,reach=5.5):number{
  const wide=reach+this.widest,x1=bin(x-wide),x2=bin(x+wide),z1=bin(z-wide),z2=bin(z+wide),aheadX=-Math.sin(yaw),aheadZ=-Math.cos(yaw);let found=-1,best=reach;
  for(let a=x1;a<=x2;a++)for(let i=this.first[a*SIZE+z1],end=this.first[a*SIZE+z2+1];i<end;i++){
   const id=this.order[i],d=this.specs[id];if(!(Math.abs((d.floor??0)-floor)<.5))continue;
   const e=this.edge[id],px=d.alongX?Math.max(d.x-e,Math.min(d.x+e,x)):d.x,pz=d.alongX?d.z:Math.max(d.z-e,Math.min(d.z+e,z)),dx=px-x,dz=pz-z,dist=Math.hypot(dx,dz);
   if(!(dist<best||dist===best&&found>id)||dist>=1.5&&!((aheadX*dx+aheadZ*dz)/dist>.15)||segmentHits(walls,x,z,px,pz))continue;
   found=id;best=dist;
  }
  return found;
 }
 /** Every door of a storey whose middle lies within `radius` metres. */
 around(x:number,z:number,floor:number,radius:number,visit:(index:number)=>void):void{
  const x1=bin(x-radius),x2=bin(x+radius),z1=bin(z-radius),z2=bin(z+radius);
  for(let a=x1;a<=x2;a++)for(let i=this.first[a*SIZE+z1],end=this.first[a*SIZE+z2+1];i<end;i++){
   const id=this.order[i],d=this.specs[id];if(Math.abs((d.floor??0)-floor)<.5&&Math.hypot(d.x-x,d.z-z)<=radius)visit(id);
  }
 }
}
