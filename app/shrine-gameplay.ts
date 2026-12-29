import {EXTRA_ENEMY_PROFILES,FINALE_BALANCE,FINALE_STUN,HUMAN_PACE,RITE_CALL_BEYOND,finaleDistance,finalePhase,finaleSpeed,hatredIntercept,hatredNear,isFinale,stepHatredClock,traitSpeed,type FinaleKind} from './enemy-traits.ts';
import {BEHIND,GRASP,ROSTER,chaseSpeed,lampEyed,loseSightSeconds,DIP,LISTENER_PACE,RIFT_COOLDOWN,RIFT_SHOWN,SIGNAL,STAND,SWEEP_CONE,SWING,WARDEN_PACE,breakStand,earScale,eyeHeight,flashHeights,foldUp,keepGaze,listenerRound,listening,rushFixed,stepGaze,stopSeconds,swingOver,type Stand} from './enemy-rules.ts';
import {STARTLE_TURN,freshManner,heading,leaveStop,mannerArrived,mannerLost,mannerSearching,mannerSeen,mannerSpent,mannerSpotted,mannerStands,mannerTired,mannerWeary,stepManner,traceHop,type Manner,type MannerRules} from './enemy-manner.ts';
import {DIRECTOR,SWEEP_NEAR,type Order} from './encounter-director.ts';
import type {NoiseCause} from './attention.ts';
import {RIFT,riftDestination} from './parallel-threat.ts';
import {movePlayer,BOUNDS,SPRINT_SPEED,RADIUS,type Position,type Obstacle} from './movement.ts';
import type {Cell,DoorSpec} from './shrine-layout.ts';
import {hypot2,nearbyObstacles,pointHits,rayHits,segmentHits,withoutBoxes} from './spatial.ts';
import {DoorIndex} from './door-index.ts';
import type {DoorLeaf} from './door-motion.ts';
import {NavField} from './nav-field.ts';
import {atOnce} from './build-progress.ts';
import {createAreaLookup,AREA_MULTIPLIERS,type AreaColor} from './area-rules.ts';
import {SECOND_DECK,THIRD_DECK,HIGH_STAIRS,highRails,highCaps,deckFurnitureWalls,floorBand} from './vertical-layout.ts';
import {flashHits,lightBlocked} from './flash-visibility.ts';
import type {Hill} from './relief.ts';
import {STAIRS,UPPER_HEIGHT,floorHeightAt,upperPartitions,upperBarriers,stairRails,upperDoors,VOID} from './annex.ts';
import {CROUCH_NEAR,CROUCH_SIGHT,CROUCH_TARGET,STAND_TARGET} from './posture.ts';
import type {Den} from './structures/kinds/azekura.ts';
import {BLIND} from './mover-motion.ts';
import {NOTICE_OFF,SUSPECT_AT,FORGET_AT,litFillRate,darkFillRate,stepAlert,turnToward,type NoticeRules} from './notice.ts';
export function segmentBlocked(a:Position,b:Position,obstacles:Obstacle[]){return segmentHits(obstacles,a.x,a.z,b.x,b.z);}
const doorBox=(d:DoorSpec,half=d.opening?d.opening/2:1.48):Obstacle=>({minX:d.x-(d.alongX?half:.13),maxX:d.x+(d.alongX?half:.13),minZ:d.z-(d.alongX?.13:half),maxZ:d.z+(d.alongX?.13:half)});
export function hotelLeafBounds(d:DoorSpec,progress:number):Obstacle{
 const width=d.opening??1.35,a=progress*Math.PI/2,c=Math.cos(a),s=Math.sin(a),t=-width/2+c*width/2,u=s*width/2,ht=c*width/2+s*.035,hu=s*width/2+c*.035;
 return d.alongX?{minX:d.x+t-ht,maxX:d.x+t+ht,minZ:d.z+u-hu,maxZ:d.z+u+hu}:{minX:d.x+u-hu,maxX:d.x+u+hu,minZ:d.z-t-ht,maxZ:d.z-t+ht};
}
/** Openings per second. The hands ask for another speed for one movement; a leaf at rest has forgotten it. */
const DOOR_SPEED=2;
/** Where the box of an open leaf waits. */
const GONE=1e6;
/** All the ground that a hinged leaf passes over. */
const swept=(d:DoorSpec):Obstacle=>{const all={minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity};for(let i=0;i<=20;i++){const b=hotelLeafBounds(d,i/20);all.minX=Math.min(all.minX,b.minX-.1);all.maxX=Math.max(all.maxX,b.maxX+.1);all.minZ=Math.min(all.minZ,b.minZ-.1);all.maxZ=Math.max(all.maxZ,b.maxZ+.1);}return all;};
export class Doors {
  states:DoorLeaf[];
  frames:Obstacle[];
  private blockerRevision=0;
  private blockerCache=new Map<number,{revision:number;items:Obstacle[]}>();
  private readonly index:DoorIndex;
  /** Leaves not at rest. Setting `open` or `progress` is all it takes to get in here, so nobody has to report a door. */
  private readonly moving:DoorLeaf[]=[];
  constructor(specs:DoorSpec[]){
    this.index=new DoorIndex(specs);
    this.states=specs.map(spec=>{
      let open=false,progress=0;const wake=()=>{if(!this.moving.includes(state))this.moving.push(state);},invalidate=()=>{this.blockerRevision++;};
      const state:DoorLeaf={spec,speed:DOOR_SPEED,
        get open(){return open;},set open(value:boolean){if(value===open)return;open=value;wake();},
        get progress(){return progress;},set progress(value:number){if(value===progress)return;if(spec.opening||(progress<.92)!==(value<.92))invalidate();progress=value;wake();}};
      return state;
    });
    this.frames=this.framesFor(0);
  }
  framesFor(floor=0){return this.states.filter(d=>Math.abs((d.spec.floor??0)-floor)<.5).flatMap(({spec:d})=>[-1,1].map(s=>{const half=d.opening?d.opening/2:1.52,center=(2+half)/2,span=(2-half)/2;return {minX:d.x+(d.alongX?s*center:0)-(d.alongX?span:.19),maxX:d.x+(d.alongX?s*center:0)+(d.alongX?span:.19),minZ:d.z+(d.alongX?0:s*center)-(d.alongX?.19:span),maxZ:d.z+(d.alongX?0:s*center)+(d.alongX?.19:span)};}));}
  blockers(floor=0){const old=this.blockerCache.get(floor);if(old?.revision===this.blockerRevision)return old.items;const items=this.states.filter(d=>(d.spec.opening||d.progress<.92)&&Math.abs((d.spec.floor??0)-floor)<.5).map(d=>d.spec.opening?hotelLeafBounds(d.spec,d.progress):doorBox(d.spec));this.blockerCache.set(floor,{revision:this.blockerRevision,items});return items;}
  /** Changes whenever the answer of `blockers` does. */
  get revision(){return this.blockerRevision;}
  private readonly standing=new Map<number,{revision:number;boxes:Obstacle[];leaves:DoorLeaf[]}>();
  /** The leaves of a storey as one list for as long as the house stands: a box moves with its leaf, and that of an open paper door waits
   * where nobody walks. A new list for every door that slides would have thousands of walls put together and sorted anew. */
  walls(floor=0):Obstacle[]{
    let held=this.standing.get(floor);
    if(!held){
      const leaves=this.states.filter(d=>Math.abs((d.spec.floor??0)-floor)<.5);held={revision:-1,boxes:leaves.map(d=>d.spec.opening?swept(d.spec):doorBox(d.spec)),leaves};this.standing.set(floor,held);
      // Sorted now, while every box fills all the room it will ever need.
      pointHits(held.boxes,0,0,0);
    }
    if(held.revision!==this.blockerRevision){
      held.revision=this.blockerRevision;const {boxes,leaves}=held;
      for(let i=0;i<leaves.length;i++){
        const {spec,progress}=leaves[i],box=boxes[i];if(!spec.opening){const shut=progress<.92,half=spec.alongX?1.48:.13;if(shut!==box.minX<GONE){box.minX=shut?spec.x-half:GONE;box.maxX=shut?spec.x+half:GONE;}continue;}
        const at=hotelLeafBounds(spec,progress);box.minX=at.minX;box.maxX=at.maxX;box.minZ=at.minZ;box.maxZ=at.maxZ;
      }
    }
    return held.boxes;
  }
  nearest(player:Position,yaw:number,walls:Obstacle[],floor=0):DoorLeaf|null{return this.states[this.index.nearest(player.x,player.z,yaw,walls,floor)]??null;}
  interact(player:Position,yaw:number,walls:Obstacle[],floor=0){const d=this.nearest(player,yaw,walls,floor);if(!d)return false;d.speed=DOOR_SPEED;d.open=!d.open;return true;}
  update(dt:number,player:Position,floor=0){
    // Backwards, because a leaf that has come to rest leaves the list. A body in the doorway only matters to a leaf that is closing.
    for(let i=this.moving.length-1;i>=0;i--){
      const d=this.moving[i],normal=d.spec.alongX?Math.abs(player.z-d.spec.z):Math.abs(player.x-d.spec.x),tangent=d.spec.alongX?Math.abs(player.x-d.spec.x):Math.abs(player.z-d.spec.z);
      if(!d.open&&d.progress>.1&&normal<.72&&tangent<1.9&&Math.abs((d.spec.floor??0)-floor)<.5){d.open=true;d.speed=DOOR_SPEED;}
      const target=d.open?1:0;d.progress=Math.max(0,Math.min(1,d.progress+Math.sign(target-d.progress)*Math.min(Math.abs(target-d.progress),dt*d.speed)));
      if(d.progress===target){d.speed=DOOR_SPEED;this.moving.splice(i,1);}
    }
  }
}
export const STUN_SECONDS=9;
/** Places of the map that all searches of one step may look at; a house has three to four thousand. Whoever comes later waits for one of the
 * next steps, in the order of asking. Nobody who hunts ever waits. */
export const WAY_PLACES=10000;
/** Runtime node searches look no farther than this; only one-off setup scans the whole map. */
export const ROUTE_SEARCH=24;
/** Metres from the visitor beyond which somebody of the hotel hurries when sent, in the open and behind a wall: nobody ever sees them do it. */
const UNSEEN=40,BEHIND_WALL=22;
/** Whoever walks so long and so far without leaving a spot of `metres` hangs on a corner, and takes the middle of so many cells to
 * get off it. Seconds alone would turn the slow people of the hotel back before they are clear of the spot, the way alone a
 * final pursuer that rushes against a leaf still opening. */
const SNAG={seconds:1.5,walked:3,metres:.8,cells:3} as const;
/** At its stop, or held up right before one where nobody can stand: the shut gate fills the very middle of the altar room, and whoever was
 * sent there walked against it for the rest of the night. */
const arrives=(e:Enemy,stop:Position,walls:Obstacle[])=>{const d=hypot2(e.position.x-stop.x,e.position.z-stop.z);return d<.45||d<1.1&&(e.pin?.since??0)>=SNAG.seconds/2&&pointHits(walls,stop.x,stop.z,RADIUS);};
/** Sleepers wake to running or a bell within this distance; a toll never wakes one near or in view of the visitor. */
export const WAKE_TURN_SECONDS=1,WAKE_HEAR=10,WAKE_CONTACT=1,TOLL_WAKE_DISTANCE=20,HUNT_RADIUS=12;
/** With a `budget` only so many masks walk toward noise at once; without one every mask in earshot answers. */
/** So many metres out of the visitor's way the last pursuer rises. */
const OFF_WAY=32;
/** Of the places near him those that are no part of his way home and no short cut to it: whoever goes there and home from there has made a
 * detour. In a corner of the house there may be none far enough: then the quarter with the longest one. */
