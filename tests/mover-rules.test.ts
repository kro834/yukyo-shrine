import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CircusRuntime} from '../app/circus-runtime.ts';
import {firstGuidance,Guidance,type HintId,type Signals} from '../app/guidance.ts';
import {MirrorInventory} from '../app/mirror-inventory.ts';
import {BLIND,FIRST_NIGHT,LEAF,MoverRuntime,type Body,type NightState} from '../app/mover-motion.ts';
import {gatedCells,gateFrames,landingOf,passageShut,passages} from '../app/movers.ts';

import {seededRandom} from '../app/seeded-random.ts';
import {combineObstacles,pointHits} from '../app/spatial.ts';
import {createRules} from '../app/world-rules.ts';
import {createSight} from '../app/world-sight.ts';
import {layoutOf} from './house-bench.ts';
import {raisedPlace} from './raised-place.ts';

// Moon doors, bell gates and blinds in the real rules of a run: bodies, eyes, bells, a capture, the end and a new beginning.
const DT=.05,EYE=1.68,R=LEAF.radius;type P={x:number;z:number};
const apart=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z),at=(k:string):P=>{const [x,z]=k.split(',').map(Number);return {x:x*4,z:z*4};},keyOf=(p:P)=>Math.round(p.x/4)+','+Math.round(p.z/4);
const place=raisedPlace('shrine',17),{enemies,layout}=place,camera=new THREE.PerspectiveCamera(),torch={visible:true};camera.rotation.order='YXZ';
const rules=createRules({...place,camera,mirrors:new MirrorInventory(place.mirrorPickups),torch,circus:place.circusPlan&&new CircusRuntime(place.circusPlan)}),{surface:w,houseMovers:movers}=rules;
const begin=(mode:'normal'|'gallery'='normal',firstNight=false)=>{w.setView({firstNight,textScale:1,lessMotion:false,softFlash:false});w.setMode(mode);w.drainCues();};
const stand=(p:P,look=0)=>{camera.position.set(p.x,EYE,p.z);camera.rotation.y=look;};
/** Everybody sleeps, so that only the house and the visitor act. */
const alone=()=>{for(const e of enemies.actors)e.dormant=true;};
const heard=()=>w.drainCues().flatMap(c=>c.kind==='mechanism'&&c.house?[c.house.what]:[]);
const wait=(seconds:number,each?:()=>void)=>{for(let t=0;t<seconds;t+=DT){w.step(DT);each?.();}};
const walk=(vx:number,vz:number,seconds:number,running=false)=>{for(let t=0;t<seconds;t+=DT){const m=w.travel({x:vx,z:vz},0,running,DT);camera.position.set(m.x,m.y,m.z);w.step(DT);assert.ok(!pointHits(w.obstacles,camera.position.x,camera.position.z,R-.02),'inside something at '+keyOf(camera.position));}};
const picture=()=>JSON.stringify([movers.open,movers.moons.map(m=>m.pair.p),movers.gates.map(g=>g.pair.p),movers.blinds.map(b=>b.roll),movers.walls,movers.veils()]);
/** Rings the bell without waiting half a night for it. */
const toll=()=>{const n=w.nightStatus().tolls;for(let t=0;w.nightStatus().tolls===n&&t<400;t+=DT)w.step(DT);};

test('nothing lies, hangs or lives on a bridge that a bell can shut',()=>{
 const gated=gatedCells(layout.movers,layout.plan),lies=(p:P,what:string)=>assert.ok(!gated.has(keyOf(p)),what+' on '+keyOf(p));assert.ok(gated.size>0);
 for(const b of place.beads)lies(b.home??b.position,'a bead');for(const m of place.mirrorPickups)lies(m.position,'a mirror');for(const n of place.notes)lies(n.position,'a note');for(const s of enemies.patrolTargets)if(!s.floor)lies(s.point,s.id);for(const e of enemies.actors)if(e.homeFloor<1)lies(e.home,e.kind+' lives');
 assert.ok(place.beads.length>5);
});

