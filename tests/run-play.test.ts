import test from 'node:test';
import assert from 'node:assert/strict';
import type {Enemies} from '../app/shrine-gameplay.ts';
import {RADIUS,SPRINT_SPEED,WALK_SPEED,type Position} from '../app/movement.ts';
import type {PlayMode} from '../app/play-mode.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {pointHits,segmentHits} from '../app/spatial.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import {floorBand} from '../app/vertical-layout.ts';
import type {WorldCue} from '../app/world-cues.ts';
import {raisedRun,type RaisedRun} from './raised-run.ts';

// Whole runs through the assembled rules, on every stage and in every mode: somebody walks, runs, hides, throws, is caught,
// offers, holds the ring and leaves. Only the picture is left out. After every single step the world has to make sense.
const DT=.05,EYE=1.68;
type World=RaisedRun['w'];
const apart=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z);

/** Every number a status may answer with, however deep, is a number. Infinity says "never" and is allowed. */
function sound(value:unknown,path:string):void{
 if(typeof value==='number')assert.ok(!Number.isNaN(value),path+' is NaN');
 else if(value&&typeof value==='object')for(const [k,v] of Object.entries(value))sound(v,path+'.'+k);
}
const ANSWERS=['collection','place','objective','focus','known','noticeLevel','nightStatus','abilities','staminaStatus','marks','riteStatus','pactStatus','enemyDirections','captureReport','hintFacts','runStatus','soundState'] as const;

