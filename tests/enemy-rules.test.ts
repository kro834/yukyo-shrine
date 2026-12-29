import test from 'node:test';
import assert from 'node:assert/strict';
import {BEHIND,CHASE_CAP,LEASH,ROSTER,chaseSpeed,lampEyed,loseSightSeconds} from '../app/enemy-rules.ts';
import {ATTENTION,FIRE,fireHear,noiseHear} from '../app/attention.ts';
import {SPRINT_SPEED} from '../app/movement.ts';
import {STAGES,stageRules,type StageId} from '../app/stage-profile.ts';
import {ENEMY_PROFILES,type EnemyKind} from '../app/shrine-gameplay.ts';

test('eight different masks share the ground floor, one of them dangerous',()=>{
 assert.equal(ROSTER.length,12);const upstairs=[3,7,10,11],ground=ROSTER.filter((_,id)=>!upstairs.includes(id));
 assert.equal(new Set(ground).size,8);assert.equal(ROSTER.filter(k=>k==='danger').length,1);assert.equal(ROSTER[4],'danger');assert.deepEqual(upstairs.map(i=>ROSTER[i]),['listener','watcher','normal','pilgrim']);
 for(const kind of ROSTER)assert.ok(kind in ENEMY_PROFILES);
});

test('nobody outruns a sprint, and the order of the kinds holds on every stage and mode',()=>{
 const caps=Object.entries(CHASE_CAP);for(const [kind,cap] of caps){assert.ok(cap<SPRINT_SPEED,kind);assert.ok(kind in ENEMY_PROFILES);}
 const order=['warden','mire','watcher','listener','normal','fox'] as const;for(let i=1;i<order.length;i++)assert.ok(CHASE_CAP[order[i-1]]<CHASE_CAP[order[i]]);for(const k of ['danger','stalker','pilgrim'])assert.equal(CHASE_CAP[k],8.9);
 for(const stage of Object.keys(STAGES) as StageId[])for(const mode of ['normal','hard','nightmare'] as const)for(const [kind] of caps)for(const area of [.8,1,1.3])assert.ok(chaseSpeed(kind,ENEMY_PROFILES[kind as EnemyKind].chase,area,stageRules(stage,mode).speed)<=CHASE_CAP[kind]);
 assert.equal(chaseSpeed('warden',7.2,.5,1),7.2*.9,'a slow district slows by a tenth at most');assert.equal(chaseSpeed('wrath',16.2,1,1),16.2,'the finale pair has no ceiling here');assert.equal(chaseSpeed('toString',5,1,1),5);
});

test('eyes that live on the lamp close almost with it',()=>{
 for(const kind of Object.keys(ENEMY_PROFILES)){const eyed=kind==='mire'||kind==='errorWatch';assert.equal(lampEyed(kind),eyed);assert.equal(loseSightSeconds(kind,true),.65);assert.equal(loseSightSeconds(kind,false),eyed?.25:.65);}
 assert.equal(BEHIND,3);assert.equal(LEASH,44);
});

test('attention grows with the mode, and fire asks for one mask that has time to arrive',()=>{
 assert.deepEqual(ATTENTION,{gallery:0,normal:2,hard:3,nightmare:4});
 const o=fireHear(2,3,1.5);assert.equal(o.limit,1);assert.equal(o.budget,3);assert.equal(o.cause,'fire');assert.ok(o.sameFloor);assert.equal(o.branches,1);
 assert.equal(o.radius({kind:'normal'}),FIRE.reach*1.45);assert.equal(o.radius({kind:'errorWeep'}),0,'it hears and never sees');
 for(const d of [5,60,150])assert.equal(o.search(null,d),Math.max(16,d/3.3+10)*1.5);assert.ok(o.search(null,150)*3.3>150);
 const s=noiseHear('door',2,1.2,1.35);assert.deepEqual([s.scale,s.budget,s.cause],[1.35,2,'door']);assert.equal(s.search(null,33),20*1.2);assert.equal(noiseHear('steps',-1,1,NaN).scale,1);assert.equal(noiseHear('steps',-1,1).budget,0);
 assert.equal(fireHear(0,NaN,NaN).budget,0);assert.equal(fireHear(0,1,NaN).search(null,0),16);
});
