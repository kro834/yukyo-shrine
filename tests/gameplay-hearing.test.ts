import test from 'node:test';
import assert from 'node:assert/strict';
import {Enemies,type Enemy,type HearOptions} from '../app/shrine-gameplay.ts';
import {ATTENTION,FIRE,fireHear} from '../app/attention.ts';
import {WARDEN_PACE} from '../app/enemy-rules.ts';
import {freshManner,mannerRules} from '../app/enemy-manner.ts';
import {bellHear} from '../app/item-bag.ts';
import type {Cell} from '../app/shrine-layout.ts';
import type {Position} from '../app/movement.ts';

const cells:Cell[]=Array.from({length:81},(_,i)=>({x:i-40,z:0,h:4,kind:'factory' as const}));
/** Masks of one kind on a straight red corridor, all awake and without an errand. */
const crowd=(at:number[],over:(i:number)=>object=()=>({}))=>{
 const es=new Enemies(cells,[]);es.actors=es.actors.slice(0,at.length);
 es.actors.forEach((e,i)=>Object.assign(e,{kind:'normal',floor:0,homeFloor:0,destinationFloor:0,position:{x:at[i],z:0},home:{x:at[i],z:0},facing:0,...over(i)}));return es;
};
const zero:Position={x:0,z:0},sent=(es:Enemies)=>es.actors.filter(e=>e.investigate).map(e=>e.id),call=(es:Enemies,o?:HearOptions,p=zero,floor=0)=>es.hear(p,floor,o);

test('without a budget every mask in earshot answers, as it always has',()=>{
 const es=crowd([10,20,30,40,50,60,70,80]);assert.equal(call(es),8);
 for(const e of es.actors){assert.deepEqual(e.investigate,zero);assert.equal(e.searchTime,45*1.6);assert.equal(e.searchBranches,2);assert.equal(e.heard,'steps');}
});

test('a budget fills only free places, nearest first, and whoever is on the way keeps its own',()=>{
 const es=crowd([60,50,40,30,20,10]);
 assert.equal(call(es,{budget:2,cause:'steps'}),2);assert.deepEqual(sent(es),[4,5]);
 // The next noise comes from the far end: the two keep walking, nobody else joins.
 es.patrolClock=7;assert.equal(call(es,{budget:2,cause:'door'},{x:70,z:0}),2);assert.deepEqual(sent(es),[4,5]);assert.deepEqual(es.actors[4].investigate,{x:70,z:0});assert.equal(es.actors[4].heard,'door');assert.equal(es.actors[4].heardAt,7);
 // The director grants one more place, then takes two away: nobody is called off, nobody is added.
 assert.equal(call(es,{budget:3},{x:70,z:0}),3);assert.deepEqual(sent(es),[0,4,5]);assert.equal(call(es,{budget:1},zero),3);assert.deepEqual(sent(es),[0,4,5]);
 es.actors[4].investigate=null;es.actors[5].investigate=null;assert.equal(call(es,{budget:2}),2);assert.deepEqual(sent(es),[0,5]);
});

test('no place at all, equal distances and the smaller of budget and limit',()=>{
 assert.equal(call(crowd([5,9]),{budget:0}),0);
 const tie=crowd([12,-12,12]);call(tie,{budget:1});assert.deepEqual(sent(tie),[0]);
 const es=crowd([10,20,30]);assert.equal(call(es,{budget:3,limit:1}),1);assert.deepEqual(sent(es),[0]);assert.equal(call(es,{budget:3,limit:1},{x:28,z:0}),1);assert.deepEqual(sent(es),[0]);
});

test('pursuers, hunters and searchers fill the places; sleepers, the stunned and other storeys do not',()=>{
 const busy=(over:(e:Enemy,es:Enemies)=>void)=>{const es=crowd([10,20,30,40]);over(es.actors[0],es);call(es,{budget:1,cause:'steps'});return es.actors.slice(1).some(e=>e.heard);};
 assert.equal(busy(e=>{e.brain.mode='chase';}),false);assert.equal(busy((e,es)=>es.attend(e,{x:4,z:0},0,20,1)),false);
 assert.equal(busy((_,es)=>{es.hunt(zero,0,1,40,()=>.5);}),false);
 assert.equal(busy(e=>e.brain.stun()),true);assert.equal(busy(e=>{e.dormant=true;e.position={x:200,z:0};e.investigate={x:0,z:0};}),true);assert.equal(busy(e=>{e.floor=4.8;e.investigate={x:0,z:0};}),true);
});

test('losing sight ends an errand begun by a noise, while the chase itself still knows its cause',()=>{
 const one=crowd([0]),e=one.actors[0];e.facing=Math.PI/2;e.brain.reacquireDelay=0;call(one,{budget:2,cause:'fire'},{x:60,z:0});const see=(x:number,lit:boolean)=>one.update(.05,{x,z:0},[],0,undefined,lit);
 see(e.position.x+12,true);assert.equal(e.brain.mode,'chase');assert.equal(e.heard,'fire');
 for(let i=0;i<20&&e.brain.mode==='chase';i++)see(e.position.x+30,false);assert.equal(e.brain.mode,'patrol');assert.ok(e.investigate);assert.equal(e.heard,null);
});

test('budgeted noise stays on its storey; a plain bell still carries through the floor',()=>{
 const up=(i:number)=>i?{}:{floor:4.8,homeFloor:4.8};
 const es=crowd([5,30],up);call(es,{budget:2});assert.deepEqual(sent(es),[1]);
 const old=crowd([5,30],up);call(old);assert.deepEqual(sent(old),[0,1]);
});

