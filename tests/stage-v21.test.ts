import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createSectorLayout} from '../app/sector-layout.ts';
import {STAGES,stageRules,type StageId} from '../app/stage-profile.ts';
import {Doors} from '../app/shrine-gameplay.ts';
import {RED_AREAS} from '../app/area-rules.ts';
import {SurfaceLibrary} from '../app/surface-library.ts';
import {DEFAULTS,startupPreferences} from '../app/preferences.ts';
import {buildYokochoFront} from '../app/yokocho-front.ts';
import {navigation} from './navigation.ts';

test('all stage profiles generate distinct connected 5 by 5 topologies with reachable rooms and all objectives',()=>{
 const signatures=new Set<string>();
 for(const stage of Object.keys(STAGES) as StageId[])for(let seed=1;seed<=20;seed++){
  const l=createSectorLayout(seed,stage);assert.equal(l.sectors.length,25);assert.equal(l.rooms.length,87);assert.equal(l.rooms.filter(r=>r.bead).length,13);assert.ok(l.connections.size>=STAGES[stage].links&&l.connections.size<=40,stage+'/'+seed+': every join that was asked for, and what closes a ring');
  assert.ok(l.connections.has('12:13')&&l.connections.has('13:18'));assert.ok(stage!=='mountain'||new Set(l.rooms.map(r=>r.themeId)).size>=6);assert.equal(new Set(l.rooms.flatMap(r=>r.themeId?[r.themeId]:[])).size,stage==='mountain'?new Set(l.rooms.map(r=>r.themeId)).size:stage==='ultrareal'?22:stage==='parallel'?9:stage==='error'?6:stage==='outer'?38:stage==='orchestra'?34:30);
  for(const k of [...RED_AREAS,'yokocho'])assert.ok(l.cells.some(c=>c.kind===k));
  assert.ok(l.rooms.some(r=>!r.bead&&r.x2-r.x1===2&&r.z2-r.z1===2));
  for(const r of l.rooms)assert.ok(l.doors.filter(d=>d.room===r.id||d.rooms?.includes(r.id)).length>=2);
  const nav=navigation(new Map(l.cells.map(c=>[c.x+','+c.z,{x:c.x*4,z:c.z*4}])),[...l.obstacles,...new Doors(l.doors).frames]);
  assert.equal(nav.seen.size,nav.nodes.size,stage+'/'+seed);
  signatures.add(stage+'/'+l.cells.map(c=>c.x+','+c.z).sort().join(';'));
 }
 assert.equal(signatures.size,Object.keys(STAGES).length*20);
 const shrine=createSectorLayout(7),abyss=createSectorLayout(7,'abyss'),outer=createSectorLayout(7,'outer');
 assert.notDeepEqual(shrine.cells.map(c=>[c.x,c.z]),abyss.cells.map(c=>[c.x,c.z]));assert.notDeepEqual(abyss.cells.map(c=>[c.x,c.z]),outer.cells.map(c=>[c.x,c.z]));
 assert.ok(stageRules('abyss','normal').search>stageRules('outer','normal').search);assert.ok(stageRules('outer','normal').sense>stageRules('abyss','normal').sense);
 assert.equal(stageRules('abyss','gallery').enemies,false);assert.ok(stageRules('abyss','hard').sense>stageRules('abyss','normal').sense);
});
test('Ultra maps are opt-in and late 2K downloads cannot override a newer Low choice',()=>{
 const callbacks=new Map<string,(t:THREE.Texture)=>void>(),loader={load(url:string,cb:(t:THREE.Texture)=>void){callbacks.set(url,cb);return new THREE.Texture();}} as THREE.TextureLoader;
 const g=globalThis as unknown as Record<string,unknown>;g.document={createElement:()=>({width:0,height:0,getContext:()=>({drawImage(){}})})};
 const m=new THREE.MeshStandardMaterial(),lib=new SurfaceLibrary([m],16,loader);
 lib.add('1k',[m],{normal:'n1k',roughness:'r1k',ultra:{full:'2k',normal:'n2k',roughness:'r2k'}});callbacks.get('1k')!(new THREE.Texture({}));
 lib.setQuality('high');assert.equal(callbacks.has('2k'),false);lib.setQuality('ultra');assert.ok(callbacks.has('2k'));lib.setQuality('low');
 const full=new THREE.Texture({width:2048}),normal=new THREE.Texture();callbacks.get('2k')!(full);callbacks.get('n2k')!(normal);assert.notEqual(m.map,full);assert.equal(m.normalMap,null);
 lib.setQuality('ultra');assert.equal(m.map,full);assert.equal(m.normalMap,normal);assert.equal(full.anisotropy,16);lib.setQuality('high');assert.notEqual(m.map,full);lib.dispose();
 assert.equal(startupPreferences({...DEFAULTS,quality:'ultra'},true).quality,'low');assert.equal(startupPreferences({...DEFAULTS,quality:'ultra'},false).quality,'ultra');
});
test('yokocho lower storefronts stay inside all four solid wall planes with overhead awning clearance',()=>{
 for(const alongX of [true,false])for(const sign of [-1,1])for(let v=0;v<6;v++)buildYokochoFront((x,y,z,w,h,d)=>{const front=(alongX?z:x)*sign+(alongX?d:w)/2;if(y-h/2<2.4)assert.ok(front<.001,'front must not project into walking clearance');else assert.ok(y-h/2>2.4);},0,0,alongX,alongX?0:sign,alongX?sign:0,v);
});
