import test from 'node:test';
import assert from 'node:assert/strict';
import {Enemies,EnemyBrain,ENEMY_PROFILES,LOSE_SIGHT_SECONDS,STUN_SECONDS,type Enemy,type EnemyKind} from '../app/shrine-gameplay.ts';
import {LEAVE,enemyRead,mannerRules} from '../app/enemy-manner.ts';
import {BEHIND,CHASE_CAP,LEASH,ROSTER} from '../app/enemy-rules.ts';
import {SWEEP_NEAR,SWEEP_PACE} from '../app/encounter-director.ts';
import {FINALE_STUN,HATRED_CLOCK,RITE_CALL,finaleSpeed,ringScale} from '../app/enemy-traits.ts';
import {SUSPECT_AT} from '../app/notice.ts';
import {noiseHear} from '../app/attention.ts';
import {noticeRules} from '../app/play-mode.ts';
import {STAIRS} from '../app/annex.ts';
import type {Cell} from '../app/shrine-layout.ts';
import type {Obstacle,Position} from '../app/movement.ts';

// A corridor along x and a side passage at x = 20 that leaves it through a gap in the wall.
const cells:Cell[]=[...Array.from({length:81},(_,i)=>({x:i-40,z:0})),...Array.from({length:20},(_,i)=>({x:5,z:i+1}))].map(c=>({...c,h:4,kind:'factory' as const}));
const walls:Obstacle[]=[{minX:-162,maxX:18,minZ:2,maxZ:2.4},{minX:22,maxX:162,minZ:2,maxZ:2.4},{minX:17.6,maxX:18,minZ:2,maxZ:82},{minX:22,maxX:22.4,minZ:2,maxZ:82}];
const DT=1/60,rules=mannerRules('normal'),close=(a:number,b:number,e:number,what='')=>assert.ok(Math.abs(a-b)<=e,`${what} ${a} ≈ ${b}`),gap=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z);
const night=(over:object={},shaped=true)=>{
 const es=new Enemies(cells,walls),e=es.actors[0];es.actors=[e];es.manner=shaped?rules:null;
 Object.assign(e,{kind:'normal',floor:0,homeFloor:0,destinationFloor:0,position:{x:0,z:0},home:{x:0,z:0},facing:Math.PI/2,...over});e.brain.reacquireDelay=0;
 const step=(p:Position,lit=true,dt=DT)=>es.update(dt,p,walls,0,undefined,lit,undefined,lit);
 const run=(seconds:number,p:Position|((t:number)=>Position),lit=true,each?:(t:number)=>void)=>{let caught=false;for(let t=0;t<seconds-1e-9;t+=DT){caught=step(typeof p==='function'?p(t):p,lit)||caught;each?.(t);}return caught;};
 return {es,e,step,run};
};
const HIDDEN={x:20,z:60};

test('everything new is off until the world asks for it',()=>{
 const es=new Enemies(cells,walls);assert.equal(es.manner,null);assert.equal(es.playerExposure,1);assert.equal(es.ring,null);
 const {e,step}=night({},false);step({x:12,z:0});assert.equal(e.brain.mode,'chase');assert.ok(e.position.x>.05);assert.equal(e.manner??null,null);
});

test('見得: it stands, turns to the visitor and harms nobody, longer when they are close',()=>{
 for(const [distance,seconds] of [[12,.55],[4,.55+.09*4]] as const){
  const {e,step}=night({facing:Math.PI/2-.9});let stood=0;while(e.position.x===0&&stood<3){step({x:distance,z:0});stood+=DT;}
  close(stood,seconds,3.1*DT,'stood');close(e.facing,Math.PI/2,.02);assert.equal(e.brain.mode,'chase');assert.equal(enemyRead(e),'chase');
 }
 const near=night();assert.equal(near.run(.9,{x:.6,z:0}),false);assert.equal(enemyRead(near.e),'startle');assert.equal(near.run(.6,{x:.6,z:0}),true);
});

