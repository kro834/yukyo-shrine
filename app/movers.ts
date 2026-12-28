import {DIR,key,stairSide,stream,type CorridorPlan,type Dir} from './corridor-plans.ts';
/** The three things in the house that move by themselves: where they stand, and what decides about them. No pictures here.
 * Positions are metres, planes lie on the edge between two cells. */
export type Plane={x:number;z:number;alongX:boolean};
/** 月送りの襖: twelve pairs of leaves in one lane, 0 at the entry with a crescent, 11 at the far end with the full moon. */
export type MoonDoor=Plane&{index:number};
/** 白戸・黒戸: both mouths of a bridge that has a twin. `out` points from the mouth to the building it opens to. */
export type Gate=Plane&{id:string;colour:'white'|'black';pair:number;/** Number of the passage it closes: twice the pair, one more for the black one. */passage:number;bridge:number;out:readonly [number,number]};
/** 御簾: hides a face at the far end of a lane, never the feet. The lots roll up one after another, at the first bell, at the second and at the last. */
export type Blind=Plane&{lot:0|1|2;building:number};
export type Movers={moons:MoonDoor[];gates:Gate[];blinds:Blind[];pairs:readonly {a:number;b:number;white:number;black:number}[]};
export const MOVER_STREAM=0x5ea35,BLINDS={most:24,perBuilding:2,run:7} as const;

