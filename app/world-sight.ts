import type {createSectorLayout} from './sector-layout.ts';
import type {StageId} from './stage-profile.ts';
import {atOnce} from './build-progress.ts';
import type {NightField} from './lamp-field.ts';
import {NIGHT_LIGHT,raiseNight,type Night,type NightAt} from './open-air.ts';
import {Sightlines,type SightDoor} from './sightlines.ts';
import {HIGH_STAIRS,SECOND_DECK,THIRD_DECK} from './vertical-layout.ts';
import {STAIRS,VOID_CELLS} from './annex.ts';
import {underUpperDeck} from './ground-clearance.ts';
import {parallelOpen} from './parallel-world.ts';
import {withYards} from './house/yards.ts';

type Layout=ReturnType<typeof createSectorLayout>;
type Wall=Layout['walls'][number];
type StoreyDoor=SightDoor&{spec:{floor?:number}};
const between=(v:number,a:number,b:number)=>v>=a-.01&&v<=b+.01;
/** The grid the lamp map is baked on: the same walls, or open ground where nothing blocks a lamp. Light goes up as far as the
 * air does; only decks and the upper building have a storey of light of their own. */
export function createLampSight(stage:StageId,plain:Layout,doors:readonly StoreyDoor[]){
 const layout=withYards(plain),[middle,top]=openAloft(stage,layout),airy=unwalled(stage,layout),lofts=[middle,top].flatMap((cells,from)=>[true,false].map(bare=>({from,to:from+1,cells:cells.filter(c=>airy(c)===bare),loft:true,bare})));
 // The parallel world's rails block no view, but its lamps were tuned on walls alone.
 if(stage==='parallel'||stage==='mountain')return new Sightlines([
  {cells:layout.walked,walls:[...layout.walls.filter(high),...layout.structures.walls],enclosed:false},
  {cells:SECOND_DECK.cells,walls:[],enclosed:false},{cells:THIRD_DECK.cells,walls:[],enclosed:false}],lofts,()=>true);
 const lower=[...well(STAIRS),...VOID_CELLS],upper=well(HIGH_STAIRS),outdoor=roofless(stage,layout);
 return new Sightlines([groundOf(stage,layout,doors,high),{cells:[...SECOND_DECK.cells,...ANNEX_CELLS],walls:[],enclosed:true},{cells:THIRD_DECK.cells,walls:[],enclosed:true}],
  [{from:0,to:1,cells:lower},{from:1,to:0,cells:lower},{from:1,to:2,cells:upper},{from:2,to:1,cells:upper},...lofts],(c,layer)=>layer===0&&(stage==='circus'||!sealed(stage)&&outdoor(c)));
}
/** The upper building over the great stair, in cells. */
const ANNEX={x1:12,x2:23,z1:0,z2:8},ANNEX_CELLS=Array.from({length:(ANNEX.x2-ANNEX.x1+1)*(ANNEX.z2-ANNEX.z1+1)},(_,i)=>({x:ANNEX.x1+Math.floor(i/(ANNEX.z2-ANNEX.z1+1)),z:ANNEX.z1+i%(ANNEX.z2-ANNEX.z1+1)}));
/** From these heights on a surface asks the next storey of the lamp map; `lampLevelGLSL` holds the same two. */
const BORDERS=[4.62,9.42] as const;
/** Cells whose air goes on through each of the two borders between the storeys of the lamp map: gardens and whatever yard
 * takes their place, lanes under the sky, towers, caves, high halls. Said the other way round, because the rest of the world is
 * the shorter list: everywhere but under a deck and under a ceiling that hangs lower. */
