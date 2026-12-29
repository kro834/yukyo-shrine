import {createAreaLookup} from './area-rules.ts';
import type {CircusOccupant} from './circus-runtime.ts';
import {enemyDirection} from './enemy-direction.ts';
import {mannerStands} from './enemy-manner.ts';
import {FINALE_BALANCE,isFinale} from './enemy-traits.ts';
import type {AltarState} from './goal-mesh.ts';
import {MoverRuntime,type Body as Pusher,type HouseCue,type NightState} from './mover-motion.ts';
import type {Obstacle,Position} from './movement.ts';
import {passageShut,passages} from './movers.ts';
import {modeAids,noticeRules,type PlayMode} from './play-mode.ts';
import {createAltar} from './run-altar.ts';
import {createBody} from './run-body.ts';
import {createCapture} from './run-capture.ts';
import {createRunDoors} from './run-doors.ts';
import {createFinale} from './run-finale.ts';
import {createFinds} from './run-finds.ts';
import {createGround} from './run-ground.ts';
import {createNight} from './run-night.ts';
import {OMENS,omenMultiplier,omenParams,type OmenId} from './run-omens.ts';
import {RunProgress,type ThreatState} from './run-progress.ts';
import {createReach} from './run-reach.ts';
import {createMoment,riding,type Place as Site} from './run-state.ts';
import {createStatus} from './run-status.ts';
import {createRunStructures} from './run-structures.ts';
import {createThreat} from './run-threat.ts';
import {createTools} from './run-tools.ts';
import {GOAL} from './shrine-goal.ts';
import {hypot2,rayHits} from './spatial.ts';
import {stageRules} from './stage-profile.ts';
import type {MoodInput} from './screen-mood.ts';
import type {Run,RulesView,SearchStep} from './world-contract.ts';
/** Longest moment that is played in one piece. The page never asks for more; whatever else does gets a short one, not a broken run. */
const LONGEST=.15;
/** 契り: the altar asks for more than beads. */
const PACTS_ON=true;
/** Height of the eyes over a floor. */
const EYES=1.68;
/** Up to here, in metres, one hears a leaf, a gate, a blind; and never more than so many at once, for a bell moves thirty gates. */
const HEARD:Readonly<Record<HouseCue['what'],number>>={leaf:14,gate:36,blind:36},AT_ONCE=3;
/** The visitor has seen a gate change over: from how near, within which half angle, and for how many milliseconds it is news. */
const SWAP={near:26,view:Math.cos(.75),news:25000} as const;
/** What the edge of the picture shows for what the visitor knows. */
const MOOD:Readonly<Record<ThreatState,MoodInput['state']>>={quiet:'none',hidden:'none',noticed:'gaze',search:'search',chase:'chase',frozen:'held',stunned:'stunned'};
const joined=<A extends object,B extends object>(a:A,b:B)=>Object.defineProperties({},{...Object.getOwnPropertyDescriptors(a),...Object.getOwnPropertyDescriptors(b)}) as A&B;
/** A run through the house: what the visitor does, and what the masks, the night and the altar answer. Each part of it has a
 * module of its own; here they are put together, and here stands the order of one step. Nothing here draws. */
