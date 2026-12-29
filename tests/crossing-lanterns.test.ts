import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createSectorLayout} from '../app/sector-layout.ts';
import {Doors,Enemies} from '../app/shrine-gameplay.ts';
import {stairRails,upperDoors,STAIRS} from '../app/annex.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import type {Bead} from '../app/magatama.ts';
import {districtAt,districts,type District} from '../app/districts.ts';
import {CrossingLanterns,FLAME,LANTERN,LANTERN_LAMP,lanternBlocker,lanternCue,lanternLamp,lanternLight,lanternSites,readLantern,type LanternEvent,type Site} from '../app/crossing-lanterns.ts';
import {createCrossingLanterns} from '../app/crossing-lantern-mesh.ts';

const stages=Object.keys(STAGES) as StageId[],clear=()=>true;
void test('every district of every stage has one lantern in a free corner of a real crossing',()=>{
 for(const stage of stages)for(const seed of [17,42]){
  const layout=createSectorLayout(seed,stage),list=districts(layout.sectors),doors=new Doors([...layout.doors,...upperDoors]),walls=[...layout.obstacles,...doors.frames,...stairRails],nav=new Enemies(layout.walked,[...walls,...STAIRS]);
  const inRoom=(x:number,z:number)=>layout.rooms.some(r=>x>=r.x1*4-2&&x<=r.x2*4+2&&z>=r.z1*4-2&&z<=r.z2*4+2),wanted=new Set(layout.plan.lanterns.map(([x,z])=>x+','+z)),sites=lanternSites(list,layout.sectors,nav.nodes,nav.graph,inRoom,walls,wanted);
  assert.equal(sites.length,25,stage+' '+seed);assert.equal(new Set(sites.map(s=>s.district.kana)).size,25);assert.equal(new Set(sites.map(s=>s.cell)).size,25);
  // The first lantern greets whoever begins, on the crossing in front of the first court; in the ring of the circus it hangs in the middle.
  assert.equal(sites.find(s=>s.district.kana==='わ')!.cell,stage==='circus'?'0,0':'0,3');assert.ok(sites.every(s=>wanted.has(s.cell)),stage+' '+seed);
  for(const s of sites){
   assert.ok(nav.graph.get(s.cell)!.length>=3);assert.ok(!inRoom(s.position.x,s.position.z));assert.equal(districtAt(list,s.position),s.district);assert.equal(districtAt(list,s.corner),s.district);
   const b=lanternBlocker(s);assert.ok(!walls.some(o=>b.minX<o.maxX&&b.maxX>o.minX&&b.minZ<o.maxZ&&b.maxZ>o.minZ),stage+' '+s.district.kana);
   assert.ok(layout.doors.every(d=>Math.hypot(d.x-s.position.x,d.z-s.position.z)>=8),'nobody steps out of a room into a lantern');
   // Its body must not close the crossing for anyone.
   assert.ok(Math.max(Math.abs(s.corner.x-s.position.x),Math.abs(s.corner.z-s.position.z))-LANTERN.size/2>=1.03);
  }
  assert.deepEqual(lanternSites(list,[...layout.sectors].reverse(),nav.nodes,nav.graph,inRoom,walls,wanted),sites);
 }
});
void test('furniture in every corner moves a lantern to the next crossing',()=>{
 const sector=[{id:'a',row:0,col:0,x1:-8,x2:8,z1:-8,z2:8,kind:'hall'}],cells=[[0,0],[4,0]].flatMap(([x,z])=>[[x,z],[x+1,z],[x-1,z],[x,z+1],[x,z-1]]),nodes=new Map(cells.map(([x,z])=>[x+','+z,{x:x*4,z:z*4}]));
 const graph=new Map([...nodes.keys()].map(k=>{const [x,z]=k.split(',').map(Number);return [k,[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>(x+a)+','+(z+b)).filter(n=>nodes.has(n))] as const;}));
 const put=(blocked:{minX:number;maxX:number;minZ:number;maxZ:number}[])=>lanternSites(districts(sector),sector,nodes,graph,()=>false,blocked)[0];
 assert.equal(put([]).cell,'0,0');assert.deepEqual(put([]).corner,{x:1.55,z:-1.55});assert.deepEqual(put([{minX:1,maxX:2,minZ:-2,maxZ:-1}]).corner,{x:-1.55,z:-1.55});
 assert.equal(put([{minX:-2,maxX:2,minZ:-2,maxZ:2}]).cell,'4,0');assert.equal(lanternSites(districts(sector),sector,nodes,graph,()=>false,[{minX:-90,maxX:90,minZ:-90,maxZ:90}]).length,0);
});

