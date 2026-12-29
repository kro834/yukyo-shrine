import * as THREE from 'three';
import {CELL,type Cell} from '../shrine-layout.ts';
import {STAIRS} from '../annex.ts';
import {underUpperDeck} from '../ground-clearance.ts';
import {fieldGround} from '../field-ground.ts';
import {gothicArch} from '../gothic-architecture.ts';
import {floorOf,raiseHotelCell} from '../hotel/cells.ts';
import {raiseHotelSides} from '../hotel/lanes.ts';
import {buildMountainCell} from '../mountain-scenery.ts';
import {layCell} from '../parallel/cells.ts';
import {parallelHeight,parallelOpen} from '../parallel-world.ts';
import {buildCircusCell,circusCeiling,circusCentral} from '../circus-scenery.ts';
import {hotelArea,hotelRoomHeight} from '../hotel-layout.ts';
import {mountainOutdoor} from '../mountain-plan.ts';
import {DIR,type Dir} from '../corridor-plans.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import {bench,type Bench} from '../structures/joinery.ts';
import type {Kit} from '../build-kit.ts';
import {sconceAt} from '../opera/bays.ts';
import {hangSconce,hangingLamp} from '../opera/lamps.ts';
import {overFurniture,scenesOf} from '../rooms/index.ts';
import {openSides} from './bridges.ts';
import {buildHallCell,hallCell} from './stair-hall.ts';
import type {MaterialKey} from '../world-materials.ts';

const narrowSets=new WeakMap<object,Set<string>>(),wallSets=new WeakMap<object,Set<string>>(),fieldSets=new WeakMap<object,(x:number,z:number)=>boolean>();
const narrowCells=({layout}:Kit)=>{let set=narrowSets.get(layout);if(!set)narrowSets.set(layout,set=new Set(layout.narrows.map(n=>Math.round(n.x/4)+','+Math.round(n.z/4))));return set;};
/** Whether both feet of an arch on the border of two cells stand against a wall. `alongX`: it spans from west to east. */
const borne=({layout}:Kit,x:number,z:number,alongX:boolean)=>{
  let walls=wallSets.get(layout);if(!walls)wallSets.set(layout,walls=new Set(layout.walls.map(w=>Math.round(w.x)+','+Math.round(w.z))));
  return [-2,2].every(foot=>[-2,2].some(beside=>walls.has(Math.round(x+(alongX?foot:beside))+','+Math.round(z+(alongX?beside:foot)))));
};
/** Open ground that no deck covers. */
export const fieldCells=({layout}:Kit)=>{let has=fieldSets.get(layout);if(!has){const set=new Set(layout.cells.filter(c=>c.kind==='field'&&!underUpperDeck(c.x*4-2,c.x*4+2,c.z*4-2,c.z*4+2)).map(c=>c.x+','+c.z));fieldSets.set(layout,has=(x,z)=>set.has(x+','+z));}return has;};

const OUT=[PX,NX,PZ,NZ] as const,/** Quarter turns that lay a bench with its x outwards over an edge. */ACROSS=[0,2,1,3] as const;
type Site={lined:ReadonlySet<string>;bays:ReadonlyMap<string,'rail'|'lattice'>;green:ReadonlySet<string>};
const sites=new WeakMap<object,Site>();
const siteOf=({layout}:Kit)=>{let s=sites.get(layout);if(!s)sites.set(layout,s={lined:new Set(layout.narrows.map(n=>Math.round(n.x/4)+','+Math.round(n.z/4))),bays:new Map((layout.plan?.edges??[]).map(e=>[e.x+','+e.z+','+e.dir,e.bay])),green:new Set((layout.plan?.gardens??[]).flatMap(g=>g.cells.map(([x,z])=>x+','+z)))});return s;};
/** Cells that the plan gave a section of their own; rooms, open country, stairs and rails are built as they always were. */
export const planned=(c:Cell)=>!!c.section&&c.section!=='room'&&c.section!=='land'&&c.section!=='rail'&&c.section!=='stair'&&c.section!=='structure';
export type Way={/** Where the floor goes on: east, west, south, north. */open:readonly boolean[];/** 0 a straight piece along z, 1 along x, −1 a corner, a crossing or an end. */run:0|1|-1;/** The side of a gallery that looks into a garden. */out:Dir|-1;/** Quarter turns for a bench whose z runs along the walk and whose x points outwards. */turn:number;lined:boolean};
export function wayOf(kit:Kit,c:Cell):Way{
  const {layout}=kit,site=siteOf(kit),k=c.x+','+c.z,open=DIR.map(([dx,dz])=>layout.grid.has((c.x+dx)+','+(c.z+dz))&&(!layout.joined||layout.joined(c.x,c.z,c.x+dx,c.z+dz)));
  const run=open[0]&&open[1]&&!open[2]&&!open[3]?1:open[2]&&open[3]&&!open[0]&&!open[1]?0:-1,views=([0,1,2,3] as Dir[]).filter(d=>site.bays.has(k+','+d)),out=views.length===1?views[0]:-1;
  return {open,run,out,turn:out>=0?ACROSS[out as Dir]:run===1?1:0,lined:site.lined.has(k)};
}
export const bayOf=(kit:Kit,c:Cell,d:number)=>siteOf(kit).bays.get(c.x+','+c.z+','+d);
/** Whether anything but the night hangs over a cell. Alleys and fields keep their sky wherever the place has one. */
export function covered(kit:Kit,c:Cell):boolean{
  if(kit.parallel)return !parallelOpen(c.kind);if(kit.mountain)return !mountainOutdoor(c);if(kit.hotel)return true;
  return !c.sky&&(kit.gothic||kit.circus||kit.stage==='abyss'||c.kind!=='yokocho'&&c.kind!=='field');
}
/** The low ceiling that slopes down to both walls like the bottom of a boat. `flat`: half width of its level middle, `reach`
 * and `corner`: where it comes down to `drop` below it, in front of a lining and in front of a bare wall. `rib` is the timber under
 * the boards: the clear height is measured below it. The end plates stand `plate` higher than that. */
