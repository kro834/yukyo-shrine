import {FORMATIONS,type Formation} from './formations.ts';
import type {CellKind} from './shrine-layout.ts';
/** The ground storey as 25 buildings in a dark garden. Pure: the same input gives the same plan and nothing is read from outside.
 * All coordinates are cells of 4 m; north is −z. */
export type Kind=CellKind;
export type Dir=0|1|2|3;
/** East, west, south, north. */
export const DIR=[[1,0],[-1,0],[0,1],[0,-1]] as const;
export type At=readonly [x:number,z:number];
/** What a walkable cell is built as. `rail` is the mine railway, `land` the open country of 外縁, `stair` the great stair with the volume of its bridge, `structure` a cell that somebody added with `adopt` and builds himself. */
export type Section='room'|'corridor'|'low'|'lane'|'hall'|'torii'|'climb'|'crossing'|'gallery'|'bridge'|'stair'|'rail'|'land'|'structure';
export type PlanCell={x:number;z:number;h:number;kind:Kind;section:Section;building:number;/** Carries the lamp of its stretch; which lamps burn is decided elsewhere. */lamp:boolean;/** Nothing above it but the night: a bridge without a roof, or a plank over a garden. */sky:boolean};
export type PlanRoom={x1:number;x2:number;z1:number;z2:number;building:number};
/** One of the 25 places: a sector of the old layout with a drawing in it. `under` lies below the upper decks. */
export type Building={index:number;row:number;col:number;cx:number;cz:number;kind:Kind;form:string;turn:number;under:boolean;/** On the 絵図, on the 関 boards and in the place line. */name:string};
/** `bare` has no roof, `roofed` posts and a roof, `half` a roof and one closed side, `moon` is 月見橋. */
export type BridgeStyle='bare'|'roofed'|'half'|'moon';
export type Bridge={a:number;b:number;second:boolean;style:BridgeStyle;cells:readonly At[];jog:number;/** The building cells it lands on. */from:At;to:At};
/** `court` belongs to the drawing, `yard` is where the fourth room is missing, `side` was opened by the seed, `moat` lies between the buildings. */
export type GardenType='court'|'yard'|'side'|'moat';
/** What stands in a garden. `torii`, `pond`, `moat` hold black water, `shaft` has no ground; the rest is ground with a few low things on it. */
export type Motif='torii'|'shaft'|'well'|'pond'|'moat'|'cherry'|'vermilion'|'gravel'|'bamboo'|'jizo'|'stone'|'basin'|'moss'|'tsubo'|'light'|'arena'|'seats';
/** What lies inside the big top: a roof hangs over it already, and house/big-top.ts alone draws it. */
export const UNDER_CANVAS:ReadonlySet<Motif>=new Set<Motif>(['arena','seats']);
export type Garden={id:number;building:number;type:GardenType;/** Night sky above; false below the upper decks and in stages with a roof. */sky:boolean;cells:readonly At[];motif:Motif;/** Its stone lantern, always on the northern rim. */lamp:At|null;/** 大庭: the one of its motif in this world. */great:boolean};
/** One side of a walkable cell that faces a garden. `rail` is boarded to 1.1 m and open above it, `lattice` is closed to sight and light. */
export type GardenEdge={x:number;z:number;dir:Dir;garden:number;bay:'rail'|'lattice'};
/** A side of a garden cell where nothing walkable stands: the outer wall of a building or of a grove. */
export type GardenBack={x:number;z:number;dir:Dir;/** −1: the open country of 外縁 itself looks at it. */garden:number;/** Beyond lies lowered land: a low dyke, open to the eye, instead of a wall. */dyke?:true};
/** 見付: the wall at the end of a long straight view, with something lit on it. `run` is the length of the view in cells. */
export type ViewEnd={x:number;z:number;dir:Dir;run:number};
export type PlanInput={seed:number;salt:number;stage:string;kinds:readonly Kind[];connections:ReadonlySet<string>;fourRooms:ReadonlySet<number>;
 /** Cells below the first upper deck. */deck:(x:number,z:number)=>boolean;
 /** 外縁 only: thins the open country, step by step, and says which cells it lowered. */land?:(cells:Map<string,PlanCell>,fields:readonly Building[],rooms:readonly PlanRoom[])=>Generator<void,{grid:Map<string,PlanCell>;lowered:readonly {x:number;z:number}[]}>};
export type CorridorPlan={cells:PlanCell[];grid:Map<string,PlanCell>;rooms:PlanRoom[];buildings:Building[];bridges:Bridge[];gardens:Garden[];edges:GardenEdge[];backs:GardenBack[];/** The joins that were built: those asked for, 7:12, what closes a ring, and what shortens a long way round. */connections:ReadonlySet<string>;ends:ViewEnd[];lanterns:readonly At[];/** Where the old cistern pool lies, in metres; none where the only cistern is the hall of moons, and none where every garden is closed. */pool:{x:number;z:number}|null;lowered:readonly {x:number;z:number;/** No upper deck above it. */sky:boolean}[];/** Promises this plan could not keep; empty in every plan that is handed out first. */notes:string[];/** Which drawing this is: 0 unless earlier ones failed. */attempt:number};

export const PLAN_STREAM=0x0c0221d0,SPACING=19,LONGEST=13,BRIDGE_LONGEST=11;
/** Second bridges wanted per world, and how many cells their landings keep from those of the first. */
export const SECOND={wanted:8,apart:5} as const;
/** Two buildings side by side are never farther apart on foot than this many cells: a pair without a bridge that lies farther gets one, the farthest first. */
export const DETOUR=100,/** エラー has the fewest joins and the longest serpents: without this a night there would be 61 % longer than it was. */DETOUR_OF:Readonly<Record<string,number>>={error:60};
/** Houses without a single open side, at least. */
export const BLIND_HOUSES=4;
/** Stages in which open alleys and fields have the night above them. */
export const ALLEY_SKY:ReadonlySet<string>=new Set(['shrine','outer','error']);
/** Share of the sides of a house that open where open country lies beyond the moat. */
export const LAND_VIEW=.6;
/** A straight view of so many cells ends in a lit 見付. */
export const VIEW_END=10;
/** Shares of side gardens and of moat sides that open, of bridges without a roof and with one closed side, and whether the stage has a sky. `court:false` closes every garden. */
export type Openness={court:boolean;side:number;moat:number;bare:number;half:number;sky:boolean};
export const OPENNESS:Readonly<Record<string,Openness>>={
 shrine:{court:true,side:.6,moat:.35,bare:.25,half:.45,sky:true},outer:{court:true,side:.45,moat:.25,bare:.4,half:.3,sky:true},circus:{court:true,side:.35,moat:.2,bare:.2,half:.5,sky:true},
 abyss:{court:true,side:.25,moat:0,bare:0,half:.7,sky:false},orchestra:{court:true,side:.25,moat:.1,bare:0,half:.6,sky:false},error:{court:true,side:.35,moat:.1,bare:.1,half:.6,sky:true},
 ultrareal:{court:true,side:.25,moat:.1,bare:0,half:.6,sky:false},parallel:{court:false,side:0,moat:0,bare:0,half:0,sky:true},mountain:{court:false,side:0,moat:0,bare:0,half:0,sky:true}};
