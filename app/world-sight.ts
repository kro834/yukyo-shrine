import type {createSectorLayout} from './sector-layout.ts';
import type {StageId} from './stage-profile.ts';
import {atOnce} from './build-progress.ts';
import {raiseNight,type Night} from './open-air.ts';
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
/** The grid the lamp map is baked on: the same walls, or open ground where nothing blocks a lamp. */
export function createLampSight(stage:StageId,layout:Layout,doors:readonly StoreyDoor[]){
 // The parallel world's rails block no view, but its lamps were tuned on walls alone.
 return stage==='parallel'||stage==='mountain'?new Sightlines([
  {cells:layout.walked,walls:[...layout.walls.filter(high),...layout.structures.walls],enclosed:false},
  {cells:SECOND_DECK.cells,walls:[],enclosed:false},{cells:THIRD_DECK.cells,walls:[],enclosed:false}],[],()=>true):grid(stage,layout,doors,high,true);
}
/** The upper building over the great stair, in cells. */
const ANNEX={x1:12,x2:23,z1:0,z2:8};
/** Where moon and sky reach the ground: gardens, bridges and lanes without a roof, and the cells behind an open rail.
 * Null where no garden lies under the sky: without gardens the sky of `sight` alone decides, and under the rock of 深淵 or the
 * ceilings of オーケストラ and ウルトラリアル there is none. */
