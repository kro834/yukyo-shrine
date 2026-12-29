import {atOnce} from '../build-progress.ts';
import type {Position} from '../movement.ts';
import {seededRandom} from '../seeded-random.ts';
import type {Cell,Room} from '../shrine-layout.ts';
import type {StageId} from '../stage-profile.ts';
import {SECOND_DECK} from '../vertical-layout.ts';
import {COURTS,courtPlans} from './kinds/court.ts';
import butai,{courtPlan as nageiredo} from './kinds/butai.ts';
import {revolvingDoor} from './kinds/rinzo.ts';
import {columns,turned} from './lift.ts';
import {closed,DIR,SIZE,spin,stand,walked,type Met} from './plan.ts';
import {assemble,cellCode,inSpan,SPAN} from './shell.ts';
import type {Dir,Kind,KindId,Placed,Plan,StructurePlan} from './types.ts';

/** What placing asks of a layout before its walls are raised. Cells of 4 m; only `spawn` is in metres. */
export type PlaceInput={stage:StageId;seed:number;salt:number;/** Every walked cell. `section` 'stair' and 'rail' are left alone together with what lies beside a railway. */grid:ReadonlyMap<string,Cell&{section?:string}>;
  /** Ground nobody walks on: court, moat, grove, mass. */free:(x:number,z:number)=>boolean;rooms:readonly Room[];/** Neither built on nor joined. */avoid:(x:number,z:number)=>boolean;spawn:Position;budget:number;
  /** Which garden a cell belongs to, −1 for mass. Without it every free cell counts as open ground. */garden?:(x:number,z:number)=>number;
  /** Ground in front of the open rails of a great court. Whoever leans there came for the court: nothing is set before him. */view?:(x:number,z:number)=>boolean};

const PLACE_STREAM=0x5c0e7a,REACH=49;
/** Longest straight way through a mouth, least distance of two centres, farthest detour that is still measured; in cells. */
export const LONGEST_RUN=13,APART=13,FARTHEST=40;
/** A world never has fewer structures than this when it can be helped, and none gives up its site for the budget below it. */
export const FEWEST=6;
/** Draws between two frames. */
const AT_A_TIME=24;
const DRAWS=120,GREETING_DRAWS=240,CHOICE=5,CROWN=13,EYE=1.68,ROOFS=4.6;
const STEP=[SPAN,1,-SPAN,-1] as const,xOf=(i:number)=>(i>>7)-64,zOf=(i:number)=>(i&127)-64;
/** Below and between the upper decks there is no height for a crown. */
const decked=(x:number,z:number)=>x>=-25&&x<=22&&z>=13&&z<=48;
const hash=(f:string)=>{let h=2166136261;for(const c of f)h=Math.imul(h^c.charCodeAt(0),16777619);return h;};
/** The building a cell stands in or nearest to. */
const sectorAt=(x:number,z:number)=>Math.max(0,Math.min(4,Math.round(z/19)+2))*5+Math.max(0,Math.min(4,Math.round(x/19)+2));

/** One plan in one position, as offsets into the byte tables. */
type Lay={plan:Plan;turn:number;body:Int32Array;/** Middle of the footprint, in cells from (0,0). */mx:number;mz:number;
  ports:readonly {at:number;to:Dir;step:number;/** Open cells straight on through the structure, and the mouth they end in, or −1. */inner:number;exit:number}[]};
const lays=new WeakMap<Plan,Lay[]>();
function laysOf(plan:Plan):readonly Lay[]{
  let list=lays.get(plan);if(list)return list;
  const shut=closed(plan),open=(i:number,j:number)=>walked(plan.rows[j]?.[i]);
  const ports=plan.mouths.map(([i,j,to])=>{let inner=0;const [dx,dz]=DIR[to];for(let x=i,z=j;open(x,z);x-=dx,z-=dz){inner++;if(shut.has(x+','+z+'|'+(x-dx)+','+(z-dz)))break;}
    const x=i-dx*(inner-1),z=j-dz*(inner-1);return {i,j,to,inner,exit:plan.mouths.findIndex(m=>m[0]===x&&m[1]===z&&m[2]===(to+2&3))};});
  list=plan.turns.map(turn=>{
    const [mx,mz]=spin((columns(plan)-1)/2,(plan.rows.length-1)/2,turn),offset=(i:number,j:number)=>{const [x,z]=spin(i,j,turn);return x*SPAN+z;};
    return {plan,turn,mx,mz,body:Int32Array.from(plan.rows.flatMap((row,j)=>[...row].flatMap((mark,i)=>mark===' '?[]:[offset(i,j)]))),
      ports:ports.map(p=>{const to=turned(p.to,turn);return {at:offset(p.i,p.j),to,step:STEP[to],inner:p.inner,exit:p.exit};})};
  });
  lays.set(plan,list);return list;
}
type Site={lay:Lay;base:number;met:Met[];way:number;x:number;z:number};

