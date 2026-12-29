import {DIR,UNDER_CANVAS,type Dir,type Garden,type GardenBack,type Motif} from '../corridor-plans.ts';
import {GARDEN_DROP,type Relief} from '../relief.ts';
import type {SectorLayout} from '../sector-layout.ts';
import type {Placed} from '../structures/types.ts';
/** A place for every structure. Gardens end where the plan of the corridors ends them, and a tower that was set into the
 * mass beside them stood in nothing: no ground, no wall, no ceiling. Here the free cells round it become a yard.
 *
 * A yard is a garden to whoever builds, lights or looks, and to nobody else: the plan itself, the carried map, beads, masks,
 * gates and every count go on without it. So this hands out a second layout and leaves the first one as it is. */
export type Yard=Garden&{/** The structures in it, by their place in the list. */towers:readonly number[];/** Underside of what hangs over it, metres above the storey; null under the sky and where a garden beside the same tower sets the height. */lid:number|null};
type Layout=Pick<SectorLayout,'plan'|'relief'|'walls'|'backs'|'structures'|'grid'|'stage'>;
/** What stands in the yards. 深淵 floods them like its moats; what the opera and the hotel hold is built by yard-things.ts. Under the sky a yard is one more strip of moss, and runs
 * on into the garden beside it. */
export const DOCK='dock' as Motif,SERVICE='service' as Motif;
const MOTIF:Partial<Record<string,Motif>>={abyss:'moat',shrine:'moss',outer:'moss',error:'moss',circus:'moss',orchestra:DOCK,ultrareal:SERVICE};
const /** Cells round a structure that belong to its yard: under a roof one looks far down into it, under the sky over it. */ROUND={roof:3,sky:1},/** Metres that a lid keeps from the highest point of a tower, and the least height of a yard over its ground. */OVER=1.1,LEAST=9,/** Farthest cell from the middle: one beyond the houses, where a tower may still stand. */EDGE=47;
/** Kinds that carry the ceiling of their garden over themselves: one walks on them, and nothing of them reaches it. */
export const OPEN_ABOVE:ReadonlySet<string>=new Set(['taiko']);
const made=new WeakMap<object,{gardens:readonly Garden[];backs:readonly GardenBack[];/** The new ones among them, and how the walls that fell for a yard are called. */own:readonly GardenBack[];fallen:ReadonlySet<string>;yards:readonly Yard[];ground:readonly {ground:number;eaves:number}[];at:ReadonlyMap<string,Yard>}>();
const code=(x:number,z:number)=>x+','+z;
/** The yards of a layout, none in パラレル and 霧嶺, whose ground runs on under everything. */
export const yardsOf=(layout:Layout)=>raise(layout).yards;
/** The same layout with its yards among the gardens. Asked again, it answers with the same plan. */
export function withYards<L extends Layout>(layout:L):L{
  if((layout.plan as {yards?:true}).yards)return layout;const y=raise(layout);if(!y.yards.length)return layout;
  let plan=plans.get(layout.plan);if(!plan)plans.set(layout.plan,plan={...layout.plan,gardens:[...y.gardens],backs:[...y.backs],yards:true} as SectorLayout['plan']);
  const {relief}=layout,ground:Relief={...relief,gardens:y.ground,lift(x,z){const own=y.at.get(code(Math.round(x/4),Math.round(z/4)));return own?y.ground[own.id].ground:relief.lift(x,z);}};
  // The outer walls of the houses round it become fronts, and where there is no house a wall closes the yard like any garden.
  const walls=layout.walls.map(w=>{if(w.garden!==undefined||w.twoSided||w.open)return w;const own=y.at.get(code(Math.round((w.x-w.insideX*2)/4),Math.round((w.z-w.insideZ*2)/4)));return own?{...w,garden:own.id}:w;});
  const backs=[...layout.backs.filter(b=>!y.fallen.has(b.x+','+b.z+'|'+b.garden)),...y.own.map(b=>{const [dx,dz]=DIR[b.dir];return {x:b.x*4+dx*2,z:b.z*4+dz*2,alongX:!!dz,h:3,insideX:-dx||0,insideZ:-dz||0,garden:b.garden};})];
  return {...layout,plan,relief:ground,walls,backs};
}
const plans=new WeakMap<object,SectorLayout['plan']>();

