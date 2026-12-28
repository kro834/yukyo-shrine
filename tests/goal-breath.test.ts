import test from 'node:test';
import assert from 'node:assert/strict';
import {RITE_SECONDS,ShrineGoal} from '../app/shrine-goal.ts';
import {NightClock,nightConfig,type NightInput} from '../app/night-clock.ts';
const opened=()=>{const g=new ShrineGoal();g.offer({blue:6,red:0});g.riteSeconds=RITE_SECONDS;return g;};
test('a rite is three breaths, counted only inside the ring',()=>{
 const g=opened(),inside=g.altar,outside={x:g.altar.x+20,z:g.altar.z};assert.equal(g.breath,0);
 const until=(seconds:number)=>{while(g.rite<seconds-1e-9)g.update(.05,inside,0);};
 until(2.6);assert.equal(g.breath,0);until(2.7);assert.equal(g.breath,1);
 for(let i=0;i<400;i++)g.update(.05,outside,0);assert.equal(g.breath,1,'outside the ring nothing moves');for(let i=0;i<400;i++)g.update(.05,inside,0,0);assert.equal(g.breath,1,'nor in a time stop');
 until(5.3);assert.equal(g.breath,1);until(5.4);assert.equal(g.breath,2);until(8);assert.equal(g.breath,3);assert.equal(g.riteActive,false);
 g.reset();assert.equal(g.breath,0);
});
test('a gate without a rite has no breaths',()=>{
 const g=new ShrineGoal();assert.equal(g.breath,0);g.offer({blue:6,red:0});for(let i=0;i<40;i++)g.update(.05,{x:50,z:50},0);assert.equal(g.progress,1);assert.equal(g.breath,0);
});
test('the first night holds its first bell back for three minutes, whatever the incense says',()=>{
 const at=(liveDt:number,elapsed:number):NightInput=>({liveDt,elapsed,chasing:false,riding:false,player:{x:0,z:0},floor:0});
 const clock=new NightClock(nightConfig('normal',{firstWarningAfter:180}));assert.equal(clock.warningIn(0),180);let t=0,rang=-1;
 for(let i=0;i<6000&&rang<0;i++){t=(i+1)/20;if(clock.step(at(.05,t)).some(e=>e.kind==='warning'))rang=t;}
 assert.equal(rang,180);assert.equal(nightConfig('hard').firstWarningAfter,25);assert.equal(nightConfig('hard',{firstWarningAfter:NaN}).firstWarningAfter,25);assert.equal(nightConfig('gallery',{firstWarningAfter:180}).firstWarningAfter,Infinity);
});
test('captures cost what the mode says, and calm is only ever lengthened',()=>{
 for(const [mode,add,calm] of [['normal',.25,45],['hard',.35,35],['nightmare',.45,25]] as const){
  const c=new NightClock(nightConfig(mode));c.captured();assert.equal(c.fraction,add);assert.equal(c.calmHold,calm);c.rest(calm-5);assert.equal(c.calmHold,calm);c.rest(calm+5);assert.equal(c.calmHold,calm+5);
  c.captured(15);assert.equal(c.calmHold,calm+15);c.captured(NaN);assert.equal(c.calmHold,calm+15);c.rest(NaN);assert.equal(c.calmHold,calm+15);
 }
});
test('a clock fed with no number stays a clock: no toll without a warning, no calm for ever',()=>{
 const at=(elapsed:number):NightInput=>({liveDt:.05,elapsed,chasing:false,riding:false,player:{x:0,z:0},floor:0}),c=new NightClock(nightConfig('normal'));
 c.fraction=.95;assert.deepEqual(c.step(at(NaN)),[]);assert.deepEqual(c.step(at(60)).map(e=>e.kind),['warning']);
 c.purify({blue:NaN,red:0});assert.ok(c.fraction>.9);c.rest(Infinity);assert.equal(c.calmHold,0);
});
test('warningIn is the moment the bell really warns, from every state',()=>{
 const input=(liveDt:number,elapsed:number):NightInput=>({liveDt,elapsed,chasing:false,riding:false,player:{x:0,z:0},floor:0});
 for(const setup of [(c:NightClock)=>c,(c:NightClock)=>c.captured(),(c:NightClock)=>{c.fraction=.9;c.rest(60);},(c:NightClock)=>{c.state='hunt';c.left=35;c.origin={x:0,z:0};c.fraction=.9;},(c:NightClock)=>{c.state='lull';c.left=8;}]){
  const c=new NightClock(nightConfig('normal'));setup(c);const promised=c.warningIn(0);let t=0;
  while(c.state!=='warning'&&t<400){t+=.05;c.step(input(.05,t));}assert.ok(Math.abs(t-promised)<=.11,`${promised} s promised, ${t} s kept`);assert.equal(c.warningIn(t),0);
 }
 const stopped=new NightClock(nightConfig('normal'));stopped.stop();assert.equal(stopped.warningIn(0),Infinity);assert.equal(new NightClock(nightConfig('gallery')).warningIn(0),Infinity);
});