/** A byte table as bits, one line of cells in four words. Lines moved along themselves are made once and kept. */
const WORDS=SPAN/32;
class Board{
  private readonly moved=new Map<number,Int32Array>();private readonly bits=new Int32Array(SPAN*WORDS);
  /** To be called when the table is filled. */
  fill(table:Uint8Array,least:number){for(let i=0;i<table.length;i++)if(table[i]>=least)this.bits[i>>5]|=1<<(i&31);}
  /** The table as it looks from `dz` cells farther along its lines. */
  along(dz:number):Int32Array{
    let out=this.moved.get(dz);if(out)return out;
    const {bits}=this,words=dz>>5,by=dz&31;out=new Int32Array(SPAN*WORDS);
    for(let x=0;x<SPAN;x++)for(let w=0;w<WORDS;w++){const a=w+words,at=x*WORDS;out[at+w]=(a>=0&&a<WORDS?bits[at+a]>>>by:0)|(by&&a+1>=0&&a+1<WORDS?bits[at+a+1]<<32-by:0);}
    this.moved.set(dz,out);return out;
  }
}
/** An offset between cells as whole lines and cells along a line. */
const linesOf=(offset:number)=>Math.round(offset/SPAN);
/** Byte tables of one layout and the questions placing asks them. */
class Ground{
  /** 1: free, 2: free and with nothing above it. */
  readonly free=new Uint8Array(SPAN*SPAN);readonly lane=new Uint8Array(SPAN*SPAN);readonly garden=new Int16Array(SPAN*SPAN).fill(-1);readonly gardens:boolean;private readonly view=new Uint8Array(SPAN*SPAN);
  private readonly size=new Map<number,number>();private readonly mark=new Int32Array(SPAN*SPAN);private serial=0;
  private readonly steps=new Int16Array(SPAN*SPAN);private readonly queue=new Int32Array(SPAN*SPAN);private readonly room=new Uint8Array(SPAN*SPAN);
  private readonly low=new Board();private readonly high=new Board();private readonly lanes=new Board();
  constructor(readonly input:PlaceInput){
    const {stage,grid,rooms,free,avoid,garden,view}=input,taken=new Uint8Array(SPAN*SPAN);
    for(const r of rooms)for(let x=r.x1;x<=r.x2;x++)for(let z=r.z1;z<=r.z2;z++)if(inSpan(x,z))this.room[cellCode(x,z)]=1;
    for(const c of grid.values()){
      if(!inSpan(c.x,c.z))continue;const i=cellCode(c.x,c.z);taken[i]=1;
      if(!this.room[i]&&c.section!=='stair'&&c.section!=='rail'&&!avoid(c.x,c.z))this.lane[i]=1;
    }
    for(const c of grid.values())if(c.section==='rail')for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++)if(inSpan(c.x+dx,c.z+dz))taken[cellCode(c.x+dx,c.z+dz)]=1;
    for(let x=-REACH;x<=REACH;x++)for(let z=-REACH;z<=REACH;z++){
      const i=cellCode(x,z);if(taken[i])continue;
      const g=garden?garden(x,z):0;if(!(garden&&g>=0)&&!free(x,z)||avoid(x,z))continue;
      this.garden[i]=g;if(g>=0)this.size.set(g,(this.size.get(g)??0)+1);
      // The first view of the night, the ring of the trolley, and slopes of the mountain stay as they are.
      if(Math.abs(x)<=2&&z>=-14&&z<=2||stage==='circus'&&Math.abs(x)<=8&&Math.abs(z)<=8)continue;
      if(stage==='mountain'&&Math.abs(4*z-76*Math.round(z/19))>26)continue;
      this.free[i]=decked(x,z)?1:2;
    }
    this.low.fill(this.free,1);this.high.fill(this.free,2);this.lanes.fill(this.lane,1);
    this.gardens=[...this.size.keys()].some(g=>g>=0);
    if(view)for(let x=-REACH;x<=REACH;x++)for(let z=-REACH;z<=REACH;z++)if(view(x,z))this.view[cellCode(x,z)]=1;
  }
  /** Every position in which the whole body lies on free ground and enough mouths look at a lane. Thirty-two positions at a
   * time: a hundred plans in ten thousand places are too many to try one by one. */
  broad(lay:Lay,tall:boolean):Int32Array{
    const {body,ports,plan}=lay,{need,stub}=plan,F=tall?this.high:this.low,L=this.lanes,out:number[]=[],enough=new Int32Array(need+1);
    const maps:Int32Array[]=[],lines:number[]=[],see=(board:Board,offset:number)=>{const dx=linesOf(offset);maps.push(board.along(offset-dx*SPAN));lines.push(dx*WORDS);};
    for(const o of body)see(F,o);for(const p of ports)for(let k=1;k<=stub+1;k++){see(L,p.at+p.step*k);see(F,p.at+p.step*k);}
    const cells=body.length;
    for(let at=(64-REACH)*WORDS,end=(65+REACH)*WORDS;at<end;at++){
      let fits=-1;for(let n=0;n<cells&&fits;n++)fits&=maps[n][at+lines[n]];if(!fits)continue;
      // enough[n]: at least n mouths are met.
      enough.fill(0);enough[0]=-1;
      for(let m=cells;m<maps.length;){let clear=-1,met=0;for(let k=0;k<=stub;k++,m+=2){met|=clear&maps[m][at+lines[m]];clear&=maps[m+1][at+lines[m+1]];}for(let n=need;n>0;n--)enough[n]|=enough[n-1]&met;}
      for(let left=fits&enough[need];left;left&=left-1)out.push(at*32+31-Math.clz32(left&-left));
    }
    return Int32Array.from(out);
  }
  /** Which mouths meet a lane from here. A stepping cell touches no other lane: it would be a second way in. */
  meet(lay:Lay,base:number,stub:number,open:Uint8Array=this.free):Met[]{
    const {lane,mark}=this,s=++this.serial,met:Met[]=[],seen=new Set<number>();for(const o of lay.body)mark[base+o]=s;
    lay.ports.forEach((p,mouth)=>{
      const beside=STEP[p.to+1&3];
      for(let at=base+p.at,k=0;k<=stub;k++){at+=p.step;if(lane[at]){if(!seen.has(at)){seen.add(at);met.push({mouth,stub:k});}return;}if(!open[at]||mark[at]===s||lane[at+beside]||lane[at-beside])return;}
    });
    return met;
  }
  private straight(at:number,step:number){let n=0;while(this.lane[at+n*step])n++;return n;}
  /** Longest straight way through any open mouth, in cells. */
  run(lay:Lay,base:number,met:readonly Met[]){
    let longest=0;
    for(const m of met){
      const p=lay.ports[m.mouth],o=met.find(o=>o.mouth===p.exit),outside=(q:typeof p,stub:number)=>stub+this.straight(base+q.at+q.step*(stub+1),q.step);
      longest=Math.max(longest,p.inner+outside(p,m.stub)+(o?outside(lay.ports[o.mouth],o.stub):0));
    }
    return longest;
  }
  /** Walking distance from one lane cell over lanes alone, −1 where it is farther than `limit`. The table lives until the next call. */
  spread(from:number,limit:number):Int16Array{
    const {lane,steps,queue}=this;steps.fill(-1);steps[from]=0;queue[0]=from;
    for(let n=0,end=1;n<end;n++){const i=queue[n];if(steps[i]>=limit)break;for(const s of STEP)if(lane[i+s]&&steps[i+s]<0){steps[i+s]=steps[i]+1;queue[end++]=i+s;}}
    return steps;
  }
  /** Way round between every two mouths: closes those that are too near to each other. Returns the longest way in cells, or −1. */
  round(lay:Lay,base:number,met:Met[]):number{
    const {plan}=lay,{gain,within,need}=plan,lanes=()=>met.map(m=>{const p=lay.ports[m.mouth];return base+p.at+p.step*(m.stub+1);});
    let longest=0;
    for(let i=0;i<met.length;i++){
      const at=lanes(),steps=this.spread(at[i],FARTHEST);
      for(let j=met.length-1;j>i;j--){
        const far=(steps[at[j]]<0?FARTHEST:steps[at[j]])+met[i].stub+met[j].stub;
        if(far<gain){if(met.length<=need)return -1;met.splice(j,1);continue;}
        if(within!==undefined&&far>within)return -1;longest=Math.max(longest,far);
      }
    }
    return longest;
  }
  /** Does it leave enough of the garden it stands in? What crosses several takes a part of each. */
  private crowded(lay:Lay,base:number){
    const part=new Map<number,number>();for(const o of lay.body){const g=this.garden[base+o];if(g>=0)part.set(g,(part.get(g)??0)+1);}
    for(const [g,n] of part)if(n*2>lay.body.length&&n>this.size.get(g)!*.6)return true;return false;
  }
  /** Would it stand before the rails of a great court? */
  blocks(s:Site){return s.lay.body.some(o=>this.view[s.base+o]);}
  detail(lay:Lay,base:number):Site|null{
    const {plan}=lay;
    if(plan.water&&this.gardens){// A bridge has open water on both sides of its middle.
      const beside=lay.turn&1?SPAN:1;for(let n=1;n<lay.body.length-1;n++){const i=base+lay.body[n];if(this.garden[i]<0||this.garden[i+beside]<0||this.garden[i-beside]<0)return null;}
    }
    if(this.crowded(lay,base))return null;
    const met=this.meet(lay,base,plan.stub);if(met.length<plan.need||!this.both(lay,met)||this.run(lay,base,met)>LONGEST_RUN)return null;
    const way=this.round(lay,base,met);if(way<0||!this.both(lay,met))return null;
    return {lay,base,met,way,x:xOf(base)+lay.mx,z:zOf(base)+lay.mz};
  }
  /** What turns joins two of four sides: without a mouth on each axis one of its positions would lead nowhere. */
  private both(lay:Lay,met:readonly Met[]){return lay.plan.gates.length<2||[0,1].every(axis=>met.some(m=>(lay.ports[m.mouth].to&1)===axis));}
  /** Is a thing of this height at (cx,cz) seen from a lane? Over rails and gardens freely, over roofs only what rises above them. */
  sees(from:number,cx:number,cz:number,top:number,near:number):boolean{
    const x=xOf(from),z=zOf(from),dx=cx-x,dz=cz-z,length=Math.hypot(dx,dz),n=Math.ceil(length*1.5);let inside=true;
    for(let k=1;k<n;k++){
      const t=k/n;if(length*(1-t)<near)return true;const i=cellCode(Math.round(x+dx*t),Math.round(z+dz*t));
      if(this.garden[i]>=0){inside=false;continue;}
      if(inside&&this.lane[i])continue;if(inside||EYE+(top-EYE)*t<ROOFS)return false;
    }
    return true;
  }
  /** From how many lanes round about it is seen: tall ones from afar, the others from nearby. */
  views(s:Site,top:number):number{
    const [low,high]=top>CROWN?[10,22]:[0,11],cx=Math.round(s.x),cz=Math.round(s.z);let n=0;
    for(let dx=-high;dx<=high;dx+=2)for(let dz=-high;dz<=high;dz+=2){const d=Math.hypot(dx,dz);if(d<low||d>high||!inSpan(cx+dx,cz+dz))continue;const i=cellCode(cx+dx,cz+dz);if(this.lane[i]&&this.sees(i,s.x,s.z,top,2.5))n++;}
    return n;
  }
  inRoom(x:number,z:number){return this.room[cellCode(x,z)]===1;}
}

