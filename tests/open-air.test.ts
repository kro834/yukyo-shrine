import test from 'node:test';
import assert from 'node:assert/strict';
import {DataUtils} from 'three';
import {DIR,type CorridorPlan} from '../app/corridor-plans.ts';
import {LampField} from '../app/lamp-field.ts';
import {NIGHT_BOUNDS,NIGHT_LIGHT as N,createNight,createOpenness,moonAt,railNear} from '../app/open-air.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import {createLampSight,nightOver} from '../app/world-sight.ts';

const ALL=Object.keys(STAGES) as StageId[],key=(x:number,z:number)=>x+','+z,CLIMB=N.y/-N.z;
/** A gallery along x with a garden three cells deep on its northern side, and a wall of house round about. */
const court=(section='gallery')=>({cells:[-1,0,1].map(x=>({x,z:0,h:3.45,kind:'passage',section,building:0,lamp:false,sky:false})),gardens:[{id:0,sky:true,cells:[-1,0,1].flatMap(x=>[-1,-2,-3].map(z=>[x,z]))}],edges:[-1,0,1].map(x=>({x,z:0,dir:3,garden:0,bay:'rail'})),lowered:[]}) as unknown as CorridorPlan;
const flat={lift:()=>0,gardens:[]};

test('under the eaves the moon stands between the rail and the lip of the roof',()=>{
 const night=createNight(court(),flat),out={low:0,high:0,sky:0};
 for(const z of [-1.5,0,1.8]){
  night.read(.3,z,out);const back=z+2;
  // Seen from a height, the rail and the house behind the garden are cleared at the same time or one after the other.
  assert.ok(Math.abs(out.low-Math.max(N.rail-back*CLIMB,N.house-(back+12)*CLIMB))<.02,`${z}: from ${out.low}`);
  assert.ok(Math.abs(out.high-(N.lip-(back+N.eaves)*CLIMB))<.02,`${z}: to ${out.high}`);
 }
 // The floor right behind the rail is dark, a stride farther in it is bright, and a face at the back wall never is.
 const read=createOpenness(court(),flat);assert.ok(read(.3,-1.5)<.5);assert.ok(read(.3,1.5)>.6);assert.equal(moonAt(night.read(.3,1.9,out),1.6),0);
 const hall=createNight(court('hall'),flat);assert.equal(moonAt(hall.read(.3,1.9,out),1.6),1,'a hall opens higher');
});

test('a garden keeps the light of its sky in the shadow of the house, and a tower throws a longer one',()=>{
 const plan=court(),read=createOpenness(plan,flat);assert.equal(read(0,-13.5),N.sky,'at the foot of the northern house');assert.equal(read(0,-3),1);
 const tower={kind:'sazae' as const,top:16.8,level:0,cells:[{x:0,z:-3,i:0,j:0,floor:true}]},shaded=createOpenness(plan,flat,{structures:[tower]});assert.equal(shaded(.8,-3),N.sky);
 assert.equal(createOpenness(plan,flat,{structures:[{...tower,kind:'taiko'}]})(.8,-3),1,'a bridge is no tower');
});

test('on every stage the light keeps its bounds: none indoors, none under a closed sky, never less than the sky gives',()=>{
 for(const stage of ALL){
  const l=createSectorLayout(17,stage),{plan}=l,sight=createLampSight(stage,l,l.doors.map(spec=>({spec,progress:0}))),night=nightOver(l,sight);
  if(!plan.gardens.some(g=>g.sky)){assert.equal(night,null,stage);continue;}
  assert.ok(night);const houses=new Set(l.structures.placed.flatMap(p=>p.cells.map(c=>key(c.x,c.z)))),behind=new Set(plan.edges.filter(e=>e.bay==='rail').map(e=>key(e.x,e.z)));let ground=0,lit=0,boards=0,silver=0;
  for(const g of plan.gardens)for(const [x,z] of g.cells){if(houses.has(key(x,z)))continue;for(const d of [-1.2,.4,1.7]){const v=night.floor(x*4+d,z*4-d);if(!g.sky){assert.equal(v,0,stage);continue;}assert.ok(v===1||v===N.sky,`${stage} ${v}`);ground++;if(v===1)lit++;}}
  for(const c of plan.cells){
   if(c.sky||houses.has(key(c.x,c.z))||night.floor(c.x*4,c.z*4)===N.sky)continue;
   for(const d of [-1.2,.4,1.7]){const v=night.floor(c.x*4+d,c.z*4-d);assert.ok(v>=0&&v<=1);if(c.section==='room'&&!night.asked(c.x,c.z))assert.equal(v,0);if(!behind.has(key(c.x,c.z)))continue;boards++;if(v>.6)silver++;}
  }
  if(ground){assert.ok(lit/ground>.25&&lit/ground<.6,`${stage}: ${lit/ground} of the ground`);assert.ok(silver/boards>.03&&silver/boards<.3,`${stage}: ${silver/boards} of the boards`);}
 }
});

