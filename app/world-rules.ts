import type * as THREE from 'three';
import {STAIRS,UPPER_HEIGHT,floorHeightAt} from './annex.ts';
import {createAreaLookup} from './area-rules.ts';
import type {CaptureCause} from './capture-cause.ts';
import {BurstRecharge} from './burst-recharge.ts';
import type {CircusPlan} from './circus-types.ts';
import type {CircusRuntime} from './circus-runtime.ts';
import {DoorHands,frontDoor,type DoorEvent,type DoorLeaf,type HandsInput} from './door-motion.ts';
import {DoorIndex} from './door-index.ts';
import {enemyDirection,enemyFloorHint} from './enemy-direction.ts';
import {isFinale,ringScale} from './enemy-traits.ts';
import {lightBlocked} from './flash-visibility.ts';
import {pickFocus,type Focus} from './focus.ts';
import {QuietSteps,RunningSteps} from './footsteps.ts';
import {BEAD_REQUIREMENTS,collectionReady} from './goal-rules.ts';
import type {HotelElevator} from './hotel-elevator.ts';
import type {Bearing} from './hud-sample.ts';
import {ItemBag,ThrownBells,Wards,bellHear,collectItems,throwArc,type ItemKind,type ItemPickup} from './item-bag.ts';
import type {Known} from './known-threat.ts';
import {worldVelocity} from './locomotion.ts';
import {beadInventory,collectMagatama,dropHeld,scatterDropped,spendBeads,type Bead} from './magatama.ts';
import {mountainHeight} from './mountain-terrain.ts';
import type {MirrorInventory} from './mirror-inventory.ts';
import {SPRINT_SPEED,movePlayer,type Obstacle,type Position} from './movement.ts';
import {NightClock,chooseSleepers,nightConfig} from './night-clock.ts';
import type {NotePickup} from './note-mesh.ts';
import {SUSPECT_AT} from './notice.ts';
import {objective} from './objective.ts';
import type {PactId} from './pacts.ts';
import {modeAids,noticeRules,type PlayMode} from './play-mode.ts';
import {CROUCH_PACE,Posture} from './posture.ts';
import {OMENS,omenMultiplier,omenParams,type OmenId} from './run-omens.ts';
import {RunProgress} from './run-progress.ts';
import type {createSectorLayout} from './sector-layout.ts';
import {seededRandom} from './seeded-random.ts';
import {GOAL,RITE_RADIUS,RITE_SECONDS,type ShrineGoal} from './shrine-goal.ts';
import {openPursuedDoor,segmentBlocked,type Doors,type Enemies,type Enemy} from './shrine-gameplay.ts';
import {SPAWN} from './shrine-layout.ts';
import {combineObstacles,nearbyObstacles} from './spatial.ts';
import {stageRules,type StageId} from './stage-profile.ts';
import {STAIR_LIGHT_VOLUMES} from './stair-light.ts';
import {Stamina} from './stamina.ts';
import {TIME_STOP_RECHARGE,TimeStop} from './time-stop.ts';
import {HIGH_STAIRS,floorBand} from './vertical-layout.ts';
import type {AltarState} from './goal-mesh.ts';
import type {MoodInput} from './screen-mood.ts';
import type {ItemResult,PressResult,Run,RulesView,Search,Signals} from './world-contract.ts';
import {surfaceFor,wardBurnAudible,type CueQueue} from './world-cues.ts';

/** What the builder leaves behind for a run: the house, its people and its things. None of it is replaced during a run. */
export type Place={
  stage:StageId;seed:number;camera:THREE.PerspectiveCamera;layout:ReturnType<typeof createSectorLayout>;
  /** Boxes that never move, by storey. `enemyWalls` adds the stairs, which the masks climb by themselves. */
  obstacles:Obstacle[];upperFixed:Obstacle[];thirdFixed:Obstacle[];enemyWalls:Obstacle[];
  doors:Doors;enemies:Enemies;pursuer:Enemy;goal:ShrineGoal;
  beads:Bead[];notes:NotePickup[];itemPickups:ItemPickup[];mirrors:MirrorInventory;
  torch:{readonly visible:boolean};elevator?:HotelElevator;circus?:CircusRuntime;circusPlan?:CircusPlan;
  /** The stream that chose altar, gold and mirrors; the finale and the place of waking go on drawing from it. */
  random:()=>number;placeName:(p:Position,elevation:number)=>string;
  search:Search;signals:Signals;cues:CueQueue;
};
type Reward='bell'|'ward'|null;
const OMEN_SECONDS=6,REARM_OMEN_SECONDS=4,NO_MECHANISMS:Obstacle[]=[];

