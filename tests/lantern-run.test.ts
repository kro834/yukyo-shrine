import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {LANTERN,type Site} from '../app/crossing-lanterns.ts';
import {MirrorInventory} from '../app/mirror-inventory.ts';
import type {Position} from '../app/movement.ts';
import type {StageId} from '../app/stage-profile.ts';
import {createRules} from '../app/world-rules.ts';
import {raisedPlace} from './raised-place.ts';

const EYE=1.68,DT=.05;
for(const stage of ['shrine','ultrareal'] as StageId[])test(stage+': a press lights the lantern of a crossing, and the whole run knows of it',()=>{
  const place=raisedPlace(stage,17),{search,enemies,beads}=place,camera=new THREE.PerspectiveCamera(),torch={visible:true};camera.rotation.order='YXZ';
  const {surface:w}=createRules({...place,camera,mirrors:new MirrorInventory(place.mirrorPickups),torch,circus:undefined});
  const stand=(p:Position)=>camera.position.set(p.x,EYE,p.z),step=(seconds=DT)=>{for(let t=0;t<seconds-1e-9;t+=DT)w.step(DT);};
  const before=(s:Site)=>{stand(s.position);camera.rotation.y=Math.atan2(s.position.x-s.corner.x,s.position.z-s.corner.z);step();};
  const own=(s:Site)=>beads.find(b=>b.color===s.district.colour&&b.floor<1&&!b.collected&&search.reading(b.position)===search.reading(s.position)&&search.place(b.position,0).kana===s.district.kana);
  w.setView({firstNight:false,textScale:1,lessMotion:false,softFlash:false});w.setMode('normal');for(const e of enemies.actors)Object.assign(e,{dormant:true,position:{x:900,z:900}});w.drainCues();
  const site=search.sites.find(s=>s.district.colour==='blue'&&own(s))!,{kana}=site.district;before(site);step(12);
  const dark=w.objective().detail;assert.deepEqual([w.focus()?.kind,w.focus()?.id,w.focus()?.progress],['lantern',kana,0]);assert.equal(w.marks().reading,null);
  assert.equal(w.press(),'lantern');step(LANTERN.seconds/2);assert.ok(w.focus()!.progress>.3&&w.focus()!.progress<.8,'the ring closes');
  step(LANTERN.seconds/2+DT);const said=w.drainCues().filter(c=>c.kind==='lantern');assert.equal(said.length,1);assert.notEqual(w.focus()?.kind,'lantern');
  const count=()=>w.marks().reading!.count,first=count();assert.ok(first>0);assert.notEqual(w.objective().detail,dark,'the line below the goal speaks of it');
  assert.ok(w.mapSource()!.marks(0).some(m=>m.kind==='lantern'&&m.kana===kana&&m.count===first));
  stand(own(site)!.position);step();assert.equal(w.collection().blue,1);assert.equal(count(),first-1,'one less to look for');
  // Whoever takes the gold is shown the way home by every flame that burns.
  const gold=beads.find(b=>b.color==='gold')!;stand(gold.position);step();assert.equal(w.press(),'gold');step(.2);assert.ok(w.finale);
  assert.equal(search.lanterns.states[search.sites.indexOf(site)],'homeward');assert.deepEqual(w.drainCues().filter(c=>c.kind==='homeward'),[{kind:'homeward',count:1}]);
  const other=search.sites.find(s=>s!==site)!;before(other);assert.notEqual(w.focus()?.kind,'lantern','no time for another one');
  step(LANTERN.finaleSeconds+DT*3);assert.equal(search.lanterns.states[search.sites.indexOf(other)],'homeward','but passing it is enough');
});