export function createRules(site:Site){
  const now=createMoment(),works=createRunStructures(site,now),movers=new MoverRuntime(site.layout.movers),place:Site={...site,works,movers};
  const {stage,seed,camera,layout,doors,enemies,goal,notes,mirrors,torch,elevator,circus,search,signals,cues}=place;
  const run=new RunProgress(),areaAt=createAreaLookup(layout.walked);
  const ground=createGround(place,now),hands=createRunDoors(place,now,ground),body=createBody(place,now,ground,hands),tools=createTools(place,now,ground,run,areaAt);
  const night=createNight(place,now,run,tools);works.night=night;
  const finds=createFinds(place,now,run,night,tools),altar=createAltar(place,now,{hands,finds,night,tools},PACTS_ON);
  const finale=createFinale(place,now,{run,ground,night,tools,finds,altar}),threat=createThreat(place,now,run,night,tools),reach=createReach(place,now,{ground,hands,body,finds,altar});
  const capture=createCapture(place,now,{run,ground,hands,body,tools,night,finds,altar,finale,threat},areaAt);
  const status=createStatus(place,now,{run,ground,hands,body,tools,night,finds,altar,finale,threat,reach,areaAt});
  // `clock`: milliseconds in which time was running; it stands still while time is stopped.
  let clock=0,breathless=false,firstNight=false,/** a shadow has been met on this night */taught=false,omens:readonly OmenId[]=[];
  const syncStamina=()=>body.stamina.setEnabled(breathless||modeAids(now.mode).staminaForced);

  // ---- One step ---------------------------------------------------------------------------------------------------------
  const crowd:CircusOccupant[]=[];
  /** Who stands where the machines of the circus want to go. */
  const occupants=()=>{
    let n=0;const stand=(x:number,z:number,y:number)=>{const o=crowd[n]??={x:0,z:0,y:0};n++;o.x=x;o.z=z;o.y=y+EYES;};
    if(!circus!.riding)stand(camera.position.x,camera.position.z,now.elevation);
    // A sleeper on the rails would hold a passenger for good: no bell wakes it as long as somebody rides.
    if(now.mode!=='gallery'&&stage!=='mountain')for(const e of enemies.actors)if(!e.dormant||!circus!.riding)stand(e.position.x,e.position.z,e.floor);
    crowd.length=n;return crowd;
  };
  /** Everybody who can push a leaf of the house or stand in its way; one list, and one body each for as long as the house stands. */
  const pushers:Pusher[]=[],pool:Pusher[]=[],hourNow:NightState={live:0,firstNight:false,tolls:0,phase:0,warning:false,origin:null,chased:false,finale:false};
  const pusher=(i:number,p:Position)=>{const b=pool[i]??={x:0,z:0,vx:0,vz:0,visitor:false};pushers[i]=b;b.x=p.x;b.z=p.z;return b;};
  const gather=(live:number)=>{
    const {legs}=body;let n=0;
    // On the ground floor only: whoever walks upstairs at the same place opens nothing down here.
    if(now.elevation<.5){const b=pusher(n++,camera.position);b.visitor=true;b.still=false;b.vx=legs.way.x*legs.pace;b.vz=legs.way.z*legs.pace;b.wait=undefined;b.into=-1;}
    if(now.mode!=='gallery')for(const e of enemies.actors){
      if(e.floor>=.5)continue;
      const b=pusher(n++,e.position),still=live<=0||!!e.dormant||e.brain.mode==='stunned'||(e.wakeIn??0)>0,walks=!still&&!mannerStands(e.manner)&&!e.stand&&!((e.wakeTurn??0)>0);
      b.visitor=false;b.still=still;b.vx=walks?Math.sin(e.facing):0;b.vz=walks?Math.cos(e.facing):0;b.wait=isFinale(e.kind)?FINALE_BALANCE[e.kind].doorDelay:undefined;b.into=enemies.boundFor(e);
    }
    pushers.length=n;return pushers;
  };
  let ways=movers.open,news=0;
  /** Which bridges the masks may count on. */
  const openWays=()=>{ways=movers.open;const sheet=search.map();if(sheet)sheet.open=ways;enemies.shutPassages(p=>passageShut(p,ways),layout.movers.pairs.length*2);};
  const inSight=(p:Position)=>{
    const {x,y,z}=camera.position,dx=p.x-x,dz=p.z-z,d=hypot2(dx,dz),k=Math.max(0,1-.6/Math.max(d,.6));
    return d<=SWAP.near&&(-Math.sin(camera.rotation.y)*dx-Math.cos(camera.rotation.y)*dz)>=SWAP.view*d&&!rayHits(now.walls,x,y,z,x+dx*k,1.5,z+dz*k);
  };
  /** What of it reaches ear and eye. Not one of these cues comes from a mask. */
  const tellHouse=(told:readonly HouseCue[])=>{
    if(!told.length||now.elevation>=.5)return;
    if(!movers.ended&&told.some(c=>c.what==='gate'&&c.by==='bell'&&inSight(c)))news=clock+SWAP.news;
    const near=told.map(c=>({what:c.what,pushed:c.by==='visitor',...enemyDirection(camera.position,c,camera.rotation.y)})).filter(c=>c.distance<=HEARD[c.what]).sort((a,b)=>a.distance-b.distance);
    for(const {what,distance,angle,pushed} of near.slice(0,AT_ONCE))cues.push({kind:'mechanism',house:pushed?{what,distance,angle,pushed}:{what,distance,angle}});
  };
  /** Moon doors, bell gates and blinds. Before the ground is taken in: walls, eyes and bells meet the leaves where they stand now. */
  const stepHouse=(dt:number,live:number)=>{
    const h=hourNow,{clock:bell}=night;h.live=clock/1000;h.firstNight=firstNight&&now.mode!=='gallery';h.tolls=bell.tolls;h.phase=bell.phase;h.warning=bell.state==='warning';h.origin=bell.origin;h.chased=now.hunted;h.finale=!!enemies.finalKind;
    tellHouse(movers.step(dt,live,gather(live),h));enemies.veils=works.veils(movers.veils() as Obstacle[]);
    if(movers.open!==ways){openWays();cues.push({kind:'mechanism',house:{what:'swap',distance:0,angle:0}});}
  };
  enemies.setPassages(passages(layout.movers,layout.plan));openWays();
  const stepRides=(live:number,dt:number)=>{
    const lift=elevator?.step(live);if(lift)body.carry(lift.position,lift.floor);
    const leap=works.step(live,body.legs.way,dt);if(leap)body.carry(leap,leap.floor);else if(!riding(place)){const out=works.evict(live);if(out)body.push(out);}
    if(!circus)return;
    const {position,lure}=circus.step(live,occupants());if(position)body.carry(position,0);
    if(lure&&now.awake)enemies.hear(lure,0);
  };
  const s:SearchStep={dt:0,liveDt:0,position:camera.position,yaw:0,elevation:0,walls:now.walls,torch:false,running:false,move:0,struck:false,finale:false,gallery:false,night:{state:'calm',left:0,phase:0,finale:false,still:false},hearers:0};
  const lookRound=(dt:number,live:number)=>{
    const {legs}=body,{state,left,phase}=night.clock,chased=!!enemies.finalKind;
    s.dt=dt;s.liveDt=live;s.yaw=camera.rotation.y;s.elevation=now.elevation;s.walls=now.walls;s.torch=torch.visible;s.running=legs.running;s.move=legs.wish;s.struck=now.hunted;s.untaught=firstNight&&!taught;s.finale=chased;s.gallery=now.mode==='gallery';s.hearers=now.hearers;
    s.night.state=state;s.night.left=left;s.night.phase=phase;s.night.finale=chased;s.night.still=tools.stop.active;
  };
  /** One moment of the run, in the order in which its parts depend on each other. `dt` drives the hands, `live` what stands
   * still with the time. True when the visitor was caught. */
  const step=(dt:number)=>{
    if(goal.completed)return false;
    dt=dt>0?Math.min(dt,LONGEST):0;
    const live=tools.step(dt),gallery=now.mode==='gallery';clock+=live*1000;now.seconds=clock/1000;
    stepRides(live,dt);stepHouse(dt,live);ground.refresh();lookRound(dt,live);
    const seen=enemies.playerExposure=search.expose(s);
    body.step(dt);hands.sound();
    const doorMoved=hands.step(dt,live);s.walls=now.walls;
    search.look(s,doorMoved);works.settle(live);finds.step();altar.step();search.burn(s);
    finale.stepOmen(live);finale.stepRite(dt,live);
    const caught=now.awake&&!goal.completed&&enemies.update(live,camera.position,ground.masks,now.elevation,ground.upper,seen>0,ground.third,torch.visible)&&!works.dropping;
    if(!caught&&!gallery)tools.stepWards(dt,live);
    const chase=threat.step(dt,live,caught,seen>0);if(chase||threat.notice>0)taught=true;
    if(!caught&&!gallery&&!enemies.finalKind){night.step(live,chase);threat.direct(live);}
    hands.callOut(live);reach.renew();
    if(caught)capture.seize();
    return caught;
  };

  // ---- What the page, the tests and the assistants may ask or do --------------------------------------------------------
  const controls={
    seed,step,
    setView(o:{firstNight:boolean;textScale:number;lessMotion:boolean;softFlash:boolean}){firstNight=o.firstNight;works.lessMotion=o.lessMotion;s.night.lessMotion=o.lessMotion;},
    setMode(mode:PlayMode,opts?:{omens?:readonly OmenId[]}){
      now.mode=mode;omens=mode==='gallery'?[]:[...opts?.omens??[]];now.omen=omenParams(omens);clock=now.seconds=0;taught=false;
      circus?.reset();elevator?.reset();works.reset(firstNight&&mode!=='gallery');if(mode==='gallery')goal.offer({blue:0,red:0,gold:1});
      enemies.difficulty=stageRules(stage,mode);enemies.notice=noticeRules(mode);
      // The masks first: while the last pursuer walks, those of the house are away, and nobody could be laid to sleep among them.
      enemies.reset();run.settle();body.reset();syncStamina();hands.reset();tools.reset();finds.reset();finale.reset();capture.reset();night.reset(firstNight);altar.reset();threat.reset(firstNight);
      movers.reset(firstNight&&mode!=='gallery');enemies.veils=works.veils(movers.veils() as Obstacle[]);openWays();news=0;
      ground.refresh();search.reset(mode,omens);reach.renew();signals.mode?.(mode);
    },
    get riding(){return riding(place);},
    move:body.move,travel:body.travel,takeTurn:works.takeTurn,canRun:()=>body.stamina.canSprint,toggleCrouch:body.toggleCrouch,
    hold:hands.hold,resetHands:hands.release,press:reach.press,
    useItem:tools.use,stopTime:tools.stopTime,useMirror:tools.useMirror,
    /** The same facts, and whether a gate has just changed over before his eyes. */
    hintFacts(){const h:ReturnType<typeof status.hintFacts>&{swapped?:boolean}=status.hintFacts();h.swapped=clock<news;return h;},
    burst(){const before=now.fx.burstSleeps?new Set(enemies.dormantIds):null,hits=tools.burst();if(hits&&before)night.seal(before);return hits;},
    drainCues:()=>cues.drain(),mapSource:()=>search.map(),pact:()=>altar.card,captureReport:()=>capture.report,
  };
  const more={
    runStatus:()=>run.snapshot(),
    omenStatus:()=>({ids:[...omens],multiplier:omenMultiplier(omens),names:omens.map(id=>OMENS[id].name),lines:omens.map(id=>OMENS[id].line)}),
    noteStatus:()=>({found:notes.filter(n=>n.collected).map(n=>n.id),total:notes.length}),
    /** Where the ear is. */
    soundState:()=>({area:body.kindHere()??'hall',elevation:now.elevation,frozen:tools.stop.active,...works.murmur()}),
    circusStatus:()=>circus?.snapshot()??null,
    itemStatus:()=>({bell:tools.bag.bell,ward:tools.bag.ward,placed:tools.wards.placed.length,finaleWard:finale.ward}),
    get burstCooldown(){return tools.flash.remaining;},get timeStopped(){return tools.stop.active;},
    /** Seconds until the last pursuer moves. */
    omenRemaining:()=>finale.omenLeft,
    get obstacles(){return now.walls;},get altarPosition(){return {...goal.altar};},get goalPosition(){return {x:GOAL.x+goal.offset.x,z:GOAL.z+goal.offset.z};},
    /** The three questions of old, for whoever does not care what exactly lies under the hand. */
    nearDoor:()=>!!hands.front,nearAltar:()=>altar.inReach,
    interact(){const r=reach.press();return r==='offer'?'offered':r==='nothing-to-offer'||r==='hold-the-ring'||r==='gate-open'?'empty':r!=='nothing'&&r;},
  };
  // `satisfies`: the compiler keeps the promise made to the page.
  const surface=joined(joined(status,controls),more) satisfies Run;

  const hour={get phase(){return night.clock.phase;},get finale(){return !!enemies.finalKind;}},danger={state:'none' as MoodInput['state'],gaze:0,distance:null as number|null};
  const stand:AltarState={blue:0,red:0,gold:0,incense:1,rite:null,riteSeconds:0,inRing:true,unlocked:false,progress:0};
  const view:RulesView={
    get elevation(){return now.elevation;},collision:()=>now.walls,get environmentTime(){return clock;},get mode(){return now.mode;},hour,get omens(){return omens;},
    get fogScale(){return (enemies.finalKind?1.6:night.clock.fogScale)*now.omen.fogScale;},
    get calm(){return MOOD[run.state]==='none'&&!enemies.finalKind&&night.clock.state!=='hunt';},
    get danger(){danger.state=goal.completed?'none':MOOD[run.state];danger.gaze=threat.notice;danger.distance=threat.known.distance;return danger;},
    altar(){
      const a=stand;a.blue=goal.blueOffered;a.red=goal.redOffered;a.gold=goal.goldOffered;a.incense=1-night.clock.fraction;a.rite=goal.riteActive?goal.rite:null;a.riteSeconds=goal.riteSeconds;
      a.inRing=finale.inRing();a.unlocked=goal.unlocked;a.progress=goal.progress;return a;
    },
  };
  return {surface,view,run,works,/** Moon doors, bell gates and blinds. */houseMovers:movers,timeStop:tools.stop,mirrors,bells:tools.bells,wards:tools.wards,setStamina(on:boolean){breathless=on;syncStamina();}};
}
export type Rules=ReturnType<typeof createRules>;
