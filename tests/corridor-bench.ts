import {stairRails,upperDoors} from '../app/annex.ts';
import {DIR,key,stairSide,type PlanCell} from '../app/corridor-plans.ts';
import {START,chooseAltar} from '../app/finale-room.ts';
import {hotelLiftBlockers} from '../app/hotel-layout.ts';
import {placeEverything} from '../app/placement.ts';
import {createSectorLayout,type SectorLayout} from '../app/sector-layout.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {Doors} from '../app/shrine-gameplay.ts';
import {ShrineGoal} from '../app/shrine-goal.ts';
import type {StageId} from '../app/stage-profile.ts';
/** Shared by the tests that measure the corridors: worlds that are raised once, and questions to a net of ways. Not a test by itself. */
export const STAGES:readonly StageId[]=['shrine','abyss','outer','orchestra','circus','error','parallel','mountain','ultrareal'];
export type World={id:string;stage:StageId;seed:number;layout:SectorLayout};
/** Every stage once, the numbers dealt in turn, and all of them for the stages of `more`. Six hundred worlds were searched when these rules were made; for a test that runs every day a dozen are enough. EVERY_HOUSE=1 asks all numbers in all stages. */
export const worlds=(seeds:readonly number[],more:readonly StageId[]=[]):World[]=>STAGES.flatMap((stage,i)=>(process.env.EVERY_HOUSE||more.includes(stage)?seeds:[seeds[i%seeds.length]]).map(seed=>({id:stage+'/'+seed,stage,seed,layout:createSectorLayout(seed,stage)})));
/** Places by number, and to which of them one step leads from each. */
export type Net={names:readonly string[];at:ReadonlyMap<string,number>;next:readonly (readonly number[])[]};
export function netOf(steps:Iterable<readonly [string,Iterable<string>]>):Net{
 const list=[...steps],names=list.map(([k])=>k),at=new Map(names.map((k,i)=>[k,i]));return {names,at,next:list.map(([,to])=>[...to].flatMap(k=>at.get(k)??[]))};
}
/** A cell on which one walks without entering a room; the railings and the middle of the great stair lead nowhere. */
export const isWay=(c:PlanCell|undefined):c is PlanCell=>!!c&&c.section!=='room'&&!stairSide(c.x,c.z);
export const waysOf=(cells:readonly PlanCell[],grid:ReadonlyMap<string,PlanCell>,counts:(c:PlanCell|undefined)=>boolean=isWay)=>
 netOf(cells.filter(c=>counts(c)).map(c=>[key(c.x,c.z),DIR.flatMap(([x,z])=>counts(grid.get(key(c.x+x,c.z+z)))?[key(c.x+x,c.z+z)]:[])] as const));
/** Steps from the nearest of some places to every place, −1 where no way leads. */
export function steps(net:Net,from:Iterable<string>):Int32Array{
 const far=new Int32Array(net.names.length).fill(-1),list:number[]=[];for(const k of from){const i=net.at.get(k);if(i!==undefined&&far[i]<0){far[i]=0;list.push(i);}}
 for(const i of list)for(const n of net.next[i])if(far[n]<0){far[n]=far[i]+1;list.push(n);}return far;
}
/** Every place that no way reaches. */
export const lost=(net:Net,from:string)=>{const far=steps(net,[from]);return net.names.filter((_,i)=>far[i]<0);};
/** Every step whose loss alone would part the net: the only way to something. Two places side by side with two steps between them count as one. */
export function onlyWays(net:Net,from:string):[string,string][]{
 const {names,next}=net,root=net.at.get(from)!,time=new Int32Array(names.length),low=new Int32Array(names.length),asked=new Int32Array(names.length),before=new Int32Array(names.length).fill(-1),out:[string,string][]=[],stack=[root];let now=1;time[root]=low[root]=1;
 while(stack.length){
  const i=stack[stack.length-1];if(asked[i]<next[i].length){const n=next[i][asked[i]++];if(n===before[i])continue;if(time[n])low[i]=Math.min(low[i],time[n]);else{before[n]=i;time[n]=low[n]=++now;stack.push(n);}continue;}
  stack.pop();const b=before[i];if(b>=0){low[b]=Math.min(low[b],low[i]);if(low[i]>time[b])out.push([names[b],names[i]]);}
 }
 return out;
}
/** An evening the way the world sets it up (`raisePlace`), without a picture and without furniture: the same stream chooses the altar, then the gold and all the rest. */
export function evening(stage:StageId,seed:number){
 const hotel=stage==='ultrareal',layout=createSectorLayout(seed,stage),doors=new Doors([...layout.doors,...upperDoors].map(d=>hotel?{...d,opening:1.35}:d)),random=seededRandom(seed^0x918237);
 const rooms=layout.expansionAreas.filter(r=>!r.bead&&r.x2-r.x1===2&&r.z2-r.z1===2),{room}=chooseAltar(layout.plan,rooms,layout.doors,random(),START,layout.structures.joined);
 const goal=new ShrineGoal({x:(room.x1+room.x2)*2,z:(room.z1+room.z2)*2-15.5},.7),obstacles=[...layout.obstacles,...doors.frames,...stairRails,...goal.walls,...hotel?hotelLiftBlockers():[]];
 return {stage,seed,layout,doors,random,room,goal,obstacles};
}
/** Who walks the house and what lies in it. */
export function furnished(e:ReturnType<typeof evening>){const work=placeEverything(e);for(;;){const step=work.next();if(step.done)return {...e,...step.value};}}