test('追い込み → 捜し → 諦め: it runs on to the corner, one stretch further, looks about for its nine seconds and leaves',()=>{
 const {es,e,step,run}=night({position:{x:6,z:0}});es.addPatrolTargets([]);
 // The visitor runs along the corridor, into the side passage and out of it by a way of their own.
 const way=(t:number)=>t<1.2?{x:14+5*t,z:0}:t<1.8?{x:20,z:(t-1.2)*9}:{x:60,z:60},phases:string[]=[],since:Record<string,number>={};let t=0,fastest=0,last={...e.position},sweep=0,rest=e.facing;
 for(;t<60&&phases[phases.length-1]!=='giveup';t+=DT){
  step(way(t));const read=enemyRead(e);if(read!==phases[phases.length-1]){phases.push(read);since[read]??=t;}
  const moved=gap(last,e.position)/DT;if(read==='trace')fastest=Math.max(fastest,moved);if(read==='look'){assert.equal(moved,0);rest=e.facing;sweep=Math.max(sweep,1);}last={...e.position};
 }
 assert.deepEqual(phases.slice(0,4),['startle','chase','trace','look']);assert.ok(phases.includes('search'));assert.equal(phases[phases.length-1],'giveup');assert.ok(sweep&&Number.isFinite(rest));
 close(fastest,rules.tracePace*CHASE_CAP.normal,.05,'trace pace');assert.ok(since.look-since.trace<=rules.traceMax+DT);assert.ok(t-since.look>=rules.searchFloor-2*DT,`searched ${t-since.look}`);
 // It stands with its head down and notices nothing, then goes well away.
 const spot={...e.position};run(rules.giveup-3*DT,{x:spot.x+2,z:spot.z});assert.deepEqual(e.position,spot);assert.equal(e.brain.mode,'patrol');
 assert.ok(e.patrol);const away=gap(e.patrol!.point,spot);assert.ok(away>=LEAVE.near&&away<=LEAVE.far,`${away}`);
});

test('a mask that lost you a moment ago does not introduce itself again',()=>{
 const {e,step,run}=night();run(.7,{x:12,z:0});run(LOSE_SIGHT_SECONDS+2*DT,HIDDEN);assert.equal(enemyRead(e),'trace');
 run(.4,HIDDEN);step({x:e.position.x+10,z:0});assert.equal(e.brain.mode,'chase');assert.equal(enemyRead(e),'chase');
});

test('a dead end does not cut the search short',()=>{
 const {e,run}=night({position:{x:150,z:0}});run(.7,{x:160,z:0});let look=NaN,t=0;const past={x:160,z:300};
 while(enemyRead(e)!=='giveup'&&t<60){run(DT,past);t+=DT;if(enemyRead(e)==='look'&&Number.isNaN(look))look=t;}
 assert.ok(t-look>=rules.searchFloor-2*DT&&t<40,`${t-look}`);
});

test('a flash ends the shape: after the stun it patrols as if nothing had been',()=>{
 const {es,e,run}=night();run(.2,{x:9,z:0});assert.equal(enemyRead(e),'startle');es.stunActor(e);assert.equal(e.manner,null);run(STUN_SECONDS+.1,HIDDEN);assert.equal(enemyRead(e),'patrol');
});

test('looking about it turns to what it senses; while it runs on it does not stop to wonder',()=>{
 const {es,e,step}=night();es.notice=noticeRules('normal');e.manner={phase:'look',left:1.4,hops:0,lostAt:-9,chased:true,searched:0,seen:[]};e.investigate={x:4,z:0};e.searchTime=20;e.facing=Math.PI/2-.8;
 const p={x:30,z:0};for(let i=0;i<40&&(e.alert??0)<SUSPECT_AT;i++)step(p);const before=e.facing;step(p);assert.equal(e.position.x,0);assert.deepEqual(e.suspect,p);assert.ok(Math.abs(e.facing-Math.PI/2)<Math.abs(before-Math.PI/2));
 const other=night();other.es.notice=noticeRules('normal');Object.assign(other.e,{investigate:{x:12,z:0},searchTime:20,alert:.6,manner:{phase:'trace',left:4,hops:1,lostAt:0,chased:true,searched:0,seen:[]}});other.step({x:40,z:0});assert.ok(other.e.position.x>.05);
});

