import test from 'node:test';
import assert from 'node:assert/strict';
import {ENEMY_PROFILES,Enemies,openPursuedDoor,type Doors,type Enemy,type EnemyKind} from '../app/shrine-gameplay.ts';
import {enemyRead,mannerRules} from '../app/enemy-manner.ts';
import {DIP,RIFT_COOLDOWN,SIGNAL,STAND,SWING,eyeHeight,stopSeconds} from '../app/enemy-rules.ts';
import {RIFT} from '../app/parallel-threat.ts';
import {SUSPECT_AT} from '../app/notice.ts';
import {noticeRules,type PlayMode} from '../app/play-mode.ts';
import type {Cell} from '../app/shrine-layout.ts';
import type {Obstacle,Position} from '../app/movement.ts';

// The corridor of gameplay-manner.test.ts with its second long wall, and a hall seven cells wide.
const cell=(x:number,z:number):Cell=>({x,z,h:4,kind:'factory'}),range=(n:number,from=0)=>Array.from({length:n},(_,i)=>i+from);
const corridor=[...range(81,-40).map(x=>cell(x,0)),...range(20,1).map(z=>cell(5,z))],hall=range(82,-6).flatMap(x=>range(7,-3).map(z=>cell(x,z)));
const walls:Obstacle[]=[{minX:-162,maxX:18,minZ:2,maxZ:2.4},{minX:22,maxX:162,minZ:2,maxZ:2.4},{minX:17.6,maxX:18,minZ:2,maxZ:82},{minX:22,maxX:22.4,minZ:2,maxZ:82},{minX:-162,maxX:162,minZ:-2.4,maxZ:-2}];
const DT=1/60,EAST=Math.PI/2,HIDDEN={x:20,z:78},ORDINARY=(Object.keys(ENEMY_PROFILES) as EnemyKind[]).filter(k=>k!=='hatred'&&k!=='wrath');
const gap=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z),turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),close=(a:number,b:number,e:number,what='')=>assert.ok(Math.abs(a-b)<=e,`${what} ${a} ≈ ${b}`);
type Setting={mode?:PlayMode;off?:boolean;shaped?:boolean;human?:boolean;open?:boolean;box?:Obstacle;others?:object[]};
const night=(over:object={},o:Setting={})=>{
 const solid=o.open?[]:[...walls,...o.box?[o.box]:[]],es=new Enemies(o.open?hall:corridor,solid);es.actors=es.actors.slice(0,1+(o.others?.length??0));
 es.manner=o.shaped===false?null:mannerRules('normal');if(!o.off)es.notice=noticeRules(o.mode??'normal');es.humanMotion=!!o.human;
 es.actors.forEach((e,i)=>{Object.assign(e,{kind:'normal',floor:0,homeFloor:0,destinationFloor:0,position:{x:0,z:0},home:{x:0,z:0},facing:EAST},i?o.others![i-1]:over);e.brain.reacquireDelay=0;});
 const e=es.actors[0],step=(p:Position,lit=true)=>es.update(DT,p,solid,0,undefined,lit,undefined,lit);
 /** Holds it on one spot until it has begun to turn to the visitor; true on the step in which the chase begins. */
 const found=(p:Position,facing=EAST)=>{if(e.brain.mode!=='chase'&&!e.suspect){e.position={x:0,z:0};e.facing=facing;}const before=e.brain.mode;step(p);return before!=='chase'&&e.brain.mode==='chase';};
 return {es,e,step,found};
};
const stands=(e:Enemy,why:string)=>e.stand?.why===why;