export const BOAT={flat:.68,reach:1.36,corner:1.82,drop:.5,rib:.07,plate:.24} as const;
export const boatCeiling=(kit:Kit,c:Cell)=>c.section==='low'&&!kit.hotel&&!kit.parallel&&!kit.mountain&&covered(kit,c)&&!(kit.circus&&circusCentral(c.x*4,c.z*4))&&(kit.gothic?c.kind!=='cave':c.kind==='passage'||c.kind==='hall'||c.kind==='stone'||kit.stage==='abyss'&&c.kind==='yokocho');
/** The rim that a crossing's ceiling keeps round its coffer. */
export const coffered=(kit:Kit,c:Cell)=>c.section==='crossing'&&!kit.hotel&&!kit.parallel&&!kit.mountain&&c.kind!=='cave'&&covered(kit,c)&&!(kit.circus&&circusCentral(c.x*4,c.z*4));
/** Stages whose caves are rock and not a set. */
const rocky=(kit:Kit)=>!kit.hotel&&!kit.parallel&&!kit.circus&&!kit.gothic&&!kit.mountain;
/** A cave that looks into a garden: the timber roof of the galleries runs on over it, and its gables would stand in the vault
 * of the rock. Boards close it below them, low enough to belong to the lamps of this storey. */
export const veranda=(kit:Kit,c:Cell)=>c.kind==='cave'&&rocky(kit)&&planned(c)&&c.section!=='low'&&!c.sky&&(c.section==='bridge'||DIR.some((_,d)=>siteOf(kit).bays.has(c.x+','+c.z+','+d)));
const vaulted=(kit:Kit,c:Cell)=>c.kind==='cave'&&rocky(kit)&&!veranda(kit,c);
/** Height at which the ceiling of a cell meets its edges. */
export function seam(kit:Kit,c:Cell):number{
  if(c.h<8){if(kit.hotel)return hotelRoomHeight(c.kind);if(kit.parallel)return parallelHeight(c.kind);if(kit.mountain)return 3.79;}
  if(veranda(kit,c))return Math.min(4.55,c.h);
  const h=kit.circus&&planned(c)?circusCeiling(c):c.h;return coffered(kit,c)?Math.max(3.45,h-.8):h;
}
/** What the vault of a cave has to come down to at a neighbour: a plate behind which everything else ends. */
const portalTo=(kit:Kit,n:Cell):Cell=>planned(n)&&covered(kit,n)?{...n,kind:'hall',h:seam(kit,n)+(boatCeiling(kit,n)?BOAT.plate-.04:0)}:n;
/** The wall between two ceilings of different height. It belongs to the higher cell and stands wholly inside it, so that no
 * face shares a plane with the lower ceiling. */