export function openAloft(stage:StageId,layout:Pick<Layout,'grid'|'plan'>):readonly [readonly {x:number;z:number}[],readonly {x:number;z:number}[]]{
 const outdoor=roofless(stage,layout),out:[{x:number;z:number}[],{x:number;z:number}[]]=[[],[]],annex=new Set(ANNEX_CELLS.map(c=>c.x+','+c.z));
 for(let x=-WORLD;x<=WORLD;x++)for(let z=-WORLD;z<=WORLD;z++){
  const k=x+','+z,c=layout.grid.get(k),second=SECOND_DECK.grid.has(k)||annex.has(k),
   // The vault of a cave is modelled up to its rock, whatever its height is given as; the last hand of a wall under a ceiling at 4.7 m still asks the storey above.
   ends=!c||c.section==='structure'||c.kind==='cave'||outdoor(c)?Infinity:c.h+.12;
  if(!second&&ends>BORDERS[0])out[0].push({x,z});
  // The decks of the parallel world are terraces: the light of their lamps goes up as well.
  if(!THIRD_DECK.grid.has(k)&&(second?stage==='parallel':ends>BORDERS[1]))out[1].push({x,z});
 }
 return out;
}
/** Structures that are one high room from the ground to the roof. Every other lamp above 4.62 m in a structure hangs over a deck or a roof. */
const HIGH_ROOMS=new Set<string>(['sazae','grand']);
/** Whether the air above the ground storey lies open there: no wall of a house stands round it any more. */
function unwalled(stage:StageId,layout:Pick<Layout,'grid'|'plan'|'structures'>){
 const outdoor=roofless(stage,layout),rooms=new Set(layout.structures.placed.filter(p=>HIGH_ROOMS.has(p.kind)).flatMap(p=>p.cells.map(c=>c.x+','+c.z)));
 return (at:{x:number;z:number})=>{const k=at.x+','+at.z,c=layout.grid.get(k);return !rooms.has(k)&&(!c||c.section==='structure'||outdoor(at));};
}
/** Where moon and sky reach the ground: gardens, bridges and lanes without a roof, and the cells behind an open rail.
 * Null where no garden lies under the sky: without gardens the sky of `sight` alone decides, and under the rock of 深淵 or the
 * ceilings of オーケストラ and ウルトラリアル there is none. */
export const nightOver=(layout:Layout,sight:Sightlines):NightField|null=>atOnce(raiseNightOver(layout,sight));
export function* raiseNightOver(plain:Layout,sight:Sightlines):Generator<void,NightField|null>{
 const layout=withYards(plain),index=(x:number,z:number)=>(z-sight.minZ)*sight.columns+x-sight.minX,{plan}=layout;
 // A cloth hangs over the alleys and fields of サーカス.
 if(!plan.gardens.some(g=>g.sky))return null;
 const night=yield* raiseNight(plan,layout.relief,{structures:layout.structures.placed,open:(x,z)=>{const c=layout.grid.get(x+','+z);return !!c&&layout.stage!=='circus'&&skyAbove(layout.stage,c);},
  // A door is no wider than a man and stands under a lintel: for the moon it is wall like the rest.
  wall:(x,z,d)=>d===3?sight.walledSouth(index(x,z-1)):sight.walledEast(index(x-1,z)),
  deck:(x,z)=>x>=ANNEX.x1&&x<=ANNEX.x2&&z>=ANNEX.z1&&z<=ANNEX.z2||underUpperDeck(x*4-2,x*4+2,z*4-2,z*4+2)});yield;return throughEnds(night,layout,sight);
}
/** The open end of a roofed way. `raiseNight` lets the moon in over rails only, so a covered bridge that runs on without a roof
 * began to be dark along a ruler, with nothing there to throw that shadow. Under the edge of a roof moon and sky go on: as far as
 * the edge lets the ray in, and as far as whatever shades the open boards before it. */
