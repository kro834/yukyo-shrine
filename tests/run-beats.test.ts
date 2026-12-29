import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BEAT_ORDER,EncounterDirector,TEMPO,directorMasks} from '../app/encounter-director.ts';
import {enemyRead,mannerRules} from '../app/enemy-manner.ts';
import type {Position} from '../app/movement.ts';
import {noticeRules} from '../app/play-mode.ts';
import {FLAT} from '../app/relief.ts';
import {createMoment} from '../app/run-state.ts';
import {STAGING,createRunBeats} from '../app/run-beats.ts';
import type {Enemy} from '../app/shrine-gameplay.ts';
import {courtX,courtHouse} from './beat-court.ts';

const DT=.05,EYE=1.68;
const apart=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z);
type Options={courts?:number;firstNight?:boolean;/** Where the mask of each court lives, in cells from its middle. */from?:readonly [number,number]};
/** One mask for every court, a visitor who is moved by hand, and an hour that a test may change. */
function night({courts=1,firstNight=false,from=[6,-10]}:Options={}){
 const {plan,walls,enemies}=courtHouse(courts),camera=new THREE.PerspectiveCamera(),now=createMoment(),clock={state:'calm'},tension={tempo:'quiet' as 'quiet'|'contact'|'relief',glimpses:0,glimpsed(){this.glimpses++;},lent:[] as (number|null)[],lend(mask:number|null){if(this.lent.at(-1)!==mask)this.lent.push(mask);}};
 camera.rotation.order='YXZ';camera.position.set(0,EYE,88);now.walls=walls;
 enemies.actors=enemies.actors.filter(e=>e.homeFloor===0).slice(0,courts);enemies.notice=noticeRules('normal');enemies.manner=mannerRules('normal');enemies.playerExposure=0;
 enemies.actors.forEach((e,i)=>{e.kind='normal';e.home={x:(courtX(i,courts)+from[0])*4,z:from[1]*4};});enemies.addPatrolTargets(enemies.actors.map(e=>({id:'home'+e.id,position:e.home,floor:0})));
 // Their round is their own doorstep: where a round would have led them is not the question here.
 enemies.patrolTargets=enemies.patrolTargets.filter(t=>t.id.startsWith('home'));enemies.reset();
 const place={stage:'shrine',camera,layout:{plan,movers:{pairs:[]},relief:FLAT,hill:null,walked:plan.cells},enemies,pursuer:{id:-1},obstacles:walls} as unknown as Parameters<typeof createRunBeats>[0];
 const beats=createRunBeats(place,now,{clock} as Parameters<typeof createRunBeats>[2],tension);beats.reset(firstNight);
 let t=0;const stood:{t:number;mask:Enemy;at:Position;distance:number;inLine:boolean}[]=[];let last:unknown=null;
 const step=(dt=DT)=>{
  const was=enemies.actors.map(e=>({x:e.position.x,z:e.position.z}));
  enemies.update(dt,camera.position,walls,0,undefined,enemies.playerExposure>0);t+=dt;beats.step(dt);
  enemies.actors.forEach((e,i)=>assert.ok(apart(e.position,was[i])<=9.2*dt+1e-6,'nobody is anywhere all of a sudden'));
  const {act}=beats;if(act?.phase==='stand'&&last!==act){last=act;stood.push({t,mask:act.mask,at:{...act.mask.position},distance:apart(act.mask.position,camera.position),inLine:act.scene.view[(Math.round(camera.position.x/4)+64)*128+Math.round(camera.position.z/4)+64]===0});}
 };
 const wait=(seconds:number,until=()=>false)=>{for(let i=0;i<seconds/DT&&!until();i++)step();};
 /** On foot towards a point, looking where one goes, or over the shoulder. */
 const walk=(to:Position,{back=false,until=()=>false}:{back?:boolean;until?:()=>boolean}={})=>{
  for(let i=0;i<4000&&!until();i++){const dx=to.x-camera.position.x,dz=to.z-camera.position.z,d=Math.hypot(dx,dz);if(d<.05)return;const go=Math.min(d,3.4*DT);camera.position.x+=dx/d*go;camera.position.z+=dz/d*go;camera.rotation.y=Math.atan2(-dx,-dz)+(back?Math.PI:0);step();}
 };
 return {courts,beats,enemies,camera,now,clock,tension,stood,step,wait,walk,get t(){return t;}};
}
type Night=ReturnType<typeof night>;
/** Long enough for the places to be found; the visitor stands far down the corridor meanwhile. */
const settle=(n:Night,court=0)=>{n.camera.position.set(courtX(court,n.courts)*4,EYE,88);n.wait(25);};
const approach=(n:Night,court=0,o?:Parameters<Night['walk']>[1])=>n.walk({x:courtX(court,n.courts)*4,z:12},o);

