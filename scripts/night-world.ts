/** A night without a picture: the real place and the real rules of a run, raised once and played as often as anybody likes, and the
 * eyes of a visitor in it. Whoever plays gets `w`, which is what the page has, and `Eyes`, which stand for the picture: nothing else. */
import * as THREE from 'three';
import {CircusRuntime} from '../app/circus-runtime.ts';
import {enemyRead,type EnemyRead} from '../app/enemy-manner.ts';
import {MirrorInventory} from '../app/mirror-inventory.ts';
import {MINE_SPEED} from '../app/mountain-plan.ts';
import type {Obstacle,Position} from '../app/movement.ts';
import type {PlayMode} from '../app/play-mode.ts';
import {UPPER_HEIGHT} from '../app/annex.ts';
import {UPSTAIRS} from '../app/relief.ts';
import type {DoorLeaf} from '../app/door-motion.ts';
import {looksPast} from '../app/shrine-gameplay.ts';
import {SPAWN} from '../app/shrine-layout.ts';
import {nearbyObstacles,pointHits,rayHits,segmentHits} from '../app/spatial.ts';
import {stageLook} from '../app/stage-look.ts';
import type {StageId} from '../app/stage-profile.ts';
import {createRules} from '../app/world-rules.ts';
import {fogReach} from '../app/world-sight.ts';
import {raisedPlace} from '../tests/raised-place.ts';

