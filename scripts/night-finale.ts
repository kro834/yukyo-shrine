/** The last night by itself, and the worth of a door: what whole nights show too seldom for a rate. */
import type {Position} from '../app/movement.ts';
import {SPRINT_SPEED} from '../app/movement.ts';
import {collectionReady} from '../app/goal-rules.ts';
import {cellIndex} from '../app/ink-map.ts';
import {SPAWN} from '../app/shrine-layout.ts';
import {openPursuedDoor} from '../app/shrine-gameplay.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {segmentHits} from '../app/spatial.ts';
import {EYES,DT,type World} from './night-world.ts';
import {Night,type Character} from './night-log.ts';
export type Foe='hatred'|'wrath';
export type End={kind:Foe;caught:boolean;where:'way'|'rite'|'gate';t:number;arrived:number|null;closest:number};
/** How far to both sides of his way he has seen the house, in cells. */
const SEEN=3;
/** The evening behind him: from the threshold always to one of the two nearest beads, until the gate would open for them. Where the last one
 * lay the last night begins, and of the house he knows what lies along that way and no more. */
function evening(world:World,roll:()=>number):{at:Position;known:Set<number>}{
 const {enemies:es,beads}=world.place,held={blue:0,red:0,gold:0},known=new Set<number>();let at:Position={...SPAWN},left=beads.filter(b=>b.color!=='gold'&&b.floor===0);
 const near=(p:Position)=>[...es.nodesNear(p,0,8)].sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
 while(left.length&&!collectionReady(held)){
  const far=es.pathsTo(at,0),next=left.map(b=>({b,d:far(b.position)})).sort((a,b)=>a.d-b.d)[roll()<.65?0:Math.min(1,left.length-1)].b,to=es.pathsTo(next.position,0);left=left.filter(b=>b!==next);
  for(let cell=near(at),k=0;cell&&k<400;k++){
   const x=Math.round(cell.x/4),z=Math.round(cell.z/4);for(let a=-SEEN;a<=SEEN;a++)for(let b=-SEEN;b<=SEEN;b++){const i=cellIndex(x+a,z+b);if(i>=0)known.add(i);}
   const on:Position|undefined=(es.graph.get(x+','+z)??[]).map(n=>es.nodes.get(n)!).sort((a,b)=>to(a)-to(b))[0];if(!on||!(to(on)<to(cell)))break;cell=on;
  }
  next.collected=true;held[next.color]++;at=next.position;
 }
 return {at,known};
}
/** Begins as last nights do begin (`evening`). `foe` decides the first number of the last night, everything after it is drawn by the house.
 * `each` looks on, step by step. */
export function finale(world:World,foe:Foe,who:Character,flash:boolean,seed=world.seed,each?:(night:Night)=>void):End{
 const {w,camera,place}=world,{at,known:seen}=evening(world,seededRandom(seed*31));camera.position.set(at.x,EYES,at.z);w.travel({x:0,z:0},0,false,0);
 world.next(foe==='hatred'?.25:.75);const {inks}=w.mapSource()!,known:number[]=[];inks[0].plan.room.forEach((r,i)=>{if(!r&&seen.has(i)&&inks[0].plan.edge[i]!==15)known.push(i);});inks[0].copy(known);
 const night=new Night(world,who,flash,seed);let arrived:number|null=null,closest=Infinity,rite=false;
 while(night.t<180&&!night.step()&&!night.caught.length){each?.(night);rite=!!w.riteStatus();if(rite)arrived??=night.t;const boss=place.enemies.actors[0];if(!w.riding&&(boss.wakeIn??0)<=0&&boss.brain.mode!=='stunned'&&Math.abs(boss.floor-world.rules.view.elevation)<2)closest=Math.min(closest,Math.hypot(boss.position.x-camera.position.x,boss.position.z-camera.position.z));}
 return {kind:foe,caught:night.caught.length>0,where:arrived===null?'way':rite?'rite':'gate',t:+night.t.toFixed(1),arrived:arrived===null?null:+arrived.toFixed(1),closest:+closest.toFixed(2)};
}
/** Two bodies run through one door: how many metres farther behind is the mask if the leaf was drawn shut? One number for each door that has
 * room for the run. */
export function doorWorth(world:World,late:()=>boolean,most=6):number[]{
 const {place,w}=world,{enemies:es,doors}=place,gains:number[]=[];w.setMode('normal');const walls=w.obstacles;let tried=0;
 for(const d of doors.states.filter(d=>!d.spec.floor&&!d.spec.opening)){
  if(tried>=most||late())break;const n=d.spec.alongX?{x:0,z:1}:{x:1,z:0},at=(m:number):Position=>({x:d.spec.x+n.x*m,z:d.spec.z+n.z*m}),mine=doors.blockers(0),solid=walls.filter(o=>!mine.includes(o)),a=at(-9),b=at(11);if(segmentHits(solid,a.x,a.z,b.x,b.z))continue;tried++;
  const run=(shut:boolean)=>{
   es.reset();es.manner=null;for(const s of doors.states){s.open=false;s.progress=0;}d.open=true;d.progress=1;doors.update(0,{x:1e6,z:1e6},0);
   const all=es.actors,e=all.find(a=>a.homeFloor===0&&!a.leash&&a.kind!=='parallax')??all[0];es.actors=[e];e.position=at(-9);e.dormant=false;e.facing=Math.atan2(n.x,n.z);e.brain.mode='chase';e.brain.reacquireDelay=0;let p=at(-3),gap=0;
   for(let t=0;t<4;t+=DT){
    const m=(p.x-d.spec.x)*n.x+(p.z-d.spec.z)*n.z;if(m<11){const s=SPRINT_SPEED*DT*(shut&&m>.74&&m<3.5?.55:1);p={x:p.x+n.x*s,z:p.z+n.z*s};}
    if(shut&&m>.74&&d.open&&t<1.2){d.speed=2;d.open=false;}
    openPursuedDoor(doors,e,solid,DT);doors.update(DT,p,0);es.playerMoving=es.playerRunning=true;es.update(DT,p,[...solid,...doors.blockers(0)],0,undefined,true,undefined,true);
    gap=t;if((e.position.x-d.spec.x)*n.x+(e.position.z-d.spec.z)*n.z>1)break;
   }
   es.actors=all;return gap;
  };
  const open=run(false),closed=run(true);if(closed>open)gains.push((closed-open)*8.7);
 }
 w.setMode('normal');return gains;
}
