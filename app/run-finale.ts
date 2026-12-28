import {enemyDirection} from './enemy-direction.ts';
import {RITE_CALL,ringScale} from './enemy-traits.ts';
import {collectionReady} from './goal-rules.ts';
import type {Altar} from './run-altar.ts';
import type {Finds} from './run-finds.ts';
import type {Ground} from './run-ground.ts';
import type {RunNight} from './run-night.ts';
import type {RunProgress} from './run-progress.ts';
import {apart,type Moment,type Place} from './run-state.ts';
import type {Tools} from './run-tools.ts';
import {RITE_RADIUS,RITE_SECONDS} from './shrine-goal.ts';
/** Seconds in which the last pursuer only stirs: the first time, and again once the gate is open. */
const OMEN=6,REARMED=4;
/** After a capture it stays away for so long. */
const GRACE=12;
/** So long the pursuer kneels at each breath of the rite. */
const KNEEL=1.2;
/** The house opens its doors more slowly than a hand. */
const BY_ITSELF=.7;
/** Metres from which one hears a leaf slide. */
const LEAF_HEARD=14;
const NOWHERE={x:10000,z:10000};
/** The last night: the pursuer that rises with the last bead, the rite in the ring, the open gate. */
export function createFinale({camera,enemies,goal,mirrors,random,cues,search,works,layout,doors}:Place,now:Moment,{run,ground,night,tools,finds,altar}:{run:RunProgress;ground:Ground;night:RunNight;tools:Tools;finds:Finds;altar:Altar}){
  let grace=0,risen=0,ward=false,wasActive=false;
  const total={blue:0,red:0,gold:0},ring={center:goal.altar,radius:RITE_RADIUS,scale:1,call:1};
  const inRing=()=>Math.abs(now.elevation)<.4&&apart(camera.position,goal.altar)<RITE_RADIUS;
  const complete=()=>{const held=finds.inHand();total.blue=held.blue+goal.blueOffered;total.red=held.red+goal.redOffered;total.gold=held.gold+goal.goldOffered;return collectionReady(total);};
  /** Nothing is hidden any more: the doors of the altar's room, and of the one in which the visitor stands, slide open. Only a hand
   * shuts them again. The way home leads through no other room. */
  const openRooms=()=>{
    let near:ReturnType<typeof enemyDirection>|null=null;
    for(const at of now.elevation<.5?[goal.altar,camera.position]:[goal.altar]){
      const r=layout.expansionAreas.find(r=>at.x>=r.x1*4-2&&at.x<=r.x2*4+2&&at.z>=r.z1*4-2&&at.z<=r.z2*4+2);
      if(r)for(const leaf of doors.states){
        const {x,z,floor}=leaf.spec;if(floor||leaf.open||x<r.x1*4-2.3||x>r.x2*4+2.3||z<r.z1*4-2.3||z>r.z2*4+2.3)continue;
        leaf.speed=BY_ITSELF;leaf.open=true;const heard=enemyDirection(camera.position,leaf.spec,camera.rotation.y);if(!near||heard.distance<near.distance)near=heard;
      }
    }
    if(near&&near.distance<LEAF_HEARD)cues.push({kind:'mechanism',house:{what:'leaf',distance:near.distance,angle:near.angle}});
  };
  const rise=()=>{
    const omen=risen++&&goal.unlocked?REARMED:OMEN;
    cues.push({kind:'finale',foe:enemies.beginFinale(camera.position,now.elevation,random,omen,goal.altar)});
    cues.push({kind:'bell',beat:'toll',count:omen>=OMEN?3:2});
    night.finaleBegins();works?.finale();openRooms();mirrors.grant(2);ward=tools.bag.grant('ward')>0;run.settle();altar.sync();finds.finaleBegan();search.finale(camera.position);
  };
  /** With every breath of the rite the pursuer goes down on its knees, if it stands in the ring. The third covers the second
   * in which the gate opens and is not told of: the gate itself is heard then. */
  const breathe=(count:1|2|3)=>{
    const boss=enemies.actors[0],knelt=!((boss.wakeIn??0)>0)&&Math.abs(boss.floor)<1&&apart(boss.position,goal.altar)<RITE_RADIUS;
    // One that a flash holds for longer must not be let go early.
    if(knelt&&boss.brain.stunRemaining<KNEEL)enemies.stunActor(boss,KNEEL);
    if(count!==3)cues.push({kind:'breath',count,knelt});
  };
  return {
    inRing,
    /** A ward was found with the last pursuer. */
    get ward(){return ward;},
    /** Seconds until the pursuer moves. */
    get omenLeft(){return enemies.finalKind?Math.max(0,enemies.actors[0]?.wakeIn??0):0;},
    /** It rises once every bead has been found. */
    stepOmen(live:number){grace=Math.max(0,grace-live);if(now.mode!=='gallery'&&!enemies.finalKind&&grace<=0&&complete())rise();},
    /** The unlocking offering starts the rite: eight live seconds in the ring, where the pursuer is slower than a sprint. Once a
     * finale has begun the demand stays, so an offering made in the grace after a capture cannot slip past it; the rite only
     * counts while there is a pursuer. */
    stepRite(dt:number,live:number){
      goal.riteSeconds=now.mode!=='gallery'&&(enemies.finalKind||risen>0)?RITE_SECONDS:0;
      const second=Math.floor(goal.rite),breath=goal.breath;
      goal.update(dt,now.mode==='gallery'?NOWHERE:camera.position,now.elevation,enemies.finalKind?live:0);ground.refresh();
      if(goal.completed)cues.push({kind:'clear'});
      // The ring outlasts the rite until the visitor is through the gate: it needs a second to open, and most would be caught before it.
      if(goal.unlocked&&enemies.finalKind){ring.scale=ringScale(enemies.finalKind,enemies.difficulty.speed);ring.call=goal.riteActive?RITE_CALL:1;enemies.ring=ring;}else enemies.ring=null;
      const active=goal.riteActive;
      if(active!==wasActive)cues.push({kind:'rite',beat:active?'start':'complete'});else if(active&&Math.floor(goal.rite)>second)cues.push({kind:'rite',beat:'tick'});
      wasActive=active;
      if(enemies.finalKind&&goal.breath>breath)breathe(goal.breath as 1|2|3);
    },
    captured(){grace=GRACE;},
    reset(){grace=risen=0;ward=wasActive=false;},
  };
}
export type Finale=ReturnType<typeof createFinale>;
