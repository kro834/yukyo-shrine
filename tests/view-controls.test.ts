import test from 'node:test';
import assert from 'node:assert/strict';
import {RANGE_LIMITS,viewDelta,type RangeKey} from '../app/view-controls.ts';
import {DEFAULTS,sanitizePreferences} from '../app/preferences.ts';
test('touch and mouse sensitivity scale actual angular deltas independently',()=>{
 for(const source of ['touch','mouse'] as const){
   const key=source==='touch'?'touchSensitivity':'mouseSensitivity';
   const low=viewDelta(source,20,10,{...DEFAULTS,[key]:.25});
   const high=viewDelta(source,20,10,{...DEFAULTS,[key]:3});
   assert.ok(Math.abs(high.yaw/low.yaw-12)<1e-10);
   assert.ok(Math.abs(high.pitch/low.pitch-12)<1e-10);
 }
});
test('a slider reaches both of its ends, and neither is taken away again; what lies beyond is',()=>{
 for(const [key,{min,max,step}] of Object.entries(RANGE_LIMITS) as [RangeKey,(typeof RANGE_LIMITS)[RangeKey]][]){
  for(const v of [min,max])assert.equal(sanitizePreferences({...DEFAULTS,[key]:v})[key],v,key);
  for(const v of [min-step,max+step])assert.notEqual(sanitizePreferences({...DEFAULTS,[key]:v})[key],v,key);
  assert.ok(Math.abs((max-min)/step-Math.round((max-min)/step))<1e-9,key+' ends on a step');
 }
});
test('inverting turns the pitch alone',()=>{
 const normal=viewDelta('mouse',1,1,DEFAULTS),inverted=viewDelta('mouse',1,1,{...DEFAULTS,invertY:true});
 assert.equal(normal.yaw,inverted.yaw);assert.equal(normal.pitch,-inverted.pitch);
});