/** The way goes on under the open sky, into the first court: gardens.ts draws lintel, hood and roof over it, and nothing may hang lower. */
const leadsOut=({layout}:Kit,c:Cell,d:number)=>!!openSides(layout).edges.get(c.x+','+c.z)?.some(e=>e.dir===d&&e.bay==='mouth');
/** From the stage of the opera one looks up into its tiers: auditorium.ts hangs a curtain there, and no wall comes down. */
const ontoStage=({layout}:Kit,c:Cell,n:Cell)=>c.section==='hall'&&n.z<c.z&&layout.structures.placed[layout.structures.at(n.x,n.z)]?.kind==='court';
function buildSteps(kit:Kit,c:Cell,w:Way){
  const {layout,box}=kit,over=covered(kit,c);if(vaulted(kit,c)||kit.mountain||c.section==='room'||!over&&c.section==='bridge'||kit.circus&&circusCentral(c.x*4,c.z*4))return;
  const own=over?seam(kit,c):c.kind==='yokocho'?5.7:c.kind==='field'?4.2:0,x=c.x*4,z=c.z*4;
  const key:MaterialKey=kit.hotel||kit.parallel?'parallelPaint':kit.circus?'circusRed':kit.gothic||c.kind==='factory'||c.kind==='cistern'?'concrete':c.kind==='bath'?'tile':c.kind==='field'||kit.stage==='abyss'&&c.kind==='yokocho'?'rock':c.kind==='yokocho'?'wood':'dark';
  DIR.forEach(([dx,dz],d)=>{
    const n=layout.grid.get((c.x+dx)+','+(c.z+dz));if(!n||!w.open[d]||n.section==='stair'||n.section==='land'||leadsOut(kit,c,d)||kit.gothic&&ontoStage(kit,c,n)||!over&&(n.section==='room'||!covered(kit,n))||vaulted(kit,n))return;
    const from=covered(kit,n)?seam(kit,n)+(boatCeiling(kit,n)?BOAT.plate-.04:0):n.h,rise=own-from,/** Where two of them meet in a corner their undersides must not share a plane. */low=from-(dx?0:.004);if(rise<.03)return;
    // It stands a hand's breadth before the walls beside it: where no panel goes on at its end one would look into it, and through it.
    const ends=DIR.reduce((faces,[ex,ez],e)=>{const m=(ex?dx:dz)?undefined:layout.grid.get((c.x+dx+ex)+','+(c.z+dz+ez));return (ex?dx:dz)||!w.open[e]||m&&covered(kit,m)&&seam(kit,m)<=from+.01?faces:faces|OUT[e];},0);
    box(x+dx*1.87,(low+own)/2,z+dz*1.87,dx?.26:4,own-low,dx?4:.26,key,ALL&~PY&~(dx?PZ|NZ:PX|NX)&~(covered(kit,n)?OUT[d]:0)|ends);
    // A beam carries it: a high room begins with a threshold over one's head.
    if(rise>.5&&!kit.hotel&&!kit.parallel){const beam:MaterialKey=kit.gothic?'stone':kit.circus?'circusPaint':key==='concrete'||key==='tile'?'steel':'wood';const foot=from+(dx?.012:.018);box(x+dx*1.70,(foot+from+.26)/2,z+dz*1.70,dx?.10:4,from+.26-foot,dx?4:.10,beam,ALL&~OUT[d]&~(dx?PZ|NZ:PX|NX)|ends);}
  });
}
const STEPS=6;
/** Climb of a cell from its low to its high end, in metres; positive towards +x or +z. */
function climbOf(kit:Kit,c:Cell,alongX:boolean){const plane=kit.layout.relief.plane(c.x,c.z),x=c.x*4,z=c.z*4;return alongX?plane(x+2,z)-plane(x-2,z):plane(x,z+2)-plane(x,z-2);}
/** Whether a floor climbs so steeply that it needs treads instead of sloping boards. */
export const steep=(kit:Kit,c:Cell)=>!kit.mountain&&(Math.abs(climbOf(kit,c,true))>.501||Math.abs(climbOf(kit,c,false))>.501);
/** Six level treads, each at the height that the slope has in its middle: the feet of whoever walks the slope are never more
 * than eight centimetres off. */
function buildTreads(kit:Kit,c:Cell,key:MaterialKey){
  const {box,layout}=kit,x=c.x*4,z=c.z*4,alongX=Math.abs(climbOf(kit,c,true))>.5,climb=climbOf(kit,c,alongX),plane=layout.relief.plane(c.x,c.z),up=climb>0?1:-1,rise=Math.abs(climb)/STEPS,run=4/STEPS,timber=key==='planks';
  const front=alongX?up>0?NX:PX:up>0?NZ:PZ,put=(t:number,y:number,w:number,h:number,m:MaterialKey,faces:number)=>box(x+(alongX?t:0),y,z+(alongX?0:t),alongX?w:4,h,alongX?4:w,m,faces);
  for(let i=0;i<=STEPS;i++){
    const t=(-2+(i+.5)*run)*up,high=i<STEPS?plane(x+(alongX?t:0),z+(alongX?0:t)):plane(x+(alongX?2*up:0),z+(alongX?0:2*up)),h=i&&i<STEPS?rise:rise/2,edge=(-2+i*run)*up;
    kit.level(high);
    // The nose of a tread stands out a little over its riser, which is what the eye counts on the way down.
    if(i<STEPS)if(timber){put(t-up*(run/4+.0125),-.02,run/2+.025,.04,'wood',PY|front);put(t+up*run/4,-.02,run/2,.04,'wood',PY);}else put(t-up*.0125,-.025,run+.025,.05,key,PY|front);
    put(edge+up*.01,-h/2-.01,.02,h+.02,timber?'dark':key,front);
  }
  kit.stand(c.x,c.z);
}
const FLOORS:Readonly<Partial<Record<Cell['kind'],MaterialKey>>>={stone:'stone',bath:'tile',factory:'concrete',cistern:'concrete',yokocho:'pavement',cave:'rock'};
const underlaid=new WeakMap<object,Set<string>>();
/** Whether a room lays a floor of its own over this cell. That floor stays four centimetres away from the walls, and the pale tiles of a
 * bath or the pavement of an alley would shine in the slit as a bright hair along every skirting: there the ground is dark wood, a shadow. */
