import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {CardInput} from '../app/card-input.ts';
import {pressedAt,REST,rested,replay,type PressEvent} from '../app/press-clock.ts';
import {lanternsLit} from '../app/seals.ts';
const HOLD=.45,FRAMES=[4,16.7,33,70,100,140,250,500,900];
/** Plays a list of pointer events through frames of one length, exactly as the cards do. */
const play=(frame:number,events:readonly PressEvent[],until=4000,held:(t:number)=>boolean=t=>{let on=false;for(const e of events)if(e.at<=t&&e.press)on=e.press==='down';return on;},late=0)=>{
 const input=new CardInput(3,HOLD);let was=false,confirmed:number|null=null,at=-1,seen=0;
 for(let last=0,now=late+frame;now<=until&&confirmed===null;last=now,now+=frame){const due=events.slice(seen).filter(e=>e.at<=now);seen+=due.length;
  was=replay(last,now,due,was,held(now),(e,holding,dt)=>{const r=input.update({move:0,down:e?.press==='down',up:e?.press==='up',pick:e?.pick??null,back:!!e?.back,holding},dt);if(r.confirmed!==null){confirmed=r.confirmed;at=now;}return r.confirmed!==null;});}
 return {confirmed,at,input};};
const press=(from:number,ms:number,pick=1):PressEvent[]=>[{at:from,pick,press:'down'},{at:from+ms,press:'up'}];
test('a press binds after the same time in frames of every length',()=>{for(const frame of FRAMES)for(const late of [0,3,frame*.37,frame*.81]){
 const long=play(frame,press(1200,HOLD*1000+15),4000,undefined,late);assert.equal(long.confirmed,1,`${frame} ms frames: a full hold binds`);assert.ok(long.at-1200<=HOLD*1000+15+frame+1,'and not a frame later than it must');
 const short=play(frame,press(1200,HOLD*1000-15),4000,undefined,late);assert.equal(short.confirmed,null,`${frame} ms frames: a short press does not bind`);assert.equal(short.input.primed,1,'it primes the card');}});
test('a second press binds, even when both fall into one frame',()=>{for(const frame of FRAMES)assert.equal(play(frame,[...press(1200,60,2),...press(1330,60,2)]).confirmed,2,frame+' ms');});
test('moving to another card between two presses does not bind',()=>{for(const frame of FRAMES){const r=play(frame,[...press(1200,60,0),...press(1330,60,1)]);assert.equal(r.confirmed,null,frame+' ms');assert.equal(r.input.primed,1);}});
test('a key that is looked at once per frame counts only what was surely held',()=>{for(const frame of [16.7,100,250,500]){
 const down:PressEvent[]=[{at:1200,pick:0},{at:1200,press:'down'}];
 assert.equal(play(frame,down,6000,t=>t>=1200&&t<1200+HOLD*1000+2*frame+20).confirmed,0,frame+' ms: held');
 assert.equal(play(frame,down,6000,t=>t>=1200&&t<1200+Math.min(frame,HOLD*500)).confirmed,null,frame+' ms: let go');}});
test('the press that offered the beads does not bind while it is still down',()=>{for(const frame of FRAMES){const input=new CardInput(3,HOLD);let hit=false,was=true;for(let last=0,now=frame;now<3000;last=now,now+=frame)was=replay(last,now,[],was,true,(e,holding,dt)=>{hit||=input.update({move:0,down:false,up:false,pick:null,back:false,holding},dt).confirmed!==null;return hit;});assert.equal(hit,false);assert.equal(input.ready,false);}});
test('no slice is longer than the cards accept and nothing runs backwards',()=>{let sum=0;replay(0,730,[{at:-50,press:'down'},{at:9999,press:'up'}],false,false,(_,__,dt)=>{assert.ok(dt>=0&&dt<=.1);sum+=dt;return false;});assert.ok(Math.abs(sum-.73)<1e-6);});
test('a press that still belongs to the run does not leave the result; lanterns stand for ninths that are done',()=>{
 assert.ok(!rested(1000,1690,REST.result)&&rested(1000,1701,REST.result));assert.ok(!rested(0,299,REST.again)&&rested(0,300,REST.again));
 assert.deepEqual([NaN,-1,0,.11,1/9,.5,8/9,.999,1,2].map(lanternsLit),[0,0,0,0,1,4,8,8,9,9]);
});
test('a double click stays a double click behind a long frame',()=>{
 // Heard a second apart, pressed 120 ms apart: the question of the book may not be answered by it.
 const first=pressedAt({nativeEvent:{timeStamp:5000}}),second=pressedAt({nativeEvent:{timeStamp:5120}});assert.ok(!rested(first,second,REST.again));
 assert.ok(rested(first,pressedAt({nativeEvent:{timeStamp:5300}}),REST.again));assert.ok(pressedAt({nativeEvent:{timeStamp:0}})>0,'an event without a time counts as now');
 const book=readFileSync(new URL('../app/pause-book.tsx',import.meta.url),'utf8'),result=readFileSync(new URL('../app/result.tsx',import.meta.url),'utf8');
 assert.match(book,/onClick=\{e=>\{const now=pressedAt\(e\)/);assert.match(result,/onPointerDownCapture=\{e=>\{shy\.current=early\(pressedAt\(e\)\)/);
});
