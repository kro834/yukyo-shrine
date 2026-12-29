import test from 'node:test';
import assert from 'node:assert/strict';
import {FINALE_BALANCE,FINALE_STUN,HATRED_CLOCK,RITE_CALL,RITE_CALL_BEYOND,finaleDistance,finalePeakSpeed,finaleSpeed,hatredNear,ringScale,stepHatredClock} from '../app/enemy-traits.ts';
import {SPRINT_SPEED} from '../app/movement.ts';
import {STAGES,stageRules,type StageId} from '../app/stage-profile.ts';
import {STUN_SECONDS} from '../app/shrine-gameplay.ts';
const run=(from:number,near:boolean,seconds:number,unseen=0,dt=1/60)=>{let t=from,u=unseen;for(let s=0;s<seconds-1e-9;s+=dt){u=near?0:u+dt;t=stepHatredClock(t,near,u,dt);}return t;},close=(a:number,b:number,e=.03)=>assert.ok(Math.abs(a-b)<=e,`${a} is not ${b}`);

test('hatred gathers only while it is near, and cruises otherwise',()=>{
 close(run(0,true,5),5);close(run(0,false,2),4);close(run(0,false,3),HATRED_CLOCK.cruise);close(run(0,false,60),6);
 close(run(6,true,12),18);close(run(18,true,20),18,1e-6);
 close(run(12,false,1.5),12);close(run(12,false,3.5),9);close(run(12,false,30),6);close(finaleSpeed('hatred',6),9.6,1e-9);
 for(const dt of [1/20,1/30,1/144])close(run(12,false,3.5,0,dt),9,.09);
 for(const dt of [0,-1,NaN])assert.equal(stepHatredClock(7,true,0,dt),7);assert.equal(stepHatredClock(NaN,true,0,1),1);assert.equal(stepHatredClock(9,false,NaN,1),9);
 assert.ok(hatredNear(13.9,false));assert.ok(!hatredNear(14,false));assert.ok(hatredNear(39.9,true));assert.ok(!hatredNear(40,true));
});

test('wrath keeps up with a sprint over one whole breath, with a pause that can be used',()=>{
 const w=FINALE_BALANCE.wrath,cycle=w.windupSeconds+w.rushSeconds+w.recoverySeconds;assert.deepEqual([w.windupSeconds,w.rushSeconds,w.recoverySeconds,w.windupSpeed,w.rushSpeed,w.recoverySpeed],[.7,1.35,1,1.1,16.2,5.4]);
 close(finaleDistance('wrath',0,cycle)/cycle,9.2,.05);assert.ok(w.recoverySpeed<SPRINT_SPEED&&w.rushSpeed>SPRINT_SPEED);
});

test('inside the ring nobody is faster than a sprint, on no stage and in no mode',()=>{
 for(const stage of Object.keys(STAGES) as StageId[])for(const mode of ['normal','hard','nightmare'] as const)for(const kind of ['hatred','wrath'] as const){const speed=stageRules(stage,mode).speed;assert.ok(finalePeakSpeed(kind,speed)*ringScale(kind,speed)<SPRINT_SPEED,[stage,mode,kind].join(' '));}
 assert.equal(ringScale('hatred'),.45);assert.ok(ringScale('wrath')<.6&&ringScale('wrath')*16.2<SPRINT_SPEED);
});

test('a flash holds the last pursuer shorter than a mask, and the altar bell calls it from afar',()=>{assert.equal(FINALE_STUN,4);assert.ok(FINALE_STUN<STUN_SECONDS);assert.equal(RITE_CALL,1.6);assert.equal(RITE_CALL_BEYOND,20);});
