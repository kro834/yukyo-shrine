import {BEAT,createBeats,createLinks,type Beat} from '../app/beats.ts';
import {DIR,key,type CorridorPlan,type PlanCell} from '../app/corridor-plans.ts';
import type {Obstacle,Position} from '../app/movement.ts';
import {FLAT} from '../app/relief.ts';
import {Enemies} from '../app/shrine-gameplay.ts';
import type {Cell} from '../app/shrine-layout.ts';
/** A house of courts in a row, small enough to see through: each a ring round a garden, reached from the south by a long
 * corridor in its middle and left in the north-east by another that turns away at once. */
const PITCH=14;
/** The middle of a court, in cells. */
export const courtX=(court:number,courts:number)=>(court-(courts>>1))*PITCH;
export function courtHouse(courts=1){
 const cells=new Map<string,PlanCell>(),gardens:CorridorPlan['gardens']=[],edges:CorridorPlan['edges']=[],buildings:CorridorPlan['buildings']=[];
 const add=(x:number,z:number,building:number,section:PlanCell['section']='corridor')=>{if(!cells.has(key(x,z)))cells.set(key(x,z),{x,z,h:4,kind:'hall',section,building,lamp:false,sky:false});};
 for(let i=0;i<courts;i++){
  const cx=courtX(i,courts),green:[number,number][]=[];
  for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++)if(Math.max(Math.abs(x),Math.abs(z))===3)add(cx+x,z,i);else green.push([cx+x,z]);
  for(let z=4;z<=22;z++)add(cx,z,i);for(let x=4;x<=6;x++)add(cx+x,-3,i);for(let z=-4;z>=-12;z--)add(cx+6,z,i);
  gardens.push({id:i,building:i,type:'court',sky:true,cells:green,motif:'moss',lamp:null,great:false});
  buildings.push({index:i,row:2,col:i,cx,cz:0,kind:'hall',form:'nakaniwa',turn:0,under:false,name:'中庭'});
 }
 const west=courtX(0,courts),east=courtX(courts-1,courts);for(let x=west;x<=east;x++)add(x,22,0);for(let x=west+6;x<=east+6;x++)add(x,-12,0);
 const garden=new Map(gardens.flatMap(g=>g.cells.map(([x,z])=>[key(x,z),g.id] as const))),walls:Obstacle[]=[];
 for(const c of cells.values())DIR.forEach(([dx,dz],dir)=>{
  if(cells.has(key(c.x+dx,c.z+dz)))return;const g=garden.get(key(c.x+dx,c.z+dz)),x=c.x*4+dx*2,z=c.z*4+dz*2,w=dx?.12:2.1,d=dz?.12:2.1;
  if(g!==undefined)edges.push({x:c.x,z:c.z,dir:dir as 0|1|2|3,garden:g,bay:'rail'});walls.push({minX:x-w,maxX:x+w,minZ:z-d,maxZ:z+d,...g!==undefined?{maxY:1.1}:{}});
 });
 const plan={cells:[...cells.values()],grid:cells,rooms:[],buildings,bridges:[],gardens,edges,backs:[],lowered:[]} as unknown as CorridorPlan;
 const enemies=new Enemies(plan.cells as Cell[],walls);
 return {plan,walls,enemies};
}
/** One place of the first court, and the tall walls between people. */
export function seen():{beat:Beat;nodes:ReadonlyMap<string,Position>;links:Uint8Array;walls:Obstacle[]}{
 const {plan,walls,enemies}=courtHouse(),beat=createBeats(plan,FLAT)(0);if(!beat||beat.kind!==BEAT.nakaniwa)throw new Error('no place in the court');
 return {beat,nodes:enemies.nodes,links:createLinks(enemies.graph),walls:walls.filter(w=>w.maxY===undefined)};
}
