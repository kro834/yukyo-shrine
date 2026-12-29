import test from 'node:test';
import assert from 'node:assert/strict';
import {createSectorLayout} from '../app/sector-layout.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import {HALF,Ink,SPAN,buildPlan,cellIndex} from '../app/ink-map.ts';
import {CELL_PX,MAP_SKIN,allCells,paintCells,paintMarks,type MapView} from '../app/ink-raster.ts';
import {brushPath,createSketch,nameColumns,paintGate,seen,shown,spread,type MapSketch} from '../app/map-sketch.ts';
import {KINDS} from '../app/structures/index.ts';
import {raiseMap,type MapSite} from '../app/carried-map.ts';
import {districts} from '../app/districts.ts';
import {SECOND_DECK} from '../app/vertical-layout.ts';

type Call=[string,...unknown[]];
/** A canvas that only remembers. */
const recorder=()=>{const calls:Call[]=[],bag:Record<string,unknown>={canvas:{width:SPAN*CELL_PX,height:SPAN*CELL_PX},createPattern:()=>'ink',getImageData:(_x:number,_y:number,w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)})};
 const ctx=new Proxy(bag,{get:(t,k)=>k in t?t[k as string]:(...a:unknown[])=>{calls.push([k as string,...a]);},set:(t,k,v)=>{t[k as string]=v;calls.push(['='+String(k),v]);return true;}}) as unknown as CanvasRenderingContext2D;return {calls,ctx};};
const world=globalThis as {Path2D?:unknown;document?:unknown};
world.Path2D??=class{d:string;constructor(d=''){this.d=d;}moveTo(){}lineTo(){}arc(){}};
world.document??={createElement:()=>({width:0,height:0,getContext:()=>recorder().ctx})};

const houses=new Map<string,ReturnType<typeof raise>>();
function raise(stage:StageId,seed:number){const layout=createSectorLayout(seed,stage),sketch=createSketch(layout),plan={...buildPlan(0,layout.walked,new Map(),[],[],()=>false),sketch};return {layout,sketch,plan};}
/** One house at a time is large enough to be raised once. */
const house=(stage:StageId,seed=1)=>{const key=stage+seed;let h=houses.get(key);if(!h)houses.set(key,h=raise(stage,seed));return h;};
const stages=Object.keys(STAGES) as StageId[],of=(s:MapSketch,kind:string)=>s.marks.filter(m=>m.kind===kind),view:MapView={x:0,z:0,cx:400,cy:400,turn:0,cell:8,pin:17,width:800,height:800};

