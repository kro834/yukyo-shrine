import test from 'node:test';
import assert from 'node:assert/strict';
import {STAIRS,stairRails} from '../app/annex.ts';
import {DIR,band,key,planCorridors,type PlanCell} from '../app/corridor-plans.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {Doors,Enemies} from '../app/shrine-gameplay.ts';
import {STAGES as PROFILE,sectorConnections} from '../app/stage-profile.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {SECOND_DECK} from '../app/vertical-layout.ts';
import {STAGES,isWay,lost,onlyWays,netOf,steps,waysOf,worlds,type Net,type World} from './corridor-bench.ts';
/** What every ground storey promises, in all nine stages. Each world is raised once and asked by all tests. The numbers stand here and not in the names of the plan's constants: whoever loosens one of those has to come by. */
const WORLDS=worlds([1,17,42],['shrine','outer']),/** One of every stage. */ONE=STAGES.map(s=>WORLDS.find(w=>w.stage===s)!),deck=(x:number,z:number)=>SECOND_DECK.grid.has(key(x,z)),START='0,3',land=(c:PlanCell|undefined)=>c?.section==='land';
/** The plan itself: what a structure lays into a garden afterwards may lengthen a line or stand beside a lane, but nobody has to walk there. */
const drawn=(c:PlanCell|undefined):c is PlanCell=>isWay(c)&&c.section!=='structure',nets=new Map<World,Net>(WORLDS.map(w=>[w,waysOf(w.layout.plan.cells,w.layout.plan.grid,drawn)]));
const each=(test:(w:World,plan:World['layout']['plan'],net:Net)=>void)=>{for(const w of WORLDS)test(w,w.layout.plan,nets.get(w)!);},few=(list:readonly unknown[])=>list.slice(0,4).join(' ');