test('the roster holds eight different beings on the ground, and no two run alike for want of a number',()=>{
 const es=new Enemies(cells,walls);assert.deepEqual(es.actors.map(e=>e.kind),[...ROSTER]);assert.equal(new Set(es.actors.filter(e=>!e.homeFloor).map(e=>e.kind)).size,8);
 for(const kind of ['normal','danger','listener','watcher','stalker','mire','warden'] as EnemyKind[]){
  const {es:one,e,run}=night({kind},false);one.difficulty={enemies:true,sense:1,speed:1.15,search:1};run(1/60,{x:14,z:0});const from={...e.position};run(.5,()=>({x:e.position.x+9,z:0}));
  close(gap(from,e.position)/.5,Math.min(CHASE_CAP[kind],ENEMY_PROFILES[kind].chase*1.3*1.15),.02,kind);assert.ok(gap(from,e.position)/.5<9.2);
 }
});

test('from behind it takes three metres, in a red district too',()=>{
 for(const [d,seen] of [[BEHIND-.1,true],[BEHIND+.1,false],[9,false]] as const){const {e,step}=night({kind:'danger',facing:-Math.PI/2});step({x:d,z:0});assert.equal(e.brain.mode==='chase',seen,`${d}`);}
 // Where the kind saw less than that behind its back, it still does.
 const {e,step}=night({kind:'mire',facing:-Math.PI/2});step({x:BEHIND-.1,z:0});assert.equal(e.brain.mode==='chase',ENEMY_PROFILES.mire.nearSight*1.65>=BEHIND);
});

test('a dim light shortens every eye, and never the pair of the finale',()=>{
 const sight=ENEMY_PROFILES.normal.sight*1.65;for(const [exposure,d,seen] of [[1,sight-1,true],[.5,sight-1,false],[.5,sight/2-1,true],[0,1,false],[7,sight+1,false],[7,sight-1,true]] as const){const {es,e,step}=night();es.playerExposure=exposure;step({x:d,z:0});assert.equal(e.brain.mode==='chase',seen,`${exposure} ${d}`);}
});

test('eyes that live on the lamp close with it',()=>{
 for(const [kind,lit,seconds] of [['mire',false,.25],['normal',false,.65],['mire',true,.65]] as const){
  const {es,e,step}=night({kind},false);step({x:8,z:0});assert.equal(e.brain.mode,'chase');let t=0;while(e.brain.mode==='chase'&&t<2){es.update(DT,{x:20,z:60},walls,0,undefined,false,undefined,lit);t+=DT;}
  close(t,seconds,1.1*DT,kind);
 }
 const brain=new EnemyBrain();brain.update(DT,true,{x:0,z:0});brain.update(.3,false,{x:0,z:0},.25);assert.equal(brain.mode,'patrol');
});