const district=(index:number,x:number,colour:District['colour']='blue'):District=>({index,kana:'いろはに'[index],colour,kind:'hall',centre:{x,z:0}});
const list=[district(0,0),district(1,76),district(2,152),district(3,-76,'red')],at=(p:{x:number;z:number})=>list[p.x<-38?3:p.x<38?0:p.x<114?1:2];
const sites:Site[]=list.map(d=>({index:d.index,district:d,cell:d.centre.x/4+',0',position:{...d.centre},corner:{x:d.centre.x+1.55,z:-1.55},family:'wood'}));
const bead=(id:string,x:number,z:number,o:Partial<Bead>={}):Bead=>({id,position:{x,z},floor:0,collected:false,color:'blue',offered:false,home:{x,z,floor:0},...o});
void test('a lantern counts its own district and leans toward the next',()=>{
 const beads=[bead('a',5,5),bead('b',-9,3),bead('c',80,0),bead('d',152,-140),bead('up',2,2,{floor:4.8}),bead('r',-70,0,{color:'red'})];
 assert.deepEqual(readLantern(sites[0],beads,at),{colour:'blue',count:2,lean:2,upstairs:false});
 assert.deepEqual(readLantern(sites[3],beads,at),{colour:'red',count:1,lean:null,upstairs:false});
 beads[0].collected=true;beads[1].dropped=true;beads[2].offered=true;assert.deepEqual(readLantern(sites[0],beads,at),{colour:'blue',count:0,lean:1,upstairs:false});
 beads[3].collected=true;assert.deepEqual(readLantern(sites[0],beads,at),{colour:'blue',count:0,lean:null,upstairs:true});
 beads[4].collected=true;assert.deepEqual(readLantern(sites[0],beads,at),{colour:'blue',count:0,lean:null,upstairs:false});
 const tie=[bead('z',76,0),bead('y',0,76)];assert.equal(readLantern({...sites[0]},tie,p=>p.x||p.z?list[1]:list[0]).lean,4,'equal distances are settled by name');
});

