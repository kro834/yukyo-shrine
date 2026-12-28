import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createSectorLayout} from '../app/sector-layout.ts';
import {createLampSight,createSight,fogReach} from '../app/world-sight.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import {belowUpperDeck,underUpperDeck} from '../app/ground-clearance.ts';
import {SECOND_DECK,THIRD_DECK} from '../app/vertical-layout.ts';
import {upperDoors} from '../app/annex.ts';
import {parallelOpen} from '../app/parallel-world.ts';
import {StaticBatch,needsTiles} from '../app/static-batch.ts';
import {StaticField} from '../app/static-field.ts';
import {Sightlines} from '../app/sightlines.ts';

const ALL=Object.keys(STAGES) as StageId[],CELL=4,at=(v:number)=>Math.round(v/CELL);
const random=(seed:number)=>()=>((seed=Math.imul(seed^seed>>>15,2246822507)+0x9e3779b9|0)>>>0)/2**32;
const doorsOf=(l:ReturnType<typeof createSectorLayout>)=>[...l.doors,...upperDoors].map(spec=>({spec,progress:0}));

test('a closed room beside a deck keeps its ceiling, a room under it does not',()=>{
 let beside=0,under=0;
 for(const stage of ALL)for(const c of createSectorLayout(17,stage).cells){
  const box=[c.x*4-2,c.x*4+2,c.z*4-2,c.z*4+2] as const,deck=SECOND_DECK.grid.has(c.x+','+c.z);assert.equal(underUpperDeck(...box),deck);
  if(deck){under++;assert.equal(belowUpperDeck(...box),true);}else if(belowUpperDeck(...box))beside++;
 }
 assert.ok(under>500&&beside>500,'the two questions differ along every edge of the deck');
});

test('every cell that a line of sight enters is reported, on every stage',()=>{
 for(const stage of ALL){
  const l=createSectorLayout(17,stage),doors=doorsOf(l),sight=createSight(stage,l,doors),rnd=random(ALL.indexOf(stage)+5);
  if(stage==='mountain'){assert.equal(sight,null);continue;}
  assert.ok(sight);const edge=(x:number,z:number)=>x+','+z,walls=new Set<string>(),shut=new Map(doors.filter(d=>!d.spec.floor).map(d=>[edge(d.spec.x,d.spec.z),d]));
  for(const w of l.walls){const rail=stage==='parallel'&&!w.twoSided&&parallelOpen(l.grid.get(at(w.x+w.insideX*2)+','+at(w.z+w.insideZ*2))?.kind??'hall');if(w.h>=2.6&&!rail)walls.add(edge(w.x,w.z));}
  // The far side of a garden and the bodies of buildings in it end a view like any other wall.
  for(const w of [...l.backs.filter(b=>!b.open),...l.structures.walls])walls.add(edge(w.x,w.z));
  let entered=0;
  for(let e=0;e<20;e++){
   const c=l.cells[Math.floor(rnd()*l.cells.length)],x=c.x*4+rnd()*3.6-1.8,z=c.z*4+rnd()*3.6-1.8;for(const d of doors)d.progress=rnd()<.4?.02:0;sight.look(x,z,0,72);
   for(let k=0;k<360;k++){
    const a=(k+rnd())*Math.PI/180,dx=Math.cos(a),dz=Math.sin(a);let i=at(x),j=at(z);
    for(;;){
     const tx=((i+Math.sign(dx)*.5)*4-x)/dx,tz=((j+Math.sign(dz)*.5)*4-z)/dz,t=Math.min(tx,tz);if(!(t<70)||Math.abs(tx-tz)<1e-6)break;
     const key=tx<tz?edge(i*4+Math.sign(dx)*2,j*4):edge(i*4,j*4+Math.sign(dz)*2);if(walls.has(key)||stage!=='circus'&&shut.get(key)?.progress===0)break;
     if(tx<tz)i+=Math.sign(dx);else j+=Math.sign(dz);if(!sight.sees(i*4,j*4)&&!sight.lost)assert.fail(`${stage}: cell ${i},${j} from ${x},${z}`);
     entered++;
    }
   }
  }
  assert.ok(entered>10000,stage+' '+entered);
 }
});

