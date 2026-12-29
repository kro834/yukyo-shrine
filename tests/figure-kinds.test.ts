import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import * as THREE from 'three';
import {cast,type Design} from '../app/figures/figure.ts';
import {Sculpt} from '../app/figures/sculpt.ts';
import {bows,halts,play,scenes} from './figure-scenes.ts';

/** Every body is put through the same scenes: asleep, waking, walking, suspecting, opening, startle, chase, trace, look, search, giving up, struck,
 * then halts at many moments of its step and passes under a lintel. Run one of them with KIND=fox. */
const HERE=new URL('../app/figures/kinds/',import.meta.url),only=process.env.KIND?.split(','),
 kinds=readdirSync(HERE).filter(f=>f.endsWith('.ts')&&f!=='sample.ts'&&!f.startsWith('_')).map(f=>f.slice(0,-3)).filter(k=>!only||only.includes(k));
/** Farthest any thread may be from the axis: a corridor is narrow and nobody may be touched by what is not there. */
const REACH:Record<string,number>={stalker:.8,mire:.8,/* Her hem trails for three pictures when she gets up again; struck, he drops the corner of his load beside him. */errorWatch:.61,normal:.62},FINALE=new Set(['hatred','wrath','hatredHotel','wrathHotel']),CRAWLS=new Set(['stalker','mire']);
/** Out of a grasp bent double, which the scene gives them from one picture to the next, the column of faces and the cabinet have far to go back. */
const RISES:Record<string,number>={hatred:.66,watcher:.48};
/** The first picture of these scenes throws the quarry from eight metres away to one, or starts an attack in its middle, which no night does. */
const LEAPS=new Set(['near','near and low','struck in the run']),/** The one great wooden arm folds up over its shoulder when a blow takes it out of the run; everybody else falls slower. */FOLDS:Record<string,number>={wrath:.5},/** Bent double, the rim of a hat or of a hem may dip into the boards where nobody sees it; the column of faces is pushed into them as a whole. */DIPS:Record<string,number>={hatred:.30},/** Here the feet are placed by the body, not by the walk. */OWN=new Set(['waking','stunned']),/** Here it has just halted, and some draw a foot in along the boards. */HALTS=new Set(['look','giving up','startle']),/** A pile of storeys that has just stood up on its legs again, a pilgrim who shuffles round on the spot without lifting his sandals, and one landing of the great wooden man. */SHUFFLES:Record<string,number>={crusher:.02,pilgrim:.03,wrath:.015};
const mm=(x:number)=>(x*1000).toFixed(x<.01?2:0)+' mm';
for(const kind of kinds)void test(kind+' keeps its measures, its stillness and its feet through every state',async t=>{
 const mod=await import(new URL(kind+'.ts',HERE).href) as Record<string,Design>,design=mod[kind];assert.ok(design,'the module exports a design named '+kind);
 const variants=design.variants??1,most=FINALE.has(kind)?22000:14000,wide=REACH[kind]??.6,triangles:number[]=[],faults:string[]=[],check=(ok:boolean,text:string)=>{if(!ok)faults.push(text);};
 for(let n=0;n<variants;n++){
  const a=performance.now(),{geometry:g,sculpt}=cast(kind,design,1,n),ms=performance.now()-a,tri=g.index!.count/3;triangles.push(tri);
  // Points that come between two pauses: the measure of a slice that does not depend on the machine. Six thousand are about fifty milliseconds.
  const again=new Sculpt(1),work=again.slices(()=>design.build(again,n));let was=0,lump=0;while(!work.next().done){lump=Math.max(lump,again.vertices-was);was=again.vertices;}check(lump<=6000,`variant ${n}: ${lump} points in one slice`);
  check(sculpt.names.length<=48,`${sculpt.names.length} bones`);check(tri<=most,`variant ${n}: ${tri} triangles`);
  for(const [name,attribute] of Object.entries(g.attributes))for(const x of (attribute as THREE.BufferAttribute).array as Float32Array)if(!Number.isFinite(x)){faults.push(name+' holds something that is no number');break;}
  const run=play(kind,design,n);
  t.diagnostic(`variant ${n}: ${sculpt.names.length} bones, ${tri} triangles, at most ${lump} points at once, built in ${ms.toFixed(0)} ms, ${run.cost.toFixed(2)} ms a frame`);
  for(const s of run.scenes){
   t.diagnostic(`  ${s.name.padEnd(22)} reach ${s.wide.toFixed(2)}  height ${s.low.toFixed(2)}…${s.high.toFixed(2)}  fastest ${mm(s.jump)}  stir ${mm(s.stir)}  foot slip ${mm(s.slip)}`);
   check(s.wide<=wide+.01,`${s.name}: ${s.wide.toFixed(3)} m from the axis`);check(s.high<=2.76,`${s.name}: ${s.high.toFixed(2)} m high`);check(s.low>=-.045,`${s.name}: ${s.low.toFixed(3)} m under the floor`);
   const still=scenes(1,1,kind).find(x=>x.name===s.name)!;if(still.still!==undefined)check(s.stir<=still.most!,`${s.name}: still moves ${mm(s.stir)} in a frame`);
   // A foot keeps its place in the world while the body turns a right angle within one picture: seen from the body it leaps.
   check(s.jump<=(s.name==='stunned'?FOLDS[kind]??.34:s.name.includes('corner')&&!s.at?.45:.34)||!s.at&&LEAPS.has(s.name),`${s.name}: something jumps ${mm(s.jump)} in picture ${s.at}`);check(OWN.has(s.name)||s.slip<=(s.name.includes('corner')?.045:HALTS.has(s.name)?.03:SHUFFLES[kind]??.012),`${s.name}: a loaded foot slips ${mm(s.slip)}`);
  }
 }
 // Whoever stops has stopped: the feet within a quarter of a second, and what hangs from him soon after.
 const rest=halts(kind,design);t.diagnostic(`halts: feet at rest after ${rest.feet.toFixed(2)} s, everything after ${rest.all.toFixed(2)} s, fastest ${mm(rest.jump)}`);
 check(rest.feet<=.28,`after a halt the feet go on for ${rest.feet.toFixed(2)} s`);check(rest.all<=(kind==='wrathHotel'?.5:.35),`after a halt something moves for ${rest.all.toFixed(2)} s`);check(rest.jump<=.34,`halting, something jumps ${mm(rest.jump)}`);
 if(!CRAWLS.has(kind))for(let n=0;n<variants;n++){
  const low=bows(kind,design,n);t.diagnostic(`bent double, variant ${n}: height ${low.low.toFixed(3)}…${low.high.toFixed(3)} (${low.where}), reach ${low.wide.toFixed(2)}, fastest ${mm(low.flow)}, at a turn of mind ${mm(low.jump)}, getting up ${mm(low.rise)}, foot slip ${mm(low.slip)}`);
  check(low.flow<=(kind==='hatred'?.55:.5),`bent double something leaps ${mm(low.flow)}`);check(low.rise<=(RISES[kind]??.38),`struck while bent double it leaps ${mm(low.rise)} when it is let go`);check(low.high<=1.05,`bent double it is still ${low.high.toFixed(3)} m high (${low.where})`);check(low.low>=-(DIPS[kind]??.17),`bent double it reaches ${low.low.toFixed(3)} m under the floor`);check(low.slip<=.03,`bent double a loaded foot slips ${mm(low.slip)}`);
 }
 const phone=cast(kind,design,.58,0).geometry,full=cast(kind,design,1,0).geometry;phone.computeBoundingBox();full.computeBoundingBox();
 const share=phone.index!.count/full.index!.count;t.diagnostic(`on phones ${phone.index!.count/3} triangles, ${(share*100).toFixed(0)} %`);check(share<.5,`the phone version keeps ${(share*100).toFixed(0)} % of the triangles`);
 for(const c of ['x','y','z'] as const)check(Math.abs(phone.boundingBox!.min[c]-full.boundingBox!.min[c])<.04&&Math.abs(phone.boundingBox!.max[c]-full.boundingBox!.max[c])<.04,'a part is missing on phones along '+c);
 // Slow and fast machines show the same being.
 for(const fps of [20,144])for(const s of play(kind,design,0,fps).scenes)check(s.wide<=wide+.04&&s.high<=2.79,`${s.name} at ${fps} pictures a second: ${s.wide.toFixed(2)} m wide, ${s.high.toFixed(2)} m high`);
 assert.deepEqual(faults,[],faults.join('\n'));
});
if(!kinds.length)void test('no bodies yet',()=>{});