export function planMovers(plan:CorridorPlan,seed:number,stage:string):Movers{
 const {grid,buildings,bridges}=plan,random=stream(seed^MOVER_STREAM),moons:MoonDoor[]=[],gates:Gate[]=[],pairs:{a:number;b:number;white:number;black:number}[]=[];
 const hall=buildings.find(b=>b.form==='tsukimichi');if(hall)for(let i=0;i<12;i++)moons.push({index:i,x:hall.cx*4,z:(hall.cz+5.5-i)*4,alongX:true});
 bridges.forEach((black,j)=>{if(!black.second)return;const i=bridges.findIndex(b=>!b.second&&b.a===black.a&&b.b===black.b),{a,b}=black;
  // Never at the start, never at the ring of the circus, never across the railway.
  if(i<0||a===12||b===12||stage==='mountain'&&(a%5===2||b%5===2)||buildings[a].form==='land'||buildings[b].form==='land')return;
  // A gate needs the wall of a house to slide along; planks over a pond have none.
  if([bridges[i],black].some(v=>[v.from,v.to].some(([x,z])=>grid.get(key(x,z))!.section==='bridge')))return;
  const pair=pairs.length;pairs.push({a,b,white:i,black:j});
  for(const [n,colour] of [[i,'white'],[j,'black']] as const)for(const [land,first] of [[bridges[n].from,bridges[n].cells[0]],[bridges[n].to,bridges[n].cells[bridges[n].cells.length-1]]] as const){
   const dx=land[0]-first[0],dz=land[1]-first[1];gates.push({id:`gate-${pair}-${colour}-${land[0]},${land[1]}`,colour,pair,passage:pair*2+(colour==='black'?1:0),bridge:n,x:(land[0]+first[0])*2,z:(land[1]+first[1])*2,alongX:!!dz,out:[dx,dz]});}});
 // Blinds hang in the middle of every straight, closed lane that is long enough to need one.
 const closed=(x:number,z:number,along:boolean)=>{const c=grid.get(key(x,z));if(!c||!['corridor','low','lane','crossing'].includes(c.section)||stairSide(x,z))return false;return c.section==='crossing'||(along?!grid.has(key(x,z-1))&&!grid.has(key(x,z+1)):!grid.has(key(x-1,z))&&!grid.has(key(x+1,z)));},found:(Plane&{building:number;length:number;roll:number})[]=[];
 const way=(x:number,z:number)=>{const c=grid.get(key(x,z));return !!c&&c.section!=='room'&&!stairSide(x,z);};
 for(const along of [true,false])for(const c of plan.cells){const [dx,dz]=along?[1,0]:[0,1];if(!way(c.x,c.z)||way(c.x-dx,c.z-dz))continue;let n=0;while(way(c.x+dx*n,c.z+dz*n))n++;if(n<BLINDS.run)continue;
  let best=-1,off=99;for(let i=0;i+1<n;i++){if(!closed(c.x+dx*i,c.z+dz*i,along)||!closed(c.x+dx*(i+1),c.z+dz*(i+1),along)||[i,i+1].every(k=>grid.get(key(c.x+dx*k,c.z+dz*k))!.section==='crossing'))continue;const o=Math.abs(i+.5-(n-1)/2);if(o<off){off=o;best=i;}}
  if(best<0||off>n/4)continue;const b=grid.get(key(c.x+dx*best,c.z+dz*best))!.building;if(b<0||buildings[b].form==='tsukimichi'||b===12||b===13)continue;
  const p={x:(c.x+dx*(best+.5))*4,z:(c.z+dz*(best+.5))*4,alongX:!along};if(gates.some(g=>Math.hypot(g.x-p.x,g.z-p.z)<8))continue;found.push({...p,building:b,length:n,roll:random()});}
 found.sort((a,b)=>b.length-a.length||a.roll-b.roll);const count=new Map<number,number>(),blinds:Blind[]=[];
 for(const f of found){if(blinds.length>=BLINDS.most)break;const n=count.get(f.building)??0;if(n>=BLINDS.perBuilding||blinds.some(b=>Math.hypot(b.x-f.x,b.z-f.z)<12))continue;count.set(f.building,n+1);blinds.push({x:f.x,z:f.z,alongX:f.alongX,building:f.building,lot:(blinds.length%3) as 0|1|2});}
 return {moons,gates,blinds,pairs};
}
/** What stands beside the leaves of every gate for good: the boards from the leaves to the wall and the pockets into which they slide. Boxes for the list of obstacles; the clear way between them is 2.72 m. */
export const FRAME={from:1.36,to:2.74,half:.09} as const;
export const gateFrames=(movers:Movers)=>movers.gates.flatMap(({x,z,alongX})=>[-1,1].map(s=>{const a=s<0?-FRAME.to:FRAME.from,b=s<0?-FRAME.from:FRAME.to;return alongX?{minX:x+a,maxX:x+b,minZ:z-FRAME.half,maxZ:z+FRAME.half}:{minX:x-FRAME.half,maxX:x+FRAME.half,minZ:z+a,maxZ:z+b};}));
/** Where something comes to lie that is let go on a gated bridge: on the landing of the nearer bank, because no gate opens to whoever wants in. Null everywhere else. */
export function landingOf(movers:Movers,plan:CorridorPlan,x:number,z:number):readonly [number,number]|null{
 const cx=Math.round(x/4),cz=Math.round(z/4);for(const p of movers.pairs)for(const n of [p.white,p.black]){const {cells,from,to}=plan.bridges[n],i=cells.findIndex(c=>c[0]===cx&&c[1]===cz);if(i>=0)return i*2<cells.length-1?from:to;}return null;
}
/** Which colour stands open after so many bells of the night. After the last one everything does. */
export const openColour=(tolls:number,last:boolean):'white'|'black'|'both'=>last?'both':tolls%2?'black':'white';
/** One-way steps that a shut gate takes from the routes: into the bridge, never out of it. */
export function shutSteps(movers:Movers,open:'white'|'black'|'both'){const out=new Set<string>();if(open!=='both')for(const g of movers.gates)if(g.colour!==open){const [dx,dz]=g.out,ax=Math.round((g.x+dx*2)/4),az=Math.round((g.z+dz*2)/4);out.add(key(ax,az)+'>'+key(ax-dx,az-dz));}return out;}
/** The cells of every gated passage, white and black in turn: 2·pair and 2·pair+1. What the routes of the masks have to know. */
export const passages=(movers:Movers,plan:CorridorPlan):string[][]=>movers.pairs.flatMap(p=>[p.white,p.black].map(b=>plan.bridges[b].cells.map(([x,z])=>key(x,z))));
/** The same cells as one set: nothing lies there and nobody lives there. */
export const gatedCells=(movers:Movers,plan:CorridorPlan):ReadonlySet<string>=>new Set(passages(movers,plan).flat());
/** Whether a passage is shut while this colour stands open. */
export const passageShut=(passage:number,open:'white'|'black'|'both')=>open!=='both'&&(passage%2?'black':'white')!==open;
export type MoverDir=Dir;export const MOVER_DIRS=DIR;
