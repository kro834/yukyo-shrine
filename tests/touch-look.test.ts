import test from 'node:test';import assert from 'node:assert/strict';
import {SwipeLook} from '../app/touch-look.ts';import {viewDelta} from '../app/view-controls.ts';import {DEFAULTS} from '../app/preferences.ts';
const DEG=180/Math.PI,turned=(x:number)=>viewDelta('touch',x,0,0,DEFAULTS).yaw*DEG;
const swipe=(points:number,ms:number,hz=60)=>{const l=new SwipeLook();l.begin(0);let sum=0;const n=Math.max(1,Math.round(ms/1000*hz));for(let i=1;i<=n;i++){l.move(-points/n,0,i/hz);sum+=turned(l.take(1/hz).x);}for(let i=0;i<30;i++)sum+=turned(l.take(1/hz).x);return sum;};
test('slow swipes aim, two fast ones turn right round, at 60 and 120 Hz alike',()=>{
 for(const hz of [60,120]){assert.ok(Math.abs(swipe(160,900,hz)-41.25)<2);assert.ok(swipe(160,115,hz)*2>=170,`${swipe(160,115,hz)}`);}
 for(const ms of [115,230,450,900])assert.ok(Math.abs(swipe(160,ms,60)-swipe(160,ms,120))<2.5,`${ms} ms`);
});
test('nothing is lost and nothing keeps creeping',()=>{
 const l=new SwipeLook();l.begin(0);l.move(3,-2,.016);let x=0,y=0,n=0;for(;n<60;n++){const v=l.take(1/60);if(v.x===0&&v.y===0)break;x+=v.x;y+=v.y;}assert.ok(Math.abs(x-3)<1e-9&&Math.abs(y+1.56)<1e-9);assert.ok(n<=8,'at rest after '+n);
});
test('a fast sideways swipe leaves the horizon alone, and bad events change nothing',()=>{
 const l=new SwipeLook(),s=new SwipeLook();l.begin(0);s.begin(0);for(let i=1;i<=8;i++){l.move(40,6,i/60);s.move(4,.6,i/60);}const f=l.take(1),v=f.y/48;const w=s.take(1),k=w.y/4.8;assert.ok(v<k*.55,`${v} ${k}`);
 l.clear();l.move(NaN,1,1);assert.deepEqual({...l.take(1/60)},{x:0,y:0});l.move(5,0,2);assert.deepEqual({...l.take(NaN)},{x:0,y:0});assert.ok(l.take(1).x>0);
});