void test('every house has its name, and every lane its moons and its gates',()=>{
 for(const stage of stages){
  const {layout,sketch}=house(stage),{plan,movers}=layout;
  assert.equal(sketch.names.length,25,stage);assert.deepEqual(sketch.names.map(n=>n.text),plan.buildings.map(b=>b.name));
  for(const n of sketch.names){const [x,z]=plan.lanterns[n.building];assert.equal(n.by,cellIndex(x,z));assert.ok(layout.walked.some(c=>c.x===x&&c.z===z),'a name waits for ground that can be walked');const b=plan.buildings[n.building];for(const [a,c] of [[n.x,n.z],...n.also])assert.ok(Math.abs(a-b.cx)<=8&&Math.abs(c-b.cz)<=9,stage+' '+n.text+' lies in its own house');}
  assert.equal(of(sketch,'moon').length,movers.moons.length);assert.equal(movers.moons.length,12,stage);assert.deepEqual(of(sketch,'moon').map(m=>m.n).sort((a,b)=>a-b),[...Array(12).keys()]);
  const gates=of(sketch,'gate');assert.equal(gates.length,movers.gates.length);assert.equal(new Set(gates.map(g=>g.x+','+g.z)).size,gates.length,'one sign at each mouth');
  for(const [i,g] of gates.entries()){const m=movers.gates[i];assert.deepEqual([g.x*4,g.z*4,g.n],[m.x,m.z,m.colour==='white'?0:1]);assert.ok(g.by.length===2&&g.by.every(j=>j>=0));}
 }
});
void test('water lies in moats and ponds only, and never under a floor',()=>{
 for(const stage of stages){
  const {layout,sketch,plan}=house(stage),water=new Set(layout.plan.gardens.filter(g=>['moat','pond','torii'].includes(g.motif)).flatMap(g=>g.cells.map(([x,z])=>cellIndex(x,z))));
  for(let i=0;i<sketch.ground.length;i++){assert.equal(sketch.ground[i]===1,water.has(i));assert.equal(sketch.ground[i]>0,sketch.gardens[i]>0);}
  for(const [k,g] of layout.plan.gardens.entries()){assert.equal(sketch.long[k],g.type==='moat'?1:0);for(const i of sketch.rim[k])assert.ok(plan.cell[i],'a rim is floor');}
 }
});
void test('without ink there is nothing, and a garden comes with the first floor beside it',()=>{
 for(const stage of ['shrine','ultrareal','outer'] as const){
  const {sketch,plan}=house(stage),ink=new Ink(plan);
  for(let i=0;i<sketch.gardens.length;i++)assert.equal(seen(ink,i),0);for(const m of sketch.marks)assert.equal(shown(ink,m),false);
  const {calls,ctx}=recorder();paintCells(ctx,ink,allCells());assert.deepEqual(calls.filter(c=>['moveTo','lineTo','arc','ellipse','quadraticCurveTo','fillText'].includes(c[0])),[],'a blank sheet is blank');const at=calls.findIndex(c=>c[0]==='clip');assert.ok(!calls.slice(at).some(c=>c[0]==='rect'));
  assert.ok(!(()=>{const {calls,ctx}=recorder();paintMarks(ctx,[],ink,view);return calls;})().some(c=>c[0]==='fillText'||c[0]==='arc'),'no name and no gate on it either');
  for(const [k,rim] of sketch.rim.entries()){
   if(!rim.length)continue;const one=new Ink(plan);one.copy([rim[0]]);const own=[...sketch.gardens.keys()].filter(i=>sketch.gardens[i]===k+1),known=own.map(i=>seen(one,i));
   if(sketch.long[k])assert.ok(known.some(v=>v===1)&&known.every((v,n)=>v===0||Math.hypot(own[n]%SPAN-rim[0]%SPAN,(own[n]/SPAN|0)-(rim[0]/SPAN|0))<8),'a moat only as far as one sees');else assert.ok(known.every(v=>v===1));
  }
 }
});
void test('whatever new ink brings out is painted at once, in any order the same',()=>{
 const {sketch,plan}=house('shrine');
 // What a cell changes on the sheet lies inside what is painted when it gets ink.
 for(let i=0;i<plan.cell.length;i+=7){
  if(!plan.cell[i])continue;const before=new Ink(plan),after=new Ink(plan);after.copy([i]);const told=new Set([i]);spread(sketch,[i],j=>told.add(j));
  for(let j=0;j<sketch.gardens.length;j++)if(sketch.gardens[j]&&seen(after,j)!==seen(before,j))assert.ok(told.has(j),'garden '+j);
  for(const m of sketch.marks)if((m.kind==='grove'||m.kind==='court')&&shown(after,m))assert.ok(told.has(cellIndex(Math.round(m.x),Math.round(m.z))),m.kind);
 }
});
void test('the bank of the water has no seam where a corner is painted anew',()=>{
 for(const stage of ['shrine','outer'] as const){
  const {plan}=house(stage),ink=new Ink(plan);ink.all();
  // The lines of the bank, by their two ends in cells, and the cells that were wiped before they were drawn.
  const banks=(cells:Iterable<number>)=>{const {calls,ctx}=recorder();paintCells(ctx,ink,cells);const clip=calls.findIndex(c=>c[0]==='clip'),from=calls.findIndex(c=>c[0]==='=lineWidth'&&c[1]===CELL_PX*.07),lines=new Set<string>(),wiped=new Set<number>();
   for(const [name,x,z,w] of calls.slice(0,clip) as [string,number,number,number][])if(name==='rect')for(let i=0;i<w/CELL_PX;i++)wiped.add(z/CELL_PX*SPAN+x/CELL_PX+i);
   for(let i=from;calls[i][0]!=='stroke';i++)if(calls[i][0]==='moveTo')lines.add([...calls[i].slice(1),...calls[i+1].slice(1)].map(v=>(v as number)/CELL_PX).join());return {lines,wiped};};
  const all=[...banks(allCells()).lines];assert.ok(all.length>200);
  for(let i=0;i<SPAN*SPAN;i+=97*3+5){const {lines,wiped}=banks([i]);for(const l of all){const [x1,z1,x2]=l.split(',').map(Number),touched=x1===x2?[z1*SPAN+x1-1,z1*SPAN+x1]:[(z1-1)*SPAN+x1,z1*SPAN+x1];if(touched.some(j=>wiped.has(j)))assert.ok(lines.has(l),stage+' '+i+' loses the bank at '+l);}}
 }
});
void test('the picture of a house is the same every time',()=>{
 const plain=(s:MapSketch)=>JSON.stringify([[...s.ground],s.rim,s.marks,s.names]);
 const again=createSketch(createSectorLayout(1,'shrine'));assert.equal(plain(again),plain(house('shrine').sketch));
});
void test('an open gate and a shut one differ in shape, not only in colour',()=>{
 const draw=(black:boolean,open:boolean,across=0)=>{const {calls,ctx}=recorder();paintGate(ctx,50,50,4,black,open,across,1,MAP_SKIN);return calls;},rings=(c:Call[])=>c.filter(l=>l[0]==='arc').length,bars=(c:Call[])=>c.filter(l=>l[0]==='lineTo').length;
 for(const black of [false,true]){assert.ok(rings(draw(black,true))>rings(draw(black,false)));assert.equal(bars(draw(black,true)),0);assert.ok(bars(draw(black,false))>0);}
 const [,x,y]=draw(false,false,Math.PI/2).findLast(l=>l[0]==='lineTo')! as [string,number,number];assert.ok(Math.abs(x-50)<.01&&y>56,'the bar lies across the way');
 // The open white one is filled with light, the open black one is a hole.
 const fills=(black:boolean)=>draw(black,true).filter(l=>l[0]==='=fillStyle').at(-1)![1];assert.notEqual(fills(false),fills(true));
});
void test('on the sheet, too, the open gate is the open one and the bar of the other lies across its way',()=>{
 const {plan,sketch}=house('shrine'),ink=new Ink(plan),both=[0,1].map(n=>of(sketch,'gate').find(g=>g.n===n)!);
 for(const g of both)for(const open of ['white','black'] as const){
  const one=new Ink(plan);one.copy(g.by);const {calls,ctx}=recorder();paintMarks(ctx,[],one,view,MAP_SKIN,{open});
  const x=400+g.x*view.cell,y=400+g.z*view.cell,from=calls.findIndex(c=>c[0]==='arc'&&Math.abs((c[1] as number)-x)<.01&&Math.abs((c[2] as number)-y)<.01),own=calls.slice(from,from+24),bar=own.findIndex((c,i)=>c[0]==='moveTo'&&own[i+1]?.[0]==='lineTo'&&own[i+2]?.[0]==='stroke');assert.ok(from>=0);
  assert.equal(bar<0,(g.n===0)===(open==='white'));if(bar>=0){const [a,b]=[own[bar],own[bar+1]] as [string,number,number][];assert.ok(Math.abs((g.along?a[2]-b[2]:a[1]-b[1]))<.01,'across the way');}
 }
 ink.all();assert.ok(new Set(of(sketch,'gate').map(g=>g.along)).size===2,'both directions occur');
});
void test('at the bell the old signs stay under the new ones until these have come through',()=>{
 const {plan,sketch}=house('shrine'),ink=new Ink(plan);ink.all();const arcs=(say:Parameters<typeof paintMarks>[5])=>{const {calls,ctx}=recorder();paintMarks(ctx,[],ink,view,MAP_SKIN,say);return calls.filter(c=>c[0]==='arc').length;};
 const still=arcs({open:'black',was:'black',bled:1}),half=arcs({open:'black',was:'white',bled:.5});assert.ok(of(sketch,'gate').length>0&&half>still);assert.equal(arcs({open:'black',was:'white',bled:1}),still);
});
void test('names stand in columns as on the boards, and give way to things',()=>{
 assert.deepEqual(nameColumns('縁の下・一の渦'),{place:'縁の下',what:'一の渦'});assert.deepEqual(nameColumns('拝殿'),{place:'',what:'拝殿'});
 const {plan,sketch}=house('shrine'),n=sketch.names[12],ink=new Ink(plan);ink.copy([n.by]);
 const words=(o:{marks?:Parameters<typeof paintMarks>[1];me?:{x:number;y:number}}={})=>{const {calls,ctx}=recorder();paintMarks(ctx,o.marks??[],ink,view,MAP_SKIN,{me:o.me??null});return calls.filter(c=>c[0]==='fillText').map(c=>c[1]).join('');},{place,what}=nameColumns(n.text);
 assert.equal(words(),what+place);
 const x=400+n.x*8,y=400+n.z*8;assert.equal(words({me:{x,y}}),'','the visitor is never written over');
 assert.equal(words({marks:[{kind:'note',x:n.x*4,z:n.z*4}]}),'','nor is a thing');
});
/** An opening is a rhombus of one move and three lines; where they lie, and how large they are. */
const rhombs=(calls:Call[])=>calls.flatMap((c,i)=>c[0]==='moveTo'&&calls[i+4]?.[0]==='closePath'&&calls[i+1][1]!==c[1]&&calls[i+2][1]===c[1]?[{x:c[1] as number,y:calls[i+1][2] as number,r:(calls[i+1][1] as number)-(c[1] as number)}]:[]);
void test('no opening is drawn through the name of a structure, however small the sheet',()=>{
 let written=0,crossed=0;
 for(const stage of ['shrine','outer','circus','abyss'] as const){
  const {layout,plan}=house(stage),{plan:{lanterns}}=layout;
  for(const [k,from] of lanterns.entries())for(const [cell,pin] of [[3.1,16],[6,28]]){
   const ink=new Ink(plan);for(let i=0;i<plan.cell.length;i++)if(plan.cell[i]&&Math.hypot(i%SPAN-HALF-from[0],(i/SPAN|0)-HALF-from[1])<6+k%7)ink.copy([i]);
   const {calls,ctx}=recorder();paintMarks(ctx,layout.structures.placed.map(p=>({kind:'plate' as const,x:p.centre.x,z:p.centre.z,sign:p.name[0],used:true,name:p.name})),ink,{...view,cell,pin},MAP_SKIN,{still:true});
   const open=rhombs(calls),px=Math.max(11,pin*.56);for(const c of calls)if(c[0]==='fillText'&&(c[1] as string).length>1){written++;for(const o of open){const u=Math.abs(o.x-(c[2] as number))-(c[1] as string).length*px/2,v=Math.abs(o.y-(c[3] as number))-px*.55;if(Math.max(u,v)<o.r-2.1)crossed++;}}
  }
 }
 assert.ok(written>100,'names: '+written);assert.equal(crossed,0);
});
void test('what lies beside a bell gate steps aside, for where the stone lies is what it says',()=>{
 const {plan,sketch}=house('shrine'),ink=new Ink(plan);ink.all();
 for(const g of of(sketch,'gate'))for(const [dx,dz] of [[0,0],[.6,0],[0,-.6]])for(const turn of [0,1]){
  const {calls,ctx}=recorder(),v={...view,turn};paintMarks(ctx,[{kind:'note',x:(g.x+dx)*4,z:(g.z+dz)*4}],ink,v);const c=Math.cos(turn),n=Math.sin(turn),x=400+(g.x*c-g.z*n)*8,y=400+(g.x*n+g.z*c)*8,to=calls.find(c=>c[0]==='translate');if(!to){assert.ok(Math.max(Math.abs(x-400),Math.abs(y-400))>400-view.pin*2,'only the frame may take it away');continue;}
  assert.ok(Math.hypot((to[1] as number)-x,(to[2] as number)-y)>=view.pin/2+2.9,'the note hides the gate at '+g.x+','+g.z);
 }
});
void test('the letter of the north cuts no opening in half',()=>{
 const {plan,sketch}=house('shrine'),ink=new Ink(plan);ink.copy([sketch.names[12].by]);const draw=(north?:{x:number;y:number})=>{const {calls,ctx}=recorder();paintMarks(ctx,[],ink,view,MAP_SKIN,{north});return rhombs(calls);},[first]=draw();
 assert.ok(first);assert.ok(!draw({x:first.x+view.pin*.5,y:first.y}).some(o=>o.x===first.x&&o.y===first.y));
});
void test('a brushed mark keeps its picture',()=>{
 // A square with a hole: two outlines, the inner one the other way round.
 const d=brushPath(['####','#..#','#..#','####']);assert.equal(d.split('Z').length-1,2);assert.equal((d.match(/Q/g)??[]).length,8);
 for(const kind of KINDS){const own=stages.filter(stage=>kind.mark(stage).some(r=>r.includes('#')));assert.ok(own.length,kind.id);for(const stage of own){
  const rows=kind.mark(stage),d=brushPath(rows),numbers=d.match(/-?[\d.]+/g)!.map(Number);assert.ok(rows.length===12&&rows.every(r=>r.length===12),kind.id);assert.ok(numbers.every(v=>v>=-.2&&v<=12.2),kind.id);assert.ok(d.startsWith('M')&&d.endsWith('Z'));
  // The area of the outline by its corners is the number of dabs, up to the tremble of the hand.
  let area=0;for(const loop of d.split('Z').filter(Boolean)){const p=[...loop.matchAll(/Q(-?[\d.]+) (-?[\d.]+)/g)].map(m=>[+m[1],+m[2]]);p.forEach(([x,y],i)=>{const [a,b]=p[(i+1)%p.length];area+=(x*b-a*y)/2;});}
  const dabs=rows.join('').split('#').length-1;assert.ok(Math.abs(area-dabs)<dabs*.12+2,kind.id+' '+area+' '+dabs);
 }}
});
void test('the twelve moons grow from a sickle to the full one, and a leap points where it leads',()=>{
 const {plan,sketch}=house('shrine'),ink=new Ink(plan);ink.copy(of(sketch,'moon').flatMap(m=>m.by));const {calls,ctx}=recorder();paintCells(ctx,ink,allCells());
 // The bright side is half a disc and half an ellipse, which takes away from it until the moon is half full and adds to it afterwards.
 const light=calls.filter(c=>c[0]==='ellipse'&&(c.at(-3) as number)===Math.PI/2).map(c=>(c.at(-1)?-1:1)*(c[3] as number)/(c[4] as number)),order=of(sketch,'moon').map(m=>m.n);assert.equal(light.length,12);
 const sorted=light.map((l,i)=>[order[i],l]).sort((a,b)=>a[0]-b[0]).map(p=>p[1]);sorted.forEach((l,i)=>assert.ok(!i||l>sorted[i-1],'phase '+i));assert.ok(sorted[0]<-.7&&Math.abs(sorted[11]-1)<1e-9);
 const tips=(way:number|undefined,turn:number)=>{const {calls,ctx}=recorder();paintMarks(ctx,[{kind:'plate',x:0,z:0,sign:'舞',used:false,...way===undefined?{}:{way}}],new Ink(plan),{...view,turn});return calls.filter(c=>c[0]==='lineTo').map(c=>[(c[1] as number)-400,(c[2] as number)-400]).sort((a,b)=>Math.hypot(b[0],b[1])-Math.hypot(a[0],a[1]))[0];};
 for(const [way,turn,x,y] of [[0,0,0,-1],[2,0,1,0],[4,0,0,1],[2,Math.PI/2,0,1]]){const [a,b]=tips(way,turn),far=Math.hypot(a,b);assert.ok(far>view.pin*1.2&&Math.abs(a/far-x)<.01&&Math.abs(b/far-y)<.01,way+' '+turn);}assert.ok(Math.hypot(...tips(undefined,0) as [number,number])<view.pin*1.2,'nothing points out of a structure one leaves as one came');
});
void test('HALF of the raster holds every house',()=>{for(const stage of stages){const {sketch}=house(stage);for(const m of sketch.marks)assert.ok(Math.abs(m.x)<=HALF&&Math.abs(m.z)<=HALF);}});
void test('no sheet is raised in one piece',()=>{
 const {layout}=house('shrine'),site={layout,doors:{states:[]},goal:{altar:{x:0,z:0}},beads:[],notes:[],mirrorPickups:[],itemPickups:[],districts:districts(layout.sectors),sites:[],placeName:()=>'廊'} as unknown as MapSite;
 const steps=new Map<string,number>(),work=raiseMap(site);for(let s=work.next();!s.done;s=work.next())steps.set(s.value,(steps.get(s.value)??0)+1);
 // The upper two sheets have as many cells together as the lowest: each of these names stands for about that much work.
 for(const name of ['ways','sheet','sketch','sheets'])assert.ok((steps.get(name)??0)>=5,name+' '+steps.get(name));
});
void test('a hoist has a plate on both sheets it joins, and both are pressed once somebody was lifted',()=>{
 const {layout}=house('shrine'),lane=layout.walked.find(c=>!SECOND_DECK.grid.has(c.x+','+c.z)&&SECOND_DECK.grid.has((c.x+1)+','+c.z))!,stand={x:lane.x*4,z:lane.z*4};
 const placed=[{...layout.structures.placed[0],index:0,kind:'hoist' as const,name:'水昇り',centre:stand,cells:[{x:lane.x,z:lane.z,floor:true}],plan:{...layout.structures.placed[0].plan,drop:undefined}}];
 const site={layout:{...layout,structures:{...layout.structures,placed,at:layout.structures.at.bind(layout.structures)}},doors:{states:[]},goal:{altar:{x:0,z:0}},beads:[],notes:[],mirrorPickups:[],itemPickups:[],districts:districts(layout.sectors),sites:[],placeName:()=>'廊'} as unknown as MapSite;
 const work=raiseMap(site);let step=work.next(),slices=0;while(!step.done){slices++;step=work.next();}const map=step.value,{source}=map;assert.ok(slices>9,'raised in slices');assert.equal(source.open,'white');
 const look=(x:number,z:number,elevation:number)=>map.look(1,{position:{x,z},yaw:0,elevation,torch:true},()=>false,()=>false),plates=(floor:0|1)=>source.marks(floor).flatMap(m=>m.kind==='plate'?[[m.used,m.rise,m.way]]:[]);
 look(stand.x+4,stand.z,4.8);assert.deepEqual(plates(0),[]);assert.deepEqual(plates(1),[[false,-1,undefined]],'seen from the gallery above');
 look(stand.x,stand.z,0);assert.deepEqual(plates(0),[[true,1,undefined]]);assert.deepEqual(plates(1),[[true,-1,undefined]]);
 map.reset({whole:false,needsLight:false});assert.deepEqual([plates(0),plates(1)],[[],[]]);look(stand.x+4,stand.z,4.8);assert.deepEqual(plates(1),[[false,-1,undefined]],'a new night has not stood on anything');
});
