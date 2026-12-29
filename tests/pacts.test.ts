import test from 'node:test';
import assert from 'node:assert/strict';
import {DOLL_BURN,NO_PACT,PACTS,PactBook,pactEffects,type PactEffects,type PactId} from '../app/pacts.ts';
import {OPEN_DOOR,OpenDoorWatch,openDoorHear} from '../app/open-door-watch.ts';
import {BURST_RECHARGE,BurstRecharge} from '../app/burst-recharge.ts';
import {ITEM_CAPS,ItemBag,WARD,Wards} from '../app/item-bag.ts';
import {NightClock,nightConfig} from '../app/night-clock.ts';
import {ShrineGoal} from '../app/shrine-goal.ts';
import type {Enemy} from '../app/shrine-gameplay.ts';
const bind=(...ids:PactId[])=>ids.map(id=>({id,spent:false})),ALL=Object.keys(PACTS) as PactId[];
const changed=(e:PactEffects)=>(Object.keys(NO_PACT) as (keyof PactEffects)[]).filter(k=>e[k]!==NO_PACT[k]).sort();
/** Through a call, because a getter compared with null stays null for the compiler. */
const ask=(b:PactBook)=>b.ask;
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-9,a+' ≈ '+b);
test('without a pact every number is the one the game exports today',()=>{
 assert.equal(NO_PACT.burstRecharge,BURST_RECHARGE);assert.equal(NO_PACT.wardCap,ITEM_CAPS.ward);assert.equal(NO_PACT.wardCap,WARD.max);
 const wards=new Wards(),bag=new ItemBag();assert.equal(wards.max,NO_PACT.wardCap);assert.equal(wards.returns,NO_PACT.wardReturn);assert.equal(wards.bindsPatrol,NO_PACT.wardBindsPatrol);assert.deepEqual(bag.caps,ITEM_CAPS);
 for(const finale of [false,true])assert.equal(pactEffects([],finale),NO_PACT);
 assert.throws(()=>{(NO_PACT as {wardCap:number}).wardCap=9;},'nobody can change the baseline by accident');
});
test('each pact gives something and costs something; the last night keeps only the prices of the tools',()=>{
 assert.deepEqual(changed(pactEffects(bind('bolt'),false)),['doorHold','openDoorCalls']);assert.equal(pactEffects(bind('bolt'),false).doorHold,4.5);
 assert.deepEqual(changed(pactEffects(bind('doll'),false)),['doll']);
 assert.deepEqual(changed(pactEffects(bind('seal'),false)),['burstRecharge','burstSleeps']);assert.equal(pactEffects(bind('seal'),false).burstRecharge,40);
 assert.deepEqual(changed(pactEffects(bind('net'),false)),['burstSealed','wardBindsPatrol','wardCap','wardReturn']);
 // The doll's price is burnt at once instead of lasting.
 const night=new NightClock(nightConfig('normal'));night.fraction=.1;night.burn(DOLL_BURN);near(night.fraction,.7);assert.equal(night.calmHold,10);
 night.burn(DOLL_BURN);near(night.fraction,.95);night.fraction=.99;night.burn(.1);near(night.fraction,.99);
 for(const bad of [NaN,-1,0]){const before=night.snapshot();night.burn(bad);assert.deepEqual(night.snapshot(),before);}
 assert.deepEqual(changed(pactEffects(bind('bolt','seal'),true)),['burstRecharge']);assert.equal(pactEffects(bind('seal'),true).burstRecharge,20);
 assert.deepEqual(changed(pactEffects(bind('doll'),true)),[]);assert.deepEqual(changed(pactEffects([{id:'doll',spent:true}],false)),[]);
 assert.deepEqual(changed(pactEffects(bind('doll','net'),true)),['burstSealed','wardBindsPatrol','wardCap','wardReturn']);
 for(const id of ALL){assert.equal(PACTS[id].id,id);assert.ok(PACTS[id].name&&PACTS[id].gives&&PACTS[id].costs);}
});
test('the altar asks once per colour, blue first, and never when the gate opens',()=>{
 const book=new PactBook();book.offered({blue:1,red:0},false);assert.equal(ask(book),null);
 book.offered({blue:2,red:0},false);assert.equal(ask(book)?.colour,'blue');assert.deepEqual(ask(book)?.cards.map(c=>c.id),['bolt','doll']);assert.equal(ask(book),ask(book),'a stable object for the view');
 book.offered({blue:3,red:0},false);assert.equal(book.answer('seal'),false,'a card of the other colour');const before=book.bound;assert.equal(book.answer('bolt'),true);
 assert.equal(ask(book),null);assert.equal(book.answer(null),false,'nothing is asked any more');assert.notEqual(book.bound,before);assert.deepEqual(book.bound,[{id:'bolt',spent:false}]);
 book.offered({blue:5,red:0},false);assert.equal(ask(book),null);
 const jump=new PactBook();jump.offered({blue:6,red:0},true);assert.equal(ask(jump),null,'0 → 6 unlocks');jump.offered({blue:6,red:0},false);assert.equal(ask(jump),null);
 const both=new PactBook();both.offered({blue:4,red:1},false);assert.equal(ask(both)?.colour,'blue');assert.equal(both.answer(null),true);assert.equal(ask(both)?.colour,'red');assert.equal(both.answer('net'),true);assert.equal(ask(both),null);assert.deepEqual(both.bound,[{id:'net',spent:false}]);
 both.reset();both.offered({blue:2,red:NaN},false);assert.equal(ask(both)?.colour,'blue');assert.deepEqual(both.bound,[]);
});
test('a held bead that makes a question possible is announced once per colour, never on the way to the gate',()=>{
 const none={blue:0,red:0},b=new PactBook();
 assert.equal(b.possible({blue:1,red:0},none),null);assert.equal(b.possible({blue:2,red:0},none),'blue');assert.equal(b.possible({blue:3,red:0},none),null);
 assert.equal(b.possible({blue:3,red:1},none),'red');assert.equal(b.possible({blue:3,red:1},none),null);
 const c=new PactBook();assert.equal(c.possible({blue:1,red:0},{blue:1,red:0}),'blue');
 const d=new PactBook();d.offered({blue:0,red:1},false);assert.equal(d.possible({blue:0,red:0},{blue:0,red:1}),null,'already asked');
 const e=new PactBook();assert.equal(e.possible({blue:6,red:0},none),null);assert.equal(e.possible({blue:2,red:2},none),null);assert.equal(e.possible({blue:2,red:NaN},none),'blue');
 const f=new PactBook();assert.equal(f.possible({blue:0,red:0},{blue:3,red:0}),null,'nothing in the hand');
 // Gold opens the gate alone, so the altar would not ask; the summons waits until it no longer does.
 const g=new PactBook();assert.equal(g.possible({blue:2,red:0,gold:1},none),null);assert.equal(g.possible({blue:2,red:0},{blue:0,red:0,gold:1}),null,'the gate is open');assert.equal(g.possible({blue:2,red:0,gold:0},none),'blue');
});
test('the doll is spent once and nothing here ever draws a random number',()=>{
 const draw=Math.random;Math.random=()=>{throw new Error('a pact must not draw');};
 try{
  const book=new PactBook();book.offered({blue:2,red:1},false);book.answer('doll');book.answer('net');
  assert.equal(pactEffects(book.bound,false).doll,true);const before=book.bound;book.spend('bolt');assert.equal(book.bound,before);
  book.spend('doll');assert.equal(pactEffects(book.bound,false).doll,false);assert.deepEqual(book.bound.map(b=>b.spent),[true,false]);const spent=book.bound;book.spend('doll');assert.equal(book.bound,spent);
  const watch=new OpenDoorWatch();watch.opened('a',{x:0,z:0},0);watch.step(9,{x:20,z:0},0);
 }finally{Math.random=draw;}
});
test('declining stands the incense up again and silences a pending bell, not a rung one',()=>{
 const input=(liveDt:number)=>({liveDt,elapsed:1000,chasing:false,riding:false,player:{x:0,z:0},floor:0}),clock=new NightClock(nightConfig('normal'));
 clock.fraction=.95;clock.step(input(.05));assert.equal(clock.state,'warning');clock.renew();assert.equal(clock.state,'calm');assert.equal(clock.fraction,0);
 for(let i=0;i<20000&&clock.state!=='hunt';i++)clock.step(input(.05));clock.renew();assert.equal(clock.state,'hunt');assert.equal(clock.tolls,1);
 const revision=clock.revision;clock.renew();assert.equal(clock.revision,revision,'nothing left to renew');
});
test('a door left open calls once, only after eight live seconds and from eight metres away',()=>{
 const w=new OpenDoorWatch(),here={x:0,z:0},gone={x:9,z:0};w.opened('a',{x:0,z:0},0);
 for(let i=0;i<100;i++)assert.deepEqual(w.step(.1,here,0),[],'the visitor still stands there');
 assert.deepEqual(w.step(.1,gone,0),[{at:{x:0,z:0},floor:0}]);assert.deepEqual(w.step(20,gone,0),[]);
 w.opened('a',{x:0,z:0},0);assert.deepEqual(w.step(20,gone,0),[],'the same opening, reported twice');
 w.closed('a');w.opened('a',{x:0,z:0},0);assert.deepEqual(w.step(7.9,gone,0),[]);assert.deepEqual(w.step(0,gone,0),[],'a time stop does not count');assert.deepEqual(w.step(NaN,gone,0),[]);
 w.closed('a');assert.deepEqual(w.step(1,gone,0),[],'shut in time');
 w.opened('b',{x:0,z:0},0);w.opened('c',{x:4,z:0},0);assert.equal(w.step(8,{x:4,z:0},4.8).length,2,'another storey is away');w.reset();w.opened('d',here,0);w.reset();assert.deepEqual(w.step(99,gone,0),[]);
 w.opened('e',here,0);assert.deepEqual(w.step(9,{x:NaN,z:0},0),[]);assert.deepEqual(w.step(9,here,NaN),[]);assert.equal(w.step(.1,gone,0).length,1,'an unknown place is not a visitor who left');
 const o=openDoorHear(2,1);assert.equal(o.radius(),OPEN_DOOR.reach);assert.deepEqual([o.limit,o.budget,o.cause,o.sameFloor],[1,2,'door',true]);assert.equal(o.search(null,0),16);assert.ok(o.search(null,60)>28);
});
const walker=(id:number,over:object={})=>({id,kind:'normal',floor:0,position:{x:0,z:0},dormant:false,brain:{mode:'patrol'},...over}) as unknown as Enemy;
test('the net widens the bag, binds walkers and gives burnt wards back; without it nothing changes',()=>{
 const bag=new ItemBag({ward:2});assert.equal(bag.grant('ward',2),0);bag.caps.ward=4;assert.equal(bag.grant('ward',2),2);assert.equal(bag.ward,4);assert.equal(new ItemBag().caps.ward,2,'the next night starts plain');
 bag.caps.ward=2;assert.equal(bag.grant('ward',1),0,'a narrower slot takes nothing away');assert.equal(bag.ward,4);
 const wards=new Wards(),hits:number[]=[],step=(dt:number,live:number,...actors:Enemy[])=>wards.step(dt,live,actors,(e,s)=>hits.push(e.id,s));
 assert.equal(wards.place({x:0,z:0},0,false),'placed');step(1,1,walker(1));assert.deepEqual(hits,[],'a patrol walks over it');
 wards.max=4;wards.bindsPatrol=true;wards.returns=30;
 step(.1,.1,walker(2,{dormant:true}),walker(3,{brain:{mode:'stunned'}}),walker(4,{kind:'wrath',wakeIn:3}));assert.deepEqual(hits,[]);
 step(.1,.1,walker(5));assert.deepEqual(hits,[5,WARD.stun]);assert.equal(wards.returned(),0);
 step(50,0);assert.equal(wards.returned(),0,'live time only');step(29,29);assert.equal(wards.returned(),0);step(1,1);assert.equal(wards.returned(0),0,'no room yet');assert.equal(wards.returned(3),1);assert.equal(wards.returned(),0);
 for(let i=0;i<4;i++)assert.equal(wards.place({x:i*2,z:0},0,false),'placed');assert.equal(wards.place({x:20,z:0},0,false),'full');
 wards.reset();assert.deepEqual([wards.max,wards.bindsPatrol,wards.returns,wards.placed.length],[2,false,0,0]);
});
test('a new night knows nothing of the last: no open question, no silent summons, no ward still on its way back',()=>{
 const book=new PactBook(),none={blue:0,red:0};book.possible({blue:2,red:0},none);book.offered({blue:2,red:1},false);book.reset();
 assert.equal(ask(book),null);assert.equal(book.possible({blue:2,red:0},none),'blue');
 const wards=new Wards(),burn=()=>{wards.place({x:0,z:0},0,false);assert.equal(wards.step(1,1,[walker(1,{brain:{mode:'chase'}})],()=>{}).length,1);};
 burn();wards.step(99,99,[],()=>{});assert.equal(wards.returned(),0,'without the pact a burnt ward is gone');
 wards.returns=30;burn();wards.reset();wards.step(99,99,[],()=>{});assert.equal(wards.returned(),0);
});
test('a flash can cost more than the ordinary wait',()=>{
 const r=new BurstRecharge();assert.equal(r.use(),true);assert.equal(r.remaining,14);assert.equal(r.use(40),false);r.step(14);assert.equal(r.use(40),true);assert.equal(r.total,40);r.step(14);assert.equal(r.remaining,26);
 for(const bad of [NaN,0,-3]){const b=new BurstRecharge();b.use(bad);assert.equal(b.remaining,14);b.step(bad);assert.equal(b.remaining,14);assert.equal(b.use(),false);}
});
test('one press at the altar offers everything and asks for what it reached',()=>{
 const goal=new ShrineGoal(),book=new PactBook(),held={blue:2,red:1,gold:0};
 for(;;){const used=goal.offer(held);if(!used.blue&&!used.red&&!used.gold)break;held.blue-=used.blue;held.red-=used.red;}
 book.offered({blue:goal.blueOffered,red:goal.redOffered},goal.unlocked);assert.deepEqual(held,{blue:0,red:0,gold:0});assert.equal(ask(book)?.colour,'blue');
});