/** A run through the house: what the visitor does, what the masks, the night and the altar answer. Nothing here draws. */
export function createRules({stage,seed,camera,layout,obstacles,upperFixed,thirdFixed,enemyWalls,doors,enemies,pursuer,goal,beads,notes,itemPickups,mirrors,torch,elevator,circus,circusPlan,random,placeName,search,signals,cues}:Place){
  const hotel=stage==='ultrareal',mountain=stage==='mountain',areaAt=createAreaLookup(layout.cells);
  const runningSteps=new RunningSteps(),quietSteps=new QuietSteps(),posture=new Posture();
  const burstRecharge=new BurstRecharge(),timeStop=new TimeStop(),stamina=new Stamina(),run=new RunProgress(),bells=new ThrownBells(),wards=new Wards();
  // `environmentTime`: milliseconds in which time was running; it stands still while time is stopped.
  let playMode:PlayMode='normal',phaseRevision=0,environmentTime=0,preferredStamina=false;
  let chasing=false,lastMotion={running:false,moving:false},walked=lastMotion,hotelMotion={x:0,z:0};
  const known:Known={state:'none',remembered:0,distance:null};
  // The night clock, its sleepers and the hunt draws use their own seeded streams so magatama, mirror and finale choices are unchanged.
  let night=new NightClock(nightConfig('normal')),sleeperCount=0,pendingWake=0,pendingWakeFor=0,clearPhase:0|1|2|null=null;
  const nightRandom=seededRandom(seed^0x7a11);
  let finaleGrace=0,finales=0,finaleWard=false,riteWasActive=false,noticedOnce=false,lastNotice=0;
  let lastReward:Reward=null,lastCapture={dropped:0,scattered:0},recovering={blue:0,red:0,gold:0};
  let itemBag=new ItemBag({bell:1,ward:0}),omens:OmenId[]=[],omen=omenParams([]);
  const kindAt=(p:Position)=>layout.grid.get(Math.round(p.x/4)+','+Math.round(p.z/4))?.kind;
  const syncStamina=()=>stamina.setEnabled(preferredStamina||modeAids(playMode).staminaForced);
  // A survived toll pays a tool: a ward while fewer than two are carried, otherwise a bell. A full bag earns nothing, and the toast says so.
  const grantReward=():Reward=>{const kind:ItemKind=itemBag.ward<2?'ward':'bell';return itemBag.grant(kind)>0?kind:null;};
  const sleeperIds=()=>sleeperCount>0?chooseSleepers(enemies.actors,pursuer.id,sleeperCount,seededRandom(seed^0x51ee9)):[];

  // ---- What stands in the way, by storey and by who walks -------------------------------------------------------------
  const mechanismBlockers=()=>circus?.blockers()??NO_MECHANISMS,visitorBlockers=()=>circus?.blockers(!circus.riding)??NO_MECHANISMS;
  let goalBlockers=goal.blockers(),groundDoors=doors.blockers(),upperDoorBlocks=doors.blockers(UPPER_HEIGHT);
  let mechanisms=mechanismBlockers(),playerMechanisms=visitorBlockers();
  let groundBase=[...obstacles,...groundDoors,...goalBlockers],enemyBase=[...enemyWalls,...groundDoors,...goalBlockers];
  let groundCollision=combineObstacles(groundBase,playerMechanisms),groundEnemyCollision=combineObstacles(enemyBase,mechanisms),upperCollision=[...upperFixed,...upperDoorBlocks];
  enemies.setMechanismBlockers(mechanisms);
  const refreshCollision=()=>{
    const g=doors.blockers(),u=doors.blockers(UPPER_HEIGHT),seal=goal.blockers(),m=mechanismBlockers(),p=visitorBlockers(),baseChanged=g!==groundDoors||seal!==goalBlockers;
    if(baseChanged){groundDoors=g;goalBlockers=seal;groundBase=[...obstacles,...g,...seal];enemyBase=[...enemyWalls,...g,...seal];}
    if(baseChanged||p!==playerMechanisms){playerMechanisms=p;groundCollision=combineObstacles(groundBase,p);}
    if(baseChanged||m!==mechanisms){mechanisms=m;groundEnemyCollision=combineObstacles(enemyBase,m);enemies.setMechanismBlockers(m);}
    if(u!==upperDoorBlocks){upperDoorBlocks=u;upperCollision=[...upperFixed,...u];}
  };
  let elevation=0,collision=groundCollision;
  const collisionFor=()=>elevation>9.3?thirdFixed:elevation>4.5?upperCollision:groundCollision;
  const fixedFor=(level:number)=>level>9?thirdFixed:level>4?upperFixed:obstacles,floorLevel=()=>floorBand(elevation);

  // ---- Doors answer the body ------------------------------------------------------------------------------------------
  // 7 m holds every leaf a runner can meet, reach or draw shut.
  const hands=new DoorHands(),doorIndex=new DoorIndex(doors.states.map(d=>d.spec)),near:DoorLeaf[]=[],still={x:0,z:0};
  let holding=false,lastWish:Position=still,doorNoise=0,firstNight=false;
  const handsIn:HandsInput={player:camera.position,wish:still,floor:0,crouching:false,held:false,leaves:near,get bodies(){return playMode==='gallery'?[]:enemies.actors.map(e=>({x:e.position.x,z:e.position.z,floor:floorBand(e.floor)}));},blocked:to=>segmentBlocked(camera.position,to,fixedFor(floorLevel())),front:null};
  const reachFor=(wish:Position)=>{
    const level=floorLevel(),i=handsIn;near.length=0;doorIndex.around(camera.position.x,camera.position.z,level,7,n=>near.push(doors.states[n] as DoorLeaf));
    i.wish=wish;i.floor=level;i.crouching=posture.crouching;i.held=holding;i.front=null;return i;
  };
  const doorAhead=()=>{const yaw=camera.rotation.y,{wish,blocked,floor}=handsIn;return frontDoor(near,camera.position,yaw,-Math.sin(yaw)*wish.x-Math.cos(yaw)*wish.z,blocked,floor);};
  const moveDoor=(e:DoorEvent|null)=>{
    if(!e)return false;
    e.leaf.open=e.open;e.leaf.speed=e.speed;cues.push({kind:'door',open:e.open,force:e.force});if(e.force!=='slide')doorNoise=e.force==='shoulder'?1.35:1;return true;
  };
  const handsStep=(wish:Position,dt:number)=>{const i=reachFor(wish);if(hands.waiting)i.front=doorAhead();moveDoor(hands.step(dt,i));};
  const resetHands=()=>{hands.reset();holding=false;doorNoise=0;lastWish=still;};

  /** The strongest suspicion in view; `darkOnly` counts only gauges filled by movement in the dark, for the one-time 気配 lesson. */
  const noticeLevel=(darkOnly=false)=>{
    let level=0;const yaw=camera.rotation.y;
    for(const e of enemies.actors){
      const alert=e.alert??0;
      if(alert<=level||e.dormant||e.brain.mode!=='patrol'||Math.abs(e.floor-elevation)>=1||darkOnly&&e.alertSource!=='dark')continue;
      if(Math.abs(enemyDirection(camera.position,e.position,yaw).angle)>.75)continue;
      if(lightBlocked({x:camera.position.x,z:camera.position.z,y:camera.position.y},{...e.position,y:e.floor+1.5},collision))continue;
      level=alert;
    }
    return level;
  };

  // ---- The parts of one step, in the order in which `step` runs them ---------------------------------------------------
  const stepRides=(liveDt:number)=>{
    if(elevator){const ride=elevator.step(liveDt);if(ride){camera.position.set(ride.position.x,ride.position.y,ride.position.z);elevation=ride.floor;lastMotion={running:false,moving:false};}}
    if(circus){
      const occupants=[...(circus.riding?[]:[{x:camera.position.x,z:camera.position.z,y:elevation+1.68}]),...(playMode==='gallery'||mountain?[]:enemies.actors.map(e=>({...e.position,y:e.floor+1.68})))];
      const ride=circus.step(liveDt,occupants);
      if(ride.position){camera.position.set(ride.position.x,ride.position.y,ride.position.z);elevation=0;lastMotion={running:false,moving:false};}
      if(ride.lure&&playMode!=='gallery'&&liveDt>0)enemies.hear(ride.lure,0);
    }
  };
  const stepFeet=(dt:number,liveDt:number)=>{
    enemies.playerMoving=lastMotion.moving;enemies.playerRunning=lastMotion.running&&lastMotion.moving;
    const heard=runningSteps.update(dt,lastMotion.running,lastMotion.moving);
    if(heard&&playMode!=='gallery'&&liveDt>1e-6)enemies.hear(camera.position,elevation,omen.runHearing!==1?{scale:omen.runHearing}:undefined);
    if(doorNoise&&playMode!=='gallery'&&liveDt>1e-6)enemies.hear(camera.position,elevation,{scale:doorNoise*omen.runHearing});doorNoise=0;
    if(quietSteps.update(dt,lastMotion.moving&&!lastMotion.running,posture.crouching)||heard)cues.push({kind:'step',surface:surfaceFor(stage,kindAt(camera.position),elevation),pace:heard?'run':posture.crouching?'crouch':'walk'});
    walked=lastMotion;lastMotion={running:false,moving:false};
  };
  const stepDoors=(dt:number,liveDt:number)=>{
    if(playMode!=='gallery'&&liveDt>1e-6)for(const e of enemies.actors)openPursuedDoor(doors,e,e.floor>9.3?thirdFixed:e.floor>4.5?upperFixed:enemyWalls,liveDt);
    doors.update(dt,camera.position,floorLevel());refreshCollision();collision=collisionFor();
  };
  const stepPickups=()=>{
    if(mirrors.collect(camera.position,elevation,collision))cues.push({kind:'mirror-pickup'});
    for(const item of collectItems(itemPickups,itemBag,camera.position,elevation,collision))cues.push({kind:'item',action:'pickup',item});
    for(const n of notes)if(!n.collected&&Math.abs(n.floor-elevation)<.6&&Math.hypot(n.position.x-camera.position.x,n.position.z-camera.position.z)<1.4&&!segmentBlocked(camera.position,n.position,collision)){n.collected=true;cues.push({kind:'note',id:n.id});}
    const uncollected=beads.filter(b=>!b.collected);collectMagatama(beads,camera.position,elevation,collision);let recovered=0;
    for(const b of uncollected)if(b.collected){
      if(b.dropped){b.dropped=false;recovered++;recovering[b.color]++;}
      else{run.pickup(b.color);night.pickup(b.color);cues.push({kind:'pickup',color:b.color});}
    }
    if(recovered){cues.push({kind:'recover',count:recovered,...recovering});if(!beads.some(b=>b.dropped&&!b.collected))recovering={blue:0,red:0,gold:0};}
  };
  /** The last pursuer rises once every bead has been found. Returns how heavy the collection is, 0–1. */
  const stepFinale=(liveDt:number)=>{
    const inventory=beadInventory(beads),totals={blue:inventory.blue+goal.blueOffered,red:inventory.red+goal.redOffered,gold:inventory.gold+goal.goldOffered};
    finaleGrace=Math.max(0,finaleGrace-liveDt);
    if(playMode!=='gallery'&&!enemies.finalKind&&finaleGrace<=0&&collectionReady(totals)){
      const omenSeconds=finales++&&goal.unlocked?REARM_OMEN_SECONDS:OMEN_SECONDS;
      cues.push({kind:'finale',foe:enemies.beginFinale(camera.position,elevation,random,omenSeconds,goal.altar)});
      cues.push({kind:'bell',beat:'toll',count:omenSeconds>=OMEN_SECONDS?3:2});
      clearPhase=night.phase;night.stop();mirrors.grant(2);finaleWard=itemBag.grant('ward')>0;run.beginFinale();phaseRevision++;
    }
    const burden=Math.max(totals.blue/BEAD_REQUIREMENTS.blue,totals.red/BEAD_REQUIREMENTS.red,totals.gold);enemies.pressure=Math.min(1,burden);
    return burden;
  };
  /** The unlocking offering starts the gate rite: eight live seconds inside the altar ring, where the pursuer is slowed below a sprint.
   * Once a finale has begun the demand stays, so an offering made in the grace after a capture cannot slip past it; the rite only counts while a pursuer exists. */
  const stepRite=(dt:number,liveDt:number)=>{
    goal.riteSeconds=playMode!=='gallery'&&(enemies.finalKind||finales>0)?RITE_SECONDS:0;const riteTicks=Math.floor(goal.rite);
    goal.update(dt,playMode==='gallery'?{x:10000,z:10000}:camera.position,elevation,enemies.finalKind?liveDt:0);refreshCollision();collision=collisionFor();if(goal.completed)cues.push({kind:'clear'});
    enemies.ring=goal.riteActive&&enemies.finalKind?{center:goal.altar,radius:RITE_RADIUS,scale:ringScale(enemies.finalKind,enemies.difficulty.speed)}:null;
    if(goal.riteActive&&!riteWasActive)cues.push({kind:'rite',beat:'start'});
    else if(riteWasActive&&!goal.riteActive)cues.push({kind:'rite',beat:'complete'});
    else if(goal.riteActive&&Math.floor(goal.rite)>riteTicks)cues.push({kind:'rite',beat:'tick'});
    riteWasActive=goal.riteActive;
  };
  const stepWards=(dt:number,liveDt:number)=>{
    for(const hit of wards.step(dt,liveDt,enemies.actors,(e,seconds)=>enemies.stunActor(e,seconds))){
      run.stuns++;const d=enemyDirection(camera.position,hit.ward.position,camera.rotation.y);
      if(wardBurnAudible(d.distance,Math.abs(d.angle)<.75))cues.push({kind:'item',action:'burn',distance:d.distance,angle:d.angle,item:'ward'});
    }
  };
  const stepNight=(liveDt:number,activeChase:boolean)=>{
    const riding=!!elevator?.riding||(circus?.riding??false);
    for(const ev of night.step({liveDt,elapsed:run.elapsed,chasing:activeChase,riding,player:camera.position,floor:elevation})){
      if(ev.kind==='warning')cues.push({kind:'bell',beat:'warning',count:1});
      else if(ev.kind==='toll'){enemies.modifiers.blueBalance=night.blueBalance;pendingWake+=Number.isFinite(ev.wake)?ev.wake:enemies.actors.filter(e=>e.dormant).length;pendingWakeFor=60;enemies.hunt(ev.origin,ev.floor,night.config.hunters,night.config.huntSeconds,nightRandom);cues.push({kind:'bell',beat:'toll',count:ev.phase+1});}
      else if(ev.kind==='hunt-end'){if(ev.survived){burstRecharge.remaining=0;run.hunts++;lastReward=grantReward();}cues.push({kind:'bell',beat:'end',count:0,survived:ev.survived});}
      else if(ev.kind==='lull-end')cues.push({kind:'bell',beat:'lull',count:0});
    }
    // Deferred toll wake-ups retry each step while the visitor is near or watching, for at most a minute.
    if(pendingWake>0){pendingWakeFor-=liveDt;pendingWake-=enemies.wakeBatch(pendingWake,camera.position,elevation,collision,pendingWakeFor<=0);if(!enemies.actors.some(e=>e.dormant))pendingWake=0;}
    if(activeChase&&!chasing)night.noteChase();
  };
  /** The visitor is caught: what falls, who guards it, and where they come to. */
  const capture=()=>{
    cues.push({kind:'caught'});resetHands();chasing=false;elevator?.reset();posture.reset();hotelMotion={x:0,z:0};circus?.reset();phaseRevision++;
    // Offerings stay on the altar; held beads fall in a ring where the visitor stood, and the nearest mask is sent to guard them.
    const bundleFloor=floorBand(elevation),near=(p:Position)=>Math.hypot(p.x-camera.position.x,p.z-camera.position.z),bundleNode=enemies.nodesNear(camera.position,bundleFloor,6).sort((a,b)=>near(a)-near(b))[0];
    const bundlePoint=Math.abs(elevation-bundleFloor)>.05&&bundleNode?bundleNode:{x:camera.position.x,z:camera.position.z};
    lastCapture={scattered:scatterDropped(beads),dropped:dropHeld(beads,bundlePoint,bundleFloor)};recovering={blue:0,red:0,gold:0};
    const finaleCleared=!!enemies.finalKind;
    elevation=0;run.defeated();stamina.reset();mirrors.reset();itemBag.loseCarried();enemies.pressure=0;enemies.reset();if(finaleCleared&&!goal.unlocked)night.resume();night.captured();finaleGrace=12;if(pendingWake>0)pendingWakeFor=60;refreshCollision();collision=groundCollision;
    if(lastCapture.dropped){const guard=enemies.actors.filter(e=>!e.dormant&&!isFinale(e.kind)&&Math.abs(floorBand(e.floor)-bundleFloor)<.3).map(e=>({e,d:Math.hypot(e.position.x-bundlePoint.x,e.position.z-bundlePoint.z)})).filter(g=>g.d<64).sort((a,b)=>a.d-b.d)[0];if(guard)enemies.attend(guard.e,bundlePoint,bundleFloor,40*enemies.difficulty.search,3);}
    const safe=[...enemies.nodes.values()].filter(p=>near(p)>24&&enemies.actors.every(e=>Math.hypot(p.x-e.home.x,p.z-e.home.z)>24)&&!nearbyObstacles(groundCollision,p.x-.6,p.z-.6,p.x+.6,p.z+.6).some(o=>p.x>o.minX-.6&&p.x<o.maxX+.6&&p.z>o.minZ-.6&&p.z<o.maxZ+.6));
    const spawn=safe[Math.floor(random()*safe.length)]??SPAWN;camera.position.set(spawn.x,1.68,spawn.z);lastMotion={moving:false,running:false};
  };

  /** What the page, the tests and the assistants may ask or do. */
  const surface={
    setMode(mode:PlayMode,opts?:{omens?:readonly OmenId[]}){
      circus?.reset();refreshCollision();playMode=mode;syncStamina();if(mode==='gallery'){goal.offer({blue:0,red:0,gold:1});}
      omens=mode==='gallery'?[]:[...(opts?.omens??[])];omen=omenParams(omens);
      enemies.difficulty=stageRules(stage,mode);enemies.notice=noticeRules(mode);
      night=new NightClock(nightConfig(mode,{...omen,firstWarningAfter:firstNight?180:undefined}));enemies.modifiers={blueBalance:night.blueBalance,sense:omen.sense,hearing:omen.hearing};
      // Omens that start the night late have already woken the first batch.
      const batches=night.config.sleepers;sleeperCount=batches[0]+batches[1];const asleep=batches.slice(night.config.startTolls).reduce((a,b)=>a+b,0),chosen=sleeperIds();
      pendingWake=0;finaleGrace=0;finales=0;noticedOnce=false;lastReward=null;clearPhase=null;riteWasActive=false;recovering={blue:0,red:0,gold:0};finaleWard=false;
      itemBag=new ItemBag({bell:(mode==='nightmare'?0:1)+omen.startBell,ward:0});bells.reset();wards.reset();for(const p of itemPickups)p.collected=false;
      enemies.setDormant(chosen.slice(chosen.length-asleep));enemies.reset();signals.mode?.(mode);
    },
    get seed(){return seed;},get stage(){return stage;},
    setView(o:{firstNight:boolean;textScale:number;lessMotion:boolean;softFlash:boolean}){firstNight=o.firstNight;},
    get running(){return walked.running&&walked.moving;},get lit(){return torch.visible;},get held(){return timeStop.active||run.state==='stunned';},
    nightStatus(){return {...night.snapshot(),warningIn:night.warningIn(run.elapsed),startTolls:night.config.startTolls,sleeping:enemies.actors.filter(e=>e.dormant).length,reward:lastReward,clearPhase};},
    omenStatus(){return {ids:[...omens],multiplier:omenMultiplier(omens),names:omens.map(id=>OMENS[id].name),lines:omens.map(id=>OMENS[id].line)};},
    itemStatus(){return {...itemBag.snapshot(),placed:wards.placed.length,finaleWard};},
    selectItem(kind:ItemKind){itemBag.select(kind);},
    cycleItem(){return itemBag.cycle();},
    useItem(kind?:ItemKind):ItemResult{
      if(playMode==='gallery'||goal.completed)return 'blocked';
      if(elevator?.riding||circus?.riding)return 'riding';
      if((kind??(chasing||enemies.finalKind?'ward':'bell'))==='bell'){
        if(!bells.canThrow())return 'blocked';
        if(!itemBag.take('bell'))return 'noBell';
        // Game space is flat; the mountain lifts everything at render time, so the arc flies in lifted space.
        const lift=mountain?mountainHeight(camera.position.z):0;
        bells.throw(throwArc({x:camera.position.x,y:camera.position.y+lift,z:camera.position.z},camera.rotation.y,camera.rotation.x,collision,p=>floorHeightAt(p,elevation)+(mountain?mountainHeight(p.z):0)),floorBand(elevation));
        cues.push({kind:'item',action:'throw',item:'bell'});return 'thrown';
      }
      if(itemBag.ward<=0)return 'noWard';
      const result=wards.place(camera.position,floorBand(elevation),Math.abs(floorHeightAt(camera.position,elevation)-floorBand(elevation))>.05);
      if(result==='placed'){itemBag.take('ward');cues.push({kind:'item',action:'place',item:'ward'});}
      return result;
    },
    riteStatus(){return goal.riteActive?{progress:goal.rite/goal.riteSeconds,remaining:goal.riteSeconds-goal.rite,breath:goal.breath}:null;},
    omenRemaining(){return enemies.finalKind?Math.max(0,enemies.actors[0]?.wakeIn??0):0;},
    noticeLevel,
    bundleDirection(){const dropped=beads.filter(b=>b.dropped&&!b.collected);return dropped.length?{...enemyDirection(camera.position,dropped[0].position,camera.rotation.y),count:dropped.length}:null;},
    captureReport(){return {...lastCapture,cause:'near' as CaptureCause,items:false};},
    get playMode(){return playMode;},
    get riding(){return !!elevator?.riding||(circus?.riding??false);},
    circusStatus(){return circus?.snapshot()??null;},
    circusHint(){
      if(elevator)return elevator.hint();if(!circus||!circusPlan||elevation>2.2)return '';
      const status=circus.snapshot();if(status.riding)return (status.speed<.05?'トロッコ待機中':'トロッコ乗車中')+' · 次は'+circusPlan.stations[status.destination].name+' · 自動降車';
      const station=circusPlan.stations.map(s=>({...s,d:Math.hypot(s.exit.x-camera.position.x,s.exit.z-camera.position.z)})).sort((a,b)=>a.d-b.d)[0];return station.d<36?station.name+' '+Math.round(station.d)+'m · 〇で呼ぶ・乗る':'';
    },
    mechanismNear(){if(elevator)return elevator.prompt(camera.position,elevation);return circus?.near(camera.position,camera.rotation.y)?.label??'';},
    mirrorStatus(){return mirrors.snapshot();},
    useMirror(){const used=playMode!=='gallery'&&mirrors.use();if(used)cues.push({kind:'mirror'});return used;},
    stairHint(){const options=[...STAIRS.map(s=>({...s,low:0,high:4.8})),...HIGH_STAIRS.map(s=>({...s,low:4.8,high:9.6}))].flatMap(s=>[{x:(s.minX+s.maxX)/2,z:s.minZ-2,floor:s.low,to:s.high,up:true},{x:(s.minX+s.maxX)/2,z:s.maxZ+2,floor:s.high,to:s.low,up:false}]).filter(s=>Math.abs(s.floor-elevation)<.6).map(s=>({...s,d:Math.hypot(s.x-camera.position.x,s.z-camera.position.z)})).sort((a,b)=>a.d-b.d);const s=options[0];return s&&s.d<22?(s.up?'↑ ':'↓ ')+(['一層','二層','三層'][Math.round(s.to/4.8)])+'への階段 · '+Math.round(s.d)+'m':'';},
    get obstacles(){return collision;},
    get altarPosition(){return {...goal.altar};},
    get goalPosition(){return {x:GOAL.x+goal.offset.x,z:GOAL.z+goal.offset.z};},
    get completed(){return goal.completed;},
    get phaseRevision(){return phaseRevision;},
    get finale(){return enemies.finalKind;},
    get burstCooldown(){return burstRecharge.remaining;},
    get timeStopped(){return timeStop.active;},
    get timeStopRemaining(){return timeStop.remaining;},
    get timeStopCooldown(){return timeStop.cooldown;},
    stopTime(){const used=playMode!=='gallery'&&!goal.completed&&timeStop.use();if(used){run.freezes++;cues.push({kind:'time-stop'});}return used;},
    runStatus(){return run.snapshot();},
    staminaStatus(){return stamina.snapshot();},
    drainCues(){return cues.drain();},
    noteStatus(){return {found:notes.filter(n=>n.collected).map(n=>n.id),total:notes.length};},
    soundState(){return {area:kindAt(camera.position)??'hall',elevation,frozen:timeStop.active};},
    get crouching(){return posture.crouching;},
    toggleCrouch(){if(!goal.completed&&!elevator?.riding&&!circus?.riding)posture.toggle();return posture.crouching;},
    goalDirection(){return enemyDirection(camera.position,goal.altar,camera.rotation.y);},
    collection(){return {...beadInventory(beads),areaName:placeName(camera.position,elevation),blueOffered:goal.blueOffered,redOffered:goal.redOffered,finale:enemies.finalKind,unlocked:goal.unlocked,area:areaAt(camera.position,elevation),dropped:beads.filter(b=>b.dropped&&!b.collected).length,surplus:{...goal.surplus}};},
    move(x:number,z:number,yaw:number,sprint:boolean,dt:number){
      if(goal.completed)return {x:camera.position.x,z:camera.position.z,y:camera.position.y,running:false};
      if(elevator?.riding){posture.reset();stamina.step(dt,false,false,false);lastMotion={running:false,moving:false};return {...camera.position,running:false};}
      if(circus?.riding){posture.reset();stamina.step(dt,false,false,false);lastMotion={running:false,moving:false};const p=circus.snapshot().cart;return {...p,running:false};}
      refreshCollision();collision=collisionFor();if(hands.waiting)handsStep(still,dt); // the hotel walks through here
      const allowed=posture.resolve(sprint,Math.hypot(x,z)>.05)&&stamina.canSprint;
      if(hotel){const blend=1-Math.exp(-dt*12);hotelMotion.x+=(x-hotelMotion.x)*blend;hotelMotion.z+=(z-hotelMotion.z)*blend;x=hotelMotion.x;z=hotelMotion.z;}
      const pos=movePlayer(camera.position,x,z,yaw,allowed,dt*(hotel?(allowed?.48:.50):1)*(posture.crouching?CROUCH_PACE:1),collision),moving=Math.hypot(pos.x-camera.position.x,pos.z-camera.position.z)>.0001;
      stamina.step(dt,sprint,moving,allowed&&moving);lastMotion={running:allowed&&moving,moving};elevation=floorHeightAt(pos,elevation);return {...pos,y:elevation+posture.step(dt),running:allowed&&moving};
    },
    enemyDirections(){return !mirrors.active||playMode==='gallery'?[]:enemies.actors.map(e=>({id:e.id,...enemyDirection(camera.position,e.position,camera.rotation.y),stunned:e.brain.mode==='stunned',level:enemyFloorHint(elevation,e.floor),chasing:e.brain.mode==='chase',dormant:!!e.dormant}));},
    /** `v` in m/s, seen from the view. Same collision, posture and breath as `move`. */
    travel(v:Position,heading:number,running:boolean,dt:number){
      if(goal.completed||elevator?.riding||circus?.riding){hands.reset();lastWish=still;return surface.move(0,0,heading,false,dt);}
      refreshCollision();collision=collisionFor();
      const allowed=posture.resolve(running,Math.hypot(v.x,v.z)>.17)&&stamina.canSprint,slow=posture.crouching?CROUCH_PACE:1;
      lastWish=worldVelocity({x:v.x*slow,z:v.z*slow},heading);handsStep(lastWish,dt);
      const k=(allowed?hands.pace:1)/SPRINT_SPEED,pos=movePlayer(camera.position,lastWish.x*k,lastWish.z*k,0,true,dt,collision),moving=Math.hypot(pos.x-camera.position.x,pos.z-camera.position.z)>.0001;
      stamina.step(dt,running,moving,allowed&&moving);lastMotion={running:allowed&&moving,moving};elevation=floorHeightAt(pos,elevation);
      return {x:pos.x,z:pos.z,y:elevation+posture.step(dt),running:allowed&&moving};
    },
    canRun(){return stamina.canSprint;},
    hold(down:boolean){holding=down;},
    resetHands,
    focus():Focus|null{
      reachFor(lastWish);const front=doorAhead();
      return pickFocus({mechanism:surface.mechanismNear(),altar:surface.nearAltar(),gold:false,lantern:search.lantern({position:camera.position,yaw:camera.rotation.y,elevation,walls:collision,finale:!!enemies.finalKind}),front:front&&{id:front.spec.id,open:front.open},behind:hands.behind?.spec.id??null,sprinting:Math.hypot(lastWish.x,lastWish.z)>=6});
    },
    press():PressResult{
      const f=surface.focus();
      if(f?.kind==='lantern'){search.kindle();return 'lantern';}
      if(f?.kind==='mechanism'||f?.kind==='altar'){const r=surface.interact();return typeof r==='object'?'mechanism':r==='offered'||r==='surplus'?'offer':r!=='empty'?'nothing':goal.riteActive?'hold-the-ring':goal.unlocked?'gate-open':'nothing-to-offer';}
      const i=reachFor(lastWish),front=doorAhead(),acted=moveDoor(hands.press(i,front));return acted||front||hands.behind?'door':'nothing';
    },
    place(){return search.place(camera.position,elevation);},
    objective(){const c=surface.collection();return objective(playMode,{...c,omen:!!enemies.finalKind&&(enemies.actors[0]?.wakeIn??0)>0,rite:surface.riteStatus(),search:search.line(camera.position,elevation,run.elapsed)||undefined});},
    known():Known{const s=run.state;known.state=s==='chase'||s==='search'?s:'none';return known;},
    abilities(){return {burst:{left:burstRecharge.remaining,total:burstRecharge.total,struck:false},stop:{active:timeStop.remaining,left:timeStop.cooldown,total:TIME_STOP_RECHARGE},mirror:{count:mirrors.count,active:mirrors.remaining},bell:itemBag.bell,ward:itemBag.ward};},
    marks(){
      const c=beadInventory(beads),bearing=(p:Position):Bearing=>enemyDirection(camera.position,p,camera.rotation.y),held=c.blue+c.red+c.gold>0;
      return {torii:playMode==='gallery'||goal.unlocked||held?bearing(goal.altar):null,bundle:surface.bundleDirection(),stairs:null,station:null,toll:null,reading:search.reading(camera.position)};
    },
    pactStatus():readonly {id:PactId;spent:boolean}[]{return [];},
    pact(){return {ask:null,answer(_id:PactId|null){}};},
    mapSource(){return search.map();},
    nearDoor(){return !!doors.nearest(camera.position,camera.rotation.y,fixedFor(floorLevel()),floorLevel());},
    nearAltar(){return playMode!=='gallery'&&goal.nearAltar(camera.position,camera.rotation.y,elevation,collision);},
    interact(){
      if(elevator?.interact(camera.position,elevation)){hotelMotion={x:0,z:0};cues.push({kind:'mechanism'});return {kind:'mechanism' as const,message:elevator.hint()};}
      if(circus){const action=circus.interact(camera.position,camera.rotation.y);if(action.handled){if(action.position){elevation=0;camera.position.copy(action.position as THREE.Vector3);}refreshCollision();collision=collisionFor();cues.push({kind:'mechanism'});return {kind:'mechanism' as const,message:action.message};}}
      if(playMode!=='gallery'&&goal.nearAltar(camera.position,camera.rotation.y,elevation,collision)){
        const used=goal.offer(beadInventory(beads));spendBeads(beads,used);
        if(used.blue||used.red||used.gold){cues.push({kind:'offer',unlocked:goal.unlocked,...goal.riteActive?{rite:true}:{}});if(night.purify(used)>0)cues.push({kind:'purify'});return 'offered';}
        // Once the gate is open the altar still takes spare beads, for score alone.
        if(goal.unlocked){const extra=goal.offerSurplus(beadInventory(beads));spendBeads(beads,extra);if(extra.blue||extra.red||extra.gold){cues.push({kind:'offer',unlocked:true,surplus:true});return 'surplus';}}
        return 'empty';
      }
      const level=floorLevel(),door=doors.nearest(camera.position,camera.rotation.y,fixedFor(level),level),toggled=doors.interact(camera.position,camera.rotation.y,fixedFor(level),level);if(toggled&&door)cues.push({kind:'door',open:door.open});return toggled;
    },
    burst(){if(playMode==='gallery'||goal.completed||!burstRecharge.use())return null;const hits=enemies.burst(camera.position,[...collision,...STAIR_LIGHT_VOLUMES],elevation,camera.rotation.y,camera.rotation.x,mountain?mountainHeight:undefined);run.stuns+=hits;signals.burst?.(hits);cues.push({kind:'burst',hits});return hits;},
    step(dt:number){
      if(goal.completed)return false;
      burstRecharge.step(dt);mirrors.step(dt);
      const wasFrozen=timeStop.active,liveDt=timeStop.step(dt);environmentTime+=liveDt*1000;if(wasFrozen&&!timeStop.active)cues.push({kind:'time-resume'});
      bells.step(dt,liveDt,(point,floor)=>{if(playMode!=='gallery')enemies.hear(point,floor,bellHear(enemies.difficulty.search,areaAt(point,floor)==='red'));const d=enemyDirection(camera.position,point,camera.rotation.y);cues.push({kind:'item',action:'ring',distance:d.distance,angle:d.angle,item:'bell'});});
      stepRides(liveDt);
      const detectable=torch.visible||(lastMotion.running&&lastMotion.moving);
      stepFeet(dt,liveDt);stepDoors(dt,liveDt);stepPickups();
      const burden=stepFinale(liveDt);stepRite(dt,liveDt);
      enemies.playerCrouching=posture.crouching;
      const caught=playMode!=='gallery'&&!goal.completed&&liveDt>1e-6&&enemies.update(liveDt,camera.position,groundEnemyCollision,elevation,upperCollision,detectable,thirdFixed,torch.visible);
      if(!caught&&playMode!=='gallery')stepWards(dt,liveDt);
      const away=(e:Enemy)=>Math.hypot(e.position.x-camera.position.x,e.position.z-camera.position.z),level=(e:Enemy)=>Math.abs(e.floor-elevation)<1;
      const activeChase=!goal.completed&&enemies.actors.some(e=>e.brain.mode==='chase');
      const activeSearch=!goal.completed&&enemies.actors.some(e=>e.brain.mode!=='stunned'&&e.investigate&&e.searchTime>0&&level(e)&&away(e)<28);
      const stunned=!activeChase&&!activeSearch&&enemies.actors.some(e=>e.brain.mode==='stunned'&&(!!enemies.finalKind||level(e)&&away(e)<28));
      const threatDistance=Math.min(...enemies.actors.filter(e=>activeChase?e.brain.mode==='chase':e.brain.mode!=='stunned'&&e.investigate&&e.searchTime>0&&level(e)).map(e=>Math.hypot(e.position.x-camera.position.x,e.position.z-camera.position.z,e.floor-elevation)));
      const noticed=lastNotice=playMode==='gallery'?0:noticeLevel();
      const escapes=run.escapes;run.step(dt,{chasing:activeChase,searching:activeSearch,hidden:!detectable&&!enemies.finalKind,frozen:timeStop.active,stunned,burden,finale:!!enemies.finalKind,distance:threatDistance,noticed});
      if(!noticedOnce&&playMode!=='gallery'&&noticeLevel(true)>=SUSPECT_AT){noticedOnce=true;cues.push({kind:'notice'});}
      if(playMode!=='gallery'&&!enemies.finalKind&&!caught)stepNight(liveDt,activeChase);
      if(activeChase&&!chasing&&!enemies.finalKind&&!caught)cues.push({kind:'chase'});chasing=activeChase;if(run.escapes>escapes)cues.push({kind:'escape'});
      if(caught){capture();return true;}
      return false;
    },
  };
  const hour={get phase(){return night.phase;},get finale(){return !!enemies.finalKind;}};
  const danger={state:'none' as MoodInput['state'],gaze:0,distance:null as number|null};
  const altarNow:AltarState={blue:0,red:0,gold:0,incense:1,rite:null,riteSeconds:0,inRing:true,unlocked:false,progress:0};
  const view:RulesView={
    get elevation(){return elevation;},collision:collisionFor,get environmentTime(){return environmentTime;},get mode(){return playMode;},
    get fogScale(){return (enemies.finalKind?1.6:night.fogScale)*omen.fogScale;},hour,get omens(){return omens;},
    get danger(){const known=run.snapshot(),state=known.state;danger.gaze=lastNotice;danger.state=goal.completed?'none':state==='chase'||state==='search'||state==='stunned'?state:state==='frozen'?'held':state==='noticed'?'gaze':'none';danger.distance=null;return danger;},
    altar(){const s=altarNow;s.blue=goal.blueOffered;s.red=goal.redOffered;s.gold=goal.goldOffered;s.incense=1-night.fraction;s.rite=goal.riteActive?goal.rite:null;s.riteSeconds=goal.riteSeconds;s.unlocked=goal.unlocked;s.progress=goal.progress;
      s.inRing=Math.abs(elevation)<.4&&Math.hypot(camera.position.x-goal.altar.x,camera.position.z-goal.altar.z)<RITE_RADIUS;return s;},
  };
  // The compiler keeps the promise made to the page.
  const promised:Run=surface;void promised;
  return {surface,view,run,timeStop,mirrors,bells,wards,setStamina(on:boolean){preferredStamina=on;syncStamina();}};
}
export type Rules=ReturnType<typeof createRules>;
