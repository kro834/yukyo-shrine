import test from 'node:test';
import assert from 'node:assert/strict';
import {BEAT,BEAT_REACH,HOP,cellAt,cellsTo,createBeats,createLinks,finish,planBeats,planSight,raiseScene,type Beat} from '../app/beats.ts';
import {key} from '../app/corridor-plans.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {segmentHits} from '../app/spatial.ts';
import type {StageId} from '../app/stage-profile.ts';
import {seen} from './beat-court.ts';

const HOUSES:readonly (readonly [StageId,number])[]=[['shrine',3],['abyss',8],['parallel',5],['mountain',2]];
const layouts=new Map(HOUSES.map(([stage,seed])=>[stage,createSectorLayout(seed,stage)]));

test('every place keeps its promise: far enough, in view, and one step from being out of sight',()=>{
 for(const [stage,{plan,relief}] of layouts){
  const sees=planSight(plan,relief),beats=planBeats(plan,relief),of=new Set<number>();
  for(const b of beats){
   const m=Math.hypot(b.watch[0]-b.stand[0],b.watch[1]-b.stand[1])*4,where=stage+' '+b.kind+b.building;
   assert.ok(m>=BEAT_REACH.near&&m<=BEAT_REACH.far,where+' at '+m);assert.ok(Math.abs(m-b.metres)<.06);
   assert.ok(sees(b.watch,b.stand),where+' is hidden');assert.ok(!sees(b.watch,b.leave),where+' cannot get away');
   assert.equal(Math.abs(b.leave[0]-b.stand[0])+Math.abs(b.leave[1]-b.stand[1]),1);
   for(const at of [b.watch,b.stand,b.leave]){const c=plan.grid.get(key(...at));assert.ok(c&&c.section!=='room',where);}
   assert.equal(b.kind,BEAT[plan.buildings[b.building].form]);assert.ok(!of.has(b.building),'one place a building');of.add(b.building);
  }
  const wanted=plan.buildings.filter(b=>BEAT[b.form]).length;
  assert.ok(stage==='shrine'||stage==='abyss'?beats.length>=wanted*.8&&beats.length>5:beats.length<=wanted,`${stage}: ${beats.length} of ${wanted}`);
 }
});

test('searched in slices or at once, twice or once: the same places',()=>{
 const {plan,relief}=layouts.get('shrine')!,of=createBeats(plan,relief),again=createBeats(plan,relief);let slices=0;
 for(const b of plan.buildings){const work=again.search(b.index);let got:Beat|null=null;for(;;){const s=work.next();if(s.done){got=s.value[0]??null;break;}slices++;}assert.deepEqual(got,of(b.index));}
 assert.ok(slices>300,slices+' slices');
});

test('a step back that a wall forbids is not offered',()=>{
 const {plan,relief}=layouts.get('shrine')!,free=planBeats(plan,relief),shut=new Set(free.map(b=>key(...b.stand)+'|'+key(...b.leave))),of=createBeats(plan,relief,(a,b,c,d)=>!shut.has(key(a,b)+'|'+key(c,d)));
 for(const b of free){const other=of(b.building);if(other)assert.ok(!shut.has(key(...other.stand)+'|'+key(...other.leave)));}
});

test('the graph as numbers leads where the graph leads',()=>{
 // A ring of eight cells with a tail, and a cell that nobody can reach.
 const at=['0,0','1,0','2,0','2,1','2,2','1,2','0,2','0,1','3,1','9,9'],graph=new Map(at.map(k=>{const [x,z]=k.split(',').map(Number);return [k,[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>(x+a)+','+(z+b)).filter(n=>at.includes(n))];}));
 const links=createLinks(graph),i=(x:number,z:number)=>cellAt({x:x*4,z:z*4}),field=cellsTo(links,[i(0,0)]);
 assert.equal(field[i(0,0)],0);assert.equal(field[i(2,2)],4);assert.equal(field[i(3,1)],4);assert.equal(field[i(1,1)],-1);assert.equal(field[i(9,9)],-1);
 for(const [k,to] of graph){const [x,z]=k.split(',').map(Number);let n=0;for(let d=0;d<4;d++)if(links[i(x,z)]&1<<d){n++;assert.ok(to.some(t=>{const [a,b]=t.split(',').map(Number);return i(a,b)===i(x,z)+HOP[d];}));}assert.equal(n,to.length);}
 assert.equal(cellsTo(links,[i(0,0),i(2,2)])[i(2,1)],1,'the nearest of several');
});

test('a scene knows from where its figure can be seen, and falls away where the finished house hides it',()=>{
 const {beat,nodes,links,walls}=seen(),clear=(a:{x:number;z:number},b:{x:number;z:number})=>!segmentHits(walls,a.x,a.z,b.x,b.z),scene=finish(raiseScene(beat,links,nodes,clear))!;
 assert.ok(scene);const spots=[...nodes.values()].filter(p=>scene.view[cellAt(p)]===0);assert.ok(spots.length>8);
 for(const p of nodes.values()){const near=Math.hypot(p.x-scene.stand.x,p.z-scene.stand.z)<=34;assert.equal(scene.view[cellAt(p)]===0,near&&clear(p,scene.stand));if(scene.view[cellAt(p)]>0)assert.ok([0,1,2,3].some(d=>links[cellAt(p)]&1<<d&&scene.view[cellAt(p)+HOP[d]]===scene.view[cellAt(p)]-1));}
 assert.equal(scene.home[cellAt(scene.stand)],0);
 const [wx,wz]=beat.watch,[sx,sz]=beat.stand,mx=(wx+sx)*2,mz=(wz+sz)*2,screen=[...walls,{minX:mx-1,maxX:mx+1,minZ:mz-1,maxZ:mz+1}];
 assert.equal(finish(raiseScene(beat,links,nodes,(a,b)=>!segmentHits(screen,a.x,a.z,b.x,b.z))),null);
});

test('one landmark offers several places, the best first and none beside another',()=>{
 const {plan,relief}=layouts.get('shrine')!,beats=createBeats(plan,relief);let many=0;
 for(const b of plan.buildings){
  const list=finish(beats.search(b.index,6)),one=beats(b.index);assert.ok(list.length<=6);assert.equal(!!one,list.length>0);if(one)assert.deepEqual(list[0].stand.join(),one.stand.join());many=Math.max(many,list.length);
  for(const [i,p] of list.entries())for(const q of list.slice(0,i))assert.ok(Math.hypot(p.stand[0]-q.stand[0],p.stand[1]-q.stand[1])>=2.5);
 }
 assert.ok(many>1);
});