test('the gate: without graded noticing nobody stands, dips, keeps a line or looks beside itself, and a swing goes to the side of the number',()=>{
 for(const kind of ORDINARY){
  const {es,e}=night({kind,id:kind==='fox'?7:6},{off:true,open:true,human:kind.startsWith('hotel'),others:[{id:8,position:{x:44,z:4},home:{x:44,z:4}}]});let hunted=0,swings=0;
  for(let i=0,t=0;i<3600;i++,t=i*DT){
   // Always nineteen metres ahead: near enough for every eye, far enough for a rift and a swing.
   const p={x:Math.min(296,e.position.x+19),z:3*Math.sin(t/4)},lit=t%15<12,swung=!!e.flankPoint,from={...e.position};es.playerMoving=es.playerRunning=true;es.update(DT,p,[],0,undefined,lit,undefined,lit);if(i%540===0)es.hear(p);if(e.brain.mode==='chase')hunted++;
   for(const a of es.actors)assert.ok(!a.stand&&(a.dip??-1)===-1&&a.rushYaw==null&&!a.gaze&&!a.swings,`${kind} at ${t}`);
   if(kind==='fox'&&e.flankPoint&&!swung){swings++;assert.ok((e.flankPoint.x-from.x)*(p.z-from.z)-(e.flankPoint.z-from.z)*(p.x-from.x)<0,'an odd number goes to its right');}
  }
  assert.ok(hunted>60,`${kind} hunts`);if(kind==='fox')assert.ok(swings>2);
 }
});

test('the windup is seen: a rush begins startle and windup after the chase',()=>{
 for(const [kind,windup] of [['pilgrim',.65],['crusher',1.3]] as const){
  const {e,found}=night({kind}),p={x:9,z:0};let t=0;while(!found(p)&&t<5)t+=DT;let since=0,last={...e.position};
  for(;since<4;since+=DT){found(p);if(gap(last,e.position)/DT>5)break;last={...e.position};}
  close(since,.55+windup,2.5*DT,kind);
 }
});

test('who shows himself does not vanish: a running rift ends without a jump',()=>{
 const {es,e,step}=night({kind:'parallax',investigate:{x:60,z:0},searchTime:40});es.rifts.set(e.id,{cooldown:0,windup:RIFT.windup,serial:0});step(HIDDEN,false);assert.ok(e.riftWindup!>0);
 let shown=0,last={...e.position};for(let t=0;t<shown+3||!shown&&t<4;t+=DT){step({x:e.position.x+22,z:0});if(!shown&&e.brain.mode==='chase')shown=t;if(shown)assert.equal(e.riftWindup,0);assert.ok(gap(last,e.position)<.5);last={...e.position};}
 assert.ok(shown>0&&shown<RIFT.windup);
});

test('he comes back and stands: after a jump and where no place was found, until he finds you anew',()=>{
 const jump=night({kind:'parallax'});let last={x:0,z:0},t=0,jumped=NaN,stood=NaN;
 while(!jump.found({x:22,z:0}));
 for(;t<30&&Number.isNaN(stood);t+=DT){jump.step({x:Math.min(150,jump.e.position.x+22),z:0});const d=gap(last,jump.e.position);last={...jump.e.position};if(Number.isNaN(jumped)&&d>1){jumped=t;assert.ok(stands(jump.e,'landed'));assert.equal(jump.es.rifts.get(jump.e.id)!.cooldown,RIFT_COOLDOWN);}else if(!Number.isNaN(jumped)&&d>.01)stood=t-jumped;}
 close(stood,STAND.landed,1.5*DT,'landed');
 for(const seen of [false,true]){
  // Seventy metres from the visitor no cell is near both of them and the place that is searched. Without a startle only the landing holds him.
  const {es,e,step}=night({kind:'parallax',position:{x:-12,z:0},investigate:{x:0,z:0},searchTime:40},{shaped:false}),far={x:70,z:0};es.rifts.set(e.id,{cooldown:0,windup:2*DT,serial:0});
  step(far,false);step(far,false);assert.deepEqual(e.position,{x:-12,z:0});assert.ok(stands(e,'landed'));let n=0;const near={x:e.position.x+11,z:0};es.playerRunning=seen;while(e.position.x===-12&&n<200){step(seen?near:far,seen);n++;assert.equal(!e.stand,seen||n*DT>=STAND.landed-1e-9);}
  assert.equal(e.brain.mode,seen?'chase':'patrol');if(seen)assert.ok(n<=2,`${n} steps`);else close(n*DT,STAND.landed,1.5*DT);
 }
});