function under({stage,layout}:Kit,c:Cell){
  let set=underlaid.get(layout.rooms);if(!set){underlaid.set(layout.rooms,set=new Set());const deals=scenesOf(stage,layout);for(const r of layout.rooms)if(deals.has(r.id))for(let x=r.x1;x<=r.x2;x++)for(let z=r.z1;z<=r.z2;z++)set.add(x+','+z);}
  return set.has(c.x+','+c.z);
}
/** The floor of every cell but the planks of a bridge, which belong to the gardens. */
function buildFloor(kit:Kit,c:Cell,w:Way){
  const {box,layout}=kit,x=c.x*4,z=c.z*4,key:MaterialKey=kit.gothic?c.kind==='shop'||c.kind==='yokocho'?'planks':'concrete':FLOORS[c.kind]??'planks';
  if(c.kind==='field'&&!kit.gothic)kit.add(fieldGround(x,z,kit.seed,fieldCells(kit)),'earth');
  else if(steep(kit,c))buildTreads(kit,c,key);else box(x,-.14,z,4,.28,4,key,PY);
  // Where a bridge leaves, the house stands on stone down to the water.
  DIR.forEach(([dx,dz],d)=>{if(w.open[d]&&layout.grid.get((c.x+dx)+','+(c.z+dz))?.section==='bridge')box(x+dx*1.93,-.76,z+dz*1.93,dx?.1:4,1.48,dx?4:.1,'stone',OUT[d]);});
}
/** Boards over one's head. Their sides show only where a garden or a cell without a ceiling lies beside them, their top only
 * from a terrace that lies higher. */
export function lid(kit:Kit,c:Cell,key:MaterialKey,h:number,thick=.24){
  const {layout}=kit,{green}=siteOf(kit);let faces=NY|(layout.relief.flat?0:PY);
  DIR.forEach(([dx,dz],d)=>{const k=(c.x+dx)+','+(c.z+dz),n=layout.grid.get(k);if(n?!covered(kit,n):green.has(k))faces|=OUT[d];});
  kit.box(c.x*4,h+thick/2,c.z*4,4,thick,4,key,faces);
}
const DOWN=NY|PX|NX;
/** Timber under the boards: beams across the walk and laths along it, a frame where ways meet, rafters towards an open side. */
function buildBeams(kit:Kit,b:Bench,c:Cell,w:Way,key:MaterialKey,lath:MaterialKey,h=c.h){
  const fine=!kit.mobile;
  if(c.section==='climb'||w.run>=0&&w.out<0&&steep(kit,c)){for(const v of fine?[-4/3,0,4/3]:[-1,1])b.box(0,h-.08,v,3.7,.16,.12,key,NY|PZ|NZ);return;}
  if(w.out>=0||c.section==='bridge'&&w.run>=0){
    // Rafters stop at the lintel of the open side; nothing hangs over the rail.
    const both=c.section==='bridge'&&w.out<0;for(const v of fine?[-1.5,-.5,.5,1.5]:[-1,1])b.box(both?0:.04,h-.05,v,both?3.8:3.72,.10,.08,key,NY|PZ|NZ);
    if(both)b.box(0,h-.06,0,.14,.12,4,lath,DOWN);return;
  }
  if(w.run>=0){for(const v of fine?[-1,1]:[0])b.box(0,h-.10,v,3.7,.20,.14,key,NY|PZ|NZ);for(const u of fine?[-1.1,0,1.1]:[0])b.box(u,h-.035,0,.06,.07,4,lath,DOWN);return;}
  for(const s of [-1,1]){b.box(0,h-.10,s,2.14,.20,.14,key,NY|PZ|NZ);b.box(s,h-.09,0,.14,.18,1.86,key,DOWN);}
  if(fine)DIR.forEach(([dx,dz],d)=>{if(w.open[d])kit.box(c.x*4+dx*1.91,h-.08,c.z*4+dz*1.91,dx?.14:3.7,.16,dx?3.7:.14,key,NY|(dx?PX|NX:PZ|NZ));});
}
/** Metres beside the middle at which a lamp hangs out of the way of the tallest mask. */
export const ASIDE=.92;
const hand=(c:Cell)=>Math.floor((c.x+c.z)/3)&1?1:-1;
/** Where a lamp hangs, in metres from the middle of its cell: beside the walk, on the inner side of a gallery; where ways meet it
 * hangs between two of them, in a corner of the cell that nobody crosses. */
