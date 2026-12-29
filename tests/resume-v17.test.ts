import test from 'node:test';
import assert from 'node:assert/strict';
import {RunProgress} from '../app/run-progress.ts';
import {touchLayout} from '../app/touch-layout.ts';
import {TouchRouter} from '../app/touch-router.ts';
import {dualsense,handsRig,wait} from './hands-rig.ts';
test('touch resumes and moves five times over without a pointer lock',()=>{
 const r=handsRig({coarse:true});delete (r.root as {requestPointerLock?:unknown}).requestPointerLock;
 for(let i=0;i<5;i++){r.hands.reset(r.body);assert.equal(r.hands.lock(),0);assert.equal(r.hands.flow.state,'free');assert.equal(r.hands.gated,false);r.fire('pointerdown',{pointerType:'touch'});assert.equal(r.hands.devices.current,'touch');}
 r.hands.dispose();
});
test('a touch takes over from a resting pad; the clicks a browser replays after it do not',async()=>{
 const r=handsRig();r.frame([dualsense([5])]);r.frame([dualsense()]);assert.equal(r.hands.devices.current,'pad');
 r.fire('pointerdown',{pointerType:'touch'});assert.equal(r.hands.devices.current,'touch');r.fire('mousedown',{button:0,buttons:1});r.fire('mousemove',{movementX:3,movementY:0});assert.equal(r.hands.devices.current,'touch');assert.equal(r.hands.flow.state,'free','and none of them asks for the cursor');
 await wait(520);r.frame([dualsense([1])]);assert.equal(r.hands.devices.current,'pad');r.hands.dispose();
});
test('switching the lamp off does not erase chase or search warnings',()=>{
 const run=new RunProgress();const status={chasing:true,searching:true,hidden:true,frozen:false};
 run.step(.05,status);assert.equal(run.state,'chase');run.step(.05,{...status,chasing:false});assert.equal(run.state,'search');
 run.step(.05,{...status,chasing:false,searching:false});assert.equal(run.state,'hidden');
 run.step(.05,{...status,frozen:true});assert.equal(run.state,'frozen');
});
test('a lock that arrives after the menu took the wish back is let go of again',async()=>{
 const r=handsRig();r.hands.lock();r.hands.unlock();await wait();assert.equal(r.hands.flow.state,'free');assert.equal(r.doc.pointerLockElement,null);assert.deepEqual(r.left,[],'and pauses nothing');
 r.hands.lock();await wait();assert.equal(r.hands.flow.state,'held');r.fire('pointerdown',{pointerType:'touch'});assert.equal(r.doc.pointerLockElement,null);assert.deepEqual(r.left,[],'nor does a finger that takes over');r.hands.dispose();
});