type Weights=Readonly<Record<string,readonly (readonly [form:string,weight:number])[]>>;
export const POOL:Weights={
 hall:[['nakaniwa',3],['ohiroma',3],['sando',2],['soro',2],['senbon',2],['noboriro',2],['ganko',2]],
 stone:[['uzu',3],['ohiroma',2],['nakaniwa',2],['sando',2],['noboriro',2],['hashigakari',2]],
 yokocho:[['meiro',4],['sando',2],['ganko',2],['soro',2],['senbon',2]],
 shop:[['ganko',3],['soro',3],['sando',2],['meiro',2],['ohiroma',2]],
 cave:[['suhama',4],['uzu',3],['hashigakari',2],['noboriro',2],['meiro',1]],
 field:[['senbon',3],['suhama',2],['noboriro',2],['hashigakari',2],['sando',1]],
 factory:[['ohiroma',3],['soro',3],['ganko',2],['uzu',2],['sando',1]],
 bath:[['hashigakari',3],['nakaniwa',3],['suhama',2],['ohiroma',1]],
 cistern:[['hashigakari',3],['uzu',3],['suhama',2]]};
/** 縁の下: what may stand below the upper decks, where there is neither sky nor height. */
export const UNDER:Weights={
 hall:[['soro',3],['ganko',3],['uzu',1],['hashigakari',1]],stone:[['uzu',3],['hashigakari',2],['soro',1],['ganko',1]],yokocho:[['meiro',4],['ganko',2],['soro',2]],shop:[['ganko',3],['soro',3],['meiro',2]],
 cave:[['suhama',4],['uzu',3],['hashigakari',2],['meiro',1]],field:[['suhama',2],['hashigakari',2],['ganko',1],['uzu',1]],factory:[['soro',3],['ganko',2],['uzu',2]],bath:[['hashigakari',3],['suhama',2],['uzu',1]],cistern:[['hashigakari',3],['uzu',3],['suhama',2]]};
/** The tallest mask may stand 2.75 m high (遠見の厨子 2.72, 枯枝 2.73 with its boughs, 憎悪 2.70): nothing over the middle line of any cell hangs lower than this. */
export const HEADROOM=2.8;
/** Clear height over the middle line by section, in metres. A door frame needs 3.45. A low passage has a boat-bottom ceiling that comes down to 2.30 m at its walls. */
export const HEIGHT:Readonly<Record<Section,number>>={room:3.8,corridor:3.5,low:HEADROOM,lane:3,hall:5.6,torii:4.2,climb:3.5,crossing:4.4,gallery:3.45,bridge:3.45,stair:9,rail:4,land:7.5,structure:3.5};
/** Kinds whose ceilings carry pipes, shutters or rock need more than a wooden passage. */
export const LOW:Readonly<Record<string,number>>={factory:2.9,bath:2.9,cistern:2.9,cave:3.45};
const STAGE_HEIGHT:Readonly<Record<string,Partial<Record<Section,number>>>>={abyss:{corridor:3.45,crossing:3.8,hall:4.4,lane:2.9,torii:3.8},orchestra:{corridor:4.6,crossing:5.4,low:3.2,gallery:4.2,bridge:4.2,torii:4.6,climb:4.6,lane:4.1}};
/** Below the upper decks: a ceiling of its own stops at `closed`, an open alley ends at the deck itself. */
export const DECK_CEILING={closed:4.2,open:4.5} as const;
/** Rooms keep the cell heights they have always had. */
export const roomHeight=(stage:string,kind:Kind)=>stage==='orchestra'?(kind==='cave'?3.8:kind==='hall'||kind==='stone'?5.8:4.6):stage==='abyss'?(kind==='cistern'?5.2:kind==='cave'||kind==='field'?3.15:3.4):kind==='cave'?4.8:kind==='field'?7.5:kind==='yokocho'?4.5:3.8;
export function clearHeight(stage:string,kind:Kind,section:Section,under:boolean):number{
 if(section==='room')return roomHeight(stage,kind);if(section==='land'&&under)return DECK_CEILING.open;if(section==='stair'||section==='land'||section==='rail')return HEIGHT[section];
 const own=STAGE_HEIGHT[stage],open=!own&&(kind==='yokocho'||kind==='field');let h=own?.[section]??(section==='low'?LOW[kind]??HEIGHT.low:HEIGHT[section]);
 if(open)h=kind==='yokocho'?4.5:7.5;else if(kind==='cave'&&!own&&section!=='low')h=4.8;
 return under?Math.min(h,open?DECK_CEILING.open:DECK_CEILING.closed):h;
}
/** Names by formation: what the place is called in the houses of the shrine, and in the four stages that are none. */
const NAMES:Readonly<Record<string,readonly [string,string]>>={nakaniwa:['中庭','中庭'],ohiroma:['百柱の間','列柱の間'],ganko:['雁行','鍵の手'],soro:['双廊','双つ廊下'],hashigakari:['橋掛り','水の橋'],senbon:['千本鳥居','門の列'],uzu:['渦','渦'],noboriro:['登廊','登り廊下'],meiro:['迷い路地','迷い路地'],suhama:['洲浜','浮き床'],sando:['参道','長い広間'],haiden:['拝殿','はじまりの間'],tsukimichi:['月送り','月送り'],annex:['大階段','大階段'],ring:['大天幕','大天幕'],land:['野','野']};
const PLAIN=new Set(['ultrareal','orchestra','circus','parallel']);
/** Which motif a great court may carry; every motif stands once in a world, what is left over is moss. */
const GREAT:Readonly<Record<string,readonly Motif[]>>={nakaniwa:['cherry','vermilion','gravel','bamboo','jizo'],noboriro:['cherry','bamboo','gravel'],ganko:['gravel','jizo','bamboo','vermilion'],senbon:['jizo','bamboo']};
export const GARDEN_STREAM=0x6a7de1;