test('the leaves stand in every list of walls at once: bodies, masks, eyes and bells',()=>{
 begin();alone();stand({x:0,z:0});w.step(DT);const m=movers.moons[4].door,g=movers.gates.find(q=>q.gate.colour==='black')!.gate;
 for(const p of [m,g]){assert.ok(pointHits(w.obstacles,p.x,p.z,.1),'the visitor');assert.ok(pointHits(enemies.lowWalls!,p.x,p.z,.1),'eyes on the ground floor');}
 const white=movers.gates.find(q=>q.gate.colour==='white')!.gate;assert.ok(!pointHits(w.obstacles,white.x,white.z,.1),'an open one is in nobody\'s way');
});

test('a moon door parts before whoever walks, is heard once, shuts behind him, and stays shut to a glance',()=>{
 begin();alone();const m=movers.moons[4],from=m.door.z+3.4;stand({x:m.door.x,z:from});wait(1);heard();walk(0,-3.4,2);assert.ok(camera.position.z<m.door.z-1,'he is through');assert.deepEqual(heard().slice(0,1),['leaf']);
 wait(3);assert.equal(m.pair.p,0);assert.ok(pointHits(w.obstacles,m.door.x,m.door.z,.1));
});

test('who only stands before a shut gate stays out, who stands inside walks out, and the gate shuts after him',()=>{
 begin();alone();const g=movers.gates.find(q=>q.gate.colour==='black')!,{x,z,out}=g.gate;stand({x:x+out[0]*2.2,z:z+out[1]*2.2});walk(-out[0]*3.4,-out[1]*3.4,2);assert.equal(g.pair.p,0,'it does not open from without');assert.ok((camera.position.x-x)*out[0]+(camera.position.z-z)*out[1]>0);
 stand({x:x-out[0]*2.2,z:z-out[1]*2.2});walk(out[0]*3.4,out[1]*3.4,2);assert.ok((camera.position.x-x)*out[0]+(camera.position.z-z)*out[1]>1,'he is out');assert.deepEqual(heard().slice(0,1),['gate']);wait(4);assert.equal(g.pair.p,0);
});

test('a mask at a leaf is told of by nobody',()=>{
 begin();const m=movers.moons[6],e=enemies.actors.find(e=>e.homeFloor<1)!;for(const o of enemies.actors)o.dormant=o!==e;stand({x:m.door.x+60,z:m.door.z});let opened=false;
 e.position={x:m.door.x,z:m.door.z+2};enemies.attend(e,{x:m.door.x,z:m.door.z-9},0,60,0);stand({x:m.door.x,z:m.door.z+7});camera.position.y=EYE;
 for(let t=0;t<12&&!opened;t+=DT){w.step(DT);opened=m.pair.p>.9&&m.pair.by==='mask';}
 if(opened)assert.ok(!heard().includes('leaf'),'the ear hears a mask');assert.ok(opened||m.pair.p>0,'the mask went through');
});

test('a mask that stands still and listens beside a leaf pushes nothing',()=>{
 begin();const m=movers.moons[6],e=enemies.actors.find(e=>e.homeFloor<1&&!e.leash)!;for(const o of enemies.actors)o.dormant=o!==e;stand({x:m.door.x+60,z:m.door.z});
 const listens=(on:boolean)=>{m.pair.set(0);for(let i=0;i<24;i++){e.position={x:m.door.x,z:m.door.z+1};e.facing=Math.PI;e.manner=null;e.stand=on?{why:'listen',left:5,whole:5}:null;enemies.attend(e,{x:m.door.x,z:m.door.z-9},0,60,0);if(on)e.stand={why:'listen',left:5,whole:5};w.step(DT);}return m.pair.p;};
 assert.equal(listens(true),0);assert.ok(listens(false)>0,'and one that walks does');
});