test('an order outranks the round until it has arrived, at its own pace only while far',()=>{
 const {es,e,step,run}=night({position:{x:-60,z:0}});es.addPatrolTargets([]);const stop=es.patrolTargets.reduce((a,b)=>b.point.x>a.point.x&&b.point.z===0?b:a);
 es.command({mask:0,stop:stop.id,pace:SWEEP_PACE});assert.equal(e.patrol,stop);
 step(HIDDEN,false);let from={...e.position};run(1,HIDDEN,false);close(gap(from,e.position),Math.max(SWEEP_PACE,ENEMY_PROFILES.normal.patrol*1.3),.02);
 e.position={x:stop.point.x-SWEEP_NEAR+1,z:0};from={...e.position};run(1,HIDDEN,false);close(gap(from,e.position),ENEMY_PROFILES.normal.patrol*1.3,.02);
 for(let i=0;i<60*20&&!e.order!.arrived;i++)step(HIDDEN,false);assert.equal(e.order!.arrived,true);assert.equal(stop.visits,1);step(HIDDEN,false);assert.notEqual(e.patrol,stop);
 // Taken back, unknown, for a mask that is not there: no harm.
 es.command({mask:0,stop:stop.id,pace:0});es.command({mask:0,stop:null,pace:0});assert.equal(e.order,null);assert.equal(e.patrol,null);es.command({mask:0,stop:'nowhere',pace:0});es.command({mask:77,stop:stop.id,pace:0});assert.equal(e.order,null);
 es.command({mask:0,stop:stop.id,pace:4});e.facing=Math.PI/2;step({x:e.position.x+8,z:0});assert.equal(e.brain.mode,'chase');assert.equal(e.order,null);
});

test('the rounds are divided afresh when a home has moved',()=>{
 const es=new Enemies(cells,walls);es.actors=es.actors.slice(0,2);es.addPatrolTargets([]);const [a,b]=es.actors,homes=[{x:-100,z:0},{x:100,z:0}],west=es.patrolTargets.reduce((p,q)=>q.point.x<p.point.x?q:p);
 const settle=()=>{for(const e of [a,b]){e.homeFloor=e.floor=0;e.patrol=null;}es.update(DT,{x:900,z:0},walls,0,undefined,false);return es.patrolOwners.get(west.id);};
 a.home={...homes[0]};b.home={...homes[1]};assert.equal(settle(),a.id);a.home={...homes[1]};b.home={...homes[0]};assert.equal(settle(),b.id);
});

test('a guard walks within its leash, breaks off beyond it, sees nothing on the way back, and answers only the bell from there',()=>{
 const {es,e,step,run}=night({home:{x:-20,z:0},position:{x:-20,z:0},leash:{home:{x:-20,z:0},metres:LEASH}});es.addPatrolTargets([]);
 const stops=new Set<string>();run(120,HIDDEN,false,()=>{if(e.patrol)stops.add(e.patrol.id);assert.ok(gap(e.position,e.leash!.home)<=LEASH+.5);});assert.ok(stops.size>2);
 e.position={x:0,z:0};e.facing=Math.PI/2;let furthest=0;run(20,()=>({x:Math.min(150,e.position.x+8),z:0}),true,()=>{furthest=Math.max(furthest,gap(e.position,e.leash!.home));});
 assert.ok(furthest>LEASH&&furthest<LEASH+8,`${furthest}`);
 e.position={x:40,z:0};e.brain=new EnemyBrain();e.manner=null;e.investigate=null;e.patrol=null;e.facing=Math.PI/2;run(1.5,()=>({x:e.position.x+6,z:0}));assert.equal(e.brain.mode,'patrol');assert.equal(e.alert??0,0);
 for(let i=0;i<60*20&&gap(e.position,e.leash!.home)>LEASH;i++)step(HIDDEN,false);assert.ok(gap(e.position,e.leash!.home)<=LEASH);
 assert.equal(es.hunt({x:60,z:0},0,1,40,()=>.5).length,1);e.position={x:50,z:0};e.facing=Math.PI/2;step({x:58,z:0});assert.equal(e.brain.mode,'chase');
});

test('a sighting passed on does not draw a guard off its leash',()=>{
 for(const [metres,comes] of [[20,false],[90,true]] as const){
  const es=new Enemies(cells,walls);es.actors=es.actors.slice(0,2);const [a,b]=es.actors;for(const e of [a,b]){Object.assign(e,{kind:'normal',floor:0,homeFloor:0,destinationFloor:0,facing:Math.PI/2});e.brain.reacquireDelay=0;}
  a.position={x:0,z:0};b.position={x:-30,z:0};b.facing=-Math.PI/2;b.leash={home:{x:-30,z:0},metres};es.update(DT,{x:12,z:0},walls);assert.equal(a.brain.mode,'chase');assert.equal(!!b.investigate,comes);
 }
});

