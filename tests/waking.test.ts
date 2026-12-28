import test from 'node:test';
import assert from 'node:assert/strict';
import {CaptureStreak,dollWaking,WAKING,wakingPoints,type WakingInput} from '../app/waking.ts';
import {gatedCells} from '../app/movers.ts';
import {Enemies,segmentBlocked} from '../app/shrine-gameplay.ts';
import {ShrineGoal} from '../app/shrine-goal.ts';
import {createAreaLookup} from '../app/area-rules.ts';
import {STAIRS} from '../app/annex.ts';
import {nearbyObstacles} from '../app/spatial.ts';
import {seededRandom} from '../app/seeded-random.ts';
import type {Position} from '../app/movement.ts';
import {evening} from './corridor-bench.ts';
const apart=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z);
/** Path metres from one point over the ground graph, as the world's distance field gives them. */
const pathFrom=(e:Enemies,at:Position)=>{
 const key=(p:Position)=>Math.round(p.x/4)+','+Math.round(p.z/4),field=new Map([[key(at),0]]),queue=[key(at)];
 for(let i=0;i<queue.length;i++)for(const n of e.graph.get(queue[i])??[])if(!field.has(n)){field.set(n,field.get(queue[i])!+4);queue.push(n);}
 return (p:Position)=>field.get(key(p))??Infinity;
};
test('20 seeds: the visitor wakes far from every mask, unseen, in reach of the bundle; one draw decides',()=>{
 let strict=0;
 for(let seed=1;seed<=20;seed++){
  // As a capture asks it (run-capture.ts): nobody wakes on a bridge that a bell can shut, in water or in a low passage.
  const {layout,doors,obstacles:walls}=evening(seed%2?'shrine':'outer',seed),gated=gatedCells(layout.movers,layout.plan),barred=(k:string)=>{const [x,z]=k.split(',').map(Number);return gated.has(k)||layout.structures.reserved(x,z);};
  const closed=[...walls,...doors.blockers(0)],enemies=new Enemies(layout.walked,[...walls,...STAIRS],undefined,p=>barred(Math.round(p.x/4)+','+Math.round(p.z/4)));
  const nodes=[...enemies.nodes].filter(([k])=>!barred(k)).map(([,p])=>p),random=seededRandom(seed),capture=nodes[Math.floor(random()*nodes.length)],walk=pathFrom(enemies,capture),homes=enemies.actors.map(e=>e.home),area=createAreaLookup(layout.walked);let draws=0;
  const free=(p:Position)=>!nearbyObstacles(closed,p.x-.6,p.z-.6,p.x+.6,p.z+.6).some(o=>p.x>o.minX-.6&&p.x<o.maxX+.6&&p.z>o.minZ-.6&&p.z<o.maxZ+.6),clear=(a:Position,b:Position)=>!segmentBlocked(a,b,closed);
  const input:WakingInput={nodes,capture,homes,bundle:capture,walk,clear,blue:p=>area(p)==='blue',free},points=wakingPoints(input);
  assert.ok(points.length>0);assert.ok(points.every(p=>apart(p,capture)>=WAKING.capture&&free(p)));
  const nearest=(p:Position)=>Math.min(...homes.map(h=>apart(p,h))),open=(p:Position)=>homes.some(h=>apart(p,h)<WAKING.line&&clear(p,h)),reach=(p:Position)=>walk(p)>=40&&walk(p)<=160;
  const wide=nodes.filter(p=>apart(p,capture)>=WAKING.capture&&nearest(p)>=48&&free(p)),unseen=wide.filter(p=>!open(p)),ideal=unseen.filter(reach);
  // Whatever rule was let go, no point satisfied it together with the ones before.
  if(ideal.length){strict++;assert.ok(points.every(p=>ideal.includes(p)),'seed '+seed);}else if(unseen.length)assert.ok(points.every(p=>unseen.includes(p)));else if(wide.length)assert.ok(points.every(p=>wide.includes(p)));
  const base=ideal.length?ideal:unseen.length?unseen:wide,blue=base.filter(p=>area(p)==='blue');if(base.length)assert.equal(points.length,blue.length>=WAKING.blue?blue.length:base.length);
  const spawn=points[Math.floor((()=>{draws++;return random();})()*points.length)];assert.ok(spawn);assert.equal(draws,1);
 }
 assert.ok(strict>=15,strict+' of 20 seeds need no relaxation');
});
const line=(...xs:number[])=>xs.map(x=>({x,z:0})),base=(over:Partial<WakingInput>):WakingInput=>({nodes:line(0,30,50,70,120),capture:{x:0,z:0},homes:[],bundle:null,walk:p=>p.x,clear:()=>false,blue:()=>false,free:()=>true,...over});
const xs=(over:Partial<WakingInput>)=>wakingPoints(base(over)).map(p=>p.x);
test('the rules fall in the documented order: bundle, open line, 48 → 36 → 24, then the farthest node',()=>{
 assert.deepEqual(xs({}),[30,50,70,120]);assert.deepEqual(xs({bundle:{x:0,z:0}}),[50,70,120]);assert.deepEqual(xs({bundle:{x:0,z:0},walk:()=>300}),[30,50,70,120],'bundle out of reach');
 assert.deepEqual(xs({homes:[{x:120,z:0}]}),[30,50,70]);assert.deepEqual(xs({homes:[{x:0,z:0}],clear:()=>true}),[120],'an open line shorter than 110 m');
 assert.deepEqual(xs({nodes:line(0,30,50),homes:[{x:0,z:0}],clear:()=>true}),[50],'the line goes before the distance');
 assert.deepEqual(xs({nodes:line(0,30,40),homes:[{x:0,z:0}]}),[40]);assert.deepEqual(xs({nodes:line(0,30),homes:[{x:0,z:0}]}),[30]);assert.deepEqual(xs({nodes:line(0,10,20)}),[20]);
 assert.deepEqual(xs({nodes:line(0,30,60),free:p=>p.x<30}),[0]);assert.deepEqual(xs({nodes:line(0,30),free:()=>false}),[30]);assert.deepEqual(wakingPoints(base({nodes:[],capture:{x:3,z:4}})),[{x:3,z:4}],'never empty');
 const many=Array.from({length:40},(_,i)=>({x:60+i,z:0}));assert.equal(xs({nodes:many,blue:p=>p.x<72}).length,12);assert.equal(xs({nodes:many,blue:p=>p.x<71}).length,40,'eleven blue places are too few');
});
test('a doll wakes its visitor at the altar, within reach of it',()=>{
 for(const [x,z] of [[0,0],[-80,40]]){const g=new ShrineGoal({x,z},.7),p=dollWaking(g.altar);assert.ok(Math.abs(apart(p,g.altar)-1.8)<1e-9);assert.equal(g.nearAltar(p,Math.PI,0,g.walls),true);}
});
test('captures in quick succession lengthen the calm by 15, then 30 s; nightmare shows no mercy',()=>{
 const s=new CaptureStreak();assert.deepEqual([100,280,300,400,900,1000].map(t=>s.add(t,'normal')),[0,15,30,30,0,15]);assert.equal(s.add(5,'normal'),0,'a new run');assert.equal(s.add(NaN,'hard'),15);
 const n=new CaptureStreak();assert.deepEqual([10,20,30].map(t=>n.add(t,'nightmare')),[0,0,0]);
});