/** What stands in the court in which the night begins: a picture of its own, or the stage and the drum in a smaller shape. */
function firstCourt(stage:StageId):{kind:Pick<Kind,'id'|'name'|'top'|'tris'>;plans:readonly Plan[]}|null{
  const own=COURTS[stage];if(own)return {kind:{id:'court',name:()=>own.name,top:own.top,tris:own.tris},plans:courtPlans(stage)};
  if(stage==='mountain')return {kind:butai,plans:[nageiredo]};
  return stage==='ultrareal'?{kind:{...revolvingDoor,id:'rinzo',name:()=>revolvingDoor.name},plans:revolvingDoor.plans}:null;
}

/** All structures of one world. Every family draws from a stream of its own, so switching one off moves no other draw.
 * Every `yield` is a point where the browser may draw a frame. */
export function* raisePlaces(input:PlaceInput,kinds:readonly Kind[]):Generator<void,StructurePlan>{
  const {stage,seed,salt,budget}=input,ground=new Ground(input);yield;
  const of=new Map(kinds.map(k=>[k.id,k])),spawn={x:Math.round(input.spawn.x/SIZE),z:Math.round(input.spawn.z/SIZE)};
  const sub=(f:string)=>seededRandom((seed^salt^PLACE_STREAM^hash(f))>>>0),mix=sub('mix');
  const [tower,water,second,crawl,mill,nest,room]=Array.from({length:7},mix),placed:Placed[]=[],family=new Set<KindId>();
  const add=(kind:Pick<Kind,'id'|'name'|'top'|'tris'>,plan:Plan,at:{x:number;z:number;turn:number;met:readonly Met[];way:number;name?:string})=>{
    const [mx,mz]=spin((columns(plan)-1)/2,(plan.rows.length-1)/2,at.turn);
    placed.push(stand(kind,plan,{stage,index:placed.length,sector:sectorAt(at.x+mx,at.z+mz),...at,way:at.way*SIZE}));return true;
  };
  const clear=(x:number,z:number,gap=APART)=>placed.every(p=>Math.hypot(p.centre.x/SIZE-x,p.centre.z/SIZE-z)>=gap);

  const court=()=>{
    const first=firstCourt(stage),kind=first&&of.get(first.kind.id);if(!first||!kind?.max)return;
    // The court of the first picture is reserved for this and for nothing else.
    const open=new Uint8Array(SPAN*SPAN);
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)if(ground.garden[cellCode(i,j)]>=0||!input.grid.has(i+','+j)&&input.free(i,j)&&!input.avoid(i,j))open[cellCode(i,j)]=1;
    // The court is four or five cells deep, depending on who drew the corridors: the plan that needs the fewest stepping cells was drawn for it.
    let best:{lay:Lay;base:number;met:Met[];stubs:number}|null=null;
    for(const plan of first.plans){
      if(plan.rows.length>5)continue;const lay=laysOf(plan)[0],base=cellCode(-(columns(plan)>>1),-2);if(lay.body.some(o=>!open[base+o]))continue;
      const met=ground.meet(lay,base,2,open),stubs=met.reduce((n,m)=>n+m.stub,0);if(met.length>=plan.need&&(!best||stubs<best.stubs))best={lay,base,met,stubs};
    }
    if(!best)return;const {lay,base,met}=best;
    add(first.kind,lay.plan,{x:xOf(base),z:zOf(base),turn:lay.turn,met,way:longestWay(ground,lay,base,met)});
    // 投入堂 and 回転扉 are the stage and the drum of their worlds, whoever builds them.
    if(stage==='mountain')family.add('butai');if(stage==='ultrareal')family.add('rinzo');
  };
  const pools=new Map<string,{lay:Lay;bases:Int32Array}[]>();
  const pool=function*(kind:Kind,plans:readonly Plan[]){
    const k=kind.id+plans.map(p=>kind.plans.indexOf(p)).join();let list=pools.get(k);if(list)return list;
    pools.set(k,list=[]);let n=0;for(const p of plans)for(const lay of laysOf(p)){const bases=ground.broad(lay,!kind.underDeck);if(bases.length)list.push({lay,bases});if(++n%4===0)yield;}
    yield;return list;
  };
  /** Draws sites for one family and keeps the one that is seen best. */
  const put=function*(id:KindId,o:{plans?:readonly number[];within?:number;seen?:boolean}={}):Generator<void,boolean>{
    const kind=of.get(id);if(!kind||kind.max<1||family.has(id)&&placed.filter(p=>p.kind===id).length>=(id==='taiko'?kind.max:1))return false;
    const random=sub(id+placed.filter(p=>p.kind===id).length+(o.plans?.join()??'')+(o.within??'')),reach=(o.within??0)**2;
    const close=(base:number)=>(xOf(base)-spawn.x)**2+(zOf(base)-spawn.z)**2<=reach;
    const list=(yield* pool(kind,o.plans?o.plans.map(n=>kind.plans[n]).filter(Boolean):kind.plans)).map(p=>o.within?{...p,bases:p.bases.filter(close)}:p).filter(p=>p.bases.length);if(!list.length)return false;
    const lanes=o.seen?walkable(ground,cellCode(spawn.x,spawn.z),14):[];let best:Site|null=null,most=-1,met=0;
    for(let n=0;n<(o.seen?GREETING_DRAWS:DRAWS)&&(met<(o.seen?1:CHOICE)||!best);n++){
      if(n%AT_A_TIME===AT_A_TIME-1)yield;
      const {lay,bases}=list[Math.floor(random()*list.length)],base=bases[Math.floor(random()*bases.length)],x=xOf(base)+lay.mx,z=zOf(base)+lay.mz;
      if(Math.hypot(x-spawn.x,z-spawn.z)<5||!clear(x,z))continue;
      const site=ground.detail(lay,base);if(!site||o.seen&&!lanes.some(l=>ground.sees(l,site.x,site.z,kind.top,2.5)))continue;
      // Asked of the sites that were drawn and not of the ground: a world in which nothing stood in the way stays as it was.
      met++;const views=ground.views(site,kind.top);if(views>most&&!ground.blocks(site)){most=views;best=site;}
    }
    if(!best)return false;family.add(id);return add(kind,best.lay.plan,{x:xOf(best.base),z:zOf(best.base),turn:best.lay.turn,met:best.met,way:best.way});
  };
  /** The first of these that finds a site. */
  const either=function*(...wishes:readonly (readonly [KindId,Parameters<typeof put>[1]?])[]){for(const w of wishes){const found=yield* put(...w);yield;if(found)return;}};
  court();yield;
  if(stage==='outer'||stage==='circus')yield* either(['shoro',{within:24,seen:true}],['shoro',{within:30}],['shoro']);else yield* either(['shoro']);
  if(stage==='mountain'){yield* either(['narabi',{plans:[1]}],['narabi',{plans:[2]}]);yield* either(['yane']);yield* either(['taiko']);}
  else{
    yield* either([tower<.62?'sazae':'yane'],[tower<.62?'yane':'sazae']);
    const [a,b]:KindId[]=water<.5?['taiko','butai']:['butai','taiko'];yield* either([a],[b]);
  }
  const drum=stage!=='ultrareal'&&!family.has('rinzo')&&crawl<.5;yield* either([drum?'rinzo':'azekura'],[drum?'azekura':family.has('rinzo')?'azekura':'rinzo']);
  const optional:Placed[]=[],extra=function*(id:KindId,o:{plans?:readonly number[]}={}){const found=yield* put(id,o);yield;if(found)optional.push(placed[placed.length-1]);return found;};
  const again=function*(){if(stage!=='mountain')yield* extra(family.has('butai')?'taiko':'butai');};
  if(second<.5)yield* again();
  const wheel=mill<.7&&(yield* extra('suisha'));
  if((stage==='shrine'||stage==='outer')&&nest<.4)yield* extra('narabi',{plans:[0]});
  if(stage!=='circus'&&stage!=='mountain'&&(stage==='outer'||room<.5))findRoom(ground,of.get('grand'),sub('grand'),clear,add);
  if(!wheel&&stage!=='mountain'&&stage!=='ultrareal')findDeckEdge(ground,of.get('hoist'),sub('hoist'),clear,add);
  // A poor draw is made good: a second bridge or stage, then the mill.
  if(placed.length<FEWEST&&second>=.5)yield* again();
  if(placed.length<FEWEST&&!family.has('suisha'))yield* extra('suisha');
  yield;

  const cost=(p:Placed)=>{const t=p.kind==='court'?COURTS[stage]!.tris:of.get(p.kind)!.tris;return p.fine===false?t.phone:t.high;},total=()=>placed.reduce((n,p)=>n+cost(p),0);
  while(total()>budget&&placed.length>FEWEST&&optional.length)placed.splice(placed.indexOf(optional.pop()!),1);
  for(let n=placed.length-1;n>0&&total()>budget;n--)placed[n]={...placed[n],fine:false};
  return assemble(placed.map((p,index)=>({...p,index})),{stage,seed,tris:total()});
}
/** The same at once. */
export const placeStructures=(input:PlaceInput,kinds:readonly Kind[])=>atOnce(raisePlaces(input,kinds));
function longestWay(ground:Ground,lay:Lay,base:number,met:readonly Met[]){
  let far=0;const at=met.map(m=>base+lay.ports[m.mouth].at+lay.ports[m.mouth].step*(m.stub+1));
  met.forEach((m,i)=>{const steps=ground.spread(at[i],FARTHEST);for(let j=i+1;j<met.length;j++)far=Math.max(far,(steps[at[j]]<0?FARTHEST:steps[at[j]])+m.stub+met[j].stub);});return far;
}
function walkable(ground:Ground,from:number,limit:number){const steps=ground.spread(from,limit),out:number[]=[];for(let i=0;i<steps.length;i++)if(steps[i]>=0)out.push(i);return out;}