test('no lantern, beam or rock below a ceiling lies in the night, and none under the cloth of the circus',()=>{
 for(const stage of ALL){
  const l=createSectorLayout(17,stage),{plan}=l,night=nightOver(l,createLampSight(stage,l,[])),out={low:0,high:0,sky:0};
  // Rock and ceilings close over the gardens of these three: the old rule holds there, and it knows no sky at all.
  if(stage==='abyss'||stage==='orchestra'||stage==='ultrareal'){assert.equal(night,null,stage);continue;}
  if(!night)continue;let covered=0,cloth=0;
  for(const c of plan.cells){
   const tent=stage==='circus'&&!c.sky&&(c.kind==='yokocho'||c.kind==='field');if(tent){cloth++;assert.equal(night.asked(c.x,c.z)&&night.read(c.x*4,c.z*4,out).sky===1,false,`${stage} ${c.x},${c.z} is open to the sky`);}
   if(c.sky||night.asked(c.x,c.z))continue;night.read(c.x*4+.4,c.z*4-.3,out);if(out.low===Infinity)continue;
   covered++;assert.ok(out.low>=l.relief.lift(c.x*4,c.z*4)+c.h-.01,`${stage} ${c.x},${c.z} ${c.kind}: the night begins at ${out.low} below a ceiling of ${c.h}`);
  }
  // Nor does a rock in a garden that lies below the upper decks.
  for(const g of plan.gardens)if(!g.sky)for(const [x,z] of g.cells)assert.equal(night.read(x*4+.4,z*4-.3,out).low,Infinity,`${stage}: garden ${g.id}`);
  assert.ok(covered>500,`${stage}: ${covered}`);if(stage==='circus')assert.ok(cloth>50,`${cloth}`);
 }
});