test('it knows how high the eyes were, and its white goes to you ahead of the body: by light, not by touch',()=>{
 for(const kind of ['watcher','listener'] as const){
  const {es,e,found}=night({kind}),p={x:12,z:0};for(const low of [true,false,true]){es.playerCrouching=low;found(p,EAST-.5);assert.equal(e.seenLow,low);}es.playerCrouching=false;
  let t=0,startled=0,most=0;for(;t<6&&!(startled&&enemyRead(e)!=='startle');t+=DT){p.z=Math.sin(t)*1.2;found(p,EAST-.5);if(enemyRead(e)!=='startle')continue;startled++;most=Math.max(most,Math.abs(turn(e.facing+e.gaze!-Math.atan2(p.x-e.position.x,p.z-e.position.z))));}
  assert.ok(startled>20);assert.ok(most<=.05,`${kind} ${most}`);
  // A place behind the shoulder draws it no farther than a neck goes.
  const back=night({kind,facing:0,suspect:{x:-9,z:-9},alertSource:'lit',alert:.9});back.step(HIDDEN,false);for(let i=0;i<9;i++)back.step(HIDDEN,false);assert.ok(Math.abs(back.e.gaze!)>.3&&Math.abs(back.e.gaze!)<=1);
 }
 const {es,e,step}=night({kind:'listener',facing:EAST+1.2});es.playerMoving=true;e.order={stop:'none',pace:0,arrived:false};const p={x:0,z:0};
 for(let i=0,startled=0;startled<20;i++){assert.ok(i<400);p.x=e.position.x+1.2;p.z=e.position.z;step(p,false);assert.equal(e.gaze,0);assert.equal(e.alertSource,'dark');if(enemyRead(e)==='startle')startled++;}
});

test('low furniture hides a crouched visitor from the two that look from below, and them from the flash',()=>{
 const box={minX:3,maxX:3.6,minZ:-2,maxZ:2,minY:0,maxY:.9};
 for(const [kind,crouched] of [['stalker',false],['mire',false],['normal',true]] as const)for(const low of [true,false]){
  const {es,e,found}=night({kind},{box});es.playerCrouching=low;for(let i=0;i<6;i++)found({x:7,z:0});assert.equal((e.alert??0)>0,low?crouched:true,`${kind} ${low?'crouched':'standing'}`);
 }
 assert.equal(eyeHeight('normal'),2.05);
 for(const [kind,hits] of [['stalker',0],['mire',0],['normal',1]] as const){const {es}=night({kind});assert.equal(es.burst({x:7,z:0,y:1.02},[box],0,EAST,0),hits,kind);assert.equal(es.burst({x:7,z:0,y:1.02},[],0,EAST,0),1,`${kind} without the box`);}
});

test('遠見の厨子 looks from side to side, and what lies straight ahead is in its view less than half of the time',()=>{
 const {es,e}=night({kind:'watcher',id:2});let seen=0,most=0;const n=80*60;
 for(let i=0;i<n;i++){e.position={x:0,z:0};e.facing=EAST;e.patrol=null;es.update(DT,HIDDEN,walls,0,undefined,false,undefined,false);most=Math.max(most,Math.abs(e.gaze!));if(Math.cos(e.gaze!)>.8)seen++;}
 close(seen/n,.445,.02);close(most,1,.02);
});

test('遠見の厨子 calls 1.2 s after it found you, two of them, to two places, and never when the lamp goes out in time',()=>{
 for(const dark of [99,.3]){
  const others=[{id:5,position:{x:20,z:40},home:{x:20,z:40}},{id:6,kind:'warden',position:{x:20,z:69.7},home:{x:20,z:69.7}}],{es,e,step,found}=night({kind:'watcher'},{others}),p={x:14,z:0};let t=0;while(!found(p)&&t<5)t+=DT;
  assert.ok(stands(e,'signal'));const [,a,b]=es.actors;let since=0;while(!a.investigate&&since<3){since+=DT;step(p,since<dark);if(stands(e,'signal'))assert.deepEqual(e.position,{x:0,z:0});}
  if(dark<1){assert.equal(a.investigate,null);assert.equal(b.investigate,null);assert.ok(!e.stand);continue;}
  close(since,STAND.signal,1.5*DT);assert.deepEqual(a.investigate,p);assert.ok(b.investigate);assert.ok(gap(a.investigate!,b.investigate!)>=3);close(a.searchTime,SIGNAL.search,.1);close(b.searchTime,SIGNAL.search,.1);
 }
});

