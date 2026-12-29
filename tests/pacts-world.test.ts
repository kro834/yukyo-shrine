import test,{type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import type * as THREE from 'three';
import {createWorld} from '../app/shrine-world.ts';
import {Doors,Enemies} from '../app/shrine-gameplay.ts';
import {MirrorInventory} from '../app/mirror-inventory.ts';
import {nightConfig} from '../app/night-clock.ts';
import type {PactId} from '../app/pacts.ts';
import type {WorldCue} from '../app/world-cues.ts';

// 契り in the running world: when the altar asks, what an answer changes at once, and what is given back or taken away later.
type Stops=Parameters<Enemies['addPatrolTargets']>[0];type Point={x:number;z:number};
const DT=.05,flat=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const acts=(cues:readonly WorldCue[])=>cues.flatMap(c=>c.kind==='pact'?[c.act]:[]);

function shrine(t:TestContext){
 const canvas={getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})};
 Object.assign(globalThis,{innerWidth:1280,innerHeight:720,devicePixelRatio:1,document:{addEventListener(){},removeEventListener(){},createElement:()=>canvas,createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(_v:string){}})}});
 const renderer={setPixelRatio(){},setSize(){},shadowMap:{},capabilities:{getMaxAnisotropy:()=>1},dispose(){}} as unknown as THREE.WebGLRenderer;
 const add=Enemies.prototype.addPatrolTargets;let enemies!:Enemies,stops:Stops=[],caught=false;
 t.mock.method(Enemies.prototype,'addPatrolTargets',function(this:Enemies,p:Stops){enemies=this;stops=p;return add.call(this,p);});
 t.mock.method(Enemies.prototype,'update',()=>caught);t.mock.method(MirrorInventory.prototype,'collect',()=>0);
 const drift=t.mock.method(Doors.prototype,'update',function(this:Doors){for(const d of this.states){d.open=true;d.progress=1;}});
 const w=createWorld(canvas as unknown as HTMLCanvasElement,renderer,17),altar=w.altarPosition;
 const rooms=(red:boolean)=>stops.filter(s=>s.floor===0&&s.id.startsWith('room:')&&(red?s.id.startsWith('room:red-'):!/^room:(red|gold)-/.test(s.id))).map(s=>s.position);
 const stand=(p:Point)=>{w.camera.position.set(p.x,1.68,p.z);};
 const step=()=>{w.step(DT);return w.drainCues();},take=(p:Point)=>{stand(p);return step();};
 const offer=()=>{stand({x:altar.x,z:altar.z-2});w.camera.rotation.y=Math.PI;const r=w.press();w.camera.rotation.y=0;assert.equal(r,'offer');return w.drainCues();};
 const capture=()=>{caught=true;try{assert.equal(w.step(DT),true);}finally{caught=false;}return w.drainCues();};
 const bind=(red:boolean,id:PactId)=>{for(const p of rooms(red).slice(0,red?1:2))take(p);offer();w.pact().answer(id);assert.deepEqual(acts(w.drainCues()),['bound']);};
 w.setMode('normal');w.drainCues();
 return {w,enemies,altar,blues:rooms(false),reds:rooms(true),stand,step,take,offer,capture,bind,drift};
}