test('one that has just given up is not called back by the sighting of another',()=>{
 for(const phase of ['giveup','none'] as const){
  const es=new Enemies(cells,walls);es.actors=es.actors.slice(0,2);const [a,b]=es.actors;for(const e of [a,b]){Object.assign(e,{kind:'normal',floor:0,homeFloor:0,destinationFloor:0,facing:Math.PI/2});e.brain.reacquireDelay=0;}
  es.manner=rules;a.position={x:0,z:0};b.position={x:-30,z:0};b.facing=-Math.PI/2;b.manner={phase,left:1,hops:0,lostAt:-9,chased:false,searched:0,seen:[]};es.update(DT,{x:12,z:0},walls);assert.equal(a.brain.mode,'chase');assert.equal(!!b.investigate,phase==='none');
 }
});

const finale=(kind:'hatred'|'wrath')=>{const n=night({kind,home:{x:0,z:0}});n.es.finalKind=kind;return n;};
test('a flash holds a final pursuer four seconds and an ordinary mask nine',()=>{
 for(const [kind,seconds] of [['hatred',FINALE_STUN],['normal',STUN_SECONDS]] as const){const {es,e}=night({kind,position:{x:0,z:-4}});assert.equal(es.burst({x:0,z:0,y:1.5},[],0,0,0),1);assert.equal(e.brain.stunRemaining,seconds);}
});
test('a sealing flash puts it to sleep where it stands, never the pair of the finale',()=>{
 const {es,e,step}=night({position:{x:0,z:-4}});assert.equal(es.burst({x:0,z:0,y:1.5},[],0,0,0,undefined,true),1);assert.equal(e.dormant,true);assert.equal(enemyRead(e),'sleep');const at={...e.position};
 for(let i=0;i<60*12;i++)step(HIDDEN);assert.deepEqual(e.position,at);es.playerMoving=true;step({x:.5,z:-4});assert.equal(e.dormant,false);
 const boss=finale('wrath');boss.e.position={x:0,z:-4};boss.es.burst({x:0,z:0,y:1.5},[],0,0,0,undefined,true);assert.equal(boss.e.brain.stunRemaining,FINALE_STUN);assert.ok(!boss.e.dormant);
});

test('憎悪 gathers only while it has you near, and loses its breath again',()=>{
 const {e,run}=finale('hatred');run(8,()=>({x:e.position.x+10,z:0}));const near=e.traitTime;close(near,8,.05);
 run(HATRED_CLOCK.hold,()=>({x:e.position.x+60,z:0}));close(e.traitTime,near,.05);run(4,()=>({x:e.position.x+60,z:0}));close(e.traitTime,HATRED_CLOCK.cruise,.05);
 // The way it covers is what its falling clock allows, not what a rising one would.
 const back=finale('hatred');back.e.traitTime=16;back.e.unseenFor=9;let from=0;const start=back.e.position.x;back.run(2,()=>({x:back.e.position.x+60,z:0}));from=back.e.position.x-start;
 close(from,(finaleSpeed('hatred',16)+finaleSpeed('hatred',13))/2*2,.03);
});

test('the altar bell hurries the pursuer from afar and the ring holds it',()=>{
 const pace=(kind:'hatred'|'wrath',x:number,called:boolean)=>{const {es,e,step}=finale(kind);e.position={x,z:0};e.traitTime=kind==='hatred'?HATRED_CLOCK.cruise:.1;es.ring={center:{x:0,z:0},radius:7,scale:ringScale(kind),...called?{call:RITE_CALL}:{}};const from={...e.position};step({x:x+60,z:0});return gap(from,e.position)/DT;};
 for(const kind of ['hatred','wrath'] as const){const plain=pace(kind,15,true);close(pace(kind,30,true)/plain,RITE_CALL,.01);close(pace(kind,30,false)/plain,1,.01);close(pace(kind,3,true)/plain,ringScale(kind),.01);}
});

