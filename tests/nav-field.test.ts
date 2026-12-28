import test from 'node:test';
import assert from 'node:assert/strict';
import {NavField} from '../app/nav-field.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {Enemies} from '../app/shrine-gameplay.ts';
import {STAIRS} from '../app/annex.ts';
for(const stage of ['shrine','mountain','ultrareal'] as const)test(stage+': path metres equal a flood over the public graph',()=>{
 const l=createSectorLayout(17,stage),e=new Enemies(l.walked,[...l.obstacles,...STAIRS]),field=new NavField(e.nodes,e.graph);
 assert.equal(field.keys.length,e.nodes.size);let buffer:Int32Array|undefined;
 for(let n=0;n<20;n++){
  const start=field.keys[(n*7919)%field.keys.length],expected=new Map([[start,0]]),queue=[start];
  for(let i=0;i<queue.length;i++)for(const k of e.graph.get(queue[i])??[])if(!expected.has(k)){expected.set(k,expected.get(queue[i])!+4);queue.push(k);}
  const metres=field.distances(start,buffer);if(buffer)assert.equal(metres,buffer,'a passed field is reused');buffer=metres;
  for(const [key,p] of e.nodes){const id=field.indexOf(key);assert.equal(metres[id],expected.get(key)??-1);assert.equal(field.at(metres,p),expected.get(key)??Infinity);assert.equal(field.at(metres,{x:p.x+1.9,z:p.z-1.9}),expected.get(key)??Infinity);}
 }
});
test('unknown places are unreachable, never zero',()=>{
 const nodes=new Map([['0,0',{x:0,z:0}],['1,0',{x:4,z:0}],['5,5',{x:20,z:20}]]),f=new NavField(nodes,new Map([['0,0',['1,0','9,9']],['1,0',['0,0']]])),d=f.distances('0,0');
 assert.deepEqual([...d],[0,4,-1]);assert.equal(f.at(d,{x:20,z:20}),Infinity);assert.equal(f.at(d,{x:8,z:0}),Infinity);assert.equal(f.at(d,{x:NaN,z:0}),Infinity);assert.equal(f.indexOf('9,9'),-1);
 assert.deepEqual([...f.distances('none')],[-1,-1,-1]);assert.deepEqual([...f.distances('0,0',new Int32Array(1))],[0,4,-1],'a field of another graph is not reused');
 const empty=new NavField(new Map(),new Map());assert.equal(empty.distances('0,0').length,0);assert.equal(empty.at(new Int32Array(0),{x:0,z:0}),Infinity);
});
