import test from 'node:test';import assert from 'node:assert/strict';
import {DeviceTracker,firstDevice} from '../app/input-device.ts';
import {allowExploration} from '../app/input-actions.ts';
const pad=(stick:number,edge=false)=>({kind:'pad' as const,edge,stick});
const travel=(px:number)=>({kind:'mouse-move' as const,travel:px});
test('a phone starts with thumbs, everything with a fine pointer starts with keys',()=>{
 assert.equal(firstDevice(true,false),'touch');assert.equal(firstDevice(true,true),'kbm');assert.equal(firstDevice(false,true),'kbm');assert.equal(firstDevice(false,false),'kbm');
});
test('a drifting stick never takes the device, and never keeps the mouse from taking it',()=>{
 const d=new DeviceTracker('kbm');let t=0;
 for(;t<10;t+=1/60)assert.equal(d.signal(pad(.2),t),false);
 assert.equal(d.current,'kbm');
 d.signal(pad(0,true),t);assert.equal(d.current,'pad');
 for(let i=0;i<120;i++)d.signal(pad(.2),t+=1/60);
 assert.equal(d.signal(travel(24),t),true);assert.equal(d.current,'kbm');
});
test('one button edge or two polls of a pushed stick switch to the pad',()=>{
 const d=new DeviceTracker('kbm');assert.equal(d.signal(pad(.9),0),false);assert.equal(d.signal(pad(0),.016),false);
 assert.equal(d.signal(pad(.9),.032),false);assert.equal(d.signal(pad(.9),.048),true);assert.equal(d.current,'pad');
 assert.equal(new DeviceTracker('touch').signal(pad(0,true),0),true);
});
test('24 px of mouse travel inside .3 s, only once the pad has rested',()=>{
 const fresh=()=>{const d=new DeviceTracker('kbm');d.signal(pad(0,true),0);return d;};
 let d=fresh();assert.equal(d.signal(travel(23),2),false);assert.equal(d.current,'pad');
 d=fresh();assert.equal(d.signal(travel(12),2),false);assert.equal(d.signal(travel(12),2.1),true);
 d=fresh();d.signal(travel(12),2);assert.equal(d.signal(travel(12),2.31),false,'two nudges far apart');
 d=fresh();d.signal(pad(.9),5);assert.equal(d.signal(travel(400),5.399),false,'399 ms after a stick');assert.equal(d.signal(travel(400),6.49),false);assert.equal(d.signal(travel(24),6.51),true);
});
test('a key or a click returns at once; a touch even straight after another change',()=>{
 const d=new DeviceTracker('kbm');d.signal(pad(0,true),0);assert.equal(d.signal({kind:'key'},.2),false,'half a second between two changes');
 assert.equal(d.signal({kind:'key'},.6),true);assert.equal(d.current,'kbm');
 assert.equal(d.signal({kind:'touch'},.61),true);assert.equal(d.current,'touch');
 assert.equal(d.signal({kind:'mouse-button'},1.2),false,'the click a browser replays after a tap');assert.equal(d.signal({kind:'mouse-button'},1.4),true);
});
test('a pad that is gone hands back what was used before it',()=>{
 for(const first of ['touch','kbm'] as const){const d=new DeviceTracker(first);d.signal(pad(0,true),1);assert.equal(d.signal({kind:'pad-lost'},1.1),true);assert.equal(d.current,first);assert.equal(d.signal({kind:'pad-lost'},1.2),false);}
});
test('a mapper is seen only when the pointer moves together with a pushed stick',()=>{
 const apart=new DeviceTracker('kbm');for(let i=0;i<60;i++){apart.signal(pad(0),i/60);apart.signal(travel(20),i/60);}assert.equal(apart.mapperSeen,false);
 const slow=new DeviceTracker('kbm');for(let i=0;i<60;i++){slow.signal(pad(.9),i/60);slow.signal(travel(1),i/60);}assert.equal(slow.mapperSeen,false);
 const mapped=new DeviceTracker('kbm');for(let i=0;i<6;i++){mapped.signal(pad(.9),i/60);mapped.signal(travel(8),i/60);}assert.equal(mapped.mapperSeen,true);
 assert.equal(mapped.current,'pad','and its mouse events do not take the pad away');assert.equal(mapped.signal({kind:'mouse-button'},.7),false);
});
test('broken numbers change nothing',()=>{
 const d=new DeviceTracker('kbm');assert.equal(d.signal(pad(NaN),0),false);assert.equal(d.signal(pad(1,true),NaN),false);assert.equal(d.signal(travel(NaN),1),false);assert.equal(d.current,'kbm');
});
test('the thresholds themselves: .36 of stick takes the device, .34 never does; a lost pad returns to the hand used last, not first',()=>{
 for(const [stick,next] of [[.36,'pad'],[.34,'kbm']] as const){const d=new DeviceTracker('kbm');for(let i=0;i<9;i++)d.signal(pad(stick),i/60);assert.equal(d.current,next);}
 const d=new DeviceTracker('kbm');d.signal({kind:'touch'},1);d.signal(pad(0,true),2);assert.equal(d.current,'pad');d.signal({kind:'pad-lost'},3);assert.equal(d.current,'touch');
});
test('a pad waits for a captured cursor only where it has to',()=>{
 assert.equal(allowExploration('gamepad',false,true,false),false);assert.equal(allowExploration('gamepad',false,true,false,false),true);assert.equal(allowExploration('gamepad',true,true,true,false),false);assert.equal(allowExploration('gamepad',false,false,true,false),false);
});
