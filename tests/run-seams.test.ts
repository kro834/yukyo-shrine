import test from 'node:test';
import assert from 'node:assert/strict';
import {ATTENTION} from '../app/attention.ts';
import {TEMPO} from '../app/encounter-director.ts';
import {RITE_CALL} from '../app/enemy-traits.ts';
import type {Position} from '../app/movement.ts';
import type {PactId} from '../app/pacts.ts';
import type {PlayMode} from '../app/play-mode.ts';
import type {Enemies,Enemy} from '../app/shrine-gameplay.ts';
import type {WorldCue} from '../app/world-cues.ts';
import {raisedRun} from './raised-run.ts';

// Where two parts of a run meet: each part has tests of its own, and here is seen that the run really passes on what they
// decide. The masks stand still unless a test moves them.
const DT=.05,EYE=1.68,apart=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z);
const run=raisedRun('shrine',5),{w,camera,enemies,place}=run,altar=w.altarPosition;
type Heard=NonNullable<Parameters<Enemies['hear']>[2]>;
let caught=false;enemies.update=()=>caught;
const stand=(p:Position)=>{camera.position.set(p.x,EYE,p.z);},step=(n=1)=>{const cues:WorldCue[]=[];for(let i=0;i<n;i++){w.step(DT);cues.push(...w.drainCues());}return cues;};
const begin=(mode:PlayMode)=>{for(const b of place.beads){b.collected=b.offered=b.dropped=false;b.position={x:b.home.x,z:b.home.z};b.floor=b.home.floor;}place.goal.reset();caught=false;w.setMode(mode);camera.rotation.set(0,0,0);stand({x:altar.x,z:altar.z-2});step();};
const capture=()=>{caught=true;try{step();}finally{caught=false;}};
const offer=()=>{stand({x:altar.x,z:altar.z-2});camera.rotation.y=Math.PI;assert.equal(w.press(),'offer');camera.rotation.y=0;};
const bind=(color:'blue'|'red',id:PactId)=>{for(const b of place.beads.filter(b=>b.color===color&&b.floor===0).slice(0,color==='blue'?2:1)){stand(b.position);step();}offer();w.pact().answer(id);assert.ok(w.pactStatus().some(p=>p.id===id));};
const put=(e:Enemy,p:Position)=>{e.position={x:p.x,z:p.z};e.floor=e.destinationFloor=0;};
const {gold}=Object.fromEntries(place.beads.map(b=>[b.color,b]));
const finale=(mode:PlayMode)=>{begin(mode);stand(gold.position);step();assert.equal(w.press(),'gold');step();assert.ok(w.finale);const boss=enemies.actors[0];boss.wakeIn=0;return boss;};