function throughEnds(night:Night,{grid,relief}:Pick<Layout,'grid'|'relief'>,sight:Sightlines):NightField{
 const L=NIGHT_LIGHT,flat=Math.hypot(L.x,L.z),hx=L.x/flat,hz=L.z/flat,climb=L.y/flat,far:NightAt={low:0,high:0,sky:0},open=new Set<string>(),ends=new Map<string,number[]>(),reached=new Set<string>();
 const index=(x:number,z:number)=>(z-sight.minZ)*sight.columns+x-sight.minX,way=(d:number)=>d<2?hx:hz,wall=(x:number,z:number,d:number)=>d===0?sight.walledEast(index(x,z)):d===1?sight.walledEast(index(x-1,z)):d===2?sight.walledSouth(index(x,z)):sight.walledSouth(index(x,z-1));
 for(const c of grid.values())if(night.asked(c.x,c.z)&&night.read(c.x*4,c.z*4,far).sky===1)open.add(c.x+','+c.z);
 const covered=(x:number,z:number)=>{const c=grid.get(x+','+z);return !!c&&c.section!=='room'&&c.section!=='structure'&&!open.has(x+','+z)&&night.read(x*4,z*4,far).low!==Infinity;};
 for(const k of open){const [x,z]=k.split(',').map(Number);STEPS.forEach(([dx,dz],d)=>{
  // Seen from the open cell; the covered one looks back.
  if(!covered(x+dx,z+dz)||wall(x,z,d))return;const own=(x+dx)+','+(z+dz),list=ends.get(own);if(list)list.push(d^1);else ends.set(own,[d^1]);reached.add(own);if(covered(x+2*dx,z+2*dz)&&!wall(x+dx,z+dz,d))reached.add((x+2*dx)+','+(z+2*dz));
 });}
 const read=(x:number,z:number,out:NightAt)=>{
  night.read(x,z,out);let cx=Math.round(x/4),cz=Math.round(z/4);const key=cx+','+cz;if(!reached.has(key))return out;
  for(const d of ends.get(key)??[]){const off=2-(x-cx*4)*STEPS[d][0]-(z-cz*4)*STEPS[d][1];out.sky=Math.max(out.sky,UNDER_EDGE*(1-Math.min(1,off/L.reach))**2);}
  // Rails have been asked already.
  if(out.high!==-Infinity)return out;
  for(let n=0;n<3;n++){
   const sx=((cx+Math.sign(hx)*.5)*4-x)/hx,sz=((cz+Math.sign(hz)*.5)*4-z)/hz,s=Math.min(sx,sz),d=sx<sz?hx>0?0:1:hz>0?2:3,u=cx+STEPS[d][0],v=cz+STEPS[d][1];if(wall(cx,cz,d))break;
   if(open.has(u+','+v)){
    const hall=grid.get(cx+','+cz)!.section==='hall';night.read(x+hx*(s+.05),z+hz*(s+.05),far);
    out.low=far.low-s*climb;out.high=relief.lift(cx*4,cz*4)+(hall?L.hallLip:L.lip)-(s+(hall?L.hallEaves:L.eaves)/Math.abs(way(d)))*climb;break;
   }
   if(!covered(u,v))break;cx=u;cz=v;
  }
  return out;
 };
 return {...night,boards:(x,z)=>grid.get(x+','+z)?.section==='bridge',asked:(x,z)=>night.asked(x,z)||reached.has(x+','+z),read};
}
/** East, west, south, north; and how much of the sky is left right under the edge of a roof. */
const STEPS=[[1,0],[-1,0],[0,1],[0,-1]] as const,UNDER_EDGE=.8;
/** The stage's walls, doors and stair wells as an occlusion grid. Null where the view is open in every direction. */
export function createSight(stage:StageId,layout:Layout,doors:readonly StoreyDoor[]):Sightlines|null{
 // Mountain slopes rise above any wall in front of them.
 return stage==='mountain'?null:grid(stage,layout,doors,closes(stage,layout));
}
/** Whether a wall leaves nothing to be seen over it. */
function closes(stage:StageId,layout:Layout){
 const parallel=stage==='parallel',cellAt=(w:Wall,side:number)=>layout.grid.get(Math.round((w.x+w.insideX*2*side)/4)+','+Math.round((w.z+w.insideZ*2*side)/4));
 const rocky=stage==='shrine'||stage==='abyss'||stage==='outer'||stage==='error';
 /** Where a room ends upwards; the vault of a cave rises above every partition, and under open sky whatever is not
  * `tall` ends at 4.15 m. */
 const top=(c:Layout['cells'][number]|undefined)=>!c||rocky&&c.kind==='cave'?Infinity:(parallel?parallelOpen(c.kind):skyAbove(stage,c))?4.15:c.h;
 return (w:Wall)=>{
  // Bridges and gardens of the parallel world end at a rail instead of a wall.
  if(!high(w)||parallel&&!w.twoSided&&parallelOpen(cellAt(w,1)?.kind??'hall'))return false;
  // The outer rock of a cave is modelled up to its roof, whatever its height is given as.
  if(rocky&&w.kind==='cave'&&!w.twoSided)return true;
  // A wall that stops short of both ceilings leaves a slit to look through.
  return w.h>=Math.min(top(cellAt(w,1)),top(cellAt(w,-1)))-.08;
 };
}
const high=(w:Wall)=>w.h>=2.6;
const skyAbove=(stage:StageId,c:{x:number;z:number;kind:string})=>!sealed(stage)&&(c.kind==='yokocho'||c.kind==='field')&&!underUpperDeck(c.x*4-2,c.x*4+2,c.z*4-2,c.z*4+2);
/** Stages without a sky: rock, opera ceiling, hotel. */
const sealed=(stage:StageId)=>stage==='abyss'||stage==='orchestra'||stage==='ultrareal',WORLD=50;
const well=(list:readonly {minX:number;maxX:number;minZ:number;maxZ:number}[])=>{const cells=[];for(let x=-WORLD;x<=WORLD;x++)for(let z=-WORLD;z<=WORLD;z++)if(list.some(s=>between(x*4,s.minX,s.maxX)&&between(z*4,s.minZ-2,s.maxZ+2)))cells.push({x,z});return cells;};
/** Whether nothing hangs over a cell but the night or the lid of its garden's sky. */
function roofless(stage:StageId,layout:Pick<Layout,'grid'|'plan'>){
 const sky=new Map(layout.plan.gardens.flatMap(g=>g.cells.map(([x,z])=>[x+','+z,g.sky] as const)));
 return ({x,z}:{x:number;z:number})=>{const k=x+','+z,c=layout.grid.get(k);return c?c.sky===true||(stage==='parallel'?parallelOpen(c.kind):stage!=='circus'&&skyAbove(stage,c)):sky.get(k)??true;};
}
/** The ground storey. Eyes and lamps reach into the gardens over the rails, and end at their far sides. A circus has no transoms
 * above its doors, so an opening there never blocks the view. */
