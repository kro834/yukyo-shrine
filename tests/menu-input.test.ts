import test from 'node:test';
import assert from 'node:assert/strict';
import {MenuInput,type NavMove} from '../app/menu-input.ts';
import {neighbour} from '../app/menu-focus.ts';
const pad=(...down:number[])=>Array.from({length:18},(_,i)=>Number(down.includes(i))),REST={x:0,y:0};
const listen=(m:MenuInput)=>{const heard:NavMove[]=[];m.subscribe(x=>heard.push(x));return heard;};
test('a held stick moves once, waits 350 ms and then repeats every 110 ms',()=>{
 const m=new MenuInput();let t=0;const at:number[]=[];m.subscribe(x=>{assert.equal(x,'down');at.push(Math.round(t*1000));});
 for(let ms=0;ms<=800;ms+=5){t=ms/1000;m.pad(pad(),{x:.1,y:.9},t,false);}
 assert.deepEqual(at,[0,350,460,570,680,790]);
});
test('the stick lets go below the point where it took hold, and the cross repeats alike',()=>{
 const m=new MenuInput(),h=listen(m);m.pad(pad(),{x:.6,y:0},0,false);m.pad(pad(),{x:.45,y:.1},.05,false);m.pad(pad(),{x:.5,y:0},.1,false);assert.deepEqual(h,['right']);
 m.pad(pad(),{x:.2,y:0},.15,false);m.pad(pad(),{x:.6,y:0},.2,false);assert.deepEqual(h,['right','right']);
 m.pad(pad(),REST,.25,false);m.pad(pad(12),REST,.3,false);m.pad(pad(12),REST,.64,false);assert.equal(h.length,3);m.pad(pad(12),REST,.66,false);assert.deepEqual(h.slice(2),['up','up']);
});
test('confirm and back change places on the pad only; shoulders turn leaves',()=>{
 const m=new MenuInput(),h=listen(m);
 for(const [b,swap] of [[0,false],[1,false],[0,true],[1,true],[4,true],[5,true],[9,false]] as const){m.pad(pad(b),REST,0,swap);m.pad(pad(),REST,0,swap);}
 m.key('Enter',true);m.key('Enter',false);m.key('Escape',true);
 assert.deepEqual(h,['confirm','back','back','confirm','prev','next','back','confirm','back']);
});
test('what was held when a screen opened says nothing until it was let go',()=>{
 const m=new MenuInput(),h=listen(m);m.key('KeyE',true);m.key('Enter',true);h.length=0;m.block();assert.equal(m.holding,true);
 m.pad(pad(0,1),{x:0,y:1},0,false);m.key('Enter',true);assert.deepEqual(h,[]);assert.equal(m.holding,true);
 m.key('Enter',false);m.pad(pad(1),{x:0,y:1},.6,false);assert.equal(m.holding,true,'the use button still is down');m.pad(pad(),REST,.7,false);assert.equal(m.holding,true,'and the use key');
 m.key('KeyE',false);assert.equal(m.holding,false);
 m.pad(pad(0),{x:0,y:1},.8,false);assert.deepEqual(h,['down','confirm']);assert.equal(m.holding,true);m.pad(pad(),REST,.9,false);assert.equal(m.holding,false);
 m.key('Space',true);m.clear();assert.equal(m.holding,false,'a window that lost focus never hears the release');
});
test('system key repeat walks but does not press again; foreign keys stay with the page',()=>{
 const m=new MenuInput();assert.equal(m.key('Enter',true),false,'nobody listens');m.clear();const h=listen(m);
 for(let i=0;i<3;i++){assert.equal(m.key('ArrowDown',true),true);assert.equal(m.key('Enter',true),true);}
 assert.deepEqual(h,['down','confirm','down','down']);assert.equal(m.key('Enter',false),true);assert.equal(m.key('KeyQ',true),false);assert.equal(m.key('Tab',true),false);
});
test('the newest screen hears the moves alone; when it goes the one below hears again',()=>{
 const m=new MenuInput(),a=listen(m),b:NavMove[]=[],off=m.subscribe(x=>b.push(x));m.key('ArrowUp',true);off();off();m.key('ArrowDown',true);assert.deepEqual([a,b],[['down'],['up']]);
});
test('while a slot waits for its key the press arrives raw and moves nothing',()=>{
 const m=new MenuInput(),h=listen(m),raw:string[]=[];m.pad(pad(0),REST,0,false);h.length=0;m.key('Enter',true);h.length=0;m.capture(t=>raw.push(t));
 m.key('Enter',true);m.pad(pad(0),REST,.1,false);assert.deepEqual(raw,[],'the press that opened the slot is not its answer');
 m.pad(pad(4),{x:0,y:1},.2,false);assert.equal(m.key('Tab',true),true);assert.deepEqual(raw,['Pad4','Tab']);assert.deepEqual(h,[]);
 m.capture(null);m.pad(pad(4),{x:0,y:1},.3,false);assert.deepEqual(h,[],'the bound button and the leaning stick do not walk on');
});
test('the right stick scrolls 600 px a second at full travel and rests in its dead zone',()=>{
 const m=new MenuInput();let sum=0;m.scroll(d=>{sum+=d;});for(let i=0;i<=60;i++)m.pad(pad(),REST,i/60,false,{x:0,y:1});assert.ok(Math.abs(sum-600)<1,String(sum));
 sum=0;for(let i=61;i<=120;i++)m.pad(pad(),REST,i/60,false,{x:0,y:.15});assert.equal(sum,0);
});
test('the nearest box wins, and a wide row under a grid is reachable from every column',()=>{
 const grid=[0,1,2,3,4,5].map(i=>({left:i%3*110,top:Math.floor(i/3)*110,width:100,height:100})),all=[...grid,{left:0,top:240,width:320,height:50}];
 assert.equal(neighbour(all,0,'right'),1);assert.equal(neighbour(all,1,'down'),4);for(const i of [3,4,5])assert.equal(neighbour(all,i,'down'),6);
 assert.equal(neighbour(all,2,'right'),2);assert.equal(neighbour(all,6,'up'),4);assert.equal(neighbour(all,-1,'up'),0);
});
test('a window that loses the focus forgets its keys, but a button that stays down is no new press',()=>{
 const m=new MenuInput(),h=listen(m);m.pad(pad(),REST,0,false);m.pad(pad(0),{x:0,y:1},.1,false);assert.deepEqual(h,['down','confirm']);
 m.clear();m.pad(pad(0),{x:0,y:1},.2,false);assert.equal(h.length,2,'the pad was asked all the time');
 m.block();m.clear();m.pad(pad(0),REST,.3,false);assert.equal(h.length,2);assert.equal(m.holding,true);m.pad(pad(),REST,.4,false);assert.equal(m.holding,false);m.pad(pad(0),REST,.5,false);assert.equal(h.length,3);
});
