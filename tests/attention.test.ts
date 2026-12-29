import test from 'node:test';
import assert from 'node:assert/strict';
import {ATTENTION,FIRE,fireHear,machineHear,noiseHear} from '../app/attention.ts';
import {TEMPO} from '../app/encounter-director.ts';
test('the harder the night, the more masks may answer; in a hunt and in the calm after it fewer than at any other time',()=>{
 assert.equal(ATTENTION.gallery,0);assert.ok(ATTENTION.normal<ATTENTION.hard&&ATTENTION.hard<ATTENTION.nightmare);
 for(const mode of ['normal','hard','nightmare'] as const){const t=TEMPO[mode];assert.equal(t.hearers,ATTENTION[mode]);assert.ok(t.hunting>=1&&t.hunting<=t.hearers&&t.resting<t.hunting+1&&t.resting<t.hearers,mode);}
 assert.equal(TEMPO.normal.resting,0,'in the calm of an ordinary night nobody is fetched by the noise of the flight');
});
test('whoever answers has time to get there and to look round for ten seconds, and never a broken number of places',()=>{
 for(const d of [0,20,120]){const o=noiseHear('steps',2,1);assert.ok(o.search(null,d)>=d/3.3+10-1e-9&&o.search(null,d)>=16);}
 assert.equal(noiseHear('door',2.9,1).budget,2);for(const bad of [-1,NaN,Infinity])assert.equal(noiseHear('steps',bad,1).budget,0);
 assert.equal(noiseHear('steps',1,NaN).search(null,0),16);assert.equal(noiseHear('steps',1,1,NaN).scale,1);
});
test('fire is seen by whoever has eyes, farther the later the hour; a machine is heard by all alike',()=>{
 assert.equal(fireHear(0,2,1).radius({kind:'errorWeep'}),0);assert.deepEqual([0,1,2].map(p=>fireHear(p as 0,2,1).radius({kind:'fox'})),FIRE.phase.map(k=>FIRE.reach*k));
 const m=machineHear(40,2,3,1);assert.equal(m.radius(),40);assert.equal(m.limit,2);assert.equal(m.cause,'machine');
});
