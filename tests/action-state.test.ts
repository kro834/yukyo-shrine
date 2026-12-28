import test from 'node:test';import assert from 'node:assert/strict';
import {ActionState,keyToken,pageKey} from '../app/action-state.ts';
import {DEFAULT_BINDINGS,assign} from '../app/bindings.ts';
import {mappedInput,defaultMapping,normalizePad,type Pad} from '../app/gamepad-input.ts';
const make=()=>new ActionState(DEFAULT_BINDINGS),dt=1/60;
const values=(on:Record<number,number>)=>Array.from({length:18},(_,i)=>on[i]??0);
test('a press and release between two frames counts exactly once',()=>{
 const s=make();s.token('KeyF',true);s.token('KeyF',false);
 assert.equal(s.pressed('light'),true);assert.equal(s.released('light'),true);assert.equal(s.held('light'),false);s.endFrame();assert.equal(s.pressed('light'),false);assert.equal(s.released('light'),false);
 s.token('KeyF',true);s.token('KeyF',true);s.endFrame();s.token('KeyF',true);assert.equal(s.pressed('light'),false,'a repeating key is no new press');assert.equal(s.held('light'),true);
 s.touch('use',true);s.touch('use',false);assert.equal(s.pressed('use'),true);
});
test('two keys for one action release it only when both are up',()=>{
 const s=make();s.token('ShiftLeft',true);s.token('ShiftRight',true);s.endFrame();s.token('ShiftLeft',false);assert.equal(s.held('sprint'),true);assert.equal(s.released('sprint'),false);s.token('ShiftRight',false);assert.equal(s.released('sprint'),true);
});
test('what is already down when play starts waits until it is let go',()=>{
 const s=make();s.token('Space',true);s.pad(values({0:1,7:1}));s.touch('crouch',true);s.blockUntilReleased();
 assert.equal(s.pressed('turn'),false);assert.equal(s.held('turn'),false);assert.equal(s.held('burst'),false);assert.equal(s.anyDown(),false);
 s.pad(values({0:1,7:.2}));assert.equal(s.pressed('turn'),false);s.pad(values({}));s.token('Space',false);s.touch('crouch',false);assert.equal(s.released('turn'),false,'the end of a blocked press is no event either');
 s.pad(values({7:1}));assert.equal(s.pressed('burst'),true);assert.equal(s.anyDown(),true);
});
test('losing focus forgets keys but not a button the pad still reports',()=>{
 const s=make();s.token('KeyW',true);s.pad(values({4:1}));s.clear();assert.deepEqual(s.move(),{x:0,z:0});
 s.pad(values({4:1}));assert.equal(s.pressed('sprint'),false);assert.equal(s.held('sprint'),false);s.pad([]);s.pad(values({4:1}));assert.equal(s.pressed('sprint'),true);
 s.token('KeyW',true);assert.equal(s.move().z,-1);
});
test('Ctrl+R goes to the browser, ⌘ leaves no key hanging',()=>{
 const s=make();s.token('ControlLeft',true);s.token('KeyR',true);assert.equal(s.pressed('item'),false);assert.equal(s.anyDown(),false);s.token('KeyR',false);s.token('ControlLeft',false);s.token('KeyR',true);assert.equal(s.pressed('item'),true);
 s.token('KeyW',true);s.token('MetaLeft',true);assert.equal(s.held('forward'),false);
 const e={code:'KeyR',ctrlKey:false,altKey:false,metaKey:false};assert.equal(keyToken(e),'KeyR');assert.equal(keyToken({...e,ctrlKey:true}),null);assert.equal(keyToken({...e,repeat:true}),null);
 assert.deepEqual(['Tab','Space','Slash','ArrowUp','KeyW','F5'].map(pageKey),[true,true,true,true,false,false]);
});
test('triggers have a slack so that a resting finger does not flicker',()=>{
 const s=make(),seen:boolean[]=[];for(const v of [.2,.26,.2,.13,.11,.2,.3]){s.pad(values({6:v}));seen.push(s.held('timeStop'));}
 assert.deepEqual(seen,[false,true,true,true,false,false,true]);
});
test('Esc opens the menu whatever is bound; arrows look, letters walk',()=>{
 const s=new ActionState(assign(DEFAULT_BINDINGS,'keys','menu',0,'KeyO').bindings);s.token('Escape',true);assert.equal(s.pressed('menu'),true);assert.equal(s.held('menu'),true);s.token('Escape',false);assert.equal(s.released('menu'),true);
 s.token('KeyW',true);s.token('KeyD',true);assert.ok(Math.abs(Math.hypot(s.move().x,s.move().z)-1)<1e-12);assert.ok(s.move().z<0&&s.move().x>0);
 s.token('ArrowLeft',true);assert.deepEqual(s.look(),{x:-.8,y:0});s.token('ArrowUp',true);assert.ok(Math.abs(Math.hypot(s.look().x,s.look().y)-.8)<1e-12);
});
test('hold to run: crouch beats the held button until it is pressed again',()=>{
 const s=make(),frame=(moving=true)=>{const r=s.sprint('hold',moving,dt);s.endFrame();return r;};
 s.token('ShiftLeft',true);assert.equal(frame(),true,'on the very frame of the press');assert.equal(frame(),true);
 s.token('KeyC',true);s.token('KeyC',false);assert.equal(frame(),false);assert.equal(frame(),false);s.token('ShiftLeft',false);assert.equal(frame(),false);s.token('ShiftLeft',true);assert.equal(frame(),true);
});
test('a locked run ends on standing .12 s, a second press, crouch and dropSprint, not on a stumble',()=>{
 for(const [mode,key] of [['toggle','ShiftLeft'],['hold','L3']] as const){
  const s=make(),tap=()=>{if(key==='L3'){s.pad(values({10:1}));s.pad(values({}));}else{s.token(key,true);s.token(key,false);}},frame=(moving=true)=>{const r=s.sprint(mode,moving,dt);s.endFrame();return r;};
  tap();assert.equal(frame(),true);for(let i=0;i<7;i++)assert.equal(frame(false),true,'stumble '+i);assert.equal(frame(true),true);
  for(let i=0;i<7;i++)frame(false);assert.equal(frame(false),false);assert.equal(frame(true),false,'and stays ended');
  tap();assert.equal(frame(),true);tap();assert.equal(frame(),false);
  tap();frame();s.token('KeyC',true);assert.equal(frame(),false);s.token('KeyC',false);
  tap();assert.equal(frame(),true);s.dropSprint();assert.equal(frame(),false);
  tap();for(let i=0;i<30;i++)assert.equal(frame(false),true,'pressed before moving off');assert.equal(frame(true),true);
 }
});
test('crouch: toggle, hold, a tap inside a frame and a release lost to a menu',()=>{
 const s=make(),next=(m:'toggle'|'hold')=>{const r=s.crouch(m);s.endFrame();return r;};
 s.token('KeyC',true);assert.equal(next('toggle'),'toggle');assert.equal(next('toggle'),null);s.token('KeyC',false);assert.equal(next('toggle'),null);
 s.token('KeyC',true);assert.equal(next('hold'),'down');assert.equal(next('hold'),null);s.token('KeyC',false);assert.equal(next('hold'),'up');
 s.token('KeyC',true);s.token('KeyC',false);assert.equal(next('hold'),'down');assert.equal(next('hold'),'up');assert.equal(next('hold'),null);
 s.token('KeyC',true);next('hold');s.blockUntilReleased();assert.equal(next('hold'),'up');
});
test('new bindings act at once and never on what is still held',()=>{
 const s=make();s.token('KeyQ',true);s.endFrame();s.use(assign(DEFAULT_BINDINGS,'keys','light',0,'KeyQ').bindings);assert.equal(s.held('light'),false);s.token('KeyQ',false);s.token('KeyQ',true);assert.equal(s.pressed('light'),true);assert.equal(s.pressed('burst'),false);
});