const groundOf=(stage:StageId,layout:Layout,doors:readonly StoreyDoor[],solid:(w:Wall)=>boolean)=>({cells:[...layout.walked,...layout.plan.gardens.flatMap(g=>g.cells.map(([x,z])=>({x,z})))],
 walls:[...layout.walls.filter(solid),...layout.backs.filter(b=>!b.open),...layout.structures.walls],doors:doors.filter(d=>!d.spec.floor&&(stage!=='circus'||!('id' in d.spec))),enclosed:false});
function grid(stage:StageId,plain:Layout,doors:readonly StoreyDoor[],solid:(w:Wall)=>boolean){
 // What stands in the mass of a stage without a sky has a yard round it, which eyes and lamps reach like a garden.
 const layout=withYards(plain),parallel=stage==='parallel',lower=[...well(STAIRS),...VOID_CELLS],upper=well(HIGH_STAIRS),outdoor=roofless(stage,layout);
 // Under a deck a room of 4.5 m and more, or one without a roof, ends at the slab above; beside a deck it shows the edge.
 const beside=(c:{x:number;z:number})=>{for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)if(SECOND_DECK.grid.has((c.x+dx)+','+(c.z+dz)))return true;return false;};
 const tall=layout.cells.filter(c=>!outdoor(c)&&(c.h>5.8||c.h>(c.kind==='cave'?4:layout.plan.edges.length?4.5:5.8)&&!beside(c)));
 // Between two such rooms the wall goes on above: where it reaches the ceiling, and over every door and gate; in a cave it does neither.
 const loft=new Set(tall.map(c=>c.x+','+c.z)),sides=(w:{x:number;z:number;alongX:boolean})=>(w.alongX?[[w.x,w.z-2],[w.x,w.z+2]]:[[w.x-2,w.z],[w.x+2,w.z]]).map(([x,z])=>Math.round(x/4)+','+Math.round(z/4)),cave=(k:string)=>layout.grid.get(k)?.kind==='cave';
 const aloft=parallel?[]:[...layout.walls.filter(solid),...stage==='circus'?[]:doors.flatMap(d=>d.spec.floor||sides(d.spec).every(cave)?[]:[d.spec])].filter(w=>sides(w).every(k=>loft.has(k)));
 const under=layout.cells.filter(c=>c.kind!=='cave'&&(c.h>=4.5||c.kind==='yokocho'||c.kind==='field')&&beside(c));
 return new Sightlines([
  groundOf(stage,layout,doors,solid),
  {cells:[...SECOND_DECK.cells,...ANNEX_CELLS,...tall],walls:aloft,enclosed:!parallel},
  {cells:THIRD_DECK.cells,walls:[],enclosed:!parallel},
 ],[{from:0,to:1,cells:[...lower,...tall]},{from:1,to:0,cells:[...lower,...tall]},{from:1,to:2,cells:upper},{from:2,to:1,cells:upper},{from:0,to:1,cells:under,slab:true}],
 (c,layer)=>layer===0?stage==='circus'||!sealed(stage)&&outdoor(c):parallel,2,parallel?[1,2]:[]);
}
/** Lamps and lit paper outshine the haze that has already swallowed a wall. */
const BRIGHT=new Set(['light','coolLight','washiLit','lightSpill','circusGlow','hotelBulb','hotelLampShade']);
const REACH=110,OPEN=new Set<StageId>(['outer','parallel','ultrareal']);
/** How far, in metres, a material of the static world is worth drawing: where a wall keeps 4 % of its contrast. */
export function fogReach(stage:StageId,density:number,material:string):number{
 if(stage==='mountain')return material==='rock'?300:64;
 if(OPEN.has(stage)||!(density>0))return REACH;
 return Math.min(REACH,(BRIGHT.has(material)?2.5:1.79)/density);
}