test('with each of the three breaths the last pursuer kneels in the ring, and the ring holds until the visitor is through',()=>{
 const boss=finale('normal');offer();assert.ok(w.riteStatus());
 let kneels=0;const told:{count:number;knelt:boolean}[]=[];put(boss,{x:altar.x+3,z:altar.z-3});
 for(let i=0;i<20*20&&w.riteStatus();i++){for(const c of step())if(c.kind==='breath')told.push({count:c.count,knelt:c.knelt});assert.equal(enemies.ring?.call,w.riteStatus()?RITE_CALL:1);if(boss.brain.stunRemaining>0){assert.ok(Math.abs(boss.brain.stunRemaining-1.2)<.06);kneels++;boss.brain.stunRemaining=0;boss.brain.mode='patrol';}}
 assert.equal(w.riteStatus(),null);assert.deepEqual(told,[{count:1,knelt:true},{count:2,knelt:true}]);assert.equal(kneels,3,'the third covers the opening gate');
 step(40);assert.equal(w.completed,false);assert.ok(enemies.ring,'still slow while the gate stands open');
});
test('a pursuer outside the ring does not kneel, and one that a flash holds for longer is not let go early',()=>{
 for(const held of [false,true]){
  const boss=finale('normal');offer();
  put(boss,held?{x:altar.x+3,z:altar.z-3}:{x:altar.x+30,z:altar.z});if(held)boss.brain.stun(4);
  let told:WorldCue[]=[];for(let i=0;i<20*20&&w.riteStatus()&&!told.length;i++)told=step().filter(c=>c.kind==='breath');
  assert.equal(told.length,1);assert.equal(boss.brain.stunRemaining,held?4:0);
 }
});
test('nobody follows a noise at dusk and while a capture is still fresh, and as many as before once it is not',()=>{
 begin('normal');const budgets:(number|undefined)[]=[],hear=enemies.hear;enemies.hear=function(this:Enemies,_p:Position,_f:number,o:Heard={}){if(o.cause==='steps')budgets.push(o.budget);return 0;} as Enemies['hear'];
 const sprint=(seconds:number)=>{budgets.length=0;const from={...camera.position};for(let i=0;i<seconds/DT;i++){stand(from);const p=w.travel({x:i%40<20?7:-7,z:0},0,true,DT);camera.position.set(p.x,p.y,p.z);step();}assert.ok(budgets.length>0,'running is heard');return [...new Set(budgets)];};
 try{
  const {first,resting}=TEMPO.normal;assert.deepEqual(sprint(4),[resting]);step(Math.ceil(first/DT));assert.deepEqual(sprint(4),[ATTENTION.normal]);capture();assert.deepEqual(sprint(4),[resting]);
  step(20*70);assert.deepEqual(sprint(4),[ATTENTION.normal]);
 }finally{enemies.hear=hear;}
});
test('captures in quick succession earn more calm each time, but not in a nightmare',()=>{
 for(const [mode,least] of [['normal',74],['nightmare',0]] as const){
  begin(mode);let calm=0;for(let i=0;i<5;i++){capture();calm=w.nightStatus().warningIn;step(20);}
  if(least)assert.ok(calm>=least&&calm<=76,'calm after the fifth: '+calm);else assert.ok(calm<=26,'calm after the fifth: '+calm);
 }
});
test('the nearest mask is sent to the fallen bundle, but never the one that keeps the gold; without a bundle nobody is',()=>{
 begin('normal');const sent:Enemy[]=[],attend=enemies.attend;enemies.attend=function(this:Enemies,e:Enemy,...rest:unknown[]){sent.push(e);return (attend as (...a:unknown[])=>void).call(this,e,...rest);} as Enemies['attend'];
 try{
  capture();assert.equal(sent.length,0);
  const bead=place.beads.find(b=>b.color==='blue'&&b.floor===0)!,awake=enemies.actors.filter(e=>!e.dormant&&e.homeFloor===0&&e!==place.pursuer),other=awake.sort((a,b)=>apart(a.home,bead.position)-apart(b.home,bead.position))[0];
  // After a capture everybody stands at home: the keeper of the gold gets one next to the bundle.
  const home={...place.pursuer.home},second={...other.home};Object.assign(place.pursuer.home,{x:bead.position.x+2,z:bead.position.z});Object.assign(other.home,{x:bead.position.x+9,z:bead.position.z});
  try{stand(bead.position);step();capture();}finally{Object.assign(place.pursuer.home,home);Object.assign(other.home,second);}
  assert.equal(w.captureReport().dropped,1);assert.deepEqual(sent.map(e=>e.id),[other.id]);
 }finally{enemies.attend=attend;}
});
test('what a capture takes is told: tools or a mirror, or nothing at all',()=>{
 begin('nightmare');assert.deepEqual([w.abilities().bell,w.abilities().ward,w.abilities().mirror.count],[0,0,0]);
 capture();assert.equal(w.captureReport().items,false);
 stand(place.mirrorPickups.find(m=>m.floor===0)!.position);step();assert.equal(w.abilities().mirror.count,1);
 capture();assert.equal(w.captureReport().items,true);assert.equal(w.abilities().mirror.count,0);
});
test('an escape gives the bell a rest',()=>{
 begin('normal');stand([...enemies.nodes.values()][0]);
 for(let i=0;i<20*400&&w.nightStatus().warningIn>6;i++)step();assert.ok(w.nightStatus().warningIn<=6);
 const e=enemies.actors.find(e=>!e.dormant&&e!==place.pursuer)!;put(e,{x:camera.position.x+3,z:camera.position.z});e.brain.mode='chase';step(40);assert.equal(w.known().state,'chase');
 put(e,{x:camera.position.x+90,z:camera.position.z});e.brain.mode='patrol';let longest=0;for(let i=0;i<20*12;i++){step();longest=Math.max(longest,w.nightStatus().warningIn);}
 assert.ok(longest>20,'the bell waits '+longest.toFixed(1)+' s');
});
test('閂: whoever is shut out needs four and a half seconds instead of less than one',()=>{
 const wait=():number=>{
  stand({x:altar.x,z:altar.z-2});const e=enemies.actors.find(e=>!e.dormant)!;
  for(const d of place.doors.states){
   if((d.spec.floor??0)!==0||apart(d.spec,altar)<20)continue;
   for(const s of place.doors.states)s.open=false;step(12);
   for(const side of [1,-1]){
    const at=d.spec.alongX?{x:d.spec.x,z:d.spec.z+side*1.2}:{x:d.spec.x+side*1.2,z:d.spec.z};put(e,at);e.facing=Math.atan2(d.spec.x-at.x,d.spec.z-at.z);e.brain.mode='chase';e.doorWait=0;
    for(let i=1;i<=20*6;i++){step();if(d.open){e.brain.mode='patrol';return i*DT;}}
   }
  }
  return NaN;
 };
 begin('normal');const plain=wait();assert.ok(plain>.7&&plain<1,'without a pact: '+plain);
 begin('normal');bind('blue','bolt');const barred=wait();assert.ok(barred>4.4&&barred<4.7,'with it: '+barred);
});
test('札の結界: a burnt ward is back in the hand after half a minute',()=>{
 begin('normal');bind('red','net');step(20);const e=enemies.actors.find(e=>!e.dormant)!,spot=place.beads.find(b=>b.color==='blue'&&b.floor===0)!.position;stand(spot);step();
 const had=w.abilities().ward;assert.equal(w.useItem('ward'),'placed');assert.equal(w.abilities().ward,had-1);step(20*2);
 put(e,spot);e.brain.mode='patrol';step(2);assert.equal(e.brain.mode,'stunned','a walking mask is bound as well');assert.equal(w.itemStatus().placed,0);put(e,{x:spot.x+80,z:spot.z});
 step(20*28);assert.equal(w.abilities().ward,had-1);step(20*3);assert.equal(w.abilities().ward,had);
});
test('a flame goes out again under the hand of whoever is hunted',()=>{
 for(const hunted of [false,true]){
  begin('normal');const {sites,lanterns}=place.search,site=sites[0],e=enemies.actors.find(e=>!e.dormant&&e!==place.pursuer)!;for(const m of enemies.actors)put(m,{x:900,z:900});
  stand(site.position);camera.rotation.y=Math.atan2(site.position.x-site.corner.x,site.position.z-site.corner.z);step();
  assert.equal(w.press(),'lantern');step(10);if(hunted)e.brain.mode='chase';step(20*4);assert.equal(lanterns.states[0],hunted?'unlit':'lit');
 }
});
test('a hunt that has caught its visitor calls nobody to its spot any more',()=>{
 begin('normal');for(let i=0;i<20*600&&w.nightStatus().state!=='hunt';i++)step();assert.equal(w.nightStatus().state,'hunt');assert.ok(w.marks().toll,'the spot is shown');
 capture();assert.equal(w.nightStatus().state,'hunt');assert.equal(w.marks().toll,null);
});