test('it stands there before one comes into view, is seen, takes one step and is gone',()=>{
 const n=night();settle(n);assert.ok(n.beats.scenes.length>=1);assert.equal(new Set(n.beats.scenes.map(s=>s.beat.building)).size,1);assert.ok(!n.beats.act,'nobody is sent to a place that nobody walks to');
 let seen=0,read=new Set<string>();const e=n.enemies.actors[0];
 approach(n,0,{until:()=>{if(n.beats.act){read.add(enemyRead(e));if(n.beats.act.phase==='stand')seen=n.beats.act.seen;}return false;}});n.wait(12,()=>!n.beats.act);
 assert.equal(n.stood.length,1);const [s]=n.stood;assert.ok(!s.inLine,'it stood before the visitor could see it');assert.ok(s.distance>=12);
 assert.ok(seen>=STAGING.seen-2*DT,seen+' s seen');assert.ok(n.tension.glimpses>0,'it counts as a glimpse');assert.deepEqual([...read],['patrol'],'to the page it is a patrol');
 assert.ok(!n.beats.act);assert.equal(n.beats.count,1);assert.equal(n.beats.ended,'done');assert.notEqual(e.order?.stop,BEAT_ORDER);
 assert.ok(apart(e.position,s.at)>2,'it has stepped away');const at={...e.position};n.wait(6);assert.ok(apart(e.position,at)>4,'and walks on');
});

test('it stands still, and it is not looking at a visitor whom its eyes could reach',()=>{
 const n=night();n.enemies.modifiers.sense=1.5;n.enemies.modifiers.blueBalance=1;settle(n);const e=n.enemies.actors[0];
 approach(n,0,{until:()=>n.beats.act?.phase==='stand'});const at={...e.position};n.step();const {facing}=e;
 for(let i=0;i<20;i++){n.step();assert.ok(apart(e.position,at)<1e-6);assert.equal(e.facing,facing);}
 const [first]=[n.beats.act!.first],dx=first.x-at.x,dz=first.z-at.z,c=(dx*Math.sin(facing)+dz*Math.cos(facing))/Math.hypot(dx,dz);
 assert.ok(c<.05&&c>-.5,'a figure from the side: '+c);
 // Where they do not reach that far, it looks straight across.
 const m=night();settle(m);approach(m,0,{until:()=>m.beats.act?.phase==='stand'});m.step();const {first:to,mask}=m.beats.act!,x=to.x-mask.position.x,z=to.z-mask.position.z;assert.ok((x*Math.sin(mask.facing)+z*Math.cos(mask.facing))/Math.hypot(x,z)>.99);
});

test('whoever never looks up is left alone after eight seconds',()=>{
 const n=night();settle(n);let from=0,to=0;
 approach(n,0,{back:true,until:()=>{if(n.beats.act?.phase==='stand'&&!from)from=n.t;if(n.beats.act?.phase==='leave'&&!to)to=n.t;return false;}});n.wait(14,()=>{if(n.beats.act?.phase==='leave'&&!to)to=n.t;return !n.beats.act;});
 assert.ok(from>0&&Math.abs(to-from-STAGING.stay)<.2,`${from} – ${to}`);assert.equal(n.tension.glimpses,0);
});

test('once in a building and three times in a night; a new night begins anew',()=>{
 const n=night({courts:5});for(let i=0;i<5;i++){settle(n,i);approach(n,i);n.wait(70);if(!i){settle(n,0);approach(n,0);n.wait(70);assert.equal(n.stood.length,1,'once in a building');}}
 assert.equal(n.stood.length,STAGING.night);assert.equal(n.beats.count,STAGING.night);assert.equal(new Set(n.stood.map(s=>s.mask.id)).size,STAGING.night);
 n.enemies.reset();n.beats.reset(false);assert.equal(n.beats.count,0);settle(n,0);approach(n,0);assert.equal(n.stood.length,STAGING.night+1);
});

test('not in the first three minutes of the first night',()=>{
 const n=night({firstNight:true});settle(n);approach(n);assert.equal(n.stood.length,0);
 n.camera.position.set(0,EYE,88);n.wait(STAGING.first-n.t+1);approach(n);assert.equal(n.stood.length,1);
});

