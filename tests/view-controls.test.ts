import test from 'node:test';
import assert from 'node:assert/strict';
import {adjustRange,viewDelta} from '../app/view-controls.ts';
import {DEFAULTS} from '../app/preferences.ts';
test('touch and mouse sensitivity scale actual angular deltas independently',()=>{
 for(const source of ['touch','mouse'] as const){
   const key=source==='touch'?'touchSensitivity':'mouseSensitivity';
   const low=viewDelta(source,20,10,{...DEFAULTS,[key]:.25});
   const high=viewDelta(source,20,10,{...DEFAULTS,[key]:3});
   assert.ok(Math.abs(high.yaw/low.yaw-12)<1e-10);
   assert.ok(Math.abs(high.pitch/low.pitch-12)<1e-10);
 }
});
test('sensitivity edits clamp to usable limits, inverting turns the pitch alone',()=>{
 let p={...DEFAULTS};
 for(let i=0;i<100;i++)p=adjustRange(p,'stickSensitivity',-1);
 assert.equal(p.stickSensitivity,.1);
 for(let i=0;i<100;i++)p=adjustRange(p,'stickSensitivity',1);
 assert.equal(p.stickSensitivity,3);
 const normal=viewDelta('mouse',1,1,p),inverted=viewDelta('mouse',1,1,{...p,invertY:true});
 assert.equal(normal.yaw,inverted.yaw);assert.equal(normal.pitch,-inverted.pitch);
});
