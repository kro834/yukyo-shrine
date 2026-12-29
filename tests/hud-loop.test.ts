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
 const run=(seconds:number,metres=.05,mapOpen=false)=>{for(let i=0;i<seconds*60;i++)loop.frame(1/60,w,{yaw:0,x:0,z:0},{device:'kbm',mapOpen,metres});};
 return {w,store,loop,run,told:()=>told};
};
test('a quiet minute of walking asks for fewer than twelve renders',()=>{const g=make();g.run(20);const before=g.told();g.run(60);assert.ok(g.told()-before<12,String(g.told()-before));});
test('a lantern is told, a refused press answered, a capture silences both and then teaches',()=>{
 const g=make(),now=()=>g.store.get();g.run(5);
 g.loop.cues([{kind:'lantern',act:'lit',colour:'blue',count:2,lean:null,kana:'わ',upstairs:false,spent:false}],g.w);g.run(.1);assert.match(now().notice!.text,/^わの辻/);g.run(4);assert.equal(now().notice!.key,'fire');
 g.loop.reply('noBell');assert.equal(now().hand!.kind,'reply');g.run(1.7);assert.notEqual(now().hand?.kind,'reply');
 g.loop.capture({dropped:2,scattered:0,items:false,cause:'light'});g.run(1);assert.ok(now().caught);assert.equal(now().notice,null);g.run(2.4);assert.equal(now().caught,null);assert.equal(now().notice!.key,'lesson');
});
test('no lesson is written over the card of a note',()=>{
 const g=make(),now=()=>g.store.get();let first=0;while(!now().hand&&first++<1200)g.run(.1);assert.equal(now().hand?.kind,'hint');
 const h=make();h.run(first/10-.5);h.loop.cues([{kind:'note',id:'shrine-1'}],h.w);h.run(.1);assert.ok(h.store.get().note);let seen=0;while(!h.store.get().hand&&seen++<1200)h.run(.1);
 assert.ok(h.store.get().hand);assert.equal(h.store.get().note,null);
});
test('an answer that the last night has overtaken is taken back, and the map takes the place of the name',()=>{
 const g=make();g.run(5);g.loop.cues([{kind:'gold-touch'}],g.w);assert.equal(g.store.get().hand?.kind,'reply');g.loop.cues([{kind:'finale',foe:'hatred'}],g.w);g.run(.1);assert.notEqual(g.store.get().hand?.kind,'reply');
 const h=make();h.run(1);assert.equal(h.store.get().intro,true);h.loop.frame(1/60,h.w,{yaw:0,x:0,z:0},{device:'kbm',mapOpen:true,metres:0});assert.equal(h.store.get().intro,false);
});
test('one thing to read at a time: a line waits for the card, the card waits for danger',()=>{
 const g=make(),now=()=>g.store.get();g.run(5);g.loop.cues([{kind:'note',id:'shrine-1',clue:'鐘'},{kind:'lantern',act:'lit',colour:'blue',count:2,lean:null,kana:'わ',upstairs:false,spent:false}],g.w);
 g.run(3);assert.deepEqual(now().note,{id:'shrine-1',clue:'鐘'});assert.equal(now().notice,null);
 g.loop.cues([{kind:'finale',foe:'hatred'}],g.w);g.run(.1);assert.equal(now().notice?.rank,3);assert.equal(now().note,null);
 let waited=0;while(!now().note&&waited++<200)g.run(.1);assert.ok(now().note,'the card comes back');assert.equal(now().notice,null);g.run(3.2);assert.equal(now().note,null);assert.ok(now().notice,'and then the line');
});
test('a press ends the overlay once it has been seen, and the lesson follows at once',()=>{
 const g=make();g.run(1);assert.equal(g.loop.dismiss(),false,'nothing to end');g.loop.capture({dropped:0,scattered:0,items:true,cause:'steps'});g.run(.5);assert.equal(g.loop.dismiss(),false);assert.ok(g.store.get().caught);
 g.run(.4);assert.equal(g.loop.dismiss(),true);assert.equal(g.store.get().caught,null);g.run(.1);assert.equal(g.store.get().notice!.key,'lesson');assert.equal(g.loop.dismiss(),false);g.run(12);g.run(3);assert.equal(g.store.get().notice,null,'told once');
});
test('the warning of the bell is always said: by the hint, or behind the open map by the line at the top',()=>{
 const bell=(mapOpen:boolean)=>{const g=make();g.run(5,.05,mapOpen);g.w.state.night={phase:0,state:'warning',left:12,warningIn:0};g.loop.cues([{kind:'bell',beat:'warning',count:1}],g.w);g.run(.5,.05,mapOpen);const {notice,hand}=g.store.get();return [notice?.key??null,hand?.kind??null];};
 assert.deepEqual(bell(false),[null,'hint']);assert.deepEqual(bell(true),['bell',null]);
});
test('in a nightmare the light hides the way home, and that is said three times',()=>{
 const g=make();g.w.state.mode='nightmare';let said=0;
 const carry=(blue:number,lit=true)=>{g.w.state.collection.blue=blue;g.w.state.lit=lit;g.run(1);if(g.store.get().notice?.text==='灯りを消せば、鳥居が見える')said++;g.run(9);};
 carry(0);assert.equal(said,0);carry(1);assert.equal(said,1);carry(2);assert.equal(said,1,'one more bead is no news');carry(2,false);assert.equal(said,1);carry(2);carry(0);carry(1);assert.equal(said,3);carry(0);carry(1);assert.equal(said,3);
 const n=make();n.w.state.collection.blue=1;n.run(3);assert.notEqual(n.store.get().notice?.key,'torii','elsewhere the gate shows in the light');
});
test('one broken frame leaves nothing behind',()=>{
 const g=make();g.run(5);g.loop.capture({dropped:1,scattered:0,items:false,cause:'near'});
 for(const dt of [NaN,-1,0])g.loop.frame(dt,g.w,{yaw:NaN,x:0,z:0},{device:'kbm',mapOpen:false,metres:NaN});
 g.run(3.4);assert.equal(g.store.get().caught,null);assert.equal(g.store.get().notice!.key,'lesson');
});