type Add=(kind:Kind,plan:Plan,at:{x:number;z:number;turn:number;met:readonly Met[];way:number})=>boolean;
type Clear=(x:number,z:number,gap?:number)=>boolean;
/** 大座敷 moves into a room that is there: 3 × 4 cells, a long side on a garden, nothing above it, a blue bead in it when there is one. */
function findRoom(ground:Ground,kind:Kind|undefined,random:()=>number,clear:Clear,add:Add){
  if(!kind?.max)return false;const plan=kind.plans[0],found:{x:number;z:number;turn:number;bead:boolean}[]=[],pick=random();
  for(const r of ground.input.rooms){
    const w=r.x2-r.x1+1,d=r.z2-r.z1+1;if(Math.min(w,d)!==3||Math.max(w,d)!==4||[r.x1,r.x2].some(x=>[r.z1,r.z2].some(z=>decked(x,z))))continue;
    for(const turn of plan.turns){
      // The eastern side of the plan is the one with the four great shoji.
      const side=turned(0,turn),[dx,dz]=DIR[side];if((dx!==0)!==(d===4))continue;
      let open=0,walked=false;for(let k=0;k<4;k++){const x=dx?dx>0?r.x2+1:r.x1-1:r.x1+k,z=dz?dz>0?r.z2+1:r.z1-1:r.z1+k,i=cellCode(x,z);if(ground.garden[i]>=0||!ground.gardens&&ground.free[i])open++;if(ground.lane[i]||ground.inRoom(x,z))walked=true;}
      if(open<3||walked)continue;
      const corners=[spin(0,0,turn),spin(2,3,turn)];found.push({x:r.x1-Math.min(corners[0][0],corners[1][0]),z:r.z1-Math.min(corners[0][1],corners[1][1]),turn,bead:!!r.bead});
    }
  }
  const middle=(f:typeof found[number])=>{const [x,z]=spin(1,1.5,f.turn);return [f.x+x,f.z+z] as const;},near=found.filter(f=>clear(...middle(f)));
  const list=near.some(f=>f.bead)?near.filter(f=>f.bead):near;if(!list.length)return false;const f=list[Math.floor(pick*list.length)];
  return add(kind,plan,{x:f.x,z:f.z,turn:f.turn,met:[],way:0});
}
/** Edges of the second deck that a wall closes, by their middle in cells. Where the annex joins it there is none to open. */
const DECK_WALLS=new Set(SECOND_DECK.walls.map(w=>Math.round((w.minX+w.maxX)/4)+','+Math.round((w.minZ+w.maxZ)/4)));
/** 水昇り hangs in a free cell just outside the edge of the second deck, over a lane that runs in under that edge. */
function findDeckEdge(ground:Ground,kind:Kind|undefined,random:()=>number,clear:Clear,add:Add){
  if(!kind?.max)return false;const plan=kind.plans[0],found:{x:number;z:number;turn:number;met:Met[]}[]=[],pick=random();
  for(const c of SECOND_DECK.grid.values())for(let d=0;d<4;d++){
    const x=c.x-DIR[d][0],z=c.z-DIR[d][1];if(SECOND_DECK.grid.has(x+','+z)||!ground.lane[cellCode(c.x,c.z)]||!ground.free[cellCode(x,z)]||!DECK_WALLS.has((x+c.x)+','+(z+c.z))||!clear(x,z))continue;
    const lay=laysOf(plan).find(l=>l.ports[0].to===d);if(lay)found.push({x,z,turn:lay.turn,met:[{mouth:0,stub:0}]});
  }
  if(!found.length)return false;return add(kind,plan,{...found[Math.floor(pick*found.length)],way:0});
}
