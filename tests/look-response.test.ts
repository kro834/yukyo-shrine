import test from 'node:test';import assert from 'node:assert/strict';
import {LOOK,LookResponse,shapeStick} from '../app/look-response.ts';
import {DEFAULTS,sanitizePreferences,startupPreferences} from '../app/preferences.ts';
import {viewDelta} from '../app/view-controls.ts';
const DEG=180/Math.PI,plain={sensitivity:1,invertY:false};
const run=(x:number,y:number,seconds:number,fps:number,l=new LookResponse(),o=plain)=>{let yaw=0,pitch=0,last={yaw:0,pitch:0};for(let i=0;i<Math.round(seconds*fps);i++){last=l.step(x,y,1/fps,o);yaw+=last.yaw;pitch+=last.pitch;}return {yaw,pitch,rate:last.yaw*fps*DEG,l};};
test('the curve: slow near the middle, 39 at half, 155 at the rim, 263 °/s after .4 s there',()=>{
 for(const [raw,rate] of [[.5,39],[.75,94],[.9,135]] as const)assert.ok(Math.abs(Math.abs(run(raw,0,.3,240).rate)-rate)<3,raw+': '+run(raw,0,.3,240).rate);
 assert.ok(Math.abs(Math.abs(run(1,0,.1,240).rate)-155)<8);assert.ok(Math.abs(Math.abs(run(1,0,.7,240).rate)-263)<2);
});
test('a half turn takes .80–.84 s at every frame rate',()=>{
 for(const fps of [30,60,144]){const l=new LookResponse();let a=0,t=0;while(a<Math.PI){const d=Math.abs(l.step(1,0,1/fps,plain).yaw);if(a+d>=Math.PI){t+=(Math.PI-a)/d/fps;break;}a+=d;t+=1/fps;}assert.ok(t>=.80&&t<=.84,fps+': '+t);}
 const slow=run(1,0,1,30).yaw,fast=run(1,0,1,144).yaw;assert.ok(Math.abs(slow/fast-1)<.02);
});
test('the first frame already turns, and letting go is over in a blink',()=>{
 const l=new LookResponse();assert.ok(Math.abs(l.step(1,0,1/60,plain).yaw)*DEG>.5);
 run(1,0,.6,60,l);const out=Math.abs(run(0,0,.25,60,l).yaw)*DEG;assert.ok(out<3.5,'run-out '+out);assert.deepEqual(l.step(0,0,1/60,plain),{yaw:0,pitch:0});
 run(1,0,.6,60,l);l.reset();assert.deepEqual(l.step(0,0,1/60,plain),{yaw:0,pitch:0});
});
test('leaving the rim for one frame starts the boost again',()=>{
 const l=run(1,0,.6,60).l;l.step(.8,0,1/60,plain);const again=Math.abs(run(1,0,.09,60,l).rate);assert.ok(again<200,'rate '+again);
});
test('drift is nothing, diagonals keep their direction, a sweep keeps the horizon',()=>{
 assert.deepEqual(shapeStick(.06,-.08),{x:0,y:0});assert.deepEqual(new LookResponse().step(.06,-.08,1/60,plain),{yaw:0,pitch:0});
 const d=shapeStick(.6,.6);assert.ok(Math.abs(d.x-d.y)<1e-12&&d.x>0);assert.equal(shapeStick(.9,.1).y,0);assert.ok(shapeStick(1,1).x<=1);
 assert.deepEqual(shapeStick(NaN,1),{x:0,y:0});assert.ok(LOOK.inner<LOOK.outer);
});
test('sensitivity scales, invert turns only the pitch, signs are those of the camera',()=>{
 const a=run(.7,.7,.5,60),b=run(.7,.7,.5,60,new LookResponse(),{sensitivity:2,invertY:true});assert.ok(a.yaw<0&&a.pitch<0);assert.ok(Math.abs(b.yaw/a.yaw-2)<.02);assert.ok(Math.abs(b.pitch/a.pitch+2)<.02);
});
test('mouse .0014 and touch .0045 rad on both axes',()=>{
 const m=viewDelta('mouse',100,100,DEFAULTS),t=viewDelta('touch',100,100,DEFAULTS);assert.ok(Math.abs(m.yaw+.14)<1e-12&&m.yaw===m.pitch);assert.ok(Math.abs(t.yaw+.45)<1e-12);
});
test('a tuned old setup keeps its speed, once; the untouched one gets the new defaults',()=>{
 const old={stickSensitivity:1.6,touchSensitivity:1.5,mouseSensitivity:2,fov:80,brightness:1.15,quality:'high'};
 const p=sanitizePreferences(old);assert.equal(p.stickSensitivity,1);assert.equal(p.mouseSensitivity,2.85);assert.equal(p.touchSensitivity,1.5);assert.equal(p.fov,80);
 assert.deepEqual(sanitizePreferences(JSON.parse(JSON.stringify(p))),p);assert.deepEqual(sanitizePreferences({...old,stickSensitivity:1,mouseSensitivity:1,touchSensitivity:1,fov:70}),DEFAULTS);
 assert.equal(sanitizePreferences({...old,stickSensitivity:3,mouseSensitivity:3}).mouseSensitivity,3);
});
test('new options: bounded, chosen from their lists, and the system may ask for less motion',()=>{
 const p=sanitizePreferences({hud:'none',textScale:2,vibration:4,touchScale:.2,sprintMode:'toggle',crouchMode:'hold',padGlyphs:'letters',touchRun:'button',hints:'no',touchMirror:true});
 assert.deepEqual([p.hud,p.textScale,p.vibration,p.touchScale,p.sprintMode,p.crouchMode,p.padGlyphs,p.touchRun,p.hints,p.touchMirror],['auto',1,1,.8,'toggle','hold','letters','button',true,true]);
 assert.equal(startupPreferences(null,false).lessMotion,false);assert.equal(startupPreferences(null,true,true).lessMotion,true);assert.equal(startupPreferences({lessMotion:false},false,true).motionRule,'full');
});
test('straight up is 1.8 rad/s, without the boost of the rim',()=>{const l=new LookResponse();let d={yaw:0,pitch:0};for(let i=0;i<60;i++)d=l.step(0,-1,1/60,plain);assert.ok(Math.abs(d.pitch*60-1.8)<1e-6);assert.equal(d.yaw,0);});
test('the defaults of the new options',()=>{
 const {hud,textScale,hints,vibration,softFlash,lessMotion,motionRule,sprintMode,crouchMode,touchMirror,touchScale,touchRun,padGlyphs,revision}=sanitizePreferences(null);
 assert.deepEqual({hud,textScale,hints,vibration,softFlash,lessMotion,motionRule,sprintMode,crouchMode,touchMirror,touchScale,touchRun,padGlyphs,revision},{hud:'auto',textScale:1,hints:true,vibration:.7,softFlash:false,lessMotion:false,motionRule:'auto',sprintMode:'hold',crouchMode:'toggle',touchMirror:false,touchScale:1,touchRun:'ring',padGlyphs:'auto',revision:2});
});