test('the search lasts its nine seconds in a blue district too, at every frame rate',()=>{
 const quiet=cells.map(c=>({...c,kind:'hall' as const}));
 for(const fps of [20,60,144]){
  const es=new Enemies(quiet,walls),e=es.actors[0],dt=1/fps;es.actors=[e];es.manner=rules;Object.assign(e,{kind:'normal',floor:0,homeFloor:0,destinationFloor:0,position:{x:0,z:0},home:{x:0,z:0},facing:Math.PI/2});e.brain.reacquireDelay=0;
  const since:Record<string,number>={};let t=0;for(;t<60&&since.giveup===undefined;t+=dt){es.update(dt,t<1.5?{x:9,z:0}:{x:9,z:300},walls);since[enemyRead(e)]??=t;}
  close(since.chase,rules.startle,2*dt,`${fps} startle`);
  // The visitor stood, so there is no way on to guess: it looks about where it lost them.
  close(since.trace??since.look,1.5+LOSE_SIGHT_SECONDS,2.5*dt,`${fps} lost`);close(since.giveup-since.look,rules.searchFloor,1.5,`${fps} search`);
 }
});

test('a long trace does not eat into the search',()=>{
 const es=new Enemies(cells.map(c=>({...c,kind:'hall' as const})),walls),e=es.actors[0],keen=mannerRules('nightmare');es.actors=[e];es.manner=keen;Object.assign(e,{kind:'normal',floor:0,homeFloor:0,destinationFloor:0,position:{x:-60,z:0},home:{x:-60,z:0},facing:Math.PI/2});e.brain.reacquireDelay=0;
 const since:Record<string,number>={};for(let t=0;t<60&&since.giveup===undefined;t+=DT){es.update(DT,t<2?{x:-52+5*t,z:0}:{x:0,z:300},walls);since[enemyRead(e)]??=t;}
 assert.ok(since.look-since.trace>3,`${since.look-since.trace}`);assert.ok(since.giveup-since.look>=keen.searchFloor-2*DT,`${since.giveup-since.look}`);
});

test('the people of the hotel run on at four fifths of their run as well',()=>{
 const {es,e,step,run}=night({kind:'hotelGuest'});es.humanMotion=true;run(1.2,{x:12,z:0});run(LOSE_SIGHT_SECONDS+2*DT,HIDDEN);assert.equal(enemyRead(e),'trace');const from={...e.position};step(HIDDEN);close(gap(from,e.position)/DT,CHASE_CAP.hotelGuest*rules.tracePace,.01);
});

test('from behind a dim light shows less than three metres',()=>{
 for(const [exposure,seen] of [[1,true],[.3,false]] as const){const {es,e,step}=night({facing:-Math.PI/2});es.playerExposure=exposure;step({x:BEHIND-.5,z:0});assert.equal(e.brain.mode==='chase',seen,`${exposure}`);}
});

test('nothing of a night survives its reset: the next one from there is the same to the last step',()=>{
 const es=new Enemies(cells,walls);es.actors=es.actors.slice(0,6);es.actors.forEach((e,i)=>{e.homeFloor=0;e.home={x:i*20-60,z:0};});es.manner=rules;es.notice=noticeRules('normal');
 const play=()=>{es.reset();let met=0;for(let i=0;i<60*30;i++){const p={x:20,z:i<900?4:60};if(i%50===0)es.hear({x:(i*37)%200-100,z:0},0,noiseHear('steps',3,1));if(i===900)es.command({mask:5,stop:es.patrolTargets[0].id,pace:4});es.update(DT*2,p,walls);if(es.actors.some(e=>e.brain.mode==='chase'))met++;}
  return JSON.stringify([met>0,es.actors.map(e=>[e.position,e.facing,e.brain.mode,e.searchTime,e.lastNode])]);};
 const first=play();assert.ok(first.startsWith('[true'));assert.equal(play(),first);es.reset();
 for(const e of es.actors){assert.deepEqual(e.position,e.home);for(const key of ['manner','order','heard','heardAt','suspect','investigate','patrol','lastNode','hunting','alert','facing'] as const)assert.ok(!e[key],key);assert.equal(e.visits.size,0);assert.equal(e.brain.mode,'patrol');}
});

