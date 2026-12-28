/** Plays whole nights without a picture: the real masks, doors, bell, director, lanterns and dark-adapted eyes against
 * scripted visitors who react to what they could see or hear and to nothing else.
 *
 *   node --experimental-transform-types --no-warnings scripts/night-sim.ts <stage> <mode> <careful|typical|runner> <seeds…>
 *   … <stage> <mode> <finale|finale-flash> <seeds…>     both pursuers, from a blue bead to the gate
 *   … <stage> <mode> door <seeds…>                      what one shut door is worth
 *
 * Options: seconds=900 (a night at most), budget=85 (seconds of computing, then it stops and says so),
 * off=director,manner,budget (rules left out), sill,kneel (the ring ends with the rite, no kneeling at the third breath),
 * lanterns,dark,exposure,doors,guard,waking (modules left out).
 * Seeds may be written 1-8. One line per run, then the medians.
 * Long series run in pieces: log=<file> keeps every run, and the same line with `sum` in place of the seeds adds them up. */
import {appendFileSync,readFileSync} from 'node:fs';
import {createSectorLayout} from '../app/sector-layout.ts';
import {Doors,Enemies,openPursuedDoor,segmentBlocked,type Enemy,type EnemyKind,type HearOptions} from '../app/shrine-gameplay.ts';
import {STAIRS,stairRails,upperDoors} from '../app/annex.ts';
import {ShrineGoal,RITE_RADIUS,RITE_SECONDS} from '../app/shrine-goal.ts';
import {collectionReady} from '../app/goal-rules.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {beadInventory,chooseReadableMagatama,collectMagatama,dropHeld,placeMagatama,placeRedMagatama,scatterDropped,spendBeads,type Bead} from '../app/magatama.ts';
import {NightClock,chooseSleepers,nightConfig} from '../app/night-clock.ts';
import {STAGES,stageRules,type StageId} from '../app/stage-profile.ts';
import {modeAids,noticeRules} from '../app/play-mode.ts';
import {lightBlocked} from '../app/flash-visibility.ts';
import {SPRINT_SPEED,WALK_SPEED,movePlayer,type Obstacle,type Position} from '../app/movement.ts';
import {combineObstacles} from '../app/spatial.ts';
import {RunningSteps} from '../app/footsteps.ts';
import {Stamina} from '../app/stamina.ts';
import {BURST_RECHARGE} from '../app/burst-recharge.ts';
import {ringScale,RITE_CALL,FINALE_STUN} from '../app/enemy-traits.ts';
import {ATTENTION,fireHear,noiseHear} from '../app/attention.ts';
import {EncounterDirector,TEMPO,directorMasks,type DirectorMask} from '../app/encounter-director.ts';
import {enemyRead,mannerRules} from '../app/enemy-manner.ts';
import {KnownThreat,type Foe} from '../app/known-threat.ts';
import {LEASH} from '../app/enemy-rules.ts';
import {START,chooseAltar} from '../app/finale-room.ts';
import {gatedCells,openColour,passageShut,passages} from '../app/movers.ts';

type Visitor='careful'|'typical'|'runner';
const VISITORS=['careful','typical','runner'],MODES=['normal','hard','nightmare'],SPAWN={x:0,z:14},DT=.05,EYE=1.5;
const args=process.argv.slice(2),option=(name:string)=>args.find(a=>a.startsWith(name+'='))?.slice(name.length+1);
const [stageArg='shrine',modeArg='normal',who='typical',...rest]=args.filter(a=>!a.includes('='));
if(!Object.hasOwn(STAGES,stageArg)||!MODES.includes(modeArg)||![...VISITORS,'finale','finale-flash','door'].includes(who)){console.error('night-sim.ts <'+Object.keys(STAGES).join('|')+'> <'+MODES.join('|')+'> <'+VISITORS.join('|')+'|finale|finale-flash|door> <seeds…>');process.exit(2);}
const stage=stageArg as StageId,mode=modeArg as 'normal'|'hard'|'nightmare',hotel=stage==='ultrareal';
const adding=rest[0]==='sum',book=option('log'),seeds=(rest.length?rest:['1','2']).flatMap(s=>{const [a,b]=s.split('-').map(Number);return b?Array.from({length:b-a+1},(_,i)=>a+i):[a];}).filter(Number.isFinite);
const limit=Number(option('seconds')??900),allowed=Number(option('budget')??85)*1e6,off=new Set((option('off')??'').split(','));
// Its own computing and not the clock on the wall: a busy machine must not cut a night short.
const spent=()=>{const u=process.cpuUsage();return u.user+u.system;},late=()=>spent()>allowed;
// Modules of other units: whatever is missing is left out and named in the first line.
const optional=async<T>(name:string,load:()=>Promise<T>)=>off.has(name)?null:load().catch(()=>null);
const lanternKit=await optional('lanterns',()=>import('../app/crossing-lanterns.ts')),districtKit=await optional('lanterns',()=>import('../app/districts.ts'));
const darkKit=await optional('dark',()=>import('../app/dark-sight.ts')),exposureKit=await optional('exposure',()=>import('../app/exposure.ts'));
const doorKit=await optional('doors',()=>import('../app/door-motion.ts')),guardKit=await optional('guard',()=>import('../app/guard-post.ts')),wakingKit=await optional('waking',()=>import('../app/waking.ts'));

const hyp=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z),cell=(p:Position)=>Math.round(p.x/4)+','+Math.round(p.z/4);
const turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const quant=(a:readonly number[],q:number)=>{if(!a.length)return NaN;const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(q*s.length))];};
const num=(x:number,digits=0)=>Number.isFinite(x)?x.toFixed(digits):'–',clock=(s:number)=>Number.isFinite(s)?Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'):'–';

