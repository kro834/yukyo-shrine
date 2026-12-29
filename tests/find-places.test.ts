import test from 'node:test';
import assert from 'node:assert/strict';
import {districtAt,districts} from '../app/districts.ts';
import {LIES,SLOW,dealFinds,type FindPlace} from '../app/find-places.ts';
import {gatedCells,passageShut,passages} from '../app/movers.ts';
import type {Position} from '../app/movement.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {SPAWN} from '../app/shrine-layout.ts';
import {STAGES,evening,furnished} from './corridor-bench.ts';
// What a night lets one find, asked of the plan alone: nobody plays here. Twenty-four houses of every stage.
const SEEDS=Array.from({length:Number(process.env.HOUSES??24)},(_,i)=>i+1);
const cell=(p:Position)=>Math.round(p.x/4)+','+Math.round(p.z/4),apart=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z);
type House=ReturnType<typeof furnished>;
const holds=(r:House['layout']['rooms'][number],p:Position)=>p.x>=r.x1*4-2&&p.x<=r.x2*4+2&&p.z>=r.z1*4-2&&p.z<=r.z2*4+2;
const things=(h:House)=>[...h.mirrorPickups.map(m=>({...m,what:'mirror'})),...h.notes.map(n=>({...n,what:'note'})),...h.itemPickups.map(i=>({...i,what:i.kind as string}))];
/** Steps from a place to every node while some cells may not be entered. */
function steps(h:House,from:Position,barred:ReadonlySet<string>){
 const {graph}=h.enemies,start=[cell(from),...[[0,0],[1,0],[-1,0],[0,1],[0,-1]].map(([x,z])=>(Math.round(from.x/4)+x)+','+(Math.round(from.z/4)+z))].find(k=>graph.has(k))!,far=new Map([[start,0]]),queue=[start];
 for(const k of queue)for(const n of graph.get(k)??[])if(!far.has(n)&&!barred.has(n)){far.set(n,far.get(k)!+1);queue.push(n);}return far;
}
for(const stage of STAGES)test(`${stage}: what lies in twenty-four houses lies where a visitor comes by`,()=>{
 let near=0,round=0,houses=0;
 for(const seed of SEEDS){
  const h=furnished(evening(stage,seed)),{layout,enemies,beads,goal}=h,id=stage+'/'+seed,plots=districts(layout.sectors),of=(p:Position)=>districtAt(plots,p),ground=things(h).filter(t=>!t.floor),gated=gatedCells(layout.movers,layout.plan),way=enemies.pathsTo(SPAWN),home=enemies.pathsTo({x:goal.altar.x,z:goal.altar.z-2}),pace=stage==='ultrareal'?SLOW:1;
  const blue=beads.filter(b=>b.color==='blue'&&!b.floor),red=beads.filter(b=>b.color==='red'),gold=beads.find(b=>b.color==='gold')!;houses++;
  // As many as the altar and the lanterns have always counted on.
  assert.equal(beads.length,h.layout.rooms.filter(r=>r.bead).length+2+6+1,id);assert.equal(h.notes.length,3,id);assert.deepEqual([0,4.8,9.6].map(f=>h.mirrorPickups.filter(m=>m.floor===f).length),[6,3,3],id);
  // Blue behind the paper of blue crossings, one to a room; red and gold where their colour is.
  for(const b of blue){const own=layout.rooms.filter(r=>holds(r,b.position));assert.equal(own.length,1,id+': '+b.id);assert.equal(of(b.position).colour,'blue',id+': '+b.id);assert.equal(blue.filter(o=>holds(own[0],o.position)).length,1,id);}
  for(const b of [...red,gold])assert.ok(!layout.rooms.some(r=>holds(r,b.position)),`${id}: ${b.id} behind paper`);
  // Not on water, stairs, gates or in the mouth of a structure.
  for(const t of [...ground,...red,gold]){
   const x=Math.round(t.position.x/4),z=Math.round(t.position.z/4),what=`${id}: ${'what' in t?t.what:t.id} at ${cell(t.position)}`;assert.ok(!gated.has(cell(t.position)),what);assert.ok(!layout.structures.reserved(x,z),what);
   assert.ok(!layout.structures.placed.some(s=>s.mouths.some(m=>m.cell[0]===x&&m.cell[1]===z)),what+' stands in a mouth');assert.ok(way(t.position)<Infinity,what);
  }
  // One place, one thing.
  const all=[...ground,...beads.filter(b=>!b.floor)];all.forEach((a,i)=>all.slice(i+1).forEach(b=>assert.ok(apart(a.position,b.position)>=1.5,`${id}: two finds at ${cell(a.position)}`)));
  // The paper nearest to the lantern of a crossing hides something, in every district that has a room to hide it in.
  let kept=0,asked=0;
  for(const d of plots){
   const from=enemies.pathsTo({x:layout.plan.lanterns[d.index][0]*4,z:layout.plan.lanterns[d.index][1]*4}),rooms=layout.rooms.filter(r=>{const c={x:(r.x1+r.x2)*2,z:(r.z1+r.z2)*2};return of(c).index===d.index&&!holds(r,goal.altar)&&layout.structures.at(Math.round(c.x/4),Math.round(c.z/4))<0;});if(!rooms.length)continue;
   const far=(r:typeof rooms[number])=>from({x:Math.round((r.x1+r.x2)/2)*4,z:Math.round((r.z1+r.z2)/2)*4}),least=Math.min(...rooms.map(far)),first=rooms.filter(r=>far(r)<=least);asked++;if(first.some(r=>all.some(t=>holds(r,t.position))))kept++;
  }
  assert.ok(kept>=asked-1,`${id}: only ${kept} of ${asked} crossings keep the rule of the nearest paper`);
  // The bounds of a search: how short it can be at the very least, and how far from the altar it ends.
  let two=Infinity;for(const a of red){const from=enemies.pathsTo(a.position);for(const b of red)if(a!==b)two=Math.min(two,way(a.position)+from(b.position)+home(b.position));}
  const one=way(gold.position)+home(gold.position);const pair=two/pace,alone=one/pace;round+=pair>=LIES.round.least&&pair<=LIES.round.most?1:0;
  assert.ok(pair>=400&&pair<=LIES.round.most+60,`${id}: two reds within ${two} m`);if(plots.filter(d=>d.colour==='gold').length>1)assert.ok(alone>=320&&alone<=LIES.round.most+160,`${id}: gold there and back ${one} m`);
  near+=Math.min(...blue.map(b=>way(b.position)))>=60*pace?1:0;
  // With the gates of either colour shut there is still a way to everything.
  const list=passages(layout.movers,layout.plan);
  for(const open of ['white','black'] as const){const shut=new Set(list.flatMap((cells,p)=>passageShut(p,open)?[...cells]:[])),far=steps(h,SPAWN,shut);for(const t of all)assert.ok([[0,0],[1,0],[-1,0],[0,1],[0,-1]].some(([x,z])=>far.has((Math.round(t.position.x/4)+x)+','+(Math.round(t.position.z/4)+z))),`${id}: ${cell(t.position)} is cut off while ${open} is open`);}
 }
 assert.ok(round>=houses*.75,`${round} of ${houses} houses keep the round of the reds`);assert.ok(near>=houses*.5,`${near} of ${houses} houses begin without a bead at the door`);
});
test('the same seed lays the same house, and another one another',()=>{
 const lie=(seed:number)=>{const h=furnished(evening('shrine',seed));return JSON.stringify([h.beads.map(b=>b.position),things(h).map(t=>[t.what,t.position,t.floor])]);};
 assert.equal(lie(5),lie(5));assert.notEqual(lie(5),lie(6));
});
test('things are dealt along the way: no kind three times in a row, documents apart, one of them on a building',()=>{
 const places=Array.from({length:22},(_,i):FindPlace=>({point:{x:i*20,z:0},floor:0,what:i%5===4?'deck':'room',way:i*20,district:i})),up=[4.8,9.6].flatMap(floor=>Array.from({length:6},(_,i)=>({point:{x:i*10,z:0},floor})));
 for(let seed=1;seed<60;seed++){
  const {notes,mirrors,tools}=dealFinds(places,up,[],3,seededRandom(seed)),row=[...mirrors.filter(m=>!m.floor).map(m=>({x:m.point.x,kind:'mirror'})),...tools.map(t=>({x:t.point.x,kind:t.kind as string}))].sort((a,b)=>a.x-b.x);
  assert.equal(notes.length+row.length,places.length);assert.ok(notes.some(n=>n.point.x/20%5===4),'a climb is worth a page');for(const [i,n] of notes.entries())for(const m of notes.slice(i+1))assert.ok(apart(n.point,m.point)>=48);
  row.forEach((t,i)=>assert.ok(!(i>1&&t.kind===row[i-1].kind&&t.kind===row[i-2].kind)));for(const floor of [4.8,9.6])assert.equal(mirrors.filter(m=>m.floor===floor).length,3);
 }
 assert.deepEqual(dealFinds([],[],[],3,seededRandom(1)),{notes:[],mirrors:[],tools:[]});
});