export const EYES=1.68,DT=.05;
/** Beyond every deck and stair. */
const FIELD={x:0,z:190};
/** Half of the picture, as an angle. */
const VIEW=.78;
/** Metres from which a face can be made out: beside a burning lamp, in the light of one's own torch, against the dark. */
const SEEN={lamp:34,torch:17,dark:8,lampReach:7} as const;
export type World=ReturnType<typeof raise>;
export function raise(stage:StageId,seed:number){
 const place=raisedPlace(stage,seed),camera=new THREE.PerspectiveCamera(),torch={visible:true};camera.rotation.order='YXZ';
 // The stream of the run goes on where the placement left it. Kept on a tape, a second night draws the same numbers as the first.
 const tape:number[]=[];let at=0,forced:number|null=null;const random=()=>{if(forced!==null){const n=forced;forced=null;return n;}if(at===tape.length)tape.push(place.random());return tape[at++];};
 const circus=place.circusPlan&&new CircusRuntime(place.circusPlan,stage==='mountain'?{maxSpeed:MINE_SPEED,acceleration:8,braking:10}:undefined);
 const rules=createRules({...place,random,camera,mirrors:new MirrorInventory(place.mirrorPickups),torch,circus}),w=rules.surface;
 const facing=place.enemies.actors.map(e=>e.facing),{beads,notes,doors}=place;
 return {stage,seed,place,
  /** Puts one number before those that the run would draw next. */
  next(n:number){forced=n;},
  rules,w,camera,torch,enemies:place.enemies,
  /** Dusk, as the page brings it about. What the page gets by building the house anew is put back by hand. */
  begin(mode:PlayMode){
   at=0;torch.visible=true;place.enemies.actors.forEach((e,i)=>{e.facing=facing[i];});
   for(const b of beads){b.collected=b.offered=false;b.dropped=false;b.position.x=b.home.x;b.position.z=b.home.z;b.floor=b.home.floor;}
   for(const n of notes)n.collected=false;for(const d of doors.states){d.open=false;d.progress=0;}doors.update(1,{x:1e6,z:1e6});
   place.goal.reset();w.setView({firstNight:false,textScale:1,lessMotion:false,softFlash:false});w.setMode(mode);
   // A body only learns from its steps on which storey it is: one out in the open brings it down to the ground.
   camera.position.set(FIELD.x,EYES,FIELD.z);w.travel({x:0,z:0},0,false,0);camera.position.set(SPAWN.x,EYES,SPAWN.z);camera.rotation.set(0,0,0);
   w.setMode(mode);w.drainCues();
  }};
}
/** One face in the picture: who, where, how far, and what its bearing gives away. */
export type Sighting={id:number;x:number;z:number;floor:number;distance:number;read:EnemyRead};
/** What a player sees. Walls, blinds, slopes, darkness and the edge of the picture hide masks from him exactly as in the game. */
export class Eyes{
 private readonly lamps=new Map<number,{id:number;x:number;z:number;floor:number}[]>();private readonly far:number;readonly world:World;
 constructor(world:World){
  this.world=world;this.far=fogReach(world.stage,stageLook(world.stage).density,'light');
  world.place.house.lamps.forEach((l,id)=>{const k=this.bin(l.position.x,l.position.z),list=this.lamps.get(k)??[];list.push({id,x:l.position.x,z:l.position.z,floor:l.floor});this.lamps.set(k,list);});
 }
 private bin(x:number,z:number){return Math.floor(x/8)*4096+Math.floor(z/8);}
 private lit(p:Position,floor:number){
  const {search}=this.world.place;for(let i=-1;i<=1;i++)for(let k=-1;k<=1;k++)for(const l of this.lamps.get(this.bin(p.x+i*8,p.z+k*8))??[])if(!search.dead.has(l.id)&&Math.abs(l.floor-floor)<1&&Math.hypot(l.x-p.x,l.z-p.z)<SEEN.lampReach)return true;
  return search.sites.some((s,i)=>floor<1&&(search.lanterns.states[i]==='lit'||search.lanterns.states[i]==='homeward')&&Math.hypot(s.corner.x-p.x,s.corner.z-p.z)<SEEN.lampReach);
 }
 masks(out:Sighting[]=[]):Sighting[]{
  const {world:{w,rules,camera,torch,enemies,place}}=this,{x,y,z}=camera.position,yaw=camera.rotation.y,here=rules.view.elevation,{hill}=place.layout;out.length=0;
  for(const e of enemies.actors){
   const dx=e.position.x-x,dz=e.position.z-z,d=Math.hypot(dx,dz);if((e.wakeIn??0)>0||d>Math.min(this.far,SEEN.lamp)||Math.abs(e.floor-here)>=1.2)continue;
   if(d>1&&(-Math.sin(yaw)*dx-Math.cos(yaw)*dz)/d<Math.cos(VIEW))continue;
   if(d>SEEN.dark&&!(torch.visible&&d<=SEEN.torch)&&!this.lit(e.position,e.floor))continue;
   if(rayHits(w.obstacles,x,y,z,e.position.x,e.floor+1.5,e.position.z)||here<UPSTAIRS&&enemies.veils.length&&!looksPast(e,d)&&rayHits(enemies.veils,x,y,z,e.position.x,e.floor+1.5,e.position.z)||hill&&here<UPSTAIRS&&hill(x,z,y,e.position.x,e.position.z,e.floor+1.5))continue;
   out.push({id:e.id,x:e.position.x,z:e.position.z,floor:e.floor,distance:d,read:enemyRead(e)});
  }
  return out;
 }
 /** Whether anything but paper stands between two points on this storey. */
 clear(a:Position,b:Position){return !segmentHits(this.world.w.obstacles,a.x,a.z,b.x,b.z);}
 private leaves=new Set<Obstacle>();private doorsAt:unknown=-1;private houseAt=-1;private cell=-1;private readonly hung=new Map<number,DoorLeaf[]>();
 /** Whatever would open to this body: a leaf that is slid or pushed, a door of the moon, a gate of the colour of the hour or one that he
  * stands behind. All of that is seen from where he is about to walk. An open leaf on hinges is a board that sticks out. */
 private yielding(){
  const {rules,camera:{position:p},place}=this.world,{houseMovers:m}=rules,doors=place.doors as typeof place.doors&{walls?:(floor:number)=>Obstacle[];revision?:number},floor=rules.view.elevation>4?UPPER_HEIGHT:0,list=doors.walls?.(floor)??doors.blockers(floor),cell=(Math.round(p.x)*4096+Math.round(p.z))*2+(floor?1:0);
  if((doors.revision??list)===this.doorsAt&&cell===this.cell&&this.houseAt===m.revision)return this.leaves;
  this.doorsAt=doors.revision??list;this.cell=cell;this.houseAt=m.revision;const out=this.leaves=new Set<Obstacle>();
  let leaves=this.hung.get(floor);if(!leaves)this.hung.set(floor,leaves=doors.states.filter(d=>Math.abs((d.spec.floor??0)-floor)<.5));if(!doors.walls)leaves=leaves.filter(d=>d.spec.opening||d.progress<.92);
  for(let i=0;i<list.length;i++)if(!(leaves[i].spec.opening&&(leaves[i].open||leaves[i].progress>.1)))out.add(list[i]);
  m.walls.forEach((box,i)=>{const n=i>>1,g=m.gates[n-m.moons.length];if(!g||m.open==='both'||g.gate.colour===m.open||(p.x-g.gate.x)*g.gate.out[0]+(p.z-g.gate.z)*g.gate.out[1]<0)out.add(box);});
  return out;
 }
 /** Is there room for a body here, doors taken for open? */
 free(x:number,z:number,margin=.43){
  const {obstacles}=this.world.w;if(!pointHits(obstacles,x,z,margin))return true;const open=this.yielding();
  for(const o of nearbyObstacles(obstacles,x-margin,z-margin,x+margin,z+margin))if(x>o.minX-margin&&x<o.maxX+margin&&z>o.minZ-margin&&z<o.maxZ+margin&&!open.has(o))return false;
  return true;
 }
}
