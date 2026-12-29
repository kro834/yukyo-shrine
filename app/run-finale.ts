import {enemyDirection} from './enemy-direction.ts';
import {RITE_CALL,ringScale,type FinaleKind} from './enemy-traits.ts';
import {collectionReady} from './goal-rules.ts';
import type {Position} from './movement.ts';
import type {Altar} from './run-altar.ts';
import type {Finds} from './run-finds.ts';
import type {Ground} from './run-ground.ts';
import type {RunNight} from './run-night.ts';
import type {RunProgress} from './run-progress.ts';
import {apart,type Moment,type Place} from './run-state.ts';
import type {Tools} from './run-tools.ts';
import {RITE_RADIUS,RITE_SECONDS} from './shrine-goal.ts';
import {dollWaking,type Homeward} from './waking.ts';
/** Seconds in which the last pursuer only stirs: the first time, and whenever it comes back. */
const OMEN=6,REARMED=4;
/** After a capture it stays away for so long: `last` when it was the one that caught him, by the mode of the night. Three of these seconds
 * lie under the words of the capture. `again`: for each further capture in a row; only a nightmare needs it, where whoever has just arrived at
 * the altar has no breath left for the ring. `most`: always shorter than after a capture by anybody else. */
const GRACE={other:12,last:{gallery:0,normal:6,hard:5,nightmare:5},again:{gallery:0,normal:0,hard:0,nightmare:2},most:11} as const;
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
  /** Captures in a row in this last night, and the least that was ever left of the way when one happened: it never grows again. */
  let times=0,left=Infinity,wayHome:((p:Position)=>number)|null=null;
  /** Metres of the way home from a point, measured from where one offers: the altar's own cell is filled by its body. */
  const homeFrom=()=>wayHome??=enemies.pathsTo(dollWaking(goal.altar),0);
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
  /** Whoever rose first comes back for the rest of the night. The number is drawn all the same: two at every rising, as the stream expects. */
  let foe:FinaleKind|null=null;
  const rise=()=>{
    let drawn=0;const again=()=>{const n=random();return foe&&!drawn++?foe==='hatred'?0:.99:n;};
    const omen=risen++&&(goal.unlocked||times)?REARMED:OMEN;
    foe=enemies.beginFinale(camera.position,now.elevation,again,omen,goal.altar,homeFrom());cues.push({kind:'finale',foe});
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
     * counts while there is a pursuer, and its first breath only once that one has taken its first step: whoever fell into the last night
     * beside the altar would else have most of it behind him before anybody came. It waits for what is left of the omen and never longer. A
     * breath already held is not put to the test again. */
    stepRite(dt:number,live:number){
      goal.riteSeconds=now.mode!=='gallery'&&(enemies.finalKind||risen>0)?RITE_SECONDS:0;
      const second=Math.floor(goal.rite),breath=goal.breath,rises=breath===0&&this.omenLeft>0;
      goal.update(dt,now.mode==='gallery'?NOWHERE:camera.position,now.elevation,enemies.finalKind&&!rises?live:0);ground.refresh();
      if(goal.completed)cues.push({kind:'clear'});
      // The ring outlasts the rite until the visitor is through the gate: it needs a second to open, and most would be caught before it.
      if(goal.unlocked&&enemies.finalKind){ring.scale=ringScale(enemies.finalKind,enemies.difficulty.speed);ring.call=goal.riteActive&&inRing()?RITE_CALL:1;enemies.ring=ring;}else enemies.ring=null;
      const active=goal.riteActive;
      if(active!==wasActive)cues.push({kind:'rite',beat:active?'start':'complete'});else if(active&&Math.floor(goal.rite)>second)cues.push({kind:'rite',beat:'tick'});
      wasActive=active;
      if(enemies.finalKind&&goal.breath>breath)breathe(goal.breath as 1|2|3);
    },
    /** `at`: where the last pursuer caught him, null if it was anybody else. What comes back says where he may wake: on the way home. */
    captured(at:(Position&{floor:number})|null=null):Homeward|null{
      if(!at){grace=GRACE.other;return null;}
      times++;grace=Math.min(GRACE.most,GRACE.last[now.mode]+GRACE.again[now.mode]*(times-1));const walk=homeFrom();if(at.floor<1)left=Math.min(left,walk(at));
      return {walk,left,reach:at.floor<1?enemies.pathsTo(at,0):null,times,mode:now.mode};
    },
    reset(){times=0;left=Infinity;foe=null;grace=risen=0;ward=wasActive=false;},
  };
}
export type Finale=ReturnType<typeof createFinale>;