/** One visitor. It finds the way over the masks' own graph, opens what stands before it, and otherwise does what comes to its mind. */
function visitor({w,camera,torch,enemies,stops}:RaisedRun,seed:number){
 const random=seededRandom(seed),cues:WorldCue[]=[],seen=new Map<string,number>(),spent:number[]=[];
 let way:(p:Position)=>number=()=>Infinity,goal:Position|null=null,stuck=0,caught=0,free=true;
 const here=()=>camera.position,count=(k:string)=>seen.get(k)??0;
 const stand=(p:Position)=>{camera.position.set(p.x,EYE,p.z);free=!pointHits(w.obstacles,p.x,p.z,RADIUS-.02);};
 const aim=(p:Position)=>{goal=p;way=enemies.pathsTo(p,0);stuck=0;};
 const wander=()=>{const ground=stops.filter(s=>s.floor===0);for(let i=0;i<20;i++){const s=ground[Math.floor(random()*ground.length)];aim(s.point);if(way(here())<140)return;}};
 /** Where to set the foot next: the neighbour from which it is least far. */
 const next=():Position=>{
  const p=here();if(!goal||apart(p,goal)<5)return goal??p;
  let best=goal,least=Infinity;for(const n of enemies.nodesNear(p,0,6.5)){const d=way(n)+apart(p,n)*.9;if(d<least&&apart(n,p)>.4){least=d;best=n;}}
  return best;
 };
 const check=(cost:number)=>{
  const p=here(),c=w.collection(),a=w.abilities(),report=w.captureReport();
  assert.ok(Number.isFinite(p.x+p.y+p.z+camera.rotation.y),'the visitor is somewhere');
  if(!w.riding&&free)assert.ok(!pointHits(w.obstacles,p.x,p.z,RADIUS-.02),`inside a wall at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`);
  for(const n of [c.blue,c.red,c.gold,c.blueOffered,c.redOffered,c.dropped,a.bell,a.ward,a.mirror.count,a.mirror.active,a.burst.left,a.stop.left,a.stop.active,report.dropped,report.scattered,w.omenRemaining(),w.burstCooldown])assert.ok(n>=0,'a counter below zero');
  const n=w.nightStatus(),run=w.runStatus(),level=w.noticeLevel();
  assert.ok(n.fraction>=0&&n.fraction<=1);assert.ok(run.pressure>=0&&run.pressure<=1);assert.ok(level>=0&&level<=1);assert.ok(w.staminaStatus().value>=0&&w.staminaStatus().value<=1);
  const batch=w.drainCues();assert.ok(batch.length<=24,batch.length+' cues in one step');for(const cue of batch){cues.push(cue);seen.set(cue.kind,count(cue.kind)+1);}
  spent.push(cost);
 };
 const step=()=>{const before=process.cpuUsage(),hit=w.step(DT),used=process.cpuUsage(before);if(hit){caught++;free=true;goal=null;}check((used.user+used.system)/1000);if(spent.length%40===0)for(const k of ANSWERS)sound(w[k](),k);return hit;};
 const walk=(running:boolean)=>{
  const p=here(),to=next(),dx=to.x-p.x,dz=to.z-p.z,d=Math.hypot(dx,dz);
  if(goal&&apart(p,goal)<1.2)goal=null;
  if(d>.05){const yaw=Math.atan2(-dx,-dz),turn=Math.atan2(Math.sin(yaw-camera.rotation.y),Math.cos(yaw-camera.rotation.y));camera.rotation.y+=turn*.45;}
  const pace=Math.min(running&&w.canRun()?SPRINT_SPEED:WALK_SPEED,d/DT),yaw=camera.rotation.y,sx=dx/(d||1)*pace,sz=dz/(d||1)*pace;
  // Seen from the view: x to the right, z back. The guests of the hotel stroll and have hinged doors that answer the key alone.
  const v={x:sx*Math.cos(yaw)-sz*Math.sin(yaw),z:sx*Math.sin(yaw)+sz*Math.cos(yaw)},moved=w.stage==='ultrareal'?w.move(v.x/pace||0,v.z/pace||0,yaw,running,DT):w.travel(v,yaw,running,DT),gone=apart(moved,p);
  camera.position.set(moved.x,moved.y,moved.z);stuck=gone<pace*DT*.1&&pace>.5?stuck+1:0;
  if(stuck===4||w.focus()?.kind==='door'&&stuck>1)w.press();
  if(stuck>30)goal=null;
  return step();
 };
 return {
  random,cues,spent,count,here,stand,aim,step,walk,get caught(){return caught;},get goal(){return goal;},
  /** So many seconds of whatever comes to mind. */
  roam(seconds:number){
   for(let i=0;i<seconds/DT;i++){
    if(!goal)wander();
    const chased=w.known().state==='chase',whim=random();
    if(whim<.006)w.toggleCrouch();else if(whim<.012)torch.visible=!torch.visible;else if(whim<.016)w.useItem();else if(whim<.018)w.useItem('bell');else if(whim<.02)w.useItem('ward');
    else if(whim<.0215)w.stopTime();else if(whim<.023)w.useMirror();else if(whim<.027)w.press();else if(whim<.031)w.hold(whim<.029);
    if(chased&&random()<.03)w.burst();
    const {ask}=w.pact();if(ask&&random()<.05)w.pact().answer(random()<.3?null:ask.cards[random()<.5?0:1].id);
    walk(chased||i%500<140);
   }
  },
 };
}

/** The nearest waking mask steps out in front of the visitor, with nothing between them, and has seen them. Not the one that
 * keeps the gold: this far from its post it would turn round. Out of a nook where nobody can step out, the visitor comes first. */
