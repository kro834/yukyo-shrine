import test from 'node:test';
import assert from 'node:assert/strict';
import type {Position} from '../app/movement.ts';
import {box,plan,stand} from '../app/structures/plan.ts';
import {BOUND_LINE,FAR,LOOKED_LINE,LOW_LINE,StructureRuntime,UNSEEN} from '../app/structures/runtime.ts';
import {assemble,cellCode} from '../app/structures/shell.ts';
import type {Kind,KindId,Plan,Rule,RuleContext} from '../app/structures/types.ts';

/** A corridor of three cells along x with a gate across its middle cell, on either side of the centre. */
const CORRIDOR=plan({rows:['ooo'],mouths:[[0,0,2],[2,0,0]],need:2,gates:[[],[box(-1.35,0,.3,3.6),box(1.35,0,.3,3.6)]],
  crawl:[box(-5.7,0,.3,3.6)],zones:[{kind:'hush',value:.3,rects:[[-2,-2,2,2]]},{kind:'wade',value:.45,rects:[[2,-2,6,2]]},{kind:'lookout',value:1.2,rects:[[-2,-2,2,2]]}]});
const LEDGE=plan({rows:['oo','oo'],mouths:[[0,0,2],[0,1,2]],need:2,shut:[[[0,0],[0,1],'rail'],[[1,0],[1,1],'rail']],
  drop:{edge:[2,0,1,1.6],to:[2,2],hold:.25,fall:.6,stagger:.45,noise:0,prompt:'綱で降りる',carries:false}});
/** A rule under the hand of the test, and everything the runtime has said. */
function night(shape:Plan,id:KindId='rinzo'){
  const said:string[]=[],rule={now:0,tolls:[] as number[],uses:0,ended:0},once=new Set<string>();
  const own:Rule={state:()=>rule.now,prompt:p=>Math.hypot(p.x-40,p.z)<1?'廻す':'',use:()=>{rule.uses++;rule.now=1;return true;},toll:n=>{rule.tolls.push(n);},finale(){rule.ended++;},reset(){rule.now=0;}};
  const ctx:RuleContext={random:()=>.5,hear(){},strike:()=>true,rest(){},power(){},cue(){},masksNear:()=>0,phase:()=>0,say(line,oncePerRun){if(oncePerRun&&once.has(line))return;once.add(line);said.push(line);}};
  const p=stand({id,name:()=>'試し',top:3},shape,{stage:'shrine',x:9,z:0,turn:0}),run=new StructureRuntime(assemble([p],{stage:'shrine',seed:1}),ctx,[{id,rule:()=>own}] as Pick<Kind,'id'|'rule'>[]);
  return {p,run,rule,said};
}
const DT=1/60,away:Position={x:40,z:60},middle:Position={x:40,z:0};
const wait=(seconds:number,step:()=>void)=>{for(let t=0;t<seconds;t+=DT)step();};

test('everybody holds the same lists until a gate moves, and then new ones at once',()=>{
  const {run,rule}=night(CORRIDOR),seen=run.revision,[masks,standing,low]=[run.gates('masks'),run.gates('visitor'),run.gates('visitor-low')];
  wait(1,()=>run.step(DT,away,0));assert.equal(run.revision,seen);assert.equal(run.gates('masks'),masks);assert.equal(run.gates('visitor'),standing);assert.equal(run.gates('visitor-low'),low);
  // Whoever stands meets the low lintel, whoever crouches does not; masks only while the house is shut to them.
  assert.deepEqual([standing.length,low.length,masks.length],[1,0,1]);
  rule.now=1;run.step(DT,away,0);
  assert.equal(run.revision,seen+1);assert.notEqual(run.gates('masks'),masks);assert.deepEqual(['visitor','visitor-low','masks'].map(w=>run.gates(w as 'masks').length),[3,2,2]);
});

