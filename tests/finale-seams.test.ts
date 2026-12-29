import test from 'node:test';
import assert from 'node:assert/strict';
import {dollWaking} from '../app/waking.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {pointHits} from '../app/spatial.ts';
import type {Position} from '../app/movement.ts';
import {raisedRun,type RaisedRun} from './raised-run.ts';
/** One last night after the other in one house, begun anywhere, with a capture at every awkward moment: whatever happens he comes to on
 * the way home, in the open, no farther from the altar, with his beads, and the same one is back. */
function lastNights(run:RaisedRun,seed:number,nights:number){
 const {place:{goal,beads},w,camera,enemies:es}=run,left=es.pathsTo(dollWaking(goal.altar),0),from=[...es.nodes.values()].filter(p=>left(p)<Infinity),roll=seededRandom(seed);let slowest=0;
 const put=(p:Position)=>{camera.position.set(p.x,1.68,p.z);w.travel({x:0,z:0},0,false,0);},apart=(p:Position)=>Math.hypot(p.x-camera.position.x,p.z-camera.position.z);
 // On its feet, but held: while it only rises the rite does not count.
 const steps=(seconds:number,holdsStill=false)=>{for(let t=0;t<seconds;t+=.05){if(holdsStill&&es.finalKind){const [boss]=es.actors;boss.wakeIn=0;boss.brain.stun(9);}w.step(.05);}};
 const hand=()=>{const {blue,red,gold,dropped,blueOffered,redOffered,goldOffered}=w.collection();return [blue,red,gold,dropped,blueOffered,redOffered,goldOffered];};
 const back=()=>{let t=0;while(!es.finalKind&&t<20){w.step(.05);t+=.05;}return t;};
 const seize=(why:string)=>{
  const held=hand(),before=left(camera.position),last=!!es.finalKind,own=es.update;es.update=()=>true;const t=performance.now();assert.equal(w.step(.05),true,why);slowest=Math.max(slowest,performance.now()-t);es.update=own;
  const after=left(camera.position);assert.equal(es.finalKind,null,why);assert.ok(after<Infinity,why+': no way home');assert.ok(!pointHits(w.obstacles,camera.position.x,camera.position.z,.4),why+': wakes in a wall');
  if(last){assert.deepEqual(hand(),held,why+': the beads stay in the hand');if(before<Infinity)assert.ok(after<=Math.max(64,before),`${why}: ${before} m before, ${after} m after`);}
  return after;
 };
 for(let k=0;k<nights;k++){
  for(const b of beads){b.collected=b.offered=b.dropped=false;b.position.x=b.home.x;b.position.z=b.home.z;b.floor=b.home.floor;}goal.reset();w.setMode('normal');
  put(from[Math.floor(roll()*from.length)]);beads.filter(b=>b.color==='blue').slice(0,6).forEach(b=>{b.collected=true;});w.step(.05);
  const kind=es.finalKind,rises=()=>{const {home}=es.actors[0],d=apart(home);assert.equal(es.finalKind,kind);assert.ok(es.pathsTo(camera.position,0)(home)<Infinity,'a way leads to him');assert.ok(d>=22&&d<=38,'rises '+d+' m away');};
  assert.ok(kind);rises();seize('in the omen');assert.ok(Math.abs(back()-6)<.2);rises();
  put(dollWaking(goal.altar));camera.rotation.y=Math.PI;w.step(.05);w.press();assert.ok(goal.unlocked);steps(2,true);const {rite}=goal;assert.ok(rite>1.5);
  const bed=seize('in the ring');assert.ok(bed>=36&&bed<=64&&Math.abs(goal.rite-rite)<.06);back();rises();assert.equal(es.ring?.call,1,'called only by whoever stands in the ring');
  seize('soon after');steps(1);seize('by anybody in the grace');back();rises();
  put({x:goal.altar.x+2,z:goal.altar.z-2.6});steps(8.2,true);assert.equal(goal.riteActive,false);steps(1.5,true);seize('before the open gate');assert.ok(goal.unlocked&&!goal.riteActive&&goal.progress===1);back();rises();
 }
 // Left in the middle: nothing of it walks on.
 w.setMode('gallery');steps(1);assert.deepEqual([es.finalKind,es.ring,w.omenRemaining(),w.riteStatus()],[null,null,0,null]);
 // A clock out of order moves nobody to nowhere.
 goal.reset();w.setMode('normal');beads.forEach(b=>{b.collected=b.color==='blue';});for(const dt of [NaN,Infinity,-1,0,1e9,1/144])for(let i=0;i<20;i++)w.step(dt);
 const {position,traitTime}=es.actors[0];assert.ok(es.finalKind&&Number.isFinite(position.x+position.z+traitTime+camera.position.x+camera.position.z));return slowest;
}
for(const [stage,seed] of [['circus',33],['ultrareal',34]] as const)test(`captures at every moment of the last night: ${stage}`,t=>{t.diagnostic('slowest step of a capture '+lastNights(raisedRun(stage,seed),seed,8).toFixed(1)+' ms');});