const SPAN=128,HALF=64,at=(x:number,z:number)=>(x+HALF)*SPAN+z+HALF,STEP=[SPAN,-SPAN,1,-1] as const,xOf=(i:number)=>(i>>7)-HALF,zOf=(i:number)=>(i&127)-HALF;
export const key=(x:number,z:number)=>x+','+z;
export function stream(seed:number){let value=seed>>>0;return ()=>{value+=0x6D2B79F5;let t=value;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
/** Eight positions: four quarter turns, and the same four of the mirror image. */
export const turned=(x:number,z:number,t:number):[number,number]=>{if(t>=4)x=-x;for(let i=0;i<t%4;i++)[x,z]=[-z,x];return [x,z];};
/** The strips between buildings; where two of them cross stands a grove. */
export const band=(v:number)=>Math.abs(v)<46&&[16,17,18,0].includes((v+46)%SPACING);
export const buildingAt=(x:number,z:number)=>Math.max(0,Math.min(4,Math.round(z/SPACING)+2))*5+Math.max(0,Math.min(4,Math.round(x/SPACING)+2));
/** Railings and the middle of the great stair: walkable, but no way on. */
export const stairSide=(x:number,z:number)=>(x===13||x===22)&&z>=2&&z<=6;
const ROOM='R',BRIDGE='B',RAIL='r',LAND='l',STAIR='S';
const FORM=new Map(FORMATIONS.map(f=>[f.id,f]));
/** One drawing in one position, cell by cell from its middle. */
const drawing=(form:string,t:number)=>(FORM.get(form) as Formation).rows.flatMap((row,j)=>[...row].flatMap((c,i)=>c===' '?[]:[[...turned(i-8,j-8,t),c] as [number,number,string]]));
/** The sign that a drawing in one position has at a place: the same turns, backwards. */
const signAt=(form:string,t:number)=>{const {rows}=FORM.get(form) as Formation;return (x:number,z:number):string|undefined=>{for(let i=0;i<t%4;i++)[x,z]=[z,-x];if(t>=4)x=-x;const c=rows[z+8]?.[x+8];return c===' '?undefined:c;};};
const isRoom=(c:string|undefined)=>c!==undefined&&c>='A'&&c<='D',isGarden=(c:string|undefined)=>c==='o'||c==='~',isWay=(c:string|undefined)=>c!==undefined&&!isGarden(c)&&!isRoom(c);

/** Positions of a drawing that leave the fixed structures of its sector alone and still meet them. */
function legalTurns(index:number,form:string,stage:string):readonly number[]{
 if(form==='annex'||form==='ring'||form==='tsukimichi'||form===LAND)return [0];
 const all=form==='haiden'?[0,4]:[0,1,2,3,4,5,6,7];if(index!==18&&!(index===17&&stage==='ultrareal'))return all;
 return all.filter(t=>{
  const c=signAt(form,t);
  if(index===18){// the volume of the stair bridge enters at x 0…2, z −8…−6
   let touch=0;for(let x=-1;x<=3;x++)for(let z=-8;z<=-5;z++)if(isRoom(c(x,z)))return false;
   for(let x=0;x<=2;x++)for(let z=-8;z<=-5;z++)if(isWay(c(x,z)))touch++;for(const x of [-1,3])for(const z of [-7,-6])if(isWay(c(x,z)))touch++;if(!touch)return false;
   for(let x=0;x<=2;x++){let n=0;while(isWay(c(x,n-5)))n++;if(n>3)return false;}
  }
  if(index===17&&stage==='ultrareal'){// the lift lobby of the hotel, x −8…−6, z −2…0
   let touch=0;for(let x=-8;x<=-5;x++)for(let z=-3;z<=1;z++){if(isRoom(c(x,z)))return false;if(isWay(c(x,z))&&x>=-7&&!(x===-7&&z===-1))touch++;}if(!touch)return false;
   // Its three cells lengthen every line of the building that runs into them.
   const line=(x:number,z:number,dx:number,dz:number)=>{let n=0;while(isWay(c(x+dx*n,z+dz*n)))n++;return n;};
   for(let z=-2;z<=0;z++)if(3+line(-5,z,1,0)>LONGEST)return false;for(let x=-8;x<=-6;x++)if(3+line(x,1,0,1)+line(x,-3,0,-1)>LONGEST)return false;
  }
  return true;});
}

/** How often another plan is drawn when one does not prove itself. */
export const ATTEMPTS=8;
/** A plan is handed out only when every cell can be reached from the start and nothing had to be left undone; otherwise the next stream draws another one. */
export function planCorridors(input:PlanInput):CorridorPlan{const steps=raiseCorridors(input);for(;;){const s=steps.next();if(s.done)return s.value;}}
/** The same in small steps, for a world that is raised while a picture is on the screen. */
export function* raiseCorridors(input:PlanInput):Generator<void,CorridorPlan>{
 let best:CorridorPlan|null=null,last:unknown;
 for(let n=0;n<ATTEMPTS;n++){
  let plan:CorridorPlan;try{plan=yield* draw({...input,salt:input.salt^Math.imul(n,0x9e3779b1)});}catch(error){last=error;continue;}yield;
  plan.attempt=n;const lost=unreached(plan.cells);if(lost)plan.notes.push('out of reach '+lost);
  if(!plan.notes.length)return plan;if(!lost&&(!best||plan.notes.length<best.notes.length))best=plan;
 }
 if(!best)throw last??new Error('No connected plan for '+input.stage+' '+input.seed);return best;
}
/** Walkable cells outside the rooms that nobody can walk to. */
function unreached(cells:readonly PlanCell[]){
 const open=new Uint8Array(SPAN*SPAN);let left=0;for(const c of cells)if(c.section!=='room'&&!stairSide(c.x,c.z)){open[at(c.x,c.z)]=1;left++;}
 const list=[at(0,3)];if(open[list[0]]){open[list[0]]=0;left--;}for(const i of list)for(const s of STEP)if(open[i+s]){open[i+s]=0;left--;list.push(i+s);}return left;
}
function* draw(input:PlanInput):Generator<void,CorridorPlan>{
 const {stage,kinds,deck}=input,random=stream(input.seed^input.salt^PLAN_STREAM),notes:string[]=[],open=OPENNESS[stage]??OPENNESS.shrine;
 const pick=<T>(a:readonly T[])=>a[Math.floor(random()*a.length)],mix=<T>(input:Iterable<T>)=>{const a=[...input];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
 // 1. Which formation stands where: weighted by kind, never equal neighbours, at most four of one (five in 外縁).
 const below=(i:number)=>i>=15&&i%5>=1&&i%5<=3,fields=(i:number)=>stage==='outer'&&kinds[i]==='field',chosen:string[]=[],used=new Map<string,number>(),most=stage==='outer'?5:4;let tries=0;
 const legal=new Map<string,readonly number[]>(),turns=(i:number,f:string)=>{if(i!==17&&i!==18)i=0;const k=f+i;let t=legal.get(k);if(!t)legal.set(k,t=legalTurns(i,f,stage));return t;};
 const wants=(i:number):string[]=>i===12?[stage==='circus'?'ring':'haiden']:i===13?['annex']:fields(i)?[LAND]:i===7?['tsukimichi']:
  (below(i)?UNDER:POOL)[kinds[i]].filter(([f])=>turns(i,f).length).map(([f,w])=>({f,o:random()**((1+1.5*(used.get(f)??0))/w)})).sort((a,b)=>b.o-a.o).map(v=>v.f);
 const assign=(i:number):boolean=>{if(i===25)return true;if(++tries>20000)return false;
  for(const f of wants(i)){if(f!==LAND&&(i%5&&chosen[i-1]===f||i>=5&&chosen[i-5]===f||(used.get(f)??0)>=most))continue;chosen[i]=f;used.set(f,(used.get(f)??0)+1);if(assign(i+1))return true;used.set(f,used.get(f)!-1);}
  return false;};
 if(!assign(0))throw new Error('Cannot arrange the buildings of '+stage+' '+input.seed);
 yield;
 // 2. Stamp the drawings.
 const code:(string|undefined)[]=new Array(SPAN*SPAN),owner=new Int8Array(SPAN*SPAN).fill(-1),green:(string|undefined)[]=new Array(SPAN*SPAN),rooms:PlanRoom[]=[],buildings:Building[]=[];
 const has=(x:number,z:number)=>code[at(x,z)]!==undefined,put=(x:number,z:number,c:string,b:number)=>{const i=at(x,z);code[i]=c;owner[i]=b;green[i]=undefined;};
 for(let index=0;index<25;index++){if(index&&index%5===0)yield;
  const row=Math.floor(index/5),col=index%5,cx=(col-2)*SPACING,cz=(row-2)*SPACING,form=chosen[index],b:Building={index,row,col,cx,cz,kind:kinds[index],form:form===LAND?'land':form,turn:0,under:below(index),name:''};buildings.push(b);
  if(form===LAND){
   for(let x=-8;x<=8;x++)for(let z=-8;z<=8;z++)put(cx+x,cz+z,LAND,index);
   for(const [x,z] of mix([[-4,-4],[-4,4],[4,-4],[4,4]] as const).slice(0,input.fourRooms.has(index)?4:3)){const w=random()>.6?4:3,d=random()>.6?4:3,r={x1:cx+x-1,x2:cx+x+w-2,z1:cz+z-1,z2:cz+z+d-2,building:index};rooms.push(r);for(let a=r.x1;a<=r.x2;a++)for(let c=r.z1;c<=r.z2;c++)put(a,c,ROOM,index);}
   continue;
  }
  b.turn=pick(turns(index,form));const slot:Record<string,PlanRoom>={};
  for(const [lx,lz,c] of drawing(form,b.turn)){const x=cx+lx,z=cz+lz;
   if(isRoom(c)){if(c==='D'&&!input.fourRooms.has(index)){green[at(x,z)]='y';continue;}const r=slot[c]??={x1:99,x2:-99,z1:99,z2:-99,building:index};r.x1=Math.min(r.x1,x);r.x2=Math.max(r.x2,x);r.z1=Math.min(r.z1,z);r.z2=Math.max(r.z2,z);put(x,z,ROOM,index);}
   else if(isGarden(c))green[at(x,z)]=c;else put(x,z,c,index);}
  for(const n of 'ABCD')if(slot[n])rooms.push(slot[n]);
  if(form==='annex')for(let x=12;x<=23;x++)for(let z=0;z<=8;z++)put(x,z,STAIR,index);
 }
 for(let x=19;x<=21;x++)for(let z=8;z<=13;z++)put(x,z,STAIR,z>10?18:13);
 for(const b of buildings){const same=buildings.filter(o=>o.form===b.form&&o.under===b.under),n=NAMES[b.form][+PLAIN.has(stage)];b.name=(b.under?PLAIN.has(stage)?'階下・':'縁の下・':'')+(same.length>1&&b.form!=='land'?'一二三四五'[same.indexOf(b)]+'の'+n:n);}
 yield;
 // 3. Structures of single stages come before the bridges.
 const free=(i:number)=>code[i]!==undefined&&code[i]!==ROOM&&code[i]!==LAND&&code[i]!==RAIL&&!stairSide(xOf(i),zOf(i)),straight=(i:number)=>{let best=0;for(const s of [SPAN,1]){let n=1;for(let j=i+s;free(j);j+=s)n++;for(let j=i-s;free(j);j-=s)n++;if(n>best)best=n;}return best;};
 if(stage==='ultrareal')for(let x=-8;x<=-6;x++)for(let z=17;z<=19;z++)put(x,z,'.',17);
 if(stage==='mountain'){
  for(let z=-46;z<=46;z++)for(const x of [-8,8])if(!has(x,z))put(x,z,RAIL,-1);for(let x=-8;x<=8;x++)for(const z of [-46,46])if(!has(x,z))put(x,z,RAIL,-1);
  // Every terrace steps onto the railway path at one landing on either side.
  for(const b of buildings)if(b.col===2)for(const d of [-1,1]){const found:[number,number][][]=[];
   for(let o=-6;o<=6;o++){const cells:[number,number][]=[];for(let q=7;q>=3;q--){const x=b.cx+d*q,z=b.cz+o;if(code[at(x,z)]===ROOM)break;if(has(x,z)){found.push(cells);break;}if(has(x,z-1)||has(x,z+1))break;cells.push([x,z]);}}
   if(!found.length){notes.push('no landing at '+b.form);continue;}
   const fit=found.filter(f=>{for(const [x,z] of f)code[at(x,z)]='.';const run=Math.max(0,...f.map(([x,z])=>straight(at(x,z))));for(const [x,z] of f)code[at(x,z)]=undefined;return run<=LONGEST;}),good=fit.length?fit:found,short=Math.min(...good.map(f=>f.length));for(const [x,z] of pick(good.filter(f=>f.length===short)))put(x,z,'.',b.index);}
 }
 // 4. Bridges. A port is an offset at which a straight stub from the outer line of a building meets one of its own corridors without touching a room or running beside another corridor.
 const bridges:Bridge[]=[],taken=new Map<string,At>();
 type Port={o:number;/** From the outer line inwards. */cells:[number,number][];land:[number,number]};
 const ports=(b:Building,side:Dir):Port[]=>{const [dx,dz]=DIR[side],out:Port[]=[];
  for(let o=-8;o<=8;o++){const cells:[number,number][]=[];let land:[number,number]|null=null;
   for(let d=8;d>=4;d--){const x=b.cx+(dx?dx*d:o),z=b.cz+(dz?dz*d:o),c=code[at(x,z)];if(c===ROOM)break;if(c!==undefined){if(!stairSide(x,z)&&c!==BRIDGE)land=[x,z];break;}if(has(x+dz,z+dx)||has(x-dz,z-dx))break;cells.push([x,z]);}
   if(land&&(Math.abs(o)<8||!cells.length))out.push({o,cells,land});}
  return out;};
 const covered:(string|undefined)[]=new Array(SPAN*SPAN),lay=(cells:readonly At[],a:number,b:number)=>cells.forEach(([x,z],i)=>{covered[at(x,z)]=green[at(x,z)];put(x,z,BRIDGE,i<cells.length/2?a:b);}),lift=()=>{for(const [x,z] of bridges.pop()!.cells){const i=at(x,z);code[i]=undefined;owner[i]=-1;green[i]=covered[i];}};
 // 月見橋, the one bridge that does not bend: from the back of the first building to the hall of moons.
 {const cells:[number,number][]=[];let z=-8;while(has(-2,z))z--;const from:At=[-2,z+1];for(;!has(-2,z);z--)cells.push([-2,z]);lay(cells,12,7);bridges.push({a:7,b:12,second:false,style:'moon',cells,jog:0,from,to:[-2,z]});taken.set('7:12',[-2,-2]);}
 const join=(id:string,second:boolean,strict=second):boolean=>{
  const [a,b]=id.split(':').map(Number),A=buildings[a],B=buildings[b],ew=b===a+1,old=taken.get(id);
  const far=(p:Port,i:0|1)=>!old||Math.abs(p.o-old[i])>=SECOND.apart,pa=ports(A,ew?0:2).filter(p=>far(p,0)),pb=ports(B,ew?1:3).filter(p=>far(p,1));if(!pa.length||!pb.length)return false;
  const options=pa.flatMap(p=>pb.map(q=>{const jog=Math.abs(p.o-q.o);return {p,q,jog,cost:(jog<2?9:Math.abs(jog-2.5)*1.2)+(p.cells.length+q.cells.length)*.6+random()*3};})).sort((u,v)=>u.cost-v.cost);
  let best:{score:number;cells:[number,number][];p:Port;q:Port;jog:number}|null=null;const g=(k:number,v:number):[number,number]=>ew?[A.cx+k,A.cz+v]:[A.cx+v,A.cz+k];
  search:for(const o of options.slice(0,40))for(const column of random()<.5?[9,10]:[10,9]){
   const cells=[...o.p.cells].reverse();for(let k=9;k<=column;k++)cells.push(g(k,o.p.o));const s=Math.sign(o.q.o-o.p.o);for(let v=o.p.o;v!==o.q.o;v+=s)cells.push(g(column,v+s));for(let k=column+1;k<=10;k++)cells.push(g(k,o.q.o));cells.push(...o.q.cells);
   if(cells.some(([x,z])=>has(x,z)))continue;
   const own=cells.map(([x,z])=>at(x,z));let touch=0;for(const i of own)code[i]=BRIDGE;for(const i of own)for(const d of STEP)if(code[i+d]!==undefined&&!own.includes(i+d))touch++;
   let run=0;for(const i of own)run=Math.max(run,straight(i));for(const i of own)code[i]=undefined;
   const score=Math.max(0,run-BRIDGE_LONGEST)*10+Math.max(0,touch-2)*50+(o.jog<2?40:0);
   if(!best||score<best.score)best={score,cells,p:o.p,q:o.q,jog:o.jog};if(!score)break search;
  }
  // Two cells over the preferred length still keep the promise of the plan; anything else is no bridge.
  if(!best||best.score>(strict?0:(LONGEST-BRIDGE_LONGEST)*10))return false;
  const roll=random(),style:BridgeStyle=!open.court?'roofed':roll<open.bare?'bare':roll<open.bare+open.half?'half':'roofed';
  lay(best.cells,a,b);bridges.push({a,b,second,style,cells:best.cells,jog:best.jog,from:best.p.land,to:best.q.land});if(!second)taken.set(id,[best.p.o,best.q.o]);return true;};
 // Where one bridge would be the only way to a part of the world, two are laid first and together: thirty tries. Two buildings without room for that, and 月見橋, which stays single, get a new bridge between another two neighbours across the same cut.
 const connections=new Set(input.connections).add('7:12'),part=(id:string)=>{const p=Array.from({length:25},(_,i)=>i),root=(i:number):number=>p[i]===i?i:p[i]=root(p[i]);for(const c of connections)if(c!==id){const [a,b]=c.split(':').map(Number);p[root(a)]=root(b);}const a=root(+id.split(':')[0]);return p.map((_,i)=>root(i)===a);};
 const critical=(id:string)=>{const p=part(id),[a,b]=id.split(':').map(Number);return p[a]!==p[b];},wanted=mix([...connections].filter(c=>c!=='13:18'&&c!=='7:12').sort());let seconds=0;
 const pair=(c:string)=>{for(let i=0;i<30&&join(c,false);i++){if(join(c,true,i<15)){seconds++;return true;}lift();taken.delete(c);}return false;};
 const around=(c:string)=>{const p=part(c),free:string[]=[];for(let i=0;i<25;i++){if(i%5<4&&p[i]!==p[i+1])free.push(i+':'+(i+1));if(i<20&&p[i]!==p[i+5])free.push(i+':'+(i+5));}for(const id of mix(free.filter(id=>!connections.has(id)&&id!=='13:18')))if(join(id,false)){connections.add(id);return true;}return false;};
 for(const c of ['7:12',...wanted])if(critical(c)){if(!(c!=='7:12'&&pair(c))&&!around(c))notes.push('one way only '+c+' '+chosen[+c.split(':')[0]]+'/'+chosen[+c.split(':')[1]]);yield;}
 const others=wanted.filter(c=>!taken.has(c));for(const [n,c] of others.entries()){if(!join(c,false))notes.push('no bridge '+c+' '+chosen[+c.split(':')[0]]+'/'+chosen[+c.split(':')[1]]);if(n%4===3)yield;}
 // 5. Second bridges anywhere else, until eight stand.
 for(const c of mix(others.filter(c=>taken.has(c))))if(seconds<SECOND.wanted&&!c.split(':').some(i=>buildings[+i].form==='land')){if(join(c,true))seconds++;yield;}
 yield;
 // A detour that is too long gets a bridge of its own: measured from the middle of one building to the middle of its neighbour, over everything but rooms. A new bridge only shortens ways, so what was near stays near.
 {const onFoot=(i:number)=>code[i]!==undefined&&code[i]!==ROOM&&!stairSide(xOf(i),zOf(i)),foot=new Uint8Array(SPAN*SPAN);for(let i=0;i<code.length;i++)if(onFoot(i))foot[i]=1;const heart=buildings.map(b=>{let best=-1,least=Infinity;for(let x=-8;x<=8;x++)for(let z=-8;z<=8;z++){const i=at(b.cx+x,b.cz+z),d=x*x+z*z;if(d<least&&onFoot(i)){least=d;best=i;}}return best;}),cells=new Int16Array(SPAN*SPAN),list=new Int32Array(SPAN*SPAN);
  let apart:[number,number][]=[];for(let a=0;a<25;a++)for(const b of [a%5<4?a+1:-1,a<20?a+5:-1])if(b>=0&&!connections.has(a+':'+b))apart.push([a,b]);
  const limit=DETOUR_OF[stage]??DETOUR;while(apart.length){let most=limit,worst:[number,number]|null=null,from=-1;const still:[number,number][]=[];
   // The flood stops as soon as it has found the neighbours that are asked for.
   for(const p of apart){if(p[0]!==from){yield;from=p[0];const goals=apart.filter(q=>q[0]===from).map(q=>heart[q[1]]);let left=goals.length;cells.fill(-1);cells[heart[from]]=0;list[0]=heart[from];for(let n=0,m=1;n<m&&left>0;n++)for(const s of STEP){const i=list[n]+s;if(cells[i]>=0||!foot[i])continue;cells[i]=cells[list[n]]+1;list[m++]=i;if(goals.includes(i))left--;}}
    const n=cells[heart[p[1]]];if(n<=limit)continue;still.push(p);if(n>most){most=n;worst=p;}}
   if(!worst)break;const id=worst.join(':');if(join(id,false)){connections.add(id);for(const [x,z] of bridges[bridges.length-1].cells)foot[at(x,z)]=1;}else notes.push('long way round '+id);apart=still.filter(p=>p!==worst);yield;}}
 yield;
 // 6. Cells. The planner of the open country may take field cells away again.
 let grid=new Map<string,PlanCell>(),lowered:readonly {x:number;z:number}[]=[];const cellAt:(PlanCell|undefined)[]=new Array(SPAN*SPAN);
 const SECTIONS:Record<string,Section>={'.':'corridor',',':'lane','=':'hall',T:'torii','^':'climb',b:'bridge',B:'bridge',S:'stair',r:'rail',l:'land',R:'room'};
 for(let x=-49;x<=49;x++)for(let z=-49;z<=49;z++){const i=at(x,z),c=code[i];if(c===undefined)continue;const b=owner[i],section=SECTIONS[c],kind=section==='rail'?'stone':section==='stair'||section==='room'&&fields(b)?'hall':kinds[b]==='hall'&&section!=='room'&&section!=='hall'&&stage!=='circus'?'passage':kinds[b];grid.set(key(x,z),cellAt[i]={x,z,h:section==='room'?clearHeight(stage,kind==='hall'&&fields(b)?'yokocho':kind,section,false):HEIGHT[section],kind,section,building:b,lamp:false,sky:false});}
 yield;if(input.land){const kept=yield* input.land(grid,buildings.filter(b=>b.form==='land'),rooms);grid=kept.grid;lowered=kept.lowered;cellAt.fill(undefined);for(const c of grid.values())cellAt[at(c.x,c.z)]=c;for(let i=0;i<code.length;i++)if(!cellAt[i])code[i]=undefined;}
 yield;
 // 7. Gardens: courts of the drawings, yards of missing rooms, side gardens the seed opens, and the moat between the buildings.
 const garden=new Int16Array(SPAN*SPAN).fill(-1),gardens:{id:number;building:number;type:GardenType;sky:boolean;cells:[number,number][];wanted:boolean}[]=[],TYPE:Record<string,GardenType>={o:'court','~':'side',y:'yard',m:'moat'};
 // What the planner of the open country has lowered stays with the terrain.
 const low=new Uint8Array(SPAN*SPAN),country=(i:number)=>low[i]===1||cellAt[i]?.section==='land';for(const c of lowered)low[at(c.x,c.z)]=1;
 for(let x=-45;x<=45;x++)for(let z=-45;z<=45;z++){const i=at(x,z);if(code[i]===undefined&&green[i]===undefined&&band(x)!==band(z)&&!low[i])green[i]='m';}
 for(let x=-46;x<=46;x++)for(let z=-46;z<=46;z++){const start=at(x,z),c=green[start];if(c===undefined||code[start]!==undefined||garden[start]>=0)continue;
  const type=TYPE[c],id=gardens.length,cells:[number,number][]=[[x,z]],covered=deck(x,z);garden[start]=id;
  for(let i=0;i<cells.length;i++)for(let d=0;d<4;d++){const u=cells[i][0]+DIR[d][0],v=cells[i][1]+DIR[d][1],n=at(u,v);if(garden[n]>=0||code[n]!==undefined||green[n]!==c||deck(u,v)!==covered)continue;garden[n]=id;cells.push([u,v]);}
  gardens.push({id,building:type==='moat'?-1:buildingAt(x,z),type,sky:open.sky&&!covered,cells,wanted:open.court&&(type!=='side'||random()<open.side)});}
 yield;
 // Four houses at least stay blind: the hall of moons, every maze, then the plainest below the decks. Where everything is open nothing is a view.
 const blind=new Set(buildings.filter(b=>b.form==='tsukimichi'||b.form==='meiro').map(b=>b.index));for(const f of ['ganko','soro','uzu','suhama','hashigakari'])for(const b of buildings)if(blind.size<BLIND_HOUSES&&b.under&&b.form===f&&b.kind!=='cistern')blind.add(b.index);
 // One side of a building opens to the moat as a whole or not at all.
 const moatSide=new Map<number,boolean>(),facing=(b:number,d:number)=>{const k=b*4+d;let o=moatSide.get(k);if(o===undefined)moatSide.set(k,o=random()<(buildings[b+[1,-1,5,-5][d]]?.form==='land'?LAND_VIEW:open.moat));return o;};
 const RANK={court:3,yard:2,side:1,moat:0},edges:GardenEdge[]=[],bay=new Map<number,GardenEdge>(),bridgeOf=new Map<number,Bridge>();for(const b of bridges)for(const [x,z] of b.cells)bridgeOf.set(at(x,z),b);
 for(const c of grid.values()){
  if(c.section==='room'||c.section==='land'||c.section==='stair'||c.section==='rail'||stage==='circus'&&c.building===12)continue;const i=at(c.x,c.z);
  const sides:{d:Dir;g:number}[]=[];for(const d of [0,1,2,3] as Dir[]){const g=garden[i+STEP[d]];if(g>=0&&gardens[g].wanted&&(c.section==='bridge'||!blind.has(c.building)&&(gardens[g].type!=='moat'||facing(c.building,d))))sides.push({d,g});}
  // Views cross one garden: only planks and bridges are open to both hands.
  if(c.section!=='bridge'&&sides.length>1){sides.sort((a,b)=>RANK[gardens[b.g].type]-RANK[gardens[a.g].type]||gardens[b.g].cells.length-gardens[a.g].cells.length||a.d-b.d);sides.length=1;}
  for(const {d,g} of sides){const e:GardenEdge={x:c.x,z:c.z,dir:d,garden:g,bay:'rail'};edges.push(e);bay.set(i*4+d,e);}
 }
 // A half bridge is closed along its outer hand: the side that lies to the left on the way from a to b, or to the right by the seed.
 for(const b of bridges)if(b.style==='half'){const hand=random()<.5?1:-1,path=[b.from,...b.cells,b.to];for(let n=1;n<path.length-1;n++){const closed=new Set<number>();for(const [p,q] of [[path[n-1],path[n]],[path[n],path[n+1]]]){const dx=q[0]-p[0],dz=q[1]-p[1];closed.add(DIR.findIndex(([x,z])=>x===-dz*hand&&z===dx*hand));}for(const d of closed){const e=bay.get(at(path[n][0],path[n][1])*4+d);if(e)e.bay='lattice';}}}
 // Two open bays, then a closed one, on every side of four bays or more. The first court is seen whole from the start and from its far gallery.
 for(const e of edges){const step=DIR[e.dir][0]?1:SPAN,i=at(e.x,e.z),building=(j:number)=>cellAt[j]?.section!=='bridge';if(!building(i)||bay.get((i-step)*4+e.dir)?.garden===e.garden&&building(i-step)||e.dir>=2&&gardens[e.garden].type==='court'&&chosen[gardens[e.garden].building]==='haiden')continue;
  const line:GardenEdge[]=[];for(let j=i,f:GardenEdge|undefined=e;f&&f.garden===e.garden&&building(j);f=bay.get(j*4+e.dir)){line.push(f);j+=step;}
  if(line.length<4)continue;const phase=Math.floor(random()*3);line.forEach((f,n)=>{if((n+phase)%3===2)f.bay='lattice';});}
 yield;
 // A garden nobody looks into is plain mass again.
 const seen=new Uint8Array(gardens.length),number=new Int16Array(gardens.length).fill(-1);for(const e of edges)if(e.bay==='rail')seen[e.garden]=1;if(lowered.length)for(const g of gardens)if(!seen[g.id]&&g.cells.some(([x,z])=>STEP.some(s=>country(at(x,z)+s))))seen[g.id]=1;let count=0;gardens.forEach(g=>{if(seen[g.id])number[g.id]=count++;});
 const kept=edges.filter(e=>seen[e.garden]).map(e=>({...e,garden:number[e.garden]})),live=gardens.filter(g=>seen[g.id]).map(({id,building,type,sky,cells}):Garden=>({id:number[id],building,type,sky,cells,motif:'moss',lamp:null,great:false})),backs:GardenBack[]=[];
 yield;dress(live,buildings,stage,input.seed);yield;
 for(const g of live)for(const [x,z] of g.cells)for(const d of [0,1,2,3] as Dir[]){const n=at(x,z)+STEP[d];if(cellAt[n]||garden[n]>=0&&seen[garden[n]])continue;backs.push(low[n]?{x,z,dir:d,garden:g.id,dyke:true}:{x,z,dir:d,garden:g.id});}
 yield;
 // At the corners of the open country the cedars of the groves stand right behind its rim.
 if(lowered.length)for(let x=-46;x<=46;x++)for(let z=-46;z<=46;z++){const i=at(x,z);if(!country(i))continue;for(const d of [0,1,2,3] as Dir[]){const u=x+DIR[d][0],v=z+DIR[d][1];if(Math.abs(u)<=45&&Math.abs(v)<=45&&band(u)&&band(v)&&!cellAt[i+STEP[d]]&&!low[i+STEP[d]]&&!deck(u,v))backs.push({x,z,dir:d,garden:-1});}}
 // Without a roof stand the bare bridges, 月見橋 and the planks of the ponds, wherever their garden has a sky and no deck hangs above them.
 {const roofed=new Set(bridges.filter(b=>b.style==='roofed'||b.style==='half').flatMap(b=>b.cells.map(([x,z])=>at(x,z))));for(const e of kept){const i=at(e.x,e.z),c=cellAt[i]!;if(c.section==='bridge'&&live[e.garden].sky&&!roofed.has(i)&&!deck(e.x,e.z))c.sky=true;}
  // Alleys and fields never had a roof, except below the decks; in サーカス a cloth hangs over them.
  if(ALLEY_SKY.has(stage))for(const c of grid.values())if((c.kind==='yokocho'||c.kind==='field')&&c.section!=='room'&&!roofed.has(at(c.x,c.z))&&!deck(c.x,c.z))c.sky=true;}
 yield;
 // 8. Sections and heights.
 const corridor=(i:number)=>!!cellAt[i]&&cellAt[i]!.section!=='room'&&!stairSide(xOf(i),zOf(i)),ways=(i:number)=>+corridor(i+SPAN)+ +corridor(i-SPAN)+ +corridor(i+1)+ +corridor(i-1),facesGarden=new Uint8Array(SPAN*SPAN),beforeDoor=new Uint8Array(SPAN*SPAN),doors:At[]=[];
 for(const e of kept)facesGarden[at(e.x,e.z)]=1;
 for(const r of rooms)for(let d=0;d<4;d++){const [dx]=DIR[d],mid=dx?(r.z1+r.z2)/2:(r.x1+r.x2)/2,a=dx?r.z1:r.x1,b=dx?r.z2:r.x2,line=d===0?r.x2:d===1?r.x1:d===2?r.z2:r.z1;let near=99;const touching:[number,number][]=[];for(let v=a;v<=b;v++){const i=(dx?at(line,v):at(v,line))+STEP[d];if(cellAt[i]){touching.push([i,Math.abs(v-mid)]);near=Math.min(near,Math.abs(v-mid));}}for(const [i,o] of touching)if(o===near){beforeDoor[i]=1;doors.push([xOf(i)-DIR[d][0]/2,zOf(i)-DIR[d][1]/2]);}}
 for(const c of grid.values()){const i=at(c.x,c.z);if(c.section==='bridge'&&!facesGarden[i])c.section='low';if(c.section==='corridor'||c.section==='climb'||c.section==='lane'&&facesGarden[i])c.section=facesGarden[i]?'gallery':ways(i)>=3?'crossing':c.section;}
 yield;
 // Eight metres of low ceiling before every place that opens up, except where a door frame needs the height.
 const release=(s:Section)=>s==='hall'||s==='torii'||s==='gallery'||s==='bridge',queue:number[]=[],depth=new Uint8Array(SPAN*SPAN);for(const c of grid.values())if(release(c.section)){const i=at(c.x,c.z);depth[i]=1;queue.push(i);}
 for(const i of queue){if(depth[i]===3)continue;for(const s of STEP){const m=cellAt[i+s];if(!m||depth[i+s]||m.section!=='corridor'&&m.section!=='low')continue;depth[i+s]=depth[i]+1;queue.push(i+s);}}
 for(const i of queue)if(depth[i]>1&&cellAt[i]!.section==='corridor'&&!beforeDoor[i])cellAt[i]!.section='low';
 for(const c of grid.values())c.h=clearHeight(stage,c.kind,c.section,deck(c.x,c.z));
 yield;
 // Every long straight view ends in something lit: its last wall, unless a garden or a room door is there.
 const ends:ViewEnd[]=[],plain=(i:number)=>corridor(i)&&cellAt[i]!.section!=='land'&&cellAt[i]!.section!=='rail'&&cellAt[i]!.section!=='stair';
 for(const [s,d] of [[SPAN,0],[1,2]] as const)for(const c of grid.values()){const i=at(c.x,c.z);if(!plain(i)||plain(i-s))continue;let n=1;while(plain(i+s*n))n++;if(n<VIEW_END)continue;
  for(const [e,dir] of [[i,d+1],[i+s*(n-1),d]] as [number,Dir][]){const beyond=e+STEP[dir];if(cellAt[beyond]||bay.has(e*4+dir))continue;ends.push({x:xOf(e),z:zOf(e),dir,run:n});}}
 // One lamp every third cell of a stretch and in every cell of the hall of moons; a bridge without a roof has only the two at its ends, and one in the middle where it is long.
 const dark=new Set<number>(),fixed=new Set(bridges.flatMap(b=>[b.cells[0],b.cells[b.cells.length-1],...(b.cells.length>BRIDGE_LONGEST?[b.cells[b.cells.length>>1]]:[])].map(([x,z])=>at(x,z))));for(const b of bridges)if(b.style==='bare'||b.style==='moon')for(const [x,z] of b.cells)if(!fixed.has(at(x,z)))dark.add(at(x,z));
 // The door that one sees from the start behind the gate is the dark bay between the lit ones.
 if(chosen[12]==='haiden')dark.add(at(0,-3));
 for(const c of grid.values()){const i=at(c.x,c.z);c.lamp=c.section!=='room'&&c.section!=='rail'&&!stairSide(c.x,c.z)&&!dark.has(i)&&((c.x+c.z)%3===0||fixed.has(i)||c.section==='lane'&&chosen[c.building]==='tsukimichi');}
 yield;
 // 9. The crossing that carries the lantern of each building: three ways or more, two cells from any door so that nobody steps out of a room into it, nearest to the middle.
 const quiet=(c:PlanCell)=>doors.every(([x,z])=>(x-c.x)**2+(z-c.z)**2>=4),found:(PlanCell|undefined)[]=new Array(25),far=new Float64Array(25).fill(Infinity);
 for(const c of grid.values()){if(c.section==='room')continue;const n=buildingAt(c.x,c.z),b=buildings[n],dx=c.x-b.cx,dz=c.z-b.cz;if(Math.abs(dx)>8||Math.abs(dz)>8||ways(at(c.x,c.z))<3)continue;const d=dx*dx+dz*dz+(quiet(c)?0:1000),o=found[n];if(d>far[n]||d===far[n]&&(c.x>o!.x||c.x===o!.x&&c.z>o!.z))continue;far[n]=d;found[n]=c;}
 yield;
 // The old cistern keeps its pool: the middle of the four court cells nearest to the centre of its building, in the first cistern that has a court.
 let pool:{x:number;z:number}|null=null;{const wet=new Set(live.filter(g=>g.type==='court').flatMap(g=>g.cells.map(([x,z])=>at(x,z))));let best=Infinity;for(const b of buildings)if(b.kind==='cistern'&&!pool)for(let x=b.cx-8;x<b.cx+8;x++)for(let z=b.cz-8;z<b.cz+8;z++){if(![0,SPAN,1,SPAN+1].every(o=>wet.has(at(x,z)+o)))continue;const d=(x+.5-b.cx)**2+(z+.5-b.cz)**2;if(d<best){best=d;pool={x:(x+.5)*4,z:(z+.5)*4};}}}
 // 10. After everything has been chosen: no draw, no number and no motif of any other garden knows of these.
 if(stage==='circus'&&chosen[12]==='ring')openRing(grid,live,kept);
 return {cells:[...grid.values()],grid,rooms,buildings,bridges,gardens:live,edges:kept,backs,connections,ends,lanterns:buildings.map((b,i)=>{const c=found[i];if(!c)notes.push('no crossing in '+i);return [c?.x??b.cx,c?.z??b.cz] as const;}),pool,lowered:lowered.map(c=>({x:c.x,z:c.z,sky:!deck(c.x,c.z)})),notes,attempt:0};
}
/** 大天幕: the four pockets between the inner alleys are the ring, open to every side, the eight outside of them the seats, open towards the ring. Each is walled in by floor on all four sides, so nothing here needs a back. */
function openRing(grid:ReadonlyMap<string,PlanCell>,gardens:Garden[],edges:GardenEdge[]){
 const pocket=(motif:Motif,x1:number,x2:number,z1:number,z2:number)=>{
  const id=gardens.length,cells:[number,number][]=[];for(let x=x1;x<=x2;x++)for(let z=z1;z<=z2;z++)cells.push([x,z]);
  gardens.push({id,building:12,type:'court',sky:false,cells,motif,lamp:null,great:motif==='arena'});
  for(const [x,z] of cells)for(const [dx,dz] of DIR){
   const u=x+dx,v=z+dz;if(!grid.has(key(u,v))||Math.abs(u)>3||Math.abs(v)>3)continue;
   edges.push({x:u,z:v,dir:DIR.findIndex(([a,b])=>a===-dx&&b===-dz) as Dir,garden:id,bay:'rail'});
  }
 };
 const near=[[-2,-1],[1,2]] as const,far=[[-7,-4],[4,7]] as const;
 for(const [z1,z2] of near)for(const [x1,x2] of near)pocket('arena',x1,x2,z1,z2);
 for(const [a,b] of far)for(const [c,d] of near){pocket('seats',c,d,a,b);pocket('seats',a,b,c,d);}
}
/** What stands in the gardens. A stream of its own: another motif never moves a wall. */
function dress(gardens:Garden[],buildings:readonly Building[],stage:string,seed:number){
 const random=stream(seed^GARDEN_STREAM),pick=<T>(a:readonly T[])=>a[Math.floor(random()*a.length)],used=new Set<Motif>(),lamps=new Map<number,number>(),roofed=!OPENNESS[stage].sky;let flaw=false;
 for(const g of [...gardens].sort((a,b)=>b.cells.length-a.cells.length||a.id-b.id)){
  const b=buildings[g.building],form=b?.form;
  if(g.type==='moat')g.motif='moat';
  else if(g.type==='court'){
   if(form==='haiden')g.motif=roofed&&stage!=='abyss'?'light':'torii';else if(form==='uzu')g.motif=b.kind==='cistern'?'pond':b.under?'well':'shaft';else if(form==='hashigakari'||form==='suhama')g.motif='pond';
   else if(roofed)g.motif=stage==='abyss'?pick(['shaft','well','pond'] as const):'light';
   else{const free=(GREAT[form]??[]).filter(m=>!used.has(m)&&(g.cells.length>=9||m==='jizo'||m==='gravel'));if(free.length&&g.cells.length>=8){g.motif=pick(free);g.great=true;used.add(g.motif);}else g.motif=form==='sando'?'stone':'moss';}}
  else if(stage==='error')g.motif='tsubo';else if(roofed)g.motif=stage==='abyss'?'well':'light';
  else g.motif=g.type==='yard'?pick(['basin','stone','bamboo','moss'] as const):pick(['moss','moss','stone','bamboo'] as const);
  // The stone lantern stands on the northern rim, in every court and yard: whoever sees one knows where north is.
  const lit=lamps.get(g.building)??0;
  if(g.type==='yard'||g.motif==='tsubo'||g.type==='court'&&g.cells.length>=4&&lit<2){lamps.set(g.building,lit+1);const north=Math.min(...g.cells.map(c=>c[1])),rim=g.cells.filter(c=>c[1]===north),middle=(Math.min(...rim.map(c=>c[0]))+Math.max(...rim.map(c=>c[0])))/2;g.lamp=[...rim].sort((p,q)=>Math.abs(p[0]-middle)-Math.abs(q[0]-middle)||p[0]-q[0])[0];
   // エラー: the same small garden everywhere, and one of them has lost its lantern.
   if(g.motif==='tsubo'&&!flaw&&random()<.15){g.lamp=null;flaw=true;}}
 }
}
/** Floor that somebody else lays into the gardens and the mass of a finished plan, before relief and envelope are made: the cells (`section:'structure'`) leave their gardens, and every rail and outer wall that now has floor behind it disappears. Their own sides are his to close. */
export function adopt(plan:CorridorPlan,cells:readonly PlanCell[]){
 const added=new Set(cells.map(c=>key(c.x,c.z))),onto=(x:number,z:number,d:Dir)=>added.has(key(x+DIR[d][0],z+DIR[d][1]));
 for(const c of cells){if(plan.grid.has(key(c.x,c.z)))throw new Error('Floor on floor at '+c.x+','+c.z);plan.cells.push(c);plan.grid.set(key(c.x,c.z),c);}
 plan.gardens=plan.gardens.map(g=>({...g,cells:g.cells.filter(([x,z])=>!added.has(key(x,z))),lamp:g.lamp&&added.has(key(g.lamp[0],g.lamp[1]))?null:g.lamp}));
 plan.edges=plan.edges.filter(e=>!onto(e.x,e.z,e.dir));plan.backs=plan.backs.filter(b=>!added.has(key(b.x,b.z))&&!onto(b.x,b.z,b.dir));
 const {pool}=plan;if(pool&&cells.some(c=>Math.abs(c.x*4-pool.x)<4.5&&Math.abs(c.z*4-pool.z)<5.5))plan.pool=null;
}
