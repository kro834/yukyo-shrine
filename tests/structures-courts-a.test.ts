import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {seededRandom} from '../app/seeded-random.ts';
import type {Kit} from '../app/build-kit.ts';
import {RADIUS} from '../app/movement.ts';
import {CROUCH_TARGET,STAND_TARGET} from '../app/posture.ts';
import {pointHits,rayHits,segmentHits} from '../app/spatial.ts';
import {lampFieldUniforms} from '../app/lamp-field-finish.ts';
import {createStructureLift,planLift} from '../app/structures/lift.ts';
import {stand} from '../app/structures/plan.ts';
import {NEVER,SUNK,SWELL,WATER,courtHour,type CourtFrame,type CourtView} from '../app/structures/water.ts';
import kind,{COURTS,courtPlans,courtView} from '../app/structures/kinds/court.ts';
import {ELEVEN,cushions,sat,seatsOf} from '../app/structures/kinds/court-seats.ts';
import {STOREYS,causeway,hangTower,pondOf,wayOf} from '../app/structures/kinds/court-tower.ts';
import {floorMirrorUniforms} from '../app/floor-mirror.ts';
import {BED,gardenOf,sinkHouse} from '../app/structures/kinds/court-bottom.ts';
import type {Placed,Plan,RuleContext,Skin} from '../app/structures/types.ts';

const OURS=['shrine','abyss','orchestra'] as const,noRule={} as RuleContext;
type Ours=typeof OURS[number];
const placedOn=(stage:Ours,plan:Plan)=>stand({id:'court',name:()=>COURTS[stage]!.name,top:COURTS[stage]!.top},plan,{stage,x:-2,z:-2,turn:0});
/** A kit that keeps nothing but figures: triangles, the longest piece, lamps, and how high things stand. */
function counter(mobile:boolean){
 const seen={triangles:0,crown:0,longest:0,lamps:[] as {y:number;power:number}[],points:[] as number[],bad:0};
 const add=(g:THREE.BufferGeometry)=>{
  const p=g.getAttribute('position'),n=g.index?g.index.count:p.count,at=(k:number)=>g.index?g.index.getX(k):k;
  for(let k=0;k<n;k+=3){const v=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(p,at(k+j)));seen.triangles++;if(Math.max(v[0].y,v[1].y,v[2].y)>4.5)seen.crown++;for(let j=0;j<3;j++){if(!Number.isFinite(v[j].lengthSq()))seen.bad++;seen.points.push(v[j].x,v[j].y,v[j].z);}}
  g.computeBoundingBox();const {min,max}=g.boundingBox!;seen.longest=Math.max(seen.longest,max.x-min.x,max.z-min.z);g.dispose();};
 const kit={mobile,hotel:false,parallel:false,mountain:false,gothic:false,floor:0,add,
  box(x:number,y:number,z:number,w:number,h:number,d:number,_:string,faces=63){const g=new THREE.BoxGeometry(w,h,d),ix=g.index!,keep:number[]=[];for(let f=0;f<6;f++)if(faces>>f&1)for(let k=0;k<6;k++)keep.push(ix.getX(f*6+k));g.setIndex(keep);add(g.translate(x,y,z));},
  fixture(_x:number,y:number,_z:number,_c:string,_f:number,_d:number,power:number){seen.lamps.push({y,power});},
  lantern(x:number,y:number,z:number){add(new THREE.CylinderGeometry(.2,.2,.5,12).translate(x,y,z));seen.lamps.push({y,power:7});}} as unknown as Kit;
 return {kit,seen};
}
/** Runs a generator to its end; `after` hears what each step has added. */
const finish=<T>(g:Generator<void,T>,after?:()=>void):T=>{let r=g.next();after?.();while(!r.done){r=g.next();after?.();}return r.value;};
const skin=(stage:Ours,fine:boolean):Skin=>({stage,fine,random:seededRandom(11)});
const own=(stage:Ours,placed:Placed,fine:boolean,scene=new THREE.Scene())=>{const view=finish(courtView({stage,seed:3,placed:[placed]},{scene,fine})) as CourtView;return {view,scene,meshes:scene.children as THREE.Mesh<THREE.BufferGeometry>[]};};
const frame:CourtFrame={eye:new THREE.Vector3(0,1.68,14),seconds:3,sees:()=>true};

