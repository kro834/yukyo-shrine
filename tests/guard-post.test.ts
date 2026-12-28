import test from 'node:test';
import assert from 'node:assert/strict';
import {GUARD_POST,guardPost} from '../app/guard-post.ts';
import {SPAWN} from '../app/shrine-layout.ts';
import {gatedCells} from '../app/movers.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import type {Position} from '../app/movement.ts';
import {evening,furnished} from './corridor-bench.ts';
const key=(p:Position)=>Math.round(p.x/4)+','+Math.round(p.z/4),apart=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z);
for(const stage of Object.keys(STAGES) as StageId[])test('the gold of '+stage+' has its keeper 12–24 m of path away, on five seeds',()=>{
 for(let seed=1;seed<=5;seed++){
  const {layout,goal,enemies,beads,pursuer}=furnished(evening(stage,seed)),gold=beads.find(b=>b.color==='gold')!.position,post=pursuer.home,gated=gatedCells(layout.movers,layout.plan);
  assert.equal(layout.grid.get(key(gold))!.kind,'yokocho');for(const p of [gold,post])assert.ok(!gated.has(key(p)),'seed '+seed+': behind a gate');
  const field=new Map([[key(gold),0]]),queue=[key(gold)];for(let i=0;i<queue.length;i++)for(const n of enemies.graph.get(queue[i])??[])if(!field.has(n)){field.set(n,field.get(queue[i])!+4);queue.push(n);}
  const d=field.get(key(post))!;assert.ok(d>=GUARD_POST.min&&d<=GUARD_POST.max,d+' m');assert.ok(enemies.nodes.has(key(post)));assert.ok(apart(post,SPAWN)>=GUARD_POST.spawn);
  const allowed=[...enemies.nodes].filter(([k,p])=>{if(gated.has(k))return false;const m=field.get(k)??Infinity;return m>=12&&m<=24&&apart(p,SPAWN)>=30;}),clear=allowed.filter(([,p])=>apart(p,goal.altar)>=GUARD_POST.altar);
  // Gold beside the altar: every node in reach is too near, so the farthest of them serves.
  if(!clear.length){assert.ok(apart(gold,goal.altar)<24);assert.equal(apart(post,goal.altar),Math.max(...allowed.map(([,p])=>apart(p,goal.altar))));continue;}
  assert.ok(apart(post,goal.altar)>=GUARD_POST.altar);
  for(const [k] of clear)assert.ok(Math.abs(field.get(k)!-16)>=Math.abs(d-16)-1e-9,'no better post');
 }
});
test('ties go to the node farthest from the spawn; an impossible gold has no post',()=>{
 const nodes=new Map([[-16],[16],[8],[40]].map(([x])=>[x+'',{x,z:100}])),field=(p:Position)=>Math.abs(p.x),gold={x:0,z:100},far={x:0,z:-500};
 assert.deepEqual(guardPost(gold,nodes,field,{x:60,z:100},far),{x:-16,z:100});assert.deepEqual(guardPost(gold,nodes,field,{x:-60,z:100},far),{x:16,z:100});
 assert.equal(guardPost(gold,nodes,field,gold,far),null,'too near the spawn');assert.deepEqual(guardPost(gold,nodes,field,{x:-60,z:100},gold),{x:-16,z:100},'beside the altar the farthest will do');assert.equal(guardPost(gold,new Map([['a',{x:12,z:100}]]),field,far,{x:4,z:100}),null,'but not on its step');assert.equal(guardPost(gold,nodes,()=>Infinity,far,far),null);
});