function raise(layout:Layout){
  const old=made.get(layout.plan);if(old)return old;
  const {plan,relief,structures,stage}=layout,motif=plan.gardens.length?MOTIF[stage]:undefined,sky=plan.gardens.some(g=>g.sky),gardens=new Map<string,Garden>();for(const g of plan.gardens)for(const [x,z] of g.cells)gardens.set(code(x,z),g);
  const yards:Yard[]=[],own:GardenBack[]=[],fallen=new Set<string>(),ground=[...relief.gardens],at=new Map<string,Yard>();
  if(motif&&structures?.placed.length){
    const near=reach(layout,gardens,sky?ROUND.sky:ROUND.roof);
    for(const [k,first] of near){
      if(at.has(k))continue;
      // One yard is whatever hangs together, however many towers share it.
      const id=plan.gardens.length+yards.length,cells:[number,number][]=[],towers=new Set<number>(),yard={id,building:first.building,type:'yard',sky,cells,motif,lamp:null,great:false} as Partial<Yard> as Yard;
      at.set(k,yard);const queue=[first];
      for(const c of queue){cells.push([c.x,c.z]);for(const t of c.towers)towers.add(t);for(const [dx,dz] of DIR){const n=code(c.x+dx,c.z+dz),next=near.get(n);if(next&&!at.has(n)){at.set(n,yard);queue.push(next);}}}
      const placed=[...towers].sort((a,b)=>a-b).map(i=>structures.placed[i]),heights=rim(layout,cells,placed);
      ground.push(heights);yards.push(Object.assign(yard,{towers:placed.map(p=>p.index),lid:sky||placed.some(p=>besideGarden(p,gardens))?null:Math.max(heights.ground+LEAST,...placed.map(p=>(p.level??0)+p.top+OVER))}));
    }
    for(const y of yards)for(const [x,z] of y.cells)for(const dir of [0,1,2,3] as Dir[]){
      const u=x+DIR[dir][0],v=z+DIR[dir][1],k=code(u,v);if(at.has(k)||layout.grid.has(k)||structures.at(u,v)>=0)continue;
      const next=gardens.get(k);if(sky&&next&&!UNDER_CANVAS.has(next.motif))fallen.add((x*4+DIR[dir][0]*2)+','+(z*4+DIR[dir][1]*2)+'|'+next.id);else own.push({x,z,dir,garden:y.id});
    }
  }
  const backs=[...plan.backs.filter(b=>!fallen.has((b.x*4+DIR[b.dir][0]*2)+','+(b.z*4+DIR[b.dir][1]*2)+'|'+b.garden)),...own];
  const out={gardens:[...plan.gardens,...yards],backs,own,fallen,yards,ground,at};made.set(layout.plan,out);return out;
}
type Free={x:number;z:number;building:number;towers:number[]};
/** Free cells within reach of a structure, found by going round it: a yard never jumps over a wall. */
function reach({plan,grid,structures,stage}:Layout,gardens:ReadonlyMap<string,Garden>,round:number){
  const out=new Map<string,Free>(),low=new Set(plan.lowered.map(c=>code(c.x,c.z)));
  // Open country ends at a wall or at cedars of its own.
  for(const b of plan.backs)if(b.garden<0)low.add(code(b.x+DIR[b.dir][0],b.z+DIR[b.dir][1]));
  const mass=(x:number,z:number)=>Math.abs(x)<=EDGE&&Math.abs(z)<=EDGE&&!grid.has(code(x,z))&&!gardens.has(code(x,z))&&structures.at(x,z)<0&&!low.has(code(x,z))&&!(stage==='ultrareal'&&x>=-9&&x<=-5&&z>=-3&&z<=1);
  // A bridge hangs over water of its own: its sides stay closed where they were closed, unless the tower itself stands there.
  const bridged=(x:number,z:number)=>DIR.some(([dx,dz])=>{const c=plan.grid.get(code(x+dx,z+dz));return c?.section==='bridge'||c?.sky===true;});
  structures.placed.forEach((p,index)=>{
    const body=[...p.cells.map(c=>[c.x,c.z] as const),...p.mouths.flatMap(m=>m.stub)],seen=new Set<string>(),queue:[number,number][]=[];
    const visit=(x:number,z:number,first:boolean)=>{const k=code(x,z);if(seen.has(k)||!mass(x,z)||!first&&bridged(x,z)||!body.some(([u,v])=>Math.max(Math.abs(u-x),Math.abs(v-z))<=round))return;seen.add(k);queue.push([x,z]);};
    for(const [x,z] of body)for(const [dx,dz] of DIR)visit(x+dx,z+dz,true);
    for(const [x,z] of queue){const k=code(x,z),old=out.get(k);if(old)old.towers.push(index);else out.set(k,{x,z,building:Math.max(0,Math.min(4,Math.round(z/19)+2))*5+Math.max(0,Math.min(4,Math.round(x/19)+2)),towers:[index]});for(const [dx,dz] of DIR)visit(x+dx,z+dz,false);}
  });
  return out;
}
const besideGarden=(p:Placed,gardens:ReadonlyMap<string,Garden>)=>p.cells.some(c=>DIR.some(([dx,dz])=>gardens.has(code(c.x+dx,c.z+dz))));
/** Its ground lies one step below everything that borders on it, like the ground of a garden. */
function rim({grid,relief}:Layout,cells:readonly (readonly [number,number])[],placed:readonly Placed[]){
  let lowest=Math.min(...placed.map(p=>p.level??0)),highest=Math.max(...placed.map(p=>p.level??0));
  for(const [x,z] of cells)for(const [dx,dz] of DIR){
    if(!grid.has(code(x+dx,z+dz)))continue;const floor=relief.plane(x+dx,z+dz);
    for(const s of [-1.9,1.9]){const y=floor((x+dx)*4-dx*1.9+(dz?s:0),(z+dz)*4-dz*1.9+(dx?s:0));lowest=Math.min(lowest,y);highest=Math.max(highest,y);}
  }
  return {ground:lowest-GARDEN_DROP,eaves:highest};
}
