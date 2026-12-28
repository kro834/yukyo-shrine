import test from 'node:test';
import assert from 'node:assert/strict';
import {PassSlot,type SlotUser} from '../app/pass-slot.ts';
const ALL:SlotUser[]=['water','lamp-moving','mirror','lamp-new'];

test('one pass a frame, a lamp without a shadow first',()=>{
 const slot=new PassSlot();assert.equal(slot.next(0,ALL),'lamp-new');assert.equal(slot.next(0,ALL),null,'the frame is spent');
 assert.equal(slot.next(16,['water','mirror']),'mirror');assert.equal(slot.next(32,[]),null);assert.equal(slot.next(48,['water']),'water');
});
test('nobody waits more than four frames, whoever keeps asking',()=>{
 for(let mask=1;mask<16;mask++){
  const wants=ALL.filter((_,i)=>mask>>i&1),slot=new PassSlot(),wait=new Map(wants.map(u=>[u,0]));
  for(let f=0;f<200;f++){const won=slot.next(f*16,wants);assert.ok(won&&wants.includes(won));for(const u of wants){const w=u===won?0:wait.get(u)!+1;wait.set(u,w);assert.ok(w<=4,`${u} of ${wants} waits ${w}`);}}
 }
});
test('a contested mirror still gets every second frame, and a user that gives up starts anew',()=>{
 const slot=new PassSlot();let won=0;for(let f=0;f<100;f++)if(slot.next(f,['mirror','lamp-moving'])==='mirror')won++;assert.equal(won,50);
 const other=new PassSlot();other.next(0,['mirror','water']);other.next(1,['mirror']);assert.equal(other.next(2,['mirror','water']),'mirror','equal waits fall back to the order');
});