test('not during a chase, a toll, a search or a calm that was earned, and called off by all of them',()=>{
 const spoil:Record<string,(n:Night,on:boolean)=>void>={
  chase:(n,on)=>{n.now.hunted=on;},toll:(n,on)=>{n.clock.state=on?'warning':'calm';},hunt:(n,on)=>{n.clock.state=on?'hunt':'calm';},
  search:(n,on)=>{n.tension.tempo=on?'contact':'quiet';},relief:(n,on)=>{n.tension.tempo=on?'relief':'quiet';},upstairs:(n,on)=>{n.now.elevation=on?4.8:0;}};
 for(const [name,set] of Object.entries(spoil)){
  const n=night();set(n,true);settle(n);approach(n);assert.equal(n.stood.length,0,name);assert.ok(name==='relief'||!n.beats.act,name);
  const m=night();settle(m);approach(m,0,{until:()=>!!m.beats.act});assert.ok(m.beats.act,name);set(m,true);
  // One that is already on its way may go on and wait, but it does not show itself.
  approach(m);assert.equal(m.stood.length,0,name);
  m.wait(STAGING.wait+STAGING.stay);assert.ok(!m.beats.act,name);assert.ok(!m.enemies.actors[0].order,name+' leaves no order behind');
 }
 // What counts as the encounter is this very figure: that does not send it away.
 const n=night();settle(n);approach(n,0,{until:()=>n.beats.act?.phase==='stand'});n.tension.tempo='contact';n.step();assert.equal(n.beats.act?.phase,'stand');
 n.now.hunted=true;n.step();assert.ok(!n.beats.act);
});

test('one that hears, sees or suspects is an ordinary mask at once',()=>{
 const wake:Record<string,(n:Night,e:Enemy)=>void>={
  noise:(n,e)=>{n.enemies.attend(e,{x:0,z:12},0,20,1);},suspicion:(_,e)=>{e.alert=.5;e.suspect={x:0,z:12};},chase:(_,e)=>{e.brain.mode='chase';e.brain.lastSeen={x:0,z:12};},flash:(n,e)=>{n.enemies.stunActor(e);},capture:n=>{n.enemies.reset();}};
 for(const [name,rouse] of Object.entries(wake))for(const phase of ['walk','wait','stand'] as const){
  const n=night();settle(n);approach(n,0,{until:()=>n.beats.act?.phase===phase});assert.equal(n.beats.act?.phase,phase,name);const e=n.enemies.actors[0];
  rouse(n,e);n.step();assert.ok(!n.beats.act,`${name} in ${phase}`);assert.notEqual(e.order?.stop,BEAT_ORDER);
  const at={...e.position};if(name==='noise'){n.wait(3);assert.ok(apart(e.position,at)>1,'nothing holds it any more');}
 }
});

test('its eyes are open while it stands: whoever comes close with a light is hunted',()=>{
 const n=night();n.enemies.playerExposure=1;n.enemies.modifiers.blueBalance=1;settle(n);approach(n,0,{until:()=>n.beats.act?.phase==='stand'});const e=n.enemies.actors[0],f=e.facing;
 n.camera.position.set(e.position.x+Math.sin(f)*3,EYE,e.position.z+Math.cos(f)*3);n.now.walls=[];n.step();n.step();
 n.wait(2,()=>e.brain.mode==='chase');assert.equal(e.brain.mode,'chase');assert.ok(!n.beats.act);
});

test('one that nobody saw was none: the place and the night keep theirs',()=>{
 const n=night();settle(n);approach(n,0,{until:()=>n.beats.act?.phase==='stand'});assert.equal(n.beats.act?.phase,'stand');assert.equal(n.beats.count,0);
 n.walk({x:courtX(0,n.courts)*4,z:88});n.wait(STAGING.stay*2+4,()=>!n.beats.act);assert.ok(!n.beats.act);assert.equal(n.beats.count,0);assert.equal(n.tension.glimpses,0);
 n.wait(10);approach(n);assert.equal(n.beats.count,1);
});

test('whoever turns back finds nobody, and the place is not used up',()=>{
 const n=night();settle(n);approach(n,0,{until:()=>n.beats.act?.phase==='wait'});n.walk({x:0,z:88});n.wait(STAGING.wait+20);assert.ok(!n.beats.act);assert.equal(n.stood.length,0);assert.equal(n.beats.count,0);
 n.wait(10);approach(n);assert.equal(n.stood.length,1);
});