test('a hanging blind hides a face from him and him from the face, never from one that is close behind',()=>{
 begin();const b=movers.blinds.find(b=>!pointHits(place.obstacles,b.blind.x+(b.blind.alongX?0:9),b.blind.z+(b.blind.alongX?9:0),.6)&&!pointHits(place.obstacles,b.blind.x-(b.blind.alongX?0:3),b.blind.z-(b.blind.alongX?3:0),.6))!.blind,[dx,dz]=b.alongX?[0,1]:[1,0];
 const e=enemies.actors.find(e=>e.homeFloor<1)!,see=(far:number,rolled:boolean)=>{begin();for(const o of enemies.actors)o.dormant=o!==e;for(const q of movers.blinds)q.roll=rolled?1:0;if(rolled)movers.reset(),movers.blinds.forEach(q=>{q.start=0;q.roll=.49;});
  stand({x:b.x-dx*2,z:b.z-dz*2},Math.atan2(-dx,-dz));e.position={x:b.x+dx*far,z:b.z+dz*far};e.facing=Math.atan2(-dx,-dz);e.brain.mode='patrol';e.route=[];let notice=0;for(let i=0;i<12;i++){e.position={x:b.x+dx*far,z:b.z+dz*far};e.facing=Math.atan2(-dx,-dz);w.step(DT);notice=Math.max(notice,w.noticeLevel());if((e.brain.mode as string)==='chase')notice=1;}return notice;};
 assert.equal(see(9,false),0,'behind the slats');assert.ok(see(9,true)>0,'and seen once they are up');
 // Each side by itself, or the two would hide each other's mistakes: what the mask feels, and what he is told of one that feels something.
 for(const rolled of [false,true]){
  see(9,rolled);assert.equal((e.alert??0)>0||(e.brain.mode as string)==='chase',rolled,'what the mask feels');
  e.brain.mode='patrol';e.alert=.7;e.alertSource='lit';e.position={x:b.x+dx*9,z:b.z+dz*9};assert.equal(w.noticeLevel(),rolled?.7:0,'what he is told');
 }
 // Already after him and within eight metres: he runs under the blind and is not lost for that.
 begin();for(const o of enemies.actors)o.dormant=o!==e;stand({x:b.x-dx*3,z:b.z-dz*3});e.position={x:b.x+dx*2,z:b.z+dz*2};e.facing=Math.atan2(-dx,-dz);e.brain.mode='chase';e.brain.lastSeen={x:camera.position.x,z:camera.position.z};w.step(DT);assert.equal(e.brain.mode,'chase');assert.ok(BLIND.near>=5);
});

test('three bells change white and black over, the knock is heard once each time, and the first is explained once to whoever saw it',()=>{
 begin();const g=movers.gates.find(q=>q.gate.colour==='white')!.gate;let news=0;
 for(let n=1;n<=3;n++){
  alone();stand({x:g.x+g.out[0]*2.4,z:g.z+g.out[1]*2.4},Math.atan2(g.out[0],g.out[1]));toll();const sounds:string[]=[];let seen=false;
  // The wave of the blinds needs most of half a minute to the far end of the house.
  wait(32,()=>{alone();sounds.push(...heard());seen||=!!(w.hintFacts() as {swapped?:boolean}).swapped;});if(seen)news++;
  assert.equal(movers.open,n%2?'black':'white');assert.equal(sounds.filter(s=>s==='swap').length,1,'one knock, not '+sounds.join());assert.ok(sounds.includes('gate'),'the near one is heard');
  for(const q of movers.gates)assert.equal(q.pair.p,q.gate.colour===movers.open?1:0,q.gate.id);
  assert.equal(movers.blinds.filter(b=>b.roll>0).length,movers.blinds.filter(b=>b.blind.lot<n&&b.blind.lot<2).length,'lots after bell '+n);
 }
 assert.equal(news,3,'the fact is there each time');
 const quiet:Signals={walked:50,ran:9,turned:9,moving:true,torch:true,eyes:0,threat:'none',notice:0,pressure:0,finale:null,rite:false,burst:true,stop:true,bells:0,wards:0,door:false,altar:200,held:{blue:0,red:0,gold:0},offered:0,bell:'calm',bellDistance:null,lantern:false,lanternRead:false,blueDoor:false,inked:0,noticeCue:false,topRank:-1,used:{lantern:0,map:0,light:0,burst:0,stop:0,item:0,ward:0,offer:0,door:0}};
 const guide=new Guidance(firstGuidance(null,true),{gallery:false,on:true}),said:HintId[]=[];for(let i=0;i<3000;i++){const h=guide.step(.1,{...quiet,swapped:i%900<250});if(h&&said.at(-1)!==h.id)said.push(h.id);}
 assert.deepEqual(said.filter(i=>i==='gates'),['gates'],'told once, also to whoever knows the rest');
});

