import test from 'node:test';
import assert from 'node:assert/strict';
import {KNOWN,KnownThreat,type Foe} from '../app/known-threat.ts';
import {RunProgress,threatTarget,type ThreatStatus} from '../app/run-progress.ts';
const foe=(o:Partial<Foe>={}):Foe=>({id:1,distance:12,clear:false,inView:false,pursuing:false,searching:false,...o}),read=(k:KnownThreat,dt:number,...foes:Foe[])=>({...k.step(dt,foes)});

test('a searcher behind a wall, behind the back or far away is nobody\'s business',()=>{
 for(const o of [{clear:false,inView:true},{clear:true,inView:false},{clear:true,inView:true,distance:KNOWN.sight+.1}]){const k=new KnownThreat();for(let t=0;t<20;t++)assert.deepEqual(read(k,.1,foe({searching:true,...o})),{state:'none',remembered:0,distance:null});}
 const k=new KnownThreat();assert.deepEqual(read(k,.1,foe({searching:true,clear:true,inView:true})),{state:'search',remembered:0,distance:12});assert.equal(read(k,.1,foe({clear:true,inView:true})).state,'none','an idle patrol is no threat');
});

test('a pursuit is always told, the distance only as far as it can be known',()=>{
 const k=new KnownThreat();assert.deepEqual(read(k,.1,foe({pursuing:true,distance:3})),{state:'chase',remembered:0,distance:KNOWN.unknown},'never seen: a guess that points nowhere');
 assert.equal(read(k,.1,foe({pursuing:true,clear:true,distance:20})).distance,20);assert.equal(read(k,1.4,foe({pursuing:true,distance:17})).distance,17,'one still hears it for a moment');
 assert.equal(read(k,.2,foe({pursuing:true,distance:9})).distance,17,'then the last known one');
});

test('moving an unseen pursuer changes nothing at all',()=>{
 const a=new KnownThreat(),b=new KnownThreat();for(const k of [a,b]){read(k,.1,foe({pursuing:true,clear:true,distance:6}));read(k,KNOWN.grace,foe({pursuing:true,distance:6}));}
 for(let t=0;t<200;t++)assert.deepEqual(read(a,.1,foe({pursuing:true,distance:6})),read(b,.1,foe({pursuing:true,distance:1+t%40})));
 assert.equal(read(a,.1,foe({pursuing:true,distance:1})).distance,KNOWN.least,'and never closer than ten metres');
});

test('the one that hunted you is remembered for twelve seconds, evenly, wherever it goes',()=>{
 for(const dt of [.05,.25]){const k=new KnownThreat();read(k,dt,foe({pursuing:true,clear:true}));let last=1,t=0;
  assert.equal(read(k,dt,foe({searching:true})).remembered,1);
  while(last>0&&t<20){const r=read(k,dt,foe({searching:t%2>1,distance:5+t*3}));t+=dt;assert.ok(r.remembered<=last);assert.ok(Math.abs(r.remembered-Math.max(0,1-t/12))<1e-6);assert.equal(r.state,r.remembered>0?'search':'none');assert.equal(r.distance,null);last=r.remembered;}
  assert.ok(Math.abs(t-12)<=dt+1e-6,String(t));}
});

test('a stunned or sleeping mask drops out at once; the nearest pursuer speaks',()=>{
 const k=new KnownThreat();read(k,.1,foe({pursuing:true,clear:true}));assert.equal(read(k,.1).state,'none');
 assert.equal(read(k,.1,foe({pursuing:true,clear:true,distance:20}),foe({id:2,pursuing:true,clear:true,distance:8})).distance,8);
 k.reset();assert.deepEqual(read(k,.1,foe()),{state:'none',remembered:0,distance:null});
 assert.equal(read(k,NaN,foe({pursuing:true,distance:NaN})).distance,KNOWN.unknown);
});

const calm={chasing:false,searching:false,hidden:false,frozen:false} as ThreatStatus,hunted=():RunProgress=>{const r=new RunProgress();for(let t=0;t<30;t++)r.step(.1,{...calm,chasing:true,distance:4});return r;};
test('after a hunt the bar ebbs away over 2.5 seconds and ends at nothing',()=>{
 for(const dt of [1/20,1/60,1/144]){const r=hunted(),full=r.pressure;assert.ok(full>.8);let t=0,last=full;for(;t<2.5-1e-9;t+=dt){r.step(dt,calm);assert.ok(r.pressure<last);last=r.pressure;}assert.ok(Math.abs(r.pressure-full*Math.exp(-t/2.5))<1e-6);for(;t<30&&r.pressure>0;t+=dt){last=r.pressure;r.step(dt,calm);}assert.equal(r.pressure,0);assert.ok(last>=.01&&last<.011,String(last));}
});

test('what the visitor did themselves, a capture and the finale clear the bar at once',()=>{
 for(const end of [(r:RunProgress)=>r.step(.01,{...calm,chasing:true,frozen:true}),(r:RunProgress)=>r.step(.01,{...calm,stunned:true}),(r:RunProgress)=>r.defeated(),(r:RunProgress)=>r.settle()]){const r=hunted();end(r);assert.equal(r.pressure,0);r.step(.1,calm);assert.equal(r.pressure,0);}
});

test('the memory of a hunt weighs three tenths at most, tells no distance and yields to a mask in view',()=>{
 for(const remembered of [1,.5,.1])assert.ok(Math.abs(threatTarget({...calm,searching:true,remembered})-.3*remembered)<1e-9);
 assert.ok(Math.abs(threatTarget({...calm,searching:true,remembered:.1,distance:5})-.45*Math.exp(-.25))<1e-9);assert.equal(threatTarget({...calm,remembered:NaN}),0);assert.equal(threatTarget({...calm,chasing:true,distance:14,remembered:1}),.56);
});
