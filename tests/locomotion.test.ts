import test from 'node:test';import assert from 'node:assert/strict';
import {Locomotion,moveStick,sprintFactor,worldVelocity} from '../app/locomotion.ts';
import {SPRINT_SPEED,WALK_SPEED} from '../app/movement.ts';
const near=(a:number,b:number,e:number,m='')=>assert.ok(Math.abs(a-b)<=e,m+` ${a} ≉ ${b}`);
const settle=(l:Locomotion,x:number,z:number,sprint:boolean,speed:number)=>{let t=0,d=0;while(Math.abs(l.speed-speed)>1e-9&&t<2){const v=l.step(x,z,sprint,true,1e-4);d+=Math.hypot(v.x,v.z)*1e-4;t+=1e-4;}return {t:t*1000,d};};
const at=(speed:number)=>{const l=new Locomotion();for(let i=0;i<200;i++)l.step(0,speed?-1:0,speed>WALK_SPEED,true,.01);return l;};
test('times of the body, in milliseconds',()=>{
 near(settle(at(0),0,-1,false,WALK_SPEED).t,61,2);near(settle(at(0),0,-1,true,SPRINT_SPEED).t,165,2);
 const stop=settle(at(9),0,0,false,0);near(stop.t,128,2);near(stop.d,.59,.005);near(settle(at(3),0,0,false,0).t,48,2);
});
test('the same ground at 20, 30, 60 and 144 Hz, and movement on the first frame',()=>{
 const go=(fps:number)=>{const l=new Locomotion();let d=0;for(let i=0;i<fps;i++)d-=l.step(0,-1,true,true,1/fps).z/fps;for(let i=0;i<fps/2;i++)d-=l.step(0,0,true,true,1/fps).z/fps;return d;};
 for(const fps of [20,30,144])near(go(fps)/go(60),1,.0005,fps+' Hz');near(go(60),9.2-.756+.588,.01);
 assert.ok(-new Locomotion().step(0,-1,false,true,1/60).z>.4);
});
test('rest is exactly rest',()=>{const l=new Locomotion();for(let i=0;i<9;i++)assert.deepEqual(l.step(0,0,true,true,1/60),{x:0,z:0,sprint:false});const s=at(9);for(let i=0;i<60;i++)s.step(0,0,false,true,1/60);assert.equal(s.speed,0);assert.deepEqual(s.step(0,0,false,true,1/60),{x:0,z:0,sprint:false});});
test('sideways and backwards a sprint is slower, diagonally ahead it is not, and no walk is faster than a walk',()=>{
 for(const [a,f] of [[0,1],[45,1],[60,1],[80,.9],[100,.8],[135,.55],[180,.55]] as const){const r=a*Math.PI/180;near(sprintFactor(Math.sin(r),-Math.cos(r)),f,1e-9,a+'°');near(sprintFactor(-Math.sin(r),-Math.cos(r)),f,1e-9);}
 const back=new Locomotion();for(let i=0;i<60;i++)back.step(0,1,true,true,1/60);near(back.speed,5.06,1e-9);const wd=new Locomotion();for(let i=0;i<60;i++)wd.step(1,-1,true,true,1/60);near(wd.speed,SPRINT_SPEED,1e-9);
 const w=new Locomotion();for(let i=0;i<60;i++)w.step(1,-1,false,true,1/60);near(w.speed,WALK_SPEED,1e-9);const half=new Locomotion();for(let i=0;i<60;i++)half.step(0,-.5,false,true,1/60);near(half.speed,WALK_SPEED/2,1e-9);
});
test('empty breath and crouch cut to a walk within the step; the button keeps asking, the feet fall silent',()=>{
 const l=at(9),v=l.step(0,-1,true,false,1/60);near(l.speed,WALK_SPEED,1e-9);assert.ok(Math.hypot(v.x,v.z)<=WALK_SPEED+1e-9);assert.equal(v.sprint,true,'stamina must still see the held button');assert.equal(l.step(0,-1,false,false,1/60).sprint,false);
 const d=at(9);d.duck();assert.equal(d.step(0,-1,false,true,1/60).sprint,false);
 const g=at(9);let loud=0;while(g.step(0,0,false,true,1e-3).sprint)loud++;near(loud,81,3);
});
test('turnBy leaves the world velocity alone',()=>{
 for(const a of [Math.PI,-1.1,.3]){const l=at(9),before=worldVelocity(l.step(.4,-1,true,true,0),.7);l.turnBy(a);const after=worldVelocity(l.step(0,0,true,true,0),.7+a);near(after.x,before.x,1e-9);near(after.z,before.z,1e-9);}
 const l=at(9);l.turnBy(Math.PI);let t=0;while(l.step(0,-1,true,true,1e-3).z>0)t++;near(t,128,3,'brakes, then runs the other way');
});
test('move stick: still near the middle, full at .94, half way is all of it for a runner',()=>{
 assert.deepEqual(moveStick(.02,-.04,false),{x:0,z:0});assert.deepEqual(moveStick(.12,0,true),{x:0,z:0});near(moveStick(.94,0,false).x,1,1e-12);near(moveStick(.53,0,false).x,.5,1e-9);near(moveStick(0,-.5,true).z,-1,1e-12);assert.ok(moveStick(0,-.49,true).z>-.5);
 assert.ok(Math.hypot(...Object.values(moveStick(1,1,false)))<=1+1e-12);assert.deepEqual(moveStick(NaN,1,true),{x:0,z:0});assert.deepEqual(new Locomotion().step(NaN,0,true,true,1/60),{x:0,z:0,sprint:false});
});
