/** The last night by itself, and the worth of a door: what whole nights show too seldom for a rate. */
import type {Position} from '../app/movement.ts';
import {SPRINT_SPEED} from '../app/movement.ts';
import {openPursuedDoor} from '../app/shrine-gameplay.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {segmentHits} from '../app/spatial.ts';
import {EYES,DT,type World} from './night-world.ts';
import {Night,type Character} from './night-log.ts';
export type Foe='hatred'|'wrath';
export type End={kind:Foe;caught:boolean;where:'way'|'rite'|'gate';t:number;arrived:number|null;closest:number};
/** Six blue beads are in his hand, he stands where the last of them lay, and he has seen the corridors of the house: the evening behind him is
 * told in one breath. `foe` decides the first number of the last night, everything after it is drawn by the house. */
export function finale(world:World,foe:Foe,who:Character,flash:boolean,seed=world.seed):End{
 const {w,camera,place}=world,roll=seededRandom(seed*31),blue=place.beads.filter(b=>b.color==='blue'&&b.floor===0),from=blue[Math.floor(roll()*blue.length)];
 blue.slice(0,6).forEach(b=>{b.collected=true;});camera.position.set(from.position.x,EYES,from.position.z);w.travel({x:0,z:0},0,false,0);
 world.next(foe==='hatred'?.25:.75);const {inks}=w.mapSource()!,known:number[]=[];inks[0].plan.room.forEach((r,i)=>{if(!r&&inks[0].plan.edge[i]!==15)known.push(i);});inks[0].copy(known);
 const night=new Night(world,who,flash,seed);let arrived:number|null=null,closest=Infinity,rite=false;
 while(night.t<180&&!night.step()&&!night.caught.length){rite=!!w.riteStatus();if(rite)arrived??=night.t;const boss=place.enemies.actors[0];if(!w.riding&&(boss.wakeIn??0)<=0&&boss.brain.mode!=='stunned'&&Math.abs(boss.floor-world.rules.view.elevation)<2)closest=Math.min(closest,Math.hypot(boss.position.x-camera.position.x,boss.position.z-camera.position.z));}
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
