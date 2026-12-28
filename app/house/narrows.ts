import {buildYokochoFront} from '../yokocho-front.ts';
import {buildNarrowInterior,NARROW_LAMP,NICHE} from '../narrow-interior.ts';
import {buildGothicWall,gothicArch} from '../gothic-architecture.ts';
import {buildHotelWall} from '../hotel-scenery.ts';
import {buildMountainWall} from '../mountain-scenery.ts';
import {buildParallelWall,parallelHeight} from '../parallel-world.ts';
import {buildCircusWall} from '../circus-scenery.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import type {Cell} from '../shrine-layout.ts';

export type Narrow=Kit['layout']['narrows'][number];
/** What the lamp of a lining sheds: it lies low, so it draws the floor and the feet of whoever comes. */
export const NICHE_POWER=4.5;
const linedSets=new WeakMap<object,ReadonlySet<string>>();
const lined=({layout}:Kit)=>{let set=linedSets.get(layout);if(!set)linedSets.set(layout,set=new Set(layout.narrows.map(n=>n.x+','+n.z)));return set;};
/** Whether the ceiling of this lining is the boat's bottom that sections.ts lays over low passages. */
export const boatCeiling=(stage:string,c:Pick<Cell,'section'|'kind'>)=>c.section==='low'&&(c.kind==='passage'||c.kind==='hall'||c.kind==='stone'||stage==='abyss'&&c.kind==='yokocho');
/** On which hand of the way the lamp of a cell stands. Lamps come every third cell, or in every cell of the hall of moons: both ways they alternate. */
export const lampSide=(cx:number,cz:number)=>(cx+cz)&1?1:-1;
/** The inner lining of a passage that is only 2.72 m wide. */
export function buildNarrow(kit:Kit,n:Narrow){
  const {seed,layout,stage,mobile,hotel,mountain,parallel,circus,gothic,add,box,boards,fixture,lantern}=kit;
  const cx=Math.round(n.x/4),cz=Math.round(n.z/4),cell=layout.grid.get(cx+','+cz),planned=!!cell?.section;
  if(hotel){for(const sign of [-1,1])buildHotelWall({x:n.x+(n.alongX?0:sign*1.51),z:n.z+(n.alongX?sign*1.51:0),alongX:n.alongX,h:3.1,insideX:n.alongX?0:-sign,insideZ:n.alongX?-sign:0,twoSided:true},'passage',add,(x,y,z,color)=>fixture(x,y,z,color,0,0,6.5));return;}
  if(parallel){const kind=cell?.kind??'hall';for(const sign of [-1,1]){const x=n.x+(n.alongX?0:sign*1.51),z=n.z+(n.alongX?sign*1.51:0);buildParallelWall({x,z,h:parallelHeight(kind),alongX:n.alongX,insideX:n.alongX?0:-sign,insideZ:n.alongX?-sign:0,twoSided:true},kind,add);}return;}
  if(mountain){for(const sign of [-1,1])buildMountainWall({x:n.x+(n.alongX?0:sign*1.51),z:n.z+(n.alongX?sign*1.51:0),alongX:n.alongX,h:3.8,insideX:n.alongX?0:-sign,insideZ:n.alongX?-sign:0},'hall',add);return;}
  const side=planned&&cell.lamp?lampSide(cx,cz):0;
  if(circus){buildTentLining(kit,n,planned?Math.min(cell.h,4.25):3.6,side);return;}
  if(gothic){buildStoneLining(kit,n,planned?cell.h:4.1,side,planned&&boatCeiling(stage,cell));return;}
  if(cell?.kind==='yokocho'){
    for(const sign of [-1,1]){
      const nx=n.alongX?0:-sign,nz=n.alongX?-sign:0;
      const v=(Math.imul(Math.round(n.x),73856093)^Math.imul(Math.round(n.z),19349663)^Math.imul(sign,83492791)^seed)>>>0;
      buildYokochoFront(box,n.x-nx*1.36,n.z-nz*1.36,n.alongX,nx,nz,v);
      const gx=n.x-nx*1.2,gz=n.z-nz*1.2;
      box(gx,.006,gz,n.alongX?4:.16,.012,n.alongX?.16:4,'steel',ALL&~NY);
      for(const offset of [-1.5,-.5,.5,1.5])box(gx+(n.alongX?offset:0),.014,gz+(n.alongX?0:offset),n.alongX?.06:.14,.008,n.alongX?.14:.06,'black',ALL&~NY);
      // Where a plan deals out the lamps they hang from the cell itself.
      if(!planned&&v%9===0)lantern(n.x-nx*.97+(n.alongX?1.7:0),2.5,n.z-nz*.97+(n.alongX?0:1.7));
    }
    // Deep under the ground an alley has no sky: rock lies on its eaves.
    if(planned&&stage==='abyss'&&!boatCeiling(stage,cell))box(n.x,n.h+.1,n.z,4,.2,4,'rock',NY);
    return;
  }
  const v=(Math.imul(cx,73856093)^Math.imul(cz,19349663)^seed)>>>8;
  if(planned){
    const others=lined(kit),next=(s:number)=>!others.has((n.x+(n.alongX?s*4:0))+','+(n.z+(n.alongX?0:s*4))),t=v&1?NICHE.t:-NICHE.t;
    buildNarrowInterior(box,n.x,n.z,n.alongX,v,boards,{h:n.h,boat:boatCeiling(stage,cell),niche:side?{side,t}:null,ends:[next(-1),next(1)],plain:mobile});
    // Its light starts just before the paper, where the wall no longer stands in the way of the baked map.
    if(side)fixture(n.x+(n.alongX?t:side*1.27),NICHE.y,n.z+(n.alongX?side*1.27:t),'#f4bb78',0,0,NICHE_POWER);
    return;
  }
  buildNarrowInterior(box,n.x,n.z,n.alongX,v,boards);
  if((cx+cz)%3===0){
    const {y,r,h}=NARROW_LAMP;
    box(n.x,y,n.z,r*2,h,r*2,'light');
    for(const dx of [-r,r])for(const dz of [-r,r])box(n.x+dx,y,n.z+dz,.015,h+.026,.015,'wood');
    for(const dy of [-h/2,h/2])box(n.x,y+dy,n.z,r*2+.035,.024,r*2+.035,'dark');
    for(const dx of [-r,r])box(n.x+dx,y,n.z,.014,.014,r*2,'wood');
    for(const dz of [-r,r])box(n.x,y,n.z+dz,r*2,.014,.014,'wood');
    box(n.x,2.94,n.z,.012,.12,.012,'black');fixture(n.x,y,n.z,'#f4bb78',0,.22);
  }
}
/** Canvas on both hands. Cloth has no niche: the lamp is a bare bulb on a bracket, above the heads and beside the way. */
function buildTentLining(kit:Kit,n:Narrow,top:number,side:number){
  const {box,add,fixture}=kit;
  for(const sign of [-1,1]){
    const x=n.x+(n.alongX?0:sign*1.68),z=n.z+(n.alongX?sign*1.68:0);box(x,top/2,z,n.alongX?4:.64,top,n.alongX?.64:4,'circusDark',ALL&~NY);
    buildCircusWall({x:n.x+(n.alongX?0:sign*1.43),z:n.z+(n.alongX?sign*1.43:0),h:top,alongX:n.alongX,insideX:n.alongX?0:-sign,insideZ:n.alongX?-sign:0},add,kit.mobile);
  }
  if(!side)return;
  const y=Math.min(2.55,top-.30),at=(u:number)=>[n.x+(n.alongX?0:side*u),n.z+(n.alongX?side*u:0)] as const,[ax,az]=at(1.20),[bx,bz]=at(1.02);
  box(ax,y+.13,az,n.alongX?.03:.40,.03,n.alongX?.40:.03,'circusBrass');box(bx,y+.09,bz,.10,.07,.10,'circusBrass');box(bx,y,bz,.11,.12,.11,'circusGlow',ALL&~PY);
  fixture(bx,y-.05,bz,'#cda16d',0,0,NICHE_POWER);
}
/** Stone on both hands, with candles in a hollow under the blind arch. Its own vault, except where a low ceiling is laid by sections.ts. */
function buildStoneLining(kit:Kit,n:Narrow,top:number,side:number,boat:boolean){
  const {box,add,fixture}=kit,w=.42,bottom=.075,high=.695;
  const p=(t:number,y:number,u:number,ww:number,h:number,d:number,m:Parameters<typeof box>[6],faces=ALL)=>box(n.x+(n.alongX?t:u),y,n.z+(n.alongX?u:t),n.alongX?ww:d,h,n.alongX?d:ww,m,faces);
  const up=n.alongX?PX:PZ,down=n.alongX?NX:NZ;
  for(const sign of [-1,1]){
    const back=n.alongX?(sign>0?PZ:NZ):(sign>0?PX:NX),towards=n.alongX?(sign>0?NZ:PZ):(sign>0?NX:PX),solid=ALL&~back&~NY;
    if(side!==sign)p(0,top/2,sign*1.68,4,top,.64,'concrete',solid);
    else{
      const half=2-w/2;
      p(0,(high+top)/2,sign*1.68,4,top-high,.64,'concrete',ALL&~back);
      p(-w/2-half/2,high/2,sign*1.68,half,high,.64,'concrete',solid&~PY);p(w/2+half/2,high/2,sign*1.68,half,high,.64,'concrete',solid&~PY);
      p(0,(bottom+high)/2,sign*1.83,w,high-bottom,.34,'stone',towards);p(0,bottom/2,sign*1.68,w,bottom,.64,'stone',PY|towards);
      // Three candles, burnt down unevenly.
      for(const [t,u,h] of [[-.11,1.53,.20],[.02,1.47,.13],[.12,1.55,.27]] as const){p(t,bottom+h/2,sign*u,.045,h,.045,'linen',ALL&~NY);p(t,bottom+h+.03,sign*u,.020,.055,.020,'light',up|down|towards|back);}
      const at=1.27;fixture(n.x+(n.alongX?0:sign*at),.40,n.z+(n.alongX?sign*at:0),'#f4bb78',0,0,NICHE_POWER);
    }
    buildGothicWall({x:n.x+(n.alongX?0:sign*1.50),z:n.z+(n.alongX?sign*1.50:0),h:top,alongX:n.alongX,insideX:n.alongX?0:-sign,insideZ:n.alongX?-sign:0},add,box);
  }
  if(boat)return;
  box(n.x,top+.05,n.z,4,.1,4,'stone',NY);if(top>=3.8)gothicArch(n.x,n.z,!n.alongX,2.70,top,add);
}