/** The placement of shrine-world.ts without its meshes; furniture and scenery are missing, so rooms are a little emptier than in play. */
function house(seed:number){
 const layout=createSectorLayout(seed,stage),doors=new Doors([...layout.doors,...upperDoors].map(d=>hotel?{...d,opening:1.35}:d)),runRandom=seededRandom(seed^0x918237);
 const altarRooms=layout.expansionAreas.filter(r=>!r.bead&&r.x2-r.x1===2&&r.z2-r.z1===2),room=chooseAltar(layout.plan,altarRooms,layout.doors,runRandom(),START,layout.structures.joined).room;
 const goal=new ShrineGoal({x:(room.x1+room.x2)*2,z:(room.z1+room.z2)*2-15.5},.7),walls:Obstacle[]=[...layout.obstacles,...doors.frames,...stairRails,...goal.walls],maskWalls=[...walls,...STAIRS];
 const roster:EnemyKind[]|undefined=hotel?['hotelStaff','hotelGuest']:stage==='error'?['errorWatch','errorWeep']:stage==='parallel'?['parallax','crusher','parallax','warden']:undefined;
 // Of everything that moves only the bell gates change a way: the moon doors open to whoever comes.
 const gated=gatedCells(layout.movers,layout.plan),barred=(p:Position)=>gated.has(cell(p))||layout.structures.reserved(Math.round(p.x/4),Math.round(p.z/4));
 const enemies:Enemies=new Enemies(layout.walked,maskWalls,roster,barred);enemies.humanMotion=hotel;enemies.hill=layout.hill;enemies.setPassages(passages(layout.movers,layout.plan));
 const beads:Bead[]=[...placeMagatama(layout.rooms,walls,[]),...placeRedMagatama(layout.cells,enemies.nodes.values(),walls,seededRandom(seed^0x5231))];
 const alleys=[...enemies.nodes.values()].filter(p=>layout.grid.get(cell(p))?.kind==='yokocho'&&!barred(p)&&!walls.some(o=>p.x>o.minX-1&&p.x<o.maxX+1&&p.z>o.minZ-1&&p.z<o.maxZ+1));
 const guard=enemies.actors.find(e=>e.kind==='danger')??enemies.actors.find(e=>e.kind==='errorWeep'&&e.homeFloor===0)??enemies.actors[0];
 guard.home={...alleys.reduce((a,b)=>hyp(a,SPAWN)>hyp(b,SPAWN)?a:b)};
 const gold=chooseReadableMagatama(alleys,enemies.nodes.values(),walls,runRandom);beads.push({id:'gold-yokocho',position:gold,floor:0,color:'gold',collected:false,offered:false,home:{...gold,floor:0}});
 enemies.addPatrolTargets([...beads.map(b=>({id:'room:'+b.id,position:b.position,floor:b.floor})),...layout.expansionAreas.map(r=>({id:r.id,position:{x:(r.x1+r.x2)*2,z:(r.z1+r.z2)*2},floor:0}))]);
 const list=districtKit?.districts(layout.sectors)??[],at=(p:Position,c?:'blue'|'red'|'gold')=>districtKit!.districtAt(list,p,c);
 const inRoom=(x:number,z:number)=>layout.expansionAreas.some(r=>x>=r.x1*4-2&&x<=r.x2*4+2&&z>=r.z1*4-2&&z<=r.z2*4+2);
 const sites=lanternKit&&districtKit?lanternKit.lanternSites(list,layout.sectors,enemies.nodes,enemies.graph,inRoom,walls,new Set(layout.plan.lanterns.map(([x,z])=>x+','+z))):[];
 const bodies=sites.map(s=>lanternKit!.lanternBlocker(s));walls.push(...bodies);maskWalls.push(...bodies);
 const doorCells=new Set<string>();for(const {spec:d} of doors.states)for(let i=-1;i<=1;i++)for(let k=-1;k<=1;k++)doorCells.add(cell({x:d.x+i*4,z:d.z+k*4}));
 return {seed,layout,doors,doorCells,goal,walls,maskWalls,enemies,beads,guard,runRandom,list,at,lanterns:lanternKit&&districtKit?new lanternKit.CrossingLanterns(sites,at):null,rooms:layout.expansionAreas,
  glow:darkKit?.glowDoors(doors.states.map(d=>d.spec),layout.expansionAreas)??[]};
}
type House=ReturnType<typeof house>;
type Chase={start:number;end:number;caught:boolean;crowd:number};

