import test from 'node:test';
import assert from 'node:assert/strict';
import {sanitizeGuidance} from '../app/guidance.ts';
import {HudLoop,type HintFacts} from '../app/hud-loop.ts';
import {createMotionBus} from '../app/hud-motion.ts';
import {INITIAL_HUD,createStore} from '../app/hud-store.ts';
import {DEFAULTS} from '../app/preferences.ts';
import {fakeWorld} from './fake-night.ts';
const facts:HintFacts={eyes:0,pressure:0,door:false,bellDistance:null,lantern:false,lanternRead:false,blueDoor:false,inked:0};
const make=()=>{
 const w=Object.assign(fakeWorld(),{hintFacts:()=>facts}),store=createStore(INITIAL_HUD),bus=createMotionBus();let told=0;store.subscribe(()=>{told++;});
 const loop=new HudLoop(store,bus,sanitizeGuidance(null),{gallery:false,prefs:()=>DEFAULTS});
 const run=(seconds:number,metres=.05)=>{for(let i=0;i<seconds*60;i++)loop.frame(1/60,w,{yaw:0,x:0,z:0},{device:'kbm',mapOpen:false,metres});};
 return {w,store,loop,run,told:()=>told};
};
test('a quiet minute of walking asks for fewer than twelve renders',()=>{const g=make();g.run(20);const before=g.told();g.run(60);assert.ok(g.told()-before<12,String(g.told()-before));});
test('a lantern is told, a refused press answered, a capture silences both and then teaches',()=>{
 const g=make(),now=()=>g.store.get();g.run(5);
 g.loop.cues([{kind:'lantern',act:'lit',colour:'blue',count:2,lean:null,kana:'わ',upstairs:false,spent:false}],g.w);g.run(.1);assert.match(now().notice!.text,/^わの辻/);g.run(4);assert.equal(now().notice!.key,'fire');
 g.loop.reply('noBell');assert.equal(now().hand!.kind,'reply');g.run(1.7);assert.notEqual(now().hand?.kind,'reply');
 g.loop.capture({dropped:2,scattered:0,items:false,cause:'light'});g.run(1);assert.ok(now().caught);assert.equal(now().notice,null);g.run(2.4);assert.equal(now().caught,null);assert.equal(now().notice!.key,'lesson');
});
