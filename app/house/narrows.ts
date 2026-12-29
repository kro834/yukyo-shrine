import {buildYokochoFront} from '../yokocho-front.ts';
import {buildNarrowInterior,NARROW_LAMP,NICHE} from '../narrow-interior.ts';
import {buildGothicWall,gothicArch} from '../gothic-architecture.ts';
import {buildHotelWall} from '../hotel-scenery.ts';
import {buildMountainWall} from '../mountain-scenery.ts';
import {buildParallelWall,parallelHeight} from '../parallel-world.ts';
import {buildCircusWall,circusCeiling} from '../circus-scenery.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import {BOAT,boatCeiling,lid} from './cells.ts';
import type {Kit} from '../build-kit.ts';
import type {Cell} from '../shrine-layout.ts';

export type Narrow=Kit['layout']['narrows'][number];
/** What the lamp of a lining sheds: it lies low, so it draws the floor and the feet of whoever comes. */
export const NICHE_POWER=4.5;
const linedSets=new WeakMap<object,ReadonlySet<string>>();
const lined=({layout}:Kit)=>{let set=linedSets.get(layout);if(!set)linedSets.set(layout,set=new Set(layout.narrows.map(n=>n.x+','+n.z)));return set;};
/** Whether one sees the end of this lining, towards −t or +t: beside another one nobody does. */
const endsHere=(kit:Kit,n:Narrow,s:-1|1)=>!lined(kit).has((n.x+(n.alongX?s*4:0))+','+(n.z+(n.alongX?0:s*4)));
/** On which hand of the way the lamp of a cell stands. Lamps come every third cell, or in every cell of the hall of moons: both ways they alternate. */
export const lampSide=(cx:number,cz:number)=>(cx+cz)&1?1:-1;
/** The inner lining of a passage that is only 2.72 m wide. */
export function buildNarrow(kit:Kit,n:Narrow){
  const {seed,layout,stage,mobile,hotel,mountain,parallel,circus,gothic,add,box,boards,fixture,lantern}=kit;
  const cx=Math.round(n.x/4),cz=Math.round(n.z/4),cell=layout.grid.get(cx+','+cz),planned=!!cell?.section;
  if(hotel){for(const sign of [-1,1])buildHotelWall({x:n.x+(n.alongX?0:sign*1.51),z:n.z+(n.alongX?sign*1.51:0),alongX:n.alongX,h:3.1,insideX:n.alongX?0:-sign,insideZ:n.alongX?-sign:0,twoSided:true},'passage',add,(x,y,z,color)=>fixture(x,y,z,color,0,0,6.5));return;}
  if(parallel){const kind=cell?.kind??'hall';for(const sign of [-1,1]){const x=n.x+(n.alongX?0:sign*1.51),z=n.z+(n.alongX?sign*1.51:0);buildParallelWall({x,z,h:parallelHeight(kind),alongX:n.alongX,insideX:n.alongX?0:-sign,insideZ:n.alongX?-sign:0,twoSided:true},kind,add);}return;}
  if(mountain){for(const sign of [-1,1])buildMountainWall({x:n.x+(n.alongX?0:sign*1.51),z:n.z+(n.alongX?sign*1.51:0),alongX:n.alongX,h:3.8,insideX:n.alongX?0:-sign,insideZ:n.alongX?-sign:0},'hall',add);return;}
  // Where a boat's bottom hangs over the way, sections.ts has drawn it, and the wall ends under its edge.
  const side=planned&&cell.lamp?lampSide(cx,cz):0,boat=planned&&boatCeiling(kit,cell)?(circus?circusCeiling(cell):cell.h)-BOAT.drop:0;
  if(circus){buildTentLining(kit,n,boat?boat+.12:planned?circusCeiling(cell):3.6);return;}
  if(gothic){buildStoneLining(kit,n,boat||(planned?cell.h:4.1),side,!!boat);
    if(planned&&!boat)lid(kit,cell,'stone',cell.h,.18);return;}
  if(cell?.kind==='yokocho'&&!boat){
    for(const sign of [-1,1]){
      const nx=n.alongX?0:-sign,nz=n.alongX?-sign:0;
      const v=(Math.imul(Math.round(n.x),73856093)^Math.imul(Math.round(n.z),19349663)^Math.imul(sign,83492791)^seed)>>>0;
      buildYokochoFront(box,n.x-nx*1.36,n.z-nz*1.36,n.alongX,nx,nz,v);
      const gx=n.x-nx*1.2,gz=n.z-nz*1.2;
      box(gx,.006,gz,n.alongX?4:.16,.012,n.alongX?.16:4,'steel',ALL&~NY);
      for(const offset of [-1.5,-.5,.5,1.5])box(gx+(n.alongX?offset:0),.014,gz+(n.alongX?0:offset),n.alongX?.06:.14,.008,n.alongX?.14:.06,'black',ALL&~NY);
      // Between the corner post of a front and the solid house behind it one would look in behind the paper.
      if(planned)for(const s of [-1,1] as const)if(endsHere(kit,n,s))box(n.x+(n.alongX?s*1.985:-nx*1.545),1.485,n.z+(n.alongX?-nz*1.545:s*1.985),n.alongX?.03:.11,2.97,n.alongX?.11:.03,'wood',n.alongX?(s>0?PX:NX):(s>0?PZ:NZ));
      if(!planned&&v%9===0)lantern(n.x-nx*.97+(n.alongX?1.7:0),2.5,n.z-nz*.97+(n.alongX?0:1.7));
    }
    if(side)alleyLamp(kit,n,side);
    // Deep under the ground an alley has no sky: rock lies on its eaves.
    if(planned&&stage==='abyss')lid(kit,cell,'rock',n.h);
    return;
  }
  const v=(Math.imul(cx,73856093)^Math.imul(cz,19349663)^seed)>>>8;
  if(planned){
    const t=v&1?NICHE.t:-NICHE.t;
    buildNarrowInterior(box,n.x,n.z,n.alongX,v,boards,{h:n.h,boat,lid:true,niche:side?{side,t}:null,ends:[endsHere(kit,n,-1),endsHere(kit,n,1)],plain:mobile});
    if(!boat)lid(kit,cell,'dark',n.h,.08);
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
/** 掛け行灯: the lamp of a house in an alley, set between the bars of its window, so that it stays behind the front. */
function alleyLamp(kit:Kit,n:Narrow,side:number){
  const t=.96,y=1.12,towards=n.alongX?(side>0?NZ:PZ):(side>0?NX:PX),ends=n.alongX?PX|NX:PZ|NZ;
  const p=(dt:number,dy:number,u:number,w:number,h:number,d:number,m:'light'|'dark',faces:number)=>kit.box(n.x+(n.alongX?t+dt:side*u),y+dy,n.z+(n.alongX?side*u:t+dt),n.alongX?w:d,h,n.alongX?d:w,m,faces);
  p(0,0,1.455,.32,.54,.11,'light',towards|ends);for(const a of [-1,1]){p(a*.165,0,1.435,.024,.60,.13,'dark',towards|ends);p(0,a*.285,1.43,.40,.035,.14,'dark',towards|ends|PY|NY);}
  if(!kit.mobile)for(const dy of [-.09,.09])p(0,dy,1.396,.32,.010,.010,'dark',towards);
  kit.fixture(n.x+(n.alongX?t:side*1.27),y,n.z+(n.alongX?side*1.27:t),'#f4bb78',0,0,NICHE_POWER);
}
/** Canvas on both hands: the solid part stands behind its folds. Its lamps hang from the cell. The coarser cloth does: a third of
 * the triangles, and where one can only walk along it nobody sees the folds from the front. */
function buildTentLining({box,add}:Kit,n:Narrow,top:number){
  for(const sign of [-1,1]){
    const x=n.x+(n.alongX?0:sign*1.76),z=n.z+(n.alongX?sign*1.76:0);box(x,top/2,z,n.alongX?4:.48,top,n.alongX?.48:4,'circusDark',ALL&~NY);
    buildCircusWall({x:n.x+(n.alongX?0:sign*1.43),z:n.z+(n.alongX?sign*1.43:0),h:top,alongX:n.alongX,insideX:n.alongX?0:-sign,insideZ:n.alongX?-sign:0},add,true);
  }
}
/** Stone on both hands, with candles in a hollow under the blind arch. Its own vault, except where a low ceiling is laid by sections.ts. */
function buildStoneLining(kit:Kit,n:Narrow,top:number,side:number,boat:boolean){
  const {box,add,fixture}=kit,/** Too low for the blind arches: pilasters and a plinth carry it instead. */low=top<3.25,w=.42,bottom=.075,high=.695;
  const p=(t:number,y:number,u:number,ww:number,h:number,d:number,m:Parameters<typeof box>[6],faces=ALL)=>box(n.x+(n.alongX?t:u),y,n.z+(n.alongX?u:t),n.alongX?ww:d,h,n.alongX?d:ww,m,faces);
  const up=n.alongX?PX:PZ,down=n.alongX?NX:NZ;
  for(const sign of [-1,1]){
    const back=n.alongX?(sign>0?PZ:NZ):(sign>0?PX:NX),towards=n.alongX?(sign>0?NZ:PZ):(sign>0?NX:PX),solid=ALL&~back&~NY,at=low?1.73:1.68,deep=low?.54:.64;
    if(side!==sign)p(0,top/2,sign*at,4,top,deep,'concrete',solid);
    else{
      const half=2-w/2;
      p(0,(high+top)/2,sign*at,4,top-high,deep,'concrete',ALL&~back);
      p(-w/2-half/2,high/2,sign*at,half,high,deep,'concrete',solid&~PY);p(w/2+half/2,high/2,sign*at,half,high,deep,'concrete',solid&~PY);
      p(0,(bottom+high)/2,sign*1.83,w,high-bottom,.34,'stone',towards);p(0,bottom/2,sign*at,w,bottom,deep,'stone',PY|towards);
      // Three candles, burnt down unevenly.
      for(const [t,u,h] of [[-.11,1.53,.20],[.02,1.47,.13],[.12,1.55,.27]] as const){p(t,bottom+h/2,sign*u,.045,h,.045,'linen',ALL&~NY);p(t,bottom+h+.03,sign*u,.020,.055,.020,'light',up|down|towards|back);}
      fixture(n.x+(n.alongX?0:sign*1.27),.40,n.z+(n.alongX?sign*1.27:0),'#f4bb78',0,0,NICHE_POWER);
    }
    if(low){for(const t of [-1.9,-.95,.95,1.9])p(t,top/2,sign*1.41,.20,top,.10,'stone',towards|up|down);p(0,top-.16,sign*1.425,4,.10,.07,'stone',towards|PY|NY);if(side!==sign)p(0,.16,sign*1.42,3.6,.32,.08,'stone',towards|PY);}
    else buildGothicWall({x:n.x+(n.alongX?0:sign*1.50),z:n.z+(n.alongX?sign*1.50:0),h:top,alongX:n.alongX,insideX:n.alongX?0:-sign,insideZ:n.alongX?-sign:0},add,box);
  }
  if(boat)return;
  if(!kit.layout.grid.get(Math.round(n.x/4)+','+Math.round(n.z/4))?.section)box(n.x,top+.05,n.z,4,.1,4,'stone',NY);
  if(top>=3.8)gothicArch(n.x,n.z,!n.alongX,2.70,top,add);
}