class Night{
 t=0;p:Position={...SPAWN};yaw=0;light=true;moving=false;running=false;route:Position[]=[];
 readonly h:House;readonly es:Enemies;readonly night:NightClock;readonly random:()=>number;private readonly nightRandom:()=>number;
 private readonly director:EncounterDirector|null;private readonly known=new KnownThreat();private readonly steps=new RunningSteps();private readonly stamina=new Stamina();
 private readonly eyes=darkKit?new darkKit.NightEyes():null;private readonly reader=darkKit?new darkKit.DoorReader():null;private readonly hands=doorKit?new doorKit.DoorHands():null;private readonly streak=wakingKit?new wakingKit.CaptureStreak():null;
 private readonly masks:DirectorMask[]=[];private readonly foes:Foe[]=[];private readonly seen=new Set<string>();private readonly empty=new Set<number>();private readonly done=new Set<number>();
 private collision:Obstacle[]=[];private maskCollision:Obstacle[]=[];private built:Obstacle[]|null=null;private gate:Obstacle[]|null=null;private lastLook=-1;private fieldKey='';private field=new Map<string,number>();
 // ---- what the visitor is up to
 private plan:'search'|'bead'|'lantern'|'altar'|'flee'|'gate'='search';private targetRoom=-1;private pause=0;private hiding=0;private fleeing=0;private startled=0;private wary=0;private freeze=0;private stuck=0;private pace=0;private burst=0;private aim=0;private offered=0;private lastDir:Position={x:0,z:0};private corner=0;
 private pendingWake=0;private pendingFor=0;private grace=0;private finales=0;private bell:{origin:Position}|null=null;private danger:Position|null=null;private dangerFor=0;private lastBreath=0;private chasing=false;
 // ---- what is measured
 readonly chases:Chase[]=[];readonly captures:number[]=[];readonly gaps:number[]=[];readonly entered=new Set<number>();tolls=0;lastNight=0;first=Infinity;firstBead=Infinity;readyAt=Infinity;clear=Infinity;converging=0;bursts=0;arrived=Infinity;closest=Infinity;goldRun=false;private gap=0;private second=0;private calls=0;
 constructor(h:House,readonly visitor:Visitor,readonly flash=true){
  this.h=h;const e=this.es=h.enemies;this.random=seededRandom(Math.imul(h.seed,7919)^0xabc);this.nightRandom=seededRandom(h.seed^0x7a11);
  e.difficulty=stageRules(stage,mode);e.notice=noticeRules(mode);e.modifiers={blueBalance:0,sense:1,hearing:1};this.stamina.setEnabled(modeAids(mode).staminaForced);
  if(!off.has('manner'))e.manner=mannerRules(mode);
  if(guardKit&&stage!=='error'&&!hotel){const gold=h.beads.find(b=>b.color==='gold')!,from=this.flood(cell(gold.position)),post=guardKit.guardPost(gold.position,e.nodes,p=>from.get(cell(p))??Infinity,SPAWN,h.goal.altar);if(post)h.guard.home=post;}
  this.night=new NightClock(nightConfig(mode));const [a,b]=this.night.config.sleepers;e.setDormant(chooseSleepers(e.actors,h.guard.id,a+b,seededRandom(h.seed^0x51ee9)));e.reset();this.leash();this.gates(openColour(0,false));
  this.director=off.has('director')?null:new EncounterDirector(TEMPO[mode],hotel?{pace:1.45,reach:54}:{});this.refresh();
 }
 private readonly closed=new Set<string>();
 /** The bell opens the bridges of one colour and shuts those of the other; whoever is on a shut one still gets out. */
 private gates(open:'white'|'black'|'both'){const {movers,plan}=this.h.layout,all=passages(movers,plan);this.closed.clear();all.forEach((cells,p)=>{if(passageShut(p,open))for(const c of cells)this.closed.add(c);});this.es.shutPassages(p=>passageShut(p,open),all.length);}
 private leash(){if(guardKit&&!hotel)Object.assign(this.h.guard,{leash:{home:{...this.h.guard.home},metres:LEASH}});}
 private refresh(){const g=this.h.doors.blockers(),gate=this.h.goal.blockers();if(g===this.built&&gate===this.gate)return;this.built=g;this.gate=gate;this.collision=combineObstacles(this.h.walls,g,gate);this.maskCollision=combineObstacles(this.h.maskWalls,g,gate);}
 private flood(from:string){const d=new Map<string,number>([[from,0]]),q=[from];for(let i=0;i<q.length;i++)for(const n of this.es.graph.get(q[i])??[])if(!d.has(n)){d.set(n,d.get(q[i])!+4);q.push(n);}return d;}
 private here(p=this.p){let best:string|null=null,least=Infinity;const x=Math.round(p.x/4),z=Math.round(p.z/4);for(let i=-2;i<=2;i++)for(let k=-2;k<=2;k++){const id=(x+i)+','+(z+k),n=this.es.nodes.get(id);if(!n)continue;const d=hyp(n,p);if(d<least&&!segmentBlocked(p,n,this.h.walls)){least=d;best=id;}}return best;}
 /** Path metres from where the visitor stands; walking a cell changes it, thinking does not. */
 private around(){const k=this.here();if(k&&k!==this.fieldKey){this.fieldKey=k;this.field=this.flood(k);}return this.field;}
 private way(goal:(k:string)=>boolean,avoid?:(k:string)=>boolean):Position[]|null{
  const from=this.here();if(!from)return null;const parent=new Map<string,string|null>([[from,null]]),q=[from];
  for(let i=0;i<q.length;i++){if(goal(q[i])){const out:Position[]=[];let k:string|null=q[i];while(k){out.push(this.es.nodes.get(k)!);k=parent.get(k)??null;}return out.reverse();}for(const n of this.es.graph.get(q[i])??[])if(!parent.has(n)&&!avoid?.(n)&&(!this.closed.has(n)||this.closed.has(q[i]))){parent.set(n,q[i]);q.push(n);}}
  return null;
 }
 /** Asked by the visitor's eyes, the director and the honest threat within one step: the line is drawn once per move. */
 private sees=(e:Enemy)=>{
  if(Math.abs(e.floor)>=1||hyp(e.position,this.p)>=40)return false;const old=this.lines.get(e.id),{x,z}=e.position;
  if(old&&old.x===x&&old.z===z&&old.px===this.p.x&&old.pz===this.p.z&&old.walls===this.maskCollision)return old.clear;
  const clear=!lightBlocked({x,z,y:e.floor+1.6},{...this.p,y:EYE},this.maskCollision);this.lines.set(e.id,{x,z,px:this.p.x,pz:this.p.z,walls:this.maskCollision,clear});return clear;
 };
 private readonly lines=new Map<number,{x:number;z:number;px:number;pz:number;walls:unknown;clear:boolean}>();
 private inFront(at:Position,half=Math.PI/4){return Math.abs(turn(Math.atan2(at.x-this.p.x,at.z-this.p.z)-this.yaw))<half;}
 private clearTo=(a:Position,b:Position)=>!segmentBlocked(a,b,this.collision);
 private get inventory(){return beadInventory(this.h.beads);}
 private get totals(){const i=this.inventory,g=this.h.goal;return {blue:i.blue+g.blueOffered,red:i.red+g.redOffered,gold:i.gold+g.goldOffered};}
 /** Colours a visitor goes out of the way for: the careful one keeps to blue, the runner grabs the gold. */
 private wants(c:Bead['color']){return c==='blue'||c==='red'&&this.visitor!=='careful'||c==='gold'&&this.goldRun;}