export const nightOver=(layout:Layout,sight:Sightlines):Night|null=>atOnce(raiseNightOver(layout,sight));
export function* raiseNightOver(layout:Layout,sight:Sightlines):Generator<void,Night|null>{
 const index=(x:number,z:number)=>(z-sight.minZ)*sight.columns+x-sight.minX,{plan}=layout;
 // A cloth hangs over the alleys and fields of サーカス.
 return plan.gardens.some(g=>g.sky)?yield* raiseNight(plan,layout.relief,{structures:layout.structures.placed,open:(x,z)=>{const c=layout.grid.get(x+','+z);return !!c&&layout.stage!=='circus'&&skyAbove(layout.stage,c);},
  // A door is no wider than a man and stands under a lintel: for the moon it is wall like the rest.
  wall:(x,z,d)=>d===3?sight.walledSouth(index(x,z-1)):sight.walledEast(index(x-1,z)),
  deck:(x,z)=>x>=ANNEX.x1&&x<=ANNEX.x2&&z>=ANNEX.z1&&z<=ANNEX.z2||underUpperDeck(x*4-2,x*4+2,z*4-2,z*4+2)}):null;
}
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
const high=(w:Wall)=>w.h>=2.6,SIDES=[[1,0],[-1,0],[0,1],[0,-1]] as const;
const skyAbove=(stage:StageId,c:{x:number;z:number;kind:string})=>stage!=='abyss'&&stage!=='orchestra'&&stage!=='ultrareal'&&(c.kind==='yokocho'||c.kind==='field')&&!underUpperDeck(c.x*4-2,c.x*4+2,c.z*4-2,c.z*4+2);
function grid(stage:StageId,plain:Layout,doors:readonly StoreyDoor[],solid:(w:Wall)=>boolean,lamps=false){
 // What stands in the mass of a stage without a sky has a yard round it, which eyes and lamps reach like a garden.
 const layout=withYards(plain);
 const parallel=stage==='parallel',covered=stage==='abyss'||stage==='orchestra'||stage==='ultrareal',annex=[];for(let x=ANNEX.x1;x<=ANNEX.x2;x++)for(let z=ANNEX.z1;z<=ANNEX.z2;z++)annex.push({x,z});
 const well=(list:readonly {minX:number;maxX:number;minZ:number;maxZ:number}[])=>{const cells=[];for(let x=-50;x<=50;x++)for(let z=-50;z<=50;z++)if(list.some(s=>between(x*4,s.minX,s.maxX)&&between(z*4,s.minZ-2,s.maxZ+2)))cells.push({x,z});return cells;};
 const lower=[...well(STAIRS),...VOID_CELLS],upper=well(HIGH_STAIRS);
 // Eyes and lamps reach into the gardens over the rails, and end at their far sides.
 const sky=new Map(layout.plan.gardens.flatMap(g=>g.cells.map(([x,z])=>[x+','+z,g.sky] as const))),gardens=layout.plan.gardens.flatMap(g=>g.cells.map(([x,z])=>({x,z})));
 const outdoor=({x,z}:{x:number;z:number})=>{const k=x+','+z,c=layout.grid.get(k);return c?c.sky===true||(parallel?parallelOpen(c.kind):stage!=='circus'&&skyAbove(stage,c)):sky.get(k)??true;};
 // Under a deck a room of 4.5 m and more, or one without a roof, ends at the slab above; beside a deck it shows the edge.
 const beside=(c:{x:number;z:number})=>{for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)if(SECOND_DECK.grid.has((c.x+dx)+','+(c.z+dz)))return true;return false;};
 // The lamp map switches storeys at 4.62 m: under every ceiling above that, the light of its own floor is needed there.
 const tall=layout.cells.filter(c=>!outdoor(c)&&(c.h>5.8||c.h>(c.kind==='cave'?4:layout.plan.edges.length?4.5:5.8)&&!beside(c)));
 // A hall right beside a deck shares that storey with it. Its own lamps go on up there all the same, shut off from the deck; the eye sees the edge of the slab instead.
 const decked=(x:number,z:number)=>SECOND_DECK.grid.has(x+','+z),rim=lamps&&layout.plan.edges.length?layout.cells.filter(c=>!outdoor(c)&&c.h>4.62&&c.h<=5.8&&c.kind!=='cave'&&beside(c)&&!decked(c.x,c.z)):[];
 const slab=rim.flatMap(c=>SIDES.filter(([dx,dz])=>decked(c.x+dx,c.z+dz)).map(([dx,dz])=>({x:c.x*4+dx*2,z:c.z*4+dz*2,alongX:dz!==0})));
 // Between two such rooms the wall goes on above: where it reaches the ceiling, and over every door and gate. In a cave it does neither for
 // the eye; for the lamps it does, or the light from next door would begin on rock and vault in a straight line where the storeys of the map meet.
 const loft=new Set([...tall,...rim].map(c=>c.x+','+c.z)),sides=(w:{x:number;z:number;alongX:boolean})=>(w.alongX?[[w.x,w.z-2],[w.x,w.z+2]]:[[w.x-2,w.z],[w.x+2,w.z]]).map(([x,z])=>Math.round(x/4)+','+Math.round(z/4)),cave=(k:string)=>layout.grid.get(k)?.kind==='cave';
 const aloft=parallel?[]:[...layout.walls.filter(solid),...stage==='circus'?[]:doors.flatMap(d=>d.spec.floor||!lamps&&sides(d.spec).every(cave)?[]:[d.spec])].filter(w=>sides(w).every(k=>loft.has(k)));
 const under=layout.cells.filter(c=>c.kind!=='cave'&&(c.h>=4.5||c.kind==='yokocho'||c.kind==='field')&&beside(c));
 return new Sightlines([
  // A circus has no transoms above its doors, so an opening there never blocks the view.
  {cells:[...layout.walked,...gardens],walls:[...layout.walls.filter(solid),...layout.backs.filter(b=>!b.open),...layout.structures.walls],doors:doors.filter(d=>!d.spec.floor&&(stage!=='circus'||!('id' in d.spec))),enclosed:false},
  {cells:[...SECOND_DECK.cells,...annex,...tall,...rim],walls:[...aloft,...slab],enclosed:!parallel},
  {cells:THIRD_DECK.cells,walls:[],enclosed:!parallel},
 // The eye looks down again on the other side of a low partition; the light of a lamp stays up there.
 ],[{from:0,to:1,cells:[...lower,...tall,...rim]},{from:1,to:0,cells:lamps?lower:[...lower,...tall]},{from:1,to:2,cells:upper},{from:2,to:1,cells:upper},{from:0,to:1,cells:under,slab:true}],
 (c,layer)=>layer===0?stage==='circus'||!covered&&outdoor(c):parallel,2,parallel?[1,2]:[]);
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