test('形代: the second blue makes the altar ask once; the doll burns the incense, falls in the visitor\'s place and is gone',t=>{
 const {w,altar,blues,take,offer,capture}=shrine(t);
 try{
  assert.deepEqual(acts(take(blues[0])),[]);assert.deepEqual(acts(take(blues[1])),['possible'],'the altar stirs with the second bead in hand');
  assert.deepEqual(acts(offer()),['ask']);assert.equal(w.pact().ask?.colour,'blue');
  const burnt=w.nightStatus().fraction;w.pact().answer('seal');assert.equal(w.pact().ask?.colour,'blue','a card of the other colour answers nothing');
  w.pact().answer('doll');assert.deepEqual(acts(w.drainCues()),['bound']);assert.equal(w.pact().ask,null);
  assert.ok(Math.abs(w.nightStatus().fraction-Math.min(.95,burnt+.6))<1e-9);
  take(blues[2]);const tools={...w.itemStatus()};
  assert.deepEqual(acts(capture()),['spent']);assert.equal(w.collection().blue,1,'the bead stays in hand');assert.equal(w.captureReport().dropped,0);assert.deepEqual({...w.itemStatus()},tools);
  assert.ok(flat(w.camera.position,altar)<2,'awake before the altar');assert.equal(w.focus()?.kind,'altar','and facing it');
  assert.deepEqual(w.pactStatus().map(p=>({...p})),[{id:'doll',spent:true}]);
  capture();assert.equal(w.collection().blue,0);assert.equal(w.captureReport().dropped,1,'the second time nothing takes the fall');assert.ok(flat(w.camera.position,altar)>2);
 }finally{w.dispose();}
});
test('whoever refuses gets a fresh stick of incense, and a new night knows of no pact',t=>{
 const {w,blues,take,offer,reds}=shrine(t);
 try{
  for(const p of blues.slice(0,2))take(p);offer();w.pact().answer(null);assert.deepEqual(acts(w.drainCues()),['declined']);assert.equal(w.nightStatus().fraction,0);assert.equal(w.pactStatus().length,0);
  take(blues[2]);assert.deepEqual(acts(offer()),[],'it does not ask twice');
  take(reds[0]);offer();w.pact().answer('seal');assert.equal(w.pactStatus()[0].id,'seal');
  w.setMode('hard');assert.equal(w.pactStatus().length,0);assert.equal(w.pact().ask,null);assert.equal(w.abilities().burst.struck,false);
 }finally{w.dispose();}
});
test('封じの閃: the flash puts a mask to sleep where it stands, and needs forty seconds',t=>{
 const {w,enemies,stand,step,bind}=shrine(t);
 try{
  bind(true,'seal');
  // Two neighbouring spots with nothing between them, far from every other mask.
  const e=enemies.actors.find(a=>!a.dormant&&a.floor<1)!,spot=[...enemies.nodes].find(([k,n])=>{const [x,z]=k.split(',').map(Number);return enemies.graph.get(k)?.includes(x+','+(z-1))&&enemies.actors.every(a=>a===e||flat(a.position,n)>30);});
  assert.ok(spot);const [x,z]=spot[0].split(',').map(Number);stand(spot[1]);e.position={...enemies.nodes.get(x+','+(z-1))!};w.camera.rotation.set(0,0,0);step();
  const asleep=enemies.actors.filter(a=>a.dormant).length;assert.equal(w.burst(),1);
  assert.equal(e.dormant,true);assert.equal(e.brain.mode,'patrol');assert.equal(e.brain.stunRemaining,0);assert.equal(enemies.actors.filter(a=>a.dormant).length,asleep+1);
  assert.equal(w.burst(),null);assert.ok(w.abilities().burst.left>39&&w.abilities().burst.total===40);
 }finally{w.dispose();}
});
for(const woken of [false,true])test('封じの閃: the next bell wakes its own number of sleepers and those the flash laid down, '+(woken?'but nobody who has risen since':'no matter how many were hit'),t=>{
 const {w,enemies,stand,step,bind}=shrine(t);
 try{
  bind(true,'seal');
  const e=enemies.actors.find(a=>!a.dormant&&a.floor<1)!,sleeper=enemies.actors.find(a=>a.dormant)!,before=w.nightStatus().sleeping;
  const spot=[...enemies.nodes].find(([k,n])=>{const [x,z]=k.split(',').map(Number);return enemies.graph.get(k)?.includes(x+','+(z-1))&&enemies.actors.every(a=>a===e||a===sleeper||flat(a.position,n)>30);});
  assert.ok(spot);const [x,z]=spot[0].split(',').map(Number),ahead=enemies.nodes.get(x+','+(z-1))!;stand(spot[1]);e.position={...ahead};sleeper.position={...ahead};sleeper.floor=0;w.camera.rotation.set(0,0,0);step();
  assert.equal(w.burst(),2,'one who walked and one who slept already');assert.equal(w.nightStatus().sleeping,before+1);
  if(woken)enemies.wake(e);
  for(let i=0;i<20*900&&w.nightStatus().tolls<1;i++)step();assert.equal(w.nightStatus().tolls,1,'the bell has tolled');
  for(let i=0;i<20*62;i++)step();
  assert.equal(w.nightStatus().tolls,1);assert.equal(w.nightStatus().sleeping,before-nightConfig('normal').sleepers[0]);
 }finally{w.dispose();}
});
test('札の結界: the flash is given up for two wards, and four may hang at once',t=>{
 const {w,bind}=shrine(t);
 try{
  const had=w.abilities().ward;bind(true,'net');
  assert.equal(w.abilities().ward,had+2);assert.equal(w.abilities().burst.struck,true);assert.equal(w.burst(),null,'the flash is gone');
 }finally{w.dispose();}
});
test('閂: a shut door holds a mask; a door left standing open calls one',t=>{
 const {w,enemies,step,stand,bind,drift}=shrine(t);
 try{
  bind(false,'bolt');drift.mock.restore();
  const heard:string[]=[];t.mock.method(Enemies.prototype,'hear',(_p:unknown,_f:number,o:{cause?:string}={})=>{heard.push(o.cause??'');return 1;});
  // Every door stands open here: one is shut, opened again by hand, and left behind.
  const node=[...enemies.nodes.values()].find(n=>{stand(n);step();return w.focus()?.kind==='door';});assert.ok(node,'some spot has a door within reach');
  stand(node);for(let i=0;i<2;i++){w.press();for(let k=0;k<30;k++)step();}heard.length=0;
  stand(enemies.nodesNear(node,0,40).find(n=>flat(n,node)>25)??node);
  for(let i=0;i<20*40&&!heard.includes('door');i++)step();
  assert.ok(heard.includes('door'),'the open door has called somebody');
 }finally{w.dispose();}
});