test('stopped time stops the work of the bell, not the hand of the visitor',()=>{
 begin();alone();stand({x:0,z:0});toll();const before=movers.gates.map(g=>g.pair.p);assert.ok(w.stopTime(),'time stops');const m=movers.moons[4];stand({x:m.door.x,z:m.door.z+1.5});
 for(let t=0;t<1.2;t+=DT)w.step(DT);assert.ok(w.timeStopped);assert.deepEqual(movers.gates.map(g=>g.pair.p),before);assert.equal(movers.open,'white');walk(0,-3.4,.8);assert.ok(m.pair.p>.5,'the leaf gives way');
});

test('on the first evening the lane of moons stands open and a bell changes nothing for three minutes',()=>{
 begin('normal',true);alone();stand({x:0,z:0});wait(1);assert.ok(movers.moons.every(m=>m.pair.p===1));let t=1;for(;t<FIRST_NIGHT-1;t+=DT){alone();w.step(DT);if(t%5<DT)assert.ok(movers.gates.every(g=>g.pair.p===(g.gate.colour==='white'?1:0)),t.toFixed(0)+' s');}
 assert.ok(movers.blinds.every(b=>b.roll===0));
});

test('caught on a gated bridge: what he held lies on the bank, and he wakes on no bridge',()=>{
 const list=passages(layout.movers,layout.plan),gated=gatedCells(layout.movers,layout.plan);
 for(const p of [0,1]){
  begin();const bead=place.beads.find(b=>b.color==='blue'&&!b.collected&&!b.floor)!;alone();stand(bead.position);w.step(DT);const held=w.collection();assert.ok(held.blue+held.red>0,'something in the hands');
  const middle=at(list[p][0]),e=enemies.actors.find(e=>e.homeFloor<1&&!e.leash)!;stand(middle);e.dormant=false;e.position={x:middle.x,z:middle.z};e.floor=e.destinationFloor=e.lastSeenFloor=0;e.brain.reacquireDelay=0;e.brain.mode='chase';e.brain.lastSeen={...middle};
  let caught=false;for(let i=0;i<200&&!caught;i++)caught=w.step(DT);assert.ok(caught);const bank=landingOf(layout.movers,layout.plan,middle.x,middle.z)!,fallen=place.beads.find(b=>b.dropped&&!b.collected)!;
  assert.ok(apart(fallen.position,{x:bank[0]*4,z:bank[1]*4})<2.6,`passage ${p}: ${keyOf(fallen.position)} is not the bank ${bank}`);assert.ok(!gated.has(keyOf(fallen.position)));assert.ok(!gated.has(keyOf(camera.position)));
 }
});

test('a bridge that a bell can shut is never the place where he wakes',()=>{
 const gated=gatedCells(layout.movers,layout.plan),e=enemies.actors.find(e=>e.homeFloor<1&&!e.leash)!,halls=enemies.patrolTargets.filter(t=>!t.floor);let woken=0;
 // The last draw of a whole life in this house: sixty awakenings after captures all over it.
 begin();for(let n=0;n<60;n++){
  for(const o of enemies.actors)o.dormant=o!==e;const here=halls[n*7%halls.length].point;stand(here);e.position={x:here.x,z:here.z};e.floor=e.destinationFloor=e.lastSeenFloor=0;e.brain.reacquireDelay=e.brain.stunRemaining=0;e.brain.mode='chase';e.brain.lastSeen={...here};e.stand=null;
  let caught=false;for(let i=0;i<20&&!caught;i++)caught=w.step(DT);if(!caught)continue;woken++;assert.ok(!gated.has(keyOf(camera.position)),'he wakes on '+keyOf(camera.position));
 }
 assert.ok(woken>30,'only '+woken+' captures');
});

