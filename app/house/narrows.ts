import {buildYokochoFront} from '../yokocho-front.ts';
import {buildNarrowInterior,NARROW_LAMP} from '../narrow-interior.ts';
import {buildGothicWall,gothicArch} from '../gothic-architecture.ts';
import {buildHotelWall} from '../hotel-scenery.ts';
import {buildMountainWall} from '../mountain-scenery.ts';
import {buildParallelWall,parallelHeight} from '../parallel-world.ts';
import {buildCircusWall} from '../circus-scenery.ts';
import type {Kit} from '../build-kit.ts';

export type Narrow=Kit['layout']['narrows'][number];
/** The inner lining of a passage that is only 2.72 m wide. */
export function buildNarrow(kit:Kit,n:Narrow){
  const {seed,layout,hotel,mountain,parallel,circus,gothic,add,box,boards,fixture,lantern}=kit;
  if(hotel){for(const sign of [-1,1])buildHotelWall({x:n.x+(n.alongX?0:sign*1.51),z:n.z+(n.alongX?sign*1.51:0),alongX:n.alongX,h:3.1,insideX:n.alongX?0:-sign,insideZ:n.alongX?-sign:0,twoSided:true},'passage',add,(x,y,z,color)=>fixture(x,y,z,color,0,0,6.5));return;}
  if(parallel){const kind=layout.grid.get(Math.round(n.x/4)+','+Math.round(n.z/4))?.kind??'hall';for(const sign of [-1,1]){const x=n.x+(n.alongX?0:sign*1.51),z=n.z+(n.alongX?sign*1.51:0);buildParallelWall({x,z,h:parallelHeight(kind),alongX:n.alongX,insideX:n.alongX?0:-sign,insideZ:n.alongX?-sign:0,twoSided:true},kind,add);}return;}
  if(mountain){for(const sign of [-1,1])buildMountainWall({x:n.x+(n.alongX?0:sign*1.51),z:n.z+(n.alongX?sign*1.51:0),alongX:n.alongX,h:3.8,insideX:n.alongX?0:-sign,insideZ:n.alongX?-sign:0},'hall',add);return;}
  if(circus){for(const sign of [-1,1]){const x=n.x+(n.alongX?0:sign*1.68),z=n.z+(n.alongX?sign*1.68:0);box(x,1.8,z,n.alongX?4:.64,3.6,n.alongX?.64:4,'circusDark');buildCircusWall({x:n.x+(n.alongX?0:sign*1.40),z:n.z+(n.alongX?sign*1.40:0),h:3.6,alongX:n.alongX,insideX:n.alongX?0:-sign,insideZ:n.alongX?-sign:0},add);}return;}
  if(gothic){
    const top=4.1;
    for(const sign of [-1,1]){
      const x=n.x+(n.alongX?0:sign*1.68),z=n.z+(n.alongX?sign*1.68:0);
      box(x,top/2,z,n.alongX?4:.64,top,n.alongX?.64:4,'concrete');
      buildGothicWall({x:n.x+(n.alongX?0:sign*1.50),z:n.z+(n.alongX?sign*1.50:0),h:top,alongX:n.alongX,insideX:n.alongX?0:-sign,insideZ:n.alongX?-sign:0},add,box);
    }
    box(n.x,top+.05,n.z,4,.1,4,'stone');gothicArch(n.x,n.z,!n.alongX,2.70,top,add);return;
  }
  const alley=layout.grid.get(Math.round(n.x/4)+','+Math.round(n.z/4))?.kind==='yokocho';
  for(const sign of [-1,1]){
    if(alley){
      const nx=n.alongX?0:-sign,nz=n.alongX?-sign:0;
      const v=(Math.imul(Math.round(n.x),73856093)^Math.imul(Math.round(n.z),19349663)^Math.imul(sign,83492791)^seed)>>>0;
      buildYokochoFront(box,n.x-nx*1.36,n.z-nz*1.36,n.alongX,nx,nz,v);
      const gx=n.x-nx*1.2,gz=n.z-nz*1.2;
      box(gx,.006,gz,n.alongX?4:.16,.012,n.alongX?.16:4,'steel');
      for(const offset of [-1.5,-.5,.5,1.5])box(gx+(n.alongX?offset:0),.014,gz+(n.alongX?0:offset),n.alongX?.06:.14,.008,n.alongX?.14:.06,'black');
      if(v%9===0)lantern(n.x-nx*.97+(n.alongX?1.7:0),2.5,n.z-nz*.97+(n.alongX?0:1.7));
      continue;
    }
  }
  if(!alley){
    const v=(Math.imul(Math.round(n.x/4),73856093)^Math.imul(Math.round(n.z/4),19349663)^seed)>>>8;
    buildNarrowInterior(box,n.x,n.z,n.alongX,v,boards);
    if((Math.round(n.x/4)+Math.round(n.z/4))%3===0){
      const {y,r,h}=NARROW_LAMP;
      box(n.x,y,n.z,r*2,h,r*2,'washiLit');
      for(const dx of [-r,r])for(const dz of [-r,r])box(n.x+dx,y,n.z+dz,.015,h+.026,.015,'wood');
      for(const dy of [-h/2,h/2])box(n.x,y+dy,n.z,r*2+.035,.024,r*2+.035,'dark');
      for(const dx of [-r,r])box(n.x+dx,y,n.z,.014,.014,r*2,'wood');
      for(const dz of [-r,r])box(n.x,y,n.z+dz,r*2,.014,.014,'wood');
      box(n.x,2.94,n.z,.012,.12,.012,'black');fixture(n.x,y,n.z,'#f4bb78',0,.22);
    }
  }
}