test('a closed gate shuts the sight of its edge, glass and water do not',()=>{
  const {run,rule}=night(CORRIDOR);assert.equal(run.sightDoors.length,2);assert.ok(run.sightDoors.every(d=>d.progress===1));
  rule.now=1;run.step(DT,away,0);assert.ok(run.sightDoors.every(d=>d.progress===0));assert.deepEqual(run.sightDoors.map(d=>d.spec.x).sort(),[38,42]);
  assert.equal(night({...CORRIDOR,gates:[[],[box(-1.35,0,.3,3.6,1.05)]]}).run.sightDoors.length,0);
});

test('masks are sent to the nearest mouth while their prey sits behind a gate, and nowhere else',()=>{
  const {run,rule}=night({...CORRIDOR,crawl:[]});assert.equal(run.standIn(middle),null);
  rule.now=1;run.step(DT,middle,0);assert.deepEqual(run.standIn({x:39,z:0}),{x:32,z:0});assert.deepEqual(run.standIn({x:41,z:0}),{x:48,z:0});
  assert.equal(run.standIn({x:36,z:0}),null);assert.equal(run.standIn(away),null);assert.equal(run.standIn({x:9999,z:0}),null);
});

test('prompts are given and used on the ground they belong to; machines refuse in the first minutes and are tied up at the end',()=>{
  const {run,rule,said}=night(CORRIDOR);run.bind(2);
  assert.equal(run.prompt(away,0),'');assert.equal(run.interact(away,0),false);
  assert.equal(run.prompt(middle,0),'廻す');assert.ok(run.interact(middle,0));assert.deepEqual([said.pop(),rule.uses],[BOUND_LINE,0]);
  wait(2.1,()=>run.step(DT,middle,0));assert.ok(run.interact(middle,0));assert.equal(rule.uses,1);assert.deepEqual(run.snapshot(),{states:[1],used:[1],tolls:0});
  const bell=night(CORRIDOR,'shoro');bell.run.finale();assert.equal(bell.rule.ended,1);assert.equal(bell.run.prompt(middle,0),'');assert.equal(bell.run.interact(middle,0),false);
});

test('zones: hush, water, a place that looks far, a mouth that is low',()=>{
  const {run,said}=night(CORRIDOR);
  assert.deepEqual([run.hush(40,0),run.hush(0,0),run.zone('wade',44,1),run.zone('low',44,1)],[.3,1,.45,0]);assert.deepEqual([run.pace({x:44,z:0}),run.pace(away)],[.45,1]);
  // In passing nobody looks round.
  for(let x=38;x<42;x+=3.4*DT)run.step(DT,{x,z:0},0);assert.deepEqual(said,[]);
  run.step(DT,middle,0);assert.equal(run.lookout,0);wait(1.3,()=>run.step(DT,middle,0));assert.deepEqual(said,[LOOKED_LINE]);assert.ok(run.surveyed.has(0));
  run.step(DT,middle,5.2);assert.equal(run.lookout,-1,'on the deck above it is another place');
  run.prompt({x:33.4,z:0},0,true);run.step(DT,{x:33.4,z:0},0);run.step(DT,{x:33.4,z:0},0);assert.deepEqual(said,[LOOKED_LINE,LOW_LINE]);
  assert.deepEqual([run.hush(NaN,0),run.zone('low',1e9,0)],[1,0]);
});

test('what a bell changes is changed where nobody looks and nobody stands, once, and stays',()=>{
  const {run,rule}=night(CORRIDOR),near={x:40,z:2+FAR-.5},far={x:40,z:2+FAR+.5};let seen=new Set([cellCode(10,1)]);const look=(c:number)=>seen.has(c);
  wait(9,()=>run.settle(look,far,DT));run.toll(1);
  wait(9,()=>run.settle(look,far,DT));assert.deepEqual(rule.tolls,[],'a cell beside it is in sight');
  seen=new Set();wait(9,()=>run.settle(look,near,DT));assert.deepEqual(rule.tolls,[],'too near');
  seen=new Set([cellCode(9,0)]);run.settle(look,far,DT);seen=new Set();run.toll(2);wait(UNSEEN-.1,()=>run.settle(look,far,DT));assert.deepEqual(rule.tolls,[],'not long enough');
  wait(.2,()=>run.settle(look,far,DT));assert.deepEqual(rule.tolls,[1,2],'both, in their order');wait(9,()=>run.settle(look,far,DT));assert.deepEqual(rule.tolls,[1,2]);
  assert.equal(run.snapshot().tolls,2);
});