test('the masks count on the bridges of the present colour, also after a bell and again on a new evening; whoever is sent onto a shut one comes in',()=>{
 const list=passages(layout.movers,layout.plan),pair=layout.movers.pairs[0],inside=new Map<string,number>();list.forEach((cells,p)=>cells.forEach(k=>inside.set(k,p)));const e=enemies.actors.find(e=>e.homeFloor<1&&!e.leash)!;
 /** Passages that the way of a mask touches which is sent from one bank to the other. */
 const across=(n:number)=>{
  const {from,to}=layout.plan.bridges[n];alone();stand({x:0,z:0});e.dormant=false;e.position={x:from[0]*4,z:from[1]*4};e.floor=e.destinationFloor=0;e.brain.mode='patrol';e.brain.stunRemaining=0;e.stand=null;enemies.attend(e,{x:to[0]*4,z:to[1]*4},0,60,0);e.route=[];e.planIn=e.wakeTurn=e.wakeIn=e.hunting=0;e.manner=null;w.step(DT);
  // Without a route it sees its goal and goes straight over the bridge.
  return new Set((e.route.length?e.route:[at(list[n===pair.white?0:1][0])]).map(p=>inside.get(keyOf(p))??-1).filter(p=>p>=0));
 };
 const honest=(when:string)=>{assert.notEqual(movers.open,'both');for(const n of [pair.white,pair.black])for(const p of across(n))assert.ok(!passageShut(p,movers.open),`${when}: a way through shut passage ${p}`);const used=across(movers.open==='white'?pair.white:pair.black);assert.ok(used.has(movers.open==='white'?0:1),when+': the open one is walked');};
 begin();honest('at first');alone();stand({x:0,z:0});toll();wait(8,alone);assert.equal(movers.open,'black');honest('after the bell');begin();assert.equal(movers.open,'white');w.step(DT);assert.ok(!heard().includes('swap'),'no knock at the beginning of a run');honest('on a new evening');
 // Sent from the bank to somebody who stands on the shut one: the gate obeys, and he is caught.
 begin();alone();const bank=layout.plan.bridges[pair.black].from,middle=at(list[1][list[1].length>>1]);stand(middle);e.dormant=false;e.position={x:bank[0]*4,z:bank[1]*4};e.floor=e.destinationFloor=0;e.brain.reacquireDelay=0;enemies.attend(e,middle,0,60,1);
 let caught=false,t=0;for(;t<15&&!caught;t+=DT)caught=w.step(DT);assert.ok(caught,'a shut bridge is a hiding place');
});

test('whoever walks on another storey over a leaf opens nothing down here',()=>{
 begin();alone();stand({x:52,z:25.4});walk(0,3.4,.6);assert.ok(w.soundState().elevation>4,'he is upstairs');const m=movers.moons[4];stand({x:m.door.x,z:m.door.z+1});
 // Half open, a leaf gives way to anybody who is as near as this.
 m.pair.set(.5);for(let i=0;i<30;i++){m.pair.p<.5||(m.pair.p=.5);w.step(DT);}assert.equal(m.pair.p,0,'his place counts, but not his storey');
 begin();const e=enemies.actors.find(e=>e.homeFloor>1&&e.homeFloor<9)!;for(const o of enemies.actors)o.dormant=o!==e;stand({x:0,z:0});for(let i=0;i<20;i++){e.position={x:m.door.x,z:m.door.z+.9};e.floor=4.8;e.facing=Math.PI;w.step(DT);assert.equal(m.pair.p,0,'a mask upstairs');}
 walk(0,.5,.2);assert.equal(w.soundState().elevation,0);
});

test('the end opens everything, it stays open, and a new run begins as the first evening did',()=>{
 begin();const evening=picture(),gold=enemies.patrolTargets.find(s=>s.id==='room:gold-yokocho')!;stand(gold.point);w.step(DT);assert.equal(w.press(),'gold');w.step(DT);assert.ok(w.finale);
 wait(20,()=>stand(gold.point));const all=()=>movers.moons.every(m=>m.pair.p===1)&&movers.gates.every(g=>g.pair.p===1)&&movers.blinds.every(b=>b.roll===1);assert.ok(all());assert.equal(movers.open,'both');for(let p=0;p<layout.movers.pairs.length*2;p++)assert.ok(!passageShut(p,movers.open));
 wait(30,()=>assert.ok(all(),'it stays so'));assert.equal(movers.veils().length,0);
 begin();assert.equal(picture(),evening);assert.equal((w.hintFacts() as {swapped?:boolean}).swapped,false);assert.equal(movers.open,'white');
});

test('the gallery: doors obey the hand, no bell ever changes a gate',()=>{
 begin('gallery',true);const m=movers.moons[4];assert.equal(m.pair.p,0,'no first night in the gallery');stand({x:m.door.x,z:m.door.z+3.4});walk(0,-3.4,2);assert.ok(camera.position.z<m.door.z-1);for(let i=0;i<8000;i++)w.step(DT);assert.equal(movers.open,'white');assert.ok(movers.blinds.every(b=>b.roll===0));
});

