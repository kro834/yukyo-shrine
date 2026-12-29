import {captureCause,type CaptureCause} from './capture-cause.ts';
import {isFinale} from './enemy-traits.ts';
import {key} from './corridor-plans.ts';
import {dropHeld,scatterDropped} from './magatama.ts';
import {gatedCells,landingOf} from './movers.ts';
import type {Position} from './movement.ts';
import type {Altar} from './run-altar.ts';
import type {Body} from './run-body.ts';
import type {RunDoors} from './run-doors.ts';
import type {Finale} from './run-finale.ts';
import type {Finds} from './run-finds.ts';
import type {Ground} from './run-ground.ts';
import type {RunNight} from './run-night.ts';
import type {RunProgress} from './run-progress.ts';
import {apart,type Moment,type Place} from './run-state.ts';
import type {Threat} from './run-threat.ts';
import type {Tools} from './run-tools.ts';
import {segmentBlocked,type Enemy} from './shrine-gameplay.ts';
import {SPAWN} from './shrine-layout.ts';
import {pointHits} from './spatial.ts';
import {floorBand} from './vertical-layout.ts';
import {CaptureStreak,dollWaking,wakingPoint,type Homeward} from './waking.ts';
/** The mask that keeps watch over a fallen bundle: from how far it comes, how long it looks about there. */
const GUARD={within:64,seconds:40,branches:3};
/** Metres from where the bell found the visitor: beyond the distance the warning asks for, the bell is no longer to blame. */
const BELL_NEAR=24;
/** Room to stand in. */
const BODY=.6;
const EYES=1.68;
type Parts={run:RunProgress;ground:Ground;hands:RunDoors;body:Body;tools:Tools;night:RunNight;finds:Finds;altar:Altar;finale:Finale;threat:Threat};
/** The visitor is caught: why, what falls, who guards it, and where they come to. */
export function createCapture({camera,layout,enemies,pursuer,goal,beads,mirrors,torch,elevator,circus,random,cues,search,works}:Place,now:Moment,{run,ground,hands,body,tools,night,finds,altar,finale,threat}:Parts,areaAt:(p:Position)=>'blue'|'red'){
  let streak=new CaptureStreak();const report={dropped:0,scattered:0,cause:'near' as CaptureCause,items:false};
  /** Whoever stood nearest and was running after them. */
  const catcher=()=>{
    let best:Enemy|null=null,nearest=Infinity;
    for(const e of enemies.actors){const d=apart(e.position,camera.position);if(!e.dormant&&e.brain.mode==='chase'&&Math.abs(e.floor-now.elevation)<1&&d<nearest){best=e;nearest=d;}}
    return best??enemies.actors[0];
  };
  /** Deep water, a crouching passage, the cell of a gate, a bridge that a bell can shut: nobody wakes there and nothing is left lying there. */
  const gated=gatedCells(layout.movers,layout.plan),barred=(p:Position)=>layout.structures.reserved(Math.round(p.x/4),Math.round(p.z/4))||gated.has(key(Math.round(p.x/4),Math.round(p.z/4)));
  const nodeNear=(p:Position,floor:number,within=6)=>enemies.nodesNear(p,floor,within).filter(n=>floor>0||!barred(n)).sort((a,b)=>apart(a,p)-apart(b,p))[0];
  /** Held beads fall where the visitor stood, or beside the stair they stood on. Offered ones stay on the altar. */
  const drop=(at:Position,floor:number):Position=>{
    // No gate opens to whoever wants in: from a gated bridge the bundle rolls to the landing of the nearer bank.
    const bank=floor<1?landingOf(layout.movers,layout.plan,at.x,at.z):null;if(bank)at={x:bank[0]*4,z:bank[1]*4};
    const node=floor<1&&barred(at)?nodeNear(at,floor,40):Math.abs(now.elevation-floor)>.05?nodeNear(at,floor):undefined,point=node??at;
    report.scattered=scatterDropped(beads);report.dropped=dropHeld(beads,point,floor);finds.fell();return point;
  };
  /** The nearest mask is sent to the bundle, never the one that keeps the gold: it would stray too far from its post. */
  const sendGuard=(bundle:Position,floor:number)=>{
    let guard:Enemy|null=null,nearest:number=GUARD.within;
    for(const e of enemies.actors){const d=apart(e.position,bundle);if(e!==pursuer&&!e.dormant&&!isFinale(e.kind)&&Math.abs(floorBand(e.floor)-floor)<.3&&d<nearest){guard=e;nearest=d;}}
    if(guard)enemies.attend(guard,bundle,floor,GUARD.seconds*enemies.difficulty.search,GUARD.branches);
  };
  /** Where one may be laid down at all. The house does not change, so the list is made once. */
  let beds:Position[]|null=null;
  /** Exactly one draw, whatever the house looks like: the last night of a seed depends on it. */
  const wakeSomewhere=(at:Position,bundle:Position|null,home:Homeward|null):Position=>{
    const start=bundle&&nodeNear(bundle,0),walk=start?enemies.pathsTo(start,0):()=>Infinity;
    beds??=[...enemies.nodes.values()].filter(p=>!barred(p));
    return wakingPoint({nodes:beds,home,capture:at,homes:enemies.actors.filter(e=>!e.dormant).map(e=>e.home),bundle:start??null,walk,clear:(a,b)=>!segmentBlocked(a,b,ground.visitor),blue:p=>areaAt(p)==='blue',free:p=>!pointHits(ground.visitor,p.x,p.z,BODY)},random())??SPAWN;
  };
  return {
    report,
    seize(){
      cues.push({kind:'caught'});
      const at={x:camera.position.x,z:camera.position.z},floor=ground.storey,wasFinale=!!enemies.finalKind,doll=now.fx.doll;
      const rung=night.clock.origin;report.cause=captureCause(catcher(),enemies.patrolClock,torch.visible,!rung||apart(rung,at)<=BELL_NEAR);report.items=!doll&&tools.bag.bell+tools.bag.ward+mirrors.count>0;report.dropped=report.scattered=0;
      // The last pursuer wants the visitor and not what he carries: the beads stay in the hand, or he would have to run back for them.
      let bundle=at;if(doll)altar.spendDoll();else{if(!wasFinale)bundle=drop(at,floor);tools.lose();}
      hands.reset();body.reset();elevator?.reset();circus?.reset();works?.release();now.elevation=0;run.defeated();enemies.reset();altar.sync();ground.refresh();
      const calm=streak.add(run.elapsed,now.mode);night.captured(calm,wasFinale&&!goal.unlocked);threat.captured(calm);const home=finale.captured(wasFinale?{x:at.x,z:at.z,floor}:null);search.captured();
      if(report.dropped)sendGuard(bundle,floor);
      const to=doll?dollWaking(goal.altar):wakeSomewhere(at,report.dropped&&floor<1?bundle:null,home);
      camera.position.set(to.x,EYES,to.z);camera.rotation.set(0,doll?Math.PI:0,0);
    },
    reset(){streak=new CaptureStreak();report.dropped=report.scattered=0;report.cause='near';report.items=false;},
  };
}