test('a mask that has just given up lets noise pass for a while, but not the bell',()=>{
 const rules=mannerRules('normal'),es=crowd([20,60]);es.manner=rules;const e=es.actors[0];
 e.manner={...freshManner(),phase:'giveup',left:1};assert.equal(call(es,{budget:1}),1);assert.deepEqual(sent(es),[1]);
 es.patrolClock=100;e.manner={...freshManner(),spentAt:90};es.actors[1].investigate=null;call(es,{budget:1});assert.deepEqual(sent(es),[1]);
 call(es,{budget:2,cause:'bell'});assert.deepEqual(sent(es),[0,1]);
 e.investigate=null;es.patrolClock=90+rules.weary+1;call(es,{budget:2});assert.deepEqual(sent(es),[0,1]);
});

test('one that is after the visitor again is not weary any more: it goes on hearing steps, until it has lost him for a moment',()=>{
 const es=crowd([20,60]);es.manner=mannerRules('normal');es.patrolClock=100;const [e]=es.actors;e.manner={...freshManner(),chased:true,spentAt:90,lostAt:99};e.investigate={x:20,z:0};
 assert.equal(call(es,{budget:1,cause:'steps'}),1);assert.deepEqual(e.investigate,zero);assert.deepEqual(sent(es),[0]);
 es.patrolClock=99+es.manner.keen+.1;const spot={...e.investigate!};call(es,{budget:1,cause:'steps'},{x:44,z:0});assert.deepEqual(e.investigate,spot,'the steps of whoever ran away do not lead it on');
});
test('noise alone leads nobody about all night',()=>{
 const es=crowd([20,60]);const rules=es.manner=mannerRules('normal'),[e]=es.actors;assert.equal(call(es,{budget:1,cause:'steps'}),1);
 es.patrolClock=rules.follow-1;assert.equal(call(es,{budget:1,cause:'door'},{x:30,z:0}),1);assert.deepEqual(e.investigate,{x:30,z:0});
 es.patrolClock=rules.follow+1;assert.equal(call(es,{budget:1,cause:'steps'}),0);assert.deepEqual(e.investigate,{x:30,z:0});
 call(es,{budget:1,cause:'bell'});assert.deepEqual(e.investigate,zero,'the bell it still follows');
});
test('in the calm no noise finds anybody, and the thrown bell still does',()=>{
 const es=crowd([5,9]);assert.equal(call(es,{budget:0,cause:'steps'}),0);assert.equal(call(es,{budget:0,cause:'bell'}),1);
 const late=crowd([30]);late.manner=mannerRules('normal');call(late,{budget:1,cause:'steps'});call(late,{budget:0,cause:'steps'},{x:44,z:0});assert.deepEqual(late.actors[0].investigate,zero,'whoever is under way goes where the noise was');
});

test('a thrown bell is answered by whoever hears it, however busy the far end of the house is',()=>{
 const busy=()=>{const es=crowd([-150,-140,10,14,18]);es.attend(es.actors[0],{x:-150,z:0},0,30,1);es.attend(es.actors[1],{x:-140,z:0},0,30,1);return es;},ring=(budget:number)=>({...bellHear(1),budget,cause:'bell' as const});
 const es=busy();assert.equal(call(es,ring(2)),2);assert.deepEqual(sent(es),[0,1,2,3]);assert.deepEqual(es.actors[0].investigate,{x:-150,z:0});
 // Within earshot it is a noise like any other: whoever answers already fills a place, and the budget is the ceiling.
 assert.equal(call(es,ring(2)),2);assert.deepEqual(sent(es),[0,1,2,3]);const calm=busy();assert.equal(call(calm,ring(1)),1);assert.deepEqual(sent(calm),[0,1,2]);
 const steps=busy();assert.equal(call(steps,{budget:2,cause:'steps',radius:()=>45}),0);
});

test('a guard leaves its post for nothing beyond its leash',()=>{
 const es=crowd([20]),e=es.actors[0];e.leash={home:{x:20,z:0},metres:44};
 assert.equal(call(es,{budget:2},{x:-30,z:0}),0);assert.equal(call(es,undefined,{x:-30,z:0}),0);assert.equal(call(es,{budget:2},{x:60,z:0}),1);
});

test('a lit lantern calls one mask, within its reach, and gives it time to arrive',()=>{
 const es=crowd([118,60,90]);assert.equal(call(es,fireHear(0,ATTENTION.normal,1)),1);assert.deepEqual(sent(es),[1]);
 const e:Enemy=es.actors[1];assert.equal(e.heard,'fire');assert.equal(e.searchBranches,1);assert.ok(Math.abs(e.searchTime-(60/3.3+10))<1e-9);
 assert.equal(call(crowd([130]),fireHear(0,2,1)),0);assert.equal(call(crowd([130]),fireHear(1,2,1)),1);
 assert.equal(call(crowd([10],()=>({kind:'errorWeep'})),fireHear(2,2,1)),0);
});
test('whoever stands beside a lantern lets it be: the reading can be read before anybody is there',()=>{
 const es=crowd([FIRE.least-2,70]);assert.equal(call(es,fireHear(0,2,1)),1);assert.deepEqual(sent(es),[1]);assert.ok(FIRE.least/WARDEN_PACE>=6);
});
