import * as THREE from 'three';
import {DIR,type Garden} from '../corridor-plans.ts';
import {NX,NZ,PX,PY,PZ} from '../static-batch.ts';
import {underUpperDeck} from '../ground-clearance.ts';
import {seededRandom} from '../seeded-random.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import {lanternPlace} from './ground-lantern.ts';
import {WET} from './ground-plan.ts';
/** Where things may stand in one garden, and the ground they stand on. */
export type Court=ReturnType<typeof courtOf>;
export type Spot={x:number;z:number};
const COURTS=0x2b7e15;
/** The foot of a stone lantern: its plinth and a hand of free ground round it. */
const FOOT=.35;
/** What hangs higher than a visitor's head keeps this far from the rim: the eaves of the galleries reach .9 m into the garden. */
export const EAVES=1.2;
/** Lowest point of what hangs, and highest of what stands: nothing slender ends in between, or somebody takes it for a visitor. */
export const HANGS=2.6,STANDS=1.15;
export function courtOf(kit:Kit,garden:Garden){
  const taken=(x:number,z:number)=>kit.layout.structures?.at(x,z)>=0,cells=garden.cells.filter(([x,z])=>!taken(x,z)),own=new Set(cells.map(([x,z])=>x*1024+z)),has=(x:number,z:number)=>own.has(x*1024+z);
  /** The cells round a cell that do not belong to the garden and touch it: from none but these a point can be measured. */
  const strangers=new Map<number,readonly number[]>(),around=(cx:number,cz:number)=>{
    const id=cx*1024+cz,old=strangers.get(id);if(old)return old;const list:number[]=[];
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){const x=cx+i,z=cz+j;if(!has(x,z)&&(has(x-1,z)||has(x+1,z)||has(x,z-1)||has(x,z+1)||has(x-1,z-1)||has(x+1,z-1)||has(x-1,z+1)||has(x+1,z+1)))list.push(x*4,z*4);}
    strangers.set(id,list);return list;
  };
  const known=new Map<number,number>();
  /** Where garden-ground.ts sets the stone lantern of this court: nothing grows through it, and the ground lies level under it. */
  const lamp=garden.lamp&&!taken(garden.lamp[0],garden.lamp[1])?lanternPlace(garden.lamp,WET.has(garden.motif)||garden.motif==='shaft'||garden.motif==='well'):null;
  /** Metres from a point to the rim of the garden or to the foot of its lantern, up to 9; 0 outside. */
  const clear=(x:number,z:number)=>{
    const id=Math.round(x*20)*16384+Math.round(z*20),old=known.get(id);if(old!==undefined)return old;
    const cx=Math.round(x/4),cz=Math.round(z/4);let best=has(cx,cz)?9:0;
    if(best){const list=around(cx,cz);for(let i=0;i<list.length;i+=2){const a=Math.max(0,Math.abs(x-list[i])-2),b=Math.max(0,Math.abs(z-list[i+1])-2),d=Math.sqrt(a*a+b*b);if(d<best)best=d;}}
    if(best&&lamp)best=Math.min(best,Math.max(0,Math.hypot(x-lamp.x,z-lamp.z)-FOOT));known.set(id,best);return best;
  };
  /** How far one gets from a point in a direction before the rim is nearer than `margin`. */
  const reach=(x:number,z:number,angle:number,margin:number,most:number)=>{let r=0;while(r<most&&clear(x+Math.cos(angle)*(r+.25),z+Math.sin(angle)*(r+.25))>=margin)r+=.25;return r;};
  /** Every second metre of the garden. */
  const spots:Spot[]=[];for(const [x,z] of cells)for(const i of [-1,0])for(const j of [-1,0])spots.push({x:x*4+i*2,z:z*4+j*2});
  /** The freest place; among equals the one nearest to the middle. */
  const mid={x:cells.reduce((n,c)=>n+c[0]*4,0)/(cells.length||1),z:cells.reduce((n,c)=>n+c[1]*4,0)/(cells.length||1)};
  const heart=():Spot=>spots.reduce((a,b)=>{const v=(s:Spot)=>Math.min(6,clear(s.x,s.z))-.02*Math.hypot(s.x-mid.x,s.z-mid.z);return v(b)>v(a)+1e-9?b:a;},spots[0]);
  const rails=kit.layout.plan!.edges.filter(e=>e.garden===garden.id&&e.bay==='rail').map(e=>({x:e.x*4+DIR[e.dir][0]*2,z:e.z*4+DIR[e.dir][1]*2,/** Height of the boards on which one stands there. */floor:kit.layout.ground(e.x*4+DIR[e.dir][0]*1.3,e.z*4+DIR[e.dir][1]*1.3)}));
  /** The nearest place from which somebody can look at this point. */
  const watcher=(x:number,z:number):Spot=>rails.reduce((a,b)=>Math.hypot(b.x-x,b.z-z)<Math.hypot(a.x-x,a.z-z)-.05?b:a,rails[0]??{x,z:z+9});
  const roofed=cells.some(([x,z])=>underUpperDeck(x*4-2,x*4+2,z*4-2,z*4+2));
  return {kit,garden,cells,has,lamp,clear,reach,spots,mid,heart,rails,watcher,roofed,fine:!kit.mobile,random:seededRandom(kit.seed^COURTS^Math.imul(garden.id+1,0x9e3779b1))};
}
/** One side of the garden, `inset` metres inside its rim, seen from the middle of its cell. */
export type Side={x:number;z:number;out:readonly [number,number];alongX:boolean;/** Metres from the middle of the cell to both ends. */from:number;to:number;/** What happens there: −1 the rim turns inwards, 1 it goes round a corner outwards, 0 it runs on. */turns:readonly [number,number]};
export function sidesOf({cells,has}:Pick<Court,'cells'|'has'>,inset:number):Side[]{
  const list:Side[]=[];
  for(const [x,z] of cells)for(const [dx,dz] of DIR){
    if(has(x+dx,z+dz))continue;const ax=dz?1:0,az=dx?1:0,turn=(s:number)=>!has(x+ax*s,z+az*s)?-1:has(x+ax*s+dx,z+az*s+dz)?1:0,a=turn(-1),b=turn(1);
    list.push({x:x*4+dx*(2-inset),z:z*4+dz*(2-inset),out:[dx,dz],alongX:!!dz,from:-2-inset*a,to:2+inset*b,turns:[a,b]});
  }
  return list;
}
/** Stones along the rim, `depth` broad, from `bottom` to `top`: only their tops and inner faces can be seen. */
export function kerb(court:Pick<Court,'cells'|'has'|'kit'>,depth:number,bottom:number,top:number,key:MaterialKey){
  for(const {x,z,out:[dx,dz],alongX,turns} of sidesOf(court,depth/2)){
    // Corners belong to the stones that lie east and west: no two tops in one place, no hole either.
    const end=(t:number)=>alongX?2+(t>0?depth:0):2-(t<0?depth:0),from=-end(turns[0]),to=end(turns[1]),mid=(from+to)/2;
    court.kit.box(x+(alongX?mid:0),(bottom+top)/2,z+(alongX?0:mid),alongX?to-from:depth,top-bottom,alongX?depth:to-from,key,PY|(dx>0?NX:dx<0?PX:dz>0?NZ:PZ)|(alongX?(turns[0]>0?NX:0)|(turns[1]>0?PX:0):0));
  }
}
/** Level ground or still water over the whole garden. */
export function floor({kit,cells}:Court,key:MaterialKey,y=0){for(const [x,z] of cells)kit.box(x*4,y-.05,z*4,4,.1,4,key,PY);}
export type Swell=(x:number,z:number)=>number;
/** Low waves of the ground that die out towards the rim, where skirts and kerbs meet it at height 0. */
export function swell({clear,random}:Court,height:number):Swell{
  const waves=Array.from({length:4},(_,i)=>{const a=random()*Math.PI*2,k=.45+.42*i;return [Math.cos(a)*k,Math.sin(a)*k,random()*6.3,1/(1+i*.7)] as const;});
  return (x,z)=>{const rim=Math.min(1,clear(x,z)/1.6);if(rim<=0)return 0;let v=0,sum=0;for(const [a,b,c,w] of waves){v+=w*Math.sin(a*x+b*z+c);sum+=w;}return height*rim*rim*(3-2*rim)*(.5+.5*v/sum);};
}
/** Ground that follows `rise`, in squares of 4 m / `parts`. */
export function* rolling({kit,cells}:Court,key:MaterialKey,rise:Swell,parts:number):Generator<void>{
  for(const [cx,cz] of cells){
    const g=new THREE.PlaneGeometry(4,4,parts,parts).rotateX(-Math.PI/2).translate(cx*4,0,cz*4),p=g.getAttribute('position'),n=g.getAttribute('normal');
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),e=.3,sx=(rise(x+e,z)-rise(x-e,z))/(2*e),sz=(rise(x,z+e)-rise(x,z-e))/(2*e),l=Math.hypot(sx,1,sz);
      // The slope is worked out, not summed up from the triangles: otherwise every cell would show its edge.
      p.setY(i,rise(x,z));n.setXYZ(i,-sx/l,1/l,-sz/l);
    }
    kit.add(g,key);yield;
  }
}
