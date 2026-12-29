import test from 'node:test';
import assert from 'node:assert/strict';
import {DIR,key,stream,type PlanCell} from '../app/corridor-plans.ts';
import {AMPLITUDE,FLAT,planRelief} from '../app/relief.ts';
import {SECOND_DECK} from '../app/vertical-layout.ts';
import {worlds,type World} from './corridor-bench.ts';
/** The ground of all nine stages: what stands, opens or begins stands level, and nobody climbs a step that no eye can see. */
const /** In 外縁/11 a garden lies between a raised floor and lowered land. */WORLDS=worlds([11,1],['parallel']),deck=(x:number,z:number)=>SECOND_DECK.grid.has(key(x,z)),SAME=1e-9;
/** Written out here and not read from the module, so that nobody widens a slope or a range unseen. */
const SOFT=new Set(['factory','cistern','bath','field','yokocho']),RANGE:Readonly<Record<string,readonly [low:number,high:number]>>={shrine:[-3,4.5],outer:[-1,2.5],abyss:[-5,0],orchestra:[-2.5,3.5],circus:[-1,1.5],error:[-3,3.5],parallel:[-6,6],ultrareal:[-.5,1]};
const each=(test:(w:World,plan:World['layout']['plan'],relief:World['layout']['relief'])=>void)=>{for(const w of WORLDS)test(w,w.layout.plan,w.layout.relief);};