test('upper storeys end at their walls, and the parallel decks show from everywhere below the sky',()=>{
 for(const stage of ['shrine','ultrareal','parallel'] as const){
  const l=createSectorLayout(17,stage),sight=createSight(stage,l,doorsOf(l))!,terrace=stage==='parallel';
  for(const [layer,deck] of [[1,SECOND_DECK],[2,THIRD_DECK]] as const){const c=deck.cells[Math.floor(deck.cells.length/2)];sight.look(c.x*4,c.z*4,layer);assert.equal(sight.sees(c.x*4,c.z*4,layer),true);
   const hidden=deck.cells.filter(o=>!sight.sees(o.x*4,o.z*4,layer)).length;if(terrace)assert.equal(hidden,0);else assert.ok(hidden>deck.cells.length*.3);}
 }
});

test('a room without a ceiling of its own shows the slab above it',()=>{
 const l=createSectorLayout(17,'abyss'),sight=createSight('abyss',l,doorsOf(l))!,room=l.cells.filter(c=>c.kind!=='cave'&&c.h>=4.5&&c.h<5.8&&SECOND_DECK.grid.has(c.x+','+c.z));
 assert.ok(room.length>10);for(const c of room.slice(0,20)){sight.look(c.x*4,c.z*4,0);assert.equal(sight.sees(c.x*4,c.z*4,1),true);}
});

test('a wall that stops short of the ceiling hides nothing; the lamps keep the plain walls',()=>{
 const l=createSectorLayout(17,'error'),doors=doorsOf(l),side=(w:(typeof l.walls)[number],k:number)=>l.grid.get(at(w.x+w.insideX*2*k)+','+at(w.z+w.insideZ*2*k))?.kind;
 // The vault of a cave rises over the partitions between its rooms.
 const w=l.walls.find(w=>w.twoSided&&w.h>=2.6&&side(w,1)==='cave'&&side(w,-1)==='cave')!;
 assert.ok(w,'this layout has such a wall');const near={x:w.x+w.insideX*1.5,z:w.z+w.insideZ*1.5},beyond=[w.x-w.insideX*2,w.z-w.insideZ*2] as const,plain=createLampSight('error',l,doors),fine=createSight('error',l,doors)!;
 const reached=(s:Sightlines)=>{s.look(near.x,near.z,0,6);let hit=false;s.each((_at,layer,x,z)=>{if(!layer&&x===at(beyond[0])&&z===at(beyond[1]))hit=true;});return hit;};
 assert.equal(reached(fine),true);assert.equal(reached(plain),false);
});

test('the view is worked out again only when something about it changed',()=>{
 const door={spec:{x:2,z:0,alongX:false},progress:0},s=new Sightlines([{cells:Array.from({length:9},(_,x)=>({x:x-4,z:0})),walls:[],doors:[door],enclosed:true}]);
 assert.equal(s.look(0,0),true);assert.equal(s.look(0,0),false);assert.equal(s.sees(12,0),false);
 door.progress=.3;assert.equal(s.look(0,0),true);assert.equal(s.sees(12,0),true);door.progress=.6;assert.equal(s.look(0,0),false,'further open shows no more');door.progress=0;assert.equal(s.look(0,0),true);assert.equal(s.sees(12,0),false);
 assert.equal(s.look(0,0,0,40),true,'another range is another question');assert.equal(s.look(.1,0,0,40),true);
});

test('from the very line between two cells both sides are seen, but not through a wall that stands on it',()=>{
 const cells=[];for(let x=-6;x<=6;x++)for(let z=-6;z<=6;z++)cells.push({x,z});
 const open=new Sightlines([{cells,walls:[],enclosed:true}]);for(const [x,z] of [[2,1],[-2,1],[1,2],[1,-6],[2,2],[-2,-6]]){open.look(x,z);assert.equal(cells.filter(c=>!open.sees(c.x*4,c.z*4)).length,0,x+','+z);}
 const wall=new Sightlines([{cells,walls:cells.filter(c=>c.x===0).map(c=>({x:2,z:c.z*4,alongX:false})),enclosed:true}]);wall.look(2,1);assert.equal(wall.sees(20,0),true);assert.equal(wall.sees(-12,0),false);
});