function offTheWay(places:Position[],own:number,left:(p:Position)=>number,reach:(p:Position)=>number):Position[]{
 const known=places.map(p=>({p,d:reach(p)+left(p)-own})).filter(v=>v.d<Infinity).sort((a,b)=>b.d-a.d),far=known.filter(v=>v.d>=OFF_WAY);
 return (far.length?far:known.slice(0,Math.ceil(known.length/4))).map(v=>v.p);
}
export type HearOptions={/** Metres within which nobody answers. */least?:number;radius?:(e:Enemy,rawHearing:number)=>number;scale?:number;limit?:number;search?:(e:Enemy,distance:number)=>number;branches?:number;sameFloor?:boolean;budget?:number;cause?:NoiseCause};
export const LOSE_SIGHT_SECONDS=.65;
/** Writes a point into the one already held: a chase renews its memory sixty times a second. */
const placed=(into:Position|null|undefined,p:Position):Position=>{if(!into)return {x:p.x,z:p.z};into.x=p.x;into.z=p.z;return into;};
export class EnemyBrain {
  mode:'patrol'|'chase'|'stunned'='patrol';
  stunRemaining=0;lostFor=0;reacquireDelay=0;lastSeen:Position|null=null;
  stun(seconds=STUN_SECONDS){this.stunRemaining=seconds;this.mode='stunned';this.lastSeen=null;this.lostFor=0;}
  update(dt:number,seesPlayer:boolean,player:Position,loseAfter=LOSE_SIGHT_SECONDS){
    if(this.stunRemaining>0){
      this.stunRemaining=Math.max(0,this.stunRemaining-dt);
      if(this.stunRemaining>1e-6){this.mode='stunned';return;}
      this.stunRemaining=0;this.mode='patrol';this.reacquireDelay=1.5;return;
    }
    this.reacquireDelay=Math.max(0,this.reacquireDelay-dt);
    if(seesPlayer&&this.reacquireDelay===0){this.mode='chase';this.lostFor=0;this.lastSeen=placed(this.lastSeen,player);}
    else if(this.mode==='chase'){
      this.lostFor+=dt;
      if(this.lostFor>=loseAfter){this.mode='patrol';this.lastSeen=null;this.reacquireDelay=.3;this.lostFor=0;}
    }
  }
}
export const ENEMY_PROFILES={...EXTRA_ENEMY_PROFILES,normal:{sight:25,nearSight:4,cone:.05,chase:8.1,patrol:3.5,hearing:88},danger:{sight:56,nearSight:7,cone:-.3,chase:9.1,patrol:4,hearing:150},listener:{sight:16,nearSight:2.5,cone:.2,chase:7.7,patrol:2.9,hearing:145},watcher:{sight:44,nearSight:3.8,cone:.6,chase:7.9,patrol:2.5,hearing:72},stalker:{sight:22,nearSight:4.8,cone:-.15,chase:8.95,patrol:3.8,hearing:65}};
export type EnemyKind=keyof typeof ENEMY_PROFILES;
type PatrolTarget={id:string;point:Position;floor:number;visits:number;lastVisited?:number};
export type Enemy={/** What it last walked toward, and when by `patrolClock`. */heard?:NoiseCause|null;heardAt?:number;manner?:Manner|null;order?:{stop:string;pace:number;arrived:boolean}|null;leash?:{home:Position;metres:number}|null;/** When it last sensed the visitor while hunting, by `patrolClock`; since when it goes after mere noise. */sensedAt?:number;followsSince?:number;/** Seconds since hatred last had the visitor near. */unseenFor?:number;/** Where it last got on, and for how long and how far it has walked since without leaving that spot. */pin?:{x:number;z:number;since:number;walked:number}|null;/** Its route is walked to the end, even if its goal comes into line. */detour?:boolean;alert?:number;alertSource?:'dark'|'lit';suspect?:Position|null;hunting?:number;dormant?:boolean;wakeIn?:number;wakeTurn?:number;riftWindup?:number;/** Where its eyes are beside the body, + to its own left. */gaze?:number;/** It stands for a reason of its own. */stand?:Stand|null;/** When 遠見の厨子 last began to stand and call, by `patrolClock`. */stoodAt?:number;/** Seconds into the dip of 狐面の影, or -1. */dip?:number;/** How often it has changed sides. */swings?:number;/** The line a rush cannot leave any more. */rushYaw?:number|null;/** It last saw the visitor crouched. */seenLow?:boolean;traitTime:number;flankPoint:Position|null;id:number;kind:EnemyKind;position:Position;home:Position;homeFloor:number;searchBranches:number;facing:number;brain:EnemyBrain;waypoint:Position|null;planIn:number;step:number;route:Position[];investigate:Position|null;searchTime:number;lastNode:string|null;visits:Map<string,number>;doorWait:number;floor:number;destinationFloor:number;lastSeenFloor:number;patrol:PatrolTarget|null};
type Transit={minX:number;maxX:number;minZ:number;maxZ:number;/** The very box the walls hold for it. */footprint:Obstacle;low:number;high:number};
const TRANSITS:readonly Transit[]=[...STAIRS.map(s=>({...s,footprint:s,low:0,high:4.8})),...HIGH_STAIRS.map(s=>({...s,footprint:s,low:4.8,high:9.6}))];
const onRamp=(s:Transit,p:Position)=>p.x>=s.minX&&p.x<=s.maxX&&p.z>=s.minZ&&p.z<=s.maxZ;
/** The flight whose surface lies under a point at this height. */
function rampAt(p:Position,height:number):Transit|undefined{
 for(const s of TRANSITS)if(onRamp(s,p)&&Math.abs(height-(s.low+(p.z-s.minZ)/(s.maxZ-s.minZ)*(s.high-s.low)))<.05)return s;
}
function flightOf(p:Position,floor:number):Transit|undefined{for(const s of TRANSITS)if(floor>s.low+1e-6&&floor<s.high-1e-6&&onRamp(s,p))return s;}
/** Where to for a body whose storey is reached but whose feet still stand in the end of the flight it came by: a step straight on. Otherwise its
 * own z. To everybody on the storey the flight is a wall, and a body inside of a wall finds neither a way nor a step. */
function clearOfFlight(p:Position,floor:number):number{
 for(const s of TRANSITS)if(p.x>s.minX&&p.x<s.maxX){if(floor===s.low&&p.z>s.minZ-RADIUS&&p.z<s.minZ+.1)return s.minZ-1;if(floor===s.high&&p.z<s.maxZ+RADIUS&&p.z>s.maxZ-.1)return s.maxZ+1;}
 return p.z;
}
/** The nearest flight that leads up from, or down from, this storey. */
function flightFrom(p:Position,floor:number,ascending:boolean):Transit|undefined{
 let best:Transit|undefined,least=Infinity;
 for(const s of TRANSITS)if((ascending?s.low:s.high)===floor){const d=hypot2((s.minX+s.maxX)/2-p.x,(ascending?s.minZ:s.maxZ)-p.z);if(d<least){best=s;least=d;}}
 return best;
}
/** Where a body of this size may not stand; on a flight of stairs the flight itself is no wall. */
function bodyBlocked(walls:Obstacle[],x:number,z:number,climbing:boolean){
 if(!pointHits(walls,x,z,RADIUS))return false;
 if(!climbing)return true;
 const near=nearbyObstacles(walls,x-RADIUS,z-RADIUS,x+RADIUS,z+RADIUS);
 for(let i=0;i<near.length;i++){
  const o=near[i];if(x>o.minX-RADIUS&&x<o.maxX+RADIUS&&z>o.minZ-RADIUS&&z<o.maxZ+RADIUS&&!STAIRS.includes(o)&&!HIGH_STAIRS.includes(o))return true;
 }
 return false;
}
/** `movePlayer` with yaw 0, written into the point itself. A dozen masks take this step sixty times a second, and
 * every point, closure and list left behind is paid for in one long pause later. */
export function advance(p:Position,x:number,z:number,delta:number,walls:Obstacle[],climbing=false){
 const magnitude=Math.max(1,hypot2(x,z)),distance=SPRINT_SPEED*Math.max(0,Math.min(delta,.05)),dx=x/magnitude*distance,dz=z/magnitude*distance,steps=Math.max(1,Math.ceil(hypot2(dx,dz)/(RADIUS*.45)));
 for(let i=0;i<steps;i++){
  const px=Math.max(BOUNDS.minX+RADIUS,Math.min(BOUNDS.maxX-RADIUS,p.x+dx/steps));if(!Object.is(px,p.x)&&!bodyBlocked(walls,px,p.z,climbing))p.x=px;
  const pz=Math.max(BOUNDS.minZ+RADIUS,Math.min(BOUNDS.maxZ-RADIUS,p.z+dz/steps));if(!Object.is(pz,p.z)&&!bodyBlocked(walls,p.x,pz,climbing))p.z=pz;
 }
}
const NO_WALLS:Obstacle[]=[];
const FLIGHTS:readonly Obstacle[]=[...STAIRS,...HIGH_STAIRS];
/** A rift opens within 26 m of what the mask remembers: walls farther away need not be asked. */
const RIFT_ROOM=27;
/** One storey of the navigation graph in whole numbers, beside the text-keyed maps that rides, omens and tests read. */
class Storey{
 readonly field:NavField;readonly points:readonly Position[];
 /** Neighbours of node i are next[first[i]] … next[first[i+1]-1], in the order of the graph. */private readonly first:Int32Array;private readonly next:Int32Array;/** For every such step whether a machine bars it: 0 not asked yet, 1 free, 2 barred. It holds for `asked`. */private readonly bars:Uint8Array;private asked:Obstacle[]|null=null;
 /** Nodes that the last way took to find. */spent=0;
 /** The gated passage of every node, −1 for none, and which passages are shut. */private readonly passage:Int16Array;private shut=new Uint8Array(0);private readonly self:Int32Array;private readonly from:Int32Array;private readonly queue:Int32Array;private readonly probe={x:0,z:0};
 constructor(readonly nodes:ReadonlyMap<string,Position>,graph:ReadonlyMap<string,readonly string[]>,private readonly walls:Obstacle[]){
  this.field=new NavField(nodes,graph);this.points=[...nodes.values()];const n=this.points.length;
  const links=this.field.keys.map(k=>(graph.get(k)??[]).map(to=>this.field.indexOf(to)).filter(i=>i>=0));
  this.first=new Int32Array(n+1);links.forEach((to,i)=>{this.first[i+1]=this.first[i]+to.length;});this.next=Int32Array.from(links.flat());this.bars=new Uint8Array(this.next.length);
  this.passage=new Int16Array(n).fill(-1);this.self=Int32Array.from({length:n},(_,i)=>i);this.from=new Int32Array(n);this.queue=new Int32Array(n);
 }
 setPassages(list:readonly (readonly string[])[]){this.passage.fill(-1);list.forEach((cells,p)=>{for(const k of cells){const i=this.field.indexOf(k);if(i>=0)this.passage[i]=p;}});this.shut=new Uint8Array(list.length);}
 shutPassage(p:number,shut:boolean){this.shut[p]=shut?1:0;}
 /** The passage in which a point lies, −1 for none. */
 passageAt(p:Position){const i=this.inCell(Math.round(p.x/4),Math.round(p.z/4));return i<0?-1:this.passage[i];}
 /** Whether the step from one node to the next leads into a passage that is shut to whoever comes from outside. */
 closed(from:number,to:number){const p=this.passage[to];return p>=0&&this.shut[p]>0&&p!==this.passage[from];}
 /** Reading a field that holds each node's own number answers which node stands in a cell. */
 private inCell(x:number,z:number){this.probe.x=x*4;this.probe.z=z*4;const i=this.field.at(this.self,this.probe);return i===Infinity?-1:i;}
 /** The nearest node in clear line of `p`, −1 for none. With a `within` radius of up to 8 m only the surrounding
  * 5×5 cells are searched: a whole-map scan behind an enclosed point must never run per frame. */
 nearest(p:Position,within=Infinity,machines=NO_WALLS):number{
  const cx=Math.round(p.x/4),cz=Math.round(p.z/4),{points}=this;let best=-1,least=within;
  for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){const i=this.inCell(cx+dx,cz+dz);if(i<0)continue;const d=this.reach(p,i,least,machines);if(d<least){best=i;least=d;}}
  if(best<0&&within>8)for(let i=0;i<points.length;i++){const d=this.reach(p,i,least,machines);if(d<least){best=i;least=d;}}
  return best;
 }
 /** Metres to a node in clear line; `most` and more is as good as never. */
 private reach(p:Position,i:number,most:number,machines:Obstacle[]){const q=this.points[i],d=hypot2(q.x-p.x,q.z-p.z);return d<most&&!segmentHits(this.walls,p.x,p.z,q.x,q.z)&&!segmentHits(machines,p.x,p.z,q.x,q.z)?d:Infinity;}
 private barred(edge:number,at:number,to:number,machines:Obstacle[]){
  const known=this.bars[edge];if(known)return known>1;const p=this.points[at],q=this.points[to],bars=segmentHits(machines,p.x,p.z,q.x,q.z);this.bars[edge]=bars?2:1;return bars;
 }
 /** The nearest node farther than `beyond` metres, walls or not. */
 beside(p:Position,beyond:number,within=Infinity):Position|null{
  // Whatever lies outside of the cells around is at least ten metres away.
  const cx=Math.round(p.x/4),cz=Math.round(p.z/4),{points}=this;let best=-1,least=within;
  for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){const i=this.inCell(cx+dx,cz+dz);if(i<0)continue;const q=points[i],d=hypot2(q.x-p.x,q.z-p.z);if(d>beyond&&(d<least||d===least&&i<best)){best=i;least=d;}}
  if(best<0||least>=10)for(let i=0;i<points.length;i++){const q=points[i],d=hypot2(q.x-p.x,q.z-p.z);if(d>beyond&&(d<least||d===least&&i<best)){best=i;least=d;}}
  return best<0?null:points[best];
 }
 /** A shut passage holds back whoever only wants to pass: it is entered only by a way that ends in it.
  * `centred`: by way of the node beside it in any case, never straight past a corner. */
 route(start:Position,target:Position,within=Infinity,machines=NO_WALLS,centred=false):Position[]{
  const {points,first:edge,next,from,queue,passage}=this,a=this.nearest(start,within,machines),b=a<0?-1:this.nearest(target,within,machines);this.spent=0;if(b<0)return [];
  from.fill(-1);from[a]=a;queue[0]=a;let head=0;const goal=passage[b],asks=machines.length>0;if(asks&&this.asked!==machines){this.asked=machines;this.bars.fill(0);}
  for(let tail=1;head<tail&&from[b]<0;head++){const at=queue[head];for(let i=edge[at],end=edge[at+1];i<end;i++){const to=next[i];if(from[to]<0&&(passage[to]===goal||!this.closed(at,to))&&!(asks&&this.barred(i,at,to,machines))){from[to]=at;queue[tail++]=to;}}}
  this.spent=head;if(from[b]<0)return [];
  const way:Position[]=[];for(let k=b;k!==a;k=from[k])way.push(points[k]);way.reverse();
  const first=way[0],on=points[a];if(hypot2(on.x-start.x,on.z-start.z)>.3&&(centred||!first||segmentHits(this.walls,start.x,start.z,first.x,first.z)||segmentHits(machines,start.x,start.z,first.x,first.z)))way.unshift(on);
  return way;
 }
}
/** movePlayer caps each delta at .05. Small spatial steps preserve a boss's
 * authored speed while checking the same radius-expanded collision every time.
 * The callback updates ramp height and capture at each actual travelled point.
 */