export function lampPlace(c:Cell,w:Way):readonly [x:number,z:number]{
  if(w.run>=0){const s=w.out>=0?-DIR[w.out as Dir][w.run===1?1:0]:hand(c);return w.run===1?[0,s*ASIDE]:[s*ASIDE,0];}
  const shut=([sx,sz]:readonly [number,number])=>(w.open[sx>0?0:1]?0:2)+(w.open[sz>0?2:3]?0:2)-(w.out>=0&&(DIR[w.out as Dir][0]===sx||DIR[w.out as Dir][1]===sz)?3:0),h=hand(c);
  const [sx,sz]=([[h,h],[-h,-h],[h,-h],[-h,h]] as const).reduce((a,b)=>shut(b)>shut(a)?b:a);return [sx*ASIDE,sz*ASIDE];
}
/** A lantern on its cord, beside the middle where the ceiling is low and over it where there is room. */
export function hangLantern(kit:Kit,c:Cell,w:Way,top:number,o:{y?:number;power?:number;middle?:boolean}={}){
  const middle=o.middle??top>=3.8,y=o.y??Math.min(3.4,top-(middle?.66:.68)),power=o.power??(middle?8:7),[u,v]=middle?[0,0]:lampPlace(c,w),x=c.x*4+u,z=c.z*4+v,b=bench(kit,x,z);
  if(kit.gothic){hangingLamp(b,y,top,0,0,!kit.mobile);b.done();kit.fixture(x,y-.18,z,undefined,0,.10,power);return;}
  kit.lantern(x,y,z,false,power);if(top>y+.34)b.box(0,(y+.32+top)/2,0,.02,top-y-.32,.02,'gold',ALL&~PY&~NY);b.done();
}
/** Works: a tube in a steel tray over the walk, or a caged lamp on the wall where the ceiling is low. */
function buildWorksLamp(kit:Kit,b:Bench,c:Cell,w:Way,h:number){
  const light:MaterialKey=c.kind==='factory'?'light':'coolLight';
  if(h<3.2){wallLamp(kit,c,w,light);return;}
  b.box(0,h-.30,0,.32,.12,1.7,'steel',ALL&~PY);b.box(0,h-.375,0,.17,.04,1.45,light,ALL&~PY);const [x,,z]=b.at([0,0,0]);kit.fixture(x,h-.45,z,undefined,0,0,c.h>=3.8?8:7);
}
function wallLamp(kit:Kit,c:Cell,w:Way,light:MaterialKey){
  // On a wall that is there and has no door: beside the walk on a straight piece, else on the first closed side.
  const door=(d:number)=>kit.layout.doors.some(o=>!o.floor&&Math.hypot(o.x-c.x*4-DIR[d][0]*2,o.z-c.z*4-DIR[d][1]*2)<1.6),free=[0,1,2,3].filter(d=>!w.open[d]&&!bayOf(kit,c,d)&&!door(d));
  if(!free.length){hangLantern(kit,c,w,c.h,{y:Math.min(2.2,c.h-.6),power:5,middle:false});return;}
  const side=free[hand(c)>0?0:free.length-1],put=bench(kit,c.x*4,c.z*4,ACROSS[side]);
  put.box(1.68,2.12,0,.32,.34,.16,'dark');put.box(1.45,2.1,0,.17,.24,.20,light,ALL&~PY&~NY);put.box(1.46,2.24,0,.22,.04,.26,'dark',ALL);put.box(1.46,1.96,0,.22,.04,.26,'dark',ALL);put.done();
  const [x,,z]=put.at([1.30,0,0]);kit.fixture(x,2.1,z,undefined,0,0,5);
}
/** An alley or a field under the open sky: wires, or a post with its lamp. */
function buildOpen(kit:Kit,b:Bench,c:Cell,w:Way){
  // The planks and the roof of a bridge between two lanes come with the gardens, its lamp hangs from their boards at 3.45 m.
  if(c.section==='bridge'){if(c.lamp&&!c.sky)hangLantern(kit,c,w,Math.min(c.h,3.45));return;}
  if(c.kind==='yokocho'){
    if(c.z%4===0){b.box(0,4.2,0,4,.018,.018,'black');b.box(0,4.05,.2,4,.018,.018,'black');}
    if(c.lamp&&c.section!=='torii'&&c.section!=='hall'&&!w.lined){b.box(0,4.12,0,4,.016,.016,'black',NY|PZ|NZ);hangLantern(kit,c,w,4.12,{y:c.section==='crossing'?3.4:3.15,middle:c.section==='crossing'});}
  }else if(c.kind==='field'&&c.lamp&&c.section!=='torii'&&c.section!=='hall'){
    // The post stands in a corner that has a wall behind it, never at the rail.
    const s=w.out>=0?-1:hand(c),[x,,z]=b.at([s*1.55,0,1.55]);b.box(s*1.55,.8,1.55,.13,1.6,.13,'wood',ALL&~PY&~NY);kit.lantern(x,1.8,z,false,7);
  }
}
/** Every cell of a drawn plan: floor, the ceilings that end at their own cell, the lamp of its stretch. What spans cells or
 * makes a hall, a gate, a coffer or a low passage follows in sections.ts. */
