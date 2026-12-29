import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {CircusRuntime} from '../app/circus-runtime.ts';
import {MirrorInventory} from '../app/mirror-inventory.ts';
import {MINE_SPEED} from '../app/mountain-plan.ts';
import {RADIUS,SPRINT_SPEED,WALK_SPEED,type Position} from '../app/movement.ts';
import type {PlayMode} from '../app/play-mode.ts';
import {pointHits,segmentHits} from '../app/spatial.ts';
import type {StageId} from '../app/stage-profile.ts';
import type {Placed} from '../app/structures/types.ts';
import {FAR,UNSEEN} from '../app/structures/runtime.ts';
import type {WorldCue} from '../app/world-cues.ts';
import {createRules} from '../app/world-rules.ts';
import {raisedPlace} from './raised-place.ts';

// The first court and the room for somebody four times as tall, walked by the real rules of whole worlds. Only the picture is
// left out: who stands where, what gives way, who sees whom and what the bells do is what the visitor will meet.
const DT=.05,EYE=1.68,WAKE={x:0,z:14};
const apart=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z);
/** One world and somebody in it who can do nothing but what the keys can do. */
function night(stage:StageId,seed:number){
 const place=raisedPlace(stage,seed),{circusPlan,enemies,mirrorPickups,layout}=place,camera=new THREE.PerspectiveCamera(),torch={visible:true};camera.rotation.order='YXZ';
 const circus=circusPlan&&new CircusRuntime(circusPlan,stage==='mountain'?{maxSpeed:MINE_SPEED,acceleration:8,braking:10}:undefined);
 const {surface:w,works}=createRules({...place,camera,mirrors:new MirrorInventory(mirrorPickups),torch,circus});
 const lamps=new Map<number,number>();place.signals.lamp=(id,share)=>{lamps.set(id,share);};
 const lift=(p:Position)=>layout.raised(p.x,p.z)??0,cues:WorldCue[]=[],here=camera.position;let caught=0;
 const step=()=>{const hit=w.step(DT);if(hit)caught++;cues.push(...w.drainCues());return hit;};
 const stand=(p:Position)=>{here.set(p.x,EYE,p.z);};
 const calm=()=>{for(const e of enemies.actors){e.position={...e.home};e.floor=e.destinationFloor=e.homeFloor;e.brain.mode='patrol';e.brain.lastSeen=null;e.alert=0;}};
 const begin=(mode:PlayMode,first=false)=>{w.setView({firstNight:first,textScale:1,lessMotion:false,softFlash:false});w.setMode(mode);w.drainCues();cues.length=0;camera.rotation.set(0,0,0);stand(WAKE);};
 /** Straight at a point by the legs alone, as far as they carry: what a visitor does who sees where he wants to go. */
 const go=(to:Position,running=false)=>{
  let height=lift(here),still=0,steps=0;
  for(;steps<900&&apart(here,to)>.12;steps++){
   const d=apart(here,to),dx=(to.x-here.x)/d,dz=(to.z-here.z)/d,yaw=Math.atan2(-dx,-dz),was={x:here.x,z:here.z};camera.rotation.y=yaw;
   const pace=Math.min(running?SPRINT_SPEED:WALK_SPEED,d/DT),p=stage==='ultrareal'?w.move(0,-1,yaw,running,DT):w.travel({x:0,z:-pace},yaw,running,DT);here.set(p.x,p.y,p.z);
   if(step())return {arrived:false,steps};
   const h=lift(here),far=apart(here,was);assert.ok(Math.abs(h-height)<=.05+far*.75,`${stage} ${seed}: the floor jumps by ${(h-height).toFixed(2)} m at ${here.x.toFixed(1)}, ${here.z.toFixed(1)}`);height=h;
   assert.ok(!pointHits(w.obstacles,here.x,here.z,RADIUS-.02),`${stage} ${seed}: inside something at ${here.x.toFixed(2)}, ${here.z.toFixed(2)}`);
   still=far<.004?still+1:0;if(still===4&&w.focus()?.kind==='door')w.press();if(still>40)break;
  }
  return {arrived:apart(here,to)<=.15,steps};
 };
 /** Whether a body gets from here to there in a straight line. */
 const free=(to:Position)=>{const d=apart(here,to)||1,x=-(to.z-here.z)/d*(RADIUS-.04),z=(to.x-here.x)/d*(RADIUS-.04);return [-1,0,1].every(s=>!segmentHits(w.obstacles,here.x+x*s,here.z+z*s,to.x+x*s,to.z+z*s));};
 /** The same by the graph of the house, round corners and through doors. What turns out to be closed is tried another way. */
 const find=(to:Position,running=false)=>{
  const way=enemies.pathsTo(to,0),refused=new Map<Position,number>();
  for(let n=0;n<160&&apart(here,to)>.2;n++){
   let next=to,least=free(to)&&!refused.has(to)?0:Infinity;
   if(least)for(const q of enemies.nodesNear(here,0,6.5)){const d=way(q)+apart(here,q)*.9+(refused.get(q)??0)+(free(q)?0:12);if(d<least&&apart(q,here)>.4){least=d;next=q;}}
   if(least===Infinity)return false;
   if(!go(next,running).arrived){if(refused.size>40)return false;refused.set(next,(refused.get(next)??0)+30);}
  }
  return apart(here,to)<=.2;
 };
 return {find,stage,seed,place,layout,enemies,w,works,camera,torch,here,lamps,cues,step,stand,calm,begin,go,get caught(){return caught;}};
}
type Night=ReturnType<typeof night>;
const middle=([x,z]:readonly [number,number])=>({x:x*4,z:z*4});
const by=(n:Night,p:Position)=>`${n.stage} ${n.seed}, from ${p.x.toFixed(1)}, ${p.z.toFixed(1)} to${n.w.crouching?' bent':''}${n.w.riding?' riding':''} ${n.here.x.toFixed(1)}, ${n.here.z.toFixed(1)}`;
/** In at every mouth and out at every other, straight on where the plan allows it, and back again. */
function through(n:Night,court:Placed,label:string,running=false,all=false){
 const from=court.mouths[0],across=court.mouths.filter(m=>m.to!==from.to);let ways=0;
 for(const a of [from,...court.mouths.filter(m=>m!==from&&m.to===from.to)])for(const b of across){
  if(court.mouths.length>2&&(a.cell[0]!==b.cell[0]&&(b!==across[0]||!all)||!all&&a.cell[0]%2))continue;
  for(const [p,q] of [[a,b],[b,a]]){const start=middle(p.lane);n.stand(start);n.step();assert.ok(n.find(middle(q.lane),running),`${label}: ${by(n,start)}`);ways++;}
 }
 return ways;
}
/** Whoever hunts from here on does so by the real rules; until then nobody does. */
function still(n:Night){const {enemies}=n,update=enemies.update;enemies.update=()=>false;return ()=>{enemies.update=update;};}
/** One waking mask on the lane before a mouth, and it has seen the visitor. */
function hunt(n:Night,at:Position){
 const e=n.enemies.actors.find(e=>!e.dormant&&!e.leash&&e.homeFloor===0)!;e.position={x:at.x,z:at.z};e.floor=e.destinationFloor=e.lastSeenFloor=0;e.facing=Math.atan2(n.here.x-at.x,n.here.z-at.z);e.brain.mode='chase';e.brain.lastSeen={x:n.here.x,z:n.here.z};return e;
}
function caughtWithin(n:Night,seconds:number){for(let i=0;i<seconds/DT;i++)if(n.step())return i*DT;return Infinity;}
/** The bells of a night, far from the place and unseen, as the rules want it. */
function toll(n:Night,p:Placed,count:1|2|3){
 const back={x:n.here.x,z:n.here.z},far=n.enemies.patrolTargets.find(s=>s.floor===0&&p.cells.every(c=>Math.hypot(c.x*4-s.point.x,c.z*4-s.point.z)>FAR+12))!;
 n.stand(far.point);n.works.toll(count);assert.equal(n.works.snapshot().tolls,count);for(let i=0;i<(UNSEEN+1)/DT;i++)n.step();n.stand(back);n.step();
}
const WORLDS:readonly (readonly [StageId,number])[]=(process.env.WORLDS?.split(',').map(w=>w.split(':')) as [StageId,number][]|undefined)?.map(([s,k])=>[s,+k] as const)??[['shrine',3],['parallel',7],['orchestra',7]];
for(const [stage,seed] of WORLDS)test(`${stage} ${seed}: a night begins in the court, and nobody is lost in it or in the great room`,t=>{
 const n=night(stage,seed),{w,works,here,layout,lamps}=n,{placed}=layout.structures,court=placed.find(p=>p.kind==='court'),grand=placed.find(p=>p.kind==='grand'),index=(p:Placed)=>placed.indexOf(p);let said='';
 n.begin('normal',true);
 if(court){
  const wake=still(n);
  // ---- the first twenty metres, in the first night, the second and the third ----
  assert.ok(n.go({x:0,z:court.centre.z+court.plan.rows.length*2+2}).arrived,'from the bed to the edge');
  let ways=through(n,court,'at dusk',false,true);for(const count of [1,2,3] as const){toll(n,court,count);ways+=through(n,court,'after bell '+count,count===2);}
  w.toggleCrouch();ways+=through(n,court,'crouched');w.toggleCrouch();n.step();
  n.begin('normal');assert.deepEqual(works.snapshot().states.map(s=>s),placed.map(()=>0),'a new night finds everything as it was');
  // ---- time stands still over the water ----
  const mid=middle([court.cells.find(c=>c.floor&&c.x===0&&c.z===-1)!.x,-1]);n.stand(mid);n.step();assert.equal(w.stopTime(),true);assert.ok(n.go({x:0,z:-8}).arrived);assert.ok(n.go({x:0,z:4}).arrived);for(let i=0;i<20*20&&w.timeStopped;i++)n.step();assert.equal(w.timeStopped,false);assert.ok(n.go(mid).arrived,'time goes on under one who stands there');
  // ---- the cord ----
  if(stage==='parallel')for(const mode of ['normal','gallery'] as const){
   n.begin(mode);const cord=court.point(1.3,.6+(court.plan.rows.length===4?2:0)),ids=[...n.place.house.namedLamps].filter(([k])=>k.startsWith('hang-')&&k!=='hang-last').flatMap(([,v])=>v);assert.ok(ids.length>=6);
   n.stand({x:cord.x+.8,z:cord.z});n.step();assert.equal(works.prompt(),'紐を引く');assert.notEqual(w.press(),'nothing');n.step();assert.ok(ids.every(i=>lamps.get(i)===0),'the court is dark');
   for(let i=0;i<12;i++)n.step();assert.notEqual(w.press(),'nothing');n.step();assert.ok(ids.every(i=>lamps.get(i)===1),'and lit again');
  }
  n.begin('gallery');through(n,court,'in the gallery');wake();
  // ---- hunted ----
  for(const mode of ['normal','nightmare'] as const)for(const m of court.mouths.length>2?[court.mouths[0],court.mouths.at(-1)!]:court.mouths){
   n.begin(mode);n.calm();n.stand(mid);n.step();const spot=middle(m.lane);let took=Infinity;
   for(let k=0;k<4&&took===Infinity;k++){n.stand(mid);hunt(n,spot);took=caughtWithin(n,8);}
   assert.ok(took<Infinity,`${mode}: whoever stands still in the middle of the court is caught from ${spot.x}, ${spot.z}`);said+=` ${took.toFixed(1)}`;assert.equal(w.riding,false);n.step();
  }
  t.diagnostic(`${court.name}: ${ways} ways, caught after${said} s`);
 }
 if(grand){
  const wake=still(n),room=grand.cells.map(c=>({x:c.x*4,z:c.z*4})),doors=n.place.doors.states.map(d=>d.spec).filter(d=>(d.floor??0)<1&&room.some(r=>Math.abs(r.x-d.x)<=2.1&&Math.abs(r.z-d.z)<=2.1));
  n.begin('normal');n.stand(grand.point(-4,2));n.step();
  const round=(label:string)=>{for(const r of room)assert.ok(n.find(r),`${label}: ${by(n,here)} on the way to ${r.x}, ${r.z}`);};
  round('at dusk');
  // Under the quilt: crouched one is as good as gone, and one cannot stand up in there.
  const den=grand.point(2.1,.2),out=grand.point(4,.2);n.stand(out);n.step();w.toggleCrouch();n.step();assert.ok(n.go(den).arrived,'into the hollow');assert.ok(works.zone('low',here)>0);w.toggleCrouch();for(let i=0;i<20;i++)n.step();assert.equal(w.crouching,true,'no room to stand');
  assert.ok(n.go(out).arrived,'and out again');for(let i=0;i<20;i++)n.step();if(w.crouching)w.toggleCrouch();n.step();
  toll(n,grand,1);round('with the black door');toll(n,grand,2);assert.equal(works.snapshot().states[index(grand)],1);round('tucked in');toll(n,grand,3);round('after the last bell');
  n.begin('gallery');n.stand(grand.point(-4,2));n.step();round('in the gallery');wake();
  // The way out is the way of every other room.
  n.begin('normal');const quiet=still(n);n.stand(grand.point(-4,2));n.step();const lanes=n.enemies.nodesNear(grand.centre,0,16).filter(q=>!room.some(r=>apart(r,q)<3)&&apart(q,grand.centre)>8);let left=0;for(const q of lanes.slice(0,6)){n.stand(grand.point(-4,2));n.step();if(n.find(q))left++;}assert.ok(left>=Math.min(4,lanes.length),`only ${left} of ${lanes.length} ways out`);quiet();
  n.begin('normal');n.calm();n.stand(grand.point(-4,2));n.step();hunt(n,grand.point(-4,-6));const took=caughtWithin(n,8);assert.ok(took<Infinity,'whoever stands in the great room is caught');
  t.diagnostic(`${grand.name}: ${doors.length} doors, ${left} ways out, caught after ${took.toFixed(1)} s`);
 }
});

