import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {finiteFixture,finiteSceneFixtures} from '../app/finite-fixture.ts';
import {floorMirrorUniforms} from '../app/floor-mirror.ts';
import {lampFieldFinish,lampFieldUniforms} from '../app/lamp-field-finish.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import {createWorldMaterials} from '../app/world-materials.ts';
import {dressSurfaces} from '../app/world-surfaces.ts';

const context=new Proxy({},{get:(_,k)=>k==='createImageData'||k==='getImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4),width:w,height:h}):k==='createRadialGradient'||k==='createLinearGradient'?()=>({addColorStop(){}}):k==='measureText'?()=>({width:1}):()=>{},set:()=>true});
(globalThis as unknown as Record<string,unknown>).document={createElement:()=>({width:1,height:1,getContext:()=>context}),createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(_:string){}})};
const arrivals:(()=>void)[]=[];THREE.TextureLoader.prototype.load=function(url:string,done?:(t:THREE.Texture<HTMLImageElement>)=>void){const t=new THREE.Texture({width:4,height:4} as HTMLImageElement);t.name=url;if(done)arrivals.push(()=>done(t));return t;};
const arrive=()=>{for(const f of arrivals.splice(0))f();};
/** What a program declares more than once. The driver refuses such a shader, and the surface turns black. */
function twice(material:THREE.MeshStandardMaterial){
 const s={uniforms:{},defines:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};material.onBeforeCompile(s as never,{} as never);
 return [s.vertexShader,s.fragmentShader].flatMap(text=>{const names=[...text.matchAll(/^\s*(?:(?:flat|highp|mediump|lowp)\s+)*(?:attribute|varying|uniform)\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+(\w+)/gm)].map(m=>m[1]),functions=[...text.matchAll(/^\s*(?:float|vec[234]|mat[234]|void|bool|int)\s+(\w+)\s*(\([^)]*\))\s*\{/gm)].map(m=>m[1]+m[2].replace(/\b(?!const|in|out|inout|float|int|bool|vec[234]|mat[234]|sampler\w+)\w+(?=\s*[,)[])/g,''));
  return [...names,...functions].filter((n,i,all)=>all.indexOf(n)<i);});
}
for(const stage of Object.keys(STAGES) as StageId[])test(stage+': pictures that arrive late, changes of quality and a second round of light leave no shader with a doubled finish',()=>{
 const hotel=stage==='ultrareal',{mats}=createWorldMaterials(stage==='outer'),lamps=lampFieldUniforms(),lit=(m:THREE.MeshStandardMaterial)=>{if(hotel)finiteFixture(m);lampFieldFinish(m,lamps,{sag:hotel});};
 const scene=new THREE.Scene(),box=new THREE.BoxGeometry();for(const m of Object.values(mats))scene.add(new THREE.Mesh(box,m));
 const surfaces=dressSurfaces({stage,mats,anisotropy:4,mobile:false,lit,lampUniforms:lamps,floorUniforms:floorMirrorUniforms()}),bad=(when:string)=>{for(const [name,m] of Object.entries(mats))if(m instanceof THREE.MeshStandardMaterial)assert.deepEqual(twice(m),[],when+': '+name);};
 bad('at first');finiteSceneFixtures(scene,lit);bad('after the scene was lit');surfaces.setQuality('high');bad('high');arrive();bad('pictures');arrive();bad('details');
 finiteSceneFixtures(scene,lit);for(const quality of ['low','medium','ultra','high'] as const){surfaces.setQuality(quality);arrive();bad(quality);finiteSceneFixtures(scene,lit);bad(quality+' lit again');}
 surfaces.dispose();
});
