import {AREA_MULTIPLIERS,createAreaLookup} from './area-rules.ts';
import {BEAT,BEAT_REACH,HOP,cellAt,cellsTo,createBeats,createLinks,raiseScene,type Scene} from './beats.ts';
import {BEAT_ORDER,SWEEP_NEAR,SWEEP_PACE,atEase} from './encounter-director.ts';
import type {Position} from './movement.ts';
import {gatedCells} from './movers.ts';
import type {NightClock} from './night-clock.ts';
import {SUSPECT_AT} from './notice.ts';
import {apart,riding,type Moment,type Place} from './run-state.ts';
import {ENEMY_PROFILES,type Enemy} from './shrine-gameplay.ts';
import {rayHits,segmentHits} from './spatial.ts';
/** 立ち姿, played: an ordinary mask is where one sees it and does not meet it. It walks there by the order that every patrol
 * obeys, waits out of sight until the visitor is about to look that way, takes one step and stands; once it has been seen it
 * takes its step back and walks its round. Its eyes and ears are open all the while, and nobody is told anything. */
export const STAGING={night:3,first:180,/** Seconds between two of them. */rest:45,/** Seconds before another try, when nobody was seen. */again:2,seen:1.2,stay:8,/** For so long it waits out of sight beyond the hour it expected. */wait:60,/** Metres of way within which a visitor is on the way there. */from:8,to:200,/** The last metres, in which nobody else is sent after them. */hush:32,/** Cells by which another place must be nearer before the mask gives up the first. */detour:3} as const;
/** Half the view as a cosine, as everywhere in the rules; heights of the visitor's eyes and of a masked face; metres to which a face is made out. */
const VIEW=Math.cos(.75),EYES=1.68,FACE=1.5,SIGHT=36;
/** A held mask looks at a point so far ahead of it; within .45 m it would have arrived. */
const AHEAD=.6,THERE=.5;
/** Radians by which a figure keeps the visitor out of the corner of its eye. */
const ASIDE=.22;
/** Seconds of the trail behind the visitor (longer than a halt to look about), and metres that nobody runs in one of them. */
const TRAIL=9,LEAP=12;
/** Metres between the mask's way and the visitor's, so that they do not meet before. */
const CLEAR_OF=12;
/** Whoever walks through the house also looks about: they come later than the way is long. A mask that is late all the same is called off unseen. */
const LOITER=2;
/** Seconds of way that a mask may still have before it when it goes straight to its place: nobody's path is known for longer. */
const LAST=9;
/** Pace of an order and pace near its end. The hotel is walked through at less than half of it. */
const PACE={far:SWEEP_PACE,own:2.6},HOTEL={far:1.45,own:.85};
/** Places of one landmark that are kept ready; one of them is played. */
const PLACES=6;
/** One step is a cell. Where that does not take it out of sight, up to so many. */
const STEPS=3;
/** What a place is worth from which the figure is just ahead for one step of the visitor, or beside them for two. */
const WORTH=.7,ASTRIDE=.35,ONWARD=5;
type Act={scene:Scene;mask:Enemy;leave:Position;/** Cells from where it waits to where it stands. */steps:number;/** Where the visitor is expected to come into view, and a few steps later. */first:Position;then:Position;phase:'walk'|'wait'|'step'|'stand'|'leave';left:number;seen:number;};
/** What the director says of the hour, and how it is told that somebody was seen. */
export type Tension={readonly tempo:'quiet'|'contact'|'relief';glimpsed():void;/** A figure takes the place of the next sweep; null when it is over. */lend(mask:number|null):void};
type House=Pick<Place,'stage'|'camera'|'layout'|'enemies'|'pursuer'|'obstacles'|'elevator'|'circus'|'works'>;
const middle=(cell:number):Position=>({x:((cell>>7)-64)*4,z:((cell&127)-64)*4});
export function createRunBeats(place:House,now:Pick<Moment,'mode'|'elevation'|'walls'|'hunted'>,night:{readonly clock:Pick<NightClock,'state'>},tension:Tension){
  const {camera,layout,enemies,pursuer,obstacles}=place,{plan,hill}=layout,here=camera.position,pace=place.stage==='ultrareal'?HOTEL:PACE;
  const scenes:Scene[]=[],used=new Set<number>(),trail=new Int32Array(TRAIL).fill(-1),way=new Int32Array(80);
  let links=new Uint8Array(0),red:(p:Position)=>boolean=()=>true,act:Act|null=null,held:Enemy|null=null,head=0,second=0,speed=0,lastX=NaN,lastZ=NaN,clock=0,rest=0,count=0,from=0,ended='';

  // ---- The places, found little by little while the night goes on --------------------------------------------------------
  const line=(walls:typeof obstacles,a:Position,b:Position)=>!rayHits(walls,a.x,EYES,a.z,b.x,FACE,b.z)&&!hill?.(a.x,a.z,EYES,b.x,b.z,FACE);
  const joined=(ax:number,az:number,bx:number,bz:number)=>{const d=HOP.indexOf((bx-ax)*128+bz-az as 1);return d>=0&&!!(links[(ax+64)*128+az+64]&1<<d);};
  function* scout():Generator<void,void>{
    links=createLinks(enemies.graph);yield;const colour=createAreaLookup(layout.walked);red=p=>colour(p)==='red';yield;
    const beats=createBeats(plan,layout.relief,joined),gated=gatedCells(layout.movers,plan);yield;
    for(const b of plan.buildings)if(BEAT[b.form]){// Nobody is posted on a bridge that the bell may shut.
      for(const beat of yield* beats.search(b.index,PLACES)){
        const scene=!gated.has(beat.stand.join())&&!gated.has(beat.leave.join())&&(yield* raiseScene(beat,links,enemies.nodes,(a,b)=>line(obstacles,a,b)));if(scene)scenes.push(scene);yield;
      }}
  }
  let search:Generator<void,void>|null=scout();

  // ---- Holding a mask: it goes on "walking" towards a point just before it, at no pace at all ----------------------------
  const paceAt=enemies.paceAt;
  enemies.paceAt=(at,dx,dz,v)=>held&&at===held.position&&held.brain.mode==='patrol'&&!held.investigate?0:paceAt?.(at,dx,dz,v)??1;
  /** The class only knows orders to its own stops: this one is among them for as long as the order is read. */
  const send=(e:Enemy,point:Position,hurry=0)=>{
    const stops=enemies.patrolTargets;held=null;
    stops.push({id:BEAT_ORDER,point,floor:0,visits:0,lastVisited:0});enemies.command({mask:e.id,stop:BEAT_ORDER,pace:hurry});stops.pop();
  };
  const hold=(e:Enemy,facing:number)=>{send(e,{x:e.position.x+Math.sin(facing)*AHEAD,z:e.position.z+Math.cos(facing)*AHEAD});held=e;};
  const bearing=(a:Position,b:Position)=>Math.atan2(b.x-a.x,b.z-a.z);
  /** How it stands: face to face where its eyes do not reach that far, else just so that the visitor is not before them yet. */
  const pose=({mask:e,first,then,leave}:Act)=>{
    const at=e.position,eyes=ENEMY_PROFILES[e.kind],t=enemies.modifiers.blueBalance,sense=red(at)?AREA_MULTIPLIERS.red.sense:AREA_MULTIPLIERS.blue.sense+(1-AREA_MULTIPLIERS.blue.sense)*Math.min(1,t);
    const reach=eyes.sight*sense*enemies.difficulty.sense*enemies.modifiers.sense,free=(f:number)=>!segmentHits(obstacles,at.x,at.z,at.x+Math.sin(f)*AHEAD,at.z+Math.cos(f)*AHEAD);
    const face=bearing(at,first);if(Math.min(apart(at,first),apart(at,then))>reach&&free(face))return face;
    const aside=Math.acos(eyes.cone)+ASIDE,on=bearing(at,then),side=Math.sin(on-face)>0?-1:1;
    for(const s of [side,-side])if(free(face+s*aside))return face+s*aside;
    return bearing(at,leave);
  };

  // ---- When, where and who ----------------------------------------------------------------------------------------------
  const calm=()=>{const {state}=night.clock;return (state==='calm'||state==='lull')&&!now.hunted&&now.elevation<1&&!riding(place);};
  /** Once a second: where the visitor is and how fast they went. */
  const remember=(live:number)=>{
    second+=live;if(second<1)return false;second=0;
    const gone=Math.hypot(here.x-lastX,here.z-lastZ);speed=gone<LEAP?gone:0;lastX=here.x;lastZ=here.z;
    // Caught, carried or fallen: whoever is suddenly elsewhere is on the way to nothing.
    if(!(gone<LEAP))trail.fill(-1);
    head=(head+1)%TRAIL;trail[head]=now.elevation<1?cellAt(here):-1;return true;
  };
  /** The cells from here down a field into `way`, straight on wherever that is no longer; their number, 0 if there are too many. */
  const follow=(field:Int16Array,cell:number)=>{
    let n=0,last=-1;way[n++]=cell;
    while(field[cell]>0){
      if(n===way.length)return 0;let d=last>=0&&links[cell]&1<<last&&field[cell+HOP[last]]===field[cell]-1?last:-1;
      for(let k=0;d<0&&k<4;k++)if(links[cell]&1<<k&&field[cell+HOP[k]]===field[cell]-1)d=k;
      if(d<0)return 0;last=d;cell+=HOP[d];way[n++]=cell;
    }
    return n;
  };
  const cosine=(from:number,to:number,p:Position)=>{const dx=(to>>7)-(from>>7),dz=(to&127)-(from&127),x=p.x-((to>>7)-64)*4,z=p.z-((to&127)-64)*4;return (dx*x+dz*z)/(Math.hypot(dx,dz)*Math.hypot(x,z)||1);};
  const reachOf=(cell:number,p:Position)=>Math.hypot(p.x-((cell>>7)-64)*4,p.z-((cell&127)-64)*4);
  const plot={first:0,then:0,worth:0,steps:1};
  /** What the visitor will have of it who comes this way and walks straight on: how long it stands before their eyes. */
  const foresee=({stand,view}:Scene,n:number)=>{
    plot.worth=0;let cell=way[n-1],before=way[n-2];plot.first=plot.then=cell;if(reachOf(cell,stand)<BEAT_REACH.near)return false;
    for(let k=0;k<ONWARD;k++){
      if(view[cell]===0&&reachOf(cell,stand)>=BEAT_REACH.near-2){const c=cosine(before,cell,stand);plot.worth+=c>=VIEW?1:c>.35?ASTRIDE:0;plot.then=cell;}
      const d=HOP.indexOf(cell-before as 1);if(!(links[cell]&1<<d))break;before=cell;cell+=HOP[d];
    }
    return plot.worth>=WORTH;
  };
  /** The same from the cell they are in; the cells of their way, 0 if nothing would come of it. */
  const expect=(scene:Scene,cell:number)=>{const n=follow(scene.view,cell);return n>1&&foresee(scene,n)?n:0;};
  const hiding=[-1],steps=[0];
  /** The step, or the few steps, that take it out of sight of whoever comes this way: a cell, and in `plot.steps` how far it is. */
  const wayOut=({beat,stand}:Scene):Position|null=>{
    const at=cellAt(stand),planned={x:beat.leave[0]*4,z:beat.leave[1]*4},a=middle(plot.first),b=middle(plot.then),hidden=(p:Position)=>!line(obstacles,a,p)&&!line(obstacles,b,p);
    plot.steps=1;if(hidden(planned))return planned;
    hiding.length=steps.length=1;hiding[0]=at;steps[0]=0;
    for(let i=0;i<hiding.length&&steps[i]<STEPS;i++)for(let d=0;d<4;d++){
      const to=hiding[i]+HOP[d];if(!(links[hiding[i]]&1<<d)||hiding.includes(to))continue;
      const p=middle(to);if(hidden(p)){plot.steps=steps[i]+1;return p;}hiding.push(to);steps.push(steps[i]+1);
    }
    return null;
  };
  /** How long it walks: hurried while it is far, by its own pace where it could be met, and with something to spare for doors. */
  const seconds=(e:Enemy,cells:number)=>{const m=cells*4,last=Math.min(m,SWEEP_NEAR),own=Math.max(pace.own,enemies.humanMotion?0:ENEMY_PROFILES[e.kind].patrol*.9*enemies.difficulty.speed);return 1+1.1*((m-last)/Math.max(pace.far,own)+last/own);};
  /** Who can be there in time, unseen and without crossing the visitor's way. */
  const choose=({home}:Scene,n:number,time:number)=>{
    let best:Enemy|null=null,least=Infinity;
    for(const e of enemies.actors){
      if(!atEase(e,pursuer.id)||e.leash||e.floor>.3||e.order&&!e.order.arrived&&e.order.pace===0&&e.order.stop!==BEAT_ORDER||enemies.flights.has(e.id))continue;
      const d=home[cellAt(e.position)];if(!(d>=0&&d<least)||seconds(e,d)>time||apart(e.position,here)<SIGHT&&line(now.walls,here,e.position)||meets(home,cellAt(e.position),n))continue;
      best=e;least=d;
    }
    return best;
  };
  /** The end of the visitor's way does not count: the mask has long been past it when they get there. */
  const meets=(home:Int16Array,cell:number,n:number)=>{
    for(let left=home[cell];left>1;left--){
      for(let k=0;k<n-3;k++)if(Math.hypot((way[k]>>7)-(cell>>7),(way[k]&127)-(cell&127))*4<CLEAR_OF)return true;
      let next=-1;for(let k=0;k<4;k++)if(links[cell]&1<<k&&home[cell+HOP[k]]===left-1)next=cell+HOP[k];if(next<0)return true;cell=next;
    }
    return false;
  };
  /** Seconds until a visitor so many cells of way off comes into view. */
  const eta=(far:number)=>far*4/Math.max(speed,2);
  /** Seconds it needs from where it waits to where it stands. */
  const lead=(cells:number)=>.9+cells*4/pace.own;
  /** How soon a visitor will be there, in cells: the way that is left, and what the last seconds took off it counts double. */
  const rank=(scene:Scene)=>{
    const far=scene.view[trail[head]],before=scene.view[trail[(head+1)%TRAIL]];
    return used.has(scene.beat.building)||far*4<STAGING.from||far*4>STAGING.to||before<0?Infinity:far-2*(before-far);
  };
  /** Somebody for the place that the visitor is coming to; whoever waits at another one already (`old`) is called off for it. */
  const cast=(old:Act|null)=>{
    const at=trail[head],past=trail[(head+1)%TRAIL];if(at<0||past<0||at===past)return;
    let best:Act|null=null,soon=old?Math.min(rank(old.scene),STAGING.to)-STAGING.detour:Infinity;
    for(const scene of scenes){
      const r=rank(scene);if(scene===old?.scene||r>=soon)continue;const far=scene.view[at];if(far>=scene.view[past])continue;
      const n=follow(scene.view,at);if(n<2)continue;
      // Only where to hide from them: whether they will look that way is asked when they are there, for they may turn until then.
      foresee(scene,n);
      const time=eta(far)*LOITER,mask=choose(scene,n,time),leave=mask&&wayOut(scene);if(!mask||!leave)continue;
      soon=r;best={scene,mask,leave,steps:plot.steps,first:middle(plot.first),then:middle(plot.then),phase:'walk',left:time+STAGING.wait,seen:0};
    }
    if(best){if(old)release('gone');act=best;tension.lend(best.mask.id);send(best.mask,best.leave,pace.far);}
  };

  // ---- One of them, from the order to the step back -----------------------------------------------------------------------
  const ours=(e:Enemy)=>e.order?.stop===BEAT_ORDER;
  /** It walks this errand and nothing else: whoever has heard, seen or suspected something is an ordinary mask again. */
  const willing=(e:Enemy)=>enemies.actors.includes(e)&&ours(e)&&(e.order!.arrived||e.patrol?.id===BEAT_ORDER)&&!e.dormant&&e.brain.mode==='patrol'&&!e.investigate&&(e.alert??0)<SUSPECT_AT;
  const release=(why:string)=>{const a=act!;held=null;act=null;ended=why;tension.lend(null);rest=a.seen>0?STAGING.rest:STAGING.again;if(ours(a.mask))enemies.command({mask:a.mask.id,stop:null,pace:0});};
  const arrived=(e:Enemy,p:Position)=>e.order!.arrived||apart(e.position,p)<THERE;
  const before=(p:Position)=>{const yaw=camera.rotation.y,dx=p.x-here.x,dz=p.z-here.z;return -Math.sin(yaw)*dx-Math.cos(yaw)*dz>=VIEW*Math.hypot(dx,dz);};
  const shown=(e:Enemy)=>apart(e.position,here)<SIGHT&&line(now.walls,here,e.position);
  /** Its round leads on from where it went, not back through the picture it has just left. */
  const walkOff=({mask:e,leave,scene}:Act)=>{
    const from=trail[(head+1)%TRAIL],visitor=from<0?here:middle(from),steps=cellsTo(links,[cellAt(leave)]);let best:string|null=null,least=Infinity;
    for(const t of enemies.patrolTargets){const i=cellAt(t.point),d=steps[i];if(t.floor<.3&&d>5&&d<least&&d<scene.home[i]&&apart(t.point,visitor)>44){best=t.id;least=d;}}
    release('done');if(best)enemies.command({mask:e.id,stop:best,pace:0});
  };
  const perform=(a:Act,live:number,tick:boolean)=>{
    const {mask:e,scene,leave}=a;if(!willing(e))return release('noticed');const showing=a.phase!=='walk'&&a.phase!=='wait';if(showing&&!calm())return release('hour');
    a.left-=live;const far=scene.view[cellAt(here)];
    if(a.phase==='stand'){
      if(shown(e)&&before(e.position)){
        // One that nobody sees was none: neither the place nor the night has had its figure yet.
        if(a.seen===0){used.add(scene.beat.building);count++;}
        a.seen+=live;tension.glimpsed();
      }
      if(a.seen>=STAGING.seen||a.left<=0){send(e,leave);a.phase='leave';a.left=STAGING.stay;}
      return;
    }
    if(a.phase==='leave'){if(arrived(e,leave)||a.left<=0)walkOff(a);return;}
    if(a.left<=0)return release('late');
    if(a.phase==='step'){
      if(arrived(e,scene.stand)){hold(e,pose(a));a.phase='stand';a.left=STAGING.stay;}
      return;
    }
    // Until it stands, nobody may see it: then it is a patrol like any other. It may set out and wait while somebody else
    // is met or fled from; it shows itself in the quiet only.
    if(shown(e))return release('seen');if(far<0||far*4>STAGING.to+STAGING.hush)return release('gone');
    if(tick&&tension.tempo!=='contact'&&calm()){cast(a);if(act!==a)return;}
    tension.lend(far*4<=STAGING.hush&&a.phase==='wait'&&tension.tempo==='quiet'?e.id:null);
    if(a.phase==='walk'&&arrived(e,leave)){hold(e,bearing(e.position,scene.stand));a.phase='wait';a.left=eta(far)+STAGING.wait;return;}
    // So long before the visitor, and no later: it stands there when they look, and nobody sees it come. Whoever is still on
    // the way when that moment is there walks on to the place without a halt.
    const needs=a.phase==='wait'?lead(a.steps):seconds(e,scene.home[cellAt(e.position)]),spare=far*4-speed*needs;
    if(far>0&&speed>.5&&needs<=LAST&&spare<=2&&spare>=-3&&tension.tempo==='quiet'&&calm()){
      // They need not come the way they were expected, so where it looks and where it goes is decided only now.
      if(!expect(scene,cellAt(here)))return release('gone');const out=wayOut(scene);if(!out)return release('gone');
      a.leave=out;a.first=middle(plot.first);a.then=middle(plot.then);send(e,scene.stand);a.phase='step';a.left=needs*2+2;
    }
  };
  return {
    get scenes(){return scenes as readonly Scene[];},get act(){return act;},/** How many were seen tonight. */get count(){return count;},get ended(){return ended;},
    /** After the director, whose word goes first. `live`: seconds in which time was running. */
    step(live:number){
      if(!(live>0)||now.mode==='gallery')return;
      clock+=live;rest-=live;const tick=remember(live);
      if(act)return perform(act,live,tick);
      if(search){if(search.next().done)search=null;}
      if(tick&&count<STAGING.night&&rest<=0&&clock>=from&&tension.tempo!=='contact'&&calm())cast(null);
    },
    /** Dusk. The masks are at home again and have no orders; the house is the same, so its places are kept. */
    reset(firstNight:boolean){act=held=null;tension.lend(null);used.clear();trail.fill(-1);head=second=speed=clock=rest=count=0;lastX=lastZ=NaN;from=firstNight?STAGING.first:0;ended='';},
  };
}
export type RunBeats=ReturnType<typeof createRunBeats>;
