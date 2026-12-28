/** What a visitor makes of the map he has drawn himself: which ways he knows, what they cost him tonight, and where the ink ends.
 * It reads the sheet of the page and nothing else; what the sheet does not show, he does not know. */
import {HALF,SPAN,STEPS,cellIndex,type Ink,type MapSource} from '../app/ink-map.ts';
import type {Position} from '../app/movement.ts';
export type Floor=0|1|2;
const CELLS=SPAN*SPAN,FAR=1e9;
export const cellOf=(p:Position)=>cellIndex(Math.round(p.x/4),Math.round(p.z/4));
export const middle=(i:number):Position=>({x:(i%SPAN-HALF)*4,z:((i/SPAN|0)-HALF)*4});
/** An opening at which his knowledge ends: from the cell `from` through its side `dir`. */
export type Opening={from:number;dir:number;to:number;/** A paper door, behind which a room may lie. */door:boolean};
/** One flood over the known part of a storey. Metres and dearness; `door` counts the doors on the way. */
export class Flood{
 readonly metres=new Float32Array(CELLS);readonly price=new Int32Array(CELLS);readonly back=new Int32Array(CELLS);readonly doors=new Uint8Array(CELLS);
 private readonly rings:number[][]=Array.from({length:256},()=>[]);
 /** `dear`: what entering a cell costs on top of its four metres, −1 for never. `shut`: ways that were found closed. */
 run(ink:Ink,start:number,dear:(cell:number)=>number,shut:(from:number,dir:number)=>boolean,most=2000){
  const {metres,price,back,doors,rings}=this,{edge}=ink.plan,{level}=ink;price.fill(FAR);back.fill(-1);if(start<0)return this;
  price[start]=0;metres[start]=0;doors[start]=0;rings[0].push(start);let left=1;
  for(let c=0;left>0&&c<most;c++){
   const ring=rings[c&255];
   for(let n=0;n<ring.length;n++){
    const i=ring[n];left--;if(price[i]!==c)continue;const x=i%SPAN-HALF,z=(i/SPAN|0)-HALF,sides=edge[i];
    for(let d=0;d<4;d++){
     if(sides&1<<d)continue;const j=cellIndex(x+STEPS[d][0],z+STEPS[d][1]);if(j<0||!level[j]||shut(i,d))continue;
     const more=dear(j);if(more<0)continue;const door=sides&16<<d?1:0,next=c+4+door*2+Math.min(240,more|0);if(next>=price[j])continue;
     price[j]=next;metres[j]=metres[i]+4;doors[j]=doors[i]+door;back[j]=i;rings[next&255].push(j);left++;
    }
   }
   ring.length=0;
  }
  for(const r of rings)r.length=0;return this;
 }
 reaches(i:number){return i>=0&&this.price[i]<FAR;}
 /** The cells of the way, without the one it begins in. */
 way(to:number):number[]{const out:number[]=[];for(let i=to;i>=0&&this.back[i]>=0;i=this.back[i])out.push(i);return out.reverse();}
}
export class Sheet{
 private readonly source:()=>MapSource;private readonly closed=new Map<number,number>();time=0;
 constructor(source:()=>MapSource){this.source=source;}
 ink(floor:Floor){return this.source().inks[floor];}
 marks(floor:Floor){return this.source().marks(floor);}
 get here(){return this.source().player();}
 readonly shut=(from:number,dir:number)=>{const until=this.closed.get(from*4+dir);return until!==undefined&&until>this.time;};
 /** He has stood before it and it did not give way. */
 close(from:number,dir:number,seconds:number){this.closed.set(from*4+dir,this.time+seconds);}
 /** The bell has rung: what was shut may be open now. */
 forget(){this.closed.clear();}
 openings(floor:Floor):Opening[]{
  const ink=this.ink(floor),out:Opening[]=[];
  for(const f of ink.frontier()){const from=cellIndex(f.x,f.z),to=cellIndex(f.x+STEPS[f.dir][0],f.z+STEPS[f.dir][1]);if(from>=0&&to>=0&&!this.shut(from,f.dir))out.push({from,dir:f.dir,to,door:!!(ink.plan.edge[from]&16<<f.dir)});}
  return out;
 }
 /** How many ways lead on from a cell. */
 ways(floor:Floor,i:number){const {plan,level}=this.ink(floor);let n=0;for(let d=0;d<4;d++){if(plan.edge[i]&1<<d)continue;const j=i+STEPS[d][0]+STEPS[d][1]*SPAN;if(level[j]||!plan.room[j])n++;}return n;}
}
