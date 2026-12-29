import {hypot2} from './spatial.ts';
import type {Position} from './movement.ts';
import type {StageId} from './stage-profile.ts';
import {floorBand} from './vertical-layout.ts';

/** Which lamps die in the course of a night, when, and how all of them breathe. The place grows darker with every toll,
 * but nobody is ever left without a light to walk to. */
export type FateLamp={id:number;x:number;z:number;floor:number;/** Too close to the start, the altar, a stair or a crossing to go out. */keep:boolean};
/** Share of all lamps that is out when the night begins, and the most the tolls may take it to. */
export const LAMP_FATE:Readonly<Record<StageId,{dead:number;cap:number}>>={
 shrine:{dead:.10,cap:.25},outer:{dead:.08,cap:.25},mountain:{dead:.10,cap:.25},parallel:{dead:.08,cap:.25},abyss:{dead:.16,cap:.32},
 orchestra:{dead:.14,cap:.32},circus:{dead:.08,cap:.25},error:{dead:.14,cap:.32},ultrareal:{dead:.08,cap:.25},
};
/** What one toll takes, and how many 4 m steps away the next burning lamp may be. */
export const TOLL_SHARE=.05,KEEP_STEPS=5;
const CELL=4,WITNESSED=3,PACE=.15,GUTTER=1.6,QUIET=.55,TAU=Math.PI*2;
/** Every node within `KEEP_STEPS` of a lamp, as places in one flat list. Hundreds of lamps ask, each of them for some
 * sixty nodes: over keys of text that took a tenth of a second in one piece. */
function servedBy(nodes:ReadonlyMap<string,Position>,graph:ReadonlyMap<string,readonly string[]>):(lamp:FateLamp)=>Int32Array{
 const keys=[...nodes.keys()],spots=[...nodes.values()],ids=new Map(keys.map((key,i)=>[key,i])),first=new Int32Array(keys.length+1),next:number[]=[];
 keys.forEach((key,i)=>{for(const to of graph.get(key)??[]){const id=ids.get(to);if(id!==undefined)next.push(id);}first[i+1]=next.length;});
 const seen=new Int32Array(keys.length),queue=new Int32Array(keys.length);let round=0;
 return lamp=>{
  // The lamp's own cell, otherwise the nearest free one beside it: a lamp often hangs over a pillar or a table.
  const cx=Math.round(lamp.x/CELL),cz=Math.round(lamp.z/CELL);let start=-1,best=Infinity;
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const id=ids.get((cx+dx)+','+(cz+dz));if(id===undefined)continue;const far=dx||dz?1+hypot2(spots[id].x-lamp.x,spots[id].z-lamp.z):0;if(far<best){best=far;start=id;}}
  if(start<0)return new Int32Array(0);
  seen[start]=++round;queue[0]=start;let size=1;
  for(let step=0,head=0;step<KEEP_STEPS;step++)for(const end=size;head<end;head++)for(let i=first[queue[head]];i<first[queue[head]+1];i++){const to=next[i];if(seen[to]!==round){seen[to]=round;queue[size++]=to;}}
  return queue.slice(0,size);
 };
}
/** The order in which ground lamps may die. Every place a lamp serves keeps another one within `KEEP_STEPS`, even when
 * the whole list is out, so any part of it can be taken in any order. */