function ambush({w,enemies}:RaisedRun,v:ReturnType<typeof visitor>){
 const floor=floorBand(w.soundState().elevation),from=(p:Position)=>(a:Position,b:Position)=>apart(a,p)-apart(b,p),spotFor=(p:Position)=>enemies.nodesNear(p,floor,14).filter(n=>apart(n,p)>2.5&&!segmentHits(w.obstacles,n.x,n.z,p.x,p.z)).sort(from(p))[0];
 const here=v.here(),at=[here,...enemies.nodesNear(here,floor,14).sort(from(here))].find(spotFor)!,spot=spotFor(at)!;if(at!==here)v.stand(at);
 const e=enemies.actors.filter(e=>!e.dormant&&!e.leash).sort((a,b)=>from(at)(a.position,b.position))[0];e.position={x:spot.x,z:spot.z};e.facing=Math.atan2(at.x-spot.x,at.z-spot.z);
 e.floor=e.destinationFloor=e.lastSeenFloor=floor;e.brain.mode='chase';e.brain.lastSeen={x:at.x,z:at.z};
}
/** What may not be left over from the night before. */
function pristine(w:World,mode:PlayMode){
 const a=w.abilities(),report=w.captureReport();
 assert.equal(w.playMode,mode);assert.equal(w.riding,false);assert.equal(w.crouching,false);assert.equal(w.held,false);assert.equal(w.finale,null);assert.equal(w.omenRemaining(),0);assert.equal(w.timeStopped,false);
 assert.deepEqual([a.burst.left,a.stop.left,a.stop.active,a.mirror.active,a.mirror.count,a.bell,a.ward],[0,0,0,0,0,mode==='nightmare'?0:1,0]);
 assert.equal(w.known().state,'none');assert.equal(w.known().distance,null);assert.equal(w.noticeLevel(),0);assert.equal(w.pact().ask,null);assert.equal(w.pactStatus().length,0);
 assert.deepEqual([report.dropped,report.scattered],[0,0]);assert.equal(w.staminaStatus().value,1);assert.equal(w.riteStatus(),null);assert.equal(w.runStatus().state,'quiet');
 const n=w.nightStatus();assert.equal(n.fraction,0);assert.equal(n.state,'calm');
}
/** The hands are empty and the hunt is over; what lies on the altar stays there. */
function afterCapture(w:World,enemies:Enemies,offered:number){
 const c=w.collection();assert.deepEqual([c.blue,c.red,c.gold],[0,0,0]);assert.equal(c.blueOffered+c.redOffered,offered);assert.equal(w.finale,null);assert.equal(w.timeStopped,false);assert.equal(w.crouching,false);
 assert.equal(w.known().state,'none');assert.equal(w.noticeLevel(),0);assert.ok(enemies.actors.every(e=>e.brain.mode!=='chase'),'nobody is still running');
}

