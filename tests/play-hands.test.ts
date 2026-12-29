import test from 'node:test';
import assert from 'node:assert/strict';
import type {PlayBody} from '../app/play-hands.ts';
import type {ShrineWorld} from '../app/shrine-world.ts';
import {dualsense,handsRig,wait} from './hands-rig.ts';
/** The compiler's word that a real night is a body these hands can move. */
export const fits=(w:ShrineWorld):PlayBody=>w;
test('keys move on the first frame, the mouse looks once it is locked, Esc pauses',async()=>{
 const r=handsRig();r.hands.lock();await wait();assert.equal(r.hands.flow.state,'held');
 r.fire('keydown',{code:'KeyW'});r.frame();assert.ok(r.at.z<0);
 r.fire('mousemove',{movementX:9,movementY:0});r.fire('mousemove',{movementX:9,movementY:0});r.frame();assert.equal(r.at.yaw,0,'the jump to the centre');r.fire('mousemove',{movementX:100,movementY:0});r.frame();assert.ok(Math.abs(r.at.yaw+.14)<1e-9);
 r.fire('mousedown',{button:0,buttons:1});r.frame();assert.equal(r.body.held,false,'swallowed');r.fire('mouseup',{button:0,buttons:0});await wait(270);r.fire('mousedown',{button:0,buttons:1});r.frame();assert.equal(r.body.held,true);
 r.fire('keydown',{code:'Space'});r.fire('keyup',{code:'Space'});for(let i=0;i<20;i++)r.frame();assert.ok(Math.abs(Math.abs(r.at.yaw+.14)-Math.PI)<1e-9);
 r.doc.pointerLockElement=null;r.doc.dispatchEvent(new Event('pointerlockchange'));assert.deepEqual(r.left,['lock']);assert.ok(r.hands.lock()>1200);r.hands.dispose();
});
test('a pad takes over with its first press, a lost one pauses; a tap is no click',()=>{
 const r=handsRig();assert.equal(r.frame([dualsense([5])]),true);assert.equal(r.root.dataset.device,'pad');r.frame([dualsense([4],[0,-1,1,0])]);assert.ok(r.at.z<0&&r.at.yaw<0);assert.equal(r.hands.gated,false);r.frame();assert.deepEqual(r.left,['pad']);r.hands.dispose();
 const t=handsRig({coarse:true});assert.equal(t.root.dataset.device,'touch');t.fire('pointerdown',{pointerType:'touch'});t.fire('mousedown',{button:0,buttons:1});t.frame();assert.equal(t.body.held,false);t.hands.dispose();
});
test('without the lock API the view turns by dragging from the first moment',()=>{const r=handsRig();delete (r.root as {requestPointerLock?:unknown}).requestPointerLock;r.hands.lock();assert.equal(r.hands.flow.state,'dragging');r.fire('mousemove',{movementX:100,movementY:0,buttons:1});r.frame();assert.ok(Math.abs(r.at.yaw+.14)<1e-9);r.hands.dispose();});
test('outside the night neither keys nor mouse belong to the hands',()=>{
 let open=false;const r=handsRig({playing:()=>open});r.fire('keydown',{code:'KeyF'});r.fire('mousedown',{button:0,buttons:1});assert.equal(r.hands.act.anyDown(),false);
 open=true;r.fire('keydown',{code:'KeyF',repeat:true});assert.equal(r.hands.act.anyDown(),false,'a key held from the menu before does not open the night');r.fire('keyup',{code:'KeyF'});r.fire('keydown',{code:'KeyF'});assert.equal(r.hands.act.anyDown(),true);r.hands.dispose();
});
test('the press that opens the night does nothing else, but whoever walks goes on walking',()=>{
 const r=handsRig();r.fire('keydown',{code:'KeyF'});r.fire('keydown',{code:'KeyW'});r.hands.begin(r.body);assert.equal(r.frame(),false);assert.ok(r.at.z<0);r.hands.dispose();
});
test('a lost window forgets the keys, a hidden page and a lost window both ask to leave',()=>{
 const r=handsRig();r.fire('keydown',{code:'KeyW'});r.fire('blur',{});const z=(r.frame(),r.at.z);r.frame();assert.equal(r.at.z,z);r.doc.hidden=true;r.doc.dispatchEvent(new Event('visibilitychange'));assert.deepEqual(r.left,['blur','hidden']);r.hands.dispose();
});
