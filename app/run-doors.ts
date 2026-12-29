import {noiseHear} from './attention.ts';
import {DoorIndex} from './door-index.ts';
import {DoorHands,frontDoor,type DoorEvent,type DoorLeaf,type HandsInput} from './door-motion.ts';
import {RADIUS,type Obstacle,type Position} from './movement.ts';
import {OpenDoorWatch,openDoorHear} from './open-door-watch.ts';
import type {Ground} from './run-ground.ts';
import {apart,type Moment,type Place} from './run-state.ts';
import {hotelLeafBounds,openPursuedDoor,segmentBlocked} from './shrine-gameplay.ts';
import {hypot2,pointHits} from './spatial.ts';
import {floorBand} from './vertical-layout.ts';
const STILL:Position={x:0,z:0};
/** How far a door is heard, in running steps. One that is slid is silent. */
const NOISE={slide:0,shoulder:1.35,slam:1} as const;
/** Every leaf a runner can meet, reach or draw shut lies within these metres. */
const REACH=7;
/** Metres from the middle of a doorway within which its leaf can touch a body. */
const SWING=2.2;
/** From this speed on a press at a door means the one that will soon lie behind. */
const SPRINTING=6;
/** Doors: how they answer the visitor's body and hand, how masks open them, and what an open one gives away. */
export function createRunDoors({camera,doors,enemies,cues,works}:Place,now:Moment,ground:Ground){
  const hands=new DoorHands(),index=new DoorIndex(doors.states.map(d=>d.spec)),near:DoorLeaf[]=[],watch=new OpenDoorWatch(),collect=(i:number)=>{near.push(doors.states[i]);};
  const hinged=doors.states.some(d=>!!d.spec.opening);let noise=0,moved=false;
  const reach:HandsInput={player:camera.position,wish:STILL,floor:0,crouching:false,held:false,leaves:near,front:null,
    blocked:to=>segmentBlocked(camera.position,to,ground.fixed(reach.floor)),
    // Only read when a leaf is about to shut.
    get bodies(){return now.mode==='gallery'?[]:enemies.actors.map(e=>({x:e.position.x,z:e.position.z,floor:floorBand(e.floor)}));}};
  const lookAround=()=>{
    reach.floor=ground.storey;reach.crouching=now.posture.crouching;reach.front=null;
    near.length=0;index.around(camera.position.x,camera.position.z,reach.floor,REACH,collect);return reach;
  };
  const ahead=()=>{const yaw=camera.rotation.y,{wish}=lookAround();return near.length?frontDoor(near,camera.position,yaw,-Math.sin(yaw)*wish.x-Math.cos(yaw)*wish.z,reach.blocked,reach.floor):null;};
  const apply=(e:DoorEvent|null)=>{
    if(!e)return false;
    const {leaf}=e,{spec}=leaf;leaf.speed=e.speed;leaf.open=e.open;moved=true;noise=Math.max(noise,NOISE[e.force]);cues.push({kind:'door',open:e.open,force:e.force});
    if(!e.open)watch.closed(spec.id);else if(now.fx.openDoorCalls)watch.opened(spec.id,spec,spec.floor??0);
    return true;
  };
  /** A hinged leaf swings into the room. It pushes whoever stands there aside, or they could not take a step once it is open. */
  const aside=(p:Position,leaves:readonly DoorLeaf[],walls:Obstacle[])=>{
    const room=RADIUS+.001;
    for(const {spec,progress} of leaves){
      const b=hotelLeafBounds(spec,progress);if(p.x<=b.minX-RADIUS||p.x>=b.maxX+RADIUS||p.z<=b.minZ-RADIUS||p.z>=b.maxZ+RADIUS)continue;
      const ways=[{x:b.minX-room,z:p.z},{x:b.maxX+room,z:p.z},{x:p.x,z:b.minZ-room},{x:p.x,z:b.maxZ+room}].sort((u,v)=>apart(u,p)-apart(v,p)),free=ways.find(w=>!pointHits(walls,w.x,w.z,RADIUS));
      if(free){p.x=free.x;p.z=free.z;}
    }
  };
  const beside:DoorLeaf[]=[],stand=(i:number)=>{beside.push(doors.states[i]);};
  /** Masks as well: one that opened a door towards itself stood behind the leaf for the rest of the night, the last pursuer too. */
  const giveWay=()=>{
    lookAround();aside(camera.position,near,now.walls);if(!now.awake)return;
    for(const e of enemies.actors){
      if(e.dormant)continue;const floor=floorBand(e.floor);beside.length=0;index.around(e.position.x,e.position.z,floor,SWING,stand);
      if(beside.length)aside(e.position,beside,floor>9?ground.third:floor>4?ground.upper:ground.masks);
    }
  };
  /** Nothing that was half done with a door survives a capture, a ride or a new run. */
  const release=()=>{hands.reset();reach.held=false;reach.wish=STILL;noise=0;};
  return {
    /** The body walks with `wish` (m/s, in the world): doors give way to it, or are drawn shut behind it. */
    walk(wish:Position,dt:number){reach.wish=wish;lookAround();if(hands.waiting)reach.front=ahead();apply(hands.step(dt,reach));},
    /** A press that met nothing is still alive while somebody walks who never bursts a door. */
    get waiting(){return hands.waiting;},
    /** What a run is slowed to while a door is hauled shut. */
    get pace(){return hands.pace;},
    /** 使う is held; a doorway crossed meanwhile is drawn shut. */
    hold(down:boolean){reach.held=down;},
    get front(){return ahead();},get behind(){return hands.behind;},
    get sprinting(){return hypot2(reach.wish.x,reach.wish.z)>=SPRINTING;},
    /** True when a door was meant, even if its leaf moves only once the body is through. */
    press(){const front=ahead(),acted=apply(hands.press(reach,front));return acted||!!front||!!hands.behind;},
    /** What the masks hear of a door that was burst or slammed. */
    sound(){
      if(noise>0&&now.awake)enemies.hear(camera.position,now.elevation,noiseHear('door',now.hearers,enemies.difficulty.search,noise*now.omen.runHearing*(works?.hush(camera.position,now.elevation)??1)));
      noise=0;
    },
    /** The masks open what is in their way, the leaves move. True when a door has opened or shut in this step. */
    step(dt:number,liveDt:number){
      if(now.awake)for(const e of enemies.actors)openPursuedDoor(doors,e,ground.maskFixed(e.floor),liveDt,now.fx.doorHold);
      doors.update(dt,camera.position,ground.storey);
      const changed=ground.refresh()||moved;moved=false;if(hinged&&changed)giveWay();return changed;
    },
    /** 閂: a door left standing open calls once. */
    callOut(liveDt:number){
      if(now.fx.openDoorCalls)for(const call of watch.step(liveDt,camera.position,now.elevation))enemies.hear(call.at,call.floor,openDoorHear(now.hearers,enemies.difficulty.search));
    },
    /** Price and gift of a pact end together. */
    adopt(){if(!now.fx.openDoorCalls)watch.reset();},
    release,
    reset(){release();watch.reset();},
  };
}
export type RunDoors=ReturnType<typeof createRunDoors>;
