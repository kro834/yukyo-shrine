import test from 'node:test';import assert from 'node:assert/strict';
import {TURN,TurnBack} from '../app/turn-back.ts';
import {Locomotion,worldVelocity} from '../app/locomotion.ts';
const near=(a:number,b:number,e=1e-9,m='')=>assert.ok(Math.abs(a-b)<=e,m+` ${a} ≉ ${b}`);
/** Drives the module like the shell: the heading it returns is the heading it gets back. */
const rig=(fps:number,instant=false)=>{const t=new TurnBack(),r={t,heading:.4,view:.4,level:0,commits:0,clock:0,step(look=0){const s=t.step(1/fps,r.heading,look,instant);r.heading=s.heading;r.view=s.view;r.level=s.level;r.commits+=Number(s.committed);r.clock+=1/fps;return s;},run(seconds:number,look=0){for(let i=0;i<Math.round(seconds*fps);i++)r.step(look);}};return r;};
test('a tap: the view starts on the next frame, the heading follows once, after .22 s, at every rate',()=>{
 for(const fps of [30,60,144]){
  const r=rig(fps);r.t.press(r.heading,0,0);r.step();assert.ok(r.view>.4);assert.equal(r.heading,.4);r.t.release();
  while(!r.commits&&r.clock<1)r.step();assert.ok(r.clock<=TURN.swing+1/fps+1e-9,fps+': '+r.clock);near(r.heading,.4+Math.PI);near(r.view,r.heading);assert.equal(r.t.active,false);r.run(.3);assert.equal(r.commits,1);near(r.heading,.4+Math.PI);assert.equal(r.level,0);
 }
});
test('press and release inside one frame still turn',()=>{const r=rig(60);r.t.press(0,0,0);r.t.release();r.run(.3);assert.equal(r.commits,1);});
test('a hold is a glance: the legs keep their heading, the eyes wander ±60°, letting go looks ahead again in .2 s',()=>{
 for(const fps of [30,60,144]){
  const r=rig(fps);r.t.press(r.heading,0,0);r.run(.5);assert.equal(r.heading,.4);near(r.view,.4+Math.PI);assert.equal(r.level,1);
  r.run(.5,.2);near(r.view,.4+Math.PI+TURN.limit);r.run(.5,-.2);near(r.view,.4+Math.PI-TURN.limit);assert.equal(r.heading,.4);
  r.t.release();r.step();assert.ok(Math.abs(r.view-.4)<Math.PI);r.run(TURN.back+1/fps);near(r.view,.4,1e-6);assert.equal(r.heading,.4);assert.equal(r.commits,0);assert.equal(r.level,0);assert.equal(r.t.active,false);
 }
});
test('the side: along a turn already under way, else along the strafe, else left',()=>{
 for(const [rate,strafe,sign] of [[1,0,1],[-1,0,-1],[-1,-1,-1],[.2,1,-1],[0,-1,1],[0,0,1]] as const){const r=rig(60);r.t.press(0,rate,strafe);r.step();assert.equal(Math.sign(r.view-.4),sign);}
});
test('a yank commits by itself; a second tap in the same breath takes the turn back',()=>{
 const r=rig(60);r.t.yank(-1);r.run(.3);near(r.heading,.4-Math.PI);assert.equal(r.commits,1);
 const s=rig(60);s.t.press(0,0,0);s.t.release();s.run(.1);s.t.press(0,0,0);s.t.release();s.run(.3);near(s.heading,.4,1e-9);near(s.view,.4);
});
test('look input is never lost: during the swing it aims the glance, during the return it steers',()=>{
 const r=rig(60);r.t.press(0,0,0);r.t.release();r.step(.1);r.run(.3);near(r.heading,.4+Math.PI+.1);
 const s=rig(60);s.t.press(0,0,0);s.run(.5);s.t.release();s.step(.1);near(s.heading,.5);
});
test('pressing during the return swings on from where the eyes are',()=>{
 const r=rig(60);r.t.press(0,-1,0);r.run(.5);r.t.release();r.run(.1);const at=r.view;r.t.press(0,1,0);r.step();assert.ok(r.view<at);r.run(.4);near(r.view,.4-Math.PI);
});
test('instant mode and slow hands',()=>{
 const r=rig(60,true);r.t.press(0,0,0);r.step();near(r.view,.4+Math.PI);assert.equal(r.heading,.4);r.t.release();r.step();near(r.heading,.4+Math.PI);
 const s=rig(60);s.t.press(0,0,0);s.run(.4);s.t.release(TURN.tap*1.5);s.step();assert.equal(s.commits,1);const u=rig(60);u.t.press(0,0,0);u.run(.4);u.t.release();u.step();assert.equal(u.commits,0);
});
test('reset in every phase leaves view and heading together',()=>{
 for(const at of [.05,.3,.6]){const r=rig(60);r.t.press(0,0,0);r.run(Math.min(at,.4));if(at>.4){r.t.release();r.run(.05);}r.t.reset();r.step();assert.equal(r.view,.4);assert.equal(r.heading,.4);assert.equal(r.t.active,false);}
});
test('with the body: a glance costs no metre, a commit throws no step',()=>{
 const go=(glance:boolean)=>{const r=rig(60),l=new Locomotion();let d=0;if(glance)r.t.press(0,0,0);for(let i=0;i<120;i++){r.step();d+=worldVelocity(l.step(0,-1,true,true,1/60),r.heading).z/60;}return d;};near(go(true),go(false));
 const r=rig(60),l=new Locomotion();for(let i=0;i<30;i++)l.step(0,-1,true,true,1/60);const before=worldVelocity(l.step(0,-1,true,true,1/60),r.heading);r.t.yank(1);
 for(let i=0;i<30;i++){const old=r.heading,s=r.step();if(s.committed)l.turnBy(s.heading-old);if(r.commits)break;}
 const after=worldVelocity(l.step(0,1,true,true,0),r.heading);near(after.x,before.x,1e-9);near(after.z,before.z,1e-9);
});
test('the swing takes .22 s along t²(3−2t), the way back .20 s',()=>{
 const t=new TurnBack();t.press(0,0,0);assert.ok(Math.abs(t.step(.055,0,0,false).view-Math.PI*.15625)<1e-6);assert.ok(t.step(.16,0,0,false).view<Math.PI-1e-4);near(t.step(.006,0,0,false).view,Math.PI);t.step(.2,0,0,false);
 t.release();t.step(.19,0,0,false);assert.equal(t.active,true);near(t.step(.011,0,0,false).view,0);assert.equal(t.active,false);
});
test('letting go and pressing again before the next frame does not throw the eyes',()=>{
 const t=new TurnBack();t.press(0,0,0);for(let i=0;i<60;i++)t.step(1/60,0,.02,false);const at=t.step(0,0,0,false).view;near(at,Math.PI+TURN.limit);t.release();t.press(0,0,0);near(t.step(0,0,0,false).view,at);
});
