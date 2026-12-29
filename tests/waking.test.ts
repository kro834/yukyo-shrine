import test from 'node:test';
import assert from 'node:assert/strict';
import {CaptureStreak,HOMEWARD,PROBES,dollWaking,homewardBand,WAKING,wakingPoint,type Homeward,type WakingInput} from '../app/waking.ts';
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
test('20 seeds: the visitor wakes far from every mask, unseen, in reach of the bundle; one number decides',()=>{
 let strict=0;
 for(let seed=1;seed<=20;seed++){
  // As a capture asks it (run-capture.ts): nobody wakes on a bridge that a bell can shut, in water or in a low passage.
  const {layout,doors,obstacles:walls}=evening(seed%2?'shrine':'outer',seed),gated=gatedCells(layout.movers,layout.plan),barred=(k:string)=>{const [x,z]=k.split(',').map(Number);return gated.has(k)||layout.structures.reserved(x,z);};
  const closed=[...walls,...doors.blockers(0)],enemies=new Enemies(layout.walked,[...walls,...STAIRS],undefined,p=>barred(Math.round(p.x/4)+','+Math.round(p.z/4)));
  const nodes=[...enemies.nodes].filter(([k])=>!barred(k)).map(([,p])=>p),random=seededRandom(seed),capture=nodes[Math.floor(random()*nodes.length)],walk=pathFrom(enemies,capture),homes=enemies.actors.map(e=>e.home),area=createAreaLookup(layout.walked);
  const free=(p:Position)=>!nearbyObstacles(closed,p.x-.6,p.z-.6,p.x+.6,p.z+.6).some(o=>p.x>o.minX-.6&&p.x<o.maxX+.6&&p.z>o.minZ-.6&&p.z<o.maxZ+.6),clear=(a:Position,b:Position)=>!segmentBlocked(a,b,closed);
  const input:WakingInput={nodes,capture,homes,bundle:capture,walk,clear,blue:p=>area(p)==='blue',free},points=Array.from({length:24},(_,k)=>wakingPoint(input,(k+.5)/24));
  assert.ok(points.length>0);assert.ok(points.every(p=>apart(p,capture)>=WAKING.capture&&free(p)));
  const nearest=(p:Position)=>Math.min(...homes.map(h=>apart(p,h))),open=(p:Position)=>homes.some(h=>apart(p,h)<WAKING.line&&clear(p,h)),reach=(p:Position)=>walk(p)>=40&&walk(p)<=160;
  const wide=nodes.filter(p=>apart(p,capture)>=WAKING.capture&&nearest(p)>=48&&free(p)),unseen=wide.filter(p=>!open(p)),ideal=unseen.filter(reach);
  // Whatever rule was let go, no point satisfied it together with the ones before.
  if(ideal.length){strict++;assert.ok(points.every(p=>ideal.includes(p)),'seed '+seed);}else if(unseen.length)assert.ok(points.every(p=>unseen.includes(p)));else if(wide.length)assert.ok(points.every(p=>wide.includes(p)));
  const base=ideal.length?ideal:unseen.length?unseen:wide,blue=base.filter(p=>area(p)==='blue');if(blue.length>=WAKING.blue*4)assert.ok(points.filter(p=>area(p)==='blue').length>=20,'blue ground first');
  assert.ok(new Set(points).size>=Math.min(6,base.length/4),'not always the same bed');assert.equal(wakingPoint(input,.37),wakingPoint(input,.37));
 }
 assert.ok(strict>=15,strict+' of 20 seeds need no relaxation');
});
const line=(...xs:number[])=>xs.map(x=>({x,z:0})),base=(over:Partial<WakingInput>):WakingInput=>({nodes:line(0,30,50,70,120),capture:{x:0,z:0},homes:[],bundle:null,walk:p=>p.x,clear:()=>false,blue:()=>false,free:()=>true,...over});
/** Every bed that some number leads to. */
const xs=(over:Partial<WakingInput>&{home?:Homeward|null},n=400)=>[...new Set(Array.from({length:n},(_,k)=>wakingPoint({...base(over),home:over.home},(k+.5)/n).x))].sort((a,b)=>a-b);
test('the rules fall in the documented order: bundle, open line, 48 → 36 → 24, then the farthest node',()=>{
 assert.deepEqual(xs({}),[30,50,70,120]);assert.deepEqual(xs({bundle:{x:0,z:0}}),[50,70,120]);assert.deepEqual(xs({bundle:{x:0,z:0},walk:()=>300}),[30,50,70,120],'bundle out of reach');
 assert.deepEqual(xs({homes:[{x:120,z:0}]}),[30,50,70]);assert.deepEqual(xs({homes:[{x:0,z:0}],clear:()=>true}),[120],'an open line shorter than 110 m');
 assert.deepEqual(xs({nodes:line(0,30,50),homes:[{x:0,z:0}],clear:()=>true}),[50],'the line goes before the distance');
 assert.deepEqual(xs({nodes:line(0,30,40),homes:[{x:0,z:0}]}),[40]);assert.deepEqual(xs({nodes:line(0,30),homes:[{x:0,z:0}]}),[30]);assert.deepEqual(xs({nodes:line(0,10,20)}),[20]);
 assert.deepEqual(xs({nodes:line(0,30,60),free:p=>p.x<30}),[0]);assert.deepEqual(xs({nodes:line(0,30),free:()=>false}),[30]);assert.deepEqual(wakingPoint(base({nodes:[],capture:{x:3,z:4}}),.5),{x:3,z:4},'never empty');for(const roll of [0,1,.999999])assert.ok(wakingPoint(base({}),roll));
 const many=Array.from({length:40},(_,i)=>({x:60+i,z:0}));assert.equal(xs({nodes:many,blue:p=>p.x<72}).length,12);assert.equal(xs({nodes:many,blue:p=>p.x<71}).length,40,'eleven blue places are too few');
});
const night=(times:number,left:number,mode:Homeward['mode']='normal'):Homeward=>({walk:p=>Math.abs(p.x)+Math.abs(p.z),left,times,mode,reach:null});
test('last night: he wakes on the way home, never farther from the altar than he had come, the third time nearer still',()=>{
 const nodes=line(...Array.from({length:120},(_,i)=>i*4)),beds=(times:number,left:number,mode?:Homeward['mode'])=>xs({nodes,capture:{x:left,z:0},home:night(times,left,mode)});
 for(const times of [1,2]){const all=beds(times,240);assert.ok(all.every(x=>x>=168&&x<=240)&&all.length>12,all.join());}
 assert.ok(beds(3,240).every(x=>x<=156&&x>=109));assert.ok(beds(4,240).every(x=>x<=108));assert.deepEqual(beds(9,240),beds(4,240));
 // The harder, the later: but whoever is caught again and again comes nearer everywhere, or the night would never end. In a nightmare,
 // where nobody runs farther than 73 m, that begins with the second capture and does not stop before he can reach the altar in one breath.
 const farthest=(times:number,mode:Homeward['mode'])=>Math.max(...beds(times,240,mode));assert.equal(farthest(2,'hard'),240);for(const n of [3,4,5])assert.ok(farthest(n,'normal')<farthest(n,'hard'),'capture '+n);
 assert.deepEqual([1,2,3,4,5,6,9].map(n=>Math.round(homewardBand({left:400,times:n,mode:'nightmare'})[1])),[400,320,220,160,120,80,64]);
 // Caught in the ring he is put outside of it, a short run away.
 assert.ok(beds(1,4).every(x=>x>=36&&x<=64));assert.deepEqual(homewardBand({left:Infinity,times:1,mode:'normal'}),[...HOMEWARD.least],'caught upstairs');
 // Not before the feet of a mask that goes home meanwhile, unless there is no other bed.
 assert.ok(beds(1,240).includes(200));assert.ok(xs({nodes,home:night(1,240),homes:[{x:200,z:0}]}).every(x=>Math.abs(x-200)>=HOMEWARD.mask));assert.deepEqual(xs({nodes:line(200),home:night(1,240),homes:[{x:200,z:0}]}),[200]);
 // Beside his own way, not as far from the altar at the other end of the house; from another storey nobody knows which way he took.
 const cross=[-1,1].flatMap(s=>Array.from({length:80},(_,i)=>({x:0,z:s*i*4}))),capture={x:0,z:240},from=(reach:Homeward['reach'])=>Array.from({length:60},(_,k)=>wakingPoint({...base({nodes:cross,capture}),home:{...night(1,240),reach}},(k+.5)/60).z);
 assert.ok(from(p=>Math.abs(p.x)+Math.abs(p.z-240)).every(z=>z>=168&&z<=216));assert.ok(from(null).some(z=>z<0));
 assert.deepEqual(xs({home:night(1,1000),nodes:line(0,30,60)}),[30,60],'no way of that length: the ordinary rules');
});
test('a capture asks few dear questions, whatever the house looks like',()=>{
 let dear=0;const nodes=line(...Array.from({length:2000},(_,i)=>i)),homes=line(-60,-70,-80,-90),all=base({nodes,homes,bundle:{x:0,z:0},free:()=>{dear++;return true;},clear:()=>{dear++;return true;}});
 wakingPoint(all,.4);assert.ok(dear<PROBES*4*(homes.length+1),dear+' questions');
});
test('a doll wakes its visitor at the altar, within reach of it',()=>{
 for(const [x,z] of [[0,0],[-80,40]]){const g=new ShrineGoal({x,z},.7),p=dollWaking(g.altar);assert.ok(Math.abs(apart(p,g.altar)-1.8)<1e-9);assert.equal(g.nearAltar(p,Math.PI,0,g.walls),true);}
});
test('captures in quick succession lengthen the calm by 15, then 30 s',()=>{
 const s=new CaptureStreak();assert.deepEqual([100,280,300,400,900,1000].map(t=>s.add(t)),[0,15,30,30,0,15]);assert.equal(s.add(5),0,'a new run');assert.equal(s.add(NaN),15);
});