test('a body that hangs on a corner its eyes pass finds its way round, on patrol, as a final pursuer and at the pace of the hotel',()=>{
 // The line from the wall's end to the goal is clear for a point; a body of .42 m slides back and forth there for ever.
 const block:Cell[]=[2,3,4,5].flatMap(x=>[8,9,10,11,12,13].map(z=>({x,z,h:4,kind:'factory' as const}))),ends:Obstacle[]=[{minX:9.9,maxX:14.1,minZ:45.9,maxZ:46.1},{minX:13.9,maxX:18.1,minZ:41.9,maxZ:42.1}],goal={x:12,z:36};
 for(const [kind,within] of [['watcher',12],['hatred',12],['hotelGuest',40]] as const){
  const es=new Enemies(block,ends),e=es.actors[0];es.actors=[e];Object.assign(e,{kind,floor:0,homeFloor:0,destinationFloor:0,position:{x:14.27,z:46.58},home:{x:12,z:36},patrol:{id:'goal',point:goal,floor:0,visits:0}});if(kind==='hatred')es.finalKind=kind;es.humanMotion=kind==='hotelGuest';
  let t=0;while(t<within&&gap(e.position,goal)>.9){es.update(DT,kind==='hatred'?goal:{x:900,z:0},ends);t+=DT;}assert.ok(t<within,`${kind} ${JSON.stringify(e.position)}`);
 }
});

test('one mask alone keeps its own memory: nothing it is given is written into',()=>{
 const post={x:0,z:0},player={x:12,z:0},{es,e,step}=night({position:post},false);for(let i=0;i<30;i++)step(player);assert.deepEqual(post,{x:0,z:0});assert.ok(e.position.x>1);
 const memory:Enemy['brain']['lastSeen']=e.brain.lastSeen;player.x=13;assert.notEqual(memory,player);for(const [key,p] of es.nodes)assert.equal(key,Math.round(p.x/4)+','+Math.round(p.z/4));
});

test('it takes whom it runs into: standing still in the dark right before its hands saves nobody, a step aside does',()=>{
 // It comes along the corridor and sees him; the lamp goes out `lampOut` metres before it is there, and then he moves `aside` or not at all.
 const meet=(lampOut:number,aside:number)=>{
  const {es,e,step}=night({position:{x:-14,z:0}});Object.assign(es,{notice:noticeRules('normal')});const at={x:6,z:0};let caught=false,least=Infinity,seen=true,read='';
  for(let t=0;t<9&&!caught;t+=DT){
   if(seen&&gap(at,e.position)<lampOut)seen=false;
   const goes=!seen&&at.z>-aside;if(goes)at.z-=3.4*DT;es.playerMoving=goes;caught=step(at,seen);const off=gap(at,e.position);if(!seen&&t<3.5&&off<=least){least=off;read=enemyRead(e);}
  }
  return {caught,least,read};
 };
 const still=meet(5,0);assert.equal(still.caught,true,'it ran through him: '+still.least);
 const step=meet(7,1.3);assert.equal(step.caught,false);assert.ok(step.least>.9&&step.least<1.7,'it passes close by: '+step.least);assert.equal(step.read,'trace');
});
test('what was sensed long ago is not found by touch: a mask that only looks about walks past',()=>{
 const {es,e,step}=night({position:{x:0,z:0}});Object.assign(es,{notice:noticeRules('normal')});
 for(let t=0;t<1;t+=DT)step({x:12,z:0});for(let t=0;t<2.2;t+=DT)step({x:20,z:60},false);assert.notEqual(e.brain.mode,'chase');
 const spot={x:e.position.x+.5,z:e.position.z};let caught=false;for(let t=0;t<4;t+=DT)caught=step(spot,false)||caught;assert.equal(caught,false);
});