test('the last hour: the pursuer comes over the water of the first court as well',()=>{
 // A house of its own, as the page raises one for every game.
 const n=night('shrine',3),{w}=n,court=n.place.layout.structures.placed.find(p=>p.kind==='court')!;
 n.begin('normal');const gold={...n.place.beads.find(b=>b.color==='gold')!.position};n.stand(gold);n.step();assert.equal(w.press(),'gold');n.step();assert.ok(w.finale);
 for(let k=0;w.omenRemaining()>0&&k<900;k++){n.stand(gold);n.step();}
 const boss=n.enemies.actors[0],mid={x:0,z:-4};boss.wakeIn=0;boss.position=middle(court.mouths[0].lane);boss.floor=0;n.stand(mid);let took=Infinity;for(let k=0;k<4&&took===Infinity;k++){n.stand(mid);took=caughtWithin(n,8);}
 assert.ok(took<Infinity,'the last pursuer reaches the middle of the court');
});

test('the revolving door of the hotel lets everybody out again, with a mask beside it as well',t=>{
 const n=night('ultrareal',7),{w,works,here,layout}=n,{placed}=layout.structures,door=placed[0],floor=new Set(door.cells.filter(c=>c.floor).map(c=>c.x+','+c.z)),pin=door.cells.find(c=>[[1,0],[-1,0],[0,1],[0,-1]].every(([x,z])=>floor.has(c.x+x+','+(c.z+z))))!,mid=middle([pin.x,pin.z]);
 assert.equal(door.name,'回転扉');const quiet=still(n);n.begin('normal');let turns=0;
 const slot=()=>works.snapshot().states[0]===0?{x:0,z:1}:{x:1,z:0};
 for(let k=0;k<4;k++){
  const s=slot();n.stand({x:mid.x+s.x*3.2,z:mid.z+s.z*3.2});n.step();assert.ok(n.go(mid).arrived,`into the door, turn ${k}`);
  // Two of them wait beside it: it does not move, and one walks out as one came.
  const [a,b]=n.enemies.actors.filter(e=>e.homeFloor===0&&!e.leash),homes=[a,b].map(e=>({...e.position}));a.position={x:mid.x+1.4,z:mid.z+1.4};b.position={x:mid.x-1.4,z:mid.z-1.4};a.floor=b.floor=0;n.step();
  assert.equal(works.prompt(),'','not with a mask against it');assert.equal(works.snapshot().states[0],k%2);let steps=n.go({x:mid.x+s.x*3.2,z:mid.z+s.z*3.2}).steps;assert.ok(apart(here,mid)>3,'out by the way one came');steps+=n.go(mid).steps;assert.ok(steps*DT<30);
  [a,b].forEach((e,i)=>{e.position=homes[i];});n.step();
  // It may rest up to half a minute before it lets itself be turned again.
  let wait=0;while(works.prompt()===''&&wait<30/DT){n.step();wait++;}assert.ok(wait*DT<30,`held for ${(wait*DT).toFixed(1)} s`);
  assert.notEqual(w.press(),'nothing');let ride=0;do{const p=w.move(0,0,n.camera.rotation.y,false,DT);here.set(p.x,p.y,p.z);n.step();ride++;}while(works.snapshot().states[0]===2&&ride<200);
  assert.ok(ride*DT<8,`a turn of ${ride*DT} s`);assert.ok(!pointHits(w.obstacles,here.x,here.z,RADIUS-.02),'not in the timber');const o=slot();assert.notEqual(o.x,s.x,'it opens to the other side');
  assert.ok(n.go({x:mid.x+o.x*3.2,z:mid.z+o.z*3.2}).arrived,'and out at the other side');turns++;
 }
 // Who comes from the closed side stands before the drum, not in it, and turns round.
 const side=mid.x+8;n.stand({x:side,z:mid.z});n.step();n.go(mid);assert.ok(here.x-mid.x>.9,'the drum is closed on this side');assert.ok(n.go({x:side,z:mid.z}).arrived,'and back');
 quiet();t.diagnostic(`${turns} quarter turns`);
});