test('static scenery ends where the fog has swallowed it',()=>{
 const wall=(s:StageId)=>Math.round(fogReach(s,STAGES[s].density,'wood'));
 assert.deepEqual(Object.fromEntries(ALL.map(s=>[s,wall(s)])),{ultrareal:110,mountain:64,parallel:110,shrine:87,abyss:47,outer:110,orchestra:56,circus:81,error:60});
 assert.equal(fogReach('mountain',.033,'rock'),300);assert.ok(fogReach('abyss',.038,'light')>fogReach('abyss',.038,'wood'),'a lamp carries further than a wall');assert.equal(fogReach('shrine',0,'wood'),110);
});

const boxes=()=>{const b=new StaticBatch();for(let i=0;i<400;i++)b.geometry(['wood','cloth','glass'][i%3],new THREE.BoxGeometry(1+i%3,1,1).translate(i%40*4-80,.5+(i%5?0:-2),Math.floor(i/40)*9));return b;};
test('the batch packs in pieces what it packs at once, and only what has to be sorted stays in tiles',()=>{
 const split=(m:string)=>m==='glass',whole=boxes().build(split),steps=[...boxes().packing(split)].filter(b=>!!b);
 assert.equal(steps.length,whole.length);steps.forEach((b,i)=>{assert.equal(b.material,whole[i].material);assert.deepEqual(b.ranges,whole[i].ranges);for(const n of ['position','normal','uv','aEdge','aBox'])assert.deepEqual(b.geometry.getAttribute(n).array,whole[i].geometry.getAttribute(n).array);assert.deepEqual(b.geometry.index!.array,whole[i].geometry.index!.array);
  const exact=new THREE.Box3().setFromBufferAttribute(b.geometry.getAttribute('position') as THREE.BufferAttribute);assert.ok(b.geometry.boundingBox!.clone().expandByScalar(.01).containsBox(exact));});
 assert.equal(whole.filter(b=>b.material==='cloth').length,1);assert.ok(whole.filter(b=>b.material==='glass').length>5);
 assert.deepEqual([needsTiles('circusRed',{transparent:false}),needsTiles('civicGlass',{transparent:true}),needsTiles('grass',{transparent:false}),needsTiles('water',{transparent:false})],[false,true,true,true]);
});

test('a material with nothing in sight is not submitted; deep ground shows under the walls of the open air',()=>{
 const batch=boxes(),field=new StaticField(batch.regions);for(const {geometry,ranges} of batch.build())field.add(new THREE.Mesh(geometry,new THREE.MeshBasicMaterial()),ranges,()=>20);
 const cells=[];for(let x=-22;x<=22;x++)for(let z=-2;z<=24;z++)cells.push({x,z});
 const closed=new Sightlines([{cells,walls:cells.flatMap(c=>[{x:c.x*4+2,z:c.z*4,alongX:false},{x:c.x*4,z:c.z*4+2,alongX:true}]),enclosed:false}],[]);
 closed.look(0,0);field.look(closed,batch.tile,0,0,110);const few=[...field.ranges()].filter(r=>r.count&&field.visible(r.region)).length,all=[...field.ranges()].filter(r=>r.count).length;assert.ok(few<all/3);
 field.look(closed,batch.tile,0,-1000,110);assert.ok(field.meshes.every(m=>!m.visible));let during=0;field.rehearse(()=>during=field.meshes.filter(m=>m.visible).length);assert.equal(during,field.meshes.length);assert.ok(field.meshes.every(m=>!m.visible));
 const open=new Sightlines([{cells,walls:cells.flatMap(c=>[{x:c.x*4+2,z:c.z*4,alongX:false},{x:c.x*4,z:c.z*4+2,alongX:true}]),enclosed:false}],[],()=>true);
 open.look(0,0);field.look(open,batch.tile,0,0,110);batch.regions.forEach((r,i)=>{if(r.min[1]<-1)assert.equal(field.visible(i),true);});assert.ok(batch.regions.some(r=>r.min[1]<-1));
});
