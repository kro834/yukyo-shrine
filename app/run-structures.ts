import {hypot2} from './spatial.ts';
import {UPPER_HEIGHT} from './annex.ts';
import {machineHear} from './attention.ts';
import type {Obstacle,Position} from './movement.ts';
import {CROUCH_EYE,STAND_EYE as EYES} from './posture.ts';
import type {Moment,Place} from './run-state.ts';
import {seededRandom} from './seeded-random.ts';
import {createStructureRuntime} from './structures/index.ts';
import {Den} from './structures/kinds/azekura.ts';
import type {Follower,Send} from './structures/ride.ts';
import type {RuleContext,StructureCue} from './structures/types.ts';
/** How fast somebody straightens up who has pressed while he was crouching: as `Posture` does it. */
const RISE=11;
/** Seconds in which the machines refuse on the very first night. */
const BOUND=180;
/** Metres to which a structure is heard, its running water, and to which its stillness reaches. */
const EARSHOT=70,WASH=26,STILL=8;
const RULES=0x2c7d15;
/** What the rules ask of the bell. */
type Bell={strike(at:Position):boolean;rest(seconds:number):void;readonly clock:{readonly phase:0|1|2}};
/** The structures while a run lasts: what their machines ask of masks, bell, lamps and ear, and what body, ground and hand
 * ask of them. Everything of theirs lies on the ground floor; whoever stands on a deck above is none of their business. */