test('what a leaf uncovers is seen in the frame in which one can look through',()=>{
 const l=layoutOf('shrine',17),run=new MoverRuntime(l.movers),sight=createSight('shrine',l,run.sightDoors())!,d=run.moons[4],me={x:d.door.x,z:d.door.z+2},/** The cell behind the next one: the next one always counts, for its edge shows at the door. */beyond=()=>sight.sees(d.door.x,d.door.z-6,0);
 sight.look(me.x,me.z,0);assert.ok(!beyond());let first=-1;for(let i=0;i<30&&first<0;i++){run.step(1/60,1/60,[{...me,vx:0,vz:-3.4,visitor:true}],{live:999,firstNight:false,tolls:0,phase:0,warning:false,origin:null,chased:false,finale:false});sight.look(me.x,me.z,0);if(beyond())first=d.pair.p;else assert.equal(d.pair.p,0,'a gap behind which nothing is drawn');}assert.ok(first>0&&first<.1);
 d.pair.set(0);sight.look(me.x,me.z,0);assert.ok(!beyond());
});

test('nobody is crushed, caught or locked in, whatever bodies push into whatever leaves',()=>{
 let steps=0;
 for(const [seed,dt] of [[17,.05],[42,1/60],[71,1/30]] as const){
  const {movers:plan}=layoutOf('shrine',seed),run=new MoverRuntime(plan),random=seededRandom(seed^0x3c1),walls=combineObstacles(run.walls,gateFrames(plan)),doors=[...run.moons.map(m=>m.door),...run.gates.map(g=>g.gate)],bodies:Body[]=Array.from({length:9},(_,i)=>({x:0,z:0,vx:0,vz:0,visitor:!i}));
  const night:NightState={live:999,firstNight:false,tolls:0,phase:0,warning:false,origin:null,chased:false,finale:false};
  const throwIn=(b:Body)=>{for(;;){const d=doors[Math.floor(random()*doors.length)];b.x=d.x+(random()*2-1)*(d.alongX?1:3);b.z=d.z+(random()*2-1)*(d.alongX?3:1);b.into=random()<.4&&'passage' in d?(d as {passage:number}).passage:-1;if(!pointHits(walls,b.x,b.z,R))return;}};
  bodies.forEach(throwIn);
  for(let i=0;i<6000;i++,steps++){
   if(random()<.004)night.tolls++;if(random()<.02)night.chased=!night.chased;if(random()<.02)night.warning=!night.warning;if(i===5000)night.finale=true;const live=random()<.05?0:dt;
   for(const b of bodies){
    if(random()<.03){const a=random()*7,v=random()*9;b.vx=Math.cos(a)*v;b.vz=Math.sin(a)*v;b.still=!b.visitor&&random()<.15;}if(random()<.004)throwIn(b);
    if(b.still)continue;if(!pointHits(walls,b.x+b.vx*dt,b.z,R))b.x+=b.vx*dt;if(!pointHits(walls,b.x,b.z+b.vz*dt,R))b.z+=b.vz*dt;
   }
   run.step(dt,live,bodies,night);for(const b of bodies)assert.ok(!pointHits(run.walls,b.x,b.z,R-1e-6),`seed ${seed}, step ${i}: a leaf in a body`);
  }
  assert.ok([...run.moons,...run.gates].every(q=>q.pair.p===1),'the end has opened everything');
  // From inside every shut gate the visitor's hand opens, also beside a mask that sleeps in the mouth.
  const shut=new MoverRuntime(plan);for(const q of shut.gates.filter(q=>q.gate.colour==='black')){const {x,z,out}=q.gate,me:Body={x:x-out[0]*1.5,z:z-out[1]*1.5,vx:out[0]*3.4,vz:out[1]*3.4,visitor:true},it:Body={x:x-out[0]*.9,z:z-out[1]*.9,vx:0,vz:0,visitor:false,still:true};for(let t=0;t<.6;t+=dt)shut.step(dt,dt,[me,it],{...night,tolls:0,finale:false,chased:true,warning:false});assert.equal(q.pair.p,1,q.gate.id);}
 }
 assert.ok(steps>=18000);
});