test('遠見の厨子 stands once in eight seconds: whoever slips away while it stands is not safe from it for ever, and its call keeps the delay',()=>{
 const {es,e,step,found}=night({kind:'watcher'},{others:[{id:5,position:{x:20,z:40},home:{x:20,z:40}}]}),p={x:14,z:0};let t=0;while(!found(p)&&t<5)t+=DT;
 assert.ok(stands(e,'signal'));const [,a]=es.actors;
 // The lamp goes out at once: it loses him, and nobody comes.
 for(t=0;t<3&&e.brain.mode==='chase';t+=DT)step(p,false);
 assert.notEqual(e.brain.mode,'chase');assert.equal(a.investigate,null);
 // Found again within the eight seconds it comes at once; it calls no sooner than it would have after a stand.
 for(t=0;t<4&&e.brain.mode!=='chase';t+=DT)step(p,true);
 assert.equal(e.brain.mode,'chase');assert.ok(!e.stand);for(t=0;t<3&&!a.investigate;t+=DT)step(p,true);
 assert.ok(t>STAND.signal-2*DT,`it called after ${t.toFixed(2)} s`);
});

test('two on their round never listen at the same moment, each for two seconds in seven',()=>{
 const {es}=night({kind:'listener',id:1},{others:[{id:3,kind:'listener',position:{x:80,z:0},home:{x:80,z:0}}]}),share=[0,0],n=70*60,sides=new Set<number>();
 for(let i=0;i<n;i++){const from=es.actors.map(e=>({...e.position}));es.update(DT,HIDDEN,walls,0,undefined,false,undefined,false);const on=es.actors.map(e=>stands(e,'listen'));assert.ok(!(on[0]&&on[1]));on.forEach((x,k)=>{if(!x)return;share[k]++;const e=es.actors[k];assert.deepEqual(e.position,from[k]);if(e.stand!.left<1.6){close(Math.abs(e.gaze!),Math.PI/2,1e-6);if(!k)sides.add(Math.sign(e.gaze!));}});}
 for(const s of share)close(s/n,2/7,.01);assert.equal(sides.size,2);
});

test('聞き耳 feels less while it walks and more, all round, while it listens',()=>{
 const felt=(d:number,listens:boolean,behind:boolean)=>{const {es,e,step}=night({kind:'listener',id:0,facing:behind?-EAST:EAST});es.playerMoving=true;es.patrolClock=listens?5.5:1;if(listens)e.stand={why:'listen',left:1.5,whole:2};step({x:d,z:0},false);return e.alert!>0;};
 for(const [d,listens,behind,feels] of [[1.8,false,false,true],[2.1,false,false,false],[.9,false,true,true],[1.1,false,true,false],[4.7,true,false,true],[4.9,true,false,false],[4.7,true,true,true],[4.9,true,true,false]] as const)assert.equal(felt(d,listens,behind),feels,`${d} m, listens ${listens}, behind ${behind}`);
 // Off its round, on an errand or roused, it is the one the release knows: 1.4 of the radius.
 const errand=night({kind:'listener',investigate:{x:40,z:0},searchTime:30});errand.es.playerMoving=true;errand.step({x:3.2,z:0},false);assert.ok(errand.e.alert!>0);
 // A suspicion ends the listening at once, and so does an errand.
 const {es,e,step}=night({kind:'listener',id:0});es.patrolClock=5;step(HIDDEN,false);assert.ok(stands(e,'listen'));e.alert=.5;step(HIDDEN,false);assert.ok(!e.stand);
 const other=night({kind:'listener',id:0});other.es.patrolClock=5;other.step(HIDDEN,false);assert.ok(stands(other.e,'listen'));other.es.hear({x:60,z:0});assert.ok(!other.e.stand);other.step(HIDDEN,false);assert.ok(other.e.position.x>0);
});