 step(){
  const {h,es}=this,dt=DT;this.t+=dt;const finale=!!es.finalKind;
  // ---- eyes
  const visible=es.actors.filter(e=>!e.dormant&&(e.wakeIn??0)<=0&&hyp(e.position,this.p)<28&&this.sees(e)),hunters=es.actors.filter(e=>{const r=enemyRead(e);return (r==='chase'||r==='startle'||r==='trace')&&(e.wakeIn??0)<=0;});
  if(Math.floor(this.t*3)!==this.lastLook){this.lastLook=Math.floor(this.t*3);const x=Math.round(this.p.x/4),z=Math.round(this.p.z/4);for(let i=-3;i<=3;i++)for(let k=-3;k<=3;k++){const id=(x+i)+','+(z+k),n=es.nodes.get(id);if(n&&!this.seen.has(id)&&hyp(n,this.p)<11&&this.clearTo(this.p,n))this.seen.add(id);}}
  // ---- mind and legs
  const before={...this.p};this.moving=this.running=false;this.burst=Math.max(0,this.burst-dt);this.grace=Math.max(0,this.grace-dt);
  if(finale)this.finaleMind(dt);else this.mind(dt,visible,hunters);
  this.stamina.step(dt,this.running,this.moving,this.running&&this.moving);
  if(this.flash&&this.burst<=0){const near=es.actors.find(e=>hyp(e.position,this.p)<(finale?7:9)&&(e.wakeIn??0)<=0&&e.brain.mode==='chase'&&this.sees(e));if(!near)this.aim=.45+this.random()*.7;else if((this.aim-=dt)<=0){for(const e of es.actors)if(!e.dormant&&hyp(e.position,this.p)<10&&this.sees(e))es.stunActor(e,finale?FINALE_STUN:undefined);this.burst=BURST_RECHARGE;this.bursts++;}}
  // ---- noise, doors
  const budget=off.has('budget')||finale?undefined:this.director?this.director.hearers:ATTENTION[mode];
  const noise=(cause:'steps'|'door',scale=1)=>{const o:HearOptions=budget===undefined?{scale}:noiseHear(cause,budget,es.difficulty.search,scale);es.hear(this.p,0,o);};
  if(this.steps.update(dt,this.running,this.moving))noise('steps');
  this.doorStep(dt,{x:(this.p.x-before.x)/dt,z:(this.p.z-before.z)/dt},noise);
  // A mask with no door in reach waits for none; asking all three hundred would be half of the run.
  for(const e of es.actors)if(h.doorCells.has(cell(e.position)))openPursuedDoor(h.doors,e,h.maskWalls,dt);else e.doorWait=0;
  h.doors.update(dt,this.p,0);this.refresh();
  // ---- lanterns, darkness
  const struck=hunters.length>0;
  if(h.lanterns)for(const ev of h.lanterns.step(dt,dt,{position:this.p,floor:0,move:this.moving?1:0,running:this.running,struck,finale,touching:finale?h.lanterns.passing(this.p,0,this.clearTo):null,masks:es.actors.map(e=>({position:e.position,floor:e.floor,awake:!e.dormant&&e.brain.mode!=='stunned'})),beads:h.beads}))
   if(ev.kind==='lit'&&!finale){const o:HearOptions=fireHear(this.night.phase,budget??ATTENTION[mode],es.difficulty.search);this.calls+=es.hear(ev.site.position,0,o)?1:0;}
  const flame=!!h.lanterns?.flameNear(this.p,0,this.clearTo),loud=this.running&&this.moving,shown=exposureKit?exposureKit.exposure({torch:this.light,running:loud,lamp:flame}):this.light||loud?1:0;
  if(this.eyes&&this.reader&&darkKit){const e=this.eyes.step(dt,shown===0);if(e>=.9)for(const r of this.reader.step(dt,this.p,this.yaw+Math.PI,0,e,h.glow,darkKit.roomBeads(h.beads,h.rooms),this.clearTo,i=>h.doors.states[i].progress))if(!r.colour||!this.wants(r.colour))this.empty.add(r.room);}
  // ---- beads and the gate
  const had=new Set(h.beads.filter(b=>b.collected));collectMagatama(h.beads,this.p,0,this.collision,b=>b.color!=='gold'||this.goldRun||!!b.dropped||this.finales>0);
  for(const b of h.beads)if(b.collected&&!had.has(b)){if(b.dropped)b.dropped=false;else{this.night.pickup(b.color);this.firstBead=Math.min(this.firstBead,this.t);}this.route=[];this.plan='search';}
  if(!finale&&this.grace<=0&&collectionReady(this.totals)){this.beginFinale(()=>h.runRandom());this.readyAt=Math.min(this.readyAt,this.t);}
  h.goal.riteSeconds=this.finales?RITE_SECONDS:0;h.goal.update(dt,this.p,0,es.finalKind?dt:0);this.refresh();
  if(es.finalKind){
   const boss=es.actors[0],away=hyp(boss.position,h.goal.altar),ring={center:h.goal.altar,radius:RITE_RADIUS,scale:ringScale(es.finalKind,es.difficulty.speed),call:h.goal.riteActive?RITE_CALL:1};
   // The gate needs a second to open: without the ring until the visitor is through, most are caught in front of it.
   es.ring=h.goal.riteActive||h.goal.unlocked&&!off.has('sill')?ring:null;
   if(h.goal.riteActive&&away<9)this.arrived=Math.min(this.arrived,h.goal.rite);
   if(h.goal.breath>this.lastBreath){this.lastBreath=h.goal.breath;if((this.lastBreath<3||!off.has('kneel'))&&away<RITE_RADIUS)es.stunActor(boss,1.2);}
   if((boss.wakeIn??0)<=0)this.closest=Math.min(this.closest,hyp(boss.position,this.p));
  }else es.ring=null;
  if(h.goal.completed){this.clear=this.t;return true;}
  // ---- masks
  es.playerMoving=this.moving;es.playerRunning=loud;es.playerCrouching=false;es.playerExposure=shown;
  const caught=es.update(dt,this.p,this.maskCollision,0,undefined,shown>0,undefined,this.light);
  this.afterMasks(dt,caught);
  return false;
 }
 private afterMasks(dt:number,caught:boolean){
  const {h,es}=this,finale=!!es.finalKind;let chase=false,contact=false,sighted=false,crowd=0;this.foes.length=0;
  for(const e of es.actors){
   if(e.dormant||(e.wakeIn??0)>0)continue;const read=enemyRead(e),pursuing=read==='chase'||read==='startle'||read==='trace',d=hyp(e.position,this.p),clear=d<40&&this.sees(e);
   chase||=pursuing;if(pursuing)crowd++;contact||=(e.alert??0)>=.35;sighted||=clear&&d<=28;
   if(e.brain.mode!=='stunned')this.foes.push({id:e.id,distance:d,clear,inView:this.inFront(e.position,.75),pursuing,searching:!!e.investigate&&e.searchTime>0});
  }
  const threat=this.known.step(dt,this.foes),bell=this.night.state==='warning'||this.night.state==='hunt';
  if(this.director&&!finale&&!caught){
   const o=this.director.step({dt,player:this.p,floor:0,chase,contact,sighted,held:bell,masks:directorMasks(es.actors,h.guard.id,this.masks),stops:es.patrolTargets,field:(p,floor)=>es.pathsTo(p,floor),lit:p=>h.lanterns&&lanternKit&&h.lanterns.sites.some((s,i)=>h.lanterns!.states[i]==='lit'&&hyp(s.corner,p)<7)?1:0});
   for(const order of o)es.command(order);const rest=this.director.restFor();if(rest>0)this.night.rest(rest);
  }
  if(chase&&!this.chasing&&!finale)this.chases.push({start:this.t,end:this.t,caught:false,crowd:0});
  if(chase&&!finale&&this.chases.length){const c=this.chases[this.chases.length-1];c.end=this.t;c.crowd=Math.max(c.crowd,crowd);}
  if(!finale&&!caught){
   for(const ev of this.night.step({liveDt:dt,elapsed:this.t,chasing:chase,riding:false,player:this.p,floor:0})){
    if(ev.kind==='warning')this.bell={origin:{...ev.origin}};
    else if(ev.kind==='toll'){this.tolls++;this.gates(openColour(this.tolls,false));es.modifiers.blueBalance=this.night.blueBalance;this.pendingWake+=Number.isFinite(ev.wake)?ev.wake:es.actors.filter(e=>e.dormant).length;this.pendingFor=60;es.hunt(ev.origin,ev.floor,this.night.config.hunters,this.night.config.huntSeconds,this.nightRandom);}
    else if(ev.kind==='hunt-end'){this.bell=null;if(ev.survived)this.burst=0;}
   }
   if(this.pendingWake>0){this.pendingFor-=dt;this.pendingWake-=es.wakeBatch(this.pendingWake,this.p,0,this.collision,this.pendingFor<=0);if(!es.actors.some(e=>e.dormant))this.pendingWake=0;}
   if(chase&&!this.chasing)this.night.noteChase();
  }
  this.chasing=chase;
  // ---- one look a second: empty = nothing in sight, nothing told by the honest threat, no bell
  this.second+=dt;const quiet=!sighted&&threat.state==='none'&&!contact&&!bell&&!finale;if(sighted||threat.state!=='none')this.first=Math.min(this.first,this.t);
  if(quiet)this.gap+=dt;else if(this.gap>0){if(this.gap>5)this.gaps.push(this.gap);this.gap=0;}
  if(this.second>=1-1e-9){this.second=0;if(!finale&&es.actors.filter(e=>!e.dormant&&e.investigate&&Math.abs(e.floor)<1).length>=4)this.converging++;}
  if(caught)this.caught();
 }
 private caught(){
  const {h,es}=this,at={...this.p},wasFinale=!!es.finalKind;this.captures.push(this.t);if(wasFinale)this.lastNight++;if(!wasFinale&&this.chases.length)this.chases[this.chases.length-1].caught=true;
  scatterDropped(h.beads);const dropped=dropHeld(h.beads,at,0);this.lastBreath=0;
  es.reset();this.leash();if(wasFinale&&!h.goal.unlocked)this.night.resume();const extra=this.streak?.add(this.t,mode)??0;this.night.captured(extra);this.director?.captured(extra);this.known.reset();this.stamina.reset();this.hands?.reset();this.eyes?.reset();this.grace=12;if(this.pendingWake>0)this.pendingFor=60;
  if(dropped){const guard=es.actors.filter(e=>!e.dormant&&Math.abs(e.floor)<.3).sort((a,b)=>hyp(a.position,at)-hyp(b.position,at))[0];if(guard&&hyp(guard.position,at)<64)es.attend(guard,at,0,40*es.difficulty.search,3);}
  const nodes=[...es.nodes.values()],homes=es.actors.filter(e=>!e.dormant&&Math.abs(e.homeFloor)<1).map(e=>e.home),free=(p:Position)=>!this.collision.some(o=>p.x>o.minX-.6&&p.x<o.maxX+.6&&p.z>o.minZ-.6&&p.z<o.maxZ+.6);let points=nodes.filter(p=>hyp(p,at)>24&&homes.every(q=>hyp(p,q)>24)&&free(p));
  if(wakingKit){const field=this.flood(this.here(at)??cell(at));points=wakingKit.wakingPoints({nodes,capture:at,homes,bundle:dropped?at:null,walk:p=>field.get(cell(p))??Infinity,clear:this.clearTo,blue:p=>districtKit?h.at(p).colour==='blue':true,free});}
  this.p={...(points[Math.floor(h.runRandom()*points.length)]??SPAWN)};this.route=[];this.plan='search';this.targetRoom=-1;this.fleeing=this.hiding=this.pause=this.startled=this.wary=this.offered=this.dangerFor=0;this.light=true;this.chasing=false;this.fieldKey='';
 }
 beginFinale(random:()=>number){const {h,es}=this;es.beginFinale(this.p,0,random,this.finales++&&h.goal.unlocked?4:6,h.goal.altar);this.night.stop();this.gates('both');this.route=[];this.plan='altar';this.light=true;}