const raw=(buttons:number,axes:number[],on:number[]=[],mapping='',id='Wireless Controller (Vendor: 054c Product: 0ce6)'):Pad=>({id,mapping,axes,buttons:Array.from({length:buttons},(_,i)=>({pressed:on.includes(i),value:Number(on.includes(i))}))});
const lit=(p:Pad)=>normalizePad(p).flatMap((v,i)=>v>.5?[i]:[]);
test('every pad reads in the standard order, as Chromium maps it',()=>{
 for(let i=0;i<18;i++)assert.deepEqual(lit(raw(18,[0,0,0,0],[i],'standard')),[i]);
 const rest=[0,0,0,-1,-1,0,0,0,0,1.28],report=[2,0,1,3,4,5,6,7,8,9,10,11,16,17];
 report.forEach((to,from)=>assert.deepEqual(lit(raw(14,rest,[from])),[to],'raw report '+from));
 const evdevRest=[0,0,-1,0,0,-1,0,0],evdev=[0,1,3,2,4,5,6,7,8,9,16,10,11];
 evdev.forEach((to,from)=>{if(from!==6&&from!==7)assert.deepEqual(lit(raw(13,evdevRest,[from])),[to],'evdev '+from);});
 assert.deepEqual(lit(raw(13,[0,0,1,0,0,-1,0,0])),[6]);assert.deepEqual(lit(raw(13,[0,0,0,0,0,0,0,0])),[],'untouched triggers read 0, not half');
 const stick=mappedInput(raw(13,[0,0,-1,.8,-.8,-1,0,0]),defaultMapping(raw(13,[0,0,0,0,0,0,0,0])));assert.ok(stick.look.x>0&&stick.look.z<0,'the right stick of that order is 3/4 even before the triggers wake');
});
test('the cross is read from a hat axis and from two axes',()=>{
 const hat=(v:number)=>lit(raw(14,[0,0,0,-1,-1,0,0,0,0,v]));
 assert.deepEqual([-1,-.7143,-.4286,-.1429,.1429,.4286,.7143,1].map(hat),[[12],[12,15],[15],[13,15],[13],[13,14],[14],[12,14]]);assert.deepEqual(hat(1.2857),[]);assert.deepEqual(hat(0),[]);
 assert.deepEqual(lit(raw(14,[0,0,0,-1,-1,0,-1,1])),[13,14]);
});
test('raw sticks are centred, without a dead zone, and absent pads stay neutral',()=>{
 const p=raw(18,[.05,-.5,1,0],[],'standard');assert.deepEqual(mappedInput(p,defaultMapping(p)).raw,{mx:.05,my:-.5,lx:1,ly:0});
 assert.deepEqual(mappedInput(null,null).raw,{mx:0,my:0,lx:0,ly:0});assert.deepEqual(normalizePad({...p,connected:false}),values({}));
 assert.equal(normalizePad({...p,buttons:[{pressed:false,value:0},{pressed:true}]}).length,18);
});
test('the PS button belongs to the console: it starts nothing',()=>{const s=make();s.pad(values({16:1}));assert.equal(s.anyDown(),false);s.endFrame();s.pad(values({16:1,1:1}));assert.equal(s.anyDown(),true);});
test('a half pressed button is none, and every modifier belongs to the browser',()=>{
 const s=make();s.pad(values({1:.5}));assert.equal(s.pressed('use'),false);s.pad(values({1:.51}));assert.equal(s.pressed('use'),true);
 for(const k of ['ctrlKey','altKey','metaKey'])assert.equal(keyToken({code:'KeyR',ctrlKey:false,altKey:false,metaKey:false,[k]:true}),null,k);
});