export function fateOrder(lamps:readonly FateLamp[],nodes:ReadonlyMap<string,Position>,graph:ReadonlyMap<string,readonly string[]>,random:()=>number):number[]{
 const serves=servedBy(nodes,graph),burning=new Uint16Array(nodes.size),ground=lamps.filter(l=>floorBand(l.floor)===0).map(lamp=>({lamp,cells:serves(lamp)}));
 for(const {cells} of ground)for(const at of cells)burning[at]++;
 for(let i=ground.length-1;i>0;i--){const j=Math.min(i,Math.floor(random()*(i+1)));[ground[i],ground[j]]=[ground[j],ground[i]];}
 const order:number[]=[];
 for(const {lamp,cells} of ground){if(lamp.keep||cells.some(at=>burning[at]<2))continue;for(const at of cells)burning[at]--;order.push(lamp.id);}
 return order;
}
export type NightBreath={state:'calm'|'warning'|'hunt'|'lull';/** Seconds left of that state. */left:number;phase:0|1|2;finale:boolean;/** Time stands still. */still:boolean;/** No swell. */lessMotion?:boolean};
const LEVELS=[1,.94,.86] as const,DIP={to:.35,down:.4,up:2.5};
const ease=(t:number)=>{const x=Math.min(1,Math.max(0,t));return x*x*(3-2*x);},seconds=(dt:number)=>Number.isFinite(dt)?Math.max(0,dt):0;
const ROW=4096,NONE:readonly FateLamp[]=[],SPARED:readonly {id:number;seconds:number}[]=[];
export class LampFate{
 private readonly lamps=new Map<number,FateLamp>();private readonly order:readonly number[];private readonly first:number;private readonly most:number;private readonly each:number;
 /** The same lamps by their 4 m cell: every step asks what burns nearby, and a house has thousands. */
 private readonly byCell=new Map<number,FateLamp[]>();
 private readonly out=new Set<number>();private readonly doomed:{id:number;taken:boolean}[]=[];private witnessed=0;private wait=0;
 private level=1;private swell=0;private turn=0;private rung=Infinity;private value=1;private warning=0;
 constructor(o:{lamps:readonly FateLamp[];order:readonly number[];dead:number;cap:number}){
  for(const l of o.lamps){this.lamps.set(l.id,l);const cell=Math.round(l.x/CELL)*ROW+Math.round(l.z/CELL),list=this.byCell.get(cell);if(list)list.push(l);else this.byCell.set(cell,[l]);}
  const count=(share:number)=>Math.round(o.lamps.length*Math.min(1,Math.max(0,Number.isFinite(share)?share:0)));
  this.order=o.order.filter(id=>this.lamps.has(id));this.first=count(o.dead);this.most=Math.max(this.first,count(o.cap));this.each=count(TOLL_SHARE);
 }
 /** Lamps that are out, from the moment they begin to go. */
 get dead():ReadonlySet<number>{return this.out;}
 private *spare(){for(const id of this.order)if(!this.out.has(id)&&!this.doomed.some(d=>d.id===id))yield id;}
 /** Starts the night over and names the lamps that never burned. */
 start():readonly number[]{
  this.out.clear();this.doomed.length=0;this.witnessed=this.wait=this.swell=this.turn=0;this.level=this.value=1;this.warning=0;this.rung=Infinity;
  for(const id of this.spare()){if(this.out.size>=this.first)break;this.out.add(id);}return [...this.out];
 }
 /** The bell has rung: the next lamps in the order are doomed, up to the cap. */
 toll(){let room=Math.min(this.each,this.most-this.out.size-this.doomed.length);this.witnessed=WITNESSED;for(const id of [...this.spare()]){if(room--<=0)break;this.doomed.push({id,taken:false});}}
 /** A bead was taken `at` a place in a room of the layout (its cells): the nearest lamp that may be spared goes out. */
 takeRoom(room:{x1:number;x2:number;z1:number;z2:number}|null,at:Position){
  if(!room)return;const inside=(l:FateLamp)=>l.x>=room.x1*CELL-CELL/2&&l.x<=room.x2*CELL+CELL/2&&l.z>=room.z1*CELL-CELL/2&&l.z<=room.z2*CELL+CELL/2;
  // What is not in the order may not go: somebody would be left in the dark.
  let best:number|null=null,near=Infinity;for(const id of this.order){const l=this.lamps.get(id)!;if(this.out.has(id)||!inside(l))continue;const far=hypot2(l.x-at.x,l.z-at.z);if(far<near){near=far;best=id;}}
  if(best===null)return;const known=this.doomed.findIndex(d=>d.id===best);if(known>=0)this.doomed.splice(known,1);this.doomed.unshift({id:best,taken:true});
 }
 /** Lamps that go out now. A few gutter before the visitor's eyes after each toll; the others wait until nobody looks. */
 step(liveDt:number,seen:(lamp:FateLamp)=>boolean):readonly {id:number;seconds:number}[]{
  const dt=seconds(liveDt);this.wait=Math.max(0,this.wait-dt);if(!this.doomed.length||this.wait>0||dt<=0)return SPARED;
  let hidden=-1,next=-1,inView=false;
  for(let i=0;i<this.doomed.length;i++){
   const d=this.doomed[i],view=seen(this.lamps.get(d.id)!);if(view&&(d.taken||this.witnessed>0)){next=i;inView=true;break;}
   if(!view){if(d.taken){next=i;break;}if(hidden<0)hidden=i;}
  }
  if(next<0)next=hidden;if(next<0)return SPARED;
  const [{id,taken}]=this.doomed.splice(next,1);if(inView&&!taken)this.witnessed--;
  this.out.add(id);this.wait=PACE;return [{id,seconds:inView?GUTTER:QUIET}];
 }
 /** The nearest lamp that burns on a floor. Without `clear` the caller has to look for walls in between. */
 nearest(p:Position,floor:number,radius:number,clear?:(lamp:FateLamp)=>boolean):FateLamp|null{
  const band=floorBand(floor),x2=Math.round((p.x+radius)/CELL),z2=Math.round((p.z+radius)/CELL);let best:FateLamp|null=null,near=radius;
  for(let x=Math.round((p.x-radius)/CELL);x<=x2;x++)for(let z=Math.round((p.z-radius)/CELL);z<=z2;z++)for(const l of this.byCell.get(x*ROW+z)??NONE){
   if(this.out.has(l.id)||floorBand(l.floor)!==band)continue;const far=hypot2(l.x-p.x,l.z-p.z);if(far<=near&&(!clear||clear(l))){near=far;best=l;}
  }
  return best;
 }
 /** The bell itself: every flame ducks and comes back. */
 tolled(){this.rung=0;}
 /** One factor for all lamps, the visible form of the bell. */
 breath(liveDt:number,n:NightBreath):number{
  const dt=seconds(liveDt);if(n.still||dt<=0)return this.value;
  // Harder nights warn for a shorter time; the lamps sink within whatever there is.
  const left=Number.isFinite(n.left)?Math.max(0,n.left):0;this.warning=n.state==='warning'?Math.max(this.warning,left):0;
  const base=LEVELS[n.phase]??1,coming=this.warning>0?ease(1-left/this.warning):0;
  const target=n.finale?.80:base+(.72-base)*coming,swell=n.lessMotion?0:n.finale?.08:n.state==='warning'?.06:0;
  this.level+=(target-this.level)*(1-Math.exp(-dt/.35));this.swell+=(swell-this.swell)*(1-Math.exp(-dt/.6));this.turn=(this.turn+dt*(n.finale?.5:1/3))%1;this.rung+=dt;
  const calm=this.level+this.swell*Math.sin(this.turn*TAU),duck=this.rung<DIP.down?ease(this.rung/DIP.down):1-ease((this.rung-DIP.down)/DIP.up);
  return this.value=Math.min(1.05,Math.max(.3,calm+(DIP.to-calm)*(this.rung===Infinity?0:duck)));
 }
}
