import {ATTENTION} from './attention.ts';
import {EncounterDirector,TEMPO,directorMasks,type DirectorInput,type DirectorMask} from './encounter-director.ts';
import {enemyRead,mannerRules} from './enemy-manner.ts';
import {KNOWN,KnownThreat,type Foe,type Known} from './known-threat.ts';
import type {Position} from './movement.ts';
import {SUSPECT_AT} from './notice.ts';
import type {RunNight} from './run-night.ts';
import type {RunProgress} from './run-progress.ts';
import {riding,type Moment,type Place} from './run-state.ts';
import type {Tools} from './run-tools.ts';
import {looksPast,type Enemy} from './shrine-gameplay.ts';
import {UPSTAIRS} from './relief.ts';
import {SPAWN} from './shrine-layout.ts';
import {hypot2,rayHits} from './spatial.ts';
/** Half the view as a cosine: what stands within it is looked at. */
const VIEW=Math.cos(.75);
/** Height of a masked face over its floor. */
const FACE=1.5;
/** Seconds in which nobody is sent near a visitor on the very first night. */
const FIRST_BEAT=70;
/** Seconds for which a mask that has had enough of the visitor is sent only if nobody else is near. */
const STALE=150;
/** Until the very first shadow of all runs has let go again it stands longer before it runs: whoever has never seen one has to understand first. */
const FIRST_POSE={startle:1.3,startleMax:2.1};
/** In the hotel they stroll at a third of the visitor's walk: whoever is sent hurries as long as nobody can see it, and from farther. */
const HOTEL={pace:3.4,reach:120};
/** Metres of way from the entrance within which nobody walks when the night begins. */
const THRESHOLD=110;
/** Everything that threatens, and the little of it that the visitor can know. True distances never leave this module. */
export function createThreat(place:Place,now:Moment,run:RunProgress,night:RunNight,tools:Tools){
  const {stage,camera,enemies,pursuer,goal,cues,layout:{hill}}=place,known=new KnownThreat(),foes:Foe[]=[],masks:DirectorMask[]=[];
  let director:EncounterDirector|null=null,said:Known=known.step(0,[]),pursued=false,contact=false,sighted=false,told=false,notice=0;
  /** First night: nobody has been met yet, or the first one is still there. */
  let novice:'waits'|'meets'|null=null;
  const flat=(e:Enemy)=>hypot2(e.position.x-camera.position.x,e.position.z-camera.position.z),level=(e:Enemy)=>Math.abs(e.floor-now.elevation)<1;
  const inView=(p:Position)=>{const yaw=camera.rotation.y,dx=p.x-camera.position.x,dz=p.z-camera.position.z,d=hypot2(dx,dz);return d<1e-6||(-Math.sin(yaw)*dx-Math.cos(yaw)*dz)/d>=VIEW;};
  /** A blind hides a face from him exactly where it hides him from the face. */
  const veiled=(e:Enemy)=>{const {x,y,z}=camera.position;return enemies.veils.length>0&&now.elevation<UPSTAIRS&&e.floor<UPSTAIRS&&!looksPast(e,flat(e))&&rayHits(enemies.veils,x,y,z,e.position.x,e.floor+FACE,e.position.z);};
  const line=(e:Enemy)=>{const {x,y,z}=camera.position;return !rayHits(now.walls,x,y,z,e.position.x,e.floor+FACE,e.position.z)&&!veiled(e)&&!(hill&&now.elevation<UPSTAIRS&&e.floor<UPSTAIRS&&hill(x,z,y,e.position.x,e.position.z,e.floor+FACE));};
  /** Within one step nobody moves any more when the masks are read, and three questions are about the same line: 1 free, 2 barred. */
  const lines:number[]=[];let reading=false;
  const clear=(e:Enemy,i:number)=>{if(!reading)return line(e);if(!lines[i])lines[i]=line(e)?1:2;return lines[i]<2;};
  /** The strongest suspicion in view; `darkOnly` counts only gauges filled by movement in the dark, for the one lesson about it. */
  const noticeLevel=(darkOnly=false)=>{
    let strongest=0;const {actors}=enemies;
    for(let i=0;i<actors.length;i++){
      const e=actors[i],alert=e.alert??0;
      if(alert<=strongest||e.dormant||e.brain.mode!=='patrol'||!level(e)||darkOnly&&e.alertSource!=='dark'||!inView(e.position)||!clear(e,i))continue;
      strongest=alert;
    }
    return strongest;
  };
  /** One line of sight per mask and step serves the director and the warnings alike. */
  const watch=()=>{
    let n=0;pursued=contact=sighted=false;const {actors}=enemies;
    for(let i=0;i<actors.length;i++){
      const e=actors[i];if(e.dormant||e.brain.mode==='stunned')continue;
      const read=enemyRead(e),pursuing=read==='chase'||read==='startle'||read==='trace',distance=hypot2(flat(e),e.floor-now.elevation),open=level(e)&&(pursuing||distance<=KNOWN.sight)&&clear(e,i);
      const f=foes[n++]??={id:0,distance:0,clear:false,inView:false,pursuing:false,searching:false};
      f.id=e.id;f.distance=distance;f.clear=open;f.inView=inView(e.position);f.pursuing=pursuing;f.searching=read==='look'||read==='search';
      pursued||=pursuing;contact||=(e.alert??0)>=SUSPECT_AT;sighted||=open&&distance<=KNOWN.sight;
    }
    foes.length=n;
  };
  /** Nobody left to fear for a moment: a flash or a ward holds whoever was after the visitor. */
  const allHeld=()=>said.state==='none'&&enemies.actors.some(e=>e.brain.mode==='stunned'&&(!!enemies.finalKind||level(e)&&flat(e)<KNOWN.sight));
  const NOBODY:Foe[]=[],moment={chasing:false,searching:false,hidden:false,frozen:false,stunned:false,finale:false,distance:undefined as number|undefined,remembered:0,noticed:0};
  // One object for the director, whose readers are made once.
  const question:DirectorInput={dt:0,player:camera.position,floor:0,chase:false,contact:false,sighted:false,held:false,masks,stops:enemies.patrolTargets,field:(from,floor)=>enemies.pathsTo(from,floor),lit:(p,floor)=>place.signals.lit?.(p,floor)??0};
  /** Dusk: whoever lives beside the entrance is on the far end of its round when the visitor comes in, each at another stop. Their homes stay
   * where they are. In the hotel everybody is so slow that they have to be near. */
  const clearThreshold=()=>{
    const way=enemies.pathsTo(SPAWN,0),taken=new Set<string>();
    for(const e of enemies.actors){
      if(e===pursuer||e.dormant||e.leash||e.floor>.5||way(e.position)>=THRESHOLD)continue;let best:typeof enemies.patrolTargets[number]|null=null,least=Infinity;
      for(const s of enemies.patrolTargets){if(s.floor>.5||taken.has(s.id))continue;const d=way(s.point),off=hypot2(s.point.x-e.home.x,s.point.z-e.home.z);if(d>=THRESHOLD&&d<Infinity&&off<least){best=s;least=off;}}
      if(best){taken.add(best.id);e.position={x:best.point.x,z:best.point.z};}
    }
  };
  /** No noise and no fire calls anybody before the first shadow was before his eyes: he has to have seen what it is that he calls. */
  const learn=()=>{
    if(novice==='waits'){if(now.hunted||foes.some(f=>f.clear&&f.inView&&f.distance<=KNOWN.sight))novice='meets';}
    else if(director!.state==='relief'){novice=null;enemies.manner=mannerRules(now.mode);}
  };
  return {
    noticeLevel,
    /** What the visitor knows. */
    get known(){return said;},get notice(){return notice;},
    /** Reads the masks once all of them have moved, and tells of what is new. */
    step(dt:number,live:number,caught:boolean,seen:boolean){
      const quiet=now.mode==='gallery'||goal.completed;reading=true;lines.length=enemies.actors.length;lines.fill(0);watch();said=known.step(live,quiet?NOBODY:foes);notice=quiet?0:noticeLevel();
      const chase=!quiet&&pursued,escapes=run.escapes,stunned=!quiet&&allHeld();
      const m=moment;m.chasing=chase;m.searching=said.state==='search';m.hidden=!seen&&!enemies.finalKind;m.frozen=tools.stop.active;m.stunned=stunned;m.finale=!!enemies.finalKind;m.distance=said.distance??undefined;m.remembered=said.remembered;m.noticed=notice;run.step(dt,m);
      if(!told&&!quiet&&noticeLevel(true)>=SUSPECT_AT){told=true;cues.push({kind:'notice'});}
      reading=false;
      if(chase&&!now.hunted&&!enemies.finalKind&&!caught)cues.push({kind:'chase'});
      now.hunted=chase;if(run.escapes>escapes)cues.push({kind:'escape'});
      return chase;
    },
    /** 緩急: sends one mask past after a long quiet, and the others away after an encounter. */
    direct(live:number){
      if(!director||!(live>0))return;
      const q=question,{state}=night.clock;q.dt=live;q.floor=now.elevation;q.chase=now.hunted;q.contact=contact;q.sighted=sighted;q.held=riding(place)||state==='warning'||state==='hunt';q.stops=enemies.patrolTargets;
      directorMasks(enemies.actors,pursuer.id,masks,enemies.patrolClock-STALE);
      for(const order of director.step(q))enemies.command(order);
      const calm=director.restFor();if(calm>0)night.clock.rest(calm);
      if(novice)learn();
      now.hearers=novice==='waits'?0:director.hearers;
    },
    /** `extra`: seconds of calm on top, for captures in quick succession. */
    captured(extra:number){if(novice){novice=null;enemies.manner=mannerRules(now.mode);}director?.captured(extra);known.reset();notice=0;now.hunted=false;now.hearers=director?.hearers??0;},
    reset(firstNight:boolean){
      const {mode}=now;enemies.manner=mode==='gallery'?null:mannerRules(mode);
      novice=firstNight&&enemies.manner?'waits':null;if(novice)enemies.manner={...enemies.manner!,...FIRST_POSE};
      director=mode==='gallery'?null:new EncounterDirector(TEMPO[mode],{...firstNight?{firstBeat:FIRST_BEAT}:{},...stage==='ultrareal'?HOTEL:{}});
      if(director&&stage!=='ultrareal')clearThreshold();
      known.reset();told=false;notice=0;now.hunted=false;now.hearers=novice?0:director?.hearers??ATTENTION[mode];
    },
  };
}
export type Threat=ReturnType<typeof createThreat>;