type Input=Parameters<CrossingLanterns['step']>[2];
const input=(o:Partial<Input>={}):Input=>({position:{x:0,z:0},floor:0,move:0,running:false,struck:false,finale:false,touching:null,masks:[],beads:[],...o});
const run=(l:CrossingLanterns,seconds:number,o:Partial<Input>={},live=true)=>{const out:LanternEvent[]=[];for(let t=0;t<Math.round(seconds*60);t++)out.push(...l.step(1/60,live?1/60:0,input(o)));return out;};
void test('one press takes 1.2 seconds, a step after the first moment lets go at no cost',()=>{
 const beads=[bead('a',5,5)],l=new CrossingLanterns(sites,at);l.begin(sites[0]);assert.equal(l.states[0],'lighting');assert.equal(l.active,sites[0]);
 assert.deepEqual(run(l,.3,{move:1,running:true,beads}),[]);assert.ok(l.progress>.24&&l.progress<.26);
 assert.deepEqual(run(l,.85,{beads}),[]);const [e]=run(l,.1,{beads});assert.deepEqual(e,{kind:'lit',site:sites[0],reading:{colour:'blue',count:1,lean:null,upstairs:false},again:false});
 assert.equal(l.states[0],'lit');assert.equal(l.active,null);assert.equal(l.progress,0);assert.equal(l.lit,1);assert.equal(l.last!.site,sites[0]);
 for(const stop of [{move:.31},{running:true},{struck:true},{position:{x:9,z:0}},{floor:4.8}]){const m=new CrossingLanterns(sites,at);m.begin(sites[0]);run(m,.35);run(m,.05,stop);assert.equal(m.states[0],'unlit',JSON.stringify(stop));assert.equal(m.progress,0);assert.deepEqual(run(m,2),[]);}
 const slow=new CrossingLanterns(sites,at);slow.begin(sites[0]);assert.equal(run(slow,1.3,{move:.3}).length,1,'a trembling stick does not count as walking');
 const still=new CrossingLanterns(sites,at);still.begin(sites[0]);assert.equal(run(still,1.3,{},false).length,1,'hands keep moving while time stands still');
 const struck=new CrossingLanterns(sites,at);struck.begin(sites[0]);run(struck,.05,{struck:true});assert.equal(struck.states[0],'unlit','a hit counts from the first moment');
});
void test('flames follow the beads, dropped ones do not count',()=>{
 const beads=[bead('a',5,5),bead('b',6,5),bead('c',80,0)],l=new CrossingLanterns(sites,at);l.begin(sites[0]);run(l,1.3,{beads});
 beads[0].collected=true;let [e]=run(l,.05,{beads});assert.equal(e.kind,'changed');assert.equal(l.readings[0]!.count,1);assert.equal(l.last!.reading.count,1);assert.deepEqual(run(l,1,{beads}),[]);
 Object.assign(beads[0],{collected:false,dropped:true});assert.deepEqual(run(l,.1,{beads}),[]);beads[0].dropped=false;[e]=run(l,.1,{beads});assert.ok(e.kind==='changed'&&e.reading.count===2);
});
void test('only a waking mask that lingers snuffs a flame, and never while time stands still',()=>{
 const mask=(o={})=>[{position:{x:3,z:-1.55},floor:0,awake:true,...o}],lit=()=>{const l=new CrossingLanterns(sites,at);l.lightAll([]);return l;};
 let l=lit();assert.deepEqual(run(l,1.95,{masks:mask()}),[]);const [e]=run(l,.1,{masks:mask()});assert.deepEqual(e,{kind:'snuffed',site:sites[0]});assert.equal(l.states[0],'snuffed');assert.equal(l.readings[0],null);assert.equal(l.lit,4);
 for(const [masks,live] of [[mask({awake:false}),true],[mask({floor:4.8}),true],[mask({position:{x:4.3,z:-1.55}}),true],[mask(),false]] as const){l=lit();assert.deepEqual(run(l,5,{masks},live),[]);}
 l=lit();run(l,1.5,{masks:mask()});run(l,.1);assert.deepEqual(run(l,1.5,{masks:mask()}),[],'passing twice is not lingering');
 l=lit();run(l,2.1,{masks:mask()});assert.equal(l.near({x:1.55,z:.4},0,0,clear),sites[0]);l.begin(sites[0]);const [again]=run(l,1.3);assert.ok(again.kind==='lit'&&again.again);
});
void test('a lantern is offered from in front, close by, on its floor and without a wall between',()=>{
 const l=new CrossingLanterns(sites,at),p={x:1.55,z:.5};assert.equal(l.near(p,0,0,clear),sites[0]);assert.equal(l.near(p,Math.PI,0,clear),null);assert.equal(l.near(p,Math.PI/180*58,0,clear),sites[0]);assert.equal(l.near(p,Math.PI/180*62,0,clear),null);assert.equal(l.passing(p,0,clear),sites[0]);
 assert.equal(l.near({x:1.55,z:.95},0,0,clear),null);assert.equal(l.near(p,0,4.8,clear),null);assert.equal(l.near(p,0,0,()=>false),null);assert.equal(l.near({x:NaN,z:0},0,0,clear),null);
 let end={x:0,z:0};l.near(p,0,0,(_,b)=>{end=b;return true;});const b=lanternBlocker(sites[0]);assert.ok(end.z>b.maxZ+.05,'its own body never hides it');
 assert.equal(l.flameNear(p,0),null);l.lightAll([]);assert.equal(l.near(p,0,0,clear),null,'nothing to do at a burning one');assert.equal(l.flameNear(p,0),sites[0]);assert.equal(l.flameNear(p,0,()=>false),null);assert.equal(l.flameNear(p,4.8),null);assert.equal(l.flameNear({x:1.55,z:1},0),null);
});
void test('in the finale flames light in passing, burn in order of distance and speak of beads again after a capture',()=>{
 const beads=[bead('a',5,5)],l=new CrossingLanterns(sites,at);for(const s of [sites[2],sites[0]]){l.begin(s);run(l,1.3,{position:s.position,beads});}
 l.homeward({x:150,z:0},s=>s.index);const first=l.step(1/60,1/60,input({finale:true,beads}));assert.deepEqual(first,[{kind:'home',site:sites[2],lean:2}]);
 assert.deepEqual(run(l,.12,{finale:true,beads}),[]);assert.deepEqual(run(l,.1,{finale:true,beads}),[{kind:'home',site:sites[0],lean:0}]);assert.equal(l.states[1],'unlit');
 const passing={finale:true,running:true,move:1,position:{x:77,z:0},touching:sites[1],beads};assert.deepEqual(run(l,.25,passing),[]);assert.deepEqual(run(l,.1,passing),[{kind:'home',site:sites[1],lean:1}]);
 run(l,.2,{...passing,position:{x:-76,z:0},touching:sites[3]});run(l,.1,{...passing,touching:null});assert.equal(l.states[3],'unlit','a flame needs its moment');
 assert.deepEqual(run(l,4,{finale:true,beads,masks:[{position:sites[0].corner,floor:0,awake:true}]}),[],'nobody snuffs the way home');
 l.cancelHome(beads);assert.deepEqual([...l.states],['lit','lit','lit','unlit']);assert.equal(l.readings[0]!.count,1);assert.equal(l.lit,3);l.reset();assert.ok(l.states.every(s=>s==='unlit'));assert.equal(l.lit,0);assert.equal(l.last,null);
});
void test('a flame that is called home while a passer-by relights it answers once',()=>{
 const l=new CrossingLanterns(sites,at);l.begin(sites[0]);run(l,1.3);run(l,2.1,{masks:[{position:sites[0].corner,floor:0,awake:true}]});assert.equal(l.states[0],'snuffed');
 l.homeward({x:0,z:0},()=>3);assert.equal(l.step(1/60,1/60,input({finale:true,touching:sites[0]})).length,1);assert.deepEqual(run(l,1,{finale:true}),[]);assert.equal(l.states[0],'homeward');assert.equal(l.active,null);
});
void test('a lantern with no way left to walk still changes its light',()=>{
 const l=new CrossingLanterns(sites,at);l.begin(sites[0]);run(l,1.3);l.homeward({x:0,z:0},()=>null);const events=run(l,.2,{finale:true});assert.equal(events.length,1);assert.equal(events[0].site,sites[0]);assert.equal(l.states[0],'homeward');assert.equal(l.readings[0]!.lean,null);
});
void test('broken clocks change nothing',()=>{
 const l=new CrossingLanterns(sites,at);l.begin(sites[0]);for(const dt of [NaN,-1])l.step(dt,dt,input());assert.equal(l.progress,0);assert.ok(run(l,1.3).length===1);
});
void test('the light of a lantern follows its flames',()=>{
 const blue=lanternLight('lit',{colour:'blue',count:2,lean:null,upstairs:false});assert.equal(blue.power,LANTERN_LAMP.power);assert.ok(blue.color[2]>blue.color[0]);
 const want=new THREE.Color(FLAME.blue).lerp(new THREE.Color(1,1,1),LANTERN_LAMP.pale).multiplyScalar(LANTERN_LAMP.paper);assert.ok(Math.abs(want.r-blue.color[0])<1e-3&&Math.abs(want.b-blue.color[2])<1e-3);
 for(const s of ['unlit','lighting','snuffed'] as const)assert.equal(lanternLight(s,null).power,0);assert.ok(lanternLight('lit',{colour:'red',count:0,lean:1,upstairs:false}).power<LANTERN_LAMP.power);
});
void test('all lanterns are few draws of few triangles, drawn only where they are seen',()=>{
 const scene=new THREE.Scene(),families=(['wood','stone','iron','paper'] as const).map((family,i)=>({...sites[i],family})),l=new CrossingLanterns(families,at);let finished=0;
 const mesh=createCrossingLanterns(scene,families,{finish:()=>{finished++;}});assert.equal(finished,1);assert.equal(scene.children.length,5);
 const bodies=scene.children.filter(c=>c instanceof THREE.InstancedMesh) as THREE.InstancedMesh[],flames=scene.children.find(c=>c.name==='crossing-flames') as THREE.Mesh<THREE.InstancedBufferGeometry>;assert.equal(bodies.length,4);
 for(const b of bodies){
  const p=b.geometry.getAttribute('position');assert.ok(p.count/3<=600,b.name+' '+p.count/3);b.geometry.computeBoundingBox();const box=b.geometry.boundingBox!;
  assert.ok(box.min.y>=-1e-6&&box.max.y<=LANTERN.height+.002&&box.max.y>1.2&&Math.max(box.max.x,-box.min.x,box.max.z,-box.min.z)<=LANTERN.clearance/2,b.name+' stays inside the square that was found free');assert.ok([...p.array].every(Number.isFinite)&&[...b.geometry.getAttribute('normal').array].every(Number.isFinite));
 }
 l.lightAll([bead('a',5,5),bead('b',6,6),bead('c',80,0)]);mesh.update(l,0,()=>true);assert.ok(bodies.every(b=>b.count===1));
 // Two and one standing flames, two single ones for spent districts, one tongue of light for every lean.
 const leans=l.readings.filter(r=>r!.lean!==null).length;assert.equal(flames.geometry.instanceCount,2+1+2+leans);
 for(let i=1;i<12;i++)mesh.update(l,i/60,x=>x<10);assert.deepEqual(bodies.map(b=>b.count),[1,0,0,1]);for(let i=0;i<3;i++)mesh.update(l,1,()=>false);assert.equal(flames.visible,false);assert.ok(bodies.every(b=>!b.visible));
 mesh.dispose();assert.equal(scene.children.length,0);
});
void test('a new run begins dark and a house without lanterns draws nothing',()=>{
 const scene=new THREE.Scene(),l=new CrossingLanterns(sites,at),mesh=createCrossingLanterns(scene,sites,{finish(){}}),flames=scene.children.find(c=>c.name==='crossing-flames') as THREE.Mesh<THREE.InstancedBufferGeometry>,glow=(scene.children.find(c=>c instanceof THREE.InstancedMesh) as THREE.InstancedMesh).geometry.getAttribute('lanternGlow');
 l.lightAll([bead('a',5,5)]);for(let i=0;i<20;i++)mesh.update(l,i/60,()=>true);assert.ok(flames.visible&&glow.getX(0)>0);
 l.reset();mesh.update(l,20/60,()=>true);assert.equal(flames.visible,false,'the last run does not die down in the new one');assert.equal(glow.getX(0),0);mesh.dispose();
 const none=new THREE.Scene(),empty=createCrossingLanterns(none,[],{finish(){}});empty.update(new CrossingLanterns([],at),0,()=>true);assert.ok(none.children.every(c=>!c.visible));empty.dispose();
});
void test('flames catch one after the other, lean by 35 degrees and leave no texture behind',()=>{
 const scene=new THREE.Scene(),one=sites.slice(0,1),l=new CrossingLanterns(one,()=>list[0]);let material:THREE.MeshStandardMaterial|null=null;const mesh=createCrossingLanterns(scene,one,{finish:m=>{material=m;}}),flames=(scene.children.find(c=>c.name==='crossing-flames') as THREE.Mesh<THREE.InstancedBufferGeometry>).geometry;
 const beads=[bead('a',5,5),bead('b',6,6)],shader={uniforms:{} as Record<string,{value:unknown}>,vertexShader:'',fragmentShader:''};material!.onBeforeCompile(shader as never,null as never);const gone:string[]=[];for(const k of ['lanternGrain','lanternInk'])(shader.uniforms[k].value as THREE.Texture).addEventListener('dispose',()=>gone.push(k));
 let t=0;const show=(seconds:number)=>{for(let i=0;i<Math.round(seconds*60);i++)mesh.update(l,t+=1/60,()=>true);return flames.instanceCount;};show(.5);l.begin(one[0]);run(l,1.3,{beads});assert.equal(show(.3),1);assert.equal(show(.4),2);
 l.readings[0]!.lean=2;show(3);const lean=flames.getAttribute('flameLean');assert.ok(Math.abs(lean.getX(0)-35*Math.PI/180)<.01&&Math.abs(lean.getY(0))<.01,'east');mesh.dispose();assert.deepEqual(gone.sort(),['lanternGrain','lanternInk']);
});
void test('four builds follow the kind of the district, equal crossings are settled from the west',()=>{
 const build=(kind:string)=>{const sector=[{id:'a',row:0,col:0,x1:-8,x2:8,z1:-8,z2:8,kind}],cells=[[2,0],[0,2],[0,-2],[-2,0]],nodes=new Map(cells.map(([x,z])=>[x+','+z,{x:x*4,z:z*4}]));return lanternSites(districts(sector),sector,nodes,new Map([...nodes.keys()].map(k=>[k,['','','']])),()=>false,[])[0];};
 assert.deepEqual(['hall','passage','stone','cave','field','factory','bath','cistern','shop','yokocho'].map(k=>build(k).family),['wood','wood','stone','stone','stone','iron','iron','iron','paper','paper']);assert.equal(build('hall').cell,'-2,0');
});
void test('the cue tells an empty district from one whose beads lie upstairs',()=>{
 const cue=(o:object,again=false)=>lanternCue({kind:'lit',site:sites[0],again,reading:{colour:'blue',count:0,lean:null,upstairs:false,...o}});
 assert.deepEqual(cue({}),{kind:'lantern',act:'lit',colour:'blue',count:0,lean:null,kana:'い',upstairs:false,spent:true});assert.equal(cue({upstairs:true}).spent,false);assert.equal(cue({lean:3}).spent,false);assert.equal(cue({count:2},true).act,'again');
 const lamp=lanternLamp(sites[0]);assert.ok(lamp.x>.5&&lamp.x<1.2&&lamp.z<-.5&&lamp.z>-1.2,'it shines from the crossing, not from inside the walls of its corner');
});
