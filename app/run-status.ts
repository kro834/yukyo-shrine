import {STAIRS} from './annex.ts';
import type {AreaColor} from './area-rules.ts';
import {enemyDirection,enemyFloorHint} from './enemy-direction.ts';
import type {Signals as HintSignals} from './guidance.ts';
import type {Bearing,HudWorld} from './hud-sample.ts';
import {cellIndex} from './ink-map.ts';
import type {ItemKind} from './item-bag.ts';
import type {Position} from './movement.ts';
import {PHASE_NAMES} from './night-clock.ts';
import {objective} from './objective.ts';
import type {Altar} from './run-altar.ts';
import type {Body} from './run-body.ts';
import type {RunDoors} from './run-doors.ts';
import type {Finale} from './run-finale.ts';
import type {Finds} from './run-finds.ts';
import type {Ground} from './run-ground.ts';
import type {RunNight} from './run-night.ts';
import type {RunProgress} from './run-progress.ts';
import type {Reach} from './run-reach.ts';
import {apart,type Moment,type Place} from './run-state.ts';
import type {Threat} from './run-threat.ts';
import type {Tools} from './run-tools.ts';
import {TIME_STOP_RECHARGE} from './time-stop.ts';
import {HIGH_STAIRS} from './vertical-layout.ts';
/** What only the world knows and only a hint needs. */
export type HintFacts=Pick<HintSignals,'eyes'|'pressure'|'door'|'bellDistance'|'lantern'|'lanternRead'|'blueDoor'|'inked'>;
type Parts={run:RunProgress;ground:Ground;hands:RunDoors;body:Body;tools:Tools;night:RunNight;finds:Finds;altar:Altar;finale:Finale;threat:Threat;reach:Reach;areaAt:(p:Position,floor?:number)=>AreaColor};
/** Both ends of every flight, where it begins to climb or to descend. */
const FLIGHTS=[...STAIRS.map(s=>({...s,low:0,high:4.8})),...HIGH_STAIRS.map(s=>({...s,low:4.8,high:9.6}))].flatMap(s=>{const x=(s.minX+s.maxX)/2;return [{x,z:s.minZ-2,floor:s.low,up:true},{x,z:s.maxZ+2,floor:s.high,up:false}];});
/** Metres within which a shut door is worth a hint, and a cell of the plan. */
const HINTED=7,CELL=4;
/** Everything the page reads. It asks in every frame, so each answer is one object, filled anew: whoever wants to keep one copies it. */
export function createStatus(place:Place,now:Moment,{run,ground,hands,body,tools,night,finds,altar,finale,threat,reach,areaAt}:Parts){
  const {stage,camera,doors,enemies,goal,mirrors,torch,circusPlan,placeName,search}=place;
  const counts={blue:0,red:0,gold:0,blueOffered:0,redOffered:0,goldOffered:0,unlocked:false,finale:null as HudWorld['finale'],areaName:'',area:'blue' as AreaColor,dropped:0,surplus:{blue:0,red:0}};
  const hour={phase:0 as 0|1|2,name:'',state:'calm' as RunNight['clock']['state'],left:0,warningIn:Infinity,fraction:0,tolls:0,startTolls:0,sleeping:0,reward:null as ItemKind|null,clearPhase:null as 0|1|2|null};
  const powers={burst:{left:0,total:0,struck:false},stop:{active:0,left:0,total:TIME_STOP_RECHARGE},mirror:{count:0,active:0},bell:0,ward:0};
  const wind={enabled:false,value:1,exhausted:false};
  const breath={progress:0,remaining:0,breath:0 as 0|1|2|3},hints:HintFacts={eyes:0,pressure:0,door:false,bellDistance:null,lantern:false,lanternRead:false,blueDoor:false,inked:0};
  const signs={torii:{angle:0,distance:0},bundle:{angle:0,distance:0,count:0},stairs:{angle:0,distance:0,up:false},station:{angle:0,distance:0,name:''},toll:{angle:0,distance:0}};
  const marks:ReturnType<HudWorld['marks']>={torii:null,bundle:null,stairs:null,station:null,toll:null,reading:null};
  type Shadow={id:number;angle:number;distance:number;stunned:boolean;level:'above'|'below'|'same';chasing:boolean;dormant:boolean};
  const pool:Shadow[]=[],shadows:Shadow[]=[];
  const toward=<T extends Bearing>(sign:T,p:Position)=>{const d=enemyDirection(camera.position,p,camera.rotation.y);sign.angle=d.angle;sign.distance=d.distance;return sign;};
  /** The way home shows to whoever carries something there, or has somewhere to go; in a nightmare only in the dark. */
  const homeward=()=>{if(now.mode==='nightmare'&&torch.visible)return false;const b=finds.inHand();return now.mode==='gallery'||goal.unlocked||b.blue+b.red+b.gold>0;};
  const flight=()=>{
    let best:(typeof FLIGHTS)[number]|null=null,near=Infinity;
    for(const f of FLIGHTS){const d=apart(f,camera.position);if(Math.abs(f.floor-now.elevation)<.6&&d<near){best=f;near=d;}}
    if(!best)return null;signs.stairs.up=best.up;return toward(signs.stairs,best);
  };
  const station=()=>{
    if(!circusPlan||now.elevation>2.2)return null;
    let best=circusPlan.stations[0];for(const s of circusPlan.stations)if(apart(s.exit,camera.position)<apart(best.exit,camera.position))best=s;
    signs.station.name=best.name;return toward(signs.station,best.exit);
  };
  /** A shut door close by, in a blue district, whose other side nobody has seen: there the light seeps through. */
  const blueDoor=()=>{
    const ink=search.map()?.inks[Math.round(ground.storey/4.8)];if(!ink||areaAt(camera.position,now.elevation)!=='blue')return false;
    return search.glow.doors.some(d=>{
      if(Math.abs(d.floor-ground.storey)>=1||apart(d,camera.position)>HINTED||doors.states[d.index].open)return false;
      const far=(d.alongX?camera.position.z<d.z:camera.position.x<d.x)?CELL/2:-CELL/2,cell=cellIndex(Math.round((d.x+(d.alongX?0:far))/CELL),Math.round((d.z+(d.alongX?far:0))/CELL));
      return cell>=0&&!ink.level[cell];
    });
  };
  const collection=()=>{
    const c=counts,b=finds.inHand();c.blue=b.blue;c.red=b.red;c.gold=b.gold;c.blueOffered=goal.blueOffered;c.redOffered=goal.redOffered;c.goldOffered=goal.goldOffered;c.unlocked=goal.unlocked;
    c.finale=enemies.finalKind;c.areaName=placeName(camera.position,now.elevation);c.area=areaAt(camera.position,now.elevation);c.dropped=finds.dropped;c.surplus.blue=goal.surplus.blue;c.surplus.red=goal.surplus.red;return c;
  };
  const riteStatus=()=>{if(!goal.riteActive)return null;breath.progress=goal.rite/goal.riteSeconds;breath.remaining=goal.riteSeconds-goal.rite;breath.breath=goal.breath;return breath;};
  let blueSeen=-1;
  return {
    get playMode(){return now.mode;},get stage(){return stage;},get finale(){return enemies.finalKind;},get completed(){return goal.completed;},
    get crouching(){return now.posture.crouching;},get running(){return body.gait.running;},get lit(){return torch.visible;},
    get held(){return tools.stop.active||run.state==='stunned';},
    collection,riteStatus,
    place:()=>search.place(camera.position,now.elevation),
    objective:()=>objective(now.mode,{...collection(),omen:finale.omenLeft>0,rite:riteStatus(),inRing:finale.inRing(),search:search.line(camera.position,now.elevation,run.elapsed)||undefined}),
    focus:()=>reach.focus,known:()=>threat.known,noticeLevel:threat.noticeLevel,
    nightStatus(){
      const h=hour,{clock}=night;h.phase=clock.phase;h.name=PHASE_NAMES[clock.phase];h.state=clock.state;h.left=clock.left;h.warningIn=clock.warningIn(run.elapsed);h.fraction=clock.fraction;h.tolls=clock.tolls;h.startTolls=clock.config.startTolls;
      h.sleeping=night.asleep;h.reward=night.reward;h.clearPhase=night.finalePhase;return h;
    },
    abilities(){
      const p=powers;p.burst.left=tools.flash.remaining;p.burst.total=tools.flash.total;p.burst.struck=now.fx.burstSealed;p.stop.active=tools.stop.remaining;p.stop.left=tools.stop.cooldown;
      p.mirror.count=mirrors.count;p.mirror.active=mirrors.remaining;p.bell=tools.bag.bell;p.ward=tools.bag.ward;return p;
    },
    staminaStatus(){const {enabled,value,exhausted}=body.stamina;wind.enabled=enabled;wind.value=value;wind.exhausted=exhausted;return wind;},
    marks(){
      const m=marks,bundle=finds.bundle;m.torii=homeward()?toward(signs.torii,goal.altar):null;m.bundle=bundle&&toward(signs.bundle,bundle.position);if(m.bundle)m.bundle.count=finds.dropped;
      m.stairs=flight();m.station=station();m.toll=night.spot&&toward(signs.toll,night.spot);m.reading=search.reading(camera.position);return m;
    },
    pactStatus:()=>altar.bound,
    /** The masks as the mirror shows them; nothing without it. */
    enemyDirections(){
      shadows.length=0;if(!mirrors.active||now.mode==='gallery')return shadows;
      for(const e of enemies.actors){
        const s=pool[shadows.length]??={id:0,angle:0,distance:0,stunned:false,level:'same',chasing:false,dormant:false};
        s.id=e.id;s.stunned=e.brain.mode==='stunned';s.level=enemyFloorHint(now.elevation,e.floor);s.chasing=e.brain.mode==='chase';s.dormant=!!e.dormant;shadows.push(toward(s,e.position));
      }
      return shadows;
    },
    hintFacts(){
      const h=hints,{spot}=night,front=now.hunted?hands.front:null;h.eyes=search.eyes;h.pressure=run.pressure;h.door=!!front?.open||now.hunted&&!!hands.behind;
      h.bellDistance=spot&&night.clock.originFloor===ground.storey?apart(spot,camera.position):null;h.lantern=reach.focus?.kind==='lantern';h.lanternRead=search.reading(camera.position)!==null;
      // Doors do not run away: five times a second is enough.
      const slot=Math.floor(run.elapsed*5);if(slot!==blueSeen){blueSeen=slot;h.blueDoor=h.lanternRead&&blueDoor();}
      let inked=0;for(const ink of search.map()?.inks??[])inked+=ink.revision;h.inked=inked;return h;
    },
  };
}
export type Status=ReturnType<typeof createStatus>;
