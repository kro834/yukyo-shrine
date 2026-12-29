import {atOnce} from './build-progress.ts';
import {DIR,key,stairSide,stream,turned,type CorridorPlan,type PlanCell} from './corridor-plans.ts';
import {FORMATIONS} from './formations.ts';
/** Height of the ground, for the eye only: collision, routes, sight distances and rules stay flat in x and z.
 * Every place where something stands, opens or begins is a level terrace; only straight pieces of corridor between two terraces climb. */
export type Relief={
 /** Metres above the storey's zero at any point: under a walkable cell its floor, over a garden the garden's ground, elsewhere 0. */
 lift(x:number,z:number):number;
 /** The floor of one cell, continued a little beyond its edges, for everything built on that cell. */
 plane(cx:number,cz:number):(x:number,z:number)=>number;
 /** Rise per metre at a point, 0 on a terrace. */
 slope(x:number,z:number):number;
 /** Ground of each garden and the terrace that its far walls belong to. */
 gardens:readonly {ground:number;eaves:number}[];
 /** Cells that climb, with their two ends. */
 climbs:readonly {x:number;z:number;alongX:boolean;from:number;to:number}[];
 /** A hill or a low ceiling between two points given in metres, with the heights of eye and target above their own floor. */
 blocked(ax:number,az:number,ay:number,bx:number,bz:number,by:number):boolean;
 flat:boolean};
/** No relief at all, for a layout without a plan. */
export const FLAT:Relief={lift:()=>0,plane:()=>()=>0,slope:()=>0,gardens:[],climbs:[],blocked:()=>false,flat:true};
/** Metres that the picture adds to the flat floor the game thinks in, at a point of a storey. */
export type GroundHeight=(x:number,z:number,floor?:number)=>number;
/** Whether the ground or a ceiling hides one point of the ground storey from another: metres in x and z, heights above the flat floor. */
export type Hill=(ax:number,az:number,ay:number,bx:number,bz:number,by:number)=>boolean;
/** From this height on something belongs to an upper deck: decks hang over level ground and never move with it. */
export const UPSTAIRS=4.4;
/** What everything that stands on the ground adds to its height: `terrain` where the mountain has slopes of its own, nothing on the upper decks, which hang over level ground and never move. */
export const groundLift=(relief:Pick<Relief,'lift'>,terrain?:(z:number)=>number):GroundHeight=>(x,z,floor=0)=>terrain?terrain(z):floor<UPSTAIRS?relief.lift(x,z):0;
export type Amplitude={/** Whole buildings, alternating up and down. */building:number;/** How much of a drawing's own heights is used. */drawing:number;low:number;high:number};
export const AMPLITUDE:Readonly<Record<string,Amplitude|null>>={
 shrine:{building:1.5,drawing:1,low:-3,high:4.5},outer:{building:.5,drawing:.5,low:-1,high:2.5},abyss:{building:1.5,drawing:1,low:-5,high:0},
 orchestra:{building:1,drawing:1,low:-2.5,high:3.5},circus:{building:.5,drawing:.5,low:-1,high:1.5},error:{building:1.5,drawing:1,low:-3,high:3.5},
 parallel:{building:2,drawing:1,low:-6,high:6},ultrareal:{building:.5,drawing:0,low:-.5,high:1},/** Its own terraces, app/mountain-terrain.ts. */mountain:null};
/** Steepest climb in metres per cell of 4 m. Wheels, water and tents want half of it. */
export const RISE=1,GENTLE:ReadonlySet<string>=new Set(['factory','cistern','bath','field','yokocho']),RELIEF_STREAM=0x3e11ef;
export const GARDEN_DROP=.45,POOL_DROP=.6;
const SPAN=128,at=(x:number,z:number)=>(x+64)*SPAN+z+64,STEP=[SPAN,-SPAN,1,-1] as const,FORM=new Map(FORMATIONS.map(f=>[f.id,f]));
const rise=(c:PlanCell)=>GENTLE.has(c.kind)&&c.section!=='bridge'?RISE/2:RISE,half=(v:number)=>Math.round(v*2)/2;