test('the map carries the night in the layer of its ground, whole or in slices, and without gardens it says so',()=>{
 const layout=createSectorLayout(17,'shrine'),open=nightOver(layout,createLampSight('shrine',layout,[]))!.asked,lamps=[{x:.3,y:2.7,z:12,floor:0,color:[1,.5,.2] as const,power:7}],build=(sliced:boolean)=>{const sight=createLampSight('shrine',layout,[]);return new LampField(sight,lamps,[],4,0,undefined,layout.ground,nightOver(layout,sight)!,sliced);};
 const whole=build(false),parts=build(true);assert.ok(parts.light.every(v=>!v)&&parts.tint.every(v=>!v),'nothing is done before it is asked for');for(const _ of parts.raise());
 assert.deepEqual(parts.light,whole.light);assert.deepEqual(parts.tint,whole.tint);assert.deepEqual(parts.notes,whole.notes);assert.equal([...whole.raise()].length,0);
 const base=whole.width*whole.height*whole.liftLayer!*4,read=(x:number,z:number)=>{const p=base+(Math.floor(z-whole.minZ)*whole.width+Math.floor(x-whole.minX))*4;return [0,1,2,3].map(k=>DataUtils.fromHalfFloat(whole.light[p+k]));};
 const garden=layout.plan.gardens.find(g=>g.sky&&g.type==='court'&&g.cells.length>8)!,[x,z]=garden.cells[4],[ground,low,high,sky]=read(x*4,z*4);
 assert.ok(Math.abs(ground-layout.ground(x*4,z*4))<.05);assert.ok(low>=NIGHT_BOUNDS.least&&low<NIGHT_BOUNDS.most);assert.equal(high,NIGHT_BOUNDS.most);assert.equal(sky,1);
 // Behind a lattice no seam of the garden's moonlight lies on the boards.
 let seams=0;for(const e of layout.plan.edges){const at=layout.plan.grid.get(e.x+','+e.z)!;// A lane without a ceiling stands in the night itself.
  if(e.bay!=='lattice'||at.sky||open(e.x,e.z)||layout.plan.edges.some(o=>o.x===e.x&&o.z===e.z&&o.bay==='rail'))continue;const [dx,dz]=DIR[e.dir];for(const across of [-1,0,1]){const [,low,high]=read(e.x*4+dx*1.6+dz*across,e.z*4+dz*1.6+dx*across);assert.ok(low>.1||high<-.1,`${e.x},${e.z}: the moon from ${low} to ${high}`);}seams++;}
 assert.ok(seams>5,`${seams} lattices`);
 const room=layout.rooms.find(r=>r.x2-r.x1>1)!;assert.equal(read(room.x1*4+4,room.z1*4+4)[3],0);
 const wide=createSectorLayout(17,'parallel'),plain=new LampField(createLampSight('parallel',wide,[]),lamps,[],4,0,undefined,wide.ground);
 assert.equal(DataUtils.fromHalfFloat(plain.light[plain.width*plain.height*plain.liftLayer!*4+3]),-1,'the old rule holds there');
});

test('between two chances to draw the night is asked about a few cells at most',()=>{
 const layout=createSectorLayout(17,'shrine'),sight=createLampSight('shrine',layout,[]),night=nightOver(layout,sight)!,read=night.read;let asked=0,most=0;
 night.read=(x,z,out)=>{if(night.asked(Math.round(x/4),Math.round(z/4)))asked++;return read(x,z,out);};
 // On a clock that is always late, every slice is as short as the work can be cut.
 const field=new LampField(sight,[],[],8,0,undefined,layout.ground,night,true),clock=performance.now;let late=0;performance.now=()=>late+=1e3;
 try{for(const _ of field.raise()){most=Math.max(most,asked);asked=0;}}finally{performance.now=clock;}
 assert.ok(most>0&&most<=8*64,`${most} questions in one go`);
});

test('whatever falls into a garden is looked for from its own rail, or from the open country that borders on it',()=>{
 for(const stage of ['shrine','outer','abyss'] as const){const {plan}=createSectorLayout(17,stage),rails=new Set(plan.edges.filter(e=>e.bay==='rail').map(e=>e.garden+'|'+key(e.x,e.z)));
  for(const g of plan.gardens){const own=new Set(g.cells.map(c=>key(c[0],c[1]))),rim=(x:number,z:number)=>plan.grid.get(key(x,z))?.section==='land'&&DIR.some(([dx,dz])=>own.has(key(x+dx,z+dz))),open=plan.edges.some(e=>e.garden===g.id&&e.bay==='rail')||plan.cells.some(c=>rim(c.x,c.z));
   for(const [x,z] of g.cells){const a=railNear(plan,x*4+.7,z*4-1.1);assert.ok(a&&plan.grid.has(key(a[0],a[1])),`${stage}: ${x},${z}`);assert.ok(!open||rails.has(g.id+'|'+key(a[0],a[1]))||rim(a[0],a[1]),`${stage}: ${x},${z} is looked for from ${a}`);}}
  for(const c of plan.lowered){const a=railNear(plan,c.x*4,c.z*4);assert.equal(a&&plan.grid.get(key(a[0],a[1]))?.section,'land');}
  const floor=plan.cells.find(c=>c.section==='hall')!;assert.equal(railNear(plan,floor.x*4,floor.z*4),null,'on a floor it is looked for where it lies');}
});
