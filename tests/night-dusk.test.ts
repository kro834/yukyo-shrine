import test from 'node:test';
import assert from 'node:assert/strict';
import {SPAWN} from '../app/shrine-layout.ts';
import {raisedRun} from './raised-run.ts';
/** The rhythm of a night in the real house: who is where when it begins, and that calm is calm. */
const {w,camera,enemies}=raisedRun('shrine',4),dusk=()=>{w.setMode('normal');return enemies.actors.map(e=>({id:e.id,x:e.position.x,z:e.position.z}));};
test('at dusk nobody walks near the entrance, each of the others is somewhere else, and the same seed puts them there again',()=>{
 const first=dusk(),way=enemies.pathsTo(SPAWN,0),out=enemies.actors.filter(e=>!e.dormant&&e.floor<.5&&!e.leash);assert.ok(out.length>=3);
 for(const e of out)assert.ok(way(e.position)>=100,`#${e.id} ${e.kind} ${way(e.position).toFixed(0)} m from the entrance`);
 assert.ok(out.some(e=>Math.hypot(e.position.x-e.home.x,e.position.z-e.home.z)>8),'nobody had to be moved: the test says nothing');
 assert.equal(new Set(out.map(e=>e.position.x+','+e.position.z)).size,out.length);
 for(let t=0;t<20;t+=.05)w.step(.05);assert.deepEqual(dusk(),first);
});
test('before the first beat no step is heard, afterwards it is',()=>{
 dusk();camera.position.set(0,1.68,8);const heard=()=>enemies.actors.some(e=>e.heard==='steps');let first=Infinity;
 // He runs up and down before the entrance all the time.
 for(let t=0;t<120&&first===Infinity;t+=.05){w.move(0,Math.floor(t/2)%2?1:-1,0,true,.05);w.step(.05);if(heard())first=t;}
 assert.ok(first>=34,'heard after '+first);
});
test('on the very first night nothing calls anybody before one was seen, and the first one takes its time',()=>{
 w.setView({firstNight:true,textScale:1,lessMotion:false,softFlash:false});dusk();const rules=enemies.manner!;assert.ok(rules.startle>1.2);
 const far=enemies.actors.filter(e=>e.floor<.5&&!e.dormant&&!e.leash);camera.position.set(0,1.68,8);
 for(let t=0;t<55;t+=.05){w.move(0,Math.floor(t/2)%2?1:-1,0,true,.05);w.step(.05);assert.ok(!enemies.actors.some(e=>e.heard),'called after '+t);}
 // One of them comes round the corner in the light.
 const e=far[0];camera.position.set(0,1.68,8);Object.assign(e,{position:{x:0,z:0},facing:0,order:null,patrol:null,route:[],stand:{why:'stop',left:9,whole:9}});e.brain.reacquireDelay=0;camera.rotation.y=0;let stood=0,hunted=false;
 for(let t=0;t<6&&!hunted;t+=.05){w.step(.05);if(e.manner?.phase==='startle')stood+=.05;hunted=e.brain.mode==='chase'&&e.manner?.phase!=='startle';}
 assert.ok(hunted&&stood>=1.2,`stood ${stood}`);w.burst();for(let t=0;t<20;t+=.05)w.step(.05);assert.ok(enemies.manner!.startle<rules.startle,'the next one is as quick as ever');
 w.setView({firstNight:false,textScale:1,lessMotion:false,softFlash:false});
});