/** All of it at once. */
export const planRelief=(...ask:Parameters<typeof raiseRelief>):Relief=>atOnce(raiseRelief(...ask));
/** One question after the other: every `yield` is a point where the browser may draw a frame. */
export function* raiseRelief(plan:CorridorPlan,seed:number,stage:string,deck:(x:number,z:number)=>boolean):Generator<void,Relief>{
 const amp=AMPLITUDE[stage]??null,cellAt:(PlanCell|undefined)[]=new Array(SPAN*SPAN);for(const c of plan.cells)cellAt[at(c.x,c.z)]=c;
 const random=stream(seed^RELIEF_STREAM),under=(b:number)=>b>=0&&plan.buildings[b].under;
 // Terraces that stay at zero: the first building, the great stair, everything below the upper decks, the ring of the circus, the lift of the hotel, open country, rails.
 const zero=(c:PlanCell)=>!amp||c.building===12||c.building===13||under(c.building)||c.section==='land'||c.section==='rail'||c.section==='stair'||deck(c.x,c.z)||stage==='ultrareal'&&c.building===17;
 const level=new Uint8Array(SPAN*SPAN);
 for(const [x,z] of plan.lanterns){const i=at(x,z);level[i]=1;for(const s of STEP)level[i+s]=1;}
 for(const b of plan.bridges)for(const [x,z] of [b.from,b.to,b.cells[0],b.cells[b.cells.length-1]])level[at(x,z)]=1;
 for(const b of plan.buildings)if(b.form==='tsukimichi')for(const c of plan.cells)if(c.building===b.index&&c.section!=='bridge')level[at(c.x,c.z)]=1;
 for(const c of plan.cells)if(c.section==='structure')level[at(c.x,c.z)]=1;
 yield;
 /** 1 climbs along x, 2 along z. */
 const climb=new Uint8Array(SPAN*SPAN);
 if(amp)for(const c of plan.cells){const i=at(c.x,c.z);if(level[i]||c.section==='room'||zero(c)||stairSide(c.x,c.z))continue;const e=!!cellAt[i+SPAN],w=!!cellAt[i-SPAN],s=!!cellAt[i+1],n=!!cellAt[i-1];if(e&&w&&!s&&!n)climb[i]=1;else if(s&&n&&!e&&!w)climb[i]=2;}
 yield;
 // Terraces: whatever hangs together without a climbing cell.
 const terrace=new Int16Array(SPAN*SPAN).fill(-1),members:number[][]=[],fixed:(number|undefined)[]=[];
 for(const c of plan.cells){const start=at(c.x,c.z);if(climb[start]||terrace[start]>=0)continue;const id=members.length,list=[start];terrace[start]=id;let pin=false;
  for(const i of list){if(zero(cellAt[i]!))pin=true;for(const s of STEP){const n=i+s;if(!cellAt[n]||climb[n]||terrace[n]>=0)continue;terrace[n]=id;list.push(n);}}
  members.push(list);fixed.push(pin?0:undefined);}
 yield;const runs:{cells:number[];a:number;b:number;limit:number}[]=[],done=new Uint8Array(SPAN*SPAN),near:[number,number][][]=members.map(()=>[]);
 for(const c of plan.cells){let i=at(c.x,c.z);if(!climb[i]||done[i])continue;const s=climb[i]===1?SPAN:1;while(climb[i-s]===climb[i])i-=s;const a=terrace[i-s],cells:number[]=[];while(climb[i]){cells.push(i);done[i]=1;i+=s;}const b=terrace[i],limit=cells.reduce((m,j)=>m+rise(cellAt[j]!),0);runs.push({cells,a,b,limit});near[a].push([b,limit]);near[b].push([a,limit]);}
 yield;
 /** Shortest climb from every terrace to the given ones. */
 const spread=(d:Float64Array)=>{const heap=[...d.keys()].filter(i=>isFinite(d[i])).sort((a,b)=>d[a]-d[b]),later:number[]=[];
  for(;;){let i:number|undefined;if(later.length){let m=0;for(let k=1;k<later.length;k++)if(d[later[k]]<d[later[m]])m=k;if(!heap.length||d[later[m]]<=d[heap[0]])i=later.splice(m,1)[0];}i??=heap.shift();if(i===undefined)return d;for(const [j,w] of near[i])if(d[i]+w<d[j]-1e-9){d[j]=d[i]+w;later.push(j);}}};
 const from=(list:readonly (readonly [number,number])[],sign:1|-1)=>{const d=new Float64Array(members.length).fill(Infinity);for(const [i,v] of list)d[i]=Math.min(d[i],v*sign);return spread(d);};
 const pins=fixed.flatMap((v,i)=>v===undefined?[]:[[i,v] as const]),top=from(pins,1),bottom=from(pins,-1),wishes:[number,number][]=[...pins].map(([i,v])=>[i,v]);
 yield;
 // What every building would like: a base that alternates between neighbours, and the heights written into its drawing.
 if(amp)for(const b of plan.buildings){
  const base=half((((b.row+b.col+seed)%2+2)%2?1:-1)*amp.building*(.5+random()));if(b.under||b.index===12||b.index===13||b.form==='land')continue;
  const want=(x:number,z:number,metres:number)=>{const i=terrace[at(x,z)];if(i<0||fixed[i]!==undefined)return;const v=half(Math.max(amp.low,Math.min(amp.high,metres)));wishes.push([i,Math.max(-bottom[i],Math.min(top[i],v))]);};
  // Where nothing may rise above the start (深淵), every drawing hangs from its highest point and goes down from there.
  const drawn=FORM.get(b.form)?.wish??[],sink=amp.high<=0?Math.max(0,...drawn.map(w=>w[2])):0;if(b.form==='tsukimichi'){want(plan.lanterns[b.index][0],plan.lanterns[b.index][1],amp.high<=0?-2:Math.min(amp.high,Math.abs(amp.building)+.5));continue;}
  if(!drawn.length||!amp.drawing){want(plan.lanterns[b.index][0],plan.lanterns[b.index][1],base);continue;}
  // Drawings that climb by themselves start from half of their base, so that the climb has room.
  for(const [lx,lz,m] of drawn){const [x,z]=turned(lx,lz,b.turn);want(b.cx+x,b.cz+z,(sink?Math.min(0,base/2):base/2)+(m-sink)*amp.drawing);}
 }
 yield;
 // Between the highest and the lowest surface that respects every wish as far as the slopes allow: both keep the slope, so their mean does.
 const high=from(wishes,1),low=from(wishes,-1),height=members.map((_,i)=>fixed[i]??(isFinite(high[i])&&isFinite(low[i])?Math.round((high[i]-low[i])*2)/4:0));
 const y0=new Float32Array(SPAN*SPAN),y1=new Float32Array(SPAN*SPAN),climbs:{x:number;z:number;alongX:boolean;from:number;to:number}[]=[];
 for(let i=0;i<terrace.length;i++)if(terrace[i]>=0)y0[i]=y1[i]=height[terrace[i]];
 for(const r of runs){let y=height[r.a];const all=height[r.b]-height[r.a];for(const i of r.cells){const c=cellAt[i]!,n=y+all*rise(c)/r.limit;y0[i]=y;y1[i]=n;if(all)climbs.push({x:c.x,z:c.z,alongX:climb[i]===1,from:y,to:n});y=n;}}
 yield;
 // Gardens lie below everything that borders on them; the dyke towards lowered land stands at the level of the storey.
 const lowered=new Uint8Array(SPAN*SPAN);for(const c of plan.lowered)lowered[at(c.x,c.z)]=1;
 const gardenAt=new Int16Array(SPAN*SPAN).fill(-1),gardens=plan.gardens.map(g=>{let lowest=Infinity,highest=-Infinity;for(const [x,z] of g.cells){const i=at(x,z);gardenAt[i]=g.id;for(const s of STEP)if(cellAt[i+s]){lowest=Math.min(lowest,y0[i+s],y1[i+s]);highest=Math.max(highest,y0[i+s],y1[i+s]);}else if(lowered[i+s])lowest=Math.min(lowest,0);}return {ground:(isFinite(lowest)?lowest:0)-GARDEN_DROP,eaves:isFinite(highest)?highest:0};});
 // One pond, one level: planks may cross it at any height.
 const water=new Map<number,number>();for(const g of plan.gardens)if(g.motif==='pond')water.set(g.building,Math.min(water.get(g.building)??0,gardens[g.id].ground));for(const g of plan.gardens)if(g.motif==='pond')gardens[g.id].ground=water.get(g.building)!;
 const cellOf=(x:number,z:number)=>at(Math.round(x/4),Math.round(z/4)),plane=(cx:number,cz:number)=>{const i=at(cx,cz),a=y0[i],b=y1[i];if(a===b)return ()=>a;const alongX=climb[i]===1;return (x:number,z:number)=>a+(b-a)*Math.max(0,Math.min(1,((alongX?x-cx*4:z-cz*4)+2)/4));};
 const lift=(x:number,z:number)=>{const cx=Math.round(x/4),cz=Math.round(z/4),i=at(cx,cz);if(cellAt[i]){const a=y0[i],b=y1[i];return a===b?a:a+(b-a)*Math.max(0,Math.min(1,((climb[i]===1?x-cx*4:z-cz*4)+2)/4));}const g=gardenAt[i];return g>=0?gardens[g].ground:0;};
 const slope=(x:number,z:number)=>{const i=cellOf(x,z);return (y1[i]-y0[i])/4;};
 const flat=!climbs.length;
 const blocked=(ax:number,az:number,ay:number,bx:number,bz:number,by:number)=>{
  if(flat)return false;const d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d),h0=lift(ax,az)+ay,h1=lift(bx,bz)+by;
  for(let k=1;k<n;k++){const t=k/n,x=ax+(bx-ax)*t,z=az+(bz-az)*t,y=h0+(h1-h0)*t,i=cellOf(x,z),c=cellAt[i],floor=lift(x,z);if(y<floor-.02||c&&!c.sky&&c.section!=='structure'&&y>floor+c.h+.02)return true;}
  return false;};
 return {lift,plane,slope,gardens,climbs,blocked,flat};
}
