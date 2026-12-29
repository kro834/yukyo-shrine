import test from 'node:test';import assert from 'node:assert/strict';
import {touchLayout,PETALS,type SlotId} from '../app/touch-layout.ts';
import {TouchRouter,kitRule,strays,type TouchEvent,type TouchState} from '../app/touch-router.ts';
import {spendTouches} from '../app/touch-action.ts';
import {ActionState} from '../app/action-state.ts';
const P=touchLayout(390,844,{top:47,right:0,bottom:34,left:0}),L=touchLayout(844,390,{top:0,right:47,bottom:21,left:47}),M=touchLayout(390,844,{top:47,right:0,bottom:34,left:0},{mirror:true});
const state=(o:Partial<TouchState>={}):TouchState=>({enabled:{use:true,kit:true,burst:true,light:true,crouch:true,stop:true,menu:true},petals:{bell:true,ward:true,mirror:true},instantKit:false,...o});
const make=(l=P,s=state())=>new TouchRouter(l,s);
const drain=(r:TouchRouter,from:number,to:number,hz=60)=>{const out:TouchEvent[]=[];for(let t=from;t<=to+1e-9;t+=1/hz){r.step(t,1/hz,false);out.push(...r.take());}return out;};
const KEYS:SlotId[]=['use','burst','light','crouch','stop','menu'];
const press=(slot:SlotId):TouchEvent=>({type:'press',slot}),release=(slot:SlotId):TouchEvent=>({type:'release',slot});
test('a swipe that begins on any key only looks, a still finger presses within 80 ms, a quick tap at once',()=>{
 for(const hz of [60,120])for(const l of [P,L,M])for(const slot of [...KEYS,'kit'] as SlotId[]){const c=l.slots[slot],s=l===M?1:-1;
  for(const speed of [180,360,1500]){const r=make(l);r.down(1,c.x,c.y,0);const seen:TouchEvent[]=[];for(let i=1;i<=hz/4;i++){const t=i/hz;r.move(1,c.x+s*speed*t,c.y,t);r.step(t,1/hz,false);seen.push(...r.take());}assert.deepEqual(seen,[],`${slot} at ${speed} pt/s, ${hz} Hz`);assert.ok(Math.abs(r.look(1).x)>.1);r.up(1,.3);assert.deepEqual(r.take(),[]);}
  if(slot==='kit')continue;
  const b=make(l);b.down(1,c.x+3,c.y-2,0);assert.ok(b.lit(slot),'bright at once');assert.deepEqual(drain(b,1/hz,.08,hz),[press(slot)]);
  b.move(1,c.x+s*60,c.y,.1);b.move(1,c.x+s*90,c.y,.12);assert.ok(Math.abs(b.look(1).x)>.05,'a pressed key goes on looking');assert.deepEqual(b.take(),[],'and stays held');b.up(1,.3);assert.deepEqual(b.take(),[release(slot)]);
  const q=make(l);q.down(1,c.x,c.y,0);q.up(1,.03);assert.deepEqual(q.take(),[press(slot),release(slot)]);
  const slow=new TouchRouter(l,state(),{settle:.09});slow.down(1,c.x,c.y,0);assert.deepEqual(drain(slow,1/hz,.07,hz),[]);assert.deepEqual(drain(slow,.08,.12,hz),[press(slot)]);}
});
test('walk, look and press at the same time; no finger makes the view jump, and a resting one does not blind it',()=>{
 const r=make();r.down(1,90,680,0);r.move(1,90,596,.05);r.down(2,300,300,.05);r.move(2,280,300,.07);r.down(3,P.slots.burst.x,P.slots.burst.y,.08);
 assert.deepEqual(drain(r,.09,.2).map(e=>e.type==='press'?e.slot:e.type),['burst','run']);assert.ok(r.stick.run&&r.look(1).x<0);
 r.down(4,330,400,.3);r.look(1);r.move(4,330,400,.31);assert.equal(r.look(1).x,0);
 r.move(2,200,300,.32);assert.equal(r.look(1).x,0,'the newest finger leads');
 let x=0;for(let i=0;i<12;i++){r.move(2,200-i*10,300,.45+i/60);x+=r.look(1).x;}assert.ok(x<-60,'the one that moves takes over from the one that rests');
 const two=make();two.down(1,200,300,0);two.down(2,320,320,.02);let sum=0;for(let i=1;i<=30;i++){two.move(1,200+(i%2),300,.02+i/60);two.move(2,320-i*4,320,.02+i/60);sum+=two.look(1).x;}assert.ok(sum<-100,'a trembling second finger does not stop a swipe');
 two.look(1);sum=0;for(let i=1;i<=90;i++){two.move(1,200+(i%2),300,.6+i/60);if(i>30)two.move(2,200-(i-30),320,.6+i/60);sum+=two.look(1).x;}assert.ok(sum<-20,`nor a slow one that paused before ${sum}`);
});
test('the rims, palms, gone keys and a second finger on the same key',()=>{
 const r=make(P,state({enabled:{burst:false,light:true}}));assert.equal(r.down(1,4,600,0),false);assert.equal(r.down(1,387,600,0),false);assert.equal(r.down(1,200,5,0),false);assert.equal(r.down(1,200,839,0),false);assert.equal(r.down(1,300,680,0,110),false);assert.equal(r.down(1,NaN,5,0),false);assert.ok(!r.touching);
 const b=P.slots.burst;r.down(1,b.x+20,b.y,0);r.up(1,.05);assert.deepEqual(r.take(),[{type:'tap',x:b.x+20,y:b.y}],'an empty place is plain view');
 const c=P.slots.light,q=make();q.down(1,c.x,c.y,0);assert.deepEqual(drain(q,.02,.1),[press('light')]);q.down(2,c.x+5,c.y,.2);q.up(2,.25);assert.ok(!q.take().some(e=>e.type==='press'||e.type==='release'));q.up(1,.4);assert.deepEqual(q.take(),[release('light')]);
 const s=state(),u=make(P,s);u.down(1,P.slots.use.x,P.slots.use.y,0);u.use(P,state({enabled:{...s.enabled,use:false}}));assert.deepEqual(drain(u,.02,.2),[],'the door went out of reach under the finger');u.up(1,.3);assert.deepEqual(u.take(),[]);
});
test('道具: hold, slide and lift uses; a tap pins it open; the middle, too far or time closes it',()=>{
 for(const l of [P,L,M]){const k=l.slots.kit,p=l.petals.ward;
  const a=make(l);a.down(1,k.x,k.y,0);assert.deepEqual(drain(a,1/60,.08),[{type:'wheel',open:true}]);a.move(1,k.x+(p.x-k.x)*.6,k.y+(p.y-k.y)*.6,.12);assert.equal(a.aim,'ward');a.up(1,.15);assert.deepEqual(a.take(),[{type:'petal',id:'ward'},{type:'wheel',open:false}]);
  const b=make(l);b.down(1,k.x,k.y,0);b.up(1,.04);assert.deepEqual(b.take(),[{type:'wheel',open:true}]);assert.deepEqual(drain(b,.05,1),[]);b.down(2,l.petals.bell.x,l.petals.bell.y,1);assert.deepEqual(b.take(),[],'a petal is a key like the others');b.up(2,1.05);assert.deepEqual(b.take(),[{type:'petal',id:'bell'},{type:'wheel',open:false}]);
  const c=make(l);c.down(1,k.x,k.y,0);drain(c,1/60,.1);c.move(1,p.x,p.y,.2);c.move(1,k.x,k.y,.3);c.up(1,.5);assert.deepEqual(c.take(),[{type:'wheel',open:false}]);
  const f=make(l);f.down(1,k.x,k.y,0);drain(f,1/60,.1);const s=l===M?1:-1;f.move(1,k.x+s*60,k.y-60,.2);f.move(1,k.x+s*110,k.y-110,.25);assert.equal(f.aim,null);f.up(1,.3);assert.deepEqual(f.take(),[{type:'wheel',open:false}]);
  const d=make(l);d.down(1,k.x,k.y,0);d.up(1,.04);d.take();assert.deepEqual(drain(d,.05,2.5),[]);assert.deepEqual(drain(d,2.51,2.7),[{type:'wheel',open:false}]);
  const e=make(l);e.down(1,k.x,k.y-k.r-4,0);e.up(1,.07);assert.deepEqual(e.take(),[{type:'wheel',open:true}],'landing on the rim chooses nothing');
  const g=make(l);g.down(1,k.x,k.y,0);g.up(1,.04);g.take();g.down(2,l.slots.burst.x,l.slots.burst.y,.5);g.up(2,.52);assert.deepEqual(g.take(),[{type:'wheel',open:false},press('burst'),release('burst')],'the flash is not locked out');
  const h=make(l);h.down(1,k.x,k.y,0);drain(h,1/60,.1);h.cancel(1,.2);assert.deepEqual(h.take(),[{type:'wheel',open:false}]);}
 const none=make(P,state({petals:{bell:true}}));none.down(1,P.slots.kit.x,P.slots.kit.y,0);drain(none,.02,.1);none.move(1,P.petals.ward.x,P.petals.ward.y,.2);assert.equal(none.aim,null);
});
test('in a chase, or with a single thing in the bag, a tap acts and no petals open',()=>{
 const k=P.slots.kit,a=make(P,state({instantKit:true}));a.down(1,k.x,k.y,0);a.up(1,.04);assert.deepEqual(a.take(),[press('kit'),release('kit')]);a.down(1,k.x,k.y,1);assert.deepEqual(drain(a,1,1.08),[press('kit')]);assert.ok(!a.wheel);
 const b=make(P,state({instantKit:true,only:'mirror'}));b.down(1,k.x,k.y,0);b.up(1,.04);assert.deepEqual(b.take(),[{type:'petal',id:'mirror'}]);
 const c=make();c.down(1,k.x,k.y,0);c.up(1,.04);assert.deepEqual(c.take(),[{type:'wheel',open:true}]);c.use(P,state({instantKit:true}));assert.deepEqual(c.take(),[{type:'wheel',open:false}],'the chase folds pinned petals');c.down(1,k.x,k.y,.5);c.up(1,.54);assert.deepEqual(c.take(),[press('kit'),release('kit')]);
 const d=make();d.down(1,k.x,k.y,0);drain(d,.02,.07);d.use(P,state({instantKit:true}));d.up(1,.1);assert.deepEqual(d.take(),[{type:'wheel',open:false},press('kit'),release('kit')],'the chase began under the tap');
});
test('the kit: a hunted visitor lays a ward at once, and no bag hides its mirror',()=>{
 assert.deepEqual(kitRule(['bell','ward','mirror'],true,false),{instantKit:true,only:null});
 assert.deepEqual(kitRule(['bell','mirror'],true,false),{instantKit:false,only:null},'hunted without a ward: the kit opens');
 assert.deepEqual(kitRule(['bell','ward','mirror'],false,true),{instantKit:false,only:null},'the last walk, not hunted yet: the kit opens');
 assert.deepEqual(kitRule(['bell','ward'],false,true),{instantKit:true,only:null});
 assert.deepEqual(kitRule(['mirror'],false,false),{instantKit:true,only:'mirror'});assert.deepEqual(kitRule([],false,false),{instantKit:true,only:null});assert.deepEqual(kitRule(['bell','ward'],false,false),{instantKit:false,only:null});
});
test('taps: the strip opens the map, the left half may point at a door too, a swipe from the strip looks',()=>{
 const r=make();r.down(1,P.strip.x+20,P.strip.y+20,0);r.up(1,.1);assert.deepEqual(r.take(),[{type:'strip'}]);r.down(1,150,430,1);r.up(1,1.1);assert.deepEqual(r.take(),[{type:'tap',x:150,y:430}]);r.down(1,150,430,2);r.move(1,150,500,2.05);r.up(1,2.1);assert.deepEqual(r.take(),[]);
 r.down(1,P.strip.x+20,P.strip.y+20,3);r.move(1,P.strip.x+90,P.strip.y+20,3.05);r.up(1,3.1);assert.deepEqual(r.take(),[]);assert.ok(r.look(1).x>10);
 const h=make(),u=P.slots.use;h.down(1,u.x,u.y,0);assert.deepEqual(drain(h,.02,.1),[press('use')]);h.down(2,195,360,.2);h.up(2,.25);h.down(2,150,430,.3);h.up(2,.35);assert.deepEqual(h.take(),[],'a tap in the picture does not let go of the door that is held');h.up(1,1);assert.deepEqual(h.take(),[release('use')]);
});
test('the key under 屈む keeps the meaning it had when it was touched',()=>{
 const s=state({turning:true}),r=make(P,s),c=P.slots.crouch,seen:string[]=[];r.down(1,c.x,c.y,0);s.turning=false;const sink={action:(a:string,d:boolean)=>seen.push(a+(d?'+':'-')),yank(){},run(){},feel(){}};
 spendTouches(drain(r,.02,.1),P,sink);r.up(1,.5);spendTouches(r.take(),P,sink);r.down(1,c.x,c.y,1);r.up(1,1.02);spendTouches(r.take(),P,sink);assert.deepEqual(seen,['turn+','turn-','crouch+','crouch-']);
});
test('every event of the glass becomes the action every device shares',()=>{
 const seen:string[]=[],sink={action:(a:string,d:boolean)=>seen.push(a+(d?'+':'-')),yank:(s:number)=>seen.push('yank'+s),run:()=>seen.push('run'),feel:(id:string)=>seen.push('~'+id)},spend=(...e:TouchEvent[])=>{spendTouches(e,P,sink);return seen.splice(0).join(' ');};
 for(const [slot,a] of [['use','use'],['kit','item'],['burst','burst'],['light','light'],['crouch','crouch'],['stop','timeStop'],['menu','menu']] as const)assert.equal(spend(press(slot),release(slot)),`${a}+ ~press ${a}-`);
 assert.equal(spend(press('run'),release('run')),'~press','走る is the business of the stick');for(const id of PETALS)assert.equal(spend({type:'petal',id}),`${id}+ ${id}- ~petal`);
 assert.equal(spend({type:'wheel',open:true},{type:'wheel',open:false}),'~petal');assert.equal(spend({type:'strip'}),'map+ map-');assert.equal(spend({type:'yank',turn:-1},{type:'yank',turn:1}),'yank-1 yank1');assert.equal(spend({type:'run'}),'run ~run');
 assert.equal(spend({type:'tap',x:195+80,y:422-88}),'use+ use-','119 points from the middle');assert.equal(spend({type:'tap',x:195+90,y:422+82}),'','122 points');
});
test('slower hands: larger letters stretch the settle, the tap and the pinned petals alike',()=>{
 const r=new TouchRouter(P,state(),{settle:.09}),b=P.slots.burst,k=P.slots.kit;r.down(1,b.x,b.y,0);r.step(.08,1/60,false);assert.deepEqual(r.take(),[]);r.step(.091,1/60,false);assert.deepEqual(r.take(),[press('burst')]);r.up(1,.2);r.take();
 r.down(1,195,360,1);r.up(1,1.29);assert.deepEqual(r.take(),[{type:'tap',x:195,y:360}]);r.down(1,195,360,2);r.up(1,2.32);assert.deepEqual(r.take(),[]);
 r.down(1,k.x,k.y,3);r.up(1,3.05);r.take();r.step(6.7,1/60,false);assert.ok(r.wheel);r.step(6.85,1/60,false);assert.ok(!r.wheel);
});
test('走る as a button switches, and lifting the thumb for long ends it',()=>{
 const r=new TouchRouter(P,state({enabled:{run:true,crouch:true}}),{runMode:'button'}),k=P.slots.run;r.down(1,90,690,0);r.move(1,90,640,.05);r.down(2,k.x,k.y,.1);r.up(2,.13);drain(r,.14,.2);assert.ok(r.stick.run);r.down(2,k.x,k.y,.3);r.up(2,.33);drain(r,.34,.4);assert.ok(!r.stick.run);
 r.down(2,k.x,k.y,.5);r.up(2,.53);drain(r,.54,.6);r.stick.latch=true;r.down(2,P.slots.crouch.x,P.slots.crouch.y,.7);r.up(2,.72);assert.ok(!r.stick.latch,'who crouches has stopped running');
 r.configure({runMode:'ring'});assert.ok(!r.touching,'another way of running begins with free hands');
});
test('a screen reader presses without a finger, and its petals wait',()=>{
 const r=make();r.poke('burst',1);assert.deepEqual(r.take(),[press('burst'),release('burst')]);r.poke('bell',1);assert.deepEqual(r.take(),[]);r.poke('kit',2);assert.deepEqual(r.take(),[{type:'wheel',open:true}]);assert.deepEqual(drain(r,2,9),[]);r.poke('mirror',9);assert.deepEqual(r.take(),[{type:'petal',id:'mirror'},{type:'wheel',open:false}]);
});
test('pause, rotation and system gestures leave nothing held, and every press that was told is taken back',()=>{
 const r=make();r.down(1,90,680,0);r.move(1,90,590,.05);r.down(2,300,300,.1);r.down(3,P.slots.crouch.x,P.slots.crouch.y,.1);drain(r,.11,.3);assert.ok(r.stick.run);
 r.use(L,state());assert.deepEqual(r.take(),[release('crouch')]);assert.ok(!r.stick.run&&r.stick.x===0&&r.stick.z===0&&!r.touching&&!r.looking);r.move(2,100,300,.4);r.move(1,90,500,.4);r.step(.42,1/60,false);assert.equal(r.look(1).x,0);assert.equal(r.stick.z,0);r.up(3,.5);r.up(2,.5);r.up(1,.5);assert.deepEqual(r.take(),[]);
 const g=make();g.down(1,90,680,0);g.move(1,90,590,.05);drain(g,.06,.3);g.cancel(1,.31);g.step(.32,1/60,false);assert.ok(!g.stick.run&&g.stick.z===0,'a run does not outlive a system gesture');
 const w=make();w.down(1,P.slots.kit.x,P.slots.kit.y,0);drain(w,.02,.1);w.clear();assert.deepEqual(w.take(),[{type:'wheel',open:false}]);
 const n=make();n.down(1,P.slots.light.x,P.slots.light.y,0);n.up(1,.03);n.clear();assert.deepEqual(n.take(),[],'a press nobody has heard of needs no release');
 const lost=make();lost.down(1,P.slots.use.x,P.slots.use.y,0);drain(lost,.02,.1);lost.down(1,300,300,2);assert.deepEqual(lost.take(),[release('use')],'the same finger again: its lift was lost');
 const start=make();start.down(1,P.slots.burst.x,P.slots.burst.y,0);start.down(2,90,680,0);start.move(2,90,620,.02);start.disarm();assert.deepEqual(drain(start,.1,.4),[]);assert.ok(start.stick.z<0,'the thumb that began the game walks on');
 const menu=make(P,state({enabled:{menu:true}}));menu.down(1,P.slots.menu.x,P.slots.menu.y,0);menu.disarm();assert.deepEqual(drain(menu,.02,.1),[press('menu')],'the pause was a key before the night began');
});
test('fingers the browser forgot are found by comparing with those on the glass',()=>{
 const f=[{id:1,x:90,y:680},{id:2,x:300,y:300},{id:3,x:210,y:640}];assert.deepEqual(strays(f,[]),[1,2,3]);assert.deepEqual(strays(f,[{x:301,y:310},{x:95,y:660}]),[3]);assert.deepEqual(strays(f,[{x:0,y:0},{x:1,y:1},{x:2,y:2}]),[]);
});
const random=(seed:number)=>()=>{seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^seed>>>15,seed|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
test('600 random nights of rolling thumbs, palms, third fingers, stolen and lost touches: nothing ever stays stuck',()=>{
 for(let seed=1;seed<=600;seed++){
  const r=random(seed),pick=<T,>(a:readonly T[])=>a[Math.floor(r()*a.length)],hz=seed%2?60:120,layouts=[P,L,M],runMode=seed%5?'ring':'button';let l=pick(layouts);
  const s=state({instantKit:r()<.3,only:r()<.5?'bell':null});s.enabled.run=runMode==='button';const q=new TouchRouter(l,s,{runMode}),actions=new ActionState(),glass=new Map<number,{x:number;y:number;vx:number;vy:number}>();let id=0,t=0,open=false,now=0;
  const held=new Set<string>();
  const spend=()=>{const e=q.take();for(const v of e){if(v.type==='press'){const k=v.slot+(v.turn?'*':'');assert.ok(!held.has(k),`${seed}: ${k} pressed twice`);held.add(k);}else if(v.type==='release')assert.ok(held.delete(v.slot+(v.turn?'*':'')),`${seed}: ${v.slot} released without a press`);else if(v.type==='wheel'){assert.notEqual(v.open,open);open=v.open;}}spendTouches(e,l,{action:(a,d)=>actions.touch(a,d),yank(){},run(){},feel(){}});};
  for(let i=0;i<hz*6;i++){t=i/hz;
   if(r()<.10&&glass.size<4){id++;const c=r()<.5?pick([...KEYS,'kit','run'] as SlotId[]):null,p=c?l.slots[c]:r()<.4&&open?l.petals[pick(PETALS)]:r()<.5?{x:l.stick.x,y:l.stick.y}:{x:r()*l.w,y:r()*l.h},x=p.x+(r()-.5)*20,y=p.y+(r()-.5)*20;
    q.down(id,x,y,t-r()*.008,r()<.04?120:30);glass.set(id,{x,y,vx:r()<.4?0:(r()-.5)*1800,vy:r()<.4?0:(r()-.5)*1800});}
   for(const [k,g] of glass){if(r()<.08){g.vx=(r()-.5)*1800;g.vy=(r()-.5)*1800;}g.x+=g.vx/hz+(r()-.5)*3;g.y+=g.vy/hz+(r()-.5)*3;if(g.x<-50||g.x>l.w+50){g.vx*=-1;}q.move(k,g.x,g.y,t);
    const e=r();if(e<.05){glass.delete(k);q.up(k,t);}else if(e<.056){glass.delete(k);q.cancel(k,t);}else if(e<.058)glass.delete(k);}
   if(r()<.004){l=pick(layouts);q.use(l,s);glass.clear();}
   if(r()<.004)q.clear();
   if(r()<.02)s.enabled.use=!s.enabled.use;if(r()<.02)s.turning=!s.turning;if(r()<.01){s.instantKit=!s.instantKit;q.use(l,s);}
   if(r()<.03)for(const k of strays(q.contacts(),[...glass.values()]))q.cancel(k,t);
   q.step(t,1/hz,r()<.5);spend();actions.endFrame();const v=q.look(1/hz);assert.ok(Number.isFinite(v.x+v.y+q.stick.x+q.stick.z)&&Math.hypot(q.stick.x,q.stick.z)<=1+1e-9);
  }
  // Everybody lets go; what the browser forgot to report is found by the next look at the glass.
  for(const k of glass.keys())q.up(k,t);for(const k of strays(q.contacts(),[]))q.cancel(k,t);
  for(now=t;now<t+3.2;now+=1/hz){q.step(now,1/hz,false);spend();actions.endFrame();q.look(1/hz);}
  assert.ok(!q.touching&&!q.stick.run&&q.stick.x===0&&q.stick.z===0&&!q.wheel&&!open,`seed ${seed}`);assert.equal(held.size,0,`seed ${seed} ${[...held].join()}`);assert.ok(!actions.anyDown(),`seed ${seed}`);assert.deepEqual({...q.look(1/60)},{x:0,y:0});
 }
});