test('whoever comes down a flight walks on from its foot',()=>{
 const s=STAIRS[0],x=(s.minX+s.maxX)/2,floor:Cell[]=[];for(let i=8;i<=20;i++)for(let k=-6;k<=9;k++)floor.push({x:i,z:k,h:4,kind:'hall'});
 for(const dt of [1/60,.05]){
  const es=new Enemies(floor,[...STAIRS]),e=es.actors[0];es.actors=[e];Object.assign(e,{homeFloor:0,floor:4.8,destinationFloor:0,position:{x,z:s.maxZ+1},investigate:{x,z:s.minZ-14},searchTime:60,searchBranches:0});e.brain.reacquireDelay=99;
  let t=0;for(;t<25&&e.investigate;t+=dt)es.update(dt,{x:-1000,z:-1000},[...STAIRS]);assert.ok(t<20,`stands at ${e.position.z.toFixed(2)} on ${e.floor.toFixed(1)}`);assert.ok(Math.abs(e.floor)<1e-9);assert.ok(e.position.z<-6);
 }
});
test('called to where no way leads it comes as near as legs can and does not tread on the spot',()=>{
 // The visitor runs about on a flight of stairs: no cell of the storey is in clear line of him.
 const s=STAIRS[0],x=(s.minX+s.maxX)/2,floor:Cell[]=[];for(let i=2;i<=20;i++)for(let k=-6;k<=9;k++)floor.push({x:i,z:k,h:4,kind:'factory'});
 const rails=[...STAIRS,{minX:s.minX-.1,maxX:s.minX+.1,minZ:s.minZ,maxZ:s.maxZ},{minX:s.maxX-.1,maxX:s.maxX+.1,minZ:s.minZ,maxZ:s.maxZ}];
 const es=new Enemies(floor,rails),e=es.actors[0];es.actors=[e];es.manner=rules;es.addPatrolTargets([]);Object.assign(e,{kind:'normal',homeFloor:0,floor:0,destinationFloor:0,position:{x:12,z:-20},home:{x:12,z:-20}});e.brain.reacquireDelay=0;
 const start={...e.position};let trodden=0,near=Infinity,was={...e.position},since=0;
 for(let t=0;t<14;t+=DT){es.hear({x,z:s.minZ+9+Math.sin(t)},0,noiseHear('steps',2,1));es.update(DT,{x:-1000,z:-1000},rails);near=Math.min(near,gap(e.position,{x,z:s.minZ+9}));since+=DT;if(gap(was,e.position)>1.5){was={...e.position};since=0;}trodden=Math.max(trodden,since);}
 assert.ok(gap(start,e.position)>10,'it never left');assert.ok(near<11,'it came as near as '+near);assert.ok(trodden<5,'on one spot for '+trodden);
});
test('in the hotel whoever is sent hurries only where nobody can see it',()=>{
 const pace=(visitor:Position,x=0)=>{const {es,e,step}=night({kind:'hotelGuest',position:{x,z:0},facing:-Math.PI/2});es.humanMotion=true;es.addPatrolTargets([]);const stop=es.patrolTargets.reduce((a,b)=>b.point.x<a.point.x?b:a);es.command({mask:0,stop:stop.id,pace:3.4});for(let t=0;t<2;t+=DT)step(visitor,false);const from=e.position.x;for(let t=0;t<1;t+=DT)step(visitor,false);return from-e.position.x;};
 assert.ok(pace({x:60,z:0})>3,'far away');assert.ok(pace({x:30,z:0})<1.5,'in the open corridor');assert.ok(pace({x:20,z:30})>3,'behind a wall '+pace({x:20,z:30}));assert.ok(pace({x:12,z:0})<1.5,'near');
});