export function moveFinaleToward(position:Position,target:Position,speed:number,dt:number,obstacles:Obstacle[],onStep?:(point:Position)=>boolean){
 const dx=target.x-position.x,dz=target.z-position.z,length=hypot2(dx,dz);
 if(length<1e-9||speed<=0||dt<=0)return position;
 const distance=Math.min(length,speed*dt),steps=Math.max(1,Math.ceil(distance/(RADIUS*.4))),step=distance/steps;
 let next=position;
 for(let i=0;i<steps;i++){
  const moved=movePlayer(next,dx/length,dz/length,0,true,step/SPRINT_SPEED,obstacles);
  if(moved.x===next.x&&moved.z===next.z)break;
  next=moved;if(onStep?.(next))break;
 }
 return next;
}
/** `hold`: seconds an ordinary mask stands before a shut door, when a bolt makes it longer than usual. */
export function openPursuedDoor(doors:Doors,e:Enemy,walls:Obstacle[],dt:number,hold?:number|null){
  if(mannerStands(e.manner)||e.stand){e.doorWait=0;return false;}
  const d=(e.brain.mode==='chase'||e.investigate||e.patrol)&&e.brain.mode!=='stunned'?doors.nearest(e.position,e.facing+Math.PI,walls,floorBand(e.floor)):null;
  const close=d&&!d.open&&hypot2(d.spec.x-e.position.x,d.spec.z-e.position.z)<1.65;
  e.doorWait=close?e.doorWait+dt:0;
  const delay=isFinale(e.kind)?FINALE_BALANCE[e.kind].doorDelay:hold??(e.brain.mode==='chase'||e.investigate?.8:1.5);
  if(close&&e.doorWait>delay){d.speed=DOOR_SPEED;d.open=true;e.doorWait=0;if(isFinale(e.kind)){e.planIn=0;e.route=[];e.waypoint=null;}return true;}return false;
}
/** Suspicion: it stands and turns to where it last sensed the visitor. The point follows only while something is really
 * sensed (`sensed`), so a hidden visitor is never tracked. False when it has nothing to turn to. */
function regard(e:Enemy,sensed:Position|null,dt:number){
 if(sensed)e.suspect=placed(e.suspect,sensed);if(!e.suspect)return false;
 const before=e.facing;e.facing=turnToward(before,Math.atan2(e.suspect.x-e.position.x,e.suspect.z-e.position.z),dt);keepGaze(e,e.facing-before);return true;
}
/** Whoever is after the visitor and close behind sees his feet below a blind and the slats swing. */
export const looksPast=(e:Enemy,distance:number)=>e.brain.mode==='chase'&&distance<=BLIND.near;
/** After the visitor on this storey, for whatever reason: pursuers and the bell's hunters are never held back by a budget,
 * but they fill its places. Else a chase would still draw a crowd with every step of the flight. */