function buildPlanned(kit:Kit,c:Cell){
  const x=c.x*4,z=c.z*4,{layout,site,gothic,add}=kit,{kind,h}=c,s=c.section,w=wayOf(kit,c),b=bench(kit,x,z,w.turn),own=s==='hall'||s==='crossing'||boatCeiling(kit,c),lamp=!!c.lamp&&s!=='hall'&&s!=='torii';
  if(s!=='bridge')buildFloor(kit,c,w);
  if(!covered(kit,c))buildOpen(kit,b,c,w);
  else if(gothic){
    if(!w.lined&&!own){lid(kit,c,'stone',h,.18);
      if(w.out>=0||s==='bridge')for(const v of [-1,1])b.box(w.out>=0?.04:0,h-.09,v,3.7,.18,.22,'stone',NY|PZ|NZ);
      // Halfway between two lamps, so that every vault frames a pool of light.
      else if(w.run>=0&&((c.x+c.z)%3+3)%3===1&&!underUpperDeck(x-2,x+2,z-2,z+2)&&s!=='torii'){const [ax,,az]=b.at([0,0,2-4*(w.turn&1)]),across=!(w.turn&1);if(borne(kit,ax,az,across))gothicArch(ax,az,across,4,h,add);}}
    // In front of the house and in the chapel the lamp of a straight piece hangs on its wall.
    if(lamp&&!w.lined){const side=sconceAt(kit,c.x,c.z);if(side===undefined)hangLantern(kit,c,w,h,{middle:h>=3.8});else hangSconce(kit,c.x,c.z,side);}
  }else if(kind==='cave'){
    const boards=veranda(kit,c),[u,v]=lampPlace(c,w),top=boards?seam(kit,c):Math.min(site.cave.heightAt(x+u,z+v)+.02,h+.9);
    if(boards){
      // The rock of the walls draws back under its crown: the boards reach into it.
      const [e,o,n,f]=w.open.map((go,d)=>go||bayOf(kit,c,d)?2:2.3);kit.box(x+(e-o)/2,top+.03,z+(n-f)/2,e+o,.06,n+f,'dark',NY);if(s!=='hall')buildBeams(kit,b,c,w,'wood','wood',top);
    }else{
      add(site.cave.roof(c),'rock');
      DIR.forEach(([dx,dz],d)=>{const n=layout.grid.get((c.x+dx)+','+(c.z+dz));if(n&&w.open[d]&&!vaulted(kit,n)){const portal=site.cave.portal(c,portalTo(kit,n),dx,dz);if(portal)add(portal,'rock');}});
    }
    if(lamp)hangLantern(kit,c,w,top,{y:2.6,power:5,middle:false});
  }else if(!w.lined){
    const works=kind==='factory'||kind==='bath'||kind==='cistern',rock=kind==='yokocho'||kind==='field';
    if(!own)lid(kit,c,works?'concrete':rock?'rock':'dark',h);
    if(!own&&s!=='torii'&&!rock)if(works){
      const deep=s==='low'?.08:Math.min(.22,h-2.81);if(s!=='low'||kind!=='bath')b.box(0,h-deep/2,w.out>=0?-1:0,3.7,deep,.2,kind==='factory'?'steel':'concrete',NY|PZ|NZ);
      // Pipes keep to the wall side: the middle is the way of the tall ones.
      if(kind!=='bath'&&w.run>=0)b.geometry(new THREE.CylinderGeometry(.08,.08,4,kit.mobile?6:8,1,true).rotateX(Math.PI/2).translate(-1.42,h-.26,0),kind==='factory'?'rust':'steel');
    }else if(s==='low'){
      // A board of 2.80 m has no room for beams over the middle: they end at two rails beside it.
      if(w.run>=0||w.out>=0)for(const u of [-1,1]){b.box(u*.79,h-.05,0,.12,.10,4,'wood',DOWN);if(!kit.mobile)for(const v of [-1.5,-.5,.5,1.5])b.box(u*1.35,h-.03,v,1,.06,.08,'wood',NY|PZ|NZ);}
    }else buildBeams(kit,b,c,w,kind==='shop'?'wood':'red','wood');
    if(lamp&&!boatCeiling(kit,c)){if(works)buildWorksLamp(kit,b,c,w,h);else if(h<3.2)wallLamp(kit,c,w,'light');else hangLantern(kit,c,w,h);}
    if(lamp&&boatCeiling(kit,c))wallLamp(kit,c,w,'light');
  }
  b.done();buildSteps(kit,c,w);
}

/** The canvas walls of the circus end at 4.25 m: where a cloth hangs higher, a painted frieze closes the slit over them. */
export function frieze(kit:Kit,c:Cell,h:number){
  if(h<4.26)return;
  DIR.forEach(([dx,dz],d)=>{
    if(kit.layout.grid.has((c.x+dx)+','+(c.z+dz))||bayOf(kit,c,d))return;
    kit.box(c.x*4+dx*1.95,(h+4.1)/2,c.z*4+dz*1.95,dx?.06:4,h-4.1,dx?4:.06,'circusRed',ALL&~(dx?PZ|NZ:PX|NX)&~PY);
    kit.box(c.x*4+dx*1.90,4.16,c.z*4+dz*1.90,dx?.12:4,.10,dx?4:.12,'circusBrass',ALL&~(dx?PZ|NZ:PX|NX));
  });
}