const STAGE_IDS=Object.keys(STAGES) as StageId[],NIGHTS=['normal','hard','nightmare'] as const;
for(const [index,stage] of STAGE_IDS.entries())test(`${stage}: three nights and a walk through the gallery, step by step`,t=>{
 const run=raisedRun(stage,31+index),{w,camera,torch,enemies,stops}=run;
 const room=(id:string)=>stops.find(s=>s.id==='room:'+id)!,beads=(red:boolean)=>stops.filter(s=>s.floor===0&&s.id.startsWith('room:')&&(red?s.id.startsWith('room:red-'):!/^room:(red|gold)-/.test(s.id)));
 const v=visitor(run,97+index*13),altar=w.altarPosition,gate=w.goalPosition,front={x:altar.x,z:altar.z-2};
 const begin=(mode:PlayMode)=>{w.setView({firstNight:mode==='normal',textScale:1,lessMotion:false,softFlash:false});w.setMode(mode);pristine(w,mode);w.drainCues();};
 const last=NIGHTS[index%3];
 for(const mode of [...NIGHTS.filter(m=>m!==last),last] as const){
  begin(mode);v.roam(35);
  // Somebody comes round the corner; whoever does not get away wakes elsewhere with empty hands.
  const before=v.caught;while(w.timeStopped||w.riding)v.step();torch.visible=true;
  for(let i=0;i<4&&v.caught===before;i++){w.resetHands();ambush(run,v);for(let k=0;k<160;k++)if(v.step())break;}
  assert.ok(v.caught>before,`${mode}: a visitor who stands still before a mask is caught`);
  if(mode!=='nightmare')afterCapture(w,enemies,w.collection().blueOffered+w.collection().redOffered);
  v.roam(10);
 }
 // The last of the three goes to its end: the gold, the pursuer, the altar, the ring.
 w.setMode(last);w.drainCues();const gold=room('gold-yokocho');
 v.stand(gold.point);v.step();assert.equal(w.focus()?.kind,'gold');assert.equal(w.press(),'gold');v.step();assert.ok(w.finale,'the last bead wakes the last pursuer');
 v.stand(front);camera.rotation.y=Math.PI;v.step();const had=w.collection();assert.equal(w.press(),'offer');assert.ok(w.collection().unlocked,`unlocked by the gold, beside ${had.blueOffered} blue and ${had.redOffered} red`);
 let steps=0;for(;w.riteStatus()&&steps<4000;steps++){if(!w.pact().ask&&v.random()<.01)w.burst();if(v.step()){v.stand(front);camera.rotation.y=Math.PI;}else if(apart(v.here(),altar)>6){v.stand(front);camera.rotation.y=Math.PI;}}
 assert.equal(w.riteStatus(),null,`the rite ends, ${steps} steps`);assert.ok(v.count('breath')>=2,'two breaths were told of');
 // A walk without fear, then through the gate that stands open.
 begin('gallery');v.stand(beads(false)[0].point);v.roam(20);assert.equal(w.known().state,'none');assert.equal(w.runStatus().pressure,0);assert.equal(w.completed,false);
 w.setMode(last);for(let i=0;i<40;i++)v.step();v.stand({x:gate.x,z:gate.z-1.5});camera.rotation.y=Math.PI;
 for(let i=0;i<60&&!w.completed;i++){const p=w.travel({x:0,z:-WALK_SPEED},Math.PI,false,DT);camera.position.set(p.x,p.y,p.z);v.step();}
 assert.equal(w.completed,true,'the open gate lets the visitor through');assert.equal(v.count('clear'),1);assert.equal(w.step(DT),false);assert.equal(w.focus(),null);
 const costs=v.spent.slice(200).sort((a,b)=>a-b),at=(q:number)=>costs[Math.floor(q*costs.length)];
 t.diagnostic(`${stage}: ${v.spent.length} steps, ${v.caught} captures, ms of computing: median ${at(.5).toFixed(3)}, p95 ${at(.95).toFixed(3)}, p99 ${at(.99).toFixed(3)}, worst ${costs.at(-1)!.toFixed(1)} · ${[...new Set(v.cues.map(c=>c.kind))].map(k=>k+' '+v.count(k)).join(', ')}`);
 // A step has to fit many times into one picture, on a phone as well. A crowded machine adds outliers, never a slow median.
 assert.ok(at(.5)<1,`a step costs ${at(.5).toFixed(2)} ms`);
});
test('a clock that jumps, stops or has no value leaves the run whole',()=>{
 const {w,camera}=raisedRun('shrine',5),start={...w.nightStatus()};
 const forward=(dt:number)=>{const p=w.travel({x:0,z:-WALK_SPEED},0,true,dt),q=w.move(0,-1,0,true,dt);sound([p,q],'the body after '+dt);camera.position.set(p.x,p.y,p.z);};
 w.setMode('nightmare');w.setMode('normal');
 for(const dt of [NaN,-1,0,Infinity,1e9]){
  w.stopTime();w.burst();w.step(dt);forward(dt);w.step(DT);
  for(const k of ANSWERS)sound(w[k](),k+' after '+dt);
 }
 const {stop,burst}=w.abilities();assert.ok(stop.left>25&&burst.left>10,'nothing has been recharged for free');
 assert.equal(w.stopTime(),false,'time cannot be stopped twice');assert.ok(w.nightStatus().tolls===start.tolls&&w.nightStatus().fraction<.01,'a jump of the clock is not a night');
});
test('a new night on the same ground lays the same masks to sleep, also when the last one ended in a finale',()=>{
 const {w,camera,enemies,stops}=raisedRun('shrine',5),gold=stops.find(s=>s.id==='room:gold-yokocho')!.point;
 w.setMode('normal');const asleep=[...enemies.dormantIds];assert.ok(asleep.length>0);
 camera.position.set(gold.x,EYE,gold.z);w.step(DT);assert.equal(w.press(),'gold');w.step(DT);assert.ok(w.finale);
 w.setMode('normal');assert.equal(w.finale,null);assert.deepEqual([...enemies.dormantIds],asleep);assert.equal(w.nightStatus().sleeping,asleep.length);
});
test('the picture may only grow finer while nobody hunts, not even at the call of the bell',()=>{
 const {w,view,torch}=raisedRun('shrine',5);torch.visible=false;w.setMode('normal');w.step(DT);assert.equal(view.calm,true);
 let hunts=0;for(let i=0;i<20*600&&hunts<20;i++){w.step(DT);if(w.nightStatus().state==='hunt'){hunts++;assert.equal(view.calm,false);}}
 assert.ok(hunts>0,'the bell has sent somebody out');
});