 // ---- what a person does
 private mind(dt:number,visible:readonly Enemy[],hunters:readonly Enemy[]){
  const {h}=this;
  if(hunters.length){
   // Startled first; somebody hunted from behind needs longer to understand.
   this.startled+=dt;this.pause=0;if(this.startled>=(hunters.some(e=>this.inFront(e.position)&&this.sees(e))?.45:.9)&&this.fleeing<=0){this.fleeing=5;this.route=[];}
   if(this.fleeing>0)this.fleeing=Math.max(this.fleeing,2.5);
  }else this.startled=0;
  if(this.fleeing>0){
   this.fleeing-=dt;this.light=true;if(!this.route.length||this.plan!=='flee')this.flee(hunters);this.follow(dt,true);
   if(this.fleeing<=0){this.hiding=4+this.random()*5;this.route=[];this.plan='search';}
   return;
  }
  const looming=visible.filter(e=>e.brain.mode!=='stunned').sort((a,b)=>hyp(a.position,this.p)-hyp(b.position,this.p))[0];
  if(looming){this.danger={...looming.position};this.dangerFor=40;}else if((this.dangerFor-=dt)<=0)this.danger=null;
  if(this.hiding>0){this.light=false;this.hiding-=dt;if(looming&&this.freeze<20){this.freeze+=dt;this.hiding=Math.max(this.hiding,2);}if(this.hiding<=0){this.light=true;this.freeze=0;}return;}
  const ahead=visible.filter(e=>this.inFront(e.position)&&e.brain.mode!=='stunned').sort((a,b)=>hyp(a.position,this.p)-hyp(b.position,this.p))[0];this.wary=Math.max(0,this.wary-dt);
  if(ahead&&this.visitor!=='runner'&&hyp(ahead.position,this.p)<(this.visitor==='careful'?26:18)&&this.wary<=0){
   // Light out, let it pass; after a while, or when it comes too close, go somewhere else.
   this.light=false;this.freeze+=dt;if(this.freeze>9||hyp(ahead.position,this.p)<4.5){this.freeze=0;this.wary=10;this.light=true;this.route=[];this.targetRoom=-1;this.plan='search';const from=ahead.position;this.route=this.way(k=>hyp(this.es.nodes.get(k)!,this.p)>18&&hyp(this.es.nodes.get(k)!,from)>28,k=>hyp(this.es.nodes.get(k)!,from)<6)??[];}
   return;
  }
  this.freeze=0;
  if(this.bell&&hyp(this.p,this.bell.origin)<26){this.light=true;if(this.plan!=='flee'||!this.route.length){this.route=this.way(k=>hyp(this.es.nodes.get(k)!,this.bell!.origin)>30)??[];this.plan='flee';}this.follow(dt,this.night.state==='warning'&&this.visitor!=='careful');return;}
  if(this.pause>0){this.pause-=dt;if(this.pause<=0)this.light=true;return;}
  this.light=true;
  if(h.lanterns&&this.plan!=='bead'){
   if(h.lanterns.active)return;const near=h.lanterns.near(this.p,this.yaw+Math.PI,0,this.clearTo);
   if(near&&!this.done.has(near.index)&&(this.visitor!=='runner'||this.random()<.5)){this.done.add(near.index);h.lanterns.begin(near);return;}
   if(near)this.done.add(near.index);
  }
  const bead=h.beads.find(b=>!b.collected&&b.floor<1&&(this.wants(b.color)||b.dropped)&&hyp(b.position,this.p)<12&&this.clearTo(this.p,b.position));
  if(bead&&this.plan!=='bead'){this.plan='bead';this.route=[{...bead.position}];}
  if(!this.route.length)this.choose();
  this.pace+=dt;this.follow(dt,this.visitor==='runner'?this.pace%20<16:this.visitor==='typical'?this.pace%18<6:false);
 }
 /** The next thing worth walking to, from what lanterns, doors and one's own feet have said. */
 private choose(){
  const {h}=this,field=this.around(),dist=(p:Position)=>field.get(cell(p))??Infinity;this.plan='search';
  if(this.targetRoom>=0){if(this.inside(this.targetRoom)){if(!this.entered.has(this.targetRoom)){this.entered.add(this.targetRoom);this.pause=2+this.random()*2.5;}this.empty.add(this.targetRoom);}this.targetRoom=-1;}
  const lost=h.beads.find(b=>b.dropped&&!b.collected&&b.floor<1);if(lost){const to=this.here(lost.position)??'';this.route=[...this.way(k=>k===to)??[],{...lost.position}];if(this.route.length>1)return;}
  const here=districtKit?h.at(this.p):null,read=(i:number)=>{const n=h.lanterns?h.lanterns.sites.findIndex(s=>s.index===i):-1;return n<0?null:h.lanterns!.readings[n];};
  const inDistrict=(p:Position,i:number)=>!districtKit||h.at(p).index===i;
  const options:{score:number;at:Position;room:number}[]=[];
  h.rooms.forEach((r,i)=>{
   if(this.empty.has(i))return;const c={x:(r.x1+r.x2)*2,z:(r.z1+r.z2)*2};let best=Infinity,at=c;for(let x=r.x1;x<=r.x2;x++)for(let z=r.z1;z<=r.z2;z++){const n=this.es.nodes.get(x+','+z);if(n&&dist(n)<best){best=dist(n);at=n;}}if(best===Infinity)return;
   const d=districtKit?h.at(c):null,told=d?read(d.index):null;if(d&&(d.colour!=='blue'||told&&told.count===0))return;
   options.push({score:best+(d&&here&&d.index!==here.index?30:0)-(told?told.count*8:0)+this.random()*14,at,room:i});
  });
  if(this.visitor!=='careful'||this.goldRun)for(const [k,n] of this.es.nodes){
   if(this.seen.has(k)||!districtKit||(Math.round(n.x/4)+Math.round(n.z/4))%2)continue;const d=h.at(n),told=read(d.index);if(d.colour==='blue'||!this.wants(d.colour)||told&&told.count===0)continue;
   options.push({score:dist(n)+(here&&!inDistrict(n,here.index)?40:0)+(told?0:12)+this.random()*8,at:n,room:-1});
  }
  if(this.danger)for(const o of options)o.score+=Math.max(0,44-hyp(o.at,this.danger))*2;
  if(!options.length){this.empty.clear();this.seen.clear();this.done.clear();return;}
  const o=options.reduce((a,b)=>b.score<a.score?b:a),to=cell(o.at);
  // Crossing into an unread district goes by its lantern first.
  const d=districtKit?h.at(o.at):null,site=d&&h.lanterns?h.lanterns.sites.find(s=>s.index===d.index):undefined;
  if(site&&!this.done.has(site.index)&&this.visitor!=='runner'){this.plan='lantern';this.route=this.way(k=>k===site.cell)??[];const last=this.route.pop();if(last)this.route.push({x:last.x+(site.corner.x-last.x)*.3,z:last.z+(site.corner.z-last.z)*.3});if(this.route.length>1||last&&hyp(last,this.p)>1)return;this.done.add(site.index);if(hyp(site.corner,this.p)<2.4){this.yaw=Math.atan2(site.corner.x-this.p.x,site.corner.z-this.p.z);h.lanterns!.begin(site);return;}}
  this.targetRoom=o.room;this.route=this.way(k=>k===to)??[];if(!this.route.length)this.empty.add(o.room);
 }
 private inside(i:number){const r=this.h.rooms[i];return this.p.x>=r.x1*4-2&&this.p.x<=r.x2*4+2&&this.p.z>=r.z1*4-2&&this.p.z<=r.z2*4+2;}
 private flee(hunters:readonly Enemy[]){
  const threat=hunters[0]?.position??this.p,mine=this.around(),from=this.here(threat),theirs=from?this.flood(from):new Map<string,number>();let best='',score=-Infinity;
  for(const wide of [true,false])if(!best)for(const [k,d] of mine){const td=theirs.get(k)??0;if(d<(wide?24:16)||d>88||wide&&td<d*1.15)continue;const s=td-d+(wide?this.random()*14-Math.abs(d-52)*.15:0);if(s>score){score=s;best=k;}}
  this.route=(best?this.way(k=>k===best,k=>hyp(this.es.nodes.get(k)!,threat)<5)??this.way(k=>k===best):null)??[];this.plan='flee';
 }
 private finaleMind(dt:number){
  const {h,es}=this,boss=es.actors[0],altar=h.goal.altar,front={x:altar.x,z:altar.z-1.9},o=h.goal.offset,sill={x:o.x,z:o.z+14.7};this.light=true;
  if((boss.wakeIn??0)>3.5)return;// The tolls hold one for a moment.
  if(!h.goal.unlocked){
   if(hyp(front,this.p)<1.1){this.offered+=dt;if(this.offered>=.6)for(let i=0;i<4;i++){const used=h.goal.offer(this.inventory);if(!used.blue&&!used.red&&!used.gold)break;spendBeads(h.beads,used);}return;}
   if(this.plan!=='altar'||!this.route.length){const to=this.here(front)??'';this.route=[...this.way(k=>k===to)??[],front];this.plan='altar';}
   this.follow(dt,true);return;
  }
  if(h.goal.progress<.9&&hyp(this.p,altar)<RITE_RADIUS){
   let best=this.p,score=-Infinity;for(let a=0;a<16;a++)for(const r of [2.6,4.4,6]){const q={x:altar.x+Math.sin(a*Math.PI/8)*r,z:altar.z+Math.cos(a*Math.PI/8)*r};if(segmentBlocked(this.p,q,h.walls)||h.walls.some(o=>q.x>o.minX-.45&&q.x<o.maxX+.45&&q.z>o.minZ-.45&&q.z<o.maxZ+.45))continue;const s=hyp(q,boss.position)-.25*hyp(q,this.p)-(h.goal.breath>=2?.4*hyp(q,sill):0);if(s>score){score=s;best=q;}}
   this.route=hyp(best,this.p)>.3?[best]:[];this.follow(dt,true,true);return;
  }
  if(h.goal.progress<.9){if(this.plan!=='altar'||!this.route.length){const to=this.here(front)??'';this.route=[...this.way(k=>k===to)??[],front];this.plan='altar';}this.follow(dt,true);return;}
  // The altar stands between the ring and the gate: round it on the graph, then straight through.
  if(this.plan!=='gate'||!this.route.length){const to=this.here(sill)??'';const inside=Math.abs(this.p.x-o.x)<1&&this.p.z>sill.z-.5&&this.p.z<o.z+17.6;this.route=[...inside?[]:[...this.way(k=>k===to)??[],sill],{x:o.x,z:o.z+17}];this.plan='gate';}
  this.follow(dt,true,true);
 }
 private follow(dt:number,run:boolean,ring=false){
  while(this.route.length&&hyp(this.route[0],this.p)<(this.route.length>1?.7:.35))this.route.shift();
  const next=this.route[0];if(!next)return;const l=hyp(next,this.p),dir={x:(next.x-this.p.x)/l,z:(next.z-this.p.z)/l};
  // A corner costs a moment, because the head turns with the feet; inside the ring one side-steps with the pursuer in view.
  if(dir.x*this.lastDir.x+dir.z*this.lastDir.z<.6&&!ring)this.corner=.22;this.lastDir=dir;this.corner=Math.max(0,this.corner-dt);
  const sprint=run&&this.stamina.canSprint&&this.corner<=0,was=this.p,speed=sprint?SPRINT_SPEED:WALK_SPEED,share=Math.min(1,l/(speed*dt))*(sprint&&this.hands?this.hands.pace:1);
  this.p=movePlayer(was,dir.x,dir.z,0,sprint,dt*share,this.collision);this.moving=hyp(was,this.p)>1e-4;this.running=sprint;
  this.yaw=turn(this.yaw+Math.max(-dt*6,Math.min(dt*6,turn(Math.atan2(dir.x,dir.z)-this.yaw))));
  if(!this.moving&&(this.stuck+=dt)>1.5){this.stuck=0;const k=this.here();this.route=[];if(this.targetRoom>=0)this.empty.add(this.targetRoom);this.targetRoom=-1;if(k)this.p={...this.es.nodes.get(k)!};}else if(this.moving)this.stuck=0;
  // Dark-reading a paper door on the way in: two seconds that save a room.
  if(this.reader&&this.targetRoom>=0&&this.visitor!=='runner'&&this.pause<=0&&!this.empty.has(this.targetRoom)&&!this.inside(this.targetRoom)&&!this.readFor.has(this.targetRoom)&&this.h.glow.some(g=>g.rooms.includes(this.targetRoom)&&hyp(g,this.p)<5&&this.clearTo(this.p,{x:g.x+(this.p.x-g.x)*.15,z:g.z+(this.p.z-g.z)*.15}))){this.readFor.add(this.targetRoom);this.pause=2.3;this.light=false;}
 }
 private readonly readFor=new Set<number>();
 private doorStep(dt:number,was:Position,noise:(c:'steps'|'door',scale?:number)=>void){
  const {doors}=this.h,near=doors.states.filter(d=>Math.abs(d.spec.floor??0)<.5&&hyp(d.spec,this.p)<6);if(!near.length)return;
  const next=this.route[0],l=next?hyp(next,this.p):0,speed=this.running?SPRINT_SPEED:this.route.length&&this.pause<=0?WALK_SPEED:0,wish=next&&l>.05&&speed?{x:(next.x-this.p.x)/l*speed,z:(next.z-this.p.z)/l*speed}:was;
  if(!this.hands){for(const d of near)if(!d.open&&hyp(d.spec,this.p)<2.6)d.open=true;return;}
  // Whoever is hunted, or shy of eyes, draws the paper shut behind them.
  const held=this.visitor!=='runner'&&(this.fleeing>0||!!this.es.finalKind),leaves=near;
  const ev=this.hands.step(dt,{player:this.p,wish,floor:0,crouching:false,held,leaves,bodies:this.es.actors.map(e=>({x:e.position.x,z:e.position.z,floor:e.floor})),blocked:to=>segmentBlocked(this.p,to,this.h.walls)});
  if(!ev)return;ev.leaf.speed=ev.speed;ev.leaf.open=ev.open;
  if(ev.force!=='slide')noise('door',ev.force==='shoulder'?1.35:1);
 }
 get lit(){return this.h.lanterns?.lit??0;}
 get longest(){return Math.max(0,...this.gaps,this.gap);}
 get answered(){return this.calls;}
 /** Chases with less than twenty seconds between them are one encounter to whoever lives through them. */
 get encounters(){return this.chases.filter((c,i)=>!i||c.start-this.chases[i-1].end>=20).length;}
}