/** Floor, ceiling, beams and lamp of one ground cell. */
export function buildCell(kit:Kit,c:Cell){
  if(hallCell(c)){buildHallCell(kit,c);return;}
  const {stage,seed,layout,hotel,mountain,parallel,circus,gothic,add,box,cylinder,fixture,circusFixture,lantern,site}=kit;
  const {cave,landforms,civic:civicSites}=site,narrow=narrowCells(kit),isFieldCell=fieldCells(kit);
  const drawn=planned(c),way=drawn?wayOf(kit,c):null;
  // What ends at floor level in the cells of these two places is their floor: a bridge has its own, and a steep climb gets treads of the same stuff.
  const bare=drawn&&(c.section==='bridge'||steep(kit,c)),shell=():Kit['add']=>{let floor=false;return !bare?add:(g,m)=>{g.computeBoundingBox();if(Math.abs(g.boundingBox!.max.y-.02)>.04){add(g,m);return;}g.dispose();if(!floor&&c.section!=='bridge')buildTreads(kit,c,m);floor=true;};};
  if(hotel){if(bare&&c.section!=='bridge')buildTreads(kit,c,floorOf(hotelArea(c.kind)));raiseHotelCell(kit,c,{open:way?.open,bare,ceiling:c.h<8});raiseHotelSides(kit,c.x,c.z);if(way)buildSteps(kit,c,way);return;}
  if(mountain){buildMountainCell(kit,c);return;}
  if(parallel){layCell(kit,c);if(way){buildSteps(kit,c,way);return;}
    // Where a lower room opens into this one, the step between the two ceilings would show the void above it.
    const h=parallelHeight(c.kind);if(!parallelOpen(c.kind))for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=layout.grid.get((c.x+dx)+','+(c.z+dz)),low=n&&!parallelOpen(n.kind)?parallelHeight(n.kind):h;if(low<h)box(c.x*4+dx*2.08,(h+low)/2+.08,c.z*4+dz*2.08,dx?.16:4.2,h-low+.16,dx?4.2:.16,'parallelPaint');}
    return;}
  if(circus){
    if(!way){buildCircusCell(c,add,circusFixture);return;}
    const s=c.section,[u,v]=lampPlace(c,way);
    buildCircusCell(c,add,circusFixture,{bare,open:c.sky||s==='hall'||coffered(kit,c)||boatCeiling(kit,c),dark:s==='torii'||c.sky,beside:s==='crossing'||s==='hall'?undefined:[c.x*4+u,c.z*4+v]});
    if(bare&&s!=='bridge')buildTreads(kit,c,'planks');buildSteps(kit,c,way);
    if(covered(kit,c)&&s!=='hall'&&!circusCentral(c.x*4,c.z*4))frieze(kit,c,seam(kit,c));return;
  }
  if(drawn){buildPlanned(kit,c);return;}
  const x=c.x*CELL,z=c.z*CELL,kind=c.kind,clear=c.section!=='room'||!overFurniture(kit,c);
  if(gothic){
    box(x,-.14,z,4,.28,4,kind==='shop'||kind==='yokocho'?'planks':'concrete');
    box(x,c.h+.09,z,4,.18,4,'stone');
    // A hall that opens into a lower passage would show the void above that passage.
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=layout.grid.get((c.x+dx)+','+(c.z+dz));if(n&&n.h<c.h-.05)box(x+dx*2.1,(n.h+c.h)/2+.05,z+dz*2.1,dx?.2:4.2,c.h-n.h+.1,dx?4.2:.2,'concrete');}
    const underDeck=underUpperDeck(x-2,x+2,z-2,z+2),nearStair=STAIRS.some(s=>x+2>s.minX-.6&&x-2<s.maxX+.6&&z+2>s.minZ-1.5&&z-2<s.maxZ+1.5);
    // Halfway between two arches, so that every vault frames a pool of light.
    if(!nearStair&&Math.abs(c.x+c.z)%4===2){
      const y=Math.min(c.h-.6,3.65),b=bench(kit,x,z);hangingLamp(b,y,c.h,0,0,!kit.mobile);b.done();fixture(x,y-.18,z,undefined,0,.10);
    }
    return;
  }
  const ground=(own:MaterialKey):MaterialKey=>under(kit,c)?'dark':own;
  if(kind==='yokocho'){
    if(stage==='abyss')box(x,c.h+.1,z,4,.2,4,'rock');
    box(x,-.14,z,4,.28,4,ground('pavement'));
    if(clear&&(c.x+c.z)%3===0){if(covered(kit,c))lantern(x+.85,3.1,z);else{lantern(x+1.12,2.45,z);cylinder(x+1.55,1.45,z,.05,2.9,'wood');box(x+1.3,2.84,z,.6,.06,.06,'wood');box(x+1.55,.05,z,.34,.1,.34,'stone');}}
    if(c.z%4===0){box(x,4.2,z,4,.018,.018,'black');box(x,4.05,z+.2,4,.018,.018,'black');}
    return;
  }
  if(kind==='cave'){
    box(x,-.17,z,4,.34,4,'rock');add(cave.roof(c),'rock');
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=layout.grid.get((c.x+dx)+','+(c.z+dz));if(n&&(!vaulted(kit,n)||n.section==='structure')){const portal=cave.portal(c,portalTo(kit,n),dx,dz);if(portal)add(portal,'rock');}}
    if(clear&&(c.x-c.z)%8===0){
      lantern(x,2.6,z);
      const bottom=2.94,top=cave.heightAt(x,z)+.02;
      if(top>bottom){const chain=new THREE.CylinderGeometry(.008,.008,top-bottom,5);chain.translate(x,(top+bottom)/2,z);add(chain,'steel');}
    }
    return;
  }
  if(kind==='field'){
    if(stage==='abyss')box(x,c.h+.1,z,4,.2,4,'rock');
    const landscape=landforms?.regionAt(x,z)?.identity,urban=landscape==='underpass'||landscape==='greenway'||landscape==='floodgate';
    add(fieldGround(x,z,seed,isFieldCell),urban?'concrete':landscape==='riverside'?'pavement':'earth');
    if(clear&&(c.x+c.z)%9===0&&!civicSites.some(s=>Math.abs(s.x-x)<=6&&Math.abs(s.z-z)<=6)){
      cylinder(x+1.5,.8,z+1.5,.07,1.6,urban?'steel':'wood');
      if(urban){box(x+1.5,1.65,z+1.5,.18,.24,.18,'dark');box(x+1.5,1.66,z+1.5,.19,.14,.19,'glass');fixture(x+1.5,1.72,z+1.5,'#b4c7c2');}
      else lantern(x+1.5,1.8,z+1.5);
    }
    return;
  }
  if(kind==='shop'){
    box(x,-.14,z,4,.28,4,'planks');box(x,c.h+.1,z,4,.2,4,'dark');box(x,c.h-.12,z,4,.18,.15,'wood');
    if(clear&&(c.x+c.z)%4===0){lantern(x,3.4,z);box(x,4,z,.03,1,.03,'dark');}
    return;
  }
  if(kind==='factory'||kind==='bath'||kind==='cistern'){
    const factory=kind==='factory',bath=kind==='bath';
    box(x,-.14,z,4,.28,4,ground(bath?'tile':'concrete'));box(x,c.h+.12,z,4,.24,4,'concrete');
    box(x,c.h-.15,z,4,.3,.24,factory?'steel':'concrete');
    if(clear&&(c.x+c.z)%4===0){
      box(x,c.h-.36,z,1.7,.13,.32,'steel');box(x,c.h-.44,z,1.45,.04,.17,factory?'light':'coolLight');
      fixture(x,c.h-.5,z);
    }
    if(factory||!bath){
      const ew=layout.grid.has((c.x+1)+','+c.z)||layout.grid.has((c.x-1)+','+c.z);
      const pipe=new THREE.CylinderGeometry(.09,.09,4,8);pipe.rotateZ(ew?Math.PI/2:0);if(!ew)pipe.rotateX(Math.PI/2);
      pipe.translate(x,c.h-.6,z+.7);add(pipe,factory?'rust':'steel');
    }
    return;
  }
  box(x,-.14,z,4,.28,4,ground(kind==='stone'?'stone':'planks'));
  box(x,c.h+.12,z,4,.24,4,'dark');
  if(kind!=='stone'){if((c.x+c.z)%2===0){box(x,Math.max(2.9,c.h-.32),z,.12,.14,4,'dark');box(x,c.h-.22,z+1.15,4,.11,.1,'wood');box(x,c.h-.22,z-1.15,4,.11,.1,'wood');}}
  box(x,c.h-.12,z,4,.22,.18,'red');
  if(c.section==='stair')buildSteps(kit,c,wayOf(kit,c));
  else if(!c.section)for(const [dx,dz] of [[1,0],[0,1]]){
    const n=layout.grid.get((c.x+dx)+','+(c.z+dz));
    if(n&&n.kind!=='field'&&n.kind!=='yokocho'&&n.h!==c.h){const bottom=Math.min(n.h,c.h),height=Math.abs(c.h-n.h);box(x+dx*2,bottom+height/2,z+dz*2,dx?.28:4,height,dz?.28:4,'dark');}
  }
  if(clear&&kind==='passage'&&!narrow.has(c.x+','+c.z)&&(c.x+c.z)%3===0){lantern(x,c.h-.68,z);box(x,c.h-.12,z,.025,.65,.025,'gold');}
  // Halls and stone floors are wide: one lantern to eight cells, low enough to light the floor, keeps them readable. The
  // slanted lattice meets every row and every column, so that no way slips between the lamps.
  if(clear&&(kind==='hall'||kind==='stone')&&(c.x+3*c.z)%8===0&&!STAIRS.some(s=>x>s.minX-2&&x<s.maxX+2&&z>s.minZ-2&&z<s.maxZ+2)){
    const y=Math.min(3.4,c.h-.68);lantern(x,y,z);box(x,(y+.28+c.h)/2,z,.025,c.h-y-.28,.025,'gold');
  }
}

/** Sills and lintels where one wing meets another; no signs and nothing to walk around. */
export function buildThresholds(kit:Kit){
  const {layout,box}=kit;
  for(const c of layout.cells)for(const [dx,dz] of [[1,0],[0,1]]){
    const n=layout.grid.get((c.x+dx)+','+(c.z+dz));
    if(!n||n.kind===c.kind||c.kind==='field'||n.kind==='field'||!['factory','bath','cistern','shop','cave'].includes(n.kind)&&!['factory','bath','cistern','shop','cave'].includes(c.kind))continue;
    const x=c.x*4+dx*2,z=c.z*4+dz*2,metal=['factory','cistern'].includes(n.kind)||['factory','cistern'].includes(c.kind);
    kit.level(layout.land(x,z));
    box(x,.012,z,dx?.18:3.65,.018,dz?.18:3.65,metal?'steel':'gold');
    box(x,Math.min(c.h,n.h)-.25,z,dx?.28:4,.32,dz?.28:4,metal?'rust':'red');
    for(const side of [-1,1])box(x+(dz?side*1.88:0),1.6,z+(dx?side*1.88:0),.12,3.2,.12,metal?'steel':'wood');
  }
  kit.level(0);
}