test('a way down: pressed or leant on, it alone moves the body, and it ends where one can stand',()=>{
  for(const press of [true,false]){
    const {run,p}=night(LEDGE,'shoro'),edge=p.point(2,-.5),land=p.point(2,2);let at:Position=edge,rode=0;
    if(press){assert.equal(run.prompt(edge,0),'綱で降りる');assert.ok(run.interact(edge,0));assert.ok(run.riding);assert.equal(run.interact(edge,0),false,'nothing else can be used on the way');}
    for(let n=0;n<240;n++){const r=run.step(DT,at,0,{x:0,z:1});if(r){rode++;at={x:r.x,z:r.z};if(r.done)break;}}
    assert.ok(rode>20&&!run.riding,'the ride has ended');assert.ok(Math.hypot(at.x-land.x,at.z-land.z)<.05);assert.equal(run.snapshot().used[0],1);
    assert.ok(run.pace(at)<1,'a stagger');wait(1,()=>run.step(DT,at,0));assert.equal(run.pace(at),1);
  }
  const {run,p}=night(LEDGE,'shoro');run.interact(p.point(2,-.5),0);run.step(DT,p.point(2,-.5),0);run.release();assert.equal(run.riding,false,'caught on the rope');
});

test('the same night once more begins as the first',()=>{
  const {run,rule}=night(CORRIDOR),fresh=JSON.stringify([run.snapshot(),run.gates('masks'),run.gates('visitor'),run.sightDoors.map(d=>d.progress)]);
  run.interact(middle,0);run.toll(1);wait(2,()=>run.step(DT,middle,0));run.finale();run.reset();
  assert.equal(JSON.stringify([run.snapshot(),run.gates('masks'),run.gates('visitor'),run.sightDoors.map(d=>d.progress)]),fresh);
  assert.deepEqual([run.surveyed.size,run.lookout,run.riding],[0,-1,false]);assert.equal(run.prompt(middle,0),'廻す','untied again');
  wait(9,()=>run.settle(()=>false,away,DT));assert.deepEqual(rule.tolls,[],'the bell of the other night is forgotten');
});

test('whoever stands in a gate that closes is moved to the nearer side at a walk, everybody else is left alone',()=>{
  const {run,rule}=night({...CORRIDOR,crawl:[]});rule.now=1;run.step(DT,middle,0);assert.equal(run.evict(middle,DT),null);
  let at:Position={x:38.4,z:.7},t=0;for(let next=run.evict(at,DT);next;next=run.evict(at,DT)){assert.ok(Math.hypot(next.x-at.x,next.z-at.z)<=2.5*DT+1e-9);at=next;t+=DT;}
  assert.ok(t<.7&&at.x<38.65-.56&&at.z===.7,JSON.stringify(at));
});

test('a hollow that is gone after the second bell bends nobody any more, and a curtain hangs aside only for whoever is near',()=>{
  const {run,rule}=night({...CORRIDOR,crawl:[],gates:[],zones:[{kind:'low',value:1.15,states:[0,1],rects:[[-2,-2,2,2]]}],cloth:[{mouth:1,near:2.6}]});
  assert.equal(run.zone('low',40,0),1.15);rule.now=1;run.step(DT,away,0);assert.equal(run.zone('low',40,0),1.15);rule.now=2;run.step(DT,away,0);assert.equal(run.zone('low',40,0),0);
  const [cloth]=run.sightDoors;assert.deepEqual([run.sightDoors.length,cloth.spec,cloth.progress],[1,{x:46,z:0,alongX:false},0]);
  run.step(DT,{x:44,z:.5},0);assert.equal(cloth.progress,1);run.step(DT,{x:44,z:.5},5.2);assert.equal(cloth.progress,0,'not for somebody on the deck above');run.step(DT,middle,0);assert.equal(cloth.progress,0);
});