test('nothing had to be left undone in a plan',()=>each((w,plan)=>assert.deepEqual(plan.notes,[],w.id)));
test('the same number always builds the same house',()=>{
 for(const w of [ONE[2],ONE[8]]){const again=createSectorLayout(w.seed,w.stage),say=(l:World['layout'])=>JSON.stringify([l.plan,l.walls,l.doors,l.obstacles,l.movers,l.rooms]);assert.ok(say(again)===say(w.layout),w.id);}
 const [a,b]=WORLDS;assert.notEqual(JSON.stringify(a.layout.plan.cells),JSON.stringify(b.layout.plan.cells),'another number builds another one');
});
test('87 rooms, thirteen with a bead, two doors or more to each, and ten of 3×3 cells without a bead for the altar',()=>each((w,plan)=>{
 const {rooms,doors}=w.layout,exits=new Map<string,number>();for(const d of doors)for(const r of d.rooms??[])exits.set(r,(exits.get(r)??0)+1);
 assert.equal(rooms.length,87,w.id);assert.equal(plan.rooms.length,87);assert.equal(rooms.filter(r=>r.bead).length,13,w.id);
 assert.deepEqual(rooms.filter(r=>(exits.get(r.id)??0)<2).map(r=>r.id),[],w.id);assert.ok(rooms.filter(r=>!r.bead&&r.x2-r.x1===2&&r.z2-r.z1===2).length>=10,w.id);
}));
test('without entering a room one gets everywhere, no way ends blind, and none hangs on a single step',()=>each((w,plan,net)=>{
 assert.deepEqual(lost(net,START),[],w.id+' '+few(lost(net,START)));const cell=(k:string)=>plan.grid.get(k);
 assert.deepEqual(net.names.filter((k,i)=>net.next[i].length<2&&!land(cell(k))),[],w.id+': blind');
 assert.deepEqual(onlyWays(net,START).filter(([a,b])=>!land(cell(a))&&!land(cell(b))),[],w.id+': the only way');
}));
test('the same on the ways of the masks, with every wall, frame, stair and structure in place',()=>{
 for(const w of ONE){
  const {layout,layout:{grid}}=w,enemies=new Enemies(layout.walked,[...layout.obstacles,...new Doors(layout.doors).frames,...STAIRS,...stairRails]),all=netOf(enemies.graph),cell=(k:string)=>grid.get(k) as PlanCell|undefined;
  assert.deepEqual(lost(all,START),[],w.id+': cut off');assert.equal(all.names.length,layout.walked.filter(c=>enemies.nodes.has(key(c.x,c.z))).length);
  assert.deepEqual(layout.walked.filter(c=>isWay(c as PlanCell)&&!enemies.nodes.has(key(c.x,c.z))&&c.section!=='structure').map(c=>key(c.x,c.z)),[],w.id+': a floor on which no mask can stand');
  const net=netOf([...enemies.graph].filter(([k])=>drawn(cell(k))));
  assert.deepEqual(lost(net,START),[],w.id+': cut off without the rooms');assert.deepEqual(net.names.filter((k,i)=>net.next[i].length<2&&!land(cell(k))),[],w.id+': blind');
  assert.deepEqual(onlyWays(net,START).filter(([a,b])=>!land(cell(a))&&!land(cell(b))),[],w.id+': the only way');
 }
});
test('no straight line of more than thirteen cells, the great stair, the railway, the ring and the open country apart',()=>each((w,plan)=>{
 const rail=(c:PlanCell)=>w.stage==='mountain'&&(Math.abs(c.x)===8||Math.abs(c.z)===46&&Math.abs(c.x)<=8),free=(x:number,z:number)=>{const c=plan.grid.get(key(x,z));return drawn(c)&&!['stair','rail','land'].includes(c.section)&&!(w.stage==='circus'&&c.building===12)&&!rail(c);};
 for(const c of plan.cells)for(const [dx,dz] of [[1,0],[0,1]]){if(!free(c.x,c.z)||free(c.x-dx,c.z-dz))continue;let n=1;while(free(c.x+dx*n,c.z+dz*n))n++;if(n>13)assert.fail(`${w.id}: ${n} cells from ${c.x},${c.z}`);}
}));
test('no two neighbours are drawn alike, no drawing stands more than four times, and nothing high stands below the upper decks',()=>each((w,plan)=>{
 plan.buildings.forEach((b,i)=>{if(b.form==='land')return;assert.ok(!(i%5&&plan.buildings[i-1].form===b.form)&&!(i>=5&&plan.buildings[i-5].form===b.form),w.id+' '+b.name);assert.ok(!b.under||!['nakaniwa','ohiroma','senbon','noboriro','sando'].includes(b.form),w.id+' '+b.name+' below a deck');});
 const often=new Map<string,number>();for(const {form} of plan.buildings)if(form!=='land')often.set(form,(often.get(form)??0)+1);assert.ok(Math.max(...often.values())<=(w.stage==='outer'?5:4),w.id+' '+JSON.stringify([...often]));
 const named=plan.buildings.filter(b=>b.form!=='land').map(b=>b.name);assert.equal(new Set(named).size,named.length,w.id+': two places of one name');
}));
test('every join that was asked for is built, the bridge of the moon always, and no two buildings are joined twice over',()=>{
 for(const w of [ONE[1],ONE[3],ONE[5]]){
  const {plan}=w.layout,asked=sectorConnections(seededRandom(w.seed),PROFILE[w.stage].links),again=planCorridors({seed:w.seed,salt:3,stage:w.stage,kinds:plan.buildings.map(b=>b.kind),connections:asked,fourRooms:new Set([1,4,9]),deck});
  for(const c of [...asked,'7:12'])assert.ok(again.connections.has(c),w.id+' '+c);assert.deepEqual(again.notes,[],w.id);
 }
 each((w,plan)=>{
  assert.ok(plan.connections.has('7:12')&&plan.connections.size>=PROFILE[w.stage].links,w.id);const built=plan.bridges.filter(b=>!b.second).map(b=>b.a+':'+b.b);assert.equal(new Set(built).size,built.length,w.id);
  assert.deepEqual([...plan.connections].filter(c=>!built.includes(c)&&c!=='12:13'&&c!=='13:18'),[],w.id);assert.deepEqual(plan.bridges.filter(b=>!plan.connections.has(b.a+':'+b.b)),[],w.id);
  const moon=plan.bridges.filter(b=>b.style==='moon');assert.equal(moon.length,1);assert.equal(moon[0].a+':'+moon[0].b,'7:12');
  for(const b of plan.bridges){const way=[b.from,...b.cells,b.to];way.forEach((p,i)=>{assert.ok(plan.grid.has(key(...p)),w.id);if(i)assert.equal(Math.abs(p[0]-way[i-1][0])+Math.abs(p[1]-way[i-1][1]),1,`${w.id}: the bridge ${b.a}:${b.b} has a gap`);});}
 });
});
test('eight pairs of buildings or more have a second bridge, with its landings five cells from those of the first',()=>each((w,plan)=>{
 const second=plan.bridges.filter(b=>b.second);assert.ok(second.length>=8,w.id+' '+second.length);
 for(const b of second){const one=plan.bridges.find(o=>!o.second&&o.a===b.a&&o.b===b.b)!;for(const end of ['from','to'] as const){const [x,z]=b[end],[u,v]=one[end],along=b.b===b.a+1?Math.abs(z-v):Math.abs(x-u);assert.ok(along>=5,`${w.id} ${b.a}:${b.b} ${along}`);}}
}));
test('whoever is followed finds another way after fourteen cells at most, on the mountain after eighteen',()=>each((w,plan,net)=>{
 const far=steps(net,net.names.filter((_,i)=>net.next[i].length>=3)),most=w.stage==='mountain'?18:14;net.names.forEach((k,i)=>{if(far[i]<0||far[i]>most)assert.fail(`${w.id}: ${k} is ${far[i]} cells from any choice`);});
}));
test('a door stands in the middle of its side, below a ceiling that leaves room for its frame',()=>each((w,plan)=>{
 for(const d of w.layout.doors){
  for(const id of d.rooms??[]){const r=w.layout.rooms.find(r=>r.id===id)!,off=Math.abs(d.alongX?d.x-(r.x1+r.x2)*2:d.z-(r.z1+r.z2)*2);if(off>2.01)assert.fail(`${w.id}: ${d.id} is ${off} m beside the middle`);}
  // The hotel and the parallel world have low ceilings everywhere, a lane has them by its nature.
  if(w.stage!=='ultrareal'&&w.stage!=='parallel')for(const s of [-2,2]){const c=plan.grid.get(key(Math.round((d.x+(d.alongX?0:s))/4),Math.round((d.z+(d.alongX?s:0))/4)));if(c&&c.section!=='room'&&c.section!=='lane'&&c.h<3.45)assert.fail(`${w.id}: ${c.h} m before ${d.id}`);}
 }
}));
test('two buildings side by side are never far apart on foot',()=>each((w,plan,net)=>{
 // From the way nearest to the middle of the one to that of the other.
 const heart=plan.buildings.map(b=>{let best='',least=Infinity;for(let x=-8;x<=8;x++)for(let z=-8;z<=8;z++){const k=key(b.cx+x,b.cz+z),d=x*x+z*z;if(d<least&&net.at.has(k)){least=d;best=k;}}return best;}),most=w.stage==='error'?60:100;
 for(let a=0;a<25;a++){const far=steps(net,[heart[a]]);for(const b of [a%5<4?a+1:-1,a<20?a+5:-1])if(b>=0&&!plan.connections.has(a+':'+b)){const n=far[net.at.get(heart[b])!];assert.ok(n<=most,`${w.id}: ${a} to ${b} is ${n} cells`);}}
}));
test('the lantern of every building stands on a crossing, two cells from any door',()=>each((w,plan,net)=>{
 assert.equal(plan.lanterns.length,25);
 plan.lanterns.forEach(([x,z],i)=>{const n=net.at.get(key(x,z));assert.ok(n!==undefined&&net.next[n].length>=3,`${w.id}: lantern ${i} at ${x},${z}`);for(const d of w.layout.doors)if(Math.hypot(d.x-x*4,d.z-z*4)<8-1e-6)assert.fail(`${w.id}: lantern ${i} beside ${d.id}`);});
}));
test('a lamp is never more than five cells away',()=>each((w,plan,net)=>{
 const far=steps(net,plan.cells.filter(c=>c.lamp).map(c=>key(c.x,c.z)));net.names.forEach((k,i)=>{const c=plan.grid.get(k)!;if(!land(c)&&c.section!=='rail'&&(far[i]<0||far[i]>5))assert.fail(`${w.id}: ${k} is ${far[i]} cells from a lamp`);});
}));
test('no floor but a bridge and the ring of the circus is open to both hands, and a few houses stay blind',()=>each((w,plan)=>{
 const open=new Map<string,number>(),looks=new Set<number>();
 for(const e of plan.edges){const k=key(e.x,e.z),c=plan.grid.get(k)!,[dx,dz]=DIR[e.dir];assert.ok(c&&c.section!=='room'&&plan.gardens[e.garden].cells.some(([x,z])=>x===e.x+dx&&z===e.z+dz),w.id+': an opening without a garden at '+k);if(e.bay==='rail'&&c.section!=='bridge'){/* The ring in the big top is one hall: its alleys run through the middle of it. */if(w.stage!=='circus'||c.building!==12)open.set(k,(open.get(k)??0)+1);looks.add(c.building);}}
 assert.deepEqual([...open].filter(([,n])=>n>1),[],w.id);assert.ok(25-looks.size>=4,w.id+': '+(25-looks.size)+' blind houses');
}));
test('every ceiling clears the tallest mask, and none rises into a deck',()=>each((w,plan)=>{
 for(const c of plan.cells){if(c.h<2.8-1e-6)assert.fail(`${w.id}: ${c.h} at ${c.x},${c.z}`);if(c.h>4.5&&deck(c.x,c.z)&&!['stair','room','rail'].includes(c.section))assert.fail(`${w.id}: ${c.h} below a deck at ${c.x},${c.z}`);}
}));
test('seven stages have their courts and open sides, two have none, and no bridge goes bare where there is no sky',()=>each((w,plan)=>{
 const closed=w.stage==='parallel'||w.stage==='mountain',sky=['shrine','outer','circus','error'].includes(w.stage),courts=plan.gardens.filter(g=>g.type==='court').length;
 if(closed){assert.equal(plan.gardens.length+plan.edges.length,0,w.id);assert.deepEqual(plan.bridges.filter(b=>b.style!=='roofed'&&b.style!=='moon').map(b=>b.style),[],w.id);return;}
 assert.ok(courts>=4&&plan.edges.filter(e=>e.bay==='rail').length>100,`${w.id}: ${courts} courts`);if(!sky)assert.ok(plan.gardens.every(g=>!g.sky)&&plan.bridges.every(b=>b.style!=='bare'),w.id+': night indoors');
}));
test('no garden is a floor, every great court stands once, and every stone lantern stands in its garden',()=>each((w,plan)=>{
 for(const g of plan.gardens){for(const [x,z] of g.cells)if(plan.grid.has(key(x,z)))assert.fail(`${w.id}: garden on floor at ${x},${z}`);if(g.lamp)assert.ok(g.cells.some(([x,z])=>x===g.lamp![0]&&z===g.lamp![1]),w.id+': a lantern outside garden '+g.id);}
 const {pool}=plan;if(pool)for(const u of [0,1])for(const v of [0,1])assert.ok(plan.gardens.some(g=>g.type==='court'&&g.cells.some(([x,z])=>x===(pool.x-2)/4+u&&z===(pool.z-2)/4+v)),w.id+': the pool on dry land');
 // The ring of the circus is one court, though its alleys part it into four.
 const great=plan.gardens.filter(g=>g.great).map(g=>g.motif).filter((m,i,all)=>m!=='arena'||w.stage!=='circus'||all.indexOf(m)===i);assert.equal(new Set(great).size,great.length,w.id+' '+great);
}));
test('only what has the night above it stands without a roof',()=>each((w,plan)=>{
 const garden=new Set([...plan.edges.filter(e=>plan.gardens[e.garden].sky).map(e=>key(e.x,e.z)),/* A structure may have taken the place of the garden. */...plan.cells.filter(c=>c.section==='structure').flatMap(c=>DIR.map(([x,z])=>key(c.x+x,c.z+z)))]),roofed=new Set(plan.bridges.filter(b=>b.style==='roofed'||b.style==='half').flatMap(b=>b.cells.map(c=>key(...c))));
 for(const c of plan.cells)if(c.sky){const k=key(c.x,c.z);assert.ok(!deck(c.x,c.z)&&!roofed.has(k),w.id+': no roof at '+k);assert.ok(garden.has(k)||c.kind==='yokocho'||c.kind==='field',w.id+': open to nothing at '+k);}
}));
test('外縁: whatever one sees over the rim of the open country is there, and a low dyke stands exactly before lowered land',()=>{
 for(const w of WORLDS.filter(w=>w.stage==='outer')){
  const {plan}=w.layout,low=new Set(plan.lowered.map(c=>key(c.x,c.z))),green=new Set(plan.gardens.flatMap(g=>g.cells.map(c=>key(...c)))),grove=new Set(plan.backs.filter(b=>b.garden<0).map(b=>b.x+','+b.z+'|'+b.dir));assert.ok(low.size>50,w.id);
  assert.deepEqual([...low].filter(k=>green.has(k)),[],w.id+': a garden on lowered land');
  for(const {x,z} of [...plan.cells.filter(land),...plan.lowered])DIR.forEach(([dx,dz],d)=>{const u=x+dx,v=z+dz,k=key(u,v);if(Math.max(Math.abs(u),Math.abs(v))>45)return;
   assert.ok(plan.grid.has(k)||low.has(k)||green.has(k)||deck(u,v)||band(u)&&band(v)&&grove.has(x+','+z+'|'+d),w.id+': nothing beyond the rim at '+k);});
  for(const b of plan.backs)assert.equal(!!b.dyke,low.has(key(b.x+DIR[b.dir][0],b.z+DIR[b.dir][1])),`${w.id}: the dyke at ${b.x},${b.z}`);
 }
});