export function createRunStructures({seed,stage,camera,layout,enemies,signals,cues,search,house,raised}:Place,now:Moment){
  const plan=layout.structures,here=camera.position,told=new Set<string>();
  let random=seededRandom((seed^RULES)>>>0),looked=0,spun=0,/** Metres his eyes are still below their height since he was carried off. */bow=0,carried=false;
  /** Told later: the night is made after the ground, which has to know the gates. */
  const own:{night:Bell|null;lessMotion:boolean}={night:null,lessMotion:false};
  const ctx:RuleContext={
    random:()=>random(),
    hear(at,{radius,limit,cause}){
      if(!now.awake)return;const o=machineHear(radius,limit,now.hearers,enemies.difficulty.search);
      enemies.hear(at,0,o);if(cause==='hoist')enemies.hear(at,UPPER_HEIGHT,o);
    },
    strike:at=>own.night?.strike(at)??false,rest(seconds){own.night?.rest(seconds);},
    // A lamp that has gone out for good stays out.
    power(lamp,candela,seconds){for(const id of house?.namedLamps.get(lamp)??[]){search.power(id,candela>0);if(!search.dead.has(id))signals.lamp?.(id,candela/(house!.lamps[id].power||1),seconds);}},
    cue(name:StructureCue,at){
      const dx=at.x-here.x,dz=at.z-here.z,distance=hypot2(dx,dz);if(distance>EARSHOT)return;
      const a=Math.atan2(dx,-dz)+camera.rotation.y;cues.push({kind:'structure',name,distance,angle:Math.atan2(Math.sin(a),Math.cos(a)),...(name==='creak'?{height:raised(at.x,at.z)??0}:{})});
    },
    say(line,oncePerRun){if(oncePerRun){if(told.has(line))return;told.add(line);}cues.push({kind:'say',line});},
    masksNear(at,metres){if(!now.awake)return 0;let n=0;for(const e of enemies.actors)if(e.floor<.5&&hypot2(e.position.x-at.x,e.position.z-at.z)<=metres)n++;return n;},
    phase:()=>own.night?.clock.phase??0,
  };
  const run=createStructureRuntime(plan,ctx,()=>own.lessMotion),masks:Follower[]=[],low=()=>now.elevation<.5,store=plan.placed.findIndex(p=>p.kind==='azekura');
  enemies.standIn=p=>run.standIn(p);enemies.den=store<0?null:new Den(plan.placed[store],()=>run.state(store)===1);
  const send:Send=(id,to,wait,seconds)=>enemies.carry(id,to,wait,seconds);
  /** The mask on the visitor's heels leaps after him, and none is left standing in a gate. */
  const herd=(live:number)=>{
    if(!now.awake)return;const {actors}=enemies;masks.length=Math.min(masks.length,actors.length);
    for(let i=0;i<actors.length;i++){
      const e=actors[i],m=masks[i]??={id:0,x:0,z:0,floor:0,chasing:false};
      if(e.floor<.5&&!enemies.flights.has(e.id)){const out=run.evict(e.position,live,e.kind==='mire'?'visitor-low':'masks');if(out){e.position.x=out.x;e.position.z=out.z;}}
      m.id=e.id;m.x=e.position.x;m.z=e.position.z;m.floor=e.floor;m.chasing=!e.dormant&&e.brain.mode==='chase';
    }
    run.follow(live,masks,here,send);
  };
  /** Nothing turns or falls while time stands still: whoever laid hand on a machine then would only spend his stolen seconds in it. */
  const still=()=>now.mode!=='gallery'&&!now.awake,settled=()=>{spun=bow=0;carried=false;};
  const place={x:0,y:0,z:0,floor:0},murmur={stream:0,stillness:0},seen=(cell:number)=>signals.seen?.(((cell>>7)-64)*4,((cell&127)-64)*4)??false;
  const streams=plan.placed.filter(p=>p.kind==='suisha').map(p=>p.centre),hushed=plan.placed.filter(p=>p.kind==='grand'||p.kind==='court'&&stage==='shrine');
  return {
    set night(bell:Bell){own.night=bell;},set lessMotion(on:boolean){own.lessMotion=on;},
    get riding(){return run.riding;},get dropping(){return run.dropping;},sightDoors:run.sightDoors,veils:(blinds:readonly Obstacle[])=>run.veils(blinds),
    /** `small`: for those that crawl anyway, and for every eye. */
    gates:(who:'visitor'|'masks'|'small'):Obstacle[]=>run.gates(who==='small'||who==='visitor'&&now.posture.crouching?'visitor-low':who),
    prompt:()=>still()?'':run.prompt(here,now.elevation,!now.posture.crouching),interact:()=>!still()&&run.interact(here,now.elevation),
    pace:(p:Position,elevation:number)=>elevation<.5?run.pace(p):1,
    /** Factor on the noise the visitor makes: steps, doors and slams ask for it themselves. */
    hush:(p:Position,elevation:number)=>elevation<.5?run.hush(p.x,p.z):1,
    loud:(p:Position,elevation:number)=>elevation<.5&&run.zone('loud',p.x,p.z)>0,
    zone:(kind:Parameters<typeof run.zone>[0],p:Position)=>run.zone(kind,p.x,p.z),
    get dip(){return run.dip;},
    /** Where the visitor is carried to in this step, eyes included; null while he stands on his own feet. The picture lifts
     * whoever is over a raised floor, so that much of the height is left to it. */
    step(live:number,way:Position,felt?:number){
      const ride=run.step(live,here,now.elevation,way,felt);
      if(run.surveyed.size>looked){looked=run.surveyed.size;search.survey(here);}
      herd(live);
      if(!ride){carried=false;return null;}
      // Asked before his posture is taken from him: the first picture of a ride begins where his eyes were in the last one before it.
      bow=carried?bow*Math.exp(-RISE*live):Math.max(0,Math.min(EYES-CROUCH_EYE,EYES+now.elevation-here.y));carried=!ride.done;
      if(!own.lessMotion)spun+=(ride as {yaw?:number}).yaw??0;place.x=ride.x;place.y=ride.y+EYES-bow-(ride.floor<.5?raised(ride.x,ride.z)??0:0);place.z=ride.z;place.floor=ride.floor;return place;
    },
    /** Radians by which a machine has turned the visitor since the last question. */
    takeTurn(){const t=spun;spun=0;return t;},
    evict:(live:number)=>low()?run.evict(here,live,now.posture.crouching?'visitor-low':'visitor'):null,
    settle(live:number){run.settle(seen,here,live);},
    toll(count:1|2|3){run.toll(count);},finale(){run.finale();},/** Caught: also the rest of a turn of the head stays where he was taken. */release(){settled();run.release();},
    pose:(placed:number,group:string,out:Float32Array)=>run.pose(placed,group,out),snapshot:()=>run.snapshot(),
    /** For the ear: water and a wheel near by, and the places that swallow the tone of the house. One reused object. */
    murmur(){
      murmur.stream=murmur.stillness=0;if(!low())return murmur;
      for(const p of streams)murmur.stream=Math.max(murmur.stream,1-hypot2(p.x-here.x,p.z-here.z)/WASH);
      for(const p of hushed)for(const c of p.cells){const d=Math.max(Math.abs(c.x*4-here.x),Math.abs(c.z*4-here.z))-2;murmur.stillness=Math.max(murmur.stillness,Math.min(1,1-d/STILL));}
      return murmur;
    },
    /** Dusk: the same seed has the same night. */
    reset(firstNight:boolean){random=seededRandom((seed^RULES)>>>0);told.clear();looked=0;settled();run.reset();run.bind(firstNight?BOUND:0);},
  };
}
export type RunStructures=ReturnType<typeof createRunStructures>;
