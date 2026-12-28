import {readFileSync} from 'node:fs';import test from 'node:test';import assert from 'node:assert/strict';
import {touchLayout} from '../app/touch-layout.ts';import {TouchRouter} from '../app/touch-router.ts';
import {INITIAL_HUD} from '../app/hud-store.ts';
import {FaceHold,TouchPainter,soleThing,KNOB_REACH,type KeyFace} from '../app/touch-paint.ts';
const P=touchLayout(390,844,{top:47,right:0,bottom:34,left:0}),ON={use:true,kit:true,burst:true,light:true,crouch:true,stop:true,menu:true};
const make=()=>{const writes:string[]=[],r=new TouchRouter(P,{enabled:ON,petals:{bell:true},instantKit:false}),p=new TouchPainter((part,value)=>writes.push(`${part}=${value}`));let t=0;
 return{r,writes,frame(face:KeyFace='crouch',dt=1/60){t+=dt;r.step(t,dt,false);r.take();writes.length=0;p.frame(r,P,face,t);return writes.slice();},p,get t(){return t;}};};
test('an equal state paints nothing, a moving thumb two transforms, a trembling one below half a point none',()=>{
 const m=make();assert.ok(m.frame().some(w=>w.startsWith('base=translate3d(84px,682px')));for(let i=0;i<30;i++)assert.deepEqual(m.frame(),[]);
 m.r.down(1,100,690,m.t);assert.deepEqual(m.frame(),['base=translate3d(100px,690px,0)','live=on']);
 m.r.move(1,100.1,690.1,m.t);assert.deepEqual(m.frame(),[]);
 let most=0;for(let i=1;i<=60;i++){m.r.move(1,100+Math.sin(i/6)*90,690-i*2.4,m.t);most=Math.max(most,m.frame().filter(w=>w.includes('translate3d')).length);}assert.equal(most,2);
 for(let i=0;i<20;i++)assert.deepEqual(m.frame(),[],'held still while running');
});
test('the knob stays within reach, points to the run ring, and the ring waits a moment before it goes home',()=>{
 const m=make();m.r.down(1,100,690,m.t);m.r.move(1,100,637,m.t);assert.ok(m.frame().includes('near=on'));m.r.move(1,100,600,m.t);let seen:string[]=[];for(let i=0;i<8;i++)seen=seen.concat(m.frame());
 assert.ok(seen.includes(`knob=translate3d(0px,-${KNOB_REACH}px,0)`)&&seen.includes('run=on')&&seen.includes('near='),seen.join(' '));
 m.r.up(1,m.t);const after=m.frame();assert.ok(!after.some(w=>w.startsWith('base=')),'still there: the thumb may come back');let home=-1;for(let i=1;i<40&&home<0;i++)if(m.frame().some(w=>w==='base=translate3d(84px,682px,0)'))home=i;assert.ok(home>=13&&home<=18,`${home}`);
});
test('with 走る as a button the arc promises nothing',()=>{
 const m=make();m.r.configure({runMode:'button'});m.r.down(1,100,690,m.t);m.r.move(1,100,637,m.t);assert.ok(!m.frame().includes('near=on'));
});
test('道具 shows what a tap would use: the one thing in the bag, and in a chase the ward',()=>{
 const seals=INITIAL_HUD.seals,bag=(bell:number,ward:number,mirror:number)=>(id:'bell'|'ward'|'mirror')=>({bell,ward,mirror})[id],calm={threat:'none',seals} as const,ward={...seals,item:{...seals.item,kind:'ward'}} as const;
 assert.equal(soleThing(calm,bag(0,0,1)),'mirror');assert.equal(soleThing(calm,bag(0,2,0)),'ward');assert.equal(soleThing(calm,bag(1,0,1)),null);assert.equal(soleThing(calm,bag(0,0,0)),null);
 assert.equal(soleThing({threat:'chase',seals},bag(0,0,1)),null);assert.equal(soleThing({threat:'none',seals:ward},bag(0,0,1)),null);
});
test('nothing in the ring is seen while the ring is hidden',()=>{
 const css=readFileSync(new URL('../app/touch.css',import.meta.url),'utf8').replace(/\/\*[^]*?\*\//g,''),shown=[...css.matchAll(/([^{}]+)\{[^{}]*visibility:visible/g)].map(m=>m[1].trim());assert.deepEqual(shown,['.ring[data-shown]']);
});
test('keys light up with the first touch and go dark with the last',()=>{
 const m=make();m.frame();m.r.down(1,P.slots.burst.x,P.slots.burst.y,m.t);assert.deepEqual(m.frame(),['burst=on']);for(let i=0;i<9;i++)assert.deepEqual(m.frame(),[]);m.r.up(1,m.t);assert.deepEqual(m.frame(),['burst=']);
 m.r.down(2,P.slots.kit.x,P.slots.kit.y,m.t);const w=[...m.frame('crouch',.07)];assert.deepEqual(w,['wheel=on','kit=on']);m.r.move(2,P.petals.bell.x,P.petals.bell.y,m.t);assert.deepEqual(m.frame(),['bell=on']);m.r.up(2,m.t);assert.deepEqual(m.frame(),['wheel=','kit=','bell=']);
 m.p.forget();assert.ok(m.frame().length>=3,'newly mounted nodes are painted in full');
});
test('立つ answers at once, 背後 comes and goes 0.3 s late and never flickers',()=>{
 const f=new FaceHold();assert.equal(f.step(0,false,true),'stand');assert.equal(f.step(.02,false,false),'crouch');
 assert.equal(f.step(1,true,false),'crouch');assert.equal(f.step(1.29,true,false),'crouch');assert.equal(f.step(1.3,true,false),'turn');
 assert.equal(f.step(2,false,false),'turn');assert.equal(f.step(2.2,true,false),'turn');assert.equal(f.step(2.4,false,false),'turn');assert.equal(f.step(2.6,false,false),'turn');assert.equal(f.step(2.7,false,false),'crouch');
 for(let i=0;i<60;i++)assert.equal(f.step(3+i/60,i%4<2,false),'crouch');
 f.step(5,true,false);assert.equal(f.step(.1,true,false),'crouch','a clock set back starts anew');assert.equal(f.step(.41,true,false),'turn');f.reset();assert.equal(f.face,'crouch');
});
