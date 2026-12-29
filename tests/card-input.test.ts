import test from 'node:test';
import assert from 'node:assert/strict';
import {CardInput} from '../app/card-input.ts';
type In=Parameters<CardInput['update']>[0];
const IDLE:In={move:0,down:false,up:false,pick:null,back:false,holding:false};
const rest=(c:CardInput)=>{for(let i=0;i<30;i++)assert.equal(c.update(IDLE,.01).confirmed,null);};
/** Presses and holds for `seconds`; answers with what was confirmed. */
const hold=(c:CardInput,seconds:number,extra:Partial<In>={})=>{let r=c.update({...IDLE,...extra,down:true,holding:true},.01).confirmed;for(let i=0;i<Math.round(seconds*100)&&r===null;i++)r=c.update({...IDLE,holding:true},.01).confirmed;return r;};
const lift=(c:CardInput)=>c.update({...IDLE,up:true},.01).confirmed;
test('a confirm that was down before the cards came binds nothing, however long it is held',()=>{
 const c=new CardInput(3,.45);for(let i=0;i<300;i++)assert.equal(c.update({...IDLE,holding:true},.016).confirmed,null);
 assert.equal(c.ready,false);assert.equal(c.progress,0);assert.equal(lift(c),null);
 c.update({...IDLE},.1);assert.equal(hold(c,1),null,'a quarter second must pass after the release');
 lift(c);rest(c);assert.equal(c.ready,true);assert.equal(hold(c,.5),0);
});
test('.44 s is not a hold, .46 s is',()=>{
 const a=new CardInput(3,.45);rest(a);assert.equal(hold(a,.44),null);assert.ok(a.progress>.9&&a.progress<1);
 const b=new CardInput(3,.45);rest(b);assert.equal(hold(b,.46),0);
 const slow=new CardInput(3,.45*1.5);rest(slow);assert.equal(hold(slow,.6),null);
});
test('the second press on the same card binds it; a press on another card is a first press',()=>{
 const c=new CardInput(3,.45);rest(c);assert.equal(hold(c,.05),null);assert.equal(lift(c),null);assert.equal(c.primed,0);
 assert.equal(c.update({...IDLE,move:1},.01).moved,true);assert.equal(c.primed,null);
 assert.equal(hold(c,.05),null);lift(c);assert.equal(c.update({...IDLE,down:true,holding:true},.01).confirmed,1);
 assert.equal(hold(c,1),null,'one answer per question');
});
test('back walks to the decline strip and never confirms, not even twice',()=>{
 const c=new CardInput(3,.45);rest(c);hold(c,.3);
 for(let i=0;i<5;i++){const r=c.update({...IDLE,back:true},.01);assert.equal(r.confirmed,null);assert.equal(c.index,2);assert.equal(c.progress,0);}
 assert.equal(hold(c,.46),2,'declining is an answer like the others');
});
test('pointer and finger: hovering chooses, pressing holds, two taps bind, sliding off lets go',()=>{
 const c=new CardInput(3,.45);rest(c);assert.equal(c.update({...IDLE,pick:1},.01).moved,true);assert.equal(c.progress,0);
 hold(c,.3,{pick:1});c.update({...IDLE,pick:0,holding:true},.01);assert.deepEqual([c.index,c.progress],[0,0]);
 for(let i=0;i<100;i++)assert.equal(c.update({...IDLE,holding:true},.01).confirmed,null,'the held press stayed with the card it began on');
 lift(c);assert.equal(c.update({...IDLE,pick:1,down:true,up:true,holding:true},.01).confirmed,null);assert.equal(c.primed,1);
 assert.equal(c.update({...IDLE,pick:1,down:true,up:true,holding:true},.01).confirmed,1);
});
test('ends do not wrap, and seconds lost in a hidden tab are no hold',()=>{
 const c=new CardInput(3,.45);rest(c);assert.equal(c.update({...IDLE,move:-1},.01).moved,false);
 c.update({...IDLE,move:1},.01);c.update({...IDLE,move:1},.01);assert.equal(c.update({...IDLE,move:1},.01).moved,false);assert.equal(c.index,2);
 c.update({...IDLE,down:true,holding:true},.01);assert.equal(c.update({...IDLE,holding:true},60).confirmed,null);assert.equal(c.update({...IDLE,holding:true},NaN).confirmed,null);
});
test('a hold takes the same time at five frames a second as at a hundred and forty-four',()=>{
 for(const fps of [5,8,20,60,144]){
  const c=new CardInput(3,.45),dt=1/fps;for(let t=0;t<1;t+=dt)assert.equal(c.update(IDLE,dt).confirmed,null);
  let held=0,r=c.update({...IDLE,down:true,holding:true},dt).confirmed;while(r===null&&held<3){held+=dt;r=c.update({...IDLE,holding:true},dt).confirmed;}
  assert.ok(held>=.449&&held<.451+dt,fps+' fps: '+held);
 }
});
test('the long frame that ends with the release is not the rest after it',()=>{
 const c=new CardInput(3,.45);for(let i=0;i<5;i++)c.update({...IDLE,holding:true},.25);
 c.update({...IDLE,up:true},.25);assert.equal(c.ready,false);c.update(IDLE,.2);assert.equal(c.ready,false);c.update(IDLE,.05);assert.equal(c.ready,true);
});