const missing=[!lanternKit&&'lanterns',!darkKit&&'dark sight',!exposureKit&&'exposure',!doorKit&&'doors in motion',!guardKit&&'guard post',!wakingKit&&'waking points'].filter(Boolean);
console.log(`${stage} ${mode} ${who} · seeds ${seeds.join(' ')}${missing.length?' · WITHOUT '+missing.join(', '):''}${off.size&&!off.has('')?' · switched off: '+[...off].join(', '):''}`);

type Run={kind:'night';t:number;cut:boolean;clear:number|null;first:number|null;encounters:number;chases:number[];captures:number;last:number;tolls:number;rooms:number;lanterns:number;longest:number;empty:number;converging:number};
type End={kind:'hatred'|'wrath';caught:boolean;where:'way'|'rite'|'gate';t:number;arrived:number|null;closest:number};
const key=[stage,mode,who].join(' '),known=(x:number)=>Number.isFinite(x)?x:null;
const keep=(seed:number,row:Run|End)=>{if(book)appendFileSync(book,JSON.stringify({key,seed,...row})+'\n');};
const kept=<T,>():T[]=>readFileSync(book!,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l)).filter(r=>r.key===key);
function nights(visitor:Visitor){
 const runs:Run[]=[];
 for(const seed of seeds){
  if(late()){console.log('stopped after '+runs.length+' runs: out of computing time');break;}
  const t0=spent(),n=new Night(house(seed),visitor);n.goldRun=visitor==='runner';let over=false;while(n.t<limit&&!(over=n.step()))if(late())break;
  const dur=n.chases.map(c=>c.end-c.start),cut=!over&&n.t<limit;
  runs.push({kind:'night',t:n.t,cut,clear:known(n.clear),first:known(n.first),encounters:n.encounters,chases:dur,captures:n.captures.length-n.lastNight,last:n.lastNight,tolls:n.tolls,rooms:n.entered.size,lanterns:n.lit,longest:n.longest,empty:n.gaps.filter(g=>g>=90).reduce((a,b)=>a+b,0),converging:n.converging});keep(seed,runs[runs.length-1]);
  console.log(`seed ${seed}: ${over?'clear '+clock(n.clear):cut?'CUT at '+clock(n.t):'not clear by '+clock(n.t)} · beads ready ${clock(n.readyAt)}, first bead ${clock(n.firstBead)} · first contact ${num(n.first)} s · encounters ${n.encounters}, chases ${dur.length} (median ${num(quant(dur,.5),1)} s, at most ${Math.max(0,...n.chases.map(c=>c.crowd))} masks) · captures ${n.captures.length}${n.captures.length?' at '+n.captures.map(clock).join(' '):''}${n.lastNight?' ('+n.lastNight+' in the finale)':''} · tolls ${n.tolls} · rooms ${n.entered.size} · lanterns ${n.lit}, answered ${n.answered} · flashes ${n.bursts} · longest empty ${num(n.longest)} s · ≥4 converging ${num(100*n.converging/n.t,1)} % · ${num((spent()-t0)/1e6,1)} s of computing`);
 }
 medians(runs,visitor);
}
function medians(runs:readonly Run[],visitor:Visitor){
 if(!runs.length)return;const med=(f:(n:Run)=>number)=>quant(runs.map(f),.5),sum=(f:(n:Run)=>number)=>runs.reduce((a,n)=>a+f(n),0),time=sum(n=>n.t),cleared=runs.filter(n=>n.clear!==null).length,cut=runs.filter(n=>n.cut).length;
 console.log(`MEDIANS ${key}, ${runs.length} runs, ${cleared} clear${cut?', '+cut+' CUT SHORT':''}: clear ${clock(quant(runs.map(n=>n.clear??Infinity),.5))} [9–14 min] · encounters ${med(n=>n.encounters)} [2–4], chases ${med(n=>n.chases.length)} · tolls ${med(n=>n.tolls)} [2–3] · rooms ${med(n=>n.rooms)} [7–12] · lanterns ${med(n=>n.lanterns)} [3–8] · longest empty p90 ${num(quant(runs.map(n=>n.longest),.9))} s [≤ 100] · time in empty stretches ≥ 90 s ${num(100*sum(n=>n.empty)/time)} % · ≥4 converging ${num(100*sum(n=>n.converging)/time,1)} % [≤ 5] · captures ${num(sum(n=>n.captures)/time*600,2)} per 10 min [≤ ${visitor==='careful'?'.5':'1.5'}] and ${num(sum(n=>n.last)/runs.length,1)} a run in the finale, encounters ${num(sum(n=>n.encounters)/time*600,1)} per 10 min · first contact ${num(med(n=>n.first??Infinity))} s · chase length ${num(quant(runs.flatMap(n=>n.chases),.5),1)} s`);
}
function finales(flash:boolean){
 const rows:End[]=[];
 out:for(const seed of seeds)for(const kind of ['hatred','wrath'] as const){
  if(late()){console.log('stopped after '+rows.length+' finales: out of computing time');break out;}
  const h=house(seed),n=new Night(h,'typical',flash),r=seededRandom(seed*31),blue=h.beads.filter(b=>b.color==='blue'&&b.floor===0);
  const from=blue[Math.floor(r()*blue.length)];n.p={...from.position};blue.slice(0,6).forEach(b=>{b.collected=true;});let first=true;n.beginFinale(()=>{if(first){first=false;return kind==='hatred'?.25:.75;}return r();});
  while(n.t<180&&!n.step()&&!n.captures.length);
  rows.push({kind,caught:n.captures.length>0,where:h.goal.rite<=0?'way':h.goal.riteActive?'rite':'gate',t:n.t,arrived:known(n.arrived),closest:n.closest});keep(seed,rows[rows.length-1]);
 }
 rates(rows);
}
function rates(rows:readonly End[]){
 const rate=(k:string)=>{const a=rows.filter(r=>r.kind===k);return 100*a.filter(r=>r.caught).length/Math.max(1,a.length);};
 for(const kind of ['hatred','wrath']){const a=rows.filter(r=>r.kind===kind),c=a.filter(r=>r.caught);console.log(`${key} ${kind}: ${c.length} of ${a.length} caught (${num(rate(kind))} %), ${c.filter(r=>r.where==='way').length} on the way, ${c.filter(r=>r.where==='rite').length} in the rite, ${c.filter(r=>r.where==='gate').length} at the opening gate · length ${num(quant(a.map(r=>r.t),.5))} s · at the ring ${num(quant(a.flatMap(r=>r.arrived===null?[]:[r.arrived]),.5),1)} s into the rite · closest ${num(quant(a.map(r=>r.closest),.5),1)} m`);}
 console.log(`the two rates are ${num(Math.abs(rate('hatred')-rate('wrath')))} points apart [≤ 20]`);
}
/** Two bodies run through one door: how much farther behind is the mask if the leaf was drawn shut? */
function doorWorth(){
 const gains:number[]=[];
 for(const seed of seeds){
  if(late())break;const h=house(seed),es=h.enemies,all=h.doors.states.filter(d=>!d.spec.floor&&!d.spec.opening);let tried=0;
  for(const d of all){
   if(tried>=6||late())break;const n=d.spec.alongX?{x:0,z:1}:{x:1,z:0},at=(m:number):Position=>({x:d.spec.x+n.x*m,z:d.spec.z+n.z*m});if(segmentBlocked(at(-9),at(11),h.walls))continue;tried++;
   const run=(shut:boolean)=>{
    es.reset();es.difficulty=stageRules(stage,mode);es.manner=null;for(const s of h.doors.states){s.open=false;s.progress=0;}d.open=true;d.progress=1;
    const e=es.actors.find(a=>a.homeFloor===0&&(a.kind==='normal'||a.kind==='parallax'||a.kind==='errorWatch'||a.kind==='hotelStaff'))!,others=es.actors;es.actors=[e];
    e.position=at(-9);e.dormant=false;e.facing=Math.atan2(n.x,n.z);e.brain.mode='chase';e.brain.reacquireDelay=0;let p=at(-3),gap=0;
    for(let t=0;t<4;t+=DT){
     const m=(p.x-d.spec.x)*n.x+(p.z-d.spec.z)*n.z;if(m<11)p=movePlayer(p,n.x,n.z,0,true,DT*(shut&&m>.74&&m<3.5?.55:1),[...h.walls,...h.doors.blockers()]);
     // Beyond the short run the visitor keeps on in thought: only the mask's delay counts.
     if(shut&&m>.74&&d.open&&t<1.2){d.speed=doorKit?.HANDS.behind.slam??2;d.open=false;}
     openPursuedDoor(h.doors,e,h.maskWalls,DT);h.doors.update(DT,p,0);es.playerMoving=es.playerRunning=true;es.update(DT,p,[...h.maskWalls,...h.doors.blockers()],0,undefined,true,undefined,true);
     const behind=-((e.position.x-d.spec.x)*n.x+(e.position.z-d.spec.z)*n.z);if(behind<-1){gap=t;break;}gap=t;
    }
    es.actors=others;return gap;
   };
   const open=run(false),closed=run(true);if(closed>open)gains.push((closed-open)*8.7);
  }
 }
 console.log(`one shut door holds a mask back by ${num(quant(gains,.5),1)} m (quarter ${num(quant(gains,.25),1)}, three quarters ${num(quant(gains,.75),1)}, ${gains.length} doors) [8–10 before the .30 s the visitor pays for slamming it]`);
}
if(who==='door')doorWorth();else if(adding&&book){if(who.startsWith('finale'))rates(kept<End>());else medians(kept<Run>(),who as Visitor);}else if(who.startsWith('finale'))finales(who==='finale-flash');else nights(who as Visitor);