test('狐面の影 dips before every swing, changes sides, and does neither at arm’s length',()=>{
 for(const id of [6,7]){
  const {es,e}=night({kind:'fox',id},{open:true}),sides:number[]=[],start=e.position;let dipped=0,t=0,was=-1,hunted=NaN,last={...start};
  for(;t<16;t+=DT){
   if(Number.isNaN(hunted)&&!e.suspect){e.position={x:0,z:0};e.facing=EAST;}const p={x:20+(Number.isNaN(hunted)?0:7.6*(t-hunted)),z:0};es.update(DT,p,[],0,undefined,true,undefined,true);if(Number.isNaN(hunted)&&e.brain.mode==='chase')hunted=t;
   const dip=e.dip!,d=gap(p,e.position);if(dip>=0&&was<0){assert.ok(d>SWING.least,`${d} m`);const side=(e.id+(e.swings??0))%2?-1:1,f=e.flankPoint!,left=(p.z-e.position.z)*(f.x-e.position.x)-(p.x-e.position.x)*(f.z-e.position.z);assert.ok(left*side>0,'side is the side it goes to');sides.push(side);dipped=0;}
   if(dip>=0){dipped++;assert.ok(gap(last,e.position)<1e-9);}else if(was>=0){close(dipped*DT,DIP,2*DT);assert.ok(e.position.x>last.x);}
   was=dip;last={...e.position};
  }
  assert.ok(sides.length>=3,`${sides}`);sides.forEach((s,i)=>{if(i)assert.equal(s,-sides[i-1]);});assert.equal(sides[0],id%2?-1:1);
 }
 // Close by he only runs, and what is left of a swing ends as one that is over.
 const {es,e}=night({kind:'fox',id:6},{open:true});e.brain.mode='chase';e.flankPoint={x:4,z:4};e.dip=.1;es.update(DT,{x:4.8,z:0},[],0,undefined,true,undefined,true);assert.equal(e.flankPoint,null);assert.equal(e.swings,1);assert.ok((e.dip??-1)<0&&e.planIn>.7);
 for(let i=0;i<40;i++){es.update(DT,{x:e.position.x+4.8,z:0},[],0,undefined,true,undefined,true);assert.ok((e.dip??-1)<0);}
});

test('圧壊 keeps its line: one step aside is enough from 4.4 m on, standing still never is',()=>{
 for(const aside of [true,false])for(const d of aside?[4.4,5,8]:[3.6,4.4,5,8]){
  const {e,step,found}=night({kind:'crusher'}),p={x:d,z:0};let caught=false,began=NaN,from=0,end=NaN;while(!found(p));
  for(let i=0;i<60*8&&Number.isNaN(end)&&!caught;i++){
   // Until it is committed the visitor keeps the distance; then he needs a fifth of a second to see it.
   if(e.rushYaw==null&&Number.isNaN(began))p.x=e.position.x+d;else if(aside&&e.traitTime>=1.35)p.z=Math.min(.94,p.z+3.4*DT);
   caught=step(p)||caught;if(e.rushYaw!=null&&Number.isNaN(began)){began=e.traitTime;from=e.position.x;}else if(e.rushYaw==null&&!Number.isNaN(began))end=e.position.x-from;
  }
  close(began,1.15,1.5*DT);assert.equal(caught,!aside,`${d} m, aside ${aside}`);if(aside){close(end,15,.3,'slide');assert.ok(Math.abs(e.position.z)<.02);}
 }
});