test('the floor has no crack: at every border between two cells both sides meet',()=>each((w,plan,{lift})=>{
 for(const c of plan.cells)for(const [dx,dz] of [[1,0],[0,1]])if(plan.grid.has(key(c.x+dx,c.z+dz)))for(const t of [-1.9,0,1.9]){const x=c.x*4+dx*2+(dx?0:t),z=c.z*4+dz*2+(dz?0:t),gap=Math.abs(lift(x-dx*1e-5,z-dz*1e-5)-lift(x+dx*1e-5,z+dz*1e-5));if(gap>1e-3)assert.fail(`${w.id}: ${gap.toFixed(3)} m at ${x},${z}`);}
}));
test('nothing climbs more than a metre in a cell, and half of that where wheels, water and tents are',()=>{
 let steepest=0;each((w,plan,{slope,lift,plane})=>{
  for(const c of plan.cells){const [x,z]=[c.x*4,c.z*4],s=Math.abs(slope(x,z)),most=(SOFT.has(c.kind)&&c.section!=='bridge'?.5:1)/4;if(s>most+1e-6)assert.fail(`${w.id}: ${(s*4).toFixed(2)} m in a cell at ${c.x},${c.z}`);steepest=Math.max(steepest,s);
   // The slope that sight and steps are told is the one of the floor.
   const d=Math.max(Math.abs(lift(x+1.9,z)-lift(x-1.9,z)),Math.abs(lift(x,z+1.9)-lift(x,z-1.9)))/3.8;if(Math.abs(d-s)>1e-4)assert.fail(`${w.id}: ${c.x},${c.z}`);
   // The house builds on `plane`, bodies stand on `lift`.
   const floor=plane(c.x,c.z);for(const t of [-1.9,.7,1.9])if(floor(x+t,z)!==lift(x+t,z)||floor(x,z+t)!==lift(x,z+t))assert.fail(`${w.id}: boards beside the ground at ${c.x},${c.z}`);}
 });
 assert.ok(steepest>.2,'and somewhere one does climb');
});
test('rooms, crossings, doors, both ends of every bridge and the place of every lantern are level',()=>each((w,plan,{slope,lift})=>{
 const level=(x:number,z:number,what:string)=>{if(Math.abs(slope(x,z))>SAME)assert.fail(`${w.id}: ${what} slopes at ${x/4},${z/4}`);};
 for(const c of plan.cells)if(c.section==='room'||c.section==='crossing'||c.section==='structure')level(c.x*4,c.z*4,c.section);
 for(const r of plan.rooms){const h=lift(r.x1*4,r.z1*4);for(let x=r.x1;x<=r.x2;x++)for(let z=r.z1;z<=r.z2;z++)assert.equal(lift(x*4,z*4),h,w.id+': a step in a room');}
 for(const d of w.layout.doors)for(const o of [-2,2])level(d.x+(d.alongX?0:o),d.z+(d.alongX?o:0),'the floor at '+d.id);
 for(const b of plan.bridges)for(const [x,z] of [b.from,b.to,b.cells[0],b.cells[b.cells.length-1]])level(x*4,z*4,`the bridge ${b.a}:${b.b}`);
 // The lane of moons is one terrace: twelve doors in a row stand in it.
 const over=new Set(plan.bridges.flatMap(b=>b.cells.map(c=>key(...c)))),moons=plan.buildings[7].form==='tsukimichi'?plan.cells.filter(c=>c.building===7&&c.section!=='structure'&&!over.has(key(c.x,c.z))):[];assert.ok(new Set(moons.map(c=>lift(c.x*4,c.z*4))).size<=1,w.id+': a step in the hall of moons');
 for(const [x,z] of plan.lanterns)for(let t=-3;t<=3;t+=.5)for(const [u,v] of [[t,0],[0,t]])if(plan.grid.has(key(Math.round((x*4+u)/4),Math.round((z*4+v)/4))))assert.ok(Math.abs(lift(x*4+u,z*4+v)-lift(x*4,z*4))<1e-6,`${w.id}: the lantern at ${x},${z}`);
}));
test('the first building, the great stair, the open country and all that lies below a deck stay at zero',()=>each((w,plan,{lift})=>{
 const over=new Set(plan.bridges.flatMap(b=>b.cells.map(c=>key(...c))));
 const zero=(c:PlanCell)=>c.section==='stair'||c.section==='land'||deck(c.x,c.z)||c.building===12&&c.section!=='bridge'||/* The lift of the hotel. */w.stage==='ultrareal'&&c.building===17&&!over.has(key(c.x,c.z));let n=0;
 for(const c of plan.cells)if(zero(c)){n++;if(Math.abs(lift(c.x*4,c.z*4))>SAME)assert.fail(`${w.id}: ${lift(c.x*4,c.z*4)} m at ${c.x},${c.z}`);}assert.ok(n>200);
}));
test('a garden lies below every floor beside it, the ponds of a building at one level, and no water stands over the edge of a dyke',()=>each((w,plan,{lift,gardens})=>{
 // The far walls of a garden stand on the highest floor at its rim.
 const rim=gardens.map(()=>-Infinity);for(const g of plan.gardens)for(const [x,z] of g.cells)DIR.forEach(([a,b])=>{if(plan.grid.has(key(x+a,z+b)))for(const t of [-2+1e-6,2-1e-6])rim[g.id]=Math.max(rim[g.id],lift((x+a)*4+t,(z+b)*4),lift((x+a)*4,(z+b)*4+t));});
 for(const g of plan.gardens)if(isFinite(rim[g.id]))assert.ok(Math.abs(gardens[g.id].eaves-rim[g.id])<1e-3,`${w.id}: the eaves of garden ${g.id}`);
 const water=new Map<number,number>();for(const g of plan.gardens)if(g.motif==='pond'){const {ground}=gardens[g.id];assert.equal(water.get(g.building)??ground,ground,`${w.id}: two levels in the ponds of ${g.building}`);water.set(g.building,ground);}
 for(const e of plan.edges)for(const t of [-1.9,1.9]){const [dx,dz]=DIR[e.dir],floor=lift(e.x*4+(dx?dx*1.9:t),e.z*4+(dz?dz*1.9:t));if(floor-gardens[e.garden].ground<.45-1e-4)assert.fail(`${w.id}: garden ${e.garden} at ${e.x},${e.z}`);}
 for(const b of plan.backs)if(b.dyke)assert.ok(gardens[b.garden].ground<=-.45+1e-4,`${w.id}: water over the dyke at ${b.x},${b.z}`);
}));
test('the ground hides two bodies from each other or from neither, and flat ground hides nobody',()=>{
 let hidden=0;each((w,plan,relief)=>{
  const random=stream(w.seed*7919),{cells}=plan;let asked=0;
  while(asked<500){
   const a=cells[Math.floor(random()*cells.length)],b=cells[Math.floor(random()*cells.length)];if(Math.hypot(a.x-b.x,a.z-b.z)>10)continue;asked++;const [p,q]=[a,b].map(c=>[c.x*4,c.z*4] as const);
   const there=relief.blocked(...p,1.68,...q,1.5);if(relief.blocked(...q,1.5,...p,1.68)!==there)assert.fail(`${w.id}: ${a.x},${a.z} and ${b.x},${b.z}`);if(there)hidden++;
  }
  // Seen from the floor of a room, whatever hangs far above it is behind the ceiling.
  if(!relief.flat)for(const r of plan.rooms){if(relief.blocked(r.x1*4,r.z1*4,1.68,r.x2*4,r.z2*4,1.5))assert.fail(w.id+': a hill in a room');if(!relief.blocked(r.x1*4,r.z1*4,1.68,r.x2*4,r.z2*4,30))assert.fail(w.id+': through a ceiling');}
  const {cells:[a,b]}=plan;assert.equal(FLAT.blocked(a.x*4,a.z*4,1.68,b.x*4,b.z*4,-9),false);
 });
 assert.ok(hidden>30,'hills do hide: '+hidden);
});
test('every stage climbs as far as it should, the mountain alone has its own slopes',()=>{
 each((w,plan,{lift,flat})=>{
  const amp=AMPLITUDE[w.stage];assert.equal(flat,!amp,w.id);if(!amp)return;const heights=plan.cells.map(c=>lift(c.x*4,c.z*4)),low=Math.min(...heights),high=Math.max(...heights);
  const [least,most]=RANGE[w.stage];assert.ok(low>=least&&high<=most,`${w.id}: ${low} to ${high} m`);assert.ok(high-low>=(amp.building<1?1:3),`${w.id} is flat: ${low} to ${high} m`);
 });
 assert.equal(AMPLITUDE.mountain,null);
});
test('the same number builds the same hills',()=>{
 for(const w of [WORLDS[0],WORLDS[WORLDS.length-1]]){const {plan,relief}=w.layout,again=planRelief(plan,w.seed,w.stage,deck);for(const c of plan.cells)if(again.lift(c.x*4+1,c.z*4+1)!==relief.lift(c.x*4+1,c.z*4+1))assert.fail(w.id);}
});