test('nobody is taken who sleeps or keeps the gold',()=>{
 const not:Record<string,(n:Night,e:Enemy)=>void>={sleep:(_,e)=>{e.dormant=true;},leash:(_,e)=>{e.leash={home:e.home,metres:44};}};
 for(const [name,occupy] of Object.entries(not)){const n=night();settle(n);const e=n.enemies.actors[0];occupy(n,e);approach(n,0,{until:()=>!!n.beats.act});assert.ok(!n.beats.act,name);}
});

test('a mask on a sweep is left to it, and has one master once it has come to its end',()=>{
 const n=night();settle(n);const e=n.enemies.actors[0],{patrolTargets}=n.enemies;patrolTargets.push({id:'far',point:{x:-12,z:-12},floor:0,visits:0});
 n.enemies.command({mask:e.id,stop:'far',pace:0});approach(n,0,{until:()=>!!e.order?.arrived||!!n.beats.act});assert.ok(!n.beats.act,'not while it is on its way');
 settle(n);approach(n,0,{until:()=>!!n.beats.act});assert.equal(n.tension.lent.at(-1),e.id);assert.equal(e.order?.stop,BEAT_ORDER);approach(n);n.wait(10);assert.equal(n.tension.lent.at(-1),null);
});

test('while a figure is out the director sends nobody else after the visitor, and goes on afterwards',()=>{
 const d=new EncounterDirector(TEMPO.normal),mask=(id:number,x:number)=>({id,position:{x,z:0},floor:0,free:true,arrived:false}),stops=[0,40,80].map(x=>({id:'s'+x,point:{x,z:0},floor:0,visits:0}));
 const hour={dt:.5,player:{x:0,z:0},floor:0,chase:false,contact:false,held:false,masks:[mask(1,120),mask(2,140)],stops,field:(a:Position)=>(b:Position)=>apart(a,b),lit:()=>0},sent=(seconds:number)=>{const out:string[]=[];for(let t=0;t<seconds;t+=.5)for(const o of d.step(hour))out.push(o.mask+' '+(o.stop?'goes':'free'));return out;};
 assert.ok(sent(60).includes('1 goes'));d.lend(1);hour.masks[0].free=false;const calledOff=sent(1);assert.ok(!calledOff.some(o=>o.startsWith('1')),'the figure keeps the order it was given');assert.ok(!calledOff.some(o=>o.endsWith('goes')));
 assert.deepEqual(sent(60),[]);hour.masks[0].free=true;d.lend(null);assert.ok(sent(30).some(o=>o.endsWith('goes')));
});

test('the director leaves a figure alone, and a figure that was seen is an encounter for it',()=>{
 const n=night();settle(n);approach(n,0,{until:()=>n.beats.act?.phase==='stand'});const e=n.enemies.actors[0];
 assert.equal(directorMasks(n.enemies.actors,-1,[])[0].free,false);n.wait(14,()=>!n.beats.act);assert.equal(directorMasks(n.enemies.actors,-1,[])[0].free,true);assert.equal(e.brain.mode,'patrol');
 const d=new EncounterDirector(TEMPO.normal),calm={dt:.5,player:{x:0,z:0},floor:0,chase:false,contact:false,held:false,masks:[],stops:[],field:()=>()=>Infinity,lit:()=>0};
 d.step(calm);assert.equal(d.state,'quiet');d.glimpsed();assert.equal(d.state,'contact');for(let i=0;i<4;i++)d.step(calm);assert.equal(d.state,'relief');d.glimpsed();assert.equal(d.state,'relief','a calm that has begun is not begun anew');
 for(let t=0;t<TEMPO.normal.glimpse;t+=.5)d.step(calm);assert.equal(d.state,'quiet','the calm of a glimpse, not of an escape');assert.equal(d.restFor(),0,'the bell owes nothing for it');
});

test('nothing is drawn by lot, and the gallery knows none of it',()=>{
 // The camera of the test names itself by lot; the rules may not.
 const drawn=Math.random,quietly=()=>{Math.random=drawn;const n=night();Math.random=()=>{throw new Error('drawn');};return n;};
 try{
  const play=()=>{const n=quietly();settle(n);approach(n);n.wait(20);return JSON.stringify([n.stood.map(s=>[s.t,s.mask.id]),n.enemies.actors.map(e=>e.position)]);};assert.equal(play(),play());
  const n=quietly();n.now.mode='gallery';settle(n);approach(n);assert.equal(n.beats.scenes.length,0);assert.equal(n.stood.length,0);
 }finally{Math.random=drawn;}
});
