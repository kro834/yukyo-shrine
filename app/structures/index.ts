import type {Kit} from '../build-kit.ts';
import type {Cell,Room,Wall} from '../shrine-layout.ts';
import type {StageId} from '../stage-profile.ts';
import {seededRandom} from '../seeded-random.ts';
import {bench,type P3} from './joinery.ts';
import {belowUpperDeck} from '../ground-clearance.ts';
import {lidOf} from '../house/ground-above.ts';
import {OPEN_ABOVE} from '../house/yards.ts';
import {crest} from '../house/bridges.ts';
import type {MaterialKey} from '../world-materials.ts';
import {placeStructures,raisePlaces,type PlaceInput} from './place.ts';
import {turned} from './lift.ts';
import {DIR,SIZE} from './plan.ts';
import {StructureRuntime} from './runtime.ts';
import {isRoom} from './shell.ts';
import type {Kind,Placed,RuleContext,StructurePlan} from './types.ts';
import azekura from './kinds/azekura.ts';
import butai from './kinds/butai.ts';
import court from './kinds/court.ts';
import grand,{wallBeside} from './kinds/grand.ts';
import hoist from './kinds/hoist.ts';
import narabi from './kinds/narabi.ts';
import rinzo from './kinds/rinzo.ts';
import sazae from './kinds/sazae.ts';
import {around} from './kinds/sazae-wall.ts';
import shoro from './kinds/shoro.ts';
import suisha from './kinds/suisha.ts';
import taiko from './kinds/taiko.ts';
import yane from './kinds/yane.ts';

/** Everything a world may be given beside its rooms and corridors. */
export const KINDS:readonly Kind[]=[court,shoro,sazae,yane,taiko,butai,rinzo,azekura,suisha,narabi,grand,hoist];
const BY=new Map(KINDS.map(k=>[k.id,k])),SKIN_STREAM=0x5b1d2f;

/** Chooses kinds and sites. Pure and quick: before the walls are raised, because `joined` tells them where to stay away. */
export const planStructures=(input:PlaceInput,kinds:readonly Kind[]=KINDS):StructurePlan=>placeStructures(input,kinds);

/** The same, a few milliseconds at a time. */
export const raiseStructurePlan=(input:PlaceInput):Generator<void,StructurePlan>=>raisePlaces(input,KINDS);

/** Builds all of them, a few milliseconds at a time. */
export function* buildStructures(kit:Kit,plan:StructurePlan):Generator<void>{
  // The same kit with the dressing of a phone, for whatever had to be simplified to stay inside the budget.
  // What a builder switches on it (storey, clipping) must reach the real one.
  const plain:Kit=Object.create(kit,{mobile:{value:true},...Object.fromEntries((['ground','floor','roomProps'] as const).map(k=>[k,{get:()=>kit[k],set:(v:never)=>{kit[k]=v;}}]))});
  for(const p of plan.placed){
    const own=p.fine===false?plain:kit;kit.level(p.level??0);
    yield* BY.get(p.kind)!.build(own,p,{stage:plan.stage,fine:!own.mobile,random:seededRandom((plan.seed^SKIN_STREAM^Math.imul(p.index+1,0x9e3779b1))>>>0)});
    if(p.mouths.some(m=>m.stub.length)){buildStubs(own,p);yield;}
    const key=OVERHEAD[plan.stage];if(key&&p.kind!=='court'){hood(own,p,key);yield;}
  }
  kit.level(0);
}
export const createStructureRuntime=(plan:StructurePlan,ctx:RuleContext,lessMotion?:()=>boolean)=>new StructureRuntime(plan,ctx,KINDS,lessMotion);

type House={cells:readonly Cell[];grid:ReadonlyMap<string,Cell>;rooms:readonly Room[];walls:readonly Wall[];structures:StructurePlan};
/** The layout as the builders of the house have to see it: a room that became a structure is drawn by that alone, inside and
 * toward the garden. Its cells stay in the grid, and its doors in their frames. */
export function withoutStructures<L extends House>(layout:L):L{
  const dressed=layout.structures.placed.filter(isRoom);if(!dressed.length)return layout;
  const own=(x:number,z:number)=>dressed.some(p=>p.cells.some(c=>c.x===x&&c.z===z));
  return {...layout,cells:layout.cells.filter(c=>!own(c.x,c.z)),rooms:layout.rooms.filter(r=>!own(r.x1,r.z1)),
    walls:dressed.reduce<readonly Wall[]>((walls,p)=>walls.flatMap(w=>wallBeside(p,w,layout.grid)??[]),layout.walls)};
}
/** What the carried sheet says of a structure. `cells`: its floor; `way`: a leap with no way back, in eighths of the compass from north. */
export type MapPlate={id:string;kind:'plate';x:number;z:number;floor:number;sign:string;name:string;mark:readonly string[];used:boolean;way?:number;cells:readonly {x:number;z:number}[]};
export const mapPlates=(plan:Pick<StructurePlan,'stage'|'placed'>):MapPlate[]=>plan.placed.map(p=>({
  id:'structure-'+p.index,kind:'plate',...p.centre,floor:0,sign:p.name.slice(0,1),name:p.name,mark:BY.get(p.kind)!.mark(plan.stage),used:false,
  way:p.plan.drop&&[2,4,6,0][turned(p.plan.drop.edge[2],p.turn)],cells:p.cells.filter(c=>c.floor)}));

