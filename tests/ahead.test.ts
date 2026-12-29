import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import * as THREE from 'three';
import {atLeisure,forge,photographs} from '../app/ahead.ts';
import {atOnce} from '../app/build-progress.ts';
import {companyOf} from '../app/figures/company.ts';
import {ROSTER} from '../app/enemy-rules.ts';
import {buildMountainLandscape} from '../app/mountain-scenery.ts';
import {raiseSectorLayout} from '../app/sector-layout.ts';
import {STAGE_ORDER,type StageId} from '../app/stage-profile.ts';

test('every photograph that is sent for ahead is there, once, and is one that the house asks for itself',()=>{
 const asked=readFileSync(new URL('../app/world-surfaces.ts',import.meta.url),'utf8');
 for(const stage of STAGE_ORDER)for(const fine of [false,true]){
  const files=photographs(stage,fine);assert.equal(new Set(files).size,files.length);
  for(const f of files){assert.ok(existsSync(new URL('../public'+f,import.meta.url)),f);const name=/([a-z\d_]+?)(_diff|_nor_gl|_rough)?(_1k)?\.\w+$/.exec(f)![1];assert.ok(asked.includes(name),stage+' has no use for '+f);}
  assert.equal(files.some(f=>/_nor_gl|_rough/.test(f)),fine,'a coarse picture needs no relief');
 }
});
test('whoever is modelled ahead is who will walk there',()=>{
 const engaged=/const COMPANY[^=]*=(\{.*\});/.exec(readFileSync(new URL('../app/placement.ts',import.meta.url),'utf8'))![1],own=new Function('return '+engaged)() as Partial<Record<StageId,string[]>>;
 for(const stage of STAGE_ORDER){
  const some=own[stage]??ROSTER,seen=companyOf(stage);assert.deepEqual(seen.map(c=>c.kind),[...ROSTER.map((_,id)=>some[id%some.length]),'hatred','wrath']);
  for(const kind of new Set(seen.map(c=>c.kind)))assert.deepEqual(seen.filter(c=>c.kind===kind).map(c=>c.nth),seen.filter(c=>c.kind===kind).map((_,i)=>i));
 }
});
test('shapes made ahead come in small pieces, are not made twice, and stop when the night begins',async()=>{
 let steps=0;for(const _ of forge('error',true))steps++;assert.ok(steps>200,steps+' steps');
 const from=performance.now();atOnce(forge('error',true));assert.ok(performance.now()-from<20,'the second time everything is there');
 const end=new AbortController();let done=0;atLeisure((function*(){for(;;){done++;const t=performance.now();while(performance.now()-t<1);yield;}})(),end.signal);
 await new Promise(r=>setTimeout(r,160));assert.ok(done>2);end.abort();const then=done;await new Promise(r=>setTimeout(r,120));assert.equal(done,then);
});
test('the mountains round the place cost what can be seen of them: no hole within sight, nothing inside the rock',()=>{
 for(const seed of [5,17]){
  const layout=atOnce(raiseSectorLayout(seed,'mountain')),all:THREE.BufferGeometry[]=[];atOnce(buildMountainLandscape(layout.grid,(g=>{all.push(g);}) as Parameters<typeof buildMountainLandscape>[1],seed));
  // Beside a path the ground stays even where the ridge covers it: from below the ridge cannot be seen, and there would be a hole.
  const land=all.filter(g=>g.type!=='IcosahedronGeometry'),count=land.reduce((n,g)=>n+g.index!.count/3,0);assert.ok(count<20500,count+' triangles');
  for(const g of land){const n=g.getAttribute('normal'),p=g.getAttribute('position');assert.equal(n.count,p.count);for(const i of g.index!.array)assert.ok(i<p.count);}
  // Straight down from the sky there is ground everywhere up to the foot of the mountains, except under floors.
  const ground=land.map(g=>new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}))),ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0),holds=(x:number,z:number)=>layout.grid.has(Math.round(x/4)+','+Math.round(z/4));
  for(let k=0;k<400;k++){const a=k*2.39996,r=Math.sqrt(k/400)*205,x=Math.cos(a)*r+.37,z=Math.sin(a)*r+.61;if([-4,0,4].some(dx=>[-4,0,4].some(dz=>holds(x+dx,z+dz))))continue;ray.set(new THREE.Vector3(x,400,z),down);assert.ok(ray.intersectObjects(ground).length,'a hole at '+x.toFixed(1)+', '+z.toFixed(1));}
 }
});
