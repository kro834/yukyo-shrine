import test from 'node:test';
import assert from 'node:assert/strict';
import {LampStreaks,STREAKS,STREAK_REACH} from '../app/lamp-streaks.ts';
import {STREAK_SLOTS,lampFieldUniforms} from '../app/lamp-field-finish.ts';
import type {FieldLamp} from '../app/lamp-field.ts';

const lamp=(x:number,z=0,floor=0,power=7):FieldLamp=>({x,y:floor+2.7,z,floor,color:[1,.5,.25],power}),eye={x:0,y:1.68,z:0},always=()=>true;
const shown=(u:ReturnType<typeof lampFieldUniforms>)=>u.streakLamp.value.slice(0,u.streakCount.value).filter(v=>v.w>0).map(v=>v.x).sort((a,b)=>a-b);
const settle=(s:LampStreaks)=>{for(let i=0;i<20;i++)s.step(.05);};

test('only burning lamps with a clear line on this floor run along it, the nearest first',()=>{
 const u=lampFieldUniforms(),s=new LampStreaks(u),lamps=[lamp(6),lamp(10),lamp(14,0,4.8),lamp(18),lamp(22),lamp(26),lamp(30),lamp(34),lamp(38),lamp(STREAK_REACH+1),lamp(1)];
 s.configure('high');s.select(eye,0,lamps,i=>i!==1,l=>l.x!==18);settle(s);
 assert.deepEqual(shown(u),[6,22,26,30,34,38]);
 s.select(eye,4.8,lamps,always,always);settle(s);assert.deepEqual(shown(u),[14]);
 s.select(eye,0,[lamp(10)],always,()=>false);settle(s);assert.equal(u.streakCount.value,0);
});

test('a level is a number of lamps, not a shader',()=>{
 const u=lampFieldUniforms(),s=new LampStreaks(u),lamps=Array.from({length:20},(_,i)=>lamp(5+i));
 for(const q of ['ultra','low','medium','high'] as const){s.configure(q);s.select(eye,0,lamps,always,always);settle(s);assert.equal(shown(u).length,STREAKS[q]);assert.ok(u.streakCount.value<=STREAKS[q]);}
 assert.equal(u.streakLamp.value.length,STREAK_SLOTS);assert.ok(Math.max(...Object.values(STREAKS))<=STREAK_SLOTS);
});

test('a place is handed over in the dark, within .18 s each way, and holds against jitter',()=>{
 const u=lampFieldUniforms(),s=new LampStreaks(u),a=[lamp(6),lamp(9),lamp(12)];s.configure('low');s.select(eye,0,a,always,always);settle(s);assert.deepEqual(shown(u),[6,9]);
 const order=u.streakLamp.value.map(v=>v.x);for(let i=0;i<10;i++){s.select({...eye,x:(i%2)*.1},0,a,always,always);s.step(.02);}assert.deepEqual(u.streakLamp.value.map(v=>v.x),order);assert.ok(u.streakLamp.value.slice(0,2).every(v=>v.w===1));
 s.select(eye,0,a,i=>i>0,always);let was=u.streakLamp.value.map(v=>v.clone());for(let i=0;i<40;i++){s.step(.01);u.streakLamp.value.forEach((v,k)=>{if(v.x!==was[k].x)assert.ok(was[k].w<.06);assert.ok(Math.abs(v.w-was[k].w)<.07);});was=u.streakLamp.value.map(v=>v.clone());}
 assert.deepEqual(shown(u),[9,12]);
 // Coming back before it has gone keeps its place instead of taking a second one.
 s.select(eye,0,a,i=>i<2,always);s.step(.05);s.select(eye,0,a,i=>i>0,always);settle(s);assert.deepEqual(shown(u),[9,12]);
});

test('light, colour and height follow the lamp as it burns now',()=>{
 const u=lampFieldUniforms(),s=new LampStreaks(u,{pale:.25,lift:(_x,z)=>z}),lamps=[lamp(6,12)];let power=7;s.select(eye,0,lamps,()=>power,always);settle(s);
 const c=u.streakColor.value[0];assert.ok(Math.abs(u.streakLamp.value[0].y-14.7)<1e-6);assert.ok(Math.abs(c.r-7)<1e-6&&Math.abs(c.g-7*.625)<1e-6);power=2;s.step(.016);assert.ok(Math.abs(c.r-2)<1e-6);s.step(NaN);assert.ok(Number.isFinite(u.streakLamp.value[0].w));power=NaN;s.step(.016);assert.equal(c.r,0,'an unknown power is no light, not a hole in the picture');
});

test('ahead comes before behind',()=>{
 const u=lampFieldUniforms(),s=new LampStreaks(u),lamps=[lamp(-6),lamp(-8),lamp(9),lamp(12)];s.configure('low');s.select(eye,0,lamps,always,always,{x:1,z:0});settle(s);assert.deepEqual(shown(u),[9,12]);s.select(eye,0,lamps,always,always);settle(s);assert.deepEqual(shown(u),[-8,-6]);
});
