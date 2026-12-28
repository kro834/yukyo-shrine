import test from 'node:test';import assert from 'node:assert/strict';
import {LockFlow,askPointerLock,keepEscape} from '../app/pointer-lock.ts';
test('press, hold, Esc: the pause comes from the loss, the wait from Chromium',()=>{
 const f=new LockFlow();assert.equal(f.state,'free');assert.equal(f.request(0),0);assert.equal(f.state,'wanted');
 f.acquired(20);assert.equal(f.state,'held');assert.equal(f.lost(false,5000),'pause');assert.equal(f.state,'free');assert.equal(f.lost(false,5001),null,'reported once');
 assert.equal(f.request(5000),1300);assert.equal(f.request(5700),600);assert.equal(f.request(6300),0);assert.equal(f.request(9000),0);
});
test('our own exit is no pause and costs no wait',()=>{
 const f=new LockFlow();f.request(0);f.acquired(1);assert.equal(f.lost(true,100),null);assert.equal(f.state,'free');assert.equal(f.request(101),0);
});
test('a lock that arrives after the wish was withdrawn is not taken',()=>{
 const f=new LockFlow();f.request(0);f.lost(true,10);f.acquired(20);assert.equal(f.state,'free');
});
test('one refusal asks again, two end in dragging, and a later resume may still win the lock',()=>{
 const f=new LockFlow();f.request(0);assert.equal(f.failed(1),'retry');assert.equal(f.state,'wanted');f.request(2);assert.equal(f.failed(3),'drag');assert.equal(f.state,'dragging');
 assert.equal(f.lost(false,4),null);assert.equal(f.state,'dragging');f.lost(true,5);assert.equal(f.state,'dragging','a menu does not forget that locking fails here');
 f.request(6);assert.equal(f.failed(7),'drag','one quiet try, not two');f.request(8);f.acquired(9);assert.equal(f.state,'held');
});
test('buttons count again once all were up and 250 ms have passed',()=>{
 const f=new LockFlow();assert.equal(f.swallows(0,true),false,'without a lock nothing is swallowed');f.request(0);f.acquired(1000);
 assert.equal(f.swallows(1100,true),true);assert.equal(f.swallows(1400,true),true,'still the click that asked');assert.equal(f.swallows(1500,false),false);assert.equal(f.swallows(1501,true),false);
 const g=new LockFlow();g.request(0);g.acquired(0);assert.equal(g.swallows(100,false),true);assert.equal(g.swallows(249,true),true);assert.equal(g.swallows(251,true),false,'a new press after the pause');
});
test('exactly the first two moves of every lock are dropped',()=>{
 const f=new LockFlow();assert.equal(f.skipMove(),false);
 for(let i=0;i<2;i++){f.request(0);f.acquired(1);assert.deepEqual([f.skipMove(),f.skipMove(),f.skipMove()],[true,true,false]);f.lost(true,2);}
});
type Stub={asked:unknown[];ownerDocument:EventTarget&{pointerLockElement:unknown};requestPointerLock?:(o?:unknown)=>unknown};
const element=(answer:(el:Stub,o:unknown)=>unknown):Stub=>{
 const doc=Object.assign(new EventTarget(),{pointerLockElement:null as unknown}),el:Stub={asked:[],ownerDocument:doc};
 el.requestPointerLock=o=>{el.asked.push(o);return answer(el,o);};return el;
};
const ask=(el:Stub)=>askPointerLock(el as unknown as HTMLElement);
test('asks for raw counts first and again without them where they are unknown',async()=>{
 const el=element((e,o)=>{if(o)return Promise.reject(Object.assign(new Error('x'),{name:'NotSupportedError'}));e.ownerDocument.pointerLockElement=e;return Promise.resolve();});
 assert.equal(await ask(el),true);assert.deepEqual(el.asked,[{unadjustedMovement:true},undefined]);
 const refused=element(()=>Promise.reject(Object.assign(new Error('x'),{name:'SecurityError'})));assert.equal(await ask(refused),false);assert.equal(refused.asked.length,1);
 assert.equal(await ask({asked:[],ownerDocument:Object.assign(new EventTarget(),{pointerLockElement:null})}),false,'no such function');
 assert.equal(await ask(element(()=>{throw new Error('x');})),false);
});
test('understands engines that answer with an event',async()=>{
 const yes=element(e=>{queueMicrotask(()=>{e.ownerDocument.pointerLockElement=e;e.ownerDocument.dispatchEvent(new Event('pointerlockchange'));});});assert.equal(await ask(yes),true);
 const no=element(e=>{queueMicrotask(()=>e.ownerDocument.dispatchEvent(new Event('pointerlockerror')));});assert.equal(await ask(no),false);
});
test('Esc is held in fullscreen where the browser lets us',()=>{
 const calls:string[]=[];const nav={keyboard:{lock:(c:string[])=>{calls.push(c.join());return Promise.reject(new Error('x'));},unlock:()=>{calls.push('free');}}};
 keepEscape(true,nav);keepEscape(false,nav);keepEscape(true,{});assert.deepEqual(calls,['Escape','free']);
});
test('a refusal from before the menu does not use up the next press',()=>{
 const f=new LockFlow();f.request(0);f.failed(1);f.lost(true,2);f.request(9000);assert.equal(f.failed(9001),'retry');assert.equal(f.failed(10400),'drag');
});