test('every court is built inside its budget, in small steps, of pieces a corridor tile can hold',()=>{
 for(const stage of OURS)for(const plan of courtPlans(stage))for(const fine of [true,false]){
  const placed=placedOn(stage,plan),{kit,seen}=counter(!fine),label=stage+plan.rows.length+(fine?' high':' phone');let before=0;
  finish(kind.build(kit,placed,skin(stage,fine)),()=>{assert.ok(seen.triangles-before<=1500,label+' step of '+(seen.triangles-before));before=seen.triangles;});
  const {view,meshes}=own(stage,placed,fine),hung=meshes.reduce((n,m)=>n+m.geometry.index!.count/3,0),tris=COURTS[stage]!.tris;
  assert.ok(seen.triangles+hung<=(fine?tris.high:tris.phone),`${label}: ${seen.triangles} + ${hung}`);assert.ok(seen.crown<=tris.crown,label+' crown '+seen.crown);
  assert.ok(seen.longest<=7.9,label+' piece of '+seen.longest);assert.equal(seen.bad,0);assert.deepEqual(seen.lamps.map(l=>l.power),stage==='orchestra'?[5,5,10,7,7]:[3],label+' lamps');assert.ok(meshes.length<=2,'at most two draws of its own');
  for(const m of meshes)for(const v of m.geometry.getAttribute('position').array)assert.ok(Number.isFinite(v));
  view.dispose();assert.equal(meshes.length,0);
 }
});
test('the same seed hangs the same tower and sinks the same house',()=>{
 const once=(f:typeof hangTower)=>finish(f(5,{fine:true,random:seededRandom(7)})).build();
 for(const f of [hangTower,sinkHouse])for(const name of ['position','cold','warm','hours'])assert.deepEqual(once(f).getAttribute(name).array,once(f).getAttribute(name).array);
});
test('nodes of the way are joined, kerbs and seats stand clear of them, and floors meet the lanes at their height',()=>{
 for(const stage of OURS)for(const plan of courtPlans(stage)){
  const placed=placedOn(stage,plan),rows=plan.rows.length,boxes=plan.boxes.map(placed.box),lift=createStructureLift({placed:[placed]});
  // Between the seats one goes round: only the aisle, both sides and the crossings run straight.
  const straight=(x:number,dx:number)=>dx>0||stage!=='orchestra'||x===0||Math.abs(x)===2;
  for(const c of placed.cells.filter(c=>c.floor)){assert.ok(!pointHits(boxes,c.x*4,c.z*4,RADIUS),stage+' node '+c.x+','+c.z);
   for(const [dx,dz] of [[1,0],[0,1]])if(straight(c.x,dx)&&placed.cells.some(n=>n.floor&&n.x===c.x+dx&&n.z===c.z+dz))assert.ok(!segmentHits(boxes,c.x*4,c.z*4,(c.x+dx)*4,(c.z+dz)*4),stage+' way '+c.x+','+c.z);}
  // The lane before the start and the one behind the court: straight through on the axis.
  assert.equal(placed.mouths.filter(m=>m.cell[0]===0).length,2);assert.ok(!segmentHits(boxes,0,-12,0,rows*4-8));
  for(const m of placed.mouths){const [x,z]=m.cell,s=m.to===1?1:-1;assert.ok(Math.abs(lift(x*4,z*4+s*1.999)??9)<=.02,stage+' mouth');}
  const h=planLift(plan),end=rows*2;for(let z=-end+.05;z<end-.05;z+=.05)for(const x of stage==='orchestra'?[-9,0,9]:[0])assert.ok(Math.abs((h(x,z+.05)??9)-(h(x,z)??9))<=.02,`${stage} step at ${x},${z.toFixed(2)}`);
 }
});
test('nothing covers the pagoda: between south edge and north edge the pond is open but for posts, rope and stones',()=>{
 for(const rows of [4,5]){
  const plan=causeway(rows),placed=placedOn('shrine',plan),{south,north}=pondOf(rows),{kit,seen}=counter(false);finish(kind.build(kit,placed,skin('shrine',true)));
  // Seen from above: the share of water that is covered by something flat.
  let flat=0;for(let i=0;i<seen.points.length;i+=9){const p=seen.points.slice(i,i+9),z=[p[2],p[5],p[8]].map(v=>v-placed.centre.z);if(Math.max(...z)>south-.46||Math.min(...z)<north+.46||Math.max(Math.abs(p[0]),Math.abs(p[3]),Math.abs(p[6]))>9.6)continue;flat+=Math.max(0,((p[5]-p[2])*(p[6]-p[0])-(p[3]-p[0])*(p[8]-p[2]))/2);}
  assert.ok(flat<20*4*rows*.012,'covered '+flat.toFixed(2)+' m²');
  for(const [x1,z1,x2,z2] of wayOf(rows)){assert.ok(x1<x2&&z1<z2);const h=planLift(plan)((x1+x2)/2,(z1+z2)/2)!;assert.ok(h<=0&&h>=SUNK);}
 }
 assert.ok(SUNK<WATER&&WATER-SUNK<.05,'one walks on it, not in it');
});
test('the tower hangs whole: five storeys, a finial, and three more that nobody can count from above',()=>{
 const g=finish(hangTower(5,{fine:true,random:seededRandom(1)})).build(),p=g.getAttribute('position');let low=0,high=-9;for(let i=0;i<p.count;i++){low=Math.min(low,p.getY(i));high=Math.max(high,p.getY(i));}
 assert.ok(low<-22&&low>-24,'deepest '+low);assert.ok(high<=0,'nothing of it stands above the boards');
 for(let k=1;k<STOREYS.length;k++){assert.ok(STOREYS[k].eave<STOREYS[k-1].eave);assert.ok(STOREYS[k].floor>STOREYS[k-1].low);}
 assert.equal(STOREYS[4].bell,0);assert.deepEqual(STOREYS.slice(5).map(s=>s.bell),[1,2,3]);
});
/** Warm light that a geometry shows at an hour, storey by storey or in all. */
const warmth=(g:THREE.BufferGeometry,hour:number,from=-99,to=99)=>{const p=g.getAttribute('position'),w=g.getAttribute('warm'),h=g.getAttribute('hours');let n=0;for(let i=0;i<p.count;i++)if(p.getY(i)>from&&p.getY(i)<to&&hour>=h.getX(i)&&hour<=h.getY(i)&&hour>=h.getZ(i)&&hour<=h.getW(i))n+=w.getX(i);return n;};
test('each bell lights one storey more below the finial',()=>{
 const g=finish(hangTower(5,{fine:true,random:seededRandom(1)})).build();
 STOREYS.slice(5).forEach((s,n)=>{const band=(hour:number)=>warmth(g,hour,WATER-s.head,WATER-s.floor);for(let hour=0;hour<4;hour++)assert.equal(band(hour)>0,hour>n,`storey ${n+6} after bell ${hour}`);});
 assert.equal(warmth(g,0,-14),warmth(g,3,-14),'the five above stay as they are');
});
test('one step into the night the lit room under the water shows over the edge of the boards',()=>{
 // The deep court alone: in the shallow one the visitor stands nearer to everything. Eye at 1.68 m, boards end at z = 10.
 for(const fine of [true,false]){const g=finish(sinkHouse(6,{fine,random:seededRandom(1)})).build(),p=g.getAttribute('position'),w=g.getAttribute('warm'),h=g.getAttribute('hours'),{hx,hz}=gardenOf(6,fine,()=>0);let all=0,seen=0;
  for(let i=0;i<p.count;i++){if(!(w.getX(i)>0)||h.getX(i)>0||p.getY(i)<BED+.88||Math.abs(p.getX(i)-hx)>4||Math.abs(p.getZ(i)-hz-2.6)>.5)continue;
   all+=w.getX(i);const t=1.68/(1.68-p.getY(i));if(13+(p.getZ(i)-13)*t<10)seen+=w.getX(i);}
  assert.ok(all>0);assert.ok(seen>=all*.9,`${fine?'fine':'plain'}: ${(100*seen/all).toFixed(0)} % of the light of the room`);}
});
test('under water the door opens, then the gate is lit, then all of it is dark',()=>{
 for(const fine of [true,false]){const b=finish(sinkHouse(4,{fine,random:seededRandom(1)})).build(),w=[0,1,2,3].map(h=>warmth(b,h)),p=b.getAttribute('position');assert.ok(w[2]>w[1],'gate '+w);assert.ok(w[0]>0);assert.equal(w[3],0);
  const doorstep=(h:number)=>{const at=p,m=b.getAttribute('hours'),l=b.getAttribute('warm');let n=0;for(let i=0;i<p.count;i++)if(at.getY(i)<BED+.2&&Math.abs(at.getX(i)-gardenOf(4,fine,()=>0).hx-2.6)<2&&h>=m.getX(i)&&h<=m.getY(i))n+=l.getX(i);return n;};assert.ok(doorstep(1)>doorstep(0),'light falls through the door');
  // The lantern at the gate itself, not only what it shines on: a mark for the lens glow that is there after the second bell alone.
  const {gx,gz}=gardenOf(4,fine,()=>0),lantern=(h:number)=>{const m=b.getAttribute('hours'),l=b.getAttribute('warm');let n=0;for(let i=0;i<p.count;i++)if(Math.hypot(p.getX(i)-gx,p.getZ(i)-gz)<1.6&&h>=m.getX(i)&&h<=m.getY(i)&&h>=m.getZ(i)&&h<=m.getW(i))n+=l.getW(i);return n>0;};assert.deepEqual([0,1,2,3].map(lantern),[false,false,true,false]);
  let top=-9;for(let i=0;i<p.count;i++)top=Math.max(top,p.getY(i));assert.ok(top<=0);}
 assert.ok(NEVER[0]>3);
});
test('a hundred and twenty seats, and 十一番 always does the opposite',()=>{
 for(const plan of courtPlans('orchestra')){
  const all=seatsOf({plan}),down=(h:number)=>all.filter(s=>sat(s,h));assert.equal(all.length,120);assert.equal(all.filter(ELEVEN).length,1);
  assert.deepEqual([0,1,2,3].map(h=>down(h).length),[1,21,81,119]);assert.ok(ELEVEN(down(0)[0]));assert.ok(!down(3).some(ELEVEN));
  assert.ok(down(1).filter(s=>!ELEVEN(s)).every(s=>s.row===5));
  // Every seat stands in the box that stops a body, elbows and folded-down cushion included.
  for(const s of all){const c=Math.cos(s.yaw),n=Math.sin(s.yaw),inside=(x:number,z:number)=>plan.boxes.some(b=>s.x+c*x+n*z>b.minX-.02&&s.x+c*x+n*z<b.maxX+.02&&s.z-n*x+c*z>b.minZ-.05&&s.z-n*x+c*z<b.maxZ+.05);assert.ok(inside(-.31,-.15)&&inside(.31,-.15)&&inside(0,.42),JSON.stringify(s));}
  for(const fine of [true,false]){const all=cushions({plan},fine);assert.equal(new Set(all.map(g=>g.index!.count)).size,1,'as many triangles at every hour');assert.equal(new Set(all.map(g=>g.getAttribute('position'))).size,1,'corners are shared');assert.notDeepEqual(all[0].index!.array,all[3].index!.array);}
 }
});
test('a bank of seats hides whoever crouches behind it and nobody who stands',()=>{
 for(const plan of courtPlans('orchestra')){const h=planLift(plan);
  for(const bank of plan.boxes)for(const side of [-1,1]){
   // The eyes of a mask are at 2.05. It stands on the lane before or behind the hall; the hidden one has the seats at his back.
   const x=(bank.minX+bank.maxX)/2,from={z:side*(plan.rows.length*2+2)},to=side>0?bank.minZ-RADIUS:bank.maxZ+RADIUS,eye=2.05,ground=h(x,to)??0;
   const over=(tall:number)=>{const t=((side>0?bank.minZ:bank.maxZ)-from.z)/(to-from.z);return eye+(ground+tall-eye)*t>bank.maxY!;};
   assert.ok(!over(1),'crouched');assert.ok(over(1.68),'standing');
   // The same by the eyes of the game, which think the floor flat.
   const seen=(tall:number)=>!rayHits([...plan.boxes],x,eye,from.z,x,tall,to);assert.ok(!seen(CROUCH_TARGET));assert.ok(seen(STAND_TARGET));}}
});
test('the rule counts bells for every court, a new night begins at none, and the picture follows',()=>{
 for(const stage of OURS){
  const placed=placedOn(stage,courtPlans(stage)[0]),rule=kind.rule!(placed,noRule),{view,meshes}=own(stage,placed,false);assert.equal(rule.state(),0);
  const look=()=>{view.update(frame);const m=meshes[0].material as THREE.ShaderMaterial;return stage==='orchestra'?meshes[0].geometry.uuid:m.uniforms.hour.value;},looks=[look()];
  for(const n of [1,2,3] as const){rule.toll!(n);assert.equal(rule.state(),n);looks.push(look());}assert.equal(new Set(looks).size,4);
  rule.reset!();assert.equal(courtHour(placed),0);assert.equal(look(),looks[0]);
  const afar={...frame,eye:new THREE.Vector3(90,1.68,90),sees:()=>false};view.update(afar);assert.ok(meshes.every(m=>!m.visible),'out of sight, no draw');
  // The rehearsal is a whole frame, `update` included, and it also happens after a change of quality far from here.
  let shown=false;view.rehearse(()=>{view.update(afar);shown=meshes.every(m=>m.visible);});assert.ok(shown,'shaders of '+stage+' are built');assert.ok(meshes.every(m=>!m.visible));
  view.update(afar);assert.ok(meshes.every(m=>!m.visible));
  view.dispose();
 }
});
test('the water never writes depth, leaves the lamp mark alone, and is drawn after what hangs in it',()=>{
 for(const stage of ['shrine','abyss'] as const){const {view,meshes}=own(stage,placedOn(stage,courtPlans(stage)[0]),true),[hang,water]=meshes.map(m=>m.material as THREE.ShaderMaterial);
  assert.ok(!hang.transparent&&hang.depthWrite);assert.ok(water.transparent&&!water.depthWrite&&water.depthTest);assert.equal(water.blendSrcAlpha,THREE.ZeroFactor);assert.equal(water.blendDstAlpha,THREE.OneFactor);assert.equal(view.hidden.length,2);view.dispose();}
});
/** Both ponds with the lamps of a house, and what their two materials say. */
const ponds=()=>(['shrine','abyss'] as const).map(stage=>{const lamps=lampFieldUniforms(),scene=new THREE.Scene(),view=finish(courtView({stage,seed:3,placed:[placedOn(stage,courtPlans(stage)[0])]},{scene,fine:true,lamps}))!,[hang,water]=scene.children as THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>[];return {stage,lamps,view,hang,water,both:[hang.material,water.material]};});
test('the water comes before all else one can look through, whichever way the visitor turns',()=>{
 // Dust and halos have order 0 and no depth of their own: sorted by distance, the pond would lie over them half of the time.
 for(const {water,view} of ponds()){assert.ok(water.renderOrder<0);view.dispose();}
});
test('lamps in the pond follow those of the house: colour of the hour, and the breath the bell takes from them',()=>{
 for(const {both,lamps,view} of ponds()){
  for(const m of both){assert.equal(m.uniforms.lampTone,lamps.lampTone);assert.equal(m.uniforms.lampMix,lamps.lampMix);
   // A uniform that a shader asks for and nobody gives is black without a word.
   for(const [,names] of (m.vertexShader+m.fragmentShader).matchAll(/uniform \w+ ([^;]+);/g))for(const name of names.split(','))assert.ok(name.replace(/\[.*/,'') in m.uniforms,m.name+' '+name);}
  assert.match(both[0].vertexShader,/burns\*=lampMix\.w;[^;]+\*burns\*lampTone/);assert.match(both[1].fragmentShader,/streakColor\[i\]\*lampTone\*lampMix\.x/);view.dispose();}
});
test('the swell runs for hours without a jump, and at new moon no moon lies in the water',()=>{
 for(const {stage,both,water,view} of ponds()){
  const speeds=both.flatMap(m=>[...(m.vertexShader+m.fragmentShader).matchAll(/clock\*([\d.]+)/g)].map(f=>+f[1]));assert.ok(speeds.length>=8);
  for(const v of speeds){const turns=v*SWELL/(2*Math.PI);assert.ok(Math.abs(turns-Math.round(turns))<1e-6,'speed '+v);}
  const u=water.material.uniforms,at=(seconds:number,moon?:number)=>{view.update({...frame,seconds,moon});return u.clock.value as number;};
  assert.ok(Math.abs(at(7*SWELL+3)-3)<1e-6);assert.equal(at(NaN),0);assert.equal(u.moon.value,stage==='shrine'?1:0);at(1,0);assert.equal(u.moon.value,0);at(1);assert.equal(u.moon.value,stage==='shrine'?1:0);view.dispose();}
});
test('the pond takes the picture of its own floor and none taken from another storey',()=>{
 for(const stage of ['shrine','abyss'] as const){const mirror=floorMirrorUniforms(),scene=new THREE.Scene();
  const view=finish(courtView({stage,seed:3,placed:[placedOn(stage,courtPlans(stage)[0])]},{scene,fine:true,mirror}))!,water=(scene.children[1] as THREE.Mesh).material as THREE.ShaderMaterial;assert.equal(water.uniforms.floorPlane,mirror.floorPlane);
  // The condition as the shader has it, asked for the ground floor, the storeys above and below, and a mirror that is off.
  const gate=water.fragmentShader.match(/if\((floorPlane.*)\)\{/)![1],shows=(level:number,strength:number)=>new Function('floorPlane','at','abs','return '+gate)({x:level,y:strength},{y:WATER},Math.abs);
  assert.deepEqual([shows(0,.8),shows(3,.8),shows(-3,.8),shows(0,0)],[true,false,false,false]);view.dispose();}
});
test('marks fill twelve by twelve and names are those of the list',()=>{
 for(const stage of OURS){const m=kind.mark(stage);assert.equal(m.length,12);for(const row of m)assert.match(row,/^[.#]{12}$/);assert.ok(m.join('').replaceAll('.','').length>20);}
 assert.deepEqual(OURS.map(s=>kind.name(s)),['無い塔','水底の家','空の客席']);
 for(const stage of OURS)assert.equal(kind.rule!(placedOn(stage,courtPlans(stage)[0]),noRule).prompt,undefined);
});