const engaged=(e:Enemy,floor:number)=>!e.dormant&&Math.abs(floorBand(e.floor)-floor)<=.3&&(e.brain.mode==='chase'||e.brain.mode==='patrol'&&!!e.investigate);
/** A guard leaves its post for nothing that lies beyond its leash; only the bell's hunters are sent past it. */
const onLeash=(e:Enemy,p:Position)=>!e.leash||hypot2(p.x-e.leash.home.x,p.z-e.leash.home.z)<=e.leash.metres;
/** A noise is judged by the storey it is on. */
const storeyFloor=(floor:number)=>floor>7.2?9.6:floor>2.4?UPPER_HEIGHT:0;
/** A leap from a stage: `wait` seconds at the edge, then `seconds` under way. `clock` runs from the first moment. */
export type Flight={from:Position;to:Position;wait:number;seconds:number;clock:number};
/** One storey as legs know it: where somebody can stand, and which steps lead on from there. */
export type Ways={nodes:Map<string,Position>;graph:Map<string,string[]>;walls:Obstacle[]};
const FOUR=[[1,0],[-1,0],[0,1],[0,-1]] as const,WAYS_AT_A_TIME=500;
function* raiseStorey(cells:Iterable<{x:number;z:number}>,walls:Obstacle[]):Generator<void,Ways>{
  const nodes=new Map<string,Position>(),graph=new Map<string,string[]>();let done=0;
  // The first question sorts the walls into bins: asked apart, it does not lengthen the next step.
  pointHits(walls,0,0,0);yield;
  for(const c of cells){const p={x:c.x*4,z:c.z*4};if(!pointHits(walls,p.x,p.z,RADIUS))nodes.set(c.x+','+c.z,p);if(++done%WAYS_AT_A_TIME===0)yield;}
  for(const [key,p] of nodes){
    const on:string[]=[];for(const [dx,dz] of FOUR){const k=(p.x/4+dx)+','+(p.z/4+dz),q=nodes.get(k);if(q&&!segmentBlocked(p,q,walls))on.push(k);}
    graph.set(key,on);if(++done%WAYS_AT_A_TIME===0)yield;
  }
  return {nodes,graph,walls};
}
/** The two upper storeys are the same in every world: found once, for as long as the page lives. */
let aloft:readonly [Ways,Ways]|undefined;
function* raiseDecks():Generator<void,readonly [Ways,Ways]>{
  if(aloft)return aloft;
  const second=[...SECOND_DECK.walls,...deckFurnitureWalls(4.8),...highRails,...upperPartitions,...upperBarriers,...stairRails,...new Doors(upperDoors).framesFor(UPPER_HEIGHT)],third=[...THIRD_DECK.walls,...deckFurnitureWalls(9.6),...highRails,...highCaps];
  const beside=(stairs:readonly Obstacle[])=>({x,z}:{x:number;z:number})=>!stairs.some(s=>x*4>=s.minX&&x*4<=s.maxX&&z*4>=s.minZ&&z*4<=s.maxZ),annex:{x:number;z:number}[]=[];
  for(let x=12;x<=23;x++)for(let z=0;z<=8;z++)annex.push({x,z});
  return aloft=[yield* raiseStorey([...annex.filter(beside([...STAIRS,VOID])),...SECOND_DECK.cells.filter(beside(HIGH_STAIRS))],second),yield* raiseStorey(THIRD_DECK.cells.filter(beside(HIGH_STAIRS)),third)];
}
/** Everything the masks have to know about the ways of a house, ground storey first. Every `yield` lets the browser draw a frame. */
export function* raiseWays(cells:readonly Cell[],walls:Obstacle[]):Generator<void,readonly [Ways,Ways,Ways]>{return [yield* raiseStorey(cells,walls),...yield* raiseDecks()];}
export class Enemies {
  /** Factor on the pace of a mask about to go towards (dx,dz) at `speed`: slopes and low floors. */
  paceAt?:(at:Position,dx:number,dz:number,speed:number)=>number;
  readonly rifts=new Map<number,{cooldown:number;windup:number;serial:number}>();
  nodes:Map<string,Position>;
  graph:Map<string,string[]>;
  actors:Enemy[];
  difficulty={enemies:true,sense:1,speed:1,search:1};
  patrolClock=0;finalKind:FinaleKind|null=null;private regularActors:Enemy[]|null=null;
  readonly patrolOwners=new Map<string,number>();
  /** What the present division of the rounds was made for: number of stops, then id, storey and home of every mask. */
  private readonly ownedFor:number[]=[];
  private squadCooldown=0;
  /** Who waits for a way, and to where; first come, first served. `step`: when it last asked. */
  private readonly asking:{e:Enemy;goal:Position;upstairs:number;machines:Obstacle[];step:number;since:number}[]=[];private steps=0;
  /** Places that may be looked at in one step, and the longest that anybody has waited in this night, in seconds. */
  wayPlaces=WAY_PLACES;longestWait=0;/** Places looked at in this step. */looked=0;
  private finaleObservation:{point:Position;floor:number;velocity:Position}|null=null;
  patrolTargets:PatrolTarget[]=[];
  humanMotion=false;
  /** A crouched visitor is seen over a shorter range by ordinary enemies. */
  playerCrouching=false;
  /** 0…1: how well the visitor's light shows them. Scales sight, never touch. */
  playerExposure=1;
  /** What the ground hides on a slope, asked after the walls and only between two bodies on the ground storey. */
  hill:Hill|null=null;
  /** The low place under the store: who is seen in there, who may go in, and where they look for him. */
  den:Den|null=null;
  /** Where to run while the place of the visitor is behind a gate (`StructureRuntime.standIn`). */
  standIn:((p:Position)=>Position|null)|null=null;
  /** The ground floor without the bars that only stop a body of full height: for every eye, and for the legs of those that crawl anyway. */
  lowWalls:Obstacle[]|null=null;
  /** The leaves of moon doors and bell gates, which are among the walls as well: a mask without an errand may still walk up to one and push. */
  leaves:Obstacle[]=NO_WALLS;
  /** Hanging blinds: for eyes only, and none for a mask that is already close behind him. */
  veils:Obstacle[]=NO_WALLS;
  /** Where a round leads instead of to a cell that a bell can shut off: the bank before it, null for every other cell. */
  aside:((p:Position)=>Position|null)|null=null;
  /** null = a chase without shape, as the class alone has always run it. */
  manner:MannerRules|null=null;
  /** Graded noticing; NOTICE_OFF keeps the historical sees-then-chases rule. */
  notice:NoticeRules=NOTICE_OFF;playerMoving=false;playerRunning=false;
  /** Night and omen modifiers applied outside `difficulty` (tests compare that object). */
  modifiers={blueBalance:0,sense:1,hearing:1};
  readonly dormantIds=new Set<number>();
  /** Masks on their way through the air, or about to jump: see `carry`. */
  readonly flights=new Map<number,Flight>();
  /** Metres that a mask in the air is above the ground it passes over. */
  aloft?:(e:Enemy)=>number;
  /** While the gate rite runs, the final pursuer slows inside the altar ring. */
  ring:{center:Position;radius:number;scale:number;call?:number}|null=null;
  private walls:Obstacle[];
  /** Positions this class made itself and may therefore write into; one handed in from outside is copied first. */
  private readonly bodies=new WeakSet<Position>();
  private readonly aim={x:0,z:0};
  private mechanismSource:Obstacle[]|null=null;
  private mechanismWalls:Obstacle[]=[];private mechanismSmall:Obstacle[]=[];
  /** `small`: the same list without the gates that only stop a body of full height. */
  setMechanismBlockers(items:Obstacle[],small=items){
    if(items===this.mechanismSource)return;this.mechanismSource=items;
    const wide=(o:Obstacle)=>({...o,minX:o.minX-RADIUS,maxX:o.maxX+RADIUS,minZ:o.minZ-RADIUS,maxZ:o.maxZ+RADIUS});
    this.mechanismWalls=items.map(wide);this.mechanismSmall=small===items?this.mechanismWalls:small.map(wide);
  }
  /** Passages the bell opens and shuts, by their cells. A shut one is left out of every way that only leads through it; whoever
   * stands inside walks out, and whoever is sent there may enter. */
  setPassages(list:readonly (readonly string[])[]){this.storeys[0].setPassages(list);}
  shutPassages(shut:(passage:number)=>boolean,count:number){
    for(let p=0;p<count;p++)this.storeys[0].shutPassage(p,shut(p));
    for(const e of this.actors)if(e.route.length&&floorBand(e.floor)===0){e.route=[];e.planIn=Math.min(e.planIn,.03*e.id);}
  }
  /** The passage in which a mask's way ends, −1 for none. Close to its goal it has no route any more, and the errand answers. */
  boundFor(e:Enemy){
    if(floorBand(e.floor)!==0||e.destinationFloor!==0)return -1;
    const ground=this.storeys[0],end=e.route.length?ground.passageAt(e.route[e.route.length-1]):-1;if(end>=0)return end;
    const errand=e.brain.mode==='chase'?e.brain.lastSeen:e.investigate??e.patrol?.point;return errand?ground.passageAt(errand):-1;
  }
  /** Whether a blind hangs between a mask and the visitor; eyes at these heights. */
  private veiled(e:Enemy,eye:number,player:Position,body:number,distance:number){return this.veils.length>0&&!looksPast(e,distance)&&rayHits(this.veils,e.position.x,eye,e.position.z,player.x,body,player.z);}
  private areaAt:(p:Position,floor?:number)=>AreaColor;
  private readonly areas=new Map<number,AreaColor>();
  private deepened={at:0,value:AREA_MULTIPLIERS.blue};
  /** Blue areas lose their safety as the night deepens; red areas never change. */
  private balanceAt(p:Position,floor=0){
    // The lookup itself spells a cell out as text, and every mask asks in every step.
    let area:AreaColor|undefined='blue';if(floor<=2.4){const key=(Math.round(p.x/4)+512)*1024+Math.round(p.z/4)+512;area=this.areas.get(key);if(!area)this.areas.set(key,area=this.areaAt(p,floor));}
    const t=this.modifiers.blueBalance;if(area==='red'||t<=0)return AREA_MULTIPLIERS[area];
    if(this.deepened.at!==t){const v=.4+.6*Math.min(1,t);this.deepened={at:t,value:{sense:v,speed:v,search:v}};}
    return this.deepened.value;
  }
  private readonly storeys:readonly [Storey,Storey,Storey];
  /** Ground, upper or third storey by a floor height; `true` means upstairs, as callers have always been able to say. */
  private storey(floor:boolean|number){return this.storeys[typeof floor==='number'&&floor>9?2:floor?1:0];}
  private graphOf(floor:number){return floor>9?this.thirdGraph:floor?this.upperGraph:this.graph;}
  /** Machines stand on the ground floor only. */
  private machines(floor:boolean|number){return floor?NO_WALLS:this.mechanismWalls;}
  nodesNear(point:Position,floor:number,radius:number){return this.storey(floorBand(floor)).points.filter(p=>hypot2(p.x-point.x,p.z-point.z)<=radius);}
  private thirdWalls:Obstacle[];
  private thirdNodes:Map<string,Position>;
  private thirdGraph:Map<string,string[]>;
  private upperWalls:Obstacle[];
  private upperNodes:Map<string,Position>;
  private upperGraph:Map<string,string[]>;
  /** `barred`: where nobody lives and no round leads. `ways`: what `raiseWays` found for these cells and walls, for whoever took his time. */
  constructor(cells:Cell[],walls:Obstacle[],roster?:readonly EnemyKind[],private readonly barred:(p:Position)=>boolean=()=>false,ways=atOnce(raiseWays(cells,walls))){
    const [ground,upper,third]=ways;this.nodes=ground.nodes;this.graph=ground.graph;this.walls=walls;
    this.upperNodes=upper.nodes;this.upperGraph=upper.graph;this.upperWalls=upper.walls;this.thirdNodes=third.nodes;this.thirdGraph=third.graph;this.thirdWalls=third.walls;
    this.areaAt=createAreaLookup(cells);
    this.storeys=[new Storey(this.nodes,this.graph,this.walls),new Storey(this.upperNodes,this.upperGraph,this.upperWalls),new Storey(this.thirdNodes,this.thirdGraph,this.thirdWalls)];this.fields=this.storeys.map(s=>[new Int32Array(s.points.length),new Int32Array(s.points.length)]);
    const homes=[...this.nodes.values()].filter(n=>!barred(n)),upperHomes=[...this.upperNodes.values()],thirdHomes=[...this.thirdNodes.values()];
    this.actors=[{x:0,z:-64},{x:-44,z:-44},{x:44,z:-80},{x:44,z:148},{x:132,z:172},{x:128,z:-116},{x:-144,z:-100},{x:-52,z:76},{x:-120,z:100},{x:100,z:-36},{x:-28,z:124},{x:92,z:148}].map((p,id)=>{const homeFloor=id===3||id===10?4.8:id===7||id===11?9.6:0,home=(homeFloor>9?thirdHomes:homeFloor?upperHomes:homes).reduce((a,b)=>hypot2(a.x-p.x,a.z-p.z)<hypot2(b.x-p.x,b.z-p.z)?a:b);return {traitTime:0,flankPoint:null,id,kind:roster?.length?roster[id%roster.length]:ROSTER[id],home:{...home},homeFloor,searchBranches:0,position:{...home},facing:0,brain:new EnemyBrain(),waypoint:null,planIn:0,step:0,route:[],investigate:null,searchTime:0,lastNode:null,visits:new Map<string,number>(),doorWait:0,floor:homeFloor,destinationFloor:homeFloor,lastSeenFloor:homeFloor,patrol:null,
     // Every field from the beginning: if each mask gained them one by one, in its own order, no compiled step would last.
     heard:undefined,heardAt:undefined,manner:undefined,order:undefined,leash:undefined,sensedAt:undefined,followsSince:undefined,unseenFor:undefined,pin:undefined,detour:undefined,alert:undefined,alertSource:undefined,suspect:undefined,hunting:undefined,dormant:undefined,wakeIn:undefined,wakeTurn:undefined,riftWindup:undefined,gaze:undefined,stand:undefined,stoodAt:undefined,dip:undefined,swings:undefined,rushYaw:undefined,seenLow:undefined};});
  }
  addPatrolTargets(points:{id:string;position:Position;floor:number}[]){
    if(!this.patrolTargets.length){
      const sectors=new Map<string,{point:Position;floor:number;distance:number}>();
      for(const [nodes,floor] of [[this.nodes,0],[this.upperNodes,UPPER_HEIGHT],[this.thirdNodes,9.6]] as const)for(const p of nodes.values()){
        // A part of the house that consists of such a bridge alone keeps its stop: everything drawn after the rounds counts them.
        const bank=floor?null:this.aside?.(p)??null;if(!floor&&(bank?this.barred(bank):this.barred(p)))continue;
        const x=Math.floor(p.x/24),z=Math.floor(p.z/24),id=floor+':'+x+','+z,distance=hypot2(p.x-x*24-12,p.z-z*24-12)+(bank?1000:0);
        if(!sectors.has(id)||distance<sectors.get(id)!.distance)sectors.set(id,{point:bank??p,floor,distance});
      }
      for(const [id,t] of sectors)this.patrolTargets.push({id,point:t.point,floor:t.floor,visits:0,lastVisited:0});
    }
    for(const p of points){const nearest=this.closest(p.position,p.floor);if(nearest&&!this.patrolTargets.some(t=>t.id===p.id))this.patrolTargets.push({id:p.id,point:nearest.point,floor:p.floor,visits:0,lastVisited:0});}
  }
  private readonly fields:readonly (readonly [Int32Array,Int32Array])[];
  /** Metres of path from a point to every node of its storey, written into a field that the next question overwrites. */
  private distancesFrom(point:Position,floor:number,which:0|1=0){
    const at=floor>9?2:floor>1?1:0,storey=this.storeys[at],start=storey.nearest(point,Infinity,this.machines(at));
    return storey.field.distances(start<0?'':storey.field.keys[start],this.fields[at][which]);
  }
  /** The same as a question that may be kept, for whoever plans another mask's walk: metres of path between `point` and
   * there, Infinity where no way leads. One flood of the storey, then a glance per answer. */
  pathsTo(point:Position,floor=0):(p:Position)=>number{
    const band=floorBand(floor),storey=this.storey(band),metres=this.distancesFrom(point,band).slice();
    // A body in a doorway or a corner can round to a cell without a node; the one it could step to answers for it.
    return p=>{const d=storey.field.at(metres,p);if(d<Infinity)return d;const i=storey.nearest(p,6,this.machines(band));return i<0||metres[i]<0?Infinity:metres[i];};
  }
  private walkTo(e:Enemy,t:PatrolTarget){e.patrol=t;e.destinationFloor=t.floor;if(e.route.length)e.route=[];e.waypoint=null;e.planIn=0;}
  /** The director's word outranks a mask's own round until it has arrived. */
  command(o:Order){
    const e=this.actors.find(a=>a.id===o.mask);if(!e||isFinale(e.kind))return;
    const stop=o.stop===null?undefined:this.patrolTargets.find(t=>t.id===o.stop);
    if(!stop){if(e.order&&e.patrol?.id===e.order.stop)e.patrol=null;e.order=null;return;}
    breakStand(e);e.order={stop:stop.id,pace:o.pace,arrived:false};this.walkTo(e,stop);
  }
  /** Every stop belongs to whoever lives nearest to it on foot; of equally near ones the first. */
  private divideRounds(){
    const made=this.ownedFor;let k=0,same=made.length===this.actors.length*4+1;
    const note=(value:number)=>{if(made[k]!==value){same=false;made[k]=value;}k++;};
    note(this.patrolTargets.length);for(const a of this.actors){note(a.id);note(a.homeFloor);note(a.home.x);note(a.home.z);}
    if(same)return;made.length=k;
    this.patrolOwners.clear();const least=new Map<string,number>();
    for(const a of this.actors){
      const metres=this.distancesFrom(a.home,a.homeFloor),{field}=this.storey(floorBand(a.homeFloor));
      for(const t of this.patrolTargets)if(Math.abs(a.homeFloor-t.floor)<.3){const d=field.at(metres,t.point);if(!least.has(t.id)||d<least.get(t.id)!){least.set(t.id,d);this.patrolOwners.set(t.id,a.id);}}
    }
  }
  private assignPatrol(e:Enemy){
    if(!this.patrolTargets.length)this.addPatrolTargets([]);
    if(e.order&&!e.order.arrived)for(const t of this.patrolTargets)if(t.id===e.order.stop){this.walkTo(e,t);return;}
    this.divideRounds();
    const {field}=this.storey(floorBand(e.homeFloor)),{leash}=e,tether=leash?this.distancesFrom(leash.home,e.homeFloor,1):null;
    // The least visited stop, then the longest left alone by half minutes, then the nearest. A guard walks whatever
    // lies within its leash, no matter whose round that is, or failing that the one stop closest to its post.
    let from:Int32Array|null=null,best:PatrolTarget|null=null,near=Infinity,closest:PatrolTarget|null=null,shortest=Infinity;
    for(let i=0;i<this.patrolTargets.length;i++){
      const t=this.patrolTargets[i];
      if(tether){if(Math.abs(t.floor-e.homeFloor)>=.3)continue;const d=field.at(tether,t.point);if(d<shortest){closest=t;shortest=d;}if(d>leash!.metres)continue;}
      else if(this.patrolOwners.get(t.id)!==e.id)continue;
      const d=field.at(from??=this.distancesFrom(e.position,e.homeFloor),t.point),rest=best?t.visits-best.visits||Math.floor((t.lastVisited??0)/30)-Math.floor((best.lastVisited??0)/30)||(d===near?t.id.localeCompare(best.id):d-near):-1;
      if(rest<0){best=t;near=d;}
    }
    best??=closest;if(best)this.walkTo(e,best);else e.patrol=null;
  }
  /** The nearest walkable node in clear line of `p`; `within` as in `Storey.nearest`. */
  private closest(p:Position,upper:boolean|number=false,within=Infinity){
    const storey=this.storey(upper),i=storey.nearest(p,within,this.machines(upper));if(i<0)return null;
    const point=storey.points[i];return {key:storey.field.keys[i],point,distance:hypot2(point.x-p.x,point.z-p.z)};
  }
  /** Default options reproduce running-footstep hearing exactly; a bell narrows the radius and the audience. */
  hear(position:Position,floor=0,opts?:HearOptions){
    const balance=this.balanceAt(position,floor),nextFloor=storeyFloor(floor),mere=opts?.budget!==undefined&&opts.cause!=='bell',clock=this.patrolClock;
    // The thrown bell is the visitor's own lure: it always finds one who listens, in the calm as well.
    const budget=opts?.budget!==undefined&&!mere?Math.max(1,opts.budget):opts?.budget;
    const eligible:{e:Enemy;d:number}[]=[];
    for(const e of this.actors){
      const d=hypot2(e.position.x-position.x,e.position.z-position.z);
      if(e.dormant){if(d<=WAKE_HEAR&&Math.abs(floorBand(e.floor)-nextFloor)<.3)this.wake(e);else continue;}
      // One that has just turned away lets mere noise pass for a while, unless it is after the visitor again; the bell still calls it.
      if(e.brain.mode==='stunned'||e.brain.mode==='chase'||e.manner?.phase==='giveup'||mere&&(!engaged(e,nextFloor)&&mannerWeary(e.manner,this.manner,clock)||opts!.cause!=='machine'&&this.hadEnough(e,budget===0))||!onLeash(e,position))continue;
      if((opts?.sameFloor||budget!==undefined)&&Math.abs(floorBand(e.floor)-nextFloor)>.3)continue;
      const raw=ENEMY_PROFILES[e.kind].hearing,radius=(opts?.radius?opts.radius(e,raw):raw*balance.sense*(opts?.scale??1))*this.difficulty.sense*this.modifiers.hearing;
      if(d>radius||d<(opts?.least??0))continue;
      eligible.push({e,d});
    }
    if(budget!==undefined){
      // Whoever is after the visitor already keeps the place and hears first; only free places are given out, nearest first.
      // The thrown bell is the visitor's own lure: a search out of its earshot must not make it ring for nobody.
      let busy=0,kept=0;for(const {e} of eligible)if(engaged(e,nextFloor))kept++;if(opts?.cause==='bell')busy=kept;else for(const e of this.actors)if(engaged(e,nextFloor))busy++;
      eligible.sort((a,b)=>Number(engaged(b.e,nextFloor))-Number(engaged(a.e,nextFloor))||a.d-b.d||a.e.id-b.e.id);eligible.length=Math.min(eligible.length,kept+Math.max(0,budget-busy),opts?.limit??Infinity);
    }else if(opts?.limit!==undefined){eligible.sort((a,b)=>a.d-b.d||a.e.id-b.e.id);eligible.length=Math.min(eligible.length,opts.limit);}
    for(const {e,d} of eligible){
      if(this.notice.seconds>0){if(e.stand?.why!=='heard')breakStand(e);if(e.kind==='warden'&&!e.investigate&&!e.stand)e.stand={why:'heard',left:STAND.heard,whole:STAND.heard};}
      if(!e.investigate||e.destinationFloor!==nextFloor){e.planIn=Math.min(e.planIn,.03*e.id);e.route=[];}
      e.heard=opts?.cause??'steps';e.heardAt=clock;if(!mere||e.manner?.chased)e.followsSince=undefined;else if(!e.investigate)e.followsSince=clock;
      e.investigate={x:position.x,z:position.z};e.destinationFloor=nextFloor;e.searchBranches=opts?.branches??(e.kind==='warden'?5:e.kind==='listener'?3:2);
      e.searchTime=opts?.search?opts.search(e,d):Math.max((e.kind==='warden'?65:45)*balance.search*this.difficulty.search,d/(3.3*balance.speed)+8*balance.search);
    }
    return eligible.length;
  }
  /** Steps and doors alone lead nobody about all night: after a while without a sight of anybody it lets it be. And whoever has lost the visitor has
   * lost him: his steps lead it on for a moment only, or running away would be the surest way of being found. A drum or a floor that gives is
   * another matter: that is no trail, it is a place. `calm`: whoever is under way still goes
   * to where the noise was, but no farther. */
  private hadEnough(e:Enemy,calm:boolean){
    const {manner:rules,patrolClock:clock}=this;if(!rules||!e.investigate)return false;
    return e.manner?.chased?clock-e.manner.lostAt>rules.keen:e.followsSince!==undefined&&(calm||clock-e.followsSince>rules.follow);
  }
  /** Send one enemy to investigate a point for a while, as hear() does for a crowd. */
  attend(e:Enemy,point:Position,floor:number,seconds:number,branches:number){
    breakStand(e);
    const nextFloor=storeyFloor(floor);
    if(!e.investigate||e.destinationFloor!==nextFloor){e.planIn=Math.min(e.planIn,.03*e.id);e.route=[];}
    e.heard=null;e.followsSince=undefined;e.investigate={x:point.x,z:point.z};e.destinationFloor=nextFloor;e.searchBranches=branches;e.searchTime=Math.max(e.searchTime,seconds);
  }
  /** The bell's hunters converge on nodes around where the visitor stood at the warning, never on the live position. Who has just had enough
   * of him goes only if nobody else is near: the bell should bring another face. */
  hunt(origin:Position,floor:number,count:number,seconds:number,random:()=>number){
    const band=floorBand(floor),nodes=this.nodesNear(origin,band,HUNT_RADIUS),fallback=this.closest(origin,band)?.point??origin;
    const chosen=this.actors.filter(e=>!isFinale(e.kind)&&!e.dormant&&e.brain.mode==='patrol'&&Math.abs(floorBand(e.floor)-band)<.3).map(e=>({e,d:hypot2(e.position.x-origin.x,e.position.z-origin.z)+(mannerWeary(e.manner,this.manner,this.patrolClock)?DIRECTOR.stale:0)})).sort((a,b)=>a.d-b.d||a.e.id-b.e.id).slice(0,Math.max(0,count));
    for(const {e} of chosen){const target=nodes.length?nodes[Math.min(nodes.length-1,Math.floor(random()*nodes.length))]:fallback;this.attend(e,target,band,seconds*this.difficulty.search,4);e.hunting=seconds;}
    return chosen.map(c=>c.e);
  }
  /** Sleepers stand at home with their backs to the corridor until something wakes them. */
  setDormant(ids:readonly number[]){this.dormantIds.clear();for(const id of ids)this.dormantIds.add(id);this.applyDormant();}
  private applyDormant(){for(const e of this.actors){e.dormant=!isFinale(e.kind)&&this.dormantIds.has(e.id);if(e.dormant){foldUp(e);this.flights.delete(e.id);e.position={...e.home};e.floor=e.homeFloor;e.facing=this.dormantFacing(e);e.route=[];e.waypoint=null;e.investigate=null;e.searchTime=0;e.searchBranches=0;e.patrol=null;e.hunting=0;e.alert=0;e.suspect=null;e.wakeTurn=0;e.manner=null;e.order=null;e.heard=null;}}}
  private dormantFacing(e:Enemy){const best=this.storey(floorBand(e.homeFloor)).beside(e.home,.5);return best?Math.atan2(e.home.x-best.x,e.home.z-best.z):e.facing;}
  /** A woken sleeper spends its first second turning toward the corridor before it walks. */
  wake(e:Enemy){if(!e.dormant)return;e.dormant=false;this.dormantIds.delete(e.id);e.brain.reacquireDelay=Math.max(e.brain.reacquireDelay,1.5);e.planIn=0;e.wakeTurn=WAKE_TURN_SECONDS;}
  /** Wake up to `count` sleepers that the visitor cannot see and is not near; returns how many woke. */
  wakeBatch(count:number,player:Position,playerFloor:number,blockers:Obstacle[],force=false){
    const sleepers=this.actors.filter(e=>e.dormant).map(e=>({e,d:hypot2(e.position.x-player.x,e.position.z-player.z)})).sort((a,b)=>b.d-a.d);
    let woke=0;
    for(const {e,d} of sleepers){
      if(woke>=count)break;
      const away=Math.abs(playerFloor-e.floor)>=1||d>=TOLL_WAKE_DISTANCE,hidden=Math.abs(playerFloor-e.floor)>=1||lightBlocked({...player,y:playerFloor+1.5},{...e.position,y:e.floor+1.5},blockers)||!!this.hill&&playerFloor<1&&this.hill(player.x,player.z,playerFloor+1.5,e.position.x,e.position.z,e.floor+1.5);
      if(force||(away&&hidden)){this.wake(e);woke++;}
    }
    return woke;
  }
  /** 封じの閃: asleep where it stands, until a toll, a noise within WAKE_HEAR or a touch. */
  sleepActor(e:Enemy){this.stunActor(e);e.brain.stunRemaining=0;e.brain.mode='patrol';e.dormant=true;e.patrol=null;this.dormantIds.add(e.id);}
  /** The mask jumps after the visitor. A second call before it has let go only says where to: the place is chosen at the last moment. */
  carry(id:number,to:Position,wait:number,seconds:number):boolean{
    const e=this.actors.find(a=>a.id===id);if(!e||e.dormant||e.brain.stunRemaining>0)return false;
    const f=this.flights.get(id);if(!f){this.flights.set(id,{from:{x:e.position.x,z:e.position.z},to:{x:to.x,z:to.z},wait,seconds,clock:0});return true;}
    if(f.clock<=f.wait){f.to.x=to.x;f.to.z=to.z;f.wait=f.clock+wait;}return true;
  }
  /** Moves it and nothing else: in the air nobody steers, sees or catches. False: the bell got it before it let go. */
  private fly(e:Enemy,f:Flight,dt:number){
    if(e.brain.stunRemaining>0&&f.clock<=f.wait){this.flights.delete(e.id);return false;}
    f.clock+=dt;e.facing=turnToward(e.facing,Math.atan2(f.to.x-f.from.x,f.to.z-f.from.z),dt);
    const s=Math.max(0,Math.min(1,(f.clock-f.wait)/f.seconds));if(s>0){e.position.x=f.from.x+(f.to.x-f.from.x)*s;e.position.z=f.from.z+(f.to.z-f.from.z)*s;}
    if(s===1){this.flights.delete(e.id);e.route=[];e.waypoint=null;e.planIn=0;e.lastNode=null;}
    return true;
  }
  /** One stunned enemy: the burst body, shared with wards. */
  stunActor(e:Enemy,seconds=STUN_SECONDS){this.den?.leave(e.id);if(e.dormant)this.wake(e);e.brain.stun(seconds);foldUp(e);e.manner=null;e.order=null;e.heard=null;e.riftWindup=0;this.rifts.delete(e.id);e.route=[];e.investigate=null;e.searchBranches=0;e.searchTime=0;e.alert=0;e.suspect=null;e.hunting=0;e.wakeTurn=0;if(isFinale(e.kind)){e.planIn=0;e.waypoint=null;e.flankPoint=null;e.doorWait=0;this.finaleObservation=null;if(e.kind==='wrath')e.traitTime=0;}}
  burst(player:Position&{y?:number},blockers:Obstacle[],floor=0,yaw=0,pitch=0,terrain?:(x:number,z:number)=>number,sleeps=false){let count=0;for(const e of this.actors)if(flashHits({x:player.x,z:player.z,y:player.y??floor+1.5},e.position,floor,e.floor,yaw,pitch,blockers,flashHeights(e.kind),terrain,floor<1&&e.floor<1?this.hill:null)){if(sleeps&&!isFinale(e.kind))this.sleepActor(e);else this.stunActor(e,isFinale(e.kind)?FINALE_STUN:STUN_SECONDS);count++;}return count;}
  /** An omen delays the pursuer's first move; `avoid` prefers a spawn on the far side from the altar. Two random draws, as before.
   * `left`: metres of the way home from a point. It rises off that way: on it, or on a short cut to it, he would run into its arms. */
  beginFinale(player:Position,floor:number,random:()=>number,omenSeconds=0,avoid?:Position,left?:(p:Position)=>number){
    if(this.finalKind)return this.finalKind;
    this.flights.clear();this.finalKind=random()<.5?'hatred':'wrath';this.regularActors=this.actors;
    const level=floorBand(floor),nodes=level>9?this.thirdNodes:level>4?this.upperNodes:this.nodes;
    const all=[...nodes.values()].filter(p=>hypot2(p.x-player.x,p.z-player.z)>=22&&hypot2(p.x-player.x,p.z-player.z)<=38);
    const avoidBearing=avoid?Math.atan2(avoid.x-player.x,avoid.z-player.z):null;
    const away=avoidBearing===null?[]:all.filter(p=>{const b=Math.atan2(p.x-player.x,p.z-player.z);return Math.abs(Math.atan2(Math.sin(b-avoidBearing),Math.cos(b-avoidBearing)))>Math.PI/2;});
    const candidates=left&&level<1?offTheWay(all,left(player),left,this.pathsTo(player,level)):away.length?away:all;
    const home=candidates[Math.min(candidates.length-1,Math.floor(random()*candidates.length))]??[...nodes.values()].reduce((a,b)=>hypot2(a.x-player.x,a.z-player.z)>hypot2(b.x-player.x,b.z-player.z)?a:b);
    const boss:Enemy={...this.actors[0],id:12,kind:this.finalKind,home:{...home},position:{...home},homeFloor:level,floor:level,destinationFloor:level,lastSeenFloor:level,brain:new EnemyBrain(),route:[],waypoint:null,investigate:null,searchTime:0,searchBranches:0,planIn:0,traitTime:0,flankPoint:null,visits:new Map(),patrol:null,doorWait:0,lastNode:null,step:0,facing:Math.atan2(player.x-home.x,player.z-home.z),wakeIn:omenSeconds,wakeTurn:0,alertSource:undefined,alert:0,suspect:null,hunting:0,dormant:false,pin:null,detour:false,manner:null,order:null,heard:null,leash:null,sensedAt:undefined,followsSince:undefined,unseenFor:0,heardAt:0,gaze:0,stand:null,dip:-1,swings:0,rushYaw:null,seenLow:false};
    this.finaleObservation=null;this.actors=[boss];this.patrolOwners.clear();this.ownedFor.length=0;return this.finalKind;
  }
  reset(){this.asking.length=0;this.longestWait=0;this.rifts.clear();this.den?.reset();this.flights.clear();if(this.regularActors){this.actors=this.regularActors;this.regularActors=null;}this.finalKind=null;this.finaleObservation=null;this.squadCooldown=0;this.patrolClock=0;for(const t of this.patrolTargets){t.visits=0;t.lastVisited=0;}for(const e of this.actors){e.position={...e.home};e.riftWindup=0;e.traitTime=0;e.flankPoint=null;e.brain=new EnemyBrain();e.brain.reacquireDelay=4;e.waypoint=null;e.route=[];e.planIn=0;e.investigate=null;e.searchTime=0;e.doorWait=0;e.floor=e.homeFloor;e.destinationFloor=e.homeFloor;e.searchBranches=0;e.patrol=null;e.alert=0;e.suspect=null;e.hunting=0;e.wakeIn=0;e.wakeTurn=0;e.manner=null;e.order=null;e.facing=0;e.step=0;e.lastNode=null;e.visits.clear();e.pin=null;e.detour=false;e.heard=null;e.heardAt=0;e.sensedAt=e.followsSince=undefined;e.stoodAt=undefined;e.swings=0;foldUp(e);}this.applyDormant();}
  // What needs a closure lives in methods of its own: inside the loop of `update` it would cost every mask a scope in every step.
  /** The next stretch of a search: the neighbour visited least. A mask that still owes one turns back at a dead end (`owed`). */
  private searchOn(e:Enemy,upstairs:number,owed:boolean){
    const current=this.closest(e.position,upstairs,ROUTE_SEARCH);if(!current)return;
    const ways=this.graphOf(upstairs).get(current.key)??[],options=ways.filter(k=>k!==e.lastNode).sort((a,b)=>(e.visits.get(a)??0)-(e.visits.get(b)??0)||((a.charCodeAt(0)+e.id)%7)-((b.charCodeAt(0)+e.id)%7)),next=options[0]??(owed?ways[0]:undefined);
    if(!next)return;e.lastNode=current.key;e.visits.set(current.key,(e.visits.get(current.key)??0)+1);e.investigate={...this.storey(upstairs).nodes.get(next)!};e.planIn=0;e.route=[];
  }
  /** Without any errand: on to the neighbour visited least, not straight back. */
  private wander(e:Enemy,upstairs:number,blockers:Obstacle[]){
    const current=this.closest(e.position,upstairs,ROUTE_SEARCH);if(!current)return;
    if(current.distance>.35){e.waypoint=current.point;return;}
    // A leaf gives way to whoever pushes it: between two shut pairs a mask would otherwise find no way at all and stand for good.
    const storey=this.storey(upstairs),{nodes,field}=storey,here=field.indexOf(current.key),free=(k:string)=>!segmentBlocked(e.position,nodes.get(k)!,blockers)||!upstairs&&segmentBlocked(e.position,nodes.get(k)!,this.leaves);
    const choices=(this.graphOf(upstairs).get(current.key)??[]).filter(k=>free(k)&&!storey.closed(here,field.indexOf(k)));
    e.step++;e.visits.set(current.key,(e.visits.get(current.key)??0)+1);
    choices.sort((a,b)=>((e.visits.get(a)??0)+(a===e.lastNode?4:0))-((e.visits.get(b)??0)+(b===e.lastNode?4:0))||((a.charCodeAt(0)+e.id+e.step)%7)-((b.charCodeAt(0)+e.id+e.step)%7));
    e.lastNode=current.key;e.waypoint=choices[0]?nodes.get(choices[0])!:null;
  }
  private findWay(e:Enemy,goal:Position,upstairs:number,machines:Obstacle[]){
    const storey=this.storey(upstairs);e.route=storey.route(e.position,goal,ROUTE_SEARCH,machines);this.looked+=storey.spent;e.planIn=isFinale(e.kind)?FINALE_BALANCE[e.kind].replan:.9+e.id*.017;
    const {investigate:called}=e;if(!e.route.length&&called&&e.brain.mode==='patrol'&&goal.x===called.x&&goal.z===called.z&&hypot2(goal.x-e.position.x,goal.z-e.position.z)>4)this.approach(e,called,upstairs,machines);
  }
  /** Called to where no way leads, onto a stair, over a rail, behind a machine: it goes as near as legs can come and looks round there. Without
   * this it treads to and fro on the spot for as long as the noise goes on. */
  private approach(e:Enemy,goal:Position,upstairs:number,machines:Obstacle[]){
    const storey=this.storey(upstairs),metres=this.distancesFrom(e.position,upstairs),{points}=storey;let best=-1,least=Infinity;
    for(let i=0;i<points.length;i++)if(metres[i]>=0){const d=hypot2(points[i].x-goal.x,points[i].z-goal.z);if(d<least){best=i;least=d;}}
    if(best>=0&&hypot2(points[best].x-e.position.x,points[best].z-e.position.z)<.6){e.investigate={...points[best]};return;}
    if(best>=0){e.route=storey.route(e.position,points[best],ROUTE_SEARCH,machines);this.looked+=storey.spent;}
    if(e.route.length)e.investigate={...points[best]};else{e.investigate=null;e.searchTime=0;e.searchBranches=0;if(e.manner&&this.manner)mannerTired(e.manner,this.patrolClock);}
  }
  /** Those who have waited come first. Whoever did not ask again in the last step needs no way any more. */
  private serveWays(){
    this.looked=0;this.steps++;const {asking}=this;let n=0;
    while(n<asking.length&&this.looked<this.wayPlaces){const a=asking[n++];if(a.step!==this.steps-1||a.e.dormant||a.e.brain.mode==='stunned'||floorBand(a.e.floor)!==a.upstairs)continue;this.longestWait=Math.max(this.longestWait,this.patrolClock-a.since);this.findWay(a.e,a.goal,a.upstairs,a.machines);}
    if(n)asking.splice(0,n);
  }
  /** True when the way was found at once. */
  private askWay(e:Enemy,goal:Position,upstairs:number,machines:Obstacle[]){
    const {asking}=this;let i=0;while(i<asking.length&&asking[i].e!==e)i++;
    if(e.brain.mode==='chase'||i===asking.length&&!i&&this.looked<this.wayPlaces){if(i<asking.length)asking.splice(i,1);this.findWay(e,goal,upstairs,machines);return true;}
    const a=asking[i]??={e,goal:{x:0,z:0},upstairs,machines,step:0,since:this.patrolClock};a.goal.x=goal.x;a.goal.z=goal.z;a.upstairs=upstairs;a.machines=machines;a.step=this.steps;return false;
  }
  /** A line that is clear for the eyes can hold a body at the end of a wall for good: it slides off the straight way,
   * loses the line, comes back, and hangs there. */
  private unsnag(e:Enemy,errand:Position,upstairs:number,machines:Obstacle[],step:number,dt:number){
    const at=e.position,pin=e.pin??={x:at.x,z:at.z,since:0,walked:0};
    if(hypot2(at.x-pin.x,at.z-pin.z)>SNAG.metres){pin.x=at.x;pin.z=at.z;pin.since=pin.walked=0;return;}
    pin.since+=dt;pin.walked+=step;if(pin.since<SNAG.seconds||pin.walked<SNAG.walked)return;
    pin.since=pin.walked=0;const way=this.storey(upstairs).route(at,errand,ROUTE_SEARCH,machines,true);
    const end=way.length?way[way.length-1]:null;
    // It was called to where no way leads, over a rail or out in the air, and is as near as legs can bring it: it looks round from here.
    if(e.brain.mode!=='chase'&&e.investigate&&(!end||hypot2(end.x-errand.x,end.z-errand.z)>5&&hypot2(end.x-at.x,end.z-at.z)<3)){e.investigate={x:at.x,z:at.z};return;}
    if(!end)return;
    way.length=Math.min(way.length,SNAG.cells);e.route=way;e.detour=true;
  }
  /** It has found the visitor or lost them: what it was doing on its own account ends. A landing goes on when it loses them, not when it finds them. */
  private turned(e:Enemy){
    const hunts=e.brain.mode==='chase';if(hunts||e.stand?.why!=='landed')e.stand=null;e.dip=-1;e.rushYaw=null;if(e.flankPoint)swingOver(e);
    if(!hunts)return;
    // Whoever shows itself does not vanish in the same breath.
    const rift=this.rifts.get(e.id);if(rift){rift.windup=0;rift.cooldown=Math.max(rift.cooldown,RIFT_SHOWN);e.riftWindup=0;}
    if(e.kind!=='watcher')return;
    // Not every time: whoever creeps on in the dark is out of its reach before the stand is over, and would be safe from it for ever. Its call keeps the delay.
    if(this.patrolClock-(e.stoodAt??-SIGNAL.again)>=SIGNAL.again){e.stoodAt=this.patrolClock;e.stand={why:'signal',left:STAND.signal,whole:STAND.signal};}
    else this.squadCooldown=Math.max(this.squadCooldown,STAND.signal);
  }
  /** 圧壊 slides like furniture that is pushed: once its last gap is shut the line stands, and whoever steps aside is past it.
   * Not on a ramp, and not on the way to somewhere else than the visitor. */
  private rushLine(e:Enemy,goal:Position,onStair:boolean):Position{
    if(e.brain.mode!=='chase'||onStair||!rushFixed(e.traitTime)){e.rushYaw=null;return goal;}
    const {aim}=this,at=e.position;
    if(e.rushYaw==null){if(e.route.length||goal===aim||goal===e.waypoint)return goal;e.rushYaw=Math.atan2(goal.x-at.x,goal.z-at.z);}
    aim.x=at.x+Math.sin(e.rushYaw)*20;aim.z=at.z+Math.cos(e.rushYaw)*20;return aim;
  }
  /** Two that are called do not end in the same spot: the cell beside the reported one that is nearest to the second. */
  private besidePoint(point:Position,floor:number,from:Position):Position{
    const band=floorBand(floor),{nodes}=this.storey(band),graph=this.graphOf(band),here=this.closest(point,band,ROUTE_SEARCH);let best=point,near=Infinity;
    if(here){
      const ring=[...graph.get(here.key)??[]].sort(),weigh=(keys:readonly string[])=>{for(const key of keys){const p=nodes.get(key)!,d=hypot2(p.x-from.x,p.z-from.z);if(d<near&&hypot2(p.x-point.x,p.z-point.z)>=3){best=p;near=d;}}};
      // At a dead end the only neighbour may lie too close to a point that is not in the middle of its cell.
      weigh(ring);if(best===point)for(const key of ring)weigh([...graph.get(key)??[]].sort());
    }
    return {x:best.x,z:best.z};
  }
  /** A final pursuer moves in small steps and catches at any of them. */
  private charge(e:Enemy,goal:Position,speed:number,dt:number,walls:Obstacle[],player:Position,playerFloor:number,stair:Transit|undefined,ground:Obstacle[],upper:Obstacle[],third:Obstacle[]){
    let caught=false;
    e.position=moveFinaleToward(e.position,goal,speed,dt,walls,point=>{
      e.position=point;e.floor=floorHeightAt(point,e.floor);
      if(hypot2(player.x-point.x,player.z-point.z)>=.8||Math.abs(playerFloor-e.floor)>=.6)return false;
      const storey=floorBand(e.floor),ramp=rampAt(point,e.floor);
      caught=!rayHits(storey>9?third:storey?upper:ground,point.x,e.floor+(this.humanMotion?1.62:2.05),point.z,player.x,playerFloor+1.5,player.z,stair&&ramp===stair?stair.footprint:undefined);
      return caught;
    });
    return caught;
  }
  update(dt:number,player:Position,groundBlockers:Obstacle[],playerFloor=0,upperBlockers:Obstacle[]=this.upperWalls,detectable=true,thirdBlockers:Obstacle[]=this.thirdWalls,lightOn=detectable){
    if(!this.difficulty.enemies||!Number.isFinite(dt)||dt<=0)return false;
    if(this.finalKind&&(this.actors[0].wakeIn??0)<=0){
      const old=this.finaleObservation;this.finaleObservation=null;
      if(this.actors[0].brain.stunRemaining<=0){
        const velocity={x:0,z:0};
        if(old&&Math.abs(old.floor-playerFloor)<.3){
          const dx=player.x-old.point.x,dz=player.z-old.point.z,length=hypot2(dx,dz);
          // Time-stop repositioning and teleports cannot become extreme lead targets.
          if(length<=SPRINT_SPEED*dt*1.25+.02){
            const rate=Math.min(SPRINT_SPEED,length/dt),blend=1-Math.exp(-dt*12);
            velocity.x=old.velocity.x+(dx/Math.max(length,.001)*rate-old.velocity.x)*blend;
            velocity.z=old.velocity.z+(dz/Math.max(length,.001)*rate-old.velocity.z)*blend;
          }
        }
        this.finaleObservation={point:{x:player.x,z:player.z},floor:playerFloor,velocity};
      }
    }
    this.den?.step(dt,player,playerFloor);this.serveWays();
    let caught=false;this.patrolClock+=dt;this.squadCooldown=Math.max(0,this.squadCooldown-dt);
    let sighting:{source:Enemy;point:Position;floor:number}|null=null;
    for(let index=0;index<this.actors.length;index++){
      const e=this.actors[index],omniscient=isFinale(e.kind);if(!omniscient&&!this.bodies.has(e.position)){e.position={x:e.position.x,z:e.position.z};this.bodies.add(e.position);}
      const at=e.position,upstairs=floorBand(e.floor),small=e.kind==='mire',open=upstairs?null:this.lowWalls,blockers=upstairs>9?thirdBlockers:upstairs?upperBlockers:small&&open?open:groundBlockers,machines=small&&!upstairs?this.mechanismSmall:this.machines(upstairs),den=upstairs?null:this.den,level=Math.abs(playerFloor-e.floor)<1;
      const dx=player.x-at.x,dz=player.z-at.z,distance=hypot2(dx,dz);
      if(e.dormant){if(level&&this.playerMoving&&(distance<WAKE_CONTACT||(!this.playerCrouching&&distance<this.notice.darkRadius)))this.wake(e);continue;}
      const flight=this.flights.size?this.flights.get(e.id):undefined;if(flight&&this.fly(e,flight,dt))continue;
      if((e.wakeTurn??0)>0&&e.brain.mode!=='stunned'){e.wakeTurn=Math.max(0,(e.wakeTurn??0)-dt);const corridor=this.storey(upstairs).beside(at,.5,40);if(corridor)e.facing=turnToward(e.facing,Math.atan2(corridor.x-at.x,corridor.z-at.z),dt);continue;}
      if(e.hunting)e.hunting=Math.max(0,e.hunting-dt);
      const rules=omniscient?null:this.manner,manner=rules?e.manner??=freshManner():null;let hold=false,face=false,sweep=0,deaf=false,pace:number|null=null;
      if(rules&&manner)({hold,face,sweep,deaf,pace}=stepManner(manner,rules,dt));
      // Graded noticing brings everything a body shows on its own account; without it each kind walks as it always has.
      const graded=this.notice.seconds>0&&!omniscient,round=graded&&listenerRound(e,manner?.phase);
      if(e.stand){if((e.stand.left-=dt)<=1e-9)e.stand=null;else if((e.alert??0)>=SUSPECT_AT)breakStand(e);}
      if(graded)e.gaze=stepGaze(e,sweep,this.patrolClock,manner?.phase,dt);
      // Eyes go with the gaze, touch stays with the body.
      const look=e.facing+(graded?e.gaze??0:sweep),reach=Math.max(.01,distance),facing=(dx*Math.sin(look)+dz*Math.cos(look))/reach,ahead=(dx*Math.sin(e.facing)+dz*Math.cos(e.facing))/reach;
      // Beyond its leash a guard has eyes for nothing but the way home; only the bell overrules that.
      const strayed=!(e.hunting??0)&&!onLeash(e,at);
      const base=ENEMY_PROFILES[e.kind],balance=this.balanceAt(at,e.floor),movementScale=Math.max(.9,balance.speed);
      if(omniscient&&(e.wakeIn??0)>0){e.wakeIn=Math.max(0,(e.wakeIn??0)-dt);continue;}
      const targetStair=omniscient?rampAt(player,playerFloor):undefined,currentStair=omniscient?rampAt(at,e.floor):flightOf(at,e.floor),onStair=!!currentStair;
      // A ramp footprint blocks ground navigation, but not sight along its surface.
      const seeThrough=targetStair&&currentStair===targetStair?targetStair.footprint:undefined;
      const low=this.playerCrouching&&!omniscient,shown=omniscient?1:Math.max(0,Math.min(1,this.playerExposure));
      const sight=base.sight*balance.sense*this.difficulty.sense*this.modifiers.sense*(low?CROUCH_SIGHT:1)*shown,near=base.nearSight*balance.sense*(low?CROUCH_NEAR:1)*shown;
      const eye=e.floor+(e.kind!=='mire'&&e.kind!=='stalker'&&den?.bent(e.id,at)?.85:this.humanMotion?1.62:eyeHeight(e.kind)),body=playerFloor+(low?CROUCH_TARGET:STAND_TARGET),hill=upstairs?null:this.hill;
      const boards=!!den&&den.hides(e.id,at,player,small),sees=!boards&&(omniscient||detectable&&(!lampEyed(e.kind)||lightOn))&&level&&distance<sight&&(omniscient||facing>(graded&&e.kind==='watcher'&&e.brain.mode==='patrol'&&!e.alert?SWEEP_CONE:base.cone)||distance<Math.min(BEHIND,near))&&!rayHits(open??blockers,at.x,eye,at.z,player.x,body,player.z,seeThrough)&&(!!upstairs||!this.veiled(e,eye,player,body,distance))&&!(hill&&hill(at.x,at.z,eye,player.x,player.z,body));
      // Graded noticing: a lit or running visitor fills the gauge with distance; a moving visitor in the dark fills it at arm's length.
      const noticing=graded;let darkSensed=false,perceives=sees,sensing=false;
      if(noticing){
        const hunting=(e.hunting??0)>0;let fill=0;
        if(sees)fill=litFillRate(this.notice,distance,sight,near,this.playerRunning,this.playerCrouching,hunting);
        else if(this.notice.darkRadius>0&&e.brain.mode!=='stunned'&&e.brain.reacquireDelay===0&&this.playerMoving&&level){
          const ear=round?earScale(e.stand):1,rate=darkFillRate(this.notice,e.kind,distance/ear,ear>1?1:ahead,this.playerMoving,this.playerCrouching,hunting);
          if(rate>0&&!boards&&!rayHits(open??blockers,at.x,eye,at.z,player.x,body,player.z,seeThrough)&&(!!upstairs||!this.veiled(e,eye,player,body,distance))&&!(hill&&hill(at.x,at.z,eye,player.x,player.z,body))){fill=rate;darkSensed=true;}
        }
        // Under the floor hands find what eyes do not.
        if(!sees&&level&&e.brain.mode!=='stunned'&&den?.finds(at,player)){fill=1/dt;darkSensed=true;}
        sensing=fill>0;if(sensing){e.alertSource=darkSensed?'dark':'lit';e.seenLow=this.playerCrouching;}e.alert=stepAlert(e.alert??0,fill,dt);perceives=e.alert>=1&&(sees||darkSensed);
      }
      const senses=(sees||darkSensed)&&!strayed;
      if(deaf||strayed){perceives=false;sensing=false;e.alert=0;e.suspect=null;}
      const previousMode=e.brain.mode,lastSeen=e.brain.lastSeen,stunAtStart=e.brain.stunRemaining;
      if(omniscient&&stunAtStart>0){if(e.kind==='wrath')e.traitTime=0;e.flankPoint=null;}
      e.brain.update(dt,previousMode==='chase'?senses:perceives,player,loseSightSeconds(e.kind,lightOn));
      if(omniscient&&e.brain.mode!=='stunned'){e.brain.mode='chase';e.brain.lastSeen=placed(e.brain.lastSeen,player);e.destinationFloor=storeyFloor(playerFloor);e.lastSeenFloor=e.destinationFloor;}
      if(e.brain.mode==='chase')e.suspect=null;if(graded&&e.brain.mode!==previousMode)this.turned(e);
      if(previousMode==='chase'&&e.brain.mode==='patrol'){e.alert=0;e.suspect=null;e.heard=null;e.investigate=lastSeen;e.destinationFloor=e.lastSeenFloor;e.flankPoint=null;e.searchBranches=e.kind==='warden'?5:e.kind==='danger'?3:e.kind==='watcher'?1:2;e.searchTime=14*balance.search*this.difficulty.search;e.waypoint=null;e.route=[];e.planIn=0;
        if(rules&&manner){mannerLost(manner,rules,this.patrolClock);pace=rules.tracePace;hold=false;e.searchTime=Math.max(e.searchTime,rules.searchFloor);}
        if(strayed){e.investigate=null;e.searchBranches=0;e.searchTime=0;}}
      if(rules&&manner&&e.brain.mode==='chase'){
        // Whoever chases is on no errand any more: a sweep it was sent on must not call it back afterwards.
        if(previousMode!=='chase'){e.order=null;e.followsSince=undefined;mannerSpotted(manner,rules,this.patrolClock,distance);hold=face=manner.phase==='startle';pace=null;}
        if(senses){e.sensedAt=this.patrolClock;mannerSeen(manner,player,this.patrolClock);}
      }
      if(senses&&e.brain.mode==='chase'){e.searchBranches=0;e.investigate=null;e.searchTime=0;e.lastSeenFloor=storeyFloor(playerFloor);e.destinationFloor=e.lastSeenFloor;if(!sighting&&this.squadCooldown===0&&e.stand?.why!=='signal')sighting={source:e,point:{...e.brain.lastSeen!},floor:e.lastSeenFloor};}
      if(e.brain.mode==='stunned')continue;
      // Struck by the flash or bound by a ward it has had enough: it comes to and walks off, instead of taking up where it was.
      if(rules&&manner&&previousMode==='stunned'){mannerTired(manner,this.patrolClock);e.brain.reacquireDelay=Math.max(e.brain.reacquireDelay,rules.dazed);const away=e.leash?null:leaveStop(this.patrolTargets,at,upstairs,level?player:undefined);if(away)this.walkTo(e,away);}
      const activeDt=omniscient?Math.max(0,dt-stunAtStart):dt;
      if(activeDt<1e-9)continue;
      const oldTraitTime=e.traitTime,oldPhase=finalePhase(e.kind,e.traitTime);
      if(e.kind==='hatred'){const close=level&&hatredNear(distance,sees);e.unseenFor=close?0:(e.unseenFor??0)+activeDt;e.traitTime=stepHatredClock(e.traitTime,close,e.unseenFor,activeDt);}
      else e.traitTime=e.brain.mode==='chase'&&!(graded&&face)?e.traitTime+activeDt:0;
      // No room for a pose down there.
      if(hold&&manner?.phase==='startle'&&den?.holds(at))hold=false;
      // Who believes him under the floor goes from mouth to mouth, and looks for him nowhere else meanwhile.
      const search=den&&!omniscient&&e.brain.mode==='patrol'&&!strayed&&manner?.phase!=='giveup'?den.search(e.id,at,e.investigate,activeDt,small):null;
      if(den&&e.brain.mode==='chase'&&den.busy(e.id))den.leave(e.id);
      if(search){
        hold=false;pace=null;if(manner&&manner.phase!=='none')manner.phase='none';
        if(search.done){e.investigate=null;e.searchBranches=0;e.searchTime=0;}else{e.searchTime=Math.max(e.searchTime,2);e.investigate=placed(e.investigate,search.goal??at);}
      }
      // 見得, 捜し and 諦め: it stands. One that is looking about and senses something turns to it instead of past it.
      if(hold&&manner!.phase!=='none'){
        if(face){const before=e.facing;e.facing=turnToward(before,Math.atan2(dx,dz),dt,STARTLE_TURN);if(graded)keepGaze(e,e.facing-before,true);}
        else if(manner!.phase==='look'){e.searchTime=Math.max(0,e.searchTime-dt);if(noticing&&(e.alert??0)>=SUSPECT_AT)regard(e,sensing?player:null,dt);}
        continue;
      }
      if(e.kind==='parallax'){
        let rift=this.rifts.get(e.id);if(!rift){rift={cooldown:8,windup:0,serial:0};this.rifts.set(e.id,rift);}
        const memory=e.brain.lastSeen??e.investigate;
        if(!memory){rift.windup=0;e.riftWindup=0;}else if(rift.windup>0){
          rift.windup=Math.max(0,rift.windup-activeDt);e.riftWindup=rift.windup;
          if(rift.windup===0){const {x,z}=memory,target=riftDestination(this.storey(upstairs).points,memory,player,[...nearbyObstacles(blockers,x-RIFT_ROOM,z-RIFT_ROOM,x+RIFT_ROOM,z+RIFT_ROOM),...this.mechanismWalls],rift.serial++);rift.cooldown=graded?RIFT_COOLDOWN:RIFT.cooldown;if(graded)e.stand={why:'landed',left:STAND.landed,whole:STAND.landed};
            if(target){e.position=target;e.route=[];e.waypoint=null;e.planIn=0;e.facing=Math.atan2(memory.x-target.x,memory.z-target.z);}continue;
          }continue;
        }else {rift.cooldown=Math.max(0,rift.cooldown-activeDt);if(rift.cooldown===0&&distance>18){rift.windup=RIFT.windup;e.riftWindup=RIFT.windup;continue;}}
      }
      if(omniscient&&oldPhase!==finalePhase(e.kind,e.traitTime)){e.planIn=0;e.route=[];e.waypoint=null;}
      if(e.brain.mode==='chase'&&distance<.8&&Math.abs(playerFloor-e.floor)<.6&&(sees||darkSensed)){caught=true;continue;}
      // A trace has its own five seconds; the search begins where it ends.
      const tracing=manner?.phase==='trace';
      // Whoever has just been sensed is not safe by holding still under its very hands: it finds what it touches. A step aside is enough.
      if(rules&&distance<GRASP.reach&&(tracing||e.brain.mode==='chase')&&this.patrolClock-(e.sensedAt??-Infinity)<GRASP.seconds&&Math.abs(playerFloor-e.floor)<.6&&!strayed&&!boards&&!rayHits(blockers,at.x,eye,at.z,player.x,body,player.z,seeThrough)){caught=true;continue;}
      if(!tracing)e.searchTime=Math.max(0,e.searchTime-dt);if(e.searchTime===0){e.investigate=null;e.searchBranches=0;}
      if(rules&&manner?.chased&&e.brain.mode==='patrol'&&!e.investigate){
        mannerSpent(manner,rules,this.patrolClock);e.suspect=null;e.searchTime=0;e.searchBranches=0;e.patrol=null;e.order=null;
        const away=e.leash?null:leaveStop(this.patrolTargets,at,upstairs,level?player:undefined);if(away)this.walkTo(e,away);continue;
      }
      if(e.brain.mode==='patrol'&&!e.investigate){
        if(rules&&manner&&e.followsSince!==undefined){e.followsSince=undefined;mannerTired(manner,this.patrolClock);}
        if(e.patrol&&Math.abs(e.floor-e.patrol.floor)<.3&&arrives(e,e.patrol.point,blockers)){e.patrol.visits++;e.patrol.lastVisited=this.patrolClock;if(graded&&this.humanMotion){const stops=e.swings??0,whole=stopSeconds(e.kind,e.id,stops);e.stand={why:'stop',left:whole,whole};e.swings=stops+1;}if(e.order?.stop===e.patrol.id)e.order.arrived=true;e.patrol=null;}
        if(!e.patrol)this.assignPatrol(e);else e.destinationFloor=e.patrol.floor;
      }
      // Whoever is down there already does not stop to stare: it is looking for him.
      if(noticing&&e.brain.mode==='patrol'&&!tracing&&!(search&&den!.holds(at))){
        const alert=e.alert??0;
        // Suspicion: halt and turn toward the visitor; forgetting costs the area an eight-second search.
        if(alert>=SUSPECT_AT&&!(e.hunting??0)&&regard(e,sensing?player:null,dt))continue;
        if(e.suspect&&alert<FORGET_AT){this.attend(e,e.suspect,e.floor,8*balance.search*this.difficulty.search,1);e.suspect=null;}
      }
      if(search&&!search.done&&!search.goal){e.route=[];e.facing=turnToward(e.facing,search.face,activeDt);continue;}
      if(graded&&!e.stand&&listenerRound(e,manner?.phase)){const left=listening(this.patrolClock,e.id);if(left>STAND.listen-.1)e.stand={why:'listen',left,whole:STAND.listen};}
      // Who stands still has sensed and caught before it comes to this.
      if(e.stand)continue;
      let goal=e.brain.mode==='chase'?e.brain.lastSeen:e.investigate??e.patrol?.point??null;
      if(e.kind==='hatred'){
        e.flankPoint=null;
        if(goal&&!onStair&&!targetStair&&Math.abs(playerFloor-e.floor)<.3&&distance>2.5&&this.finaleObservation){
          const target=hatredIntercept(player,this.finaleObservation.velocity,e.traitTime,distance);
          if(this.storey(upstairs).nearest(target,2.8,machines)>=0&&!segmentBlocked(player,target,blockers)&&!segmentBlocked(player,target,machines)){goal=target;e.flankPoint={...target};}
        }
      }
      if(e.kind==='fox'&&e.flankPoint&&distance<=(graded?SWING.least:7)){if(graded)swingOver(e);else e.flankPoint=null;}
      if(e.kind==='fox'&&e.brain.mode==='chase'&&sees&&goal&&distance>(graded?SWING.least:7)){
        if(!e.flankPoint&&e.planIn<=0){const side=(e.id+(graded?e.swings??0:0))%2?1:-1,target={x:goal.x-dz/Math.max(1,distance)*4*side,z:goal.z+dx/Math.max(1,distance)*4*side};const flank=this.closest(target,upstairs,3);if(flank){e.flankPoint={...flank.point};if(graded)e.dip=0;}e.planIn=1.8;}
        if(e.flankPoint){if(hypot2(e.flankPoint.x-at.x,e.flankPoint.z-at.z)>.65)goal=e.flankPoint;else if(graded)swingOver(e);else e.flankPoint=null;}
      }
      // Between the posts it finds its own way; before a shut mouth it runs to the nearest one and waits there.
      let crawl=false;if(goal&&den){const next=den.path(at,goal,small||omniscient);if(next){goal=next;crawl=den.holds(at,.7);}}
      if(goal&&!crawl&&!small&&this.standIn&&!upstairs)goal=this.standIn(goal)??goal;
      if((e.dip??-1)>=0){if((e.dip!+=dt)<DIP)continue;e.dip=-1;}
      let stairTravel=false;const aim=this.aim;
      if(goal&&targetStair&&(currentStair===targetStair||!onStair&&(upstairs===targetStair.low||upstairs===targetStair.high))){
        aim.x=(targetStair.minX+targetStair.maxX)/2;aim.z=upstairs===targetStair.low?targetStair.minZ-1:targetStair.maxZ+1;
        stairTravel=currentStair===targetStair||hypot2(at.x-aim.x,at.z-aim.z)<1.4&&Math.abs(at.x-aim.x)<.6;
        goal=placed(aim,stairTravel?player:aim);
      }else if(goal&&(onStair||e.destinationFloor!==upstairs)){
        const ascending=currentStair?e.destinationFloor>=currentStair.high:e.destinationFloor>upstairs,stair=currentStair??flightFrom(at,upstairs,ascending)!;
        aim.x=(stair.minX+stair.maxX)/2;aim.z=ascending?stair.minZ-1:stair.maxZ+1;
        stairTravel=onStair||hypot2(at.x-aim.x,at.z-aim.z)<1.4&&Math.abs(at.x-aim.x)<.6;
        if(stairTravel)aim.z=ascending?stair.maxZ+1:stair.minZ-1;goal=aim;
      }else if(goal&&!omniscient&&(aim.z=clearOfFlight(at,upstairs))!==at.z){aim.x=at.x;stairTravel=true;goal=aim;}
      const errand=goal;
      if(goal){
        e.planIn-=activeDt;const detour=!!e.detour&&e.route.length>0;e.detour=detour;
        if(!stairTravel&&!crawl&&(detour||segmentBlocked(at,goal,blockers)||segmentBlocked(at,goal,machines))){
          if(!detour&&e.planIn<=0&&(!e.route.length||e.brain.mode==='chase'||e.investigate||segmentBlocked(at,e.route[0],machines))){if(!this.askWay(e,goal,upstairs,machines)&&!e.route.length)continue;}
          while(e.route[0]&&hypot2(e.route[0].x-at.x,e.route[0].z-at.z)<.22)e.route.shift();
          goal=e.route[0]??(detour?goal:null);
        }else if(e.route.length)e.route=[];
        if(!search&&e.investigate&&Math.abs(e.floor-e.destinationFloor)<.3&&hypot2(e.investigate.x-at.x,e.investigate.z-at.z)<.4){e.investigate=null;goal=null;
          const nodes=this.storey(upstairs).nodes,graph=this.graphOf(upstairs);
          if(rules&&manner&&mannerArrived(manner,rules)==='hop'){
            // Who stood still gave no direction: it shoots on past the spot, the way it was running.
            const from=this.closest(at,upstairs,ROUTE_SEARCH),hop=from&&traceHop(from.key,heading(manner)??{x:Math.sin(e.facing),z:Math.cos(e.facing)},nodes,graph);
            if(hop){e.investigate=hop;e.planIn=0;e.route=[];continue;}
            manner.hops=0;mannerArrived(manner,rules);
          }
          const owed=!!rules&&!!manner?.chased&&mannerSearching(manner,rules);
          if((e.searchBranches>0||owed)&&e.searchTime>0){
            this.searchOn(e,upstairs,owed);
            e.searchBranches=Math.max(0,e.searchBranches-1);
          }
          if(manner?.phase==='look')continue;
        }
      }
      if(!goal){
        e.planIn-=activeDt;
        if(!e.waypoint||hypot2(e.waypoint.x-at.x,e.waypoint.z-at.z)<.15||e.planIn<=0){
          this.wander(e,upstairs,blockers);
          // Whoever has an errand and no way yet looks for one again soon: every step of the stroll used to put it off by three seconds.
          if(omniscient)e.planIn=.22;else if(!errand)e.planIn=3;
        }
        goal=e.waypoint;
      }
      if(goal){
        if(graded&&e.kind==='crusher')goal=this.rushLine(e,goal,onStair);
        const gx=goal.x-at.x,gz=goal.z-at.z,len=hypot2(gx,gz);
        const {order}=e,sweeping=order&&!order.arrived&&e.patrol&&hypot2(e.patrol.point.x-at.x,e.patrol.point.z-at.z)>SWEEP_NEAR&&(!this.humanMotion||distance>UNSEEN||distance>BEHIND_WALL&&(!level||rayHits(blockers,at.x,eye,at.z,player.x,body,player.z)))?order.pace:0;
        const chase=chaseSpeed(e.kind,base.chase,balance.speed,this.difficulty.speed),stroll=Math.max(2.6,base.patrol*movementScale*this.difficulty.speed)*(round?LISTENER_PACE:1);
        let speed:number;
        if(omniscient){
          const kind=e.kind as FinaleKind,fromAltar=this.ring?hypot2(at.x-this.ring.center.x,at.z-this.ring.center.z):0;
          // Hatred's clock also runs backwards, where a distance by time alone would not know which way it went: take the mean of both ends.
          speed=kind==='hatred'?(finaleSpeed(kind,oldTraitTime,this.difficulty.speed)+finaleSpeed(kind,e.traitTime,this.difficulty.speed))/2:finaleDistance(kind,oldTraitTime,activeDt,this.difficulty.speed)/activeDt;
          // In the hotel everybody runs like people.
          if(this.humanMotion)speed*=HUMAN_PACE;
          if(this.ring)speed*=fromAltar<this.ring.radius?this.ring.scale:fromAltar>RITE_CALL_BEYOND?this.ring.call??1:1;
        }else if(this.humanMotion){const staff=e.kind==='hotelStaff',run=staff?2.3:2.05;speed=e.brain.mode==='chase'?run:pace!==null?run*pace:e.investigate?1.45:Math.max(staff?1.05:.85,sweeping);}
        else speed=traitSpeed(e.kind,e.brain.mode==='chase',e.traitTime,e.brain.mode==='chase'?chase:pace!==null?chase*pace:e.investigate?(e.kind==='warden'?(graded?WARDEN_PACE:5.1):Math.max(3.6,3.3*movementScale)):Math.max(stroll,sweeping));
        // Up a stair or under a floor a mask is as slow as anybody.
        if(!stairTravel&&e.floor<.5)speed*=(this.paceAt?.(at,gx,gz,speed)??1)*(den?.haste(at)??1);
        if(len>.03){
          const desiredFacing=Math.atan2(gx,gz);e.facing=this.humanMotion?turnToward(e.facing,desiredFacing,activeDt,2.4):desiredFacing;
          if(!omniscient){advance(at,gx/len,gz/len,Math.min(dt,len/speed)*speed/SPRINT_SPEED,blockers,stairTravel);e.floor=floorHeightAt(at,e.floor);}
          else if(this.charge(e,goal,speed,activeDt,stairTravel?withoutBoxes(blockers,FLIGHTS):blockers,player,playerFloor,targetStair,groundBlockers,upperBlockers,thirdBlockers))caught=true;
          // Whoever waits for a door is not lost.
          if(errand&&!stairTravel&&!e.doorWait){const step=Math.min(activeDt,.05);this.unsnag(e,errand,upstairs,machines,Math.min(len,speed*step),step);}
        }
      }
    }
    // A report is a finite memory of an actual sighting, never the hidden player's position.
    if(sighting){
      const {source,point,floor}=sighting,signal=source.kind==='watcher'&&this.notice.seconds>0;
      const responders=this.actors.filter(a=>a!==source&&!a.dormant&&a.brain.mode==='patrol'&&a.brain.reacquireDelay===0&&!a.investigate&&!mannerWeary(a.manner,this.manner,this.patrolClock)&&onLeash(a,point)&&Math.abs(a.floor-floor)<.3&&hypot2(a.position.x-point.x,a.position.z-point.z)<(signal?SIGNAL.radius:56))
        .sort((a,b)=>hypot2(a.position.x-point.x,a.position.z-point.z)-hypot2(b.position.x-point.x,b.position.z-point.z)||a.id-b.id).slice(0,source.kind==='watcher'?2:1);
      for(const a of responders){breakStand(a);a.heard=null;a.followsSince=undefined;a.investigate=a===responders[0]||!this.notice.seconds?{...point}:this.besidePoint(point,floor,a.position);a.destinationFloor=floor;a.searchTime=signal?SIGNAL.search:12;a.searchBranches=2;a.route=[];a.waypoint=null;a.planIn=0;}
      this.squadCooldown=6;
    }
    return caught;
  }
}
