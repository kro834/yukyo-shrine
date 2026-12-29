import {hypot2} from './spatial.ts';
import {floorHeightAt} from './annex.ts';
import {noiseHear} from './attention.ts';
import {QuietSteps,RunningSteps} from './footsteps.ts';
import {worldVelocity} from './locomotion.ts';
import {SPRINT_SPEED,WALK_SPEED,movePlayer,type Position} from './movement.ts';
import {CROUCH_PACE} from './posture.ts';
import type {RunDoors} from './run-doors.ts';
import type {Ground} from './run-ground.ts';
import {riding,type Moment,type Place} from './run-state.ts';
import {LowPassage} from './structures/crouch.ts';
import {paceAhead} from './structures/lift.ts';
import {Stamina} from './stamina.ts';
import {surfaceFor} from './world-cues.ts';
type Placed=Position&{y:number};
/** Below this speed (m/s) a wish to run does not make a crouched visitor stand up. */
const MOVING=.17;
/** Share of the ordinary pace in the hotel, whose guests stroll. */
const STROLL={walk:.5,run:.48,glide:12} as const;
/** The visitor's own body: how it walks, runs and ducks, and what its feet give away. */
export function createBody(place:Place,now:Moment,ground:Ground,hands:RunDoors){
  const {stage,camera,layout,goal,enemies,elevator,circus,cues,works}=place,{posture}=now,hotel=stage==='ultrareal';
  const low=new LowPassage(place.structures??{placed:[]},posture),{raised}=place;
  const stamina=new Stamina(),loud=new RunningSteps(),quiet=new QuietSteps(),glide={x:0,z:0};
  /** What the legs have done since the last step: `wish` is how far they were asked to go, 0–1. And what they did in it. */
  const legs={moving:false,running:false,wish:0,/** where to, in the world */way:{x:0,z:0},/** and how many metres a second one unit of that means */pace:1},gait={moving:false,running:false};
  const kindHere=()=>layout.grid.get(Math.round(camera.position.x/4)+','+Math.round(camera.position.z/4))?.kind;
  /** At a standstill, also inside: the hotel's glide would carry on after a ride. */
  const halt=()=>{legs.moving=legs.running=false;legs.wish=legs.way.x=legs.way.z=0;glide.x=glide.z=0;};
  const spent=()=>{legs.moving=legs.running=false;legs.wish=legs.way.x=legs.way.z=0;};
  const headed=(to:Position,pace:number)=>{legs.way.x=to.x;legs.way.z=to.z;legs.pace=pace;};
  /** Water round the knees, a stagger after a leap. */
  const slowed=()=>works?.pace(camera.position,now.elevation)??1;
  /** In the first court of these two places one walks on slabs a finger under the water. */
  const wading=stage==='shrine'||stage==='abyss';
  const footing=()=>{const i=layout.structures.at(Math.round(camera.position.x/4),Math.round(camera.position.z/4));return i<0?kindHere():wading&&layout.structures.placed[i].kind==='court'?'pond':'passage';};
  const stay=(p:Placed)=>({x:p.x,y:p.y,z:p.z,running:false});
  /** A clock that has lost its way moves nobody; let through, it would leave the eyes and the breath without a value for good. */
  const passed=(dt:number)=>dt>0?dt:0;
  /** Where somebody is who does not walk: through the gate, on the lift, on the cart. */
  const carried=(dt:number)=>{
    if(goal.completed)return stay(camera.position);
    if(!riding(place))return null;
    posture.reset();stamina.step(dt,false,false,false);halt();hands.release();return stay(elevator?.riding||works?.riding?camera.position:circus!.snapshot().cart);
  };
  const uphill=(way:Position)=>now.elevation<.5?paceAhead(raised,camera.position.x,camera.position.z,way.x,way.z):1;
  const arrive=(to:Position,asked:boolean,allowed:boolean,wish:number,dt:number)=>{
    legs.moving=hypot2(to.x-camera.position.x,to.z-camera.position.z)>.0001;legs.running=allowed&&legs.moving;legs.wish=Math.min(1,wish);
    stamina.step(dt,asked,legs.moving,legs.running);now.elevation=floorHeightAt(to,now.elevation);if(now.elevation<.5)low.step(to.x,to.z);
    return {x:to.x,y:now.elevation+posture.step(dt)-(works?.dip??0),z:to.z,running:legs.running};
  };
  return {
    stamina,legs,gait,kindHere,halt,
    /** By input −1…1. The hotel walks through here, and so does whoever has no use for a body with mass. */
    move(x:number,z:number,yaw:number,sprint:boolean,dt:number){
      dt=passed(dt);const ride=carried(dt);if(ride)return ride;
      ground.refresh();if(hands.waiting)hands.walk({x:0,z:0},dt);
      if(low.forced)sprint=false;const wish=hypot2(x,z),allowed=posture.resolve(sprint,wish>.05)&&stamina.canSprint,way=worldVelocity({x,z},yaw);let pace=(posture.crouching?CROUCH_PACE:1)*uphill(way)*slowed();
      if(hotel){const blend=1-Math.exp(-dt*STROLL.glide);glide.x+=(x-glide.x)*blend;glide.z+=(z-glide.z)*blend;x=glide.x;z=glide.z;pace*=allowed?STROLL.run:STROLL.walk;}
      headed(way,(allowed?SPRINT_SPEED:WALK_SPEED)*pace);
      return arrive(movePlayer(camera.position,x,z,yaw,allowed,dt*pace,now.walls),sprint,allowed,wish,dt);
    },
    /** By velocity: `v` in m/s, seen from the view. Doors answer this body. */
    travel(v:Position,heading:number,running:boolean,dt:number){
      dt=passed(dt);const ride=carried(dt);if(ride)return ride;
      ground.refresh();
      if(low.forced){running=false;v=low.keep(v);}const speed=hypot2(v.x,v.z),allowed=posture.resolve(running,speed>MOVING)&&stamina.canSprint,slow=(posture.crouching?CROUCH_PACE:1)*uphill(worldVelocity(v,heading))*slowed(),wish=worldVelocity({x:v.x*slow,z:v.z*slow},heading);
      hands.walk(wish,dt);headed(wish,1);
      const k=(allowed?hands.pace:1)/SPRINT_SPEED;
      return arrive(movePlayer(camera.position,wish.x*k,wish.z*k,0,true,dt,now.walls),running,allowed,speed/WALK_SPEED,dt);
    },
    /** A gate has closed on the visitor and pushes them out of its way. */
    push(to:Position){camera.position.x=to.x;camera.position.z=to.z;},
    /** Lift or cart have set the visitor down on a floor. */
    carry(to:Placed,floor:number){camera.position.set(to.x,to.y,to.z);now.elevation=floor;halt();},
    /** The steps of this moment: what the visitor hears of them, and what the masks do. */
    step(dt:number){
      enemies.playerMoving=legs.moving;enemies.playerRunning=legs.running;enemies.playerCrouching=posture.crouching;
      // Tiles talk: on them every step but a crouched one is as loud as a run.
      const heard=loud.update(dt,legs.running||legs.moving&&!posture.crouching&&!!works?.loud(camera.position,now.elevation),legs.moving);
      if(heard&&now.awake)enemies.hear(camera.position,now.elevation,noiseHear('steps',now.hearers,enemies.difficulty.search,now.omen.runHearing*(works?.hush(camera.position,now.elevation)??1)));
      if(quiet.update(dt,legs.moving&&!legs.running,posture.crouching)||heard)cues.push({kind:'step',surface:surfaceFor(stage,footing(),now.elevation),pace:heard?'run':posture.crouching?'crouch':'walk'});
      gait.moving=legs.moving;gait.running=legs.running;spent();
    },
    toggleCrouch(on?:boolean){if(!goal.completed&&!riding(place))low.toggle(on);return posture.crouching;},
    /** On its feet and rested, as after a capture and at the start of a run. */
    reset(){posture.reset();low.reset();stamina.reset();halt();gait.moving=gait.running=false;},
  };
}
export type Body=ReturnType<typeof createBody>;