/** Where a garden has a ceiling instead of a sky. */
const OVERHEAD:Partial<Record<StageId,MaterialKey>>={abyss:'rock',orchestra:'dark',ultrareal:'parallelWindow'};
/** Rock hangs so far below the height that is given for it. */
const LUMPS=1.5;
/** Up to here the sides of a structure are closed by themselves. */
const WALL=3.3;
/** The ceiling leaves out the cells of a building, and past its eaves one looked through that hole into the night sky. So a
 * building brings its own piece: a shaft up from the ceiling round it, closed over its highest point. Seen from within only. */
function hood(kit:Kit,p:Placed,key:MaterialKey){
  if(OPEN_ABOVE.has(p.kind))return;
  const xs=p.cells.map(c=>c.x*SIZE),zs=p.cells.map(c=>c.z*SIZE);if(belowUpperDeck(Math.min(...xs)-2,Math.max(...xs)+2,Math.min(...zs)-2,Math.max(...zs)+2))return;
  const own=new Set(p.cells.map(c=>c.x+','+c.z)),beside=kit.layout.plan.gardens.filter(g=>g.cells.some(([x,z])=>DIR.some(([dx,dz])=>own.has((x+dx)+','+(z+dz))))),level=p.level??0,lids=beside.map(g=>lidOf(kit,g)-level);
  if(!lids.length)return;
  const wall:MaterialKey=kit.gothic?'parallelVelvet':kit.hotel?'parallelPaint':key,low=Math.min(...lids)-LUMPS,high=Math.max(...lids,p.top)+.05,b=bench(kit,0,0,0);
  // A stepping cell between two houses has no garden beside it whose ceiling would run on over it: the shaft is wide enough for it.
  const under=new Set(kit.layout.plan.gardens.flatMap(g=>g.cells.map(([x,z])=>x+','+z))),bare=p.mouths.flatMap(m=>m.stub.map(([x,z])=>({x,z}))),reached=(c:{x:number;z:number})=>DIR.some(([dx,dz])=>under.has((c.x+dx)+','+(c.z+dz)));
  for(let on=true;on;){on=false;for(const c of bare)if(!under.has(c.x+','+c.z)&&reached(c)){under.add(c.x+','+c.z);on=true;}}
  const shaft=[...p.cells,...bare.filter(c=>!under.has(c.x+','+c.z))];for(const c of shaft)own.add(c.x+','+c.z);
  for(const c of shaft){
    const x=c.x*SIZE,z=c.z*SIZE;b.quad(key,[x-2,high,z-2],[x+2,high,z-2],[x+2,high,z+2],[x-2,high,z+2]);
    for(const [dx,dz] of DIR){
      if(own.has((c.x+dx)+','+(c.z+dz)))continue;
      // From left to right for whoever stands inside and looks at this side.
      const at=(s:number,y:number):P3=>[x+dx*2-dz*2*s,y,z+dz*2+dx*2*s];
      // A garden brings its own ceiling up to here. A house ends four metres lower, and between its roof and this shaft whoever stood upstairs looked
      // past the edge of the world: towards a house the shaft comes down to where its ceiling ends, and where nothing stands at all to the height of a wall.
      const k=(c.x+dx)+','+(c.z+dz),house=kit.layout.grid.get(k),foot=under.has(k)?low:Math.min(low,house?crest(kit.layout,c.x+dx,c.z+dz)+house.h-.05-level:WALL);
      b.quad(under.has(k)?key:wall,at(-1,foot),at(1,foot),at(1,high),at(-1,high));
    }
  }
  b.done();
}

/** The stepping cells between a structure and its lane: a plank way on short stones with a hand rail, the same everywhere. */
function buildStubs(kit:Kit,p:Placed){
  // Its posts reach the bed, however deep the water beside it is.
  const {low}=around(kit,p),foot=Math.min(-1.44,low-.35);
  for(const m of p.mouths)for(const [x,z] of m.stub){
    const b=bench(kit,x*SIZE,z*SIZE,(m.to+3&3)),fine=!kit.mobile;                      // local z runs along the way
    for(const u of [-1.55,0,1.55])b.box(u,-.28,0,.16,.2,SIZE,'dark');
    if(fine)for(let n=0;n<13;n++)b.box(0,-.09,-1.85+n*3.7/12,3.5,.09,.285,'planks');else b.box(0,-.09,0,3.5,.09,SIZE,'planks');
    for(const s of [-1,1]){
      for(const v of [-1.9,0,1.9]){b.box(s*1.82,(.24+foot)/2,v,.13,.24-foot,.13,'dark');if(fine)b.box(s*1.82,Math.min(-.75,low-.05),v,.36,.2,.36,'stone');}
      b.box(s*1.82,.98,0,.11,.09,SIZE,'dark');if(fine)b.box(s*1.82,.5,0,.05,.08,SIZE,'wood');
    }
    b.done();
  }
}
