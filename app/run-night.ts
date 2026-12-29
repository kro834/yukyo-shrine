import type {ItemKind} from './item-bag.ts';
import {enemyDirection} from './enemy-direction.ts';
import type {Position} from './movement.ts';
import {NightClock,chooseSleepers,nightConfig,type NightEvent,type NightInput} from './night-clock.ts';
import type {RunProgress} from './run-progress.ts';
import {riding,type Moment,type Place} from './run-state.ts';
import type {Tools} from './run-tools.ts';
import {seededRandom} from './seeded-random.ts';
import {HIT} from './structures/kinds/shoro.ts';
/** The first two bells of a night are struck in sight: the log starts from its place of rest, half a swing under way, and the note waits for it. */
const LOG=HIT*(1-.5/.64);
import type {Beads} from './world-contract.ts';
/** Seconds without a warning on the very first night, so that the bell is not the first thing anybody learns. */
const FIRST_NIGHT=180;
/** For so long a sleeper waits until nobody is near or watching; then it rises all the same. */
const WAKE_PATIENCE=60;
/** The bell of the shrine: whom it wakes, where it sends them, and what surviving it is worth. */
export function createNight(place:Place,now:Moment,run:RunProgress,tools:Tools){
  const {seed,camera,layout,enemies,pursuer,cues,search,works}=place;
  // Own seeded streams, so that beads, mirrors and the finale keep their places whatever the bell does.
  let random=seededRandom(seed^0x7a11),clock=new NightClock(nightConfig('normal')),waking=0,patience=0;
  /** Whom the flash has laid to sleep since the last bell. Noise or a touch may have woken them again by then. */
  const sealed=new Set<number>();
  /** `deserted`: the visitor was caught during a hunt, so nobody goes to the spot any more. */
  let reward:ItemKind|null=null,finalePhase:0|1|2|null=null,deserted=false;
  // Every bell of the night hangs in the tower, if there is one: he hears from where, and how far away.
  const tower=layout.structures.placed.find(p=>p.kind==='shoro')?.centre;
  const from=()=>{if(!tower)return {};const d=enemyDirection(camera.position,tower,camera.rotation.y);return {distance:d.distance,angle:d.angle};};
  const NOW:NightInput={liveDt:0,elapsed:0,chasing:false,riding:false,player:camera.position,floor:0};
  const asleep=()=>{let n=0;for(const e of enemies.actors)if(e.dormant)n++;return n;};
  const stillSealed=()=>{let n=0;for(const id of sealed)if(enemies.dormantIds.has(id))n++;return n;};
  const toll=(ev:Extract<NightEvent,{kind:'toll'}>)=>{
    enemies.modifiers.blueBalance=clock.blueBalance;
    // Whoever fell asleep under the flash rises with the next bell, beside those whose turn it is.
    waking+=Number.isFinite(ev.wake)?ev.wake+stillSealed():asleep();sealed.clear();patience=WAKE_PATIENCE;
    enemies.hunt(ev.origin,ev.floor,clock.config.hunters,clock.config.huntSeconds,random);search.tolled(ev.origin,ev.floor);
    cues.push({kind:'bell',beat:'toll',count:ev.phase+1,...from(),...(tower&&ev.tolls<3?{wait:LOG}:{})});works?.toll(Math.min(3,ev.tolls) as 1|2|3);
  };
  const huntEnds=(survived:boolean)=>{
    if(survived){run.hunts++;reward=tools.reward();}
    search.tolled(null);cues.push({kind:'bell',beat:'end',count:0,survived});
  };
  const wake=(live:number)=>{
    if(waking<=0)return;
    patience-=live;waking-=enemies.wakeBatch(waking,camera.position,now.elevation,now.walls,patience<=0);
    if(!enemies.actors.some(e=>e.dormant))waking=0;
  };
  return {
    get clock(){return clock;},get asleep(){return asleep();},get reward(){return reward;},
    /** The hour in which the last pursuer rose. */
    get finalePhase(){return finalePhase;},
    /** The spot the bell calls to, from the first hum until the hunt is over. */
    get spot(){return clock.state==='warning'||clock.state==='hunt'&&!deserted?clock.origin:null;},
    step(live:number,chase:boolean){
      NOW.liveDt=live;NOW.elapsed=run.elapsed;NOW.chasing=chase;NOW.riding=riding(place);NOW.floor=now.elevation;
      for(const ev of clock.step(NOW)){
        if(ev.kind==='warning'){deserted=false;cues.push({kind:'bell',beat:'warning',count:1,...from()});}
        else if(ev.kind==='toll')toll(ev);
        else if(ev.kind==='hunt-end')huntEnds(ev.survived);
        else cues.push({kind:'bell',beat:'lull',count:0});
      }
      wake(live);
    },
    /** The visitor has struck the bell himself; false: it stays silent. He hears it whatever the clock was doing, as soon as
     * the log has reached the bronze. */
    strike(at:Position,floor=0){
      if(now.mode==='gallery'||!clock.strike(at,floor))return false;
      deserted=false;cues.push({kind:'bell',beat:'warning',count:1,wait:HIT,...from()});return true;
    },
    /** So many seconds of quiet, bought by what a machine did. */
    rest(seconds:number){clock.rest(seconds);},
    pickup(color:'blue'|'red'|'gold'){clock.pickup(color);},
    /** What was offered buys time; true when it bought any. */
    purify(used:Beads){return clock.purify(used)>0;},
    /** The flash has laid masks to sleep. `before`: who slept already; their turn is counted by the bell itself. */
    seal(before:ReadonlySet<number>){for(const id of enemies.dormantIds)if(!before.has(id))sealed.add(id);},
    /** The last pursuer has the night to itself. */
    finaleBegins(){finalePhase=clock.phase;if(clock.state==='hunt')search.tolled(null);clock.stop();},
    /** `resumes`: the capture has cleared a finale although the gate is still shut. */
    captured(extra:number,resumes:boolean){
      if(resumes)clock.resume();
      deserted=clock.state==='hunt';clock.captured(extra);if(waking>0)patience=WAKE_PATIENCE;
    },
    /** Dusk. Omens that let the night begin late have already woken the first of the sleepers. */
    reset(firstNight:boolean){
      const {omen}=now;clock=new NightClock(nightConfig(now.mode,{...omen,firstWarningAfter:firstNight?FIRST_NIGHT:undefined}));
      random=seededRandom(seed^0x7a11);waking=patience=0;sealed.clear();reward=finalePhase=null;deserted=false;
      enemies.modifiers={blueBalance:clock.blueBalance,sense:omen.sense,hearing:omen.hearing};
      const batches=clock.config.sleepers,all=batches[0]+batches[1],still=batches.slice(clock.config.startTolls).reduce((a,b)=>a+b,0);
      const chosen=all>0?chooseSleepers(enemies.actors,pursuer.id,all,seededRandom(seed^0x51ee9)):[];
      enemies.setDormant(chosen.slice(chosen.length-still));
    },
  };
}
export type RunNight=ReturnType<typeof createNight>;
