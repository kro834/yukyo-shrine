import test from 'node:test';
import assert from 'node:assert/strict';
import {Hunts,Stands,type Look} from '../scripts/night-hunts.ts';
import type {EnemyRead} from '../app/enemy-manner.ts';
const look=(id:number,read:EnemyRead,o:Partial<Look>={}):Look=>({id,kind:'normal',read,met:false,metres:12,lit:true,from:'round',why:'outrun',...o});
/** `at(t)`: who is where at that second. */
const run=(seconds:number,at:(t:number)=>Look[],caught?:number)=>{const h=new Hunts();for(let k=0;k<seconds*10;k++){const t=k/10;h.step(t,.1,at(t),t===caught);}return h;};
test('stretches less than ten seconds apart are one hunt, farther apart they are two',()=>{
 const twice=(gap:number)=>run(60,t=>[look(1,t>=5&&t<12||t>=12+gap&&t<20+gap?'chase':'search',{why:'door'})]);
 const one=twice(9);assert.equal(one.all.length,1);assert.ok(Math.abs(one.all[0].end-29)<.2);assert.ok(Math.abs(one.all[0].run-15)<.3,'only the seconds with somebody behind him count: '+one.all[0].run);
 const two=twice(11);assert.equal(two.all.length,2);assert.deepEqual(two.all.map(h=>h.how),['door','door']);
});
test('a hunt lasts as long as anybody is after him, and ends the way the last one lost him',()=>{
 const h=run(60,t=>[look(1,t>=5&&t<15?'chase':'patrol',{kind:'fox',why:'door'}),look(2,t>=10&&t<25?t<20?'chase':'trace':'search',{kind:'mire',why:'dark'})]);
 assert.equal(h.all.length,1);assert.deepEqual(h.all[0].kinds,['fox','mire']);assert.equal(h.all[0].how,'dark');assert.ok(Math.abs(h.all[0].end-25)<.2);assert.deepEqual([...h.kinds],['fox','mire']);
});
test('the same mask within half a minute is counted, another one is not',()=>{
 const h=run(90,t=>[look(1,t>=5&&t<10||t>=30&&t<35||t>=80&&t<85?'chase':'patrol',{why:'flash'}),look(2,t>=50&&t<55?'chase':'patrol')]);
 assert.equal(h.again.length,1);assert.equal(h.again[0].id,1);assert.equal(h.again[0].how,'flash');assert.ok(Math.abs(h.again[0].after-20)<.2);assert.equal(h.all.length,4);
});
test('the rest after a hunt runs until somebody is met; whoever gives up and walks off does not end it',()=>{
 const h=run(90,t=>[look(1,t>=5&&t<10?'chase':t<20?'giveup':'patrol',{met:t<21}),look(2,'patrol',{met:t>=60})]);
 assert.ok(Math.abs(h.all[0].rest!-50)<.2,String(h.all[0].rest));
 assert.equal(run(90,t=>[look(1,t>=5&&t<10?'chase':'patrol')]).all[0].rest,null);
});
test('a capture ends the hunt as a capture, and the next one is a new hunt however soon it comes',()=>{
 const h=run(30,t=>[look(1,t>=5&&t<8||t>=12&&t<15?'chase':'patrol')],8);
 assert.equal(h.all.length,2);assert.equal(h.all[0].how,'caught');assert.equal(h.all[1].how,'outrun');
});
test('a mask that stays on one spot is written down with the place, one that is held is not',()=>{
 const s=new Stands(20);for(let t=0;t<60;t++)s.step(t,[{id:1,kind:'warden',x:t<30?4:4+(t-30),z:0,floor:0,what:'patrol'},{id:2,kind:'fox',x:t<40?0:9,z:0,floor:0,what:'held'}]);
 assert.equal(s.all.length,1);assert.equal(s.all[0].id,1);assert.ok(s.all[0].seconds>=29);assert.equal(s.all[0].x,4);
});
