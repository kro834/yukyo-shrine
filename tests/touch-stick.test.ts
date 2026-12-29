import test from 'node:test';import assert from 'node:assert/strict';
import {FloatingStick} from '../app/touch-stick.ts';
const run=(s:FloatingStick,from:number,to:number,f:(t:number)=>[number,number],hz=60)=>{for(let t=from;t<=to+1e-9;t+=1/hz){const [x,y]=f(t);s.move(1,x,y,t);s.step(t,1/hz);}};
test('a resting thumb stands perfectly still, and the first step is already a walk',()=>{
 const s=new FloatingStick();s.down(1,84,682,0);
 for(let i=0;i<400;i++){const a=i*2.4;s.move(1,84+Math.cos(a)*8,682+Math.sin(a)*8,i/60);s.step(i/60,1/60);assert.ok(Object.is(s.x,0)&&Object.is(s.z,0)&&!s.run);}
 s.move(1,84,673,7);assert.ok(Math.abs(Math.hypot(s.x,s.z)-.4)<1e-9);s.move(1,84,675,7.1);assert.ok(s.z<0,'holds until 6 pt');s.move(1,84,676,7.2);assert.equal(s.z,0);
 s.move(1,84,642,7.3);assert.ok(Math.abs(s.z+1)<1e-9,'full walk at 40 pt');
});
test('running asks for 90 ms past the rim, longer when crouched, and never begins sideways or backwards',()=>{
 for(const [crouching,want] of [[false,6],[true,15]] as const){const s=new FloatingStick();s.down(1,84,682,0);s.move(1,84,602,.2);let t=.2,n=0;while(!s.run&&n<40){s.step(t,1/60,crouching);t+=1/60;n++;}assert.equal(n,want);
  s.move(1,154,682,t);s.step(t,1/60);assert.ok(s.run,'steering keeps the run');s.move(1,146,682,t);s.step(t,1/60);assert.ok(s.run,'and lasts down to 58 pt');s.move(1,141,682,t);s.step(t,1/60);assert.ok(!s.run,'inside 58 pt it is a walk again');}
 for(const [dx,dy] of [[90,0],[-90,0],[0,90],[70,70],[-70,70]]){const s=new FloatingStick();s.down(1,200,600,0);run(s,0,.8,u=>[200+dx*Math.min(1,u/.5),600+dy*Math.min(1,u/.5)]);assert.ok(!s.run&&s.takeYank()===0,`${dx},${dy}`);}
 for(const [deg,runs] of [[55,true],[-55,true],[66,false],[-66,false]] as const){const s=new FloatingStick(),a=deg*Math.PI/180;s.down(1,200,600,0);s.move(1,200+85*Math.sin(a),600-85*Math.cos(a),.1);for(let t=.1;t<.4;t+=1/60)s.step(t,1/60);assert.equal(s.run,runs,`${deg} degrees off forward`);}
 const long=new FloatingStick();long.down(1,84,700,0);run(long,0,1,u=>[84,700-300*u]);assert.ok(Math.abs(Math.hypot(long.fx-long.ox,long.fy-long.oy)-100)<1e-6,'the ring follows on a leash');
});
const pull=(ms:number,hz:number,side=6)=>{const s=new FloatingStick();s.down(1,184,600,0);run(s,.3,.3+ms/1000+1/hz,u=>[184+side*Math.min(1,(u-.3)/(ms/1000)),600+90*Math.min(1,(u-.3)/(ms/1000))],hz);return s;};
test('a yank straight back turns, a slow pull only steps back',()=>{
 for(const hz of [60,120,240]){
  for(const ms of [50,80,120,140]){const s=pull(ms,hz);assert.equal(s.takeYank(),-1,`${ms} ms at ${hz}`);assert.equal(s.takeYank(),0);assert.ok(!s.run&&s.z<-.95,'the ring is planted anew and reads forward');}
  for(const ms of [220,260,400,900]){const s=pull(ms,hz);assert.equal(s.takeYank(),0,`${ms} ms at ${hz}`);assert.ok(s.z>.95);}
 }
 assert.equal(pull(80,60,-6).takeYank(),1);assert.equal(pull(80,60,88).takeYank(),0,'45 degrees off is a dodge');
 const held=pull(80,60);let t=.4,n=0;while(!held.run&&n<30){held.step(t,1/60);t+=1/60;n++;}assert.ok(n<=6,'yank and hold runs away');
 const flick=pull(80,60);flick.up(1,.4);flick.step(.42,1/60);assert.ok(flick.x===0&&flick.z===0&&!flick.run,'a flick is only a look behind');
 const runner=new FloatingStick();runner.down(1,184,600,0);run(runner,0,.4,()=>[184,510]);assert.ok(runner.run);run(runner,.41,.5,u=>[184,510+(u-.41)*2200]);assert.equal(runner.takeYank(),0,'not out of a run');
});
test('a thumb that has long rested sends nothing before it yanks, and a slow machine sends little of the way',()=>{
 for(const hz of [20,30,60,120])for(const far of [90,130,200])for(const ms of [50,100]){const s=new FloatingStick(),n=Math.max(1,Math.round(ms/1000*hz));let turn=0;s.down(1,184,400,0);for(let i=1;i<=n;i++){s.move(1,184+4*i/n,400+far*i/n,2+i/hz);turn||=s.takeYank();}assert.equal(turn,-1,`${far} pt in ${ms} ms at ${hz}`);}
 for(const hz of [30,60,120]){const s=new FloatingStick();let turn=0;s.down(1,184,400,0);for(let i=1;i<=hz*.4;i++){s.move(1,184,400+90*i/(hz*.4),2+i/hz);turn||=s.takeYank();}assert.equal(turn,0,`a slow pull after a rest at ${hz}`);}
 const jump=new FloatingStick();jump.down(1,184,400,0);jump.move(1,184,404,1);jump.move(1,184,530,1.1);assert.equal(jump.takeYank(),-1,'past the leash in one event');
 // From 24 to 76 points in 110 ms on a panel of 240 Hz: 27 events, and the first of them still counts.
 const fine=new FloatingStick();let turn=0;fine.down(1,184,400,0);for(let i=0;i<=60;i++){fine.move(1,184,400+Math.min(90,i*2),1+i/240);turn||=fine.takeYank();}assert.equal(turn,-1);
});
test('a short lift keeps the run, a longer one ends it, a clear ends it at once',()=>{
 const s=new FloatingStick();s.down(1,84,682,0);run(s,.1,.3,()=>[84,600]);assert.ok(s.run);s.up(1,.3);s.step(.4,1/60);assert.ok(s.run&&s.z<-.99);s.down(2,60,700,.5);assert.ok(s.run&&s.z<-.99);s.move(2,60,700,.52);s.step(.52,1/60);assert.ok(s.run);
 s.up(2,.6);s.step(.86,1/60);assert.ok(!s.run&&s.z===0);
 const c=new FloatingStick();c.down(1,84,682,0);run(c,.1,.3,()=>[84,600]);c.clear();c.move(1,84,590,.31);c.step(.32,1/60);assert.ok(!c.run&&c.z===0&&c.id===null);
});
test('with 走る as a button distance never runs',()=>{
 const s=new FloatingStick();s.mode='button';s.down(1,84,682,0);run(s,.1,1,()=>[84,590]);assert.ok(!s.run);s.latch=true;s.step(1.1,1/60);assert.ok(s.run);s.move(1,84,680,1.12);s.step(1.12,1/60);assert.ok(!s.run,'standing');s.move(1,84,600,1.14);s.step(1.14,1/60);assert.ok(s.run);s.up(1,1.2);s.step(2.1,1/60);assert.ok(!s.run&&!s.latch);
 const first=new FloatingStick();first.mode='button';let t=5;const wait=(for_:number)=>{for(const end=t+for_;t<end;t+=1/60)first.step(t,1/60);};wait(.1);first.latch=true;wait(.5);first.down(1,84,682,t);first.move(1,84,640,t);wait(.1);assert.ok(first.run,'pressed by the walking hand just before it sets off');
 first.move(1,84,682,t);wait(.4);first.move(1,84,640,t);wait(.05);assert.ok(first.run,'a short stop');first.move(1,84,682,t);wait(1);assert.ok(!first.latch,'a rest ends it, also with the thumb on the glass');
});