test('鐘守 stands when he hears, then goes faster, and does not stop for a second noise',()=>{
 const {es,e,step}=night({kind:'warden'});for(let i=0;i<60;i++)step(HIDDEN,false);const at={...e.position};es.hear({x:100,z:0});let n=0;while(gap(at,e.position)<1e-9&&n<200){step(HIDDEN,false);n++;}
 close(n*DT,STAND.heard,2.5*DT);const from=e.position.x;for(let i=0;i<120;i++){if(i===60){es.hear({x:104,z:0});assert.ok(!e.stand);}step(HIDDEN,false);}close((e.position.x-from)/2,5.5,.1);
});

test('the hotel: they stop where they arrive, each in his way, and a noise sends them on',()=>{
 for(const kind of ['hotelStaff','hotelGuest'] as const){
  const {es,e,step}=night({kind,id:2},{human:true});for(const x of [0,4,8])es.patrolTargets.push({id:'stop'+x,point:{x,z:0},floor:0,visits:0,lastVisited:0});
  const lengths:number[]=[];let on:Enemy['stand']=null,n=0,at={x:0,z:0};
  for(let i=0;i<60*260&&lengths.length<9;i++){const swings=e.swings??0;step(HIDDEN,false);if(e.stand&&e.stand!==on){on=e.stand;n=0;at={...e.position};assert.ok(stands(e,'stop'));assert.equal(e.swings,swings+1);}else if(on){n++;if(e.stand)assert.deepEqual(e.position,at);else{lengths.push(n*DT);close(n*DT,on.whole,2*DT);on=null;}}}
  assert.equal(lengths.length,9);if(kind==='hotelStaff')for(const s of lengths)close(s,1.6,2*DT);else assert.deepEqual(lengths.map(Math.round).sort((a,b)=>a-b),range(9,9));
  while(!e.stand)step(HIDDEN,false);es.hear({x:e.position.x+20,z:0});assert.ok(!e.stand);at={...e.position};step(HIDDEN,false);assert.ok(gap(at,e.position)>0);
 }
 assert.equal(new Set(range(9).map(i=>stopSeconds('hotelGuest',5,i))).size,9);
});

test('nothing outlives a stun, a sleep or a new beginning, and nobody opens a door while he stands',()=>{
 const showing=(e:Enemy)=>Object.assign(e,{gaze:.7,stand:{why:'listen',left:1,whole:2},dip:.1,rushYaw:1,seenLow:true,swings:3}),still=(e:Enemy)=>{assert.equal(e.gaze,0);assert.equal(e.stand,null);assert.equal(e.dip,-1);assert.equal(e.rushYaw,null);assert.equal(e.seenLow,false);};
 const {es,e}=night({kind:'listener'});showing(e);es.stunActor(e);still(e);showing(e);es.sleepActor(e);still(e);showing(e);es.setDormant([e.id]);still(e);es.setDormant([]);showing(e);es.reset();still(e);assert.equal(e.swings,0);
 showing(e);es.beginFinale({x:0,z:0},0,()=>.5);still(es.actors[0]);
 let asked=0;const doors={nearest(){asked++;return null;}} as unknown as Doors;Object.assign(e,{stand:{why:'stop',left:1,whole:9},doorWait:1,patrol:{id:'',point:{x:0,z:0},floor:0,visits:0}});assert.equal(openPursuedDoor(doors,e,[],DT),false);assert.equal(e.doorWait,0);assert.equal(asked,0);e.stand=null;openPursuedDoor(doors,e,[],DT);assert.equal(asked,1);
});

test('a suspicion ends every stand but the call and the landing; an order and a call end it too',()=>{
 for(const [why,ends] of [['listen',true],['heard',true],['stop',true],['signal',false],['landed',false]] as const)for(const how of ['suspicion','order','sent'] as const){
  const {es,e,step}=night({stand:{why,left:1,whole:2}});es.addPatrolTargets([]);
  if(how==='suspicion'){e.alert=SUSPECT_AT+.2;step(HIDDEN,false);}else if(how==='order')es.command({mask:e.id,stop:es.patrolTargets[0].id,pace:0});else es.attend(e,{x:9,z:0},0,9,1);
  assert.equal(e.stand===null,ends,`${why}, ${how}`);
 }
});
